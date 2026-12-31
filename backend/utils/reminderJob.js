import { sendEventReminderEmail } from "./mailer.js";

const CHECK_INTERVAL_MS = 60 * 1000; // check every 1 minute
const REMINDER_WINDOW_MS = 4 * 60 * 60 * 1000; // 4 hours before event start

const formatLocalTimestamp = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
};

let isChecking = false;

export const checkAndSendReminders = async (pool) => {
  if (isChecking) return;
  isChecking = true;

  try {
    const now = new Date();
    const fourHoursLater = new Date(now.getTime() + REMINDER_WINDOW_MS);

    const nowStr = formatLocalTimestamp(now);
    const windowEndStr = formatLocalTimestamp(fourHoursLater);

    const res = await pool.query(
      `SELECT
          r.id AS registration_id,
          u.id AS user_id,
          u.name AS student_name,
          u.email AS student_email,
          e.id AS event_id,
          e.title,
          e.venue,
          e.goodies,
          e.goodies_price,
          to_char(e.event_date, 'YYYY-MM-DD') AS event_date,
          to_char(e.event_time, 'HH24:MI')    AS event_time,
          org.name AS organizer_name
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       JOIN users u ON u.id = r.user_id
       JOIN users org ON org.id = e.organizer_id
       WHERE r.reminder_sent_at IS NULL
         AND e.event_date IS NOT NULL
         AND e.event_time IS NOT NULL
         AND (e.event_date + e.event_time) > $1::timestamp
         AND (e.event_date + e.event_time) <= $2::timestamp`,
      [nowStr, windowEndStr]
    );

    if (res.rows.length === 0) return;

    for (const row of res.rows) {
      try {
        await sendEventReminderEmail(row.student_email, row.student_name, row);

        await pool.query(
          `INSERT INTO notifications (user_id, message, data)
           VALUES ($1, $2, $3)`,
          [
            row.user_id,
            `⏰ Reminder: "${row.title}" starts today at ${row.event_time} (${row.venue || "TBA"})`,
            JSON.stringify({
              type: "event_reminder",
              eventId: row.event_id,
              eventTitle: row.title,
            }),
          ]
        );

        await pool.query(
          `UPDATE registrations SET reminder_sent_at = NOW() WHERE id = $1`,
          [row.registration_id]
        );

        console.log(
          `📧 Sent 4-hour reminder to ${row.student_email} for "${row.title}" (${row.event_date} ${row.event_time})`
        );
      } catch (err) {
        console.error(
          `❌ Failed to send reminder to ${row.student_email} for "${row.title}":`,
          err.message
        );
      }
    }
  } catch (err) {
    console.error("Reminder scheduler error:", err.message);
  } finally {
    isChecking = false;
  }
};

export const startReminderScheduler = (pool) => {
  // Run once shortly after startup, then every minute
  setTimeout(() => checkAndSendReminders(pool), 5000);
  setInterval(() => checkAndSendReminders(pool), CHECK_INTERVAL_MS);
  console.log("⏰ Event 4-hour email reminder scheduler started (checks every 60s)");
};
