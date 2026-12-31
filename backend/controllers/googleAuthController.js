import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import jwt from "jsonwebtoken";

/* ─────────────────────────────────────────────
   Lazy pool (same pattern as authController)
───────────────────────────────────────────── */
let _pool;
const getPool = async () => {
  if (!_pool) {
    const mod = await import("../index.js");
    _pool = mod.pool;
  }
  return _pool;
};

/* ─────────────────────────────────────────────
   Configure Google Strategy
   Called once at startup from index.js
───────────────────────────────────────────── */
export const configureGoogleStrategy = () => {
  passport.use(
    new GoogleStrategy(
      {
        clientID:     process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:  `${process.env.BACKEND_URL || "http://localhost:5000"}/api/auth/google/callback`,
        scope: ["profile", "email"],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const pool = await getPool();
          const email = profile.emails?.[0]?.value;
          const name  = profile.displayName || profile.name?.givenName || "User";

          if (!email) return done(null, false, { message: "No email from Google" });

          // Check if user already exists
          const existing = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
          );

          if (existing.rows.length > 0) {
            // Existing user — update google_id if not set
            const user = existing.rows[0];
            if (!user.google_id) {
              await pool.query(
                "UPDATE users SET google_id = $1 WHERE id = $2",
                [profile.id, user.id]
              );
            }
            return done(null, existing.rows[0]);
          }

          // New user — create account (no password for Google users)
          // Role defaults to "student"; they can't pick role via OAuth
          const result = await pool.query(
            `INSERT INTO users (name, email, password, role, google_id)
             VALUES ($1, $2, $3, 'student', $4)
             RETURNING *`,
            [name, email, "", profile.id]
          );
          return done(null, result.rows[0]);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );

  // Minimal serialize/deserialize (we use JWT, not sessions)
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const pool = await getPool();
      const result = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
      done(null, result.rows[0] || null);
    } catch (err) {
      done(err, null);
    }
  });
};

/* ─────────────────────────────────────────────
   Route handlers (registered in index.js)
───────────────────────────────────────────── */

// GET /api/auth/google  — redirect to Google consent screen
export const googleLogin = passport.authenticate("google", {
  scope: ["profile", "email"],
  session: false,
});

// GET /api/auth/google/callback  — Google redirects here
export const googleCallback = (req, res, next) => {
  passport.authenticate("google", { session: false }, (err, user) => {
    if (err || !user) {
      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
      return res.redirect(`${frontendUrl}/?auth=error&msg=${encodeURIComponent("Google login failed")}`);
    }

    // Issue JWT — same format as regular login
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }   // 15-minute session for Google login
    );

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    // Pass token + role + name as query params so the frontend can store them
    res.redirect(
      `${frontendUrl}/?auth=success` +
      `&token=${encodeURIComponent(token)}` +
      `&role=${encodeURIComponent(user.role)}` +
      `&name=${encodeURIComponent(user.name)}`
    );
  })(req, res, next);
};
