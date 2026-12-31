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

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const extractJson = (rawText) => {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI did not return valid storyboard JSON.");
  }
};

const sanitizeStoryboard = (raw, event) => {
  const primary = HEX_COLOR_RE.test(raw?.theme?.primary) ? raw.theme.primary : "#6366f1";
  const secondary = HEX_COLOR_RE.test(raw?.theme?.secondary) ? raw.theme.secondary : "#ec4899";

  const rawScenes = Array.isArray(raw?.scenes) ? raw.scenes : [];
  const scenes = rawScenes
    .slice(0, 6)
    .map((s, idx) => ({
      badge: String(s?.badge || `SCENE ${idx + 1}`).slice(0, 24).toUpperCase(),
      headline: String(s?.headline || event.title).slice(0, 60),
      caption: String(s?.caption || event.description || "Join us for an unforgettable campus experience.").slice(0, 140),
      narration: String(s?.narration || s?.caption || event.title).slice(0, 220),
      emoji: String(s?.emoji || "🎪").slice(0, 4),
      durationSec: Math.min(8, Math.max(4, Number(s?.durationSec) || 5)),
    }));

  if (scenes.length === 0) {
    throw new Error("AI returned no video scenes.");
  }

  return {
    title: String(raw?.title || event.title).slice(0, 80),
    tagline: String(raw?.tagline || "Campus Event Promo").slice(0, 100),
    theme: { primary, secondary },
    scenes,
    generatedAt: new Date().toISOString(),
  };
};

export const generateEventVideo = async (req, res) => {
  try {
    const eventId = Number(req.params.eventId);
    const regenerate = Boolean(req.body?.regenerate);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ msg: "Invalid event ID." });
    }

    const pool = await getPool();
    const eventRes = await pool.query(
      `SELECT
          e.id,
          e.title,
          e.description,
          e.image,
          e.venue,
          e.goodies,
          e.goodies_price,
          e.ai_video_script,
          to_char(e.event_date, 'YYYY-MM-DD') AS event_date,
          to_char(e.event_time, 'HH24:MI')    AS event_time,
          u.name AS organizer_name
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.id = $1`,
      [eventId]
    );

    if (eventRes.rows.length === 0) {
      return res.status(404).json({ msg: "Event not found." });
    }

    const event = eventRes.rows[0];

    // Return cached AI storyboard instantly unless regenerate is requested
    if (event.ai_video_script && !regenerate) {
      return res.json({ video: event.ai_video_script, cached: true });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ msg: "Gemini API key is not configured on the server." });
    }

    const goodiesLine = event.goodies
      ? Number(event.goodies_price) > 0
        ? `${event.goodies} (₹${Number(event.goodies_price)})`
        : `${event.goodies} (Free)`
      : "None";

    const prompt = `You are a creative promo video director for college campus events.
Create an energetic, engaging 5-scene short promo video storyboard for this event so students get excited to register.

Event details:
- Title: ${event.title}
- Description: ${event.description || "An exciting campus event."}
- Date: ${event.event_date || "TBA"}
- Time: ${event.event_time || "TBA"}
- Venue: ${event.venue || "TBA"}
- Organizer: ${event.organizer_name || "EventHub Team"}
- Goodies: ${goodiesLine}

Return ONLY valid JSON (no markdown, no explanation) matching this exact structure:
{
  "title": "${event.title}",
  "tagline": "Catchy 4-7 word tagline",
  "theme": {
    "primary": "#6366f1",
    "secondary": "#ec4899"
  },
  "scenes": [
    {
      "badge": "NOW TRENDING",
      "headline": "Short punchy title (3-6 words)",
      "caption": "Engaging on-screen subtitle (8-16 words)",
      "narration": "Natural energetic spoken voiceover (1 sentence, 12-22 words)",
      "emoji": "🎯",
      "durationSec": 5
    }
  ]
}

Rules:
- Exactly 5 scenes: (1) Hook/Opening, (2) What makes it exciting from description, (3) Date/Time/Venue highlight, (4) Goodies or why to attend, (5) Strong Register Now CTA.
- Choose vibrant 6-digit hex colors for theme.primary and theme.secondary that match the event vibe (e.g., dance -> magenta/amber, tech -> indigo/cyan, sports -> emerald/orange).
- durationSec must be 5 or 6.
- Output strictly JSON.`;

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
      console.error("Gemini Video Script Error:", data);
      return res.status(502).json({ msg: data?.error?.message || "Failed to generate AI video." });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ msg: "AI returned an empty video storyboard." });
    }

    const parsed = extractJson(rawText);
    const storyboard = sanitizeStoryboard(parsed, event);

    // Save storyboard so future plays are instant
    await pool.query(
      "UPDATE events SET ai_video_script = $1 WHERE id = $2",
      [JSON.stringify(storyboard), eventId]
    );

    res.json({ video: storyboard, cached: false });
  } catch (err) {
    console.error("generateEventVideo error:", err);
    res.status(500).json({ msg: err.message || "Failed to generate AI event video." });
  }
};
