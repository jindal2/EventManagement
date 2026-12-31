import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "../utils/api.js";

function StarDisplay({ rating, size = 16 }) {
  return (
    <span style={{ display: "inline-flex", gap: 2, lineHeight: 1 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          style={{
            fontSize: size,
            color: star <= Math.round(rating) ? "#f59e0b" : "rgba(255,255,255,0.16)",
          }}
        >
          ★
        </span>
      ))}
    </span>
  );
}

export default function OrganizerProfileView({
  organizerId,
  canRate = false,
  onEventClick = null,
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Student rating form state
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const loadProfile = useCallback(async () => {
    if (!organizerId) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/api/organizers/${organizerId}/profile`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Could not load organizer profile.");
      setProfile(data);
      if (data.myFeedback) {
        setRating(Number(data.myFeedback.rating));
        setComment(data.myFeedback.comment || "");
      } else {
        setRating(0);
        setComment("");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [organizerId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setSaveMsg("");
    setError("");
    if (rating < 1 || rating > 5) {
      setError("Please select a star rating from 1 to 5.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/organizers/${organizerId}/feedback`, {
        method: "POST",
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to save feedback.");
      setSaveMsg(data.msg || "Feedback saved!");
      await loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "60px 0", color: "#64748b" }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>⏳</div>
        <p style={{ margin: 0, fontSize: 14 }}>Loading organizer profile…</p>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div
        style={{
          padding: "16px",
          borderRadius: 12,
          background: "rgba(239,68,68,0.12)",
          border: "1px solid rgba(239,68,68,0.28)",
          color: "#fca5a5",
          fontSize: 13,
        }}
      >
        ⚠️ {error}
      </div>
    );
  }

  if (!profile) return null;

  const { organizer, events, stats, feedback, myFeedback } = profile;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {/* Hero header */}
      <div
        className="eh-profile-hero"
        style={{
          background: "linear-gradient(145deg,#1e2535,#161b27)",
          padding: "28px 32px",
          borderRadius: 20,
          border: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <div
          style={{
            width: 82,
            height: 82,
            borderRadius: "50%",
            flexShrink: 0,
            background: "linear-gradient(135deg,#6366f1,#ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 34,
            fontWeight: 800,
            color: "#fff",
            boxShadow: "0 0 0 5px rgba(99,102,241,0.18)",
          }}
        >
          {organizer.name?.[0]?.toUpperCase() || "O"}
        </div>

        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 800, color: "#f1f5f9" }}>
            {organizer.name}
          </h2>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "#94a3b8", wordBreak: "break-all" }}>
            {organizer.email}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              style={{
                background: "rgba(139,92,246,0.16)",
                color: "#c4b5fd",
                padding: "4px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              🎪 Organizer Profile
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "rgba(245,158,11,0.12)",
                border: "1px solid rgba(245,158,11,0.28)",
                color: "#fcd34d",
                padding: "4px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <StarDisplay rating={stats.averageRating} size={13} />
              <span>
                {stats.totalReviews > 0
                  ? `${stats.averageRating} / 5 (${stats.totalReviews})`
                  : "No ratings yet"}
              </span>
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="eh-profile-stats">
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#a5b4fc" }}>
              {stats.totalEvents}
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Events Posted</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#34d399" }}>
              {stats.totalRegistrations}
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Registrations</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#fcd34d" }}>
              {stats.totalReviews > 0 ? stats.averageRating : "—"}
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>Avg Rating</div>
          </div>
        </div>
      </div>

      {/* Student Rating & Feedback Form */}
      {canRate && (
        <form
          onSubmit={handleSubmitFeedback}
          style={{
            background: "#1a2030",
            border: "1px solid rgba(245,158,11,0.25)",
            borderRadius: 18,
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div>
            <h3 style={{ margin: "0 0 3px", fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>
              {myFeedback ? "Update Your Rating & Feedback" : "Rate This Organizer"}
            </h3>
            <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>
              Share your experience with {organizer.name}'s events.
            </p>
          </div>

          {error && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                background: "rgba(239,68,68,0.12)",
                border: "1px solid rgba(239,68,68,0.28)",
                color: "#fca5a5",
                fontSize: 12,
              }}
            >
              ⚠️ {error}
            </div>
          )}

          {saveMsg && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                background: "rgba(16,185,129,0.12)",
                border: "1px solid rgba(16,185,129,0.28)",
                color: "#6ee7b7",
                fontSize: 12,
              }}
            >
              ✅ {saveMsg}
            </div>
          )}

          {/* Interactive Star Picker */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverRating || rating);
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                  style={{
                    background: "none",
                    border: "none",
                    padding: "2px 4px",
                    fontSize: 30,
                    lineHeight: 1,
                    color: active ? "#f59e0b" : "rgba(255,255,255,0.18)",
                    transform: active ? "scale(1.1)" : "scale(1)",
                    transition: "transform 0.15s, color 0.15s",
                    cursor: "pointer",
                  }}
                >
                  ★
                </button>
              );
            })}
            {rating > 0 && (
              <span style={{ fontSize: 13, fontWeight: 700, color: "#fcd34d", marginLeft: 8 }}>
                {rating} / 5
              </span>
            )}
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write your feedback about event quality, organization, goodies, etc. (optional)…"
            rows={3}
            maxLength={600}
            style={{
              width: "100%",
              padding: "11px 14px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "#f1f5f9",
              fontSize: 13,
              resize: "vertical",
              outline: "none",
              fontFamily: "'Inter',sans-serif",
            }}
          />

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              disabled={submitting || rating < 1}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "none",
                background:
                  submitting || rating < 1
                    ? "rgba(245,158,11,0.3)"
                    : "linear-gradient(135deg,#f59e0b,#d97706)",
                color: "#0f1117",
                fontSize: 13,
                fontWeight: 800,
                cursor: submitting || rating < 1 ? "not-allowed" : "pointer",
              }}
            >
              {submitting ? "Saving…" : myFeedback ? "Update Feedback" : "Submit Rating & Feedback"}
            </button>
          </div>
        </form>
      )}

      {/* Posted Events Section */}
      <div>
        <h3 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700, color: "#f1f5f9" }}>
          Events Posted ({events.length})
        </h3>
        {events.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "36px 16px",
              background: "#1e2535",
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.06)",
              color: "#64748b",
              fontSize: 13,
            }}
          >
            📭 No events posted yet.
          </div>
        ) : (
          <div className="eh-card-grid eh-stagger">
            {events.map((evt) => (
              <div
                key={evt.id}
                onClick={onEventClick ? () => onEventClick(evt.id) : undefined}
                style={{
                  background: "#1e2535",
                  borderRadius: 14,
                  border: "1px solid rgba(255,255,255,0.06)",
                  overflow: "hidden",
                  cursor: onEventClick ? "pointer" : "default",
                  transition: "transform 0.2s, border-color 0.2s",
                }}
                onMouseEnter={(e) => {
                  if (onEventClick) {
                    e.currentTarget.style.transform = "translateY(-3px)";
                    e.currentTarget.style.borderColor = "rgba(99,102,241,0.35)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (onEventClick) {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                  }
                }}
              >
                {evt.image ? (
                  <img
                    src={evt.image}
                    alt={evt.title}
                    style={{ width: "100%", height: 120, objectFit: "cover" }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: 84,
                      background: "linear-gradient(135deg,#252d42,#2d3654)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 32,
                    }}
                  >
                    🎯
                  </div>
                )}
                <div style={{ padding: "12px 14px" }}>
                  <h4 style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>
                    {evt.title}
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5, color: "#94a3b8" }}>
                    <span>📍 {evt.venue || "TBA"}</span>
                    <span>
                      📅{" "}
                      {evt.event_date
                        ? new Date(evt.event_date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "TBA"}
                    </span>
                    {evt.goodies && (
                      <span style={{ color: "#fcd34d" }}>
                        🎁 {evt.goodies} ·{" "}
                        {Number(evt.goodies_price) > 0 ? `₹${Number(evt.goodies_price)}` : "Free"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ratings & Feedback List */}
      <div>
        <h3 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700, color: "#f1f5f9" }}>
          Student Ratings & Feedback ({feedback.length})
        </h3>
        {feedback.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "36px 16px",
              background: "#1e2535",
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.06)",
              color: "#64748b",
              fontSize: 13,
            }}
          >
            ⭐ No ratings or feedback yet.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {feedback.map((item) => (
              <div
                key={item.id}
                style={{
                  background: "#1e2535",
                  borderRadius: 14,
                  border: "1px solid rgba(255,255,255,0.06)",
                  padding: "14px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#fff",
                      }}
                    >
                      {item.student_name?.[0]?.toUpperCase() || "S"}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#f1f5f9" }}>
                        {item.student_name}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        {new Date(item.updated_at || item.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <StarDisplay rating={item.rating} size={14} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>
                      {item.rating}/5
                    </span>
                  </div>
                </div>
                {item.comment && (
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#cbd5e1", lineHeight: 1.55 }}>
                    {item.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
