// Lazy import avoids circular dependency with index.js
let _pool;
const getPool = async () => {
  if (!_pool) {
    const mod = await import("../index.js");
    _pool = mod.pool;
  }
  return _pool;
};

export const getOrganizerProfile = async (req, res) => {
  const organizerId = Number(req.params.id);
  if (!Number.isInteger(organizerId) || organizerId <= 0) {
    return res.status(400).json({ msg: "Invalid organizer ID." });
  }

  try {
    const pool = await getPool();

    const orgRes = await pool.query(
      `SELECT id, name, email, role FROM users WHERE id = $1 AND role = 'organizer'`,
      [organizerId]
    );
    if (orgRes.rows.length === 0) {
      return res.status(404).json({ msg: "Organizer not found." });
    }

    const eventsRes = await pool.query(
      `SELECT
          id, title, description, image, venue, goodies, goodies_price,
          to_char(event_date, 'YYYY-MM-DD') AS event_date,
          to_char(event_time, 'HH24:MI')    AS event_time
       FROM events
       WHERE organizer_id = $1
       ORDER BY id DESC`,
      [organizerId]
    );

    const regCountRes = await pool.query(
      `SELECT COUNT(*)::int AS total_registrations
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE e.organizer_id = $1`,
      [organizerId]
    );

    const feedbackRes = await pool.query(
      `SELECT
          f.id,
          f.student_id,
          u.name AS student_name,
          f.rating,
          f.comment,
          f.created_at,
          f.updated_at
       FROM organizer_feedback f
       JOIN users u ON u.id = f.student_id
       WHERE f.organizer_id = $1
       ORDER BY f.updated_at DESC`,
      [organizerId]
    );

    const feedback = feedbackRes.rows;
    const totalReviews = feedback.length;
    const averageRating =
      totalReviews > 0
        ? Number((feedback.reduce((sum, f) => sum + Number(f.rating), 0) / totalReviews).toFixed(1))
        : 0;

    const myFeedback =
      feedback.find((f) => Number(f.student_id) === Number(req.user.id)) || null;

    res.json({
      organizer: orgRes.rows[0],
      events: eventsRes.rows,
      stats: {
        totalEvents: eventsRes.rows.length,
        totalRegistrations: regCountRes.rows[0]?.total_registrations || 0,
        averageRating,
        totalReviews,
      },
      feedback,
      myFeedback,
    });
  } catch (err) {
    console.error("getOrganizerProfile error:", err);
    res.status(500).json({ msg: "Failed to load organizer profile." });
  }
};

export const submitOrganizerFeedback = async (req, res) => {
  const organizerId = Number(req.params.id);
  const { rating, comment } = req.body || {};

  if (!Number.isInteger(organizerId) || organizerId <= 0) {
    return res.status(400).json({ msg: "Invalid organizer ID." });
  }
  if (req.user.role !== "student") {
    return res.status(403).json({ msg: "Only students can rate and review organizers." });
  }

  const parsedRating = Number(rating);
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return res.status(400).json({ msg: "Rating must be a whole number between 1 and 5." });
  }

  const cleanComment = typeof comment === "string" ? comment.trim().slice(0, 600) : "";

  try {
    const pool = await getPool();

    const orgCheck = await pool.query(
      `SELECT id, name FROM users WHERE id = $1 AND role = 'organizer'`,
      [organizerId]
    );
    if (orgCheck.rows.length === 0) {
      return res.status(404).json({ msg: "Organizer not found." });
    }

    const upsertRes = await pool.query(
      `INSERT INTO organizer_feedback (organizer_id, student_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (organizer_id, student_id)
       DO UPDATE SET rating = EXCLUDED.rating,
                     comment = EXCLUDED.comment,
                     updated_at = NOW()
       RETURNING *`,
      [organizerId, req.user.id, parsedRating, cleanComment || null]
    );

    // Notify organizer about the new/updated rating
    const studentRes = await pool.query(`SELECT name FROM users WHERE id = $1`, [req.user.id]);
    const studentName = studentRes.rows[0]?.name || "A student";

    await pool.query(
      `INSERT INTO notifications (user_id, message, data)
       VALUES ($1, $2, $3)`,
      [
        organizerId,
        `⭐ ${studentName} rated your organizer profile ${parsedRating}/5${cleanComment ? `: "${cleanComment.slice(0, 80)}"` : ""}`,
        JSON.stringify({
          type: "organizer_feedback",
          studentId: req.user.id,
          rating: parsedRating,
        }),
      ]
    );

    res.json({
      msg: "Thank you! Your rating and feedback have been saved.",
      feedback: upsertRes.rows[0],
    });
  } catch (err) {
    console.error("submitOrganizerFeedback error:", err);
    res.status(500).json({ msg: "Failed to save feedback." });
  }
};
