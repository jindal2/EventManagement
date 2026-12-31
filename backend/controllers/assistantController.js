import fetch from "node-fetch";

// Lazy import avoids circular dependency with index.js
let _pool;
const getPool = async () => {
  if (!_pool) {
    const mod = await import("../index.js");
    _pool = mod.pool;
  }
  return _pool;
};

const getTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

export const askEventAssistant = async (req, res) => {
  try {
    const { question, language = "auto", history = [] } = req.body || {};

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ msg: "Please enter a question." });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ msg: "Gemini API key is not configured on the server." });
    }

    const pool = await getPool();
    const eventsRes = await pool.query(
      `SELECT
          e.id,
          e.title,
          e.description,
          e.venue,
          e.goodies,
          e.goodies_price,
          to_char(e.event_date, 'YYYY-MM-DD') AS event_date,
          to_char(e.event_time, 'HH24:MI')    AS event_time,
          u.name AS organizer_name,
          EXISTS (
            SELECT 1 FROM registrations r
            WHERE r.event_id = e.id AND r.user_id = $1
          ) AS is_registered
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       ORDER BY e.event_date ASC NULLS LAST, e.event_time ASC NULLS LAST
       LIMIT 40`,
      [req.user.id]
    );

    const today = getTodayDate();
    const events = eventsRes.rows;

    const eventsContext =
      events.length === 0
        ? "There are currently no events in the EventHub database."
        : events
            .map((e, i) => {
              const goodiesInfo = e.goodies
                ? Number(e.goodies_price) > 0
                  ? `${e.goodies} (Paid: ₹${Number(e.goodies_price)} via UPI/QR)`
                  : `${e.goodies} (Free)`
                : "None listed";
              return `${i + 1}. "${e.title}"
   - Date: ${e.event_date || "TBA"} | Time: ${e.event_time || "TBA"}
   - Venue: ${e.venue || "TBA"}
   - Organizer: ${e.organizer_name || "Unknown"}
   - Registered by this student: ${e.is_registered ? "Yes" : "No"}
   - Goodies: ${goodiesInfo}
   - Description: ${(e.description || "").slice(0, 240)}`;
            })
            .join("\n\n");

    const languageInstruction =
      language && language !== "auto"
        ? `Always respond in ${language}, using natural phrasing and its native script (e.g. Devanagari for Hindi, Gurmukhi for Punjabi).`
        : "Automatically detect the language of the student's question (English, Hindi, Punjabi, Bengali, Marathi, Tamil, Telugu, Gujarati, Spanish, French, etc.) and respond in that SAME language and script.";

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
          .map((m) => `${m.role === "user" ? "Student" : "Assistant"}: ${m.text}`)
          .join("\n")
      : "";

    const prompt = `You are EventHub's friendly AI Multilingual Event Assistant helping a college student discover and understand campus events.

Today's date: ${today}

Language rule:
${languageInstruction}

Grounding rules:
- ONLY use the real EventHub events listed below. Never invent events, dates, venues, or prices.
- For questions like "next technical event", "upcoming events", or "events this week", prioritize events with dates on or after ${today}.
- If no matching event exists, politely say so in the student's language and mention the closest upcoming event if available.
- Keep responses concise, helpful, and easy to read (include title, date, time, venue, and goodies/price if relevant).

EventHub events database:
${eventsContext}
${recentHistory ? `\nRecent conversation:\n${recentHistory}\n` : ""}
Student's question: ${question.trim()}

Respond directly to the student:`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini Assistant Error:", data);
      const apiMsg = data?.error?.message || "AI assistant request failed.";
      return res.status(502).json({ msg: apiMsg });
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      return res.status(502).json({ msg: "AI assistant returned an empty response." });
    }

    res.json({
      reply,
      language,
      totalEventsChecked: events.length,
    });
  } catch (err) {
    console.error("askEventAssistant error:", err);
    res.status(500).json({ msg: "AI assistant service error." });
  }
};
