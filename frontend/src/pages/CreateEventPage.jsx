import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "../utils/api.js";

function CreateEventPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    image: "",
    venue: "",
    goodies: "",
    goodies_price: "",
    goodies_upi_id: "",
    event_date: "",
    event_time: "",
  });
  const [hasGoodies, setHasGoodies] = useState(false);
  const [isGoodiesPaid, setIsGoodiesPaid] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiMode, setAiMode] = useState(null); // "generate" | "optimize"
  const [loadingLocation, setLoadingLocation] = useState(false);

  const getTodayDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const today = getTodayDate();

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!formData.event_date || formData.event_date < getTodayDate()) {
      setError("Event date cannot be in the past. Please select today or a future date.");
      return;
    }

    if (hasGoodies && isGoodiesPaid) {
      if (!formData.goodies.trim()) {
        setError("Please describe the goodies before setting a price.");
        return;
      }
      const parsedPrice = Number(formData.goodies_price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        setError("Please enter a valid goodies price greater than 0.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+$/.test(formData.goodies_upi_id.trim())) {
        setError("Please enter a valid UPI ID (e.g. yourname@okicici) for paid goodies.");
        return;
      }
    }

    try {
      const res = await fetch(`${API_BASE}/api/events/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          goodies: hasGoodies ? formData.goodies.trim() : "",
          goodies_price: hasGoodies && isGoodiesPaid ? Number(formData.goodies_price) : null,
          goodies_upi_id: hasGoodies && isGoodiesPaid ? formData.goodies_upi_id.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to create event");
      setSuccess("Event created successfully!");
      setTimeout(() => navigate("/organizer"), 1200);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAIDescription = async (optimize = false) => {
    if (!optimize) {
      if (!formData.title || !formData.venue || !formData.event_date || !formData.event_time) {
        setError("Please fill in Title, Venue, Date and Time before generating a description.");
        return;
      }
    }
    setLoadingAI(true);
    setAiMode(optimize ? "optimize" : "generate");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/ai/event-description`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: formData.title,
          venue: formData.venue,
          event_date: formData.event_date,
          event_time: formData.event_time,
          description: optimize ? formData.description : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "AI generation failed");
      setFormData((prev) => ({ ...prev, description: data.description }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAI(false);
      setAiMode(null);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }

    setLoadingLocation(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          if (!res.ok) throw new Error("Reverse geocoding failed");
          const data = await res.json();
          const locationText =
            data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          setFormData((prev) => ({ ...prev, venue: locationText }));
        } catch {
          // Fallback to raw coordinates if reverse geocoding is unavailable
          setFormData((prev) => ({
            ...prev,
            venue: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
          }));
        } finally {
          setLoadingLocation(false);
        }
      },
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError("Location permission denied. Please allow location access in your browser.");
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setError("Unable to determine your current location.");
        } else {
          setError("Location request timed out. Please try again or enter the venue manually.");
        }
        setLoadingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "#f1f5f9",
    fontSize: 14,
    fontFamily: "'Inter', sans-serif",
    outline: "none",
    transition: "border-color 0.2s",
  };

  const labelStyle = {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#94a3b8",
    marginBottom: 6,
    fontFamily: "'Inter', sans-serif",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0f1117",
      fontFamily: "'Inter', sans-serif",
      color: "#f1f5f9",
    }}>
      {/* Navbar */}
      <nav className="eh-create-nav" style={{
        height: 60,
        background: "#161b27",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 28px",
        position: "sticky",
        top: 0,
        zIndex: 100,
        gap: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
          }}>🎪</div>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>EventHub</span>
          <span style={{ color: "rgba(255,255,255,0.15)", fontSize: 18, marginLeft: 4 }}>/</span>
          <span style={{ fontSize: 14, color: "#94a3b8", fontWeight: 500 }}>Create Event</span>
        </div>
        <button
          onClick={() => navigate("/organizer")}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "7px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.08)",
            background: "transparent", color: "#94a3b8",
            fontSize: 13, fontWeight: 500, cursor: "pointer",
            transition: "all 0.2s",
          }}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; e.currentTarget.style.color = "#f1f5f9"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }}
        >
          ← Back to Dashboard
        </button>
      </nav>

      {/* Page Body */}
      <div className="eh-create-body eh-page-in" style={{ maxWidth: 680, margin: "48px auto", padding: "0 24px 80px" }}>
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ margin: "0 0 6px", fontSize: 28, fontWeight: 800, color: "#f1f5f9" }}>
            Create New Event
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>
            Fill in the details below. Use AI to generate or optimize your description.
          </p>
        </div>

        {error && (
          <div style={{
            marginBottom: 20, padding: "12px 16px", borderRadius: 10,
            background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
            color: "#fca5a5", fontSize: 13, fontWeight: 500,
          }}>
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div style={{
            marginBottom: 20, padding: "12px 16px", borderRadius: 10,
            background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)",
            color: "#6ee7b7", fontSize: 13, fontWeight: 500,
          }}>
            ✅ {success}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>

          {/* Title */}
          <div>
            <label style={labelStyle}>Event Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Tech Innovation Summit 2026"
              style={inputStyle}
              required
              onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
            />
          </div>

          {/* Description + AI */}
          <div>
            <div className="eh-field-header" style={{ marginBottom: 6 }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Description *</label>
              <div style={{ display: "flex", gap: 8 }}>
                {/* Generate button */}
                <button
                  type="button"
                  disabled={loadingAI}
                  onClick={() => handleAIDescription(false)}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "6px 14px", borderRadius: 8, border: "none",
                    background: loadingAI && aiMode === "generate"
                      ? "rgba(99,102,241,0.3)"
                      : "linear-gradient(135deg,#6366f1,#818cf8)",
                    color: "#fff", fontSize: 12, fontWeight: 600,
                    cursor: loadingAI ? "not-allowed" : "pointer",
                    transition: "all 0.2s", opacity: loadingAI ? 0.7 : 1,
                    boxShadow: "0 2px 12px rgba(99,102,241,0.3)",
                  }}
                  onMouseEnter={e => { if (!loadingAI) e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
                >
                  {loadingAI && aiMode === "generate" ? (
                    <>
                      <span style={{ display: "inline-block", animation: "spin 1s linear infinite" }}>⏳</span>
                      Generating…
                    </>
                  ) : (
                    <>✨ Generate with AI</>
                  )}
                </button>

                {/* Optimize button */}
                <button
                  type="button"
                  disabled={loadingAI || !formData.description}
                  onClick={() => handleAIDescription(true)}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "6px 14px", borderRadius: 8, border: "none",
                    background: loadingAI && aiMode === "optimize"
                      ? "rgba(139,92,246,0.3)"
                      : !formData.description
                      ? "rgba(255,255,255,0.05)"
                      : "linear-gradient(135deg,#8b5cf6,#a78bfa)",
                    color: !formData.description ? "#475569" : "#fff",
                    fontSize: 12, fontWeight: 600,
                    cursor: loadingAI || !formData.description ? "not-allowed" : "pointer",
                    transition: "all 0.2s", opacity: loadingAI ? 0.7 : 1,
                    boxShadow: formData.description ? "0 2px 12px rgba(139,92,246,0.3)" : "none",
                  }}
                  onMouseEnter={e => { if (!loadingAI && formData.description) e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
                >
                  {loadingAI && aiMode === "optimize" ? (
                    <>
                      <span style={{ display: "inline-block", animation: "spin 1s linear infinite" }}>⏳</span>
                      Optimizing…
                    </>
                  ) : (
                    <>🔧 Optimize</>
                  )}
                </button>
              </div>
            </div>

            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe your event… or use AI to generate one."
              style={{ ...inputStyle, resize: "vertical", minHeight: 140, lineHeight: 1.6 }}
              rows={5}
              required
              onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
            />

            {/* AI hint */}
            <p style={{ margin: "6px 0 0", fontSize: 11, color: "#475569" }}>
              💡 Fill in the title, venue &amp; date first for better AI results.
            </p>
          </div>

          {/* Image URL */}
          <div>
            <label style={labelStyle}>Image URL</label>
            <input
              type="text"
              name="image"
              value={formData.image}
              onChange={handleChange}
              placeholder="https://example.com/event-banner.jpg"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
            />
          </div>

          {/* Venue */}
          <div>
            <div className="eh-field-header" style={{ marginBottom: 6 }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Venue</label>
              <button
                type="button"
                disabled={loadingLocation}
                onClick={handleUseCurrentLocation}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "6px 14px", borderRadius: 8, border: "none",
                  background: loadingLocation
                    ? "rgba(14,165,233,0.3)"
                    : "linear-gradient(135deg,#0ea5e9,#0284c7)",
                  color: "#fff", fontSize: 12, fontWeight: 600,
                  cursor: loadingLocation ? "not-allowed" : "pointer",
                  transition: "all 0.2s", opacity: loadingLocation ? 0.7 : 1,
                  boxShadow: "0 2px 12px rgba(14,165,233,0.25)",
                }}
                onMouseEnter={e => { if (!loadingLocation) e.currentTarget.style.transform = "translateY(-1px)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
              >
                {loadingLocation ? (
                  <>
                    <span style={{ display: "inline-block", animation: "spin 1s linear infinite" }}>⏳</span>
                    Getting location…
                  </>
                ) : (
                  <>📍 Use Current Location</>
                )}
              </button>
            </div>
            <input
              type="text"
              name="venue"
              value={formData.venue}
              onChange={handleChange}
              placeholder="e.g. Auditorium Block A, Main Campus"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
              onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
            />
          </div>

          {/* Date & Time */}
          <div className="eh-form-row">
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Date *</label>
              <input
                type="date"
                name="event_date"
                value={formData.event_date}
                onChange={handleChange}
                min={today}
                style={{ ...inputStyle, colorScheme: "dark" }}
                required
                onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
                onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
              />
              <p style={{ margin: "6px 0 0", fontSize: 11, color: "#475569" }}>
                Past dates are disabled.
              </p>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Time *</label>
              <input
                type="time"
                name="event_time"
                value={formData.event_time}
                onChange={handleChange}
                style={{ ...inputStyle, colorScheme: "dark" }}
                required
                onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.5)"}
                onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
              />
            </div>
          </div>

          {/* Optional Goodies for Students */}
          <div style={{
            padding: "16px",
            borderRadius: 12,
            border: hasGoodies
              ? "1px solid rgba(245,158,11,0.35)"
              : "1px solid rgba(255,255,255,0.08)",
            background: hasGoodies
              ? "rgba(245,158,11,0.06)"
              : "rgba(255,255,255,0.02)",
            transition: "all 0.2s",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>
                  🎁 Goodies for Students <span style={{ color: "#64748b", fontWeight: 500 }}>(Optional)</span>
                </div>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
                  Turn on if attendees will receive swag, certificates, or perks.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hasGoodies}
                onClick={() => {
                  setHasGoodies((prev) => {
                    if (prev) {
                      setIsGoodiesPaid(false);
                      setFormData((f) => ({
                        ...f,
                        goodies: "",
                        goodies_price: "",
                        goodies_upi_id: "",
                      }));
                    }
                    return !prev;
                  });
                }}
                style={{
                  width: 44,
                  height: 24,
                  borderRadius: 999,
                  border: "none",
                  background: hasGoodies
                    ? "linear-gradient(135deg,#f59e0b,#d97706)"
                    : "rgba(255,255,255,0.12)",
                  position: "relative",
                  cursor: "pointer",
                  flexShrink: 0,
                  transition: "background 0.2s",
                  padding: 0,
                }}
              >
                <span style={{
                  position: "absolute",
                  top: 3,
                  left: hasGoodies ? 23 : 3,
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: "#fff",
                  transition: "left 0.2s",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                }} />
              </button>
            </div>

            {hasGoodies && (
              <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={labelStyle}>What goodies will students receive?</label>
                  <input
                    type="text"
                    name="goodies"
                    value={formData.goodies}
                    onChange={handleChange}
                    placeholder="e.g. T-shirt, stickers, certificate, refreshments"
                    style={inputStyle}
                    onFocus={e => e.target.style.borderColor = "rgba(245,158,11,0.5)"}
                    onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
                  />
                </div>

                {/* Free vs Paid toggle */}
                <div>
                  <label style={labelStyle}>Goodies Pricing</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsGoodiesPaid(false);
                        setFormData((f) => ({ ...f, goodies_price: "", goodies_upi_id: "" }));
                      }}
                      style={{
                        flex: 1,
                        padding: "9px 12px",
                        borderRadius: 9,
                        border: !isGoodiesPaid
                          ? "1px solid rgba(16,185,129,0.5)"
                          : "1px solid rgba(255,255,255,0.08)",
                        background: !isGoodiesPaid
                          ? "rgba(16,185,129,0.14)"
                          : "rgba(255,255,255,0.03)",
                        color: !isGoodiesPaid ? "#6ee7b7" : "#94a3b8",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                        fontFamily: "'Inter', sans-serif",
                      }}
                    >
                      🎉 Free Goodies
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsGoodiesPaid(true)}
                      style={{
                        flex: 1,
                        padding: "9px 12px",
                        borderRadius: 9,
                        border: isGoodiesPaid
                          ? "1px solid rgba(245,158,11,0.5)"
                          : "1px solid rgba(255,255,255,0.08)",
                        background: isGoodiesPaid
                          ? "rgba(245,158,11,0.14)"
                          : "rgba(255,255,255,0.03)",
                        color: isGoodiesPaid ? "#fcd34d" : "#94a3b8",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                        fontFamily: "'Inter', sans-serif",
                      }}
                    >
                      💳 Paid (UPI / QR)
                    </button>
                  </div>
                </div>

                {isGoodiesPaid && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="eh-form-row">
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>Price (₹) *</label>
                        <input
                          type="number"
                          name="goodies_price"
                          min="1"
                          step="0.01"
                          value={formData.goodies_price}
                          onChange={handleChange}
                          placeholder="e.g. 199"
                          style={inputStyle}
                          required={isGoodiesPaid}
                          onFocus={e => e.target.style.borderColor = "rgba(245,158,11,0.5)"}
                          onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
                        />
                      </div>
                      <div style={{ flex: 1.5 }}>
                        <label style={labelStyle}>Organizer UPI ID *</label>
                        <input
                          type="text"
                          name="goodies_upi_id"
                          value={formData.goodies_upi_id}
                          onChange={handleChange}
                          placeholder="e.g. yourname@okicici"
                          style={inputStyle}
                          required={isGoodiesPaid}
                          onFocus={e => e.target.style.borderColor = "rgba(245,158,11,0.5)"}
                          onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.08)"}
                        />
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: 11, color: "#94a3b8" }}>
                      💡 Students will see your UPI ID and a scannable QR code
                      {Number(formData.goodies_price) > 0 ? ` for ₹${Number(formData.goodies_price)}` : ""} to pay for goodies.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            style={{
              marginTop: 8,
              padding: "13px",
              border: "none",
              borderRadius: 12,
              background: "linear-gradient(135deg,#10b981,#059669)",
              color: "#fff",
              fontSize: 15,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s",
              boxShadow: "0 4px 20px rgba(16,185,129,0.25)",
              fontFamily: "'Inter', sans-serif",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(16,185,129,0.35)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 4px 20px rgba(16,185,129,0.25)"; }}
          >
            🚀 Create Event
          </button>
        </form>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

export default CreateEventPage;
