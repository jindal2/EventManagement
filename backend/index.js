import dotenv from "dotenv";
dotenv.config();

import express from "express";
import pkg from "pg";
import cors from "cors";
import http from "http";
import { Server as IOServer } from "socket.io";
import jwt from "jsonwebtoken";
import passport from "passport";

import {
  register,
  login,
  sendOtp,
  verifyOtp,
  resendOtp,
  forgotPassword,
  resetPassword,
} from "./controllers/authController.js";
import { configureGoogleStrategy, googleLogin, googleCallback } from "./controllers/googleAuthController.js";
import { verifyToken } from "./middleware/authMiddleware.js";
import {
  createEvent,
  getCreatedEvents,
  getAllEvents,
  registerForEvent,
  getEventDetails,
  deleteEvent,
  getRegisteredEvents,
} from "./controllers/eventController.js";
import { getMyProfile } from "./controllers/userController.js";
import { getNotifications, markAsRead } from "./controllers/notificationController.js";
import { downloadTicket } from "./controllers/ticketController.js";
import { getChats, getMessages } from "./controllers/chatController.js";
import { generateEventDescription } from "./controllers/aiController.js";
import { askEventAssistant } from "./controllers/assistantController.js";
import { generateEventVideo } from "./controllers/videoController.js";
import { getOrganizerProfile, submitOrganizerFeedback } from "./controllers/organizerController.js";
import { startReminderScheduler } from "./utils/reminderJob.js";

const { Pool } = pkg;
const app = express();

const normalizeOrigin = (url = "") => url.trim().replace(/\/$/, "");
const configuredFrontend = normalizeOrigin(process.env.FRONTEND_URL || "");
const allowedOrigins = new Set([
  "http://localhost:5173",
  "https://event-management-six-ruby.vercel.app",
  ...(configuredFrontend ? [configuredFrontend] : []),
]);

const corsOriginHandler = (origin, callback) => {
  // Allow non-browser clients (curl/health checks) or allowed web origins
  if (!origin) return callback(null, true);
  const cleanOrigin = normalizeOrigin(origin);
  if (allowedOrigins.has(cleanOrigin) || /\.vercel\.app$/.test(cleanOrigin)) {
    return callback(null, true);
  }
  return callback(null, false);
};

app.use(express.json());
app.use(cors({ origin: corsOriginHandler, credentials: true }));
app.use(passport.initialize());

const dbUrl = process.env.DATABASE_URL || "";
const isLocalDb = !dbUrl || /localhost|127\.0\.0\.1/.test(dbUrl);
const pool = new Pool({
  connectionString: dbUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
});
pool.connect()
  .then(async () => {
    console.log("✅ PostgreSQL connected");
    // Auto-create base tables on fresh databases (e.g. Render Postgres)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'organizer'))
      );

      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        image TEXT,
        venue VARCHAR(200),
        goodies TEXT,
        goodies_price NUMERIC(10,2),
        goodies_upi_id TEXT,
        ai_video_script JSONB,
        event_date DATE,
        event_time TIME,
        organizer_id INTEGER REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS registrations (
        id SERIAL PRIMARY KEY,
        event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        reminder_sent_at TIMESTAMP,
        UNIQUE(event_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS login_otps (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        otp VARCHAR(10) NOT NULL,
        expires_at TIMESTAMP NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        data JSONB,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
        sender_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `).catch((e) => console.error("Base table init error:", e.message));

    // Ensure optional columns exist (safe migration)
    await pool.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS google_id TEXT,
        ADD COLUMN IF NOT EXISTS reset_token TEXT,
        ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMP
    `).catch(() => {}); // ignore if columns already exist
    await pool.query(`
      ALTER TABLE events
        ADD COLUMN IF NOT EXISTS goodies TEXT,
        ADD COLUMN IF NOT EXISTS goodies_price NUMERIC(10,2),
        ADD COLUMN IF NOT EXISTS goodies_upi_id TEXT,
        ADD COLUMN IF NOT EXISTS ai_video_script JSONB
    `).catch(() => {}); // ignore if columns already exist
    await pool.query(`
      ALTER TABLE registrations
        ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMP
    `).catch(() => {}); // ignore if column already exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS organizer_feedback (
        id SERIAL PRIMARY KEY,
        organizer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        student_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(organizer_id, student_id)
      )
    `).catch(() => {});

    startReminderScheduler(pool);
  })
  .catch(err => console.error("❌ DB error:", err));

// Configure Google OAuth strategy after pool is set up
configureGoogleStrategy();

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "eventhub-backend" });
});

/* ══════════════════════════════════════
   AUTH ROUTES
══════════════════════════════════════ */
app.post("/api/auth/register",        register);
app.post("/api/auth/login",           login);
app.post("/api/auth/send-otp",        sendOtp);
app.post("/api/auth/verify-otp",      verifyOtp);
app.post("/api/auth/resend-otp",      resendOtp);
app.post("/api/auth/forgot-password", forgotPassword);
app.post("/api/auth/reset-password",  resetPassword);

/* ── Google OAuth ── */
app.get("/api/auth/google",          googleLogin);
app.get("/api/auth/google/callback", googleCallback);

/* ══════════════════════════════════════
   PUBLIC EVENTS (no auth — landing page)
══════════════════════════════════════ */
app.get("/api/events/public", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT e.id, e.title, e.description, e.image, e.venue, e.goodies,
              e.goodies_price, e.goodies_upi_id,
              to_char(e.event_date, 'YYYY-MM-DD') AS event_date,
              to_char(e.event_time, 'HH24:MI')    AS event_time,
              u.name AS organizer_name
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       ORDER BY e.event_date ASC
       LIMIT 6`
    );
    res.json({ events: result.rows });
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

/* ══════════════════════════════════════
   PROTECTED ROUTES
══════════════════════════════════════ */
app.get("/api/protected", verifyToken, (req, res) => {
  res.json({ msg: `Hello ${req.user.role}, you are authorized!` });
});

app.post("/api/ai/event-description", verifyToken, generateEventDescription);
app.post("/api/ai/assistant",         verifyToken, askEventAssistant);
app.post("/api/ai/event-video/:eventId", verifyToken, generateEventVideo);

app.post("/api/events/create",    verifyToken, createEvent);
app.get("/api/events/created",    verifyToken, getCreatedEvents);
app.get("/api/events/all",        verifyToken, getAllEvents);
app.post("/api/events/register",  verifyToken, registerForEvent);
app.get("/api/events/registered", verifyToken, getRegisteredEvents);
app.get("/api/events/:id",        verifyToken, getEventDetails);
app.get("/api/events/:eventId/ticket", verifyToken, downloadTicket);
app.delete("/api/events/:id",     verifyToken, deleteEvent);

app.get("/api/users/me",                    verifyToken, getMyProfile);
app.get("/api/organizers/:id/profile",      verifyToken, getOrganizerProfile);
app.post("/api/organizers/:id/feedback",    verifyToken, submitOrganizerFeedback);
app.get("/api/notifications",               verifyToken, getNotifications);
app.put("/api/notifications/read/:id",      verifyToken, markAsRead);

/* ══════════════════════════════════════
   SOCKET.IO
══════════════════════════════════════ */
const server = http.createServer(app);

const io = new IOServer(server, {
  cors: { origin: corsOriginHandler, credentials: true },
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("No token"));
    const raw = token.startsWith("Bearer ") ? token.slice(7) : token;
    const payload = jwt.verify(raw, process.env.JWT_SECRET);
    socket.user = { id: payload.id, role: payload.role };
    return next();
  } catch {
    return next(new Error("Authentication error"));
  }
});

const isUserParticipant = async (userId, eventId) => {
  try {
    const orgRes = await pool.query(
      `SELECT 1 FROM events WHERE id = $1 AND organizer_id = $2 LIMIT 1`,
      [eventId, userId]
    );
    if (orgRes.rowCount > 0) return true;
    const regRes = await pool.query(
      `SELECT 1 FROM registrations WHERE event_id = $1 AND user_id = $2 LIMIT 1`,
      [eventId, userId]
    );
    return regRes.rowCount > 0;
  } catch (err) {
    console.error("membership check error", err);
    return false;
  }
};

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.user?.id);

  socket.on("join_room", async ({ eventId }) => {
    try {
      if (!eventId) return socket.emit("error_message", { msg: "Missing eventId" });
      const allowed = await isUserParticipant(socket.user.id, eventId);
      if (!allowed) return socket.emit("error_message", { msg: "Not authorized for this event" });
      const room = `event_chat_${eventId}`;
      socket.join(room);
      const resp = await pool.query(
        `SELECT m.*, u.name as sender_name
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.event_id = $1 ORDER BY m.created_at DESC LIMIT 50`,
        [eventId]
      );
      socket.emit("room_history", resp.rows.reverse());
    } catch (err) {
      console.error("join_room error", err);
      socket.emit("error_message", { msg: "Could not join room" });
    }
  });

  socket.on("send_message", async ({ eventId, message, receiverId }) => {
    try {
      if (!message || !eventId || !receiverId)
        return socket.emit("error_message", { msg: "Invalid payload" });
      const allowed = await isUserParticipant(socket.user.id, eventId);
      if (!allowed) return socket.emit("error_message", { msg: "Not authorized" });
      const otherAllowed = await isUserParticipant(receiverId, eventId);
      if (!otherAllowed) return socket.emit("error_message", { msg: "Receiver not participant" });
      const insert = await pool.query(
        `INSERT INTO messages (event_id, sender_id, receiver_id, message)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [eventId, socket.user.id, receiverId, message]
      );
      io.to(`event_chat_${eventId}`).emit("new_message", insert.rows[0]);
    } catch (err) {
      console.error("send_message error", err);
      socket.emit("error_message", { msg: "Message send failed" });
    }
  });

  socket.on("disconnect", () => {});
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

export { pool };
