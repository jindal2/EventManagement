import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationBell from "../components/NotificationBell";
import ChatWindow from "../components/ChatWindow";
import EventAssistant from "../components/EventAssistant";
import EventVideoModal from "../components/EventVideoModal";
import OrganizerProfileView from "../components/OrganizerProfileView";
import { apiFetch } from "../utils/api.js";

function StudentDashboard() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [allEvents, setAllEvents] = useState([]);
  const [registeredEvents, setRegisteredEvents] = useState([]);
  const [activeTab, setActiveTab] = useState("discover"); // "discover" | "myregistrations" | "profile"
  const [student, setStudent] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [paymentEvent, setPaymentEvent] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [videoEvent, setVideoEvent] = useState(null);
  const [registeredPopupEvent, setRegisteredPopupEvent] = useState(null);
  const [selectedOrganizerId, setSelectedOrganizerId] = useState(null);

  useEffect(() => {
    fetchAllEvents();
    fetchRegisteredEvents();
    fetchStudentInfo();
  }, []);

  const fetchAllEvents = async () => {
    try {
      const res = await apiFetch("/api/events/all");
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to fetch events");
      setAllEvents(data.events || []);
    } catch (err) { console.error(err); }
  };

  const fetchRegisteredEvents = async () => {
    try {
      const res = await apiFetch("/api/events/registered");
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to fetch registered events");
      setRegisteredEvents(data.events || []);
    } catch (err) { console.error(err); }
  };

  const fetchStudentInfo = async () => {
    try {
      const res = await apiFetch("/api/users/me");
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to fetch profile");
      setStudent(data.user);
    } catch (err) { console.error(err); }
  };

  const getGoogleCalendarUrl = (event) => {
    const date = event.event_date.replace(/-/g, "");
    const time = event.event_time ? event.event_time.replace(/:/g, "").slice(0, 6) : "120000";
    const start = `${date}T${time}`;
    const hour = parseInt(time.slice(0, 2));
    const minsSecs = time.slice(2);
    const endHour = String(Math.min(hour + 1, 23)).padStart(2, "0");
    const end = `${date}T${endHour}${minsSecs}`;
    const title = encodeURIComponent(event.title);
    const location = encodeURIComponent(event.venue || "");
    const details = encodeURIComponent("Added from EventHub");
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&location=${location}&details=${details}`;
  };

  const getUpiPaymentUrl = (event) => {
    const params = new URLSearchParams({
      pa: event.goodies_upi_id,
      pn: event.organizer_name || "EventHub Organizer",
      am: Number(event.goodies_price).toFixed(2),
      cu: "INR",
      tn: `Goodies: ${event.title}`,
    });
    return `upi://pay?${params.toString()}`;
  };

  const openPaymentModal = (event) => {
    setCopiedUpi(false);
    setPaymentEvent(event);
  };

  const handleCopyUpi = async (upiId) => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      alert(`UPI ID: ${upiId}`);
    }
  };

  const handleRegister = async (event) => {
    try {
      const res = await apiFetch("/api/events/register", {
        method: "POST",
        body: JSON.stringify({ eventId: event.id }),
      });
      if (!res.ok) throw new Error("Failed to register");
      fetchRegisteredEvents();
      setRegisteredPopupEvent(event);
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const downloadTicket = async (eventId) => {
    try {
      const res = await apiFetch(`/api/events/${eventId}/ticket`);
      if (!res.ok) throw new Error("Failed to download ticket");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ticket_event_${eventId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("Error downloading ticket");
    }
  };

  const handleLogout = () => { localStorage.clear(); navigate("/"); };

  const eventsToDisplay = search.trim() === ""
    ? allEvents
    : allEvents.filter(e => e.title.toLowerCase().includes(search.toLowerCase()));

  /* ── nav button style helpers ── */
  const navBtnActive = {
    display: "flex", alignItems: "center", gap: 7,
    padding: "7px 16px", borderRadius: 8, border: "none",
    background: "rgba(99,102,241,0.18)", color: "#a5b4fc",
    fontSize: 13, fontWeight: 600, cursor: "pointer",
    fontFamily: "'Inter',sans-serif", transition: "all 0.2s",
  };
  const navBtnIdle = {
    ...navBtnActive,
    background: "transparent", color: "#64748b",
  };

  return (
    <div style={{
      display: "flex", flexDirection: "column", height: "100vh",
      background: "#0f1117", fontFamily: "'Inter',sans-serif", color: "#f1f5f9",
    }}>

      {/* ═══ TOP NAVBAR ═══ */}
      <nav className="eh-navbar" style={{
        height: 60, background: "#161b27",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center",
        justifyContent: "space-between",
        padding: "0 24px", flexShrink: 0,
        position: "sticky", top: 0, zIndex: 100,
      }}>
        {/* Left: Logo + nav links */}
        <div className="eh-nav-group" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16, marginRight: 8, flexShrink: 0,
          }}>🎪</div>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginRight: 20 }}>
            EventHub
          </span>

          <button
            style={activeTab === "discover" ? navBtnActive : navBtnIdle}
            onClick={() => setActiveTab("discover")}
            onMouseEnter={e => { if (activeTab !== "discover") e.currentTarget.style.color = "#94a3b8"; }}
            onMouseLeave={e => { if (activeTab !== "discover") e.currentTarget.style.color = "#64748b"; }}
          >
            🏠 Discover
          </button>

          <button
            style={activeTab === "myregistrations" ? navBtnActive : navBtnIdle}
            onClick={() => setActiveTab("myregistrations")}
            onMouseEnter={e => { if (activeTab !== "myregistrations") e.currentTarget.style.color = "#94a3b8"; }}
            onMouseLeave={e => { if (activeTab !== "myregistrations") e.currentTarget.style.color = "#64748b"; }}
          >
            🎫 My Events
            {registeredEvents.length > 0 && (
              <span style={{
                background: "#6366f1", color: "#fff", fontSize: 10, fontWeight: 700,
                borderRadius: 999, padding: "1px 6px", marginLeft: 2,
              }}>{registeredEvents.length}</span>
            )}
          </button>

          <button
            style={activeTab === "profile" ? navBtnActive : navBtnIdle}
            onClick={() => setActiveTab("profile")}
            onMouseEnter={e => { if (activeTab !== "profile") e.currentTarget.style.color = "#94a3b8"; }}
            onMouseLeave={e => { if (activeTab !== "profile") e.currentTarget.style.color = "#64748b"; }}
          >
            👤 Profile
          </button>
        </div>

        {/* Right: Search (discover tab only) + notifications + avatar */}
        <div className="eh-nav-group" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {activeTab === "discover" && (
            <input
              type="text"
              placeholder="🔍 Search events…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="eh-search-input"
              style={{
                padding: "7px 14px", borderRadius: 9,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.04)", color: "#f1f5f9",
                fontSize: 13, outline: "none",
                fontFamily: "'Inter',sans-serif",
              }}
            />
          )}

          <NotificationBell />

          {/* Logout — always visible */}
          <button
            onClick={handleLogout}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "7px 14px", borderRadius: 8,
              border: "1px solid rgba(239,68,68,0.25)",
              background: "rgba(239,68,68,0.08)", color: "#f87171",
              fontSize: 13, fontWeight: 600, cursor: "pointer",
              fontFamily: "'Inter',sans-serif", transition: "all 0.2s",
            }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(239,68,68,0.18)"; e.currentTarget.style.borderColor = "rgba(239,68,68,0.5)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "rgba(239,68,68,0.08)"; e.currentTarget.style.borderColor = "rgba(239,68,68,0.25)"; }}
          >
            🚪 Logout
          </button>
        </div>
      </nav>

      {/* ═══ CONTENT AREA ═══ */}
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

        {/* ── DISCOVER TAB ── */}
        {activeTab === "discover" && (
          <div className="eh-content eh-page-in" style={{ flex: 1, overflowY: "auto" }}>
            <div style={{ marginBottom: 24 }}>
              <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: "#f1f5f9" }}>
                Discover Events
              </h1>
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                Find and register for amazing events happening around you
              </p>
            </div>

            {eventsToDisplay.length === 0 ? (
              <div style={{ textAlign: "center", padding: "100px 0" }}>
                <div style={{ fontSize: 52, marginBottom: 16 }}>🎭</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: "#475569" }}>No events found</p>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>Try a different search term</p>
              </div>
            ) : (
              <div className="eh-card-grid eh-stagger">
                {eventsToDisplay.map(event => {
                  const isRegistered = registeredEvents.some(e => Number(e.id) === Number(event.id));
                  return (
                    <div
                      key={event.id}
                      className="eh-3d-card"
                      style={{
                        background: "#1e2535", borderRadius: 16,
                        border: "1px solid rgba(255,255,255,0.06)",
                        overflow: "hidden",
                        display: "flex", flexDirection: "column",
                      }}
                    >
                      {event.image
                        ? <img src={event.image} alt={event.title} style={{ width: "100%", height: 176, objectFit: "cover" }} />
                        : <div style={{ width: "100%", height: 130, background: "linear-gradient(135deg,#1e2535,#252d42)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 46 }}>🎭</div>
                      }
                      <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column" }}>
                        <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>{event.title}</h3>
                        <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748b", lineHeight: 1.5, flex: 1, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {event.description}
                        </p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 12, color: "#94a3b8", marginBottom: 14 }}>
                          <span>📍 {event.venue || "TBA"}</span>
                          <span>📅 {event.event_date ? new Date(event.event_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "TBA"}</span>
                          <span>⏰ {event.event_time || "TBA"}</span>
                          <span>
                            👤{" "}
                            <button
                              type="button"
                              onClick={() => event.organizer_id && setSelectedOrganizerId(event.organizer_id)}
                              title="View organizer profile & rate"
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                color: "#a5b4fc",
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: event.organizer_id ? "pointer" : "default",
                                textDecoration: "underline",
                                textUnderlineOffset: 2,
                              }}
                            >
                              {event.organizer_name || "Unknown"}
                            </button>{" "}
                            <span style={{ color: "#64748b", fontSize: 11 }}>· Rate ⭐</span>
                          </span>
                          {event.goodies && (
                            <span style={{
                              marginTop: 6,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              alignSelf: "flex-start",
                              background: "rgba(245,158,11,0.12)",
                              border: "1px solid rgba(245,158,11,0.28)",
                              color: "#fcd34d",
                              borderRadius: 8,
                              padding: "4px 9px",
                              fontSize: 11,
                              fontWeight: 600,
                            }}>
                              🎁 Goodies: {event.goodies} · {Number(event.goodies_price) > 0 ? `₹${Number(event.goodies_price)}` : "Free"}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setVideoEvent(event)}
                          style={{
                            padding: "8px 10px",
                            marginBottom: 8,
                            border: "1px solid rgba(139,92,246,0.35)",
                            borderRadius: 10,
                            width: "100%",
                            background: "rgba(139,92,246,0.12)",
                            color: "#c4b5fd",
                            fontSize: 13,
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.2s",
                            fontFamily: "'Inter',sans-serif",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(139,92,246,0.22)"; e.currentTarget.style.borderColor = "rgba(139,92,246,0.55)"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(139,92,246,0.12)"; e.currentTarget.style.borderColor = "rgba(139,92,246,0.35)"; }}
                        >
                          ▶ Watch AI Video
                        </button>
                        <button
                          onClick={() => handleRegister(event)}
                          disabled={isRegistered}
                          style={{
                            padding: "10px", border: "none", borderRadius: 10, width: "100%",
                            background: isRegistered
                              ? "rgba(255,255,255,0.05)"
                              : "linear-gradient(135deg,#6366f1,#8b5cf6)",
                            color: isRegistered ? "#64748b" : "#fff",
                            fontSize: 14, fontWeight: 600,
                            cursor: isRegistered ? "default" : "pointer",
                            transition: "all 0.2s",
                            fontFamily: "'Inter',sans-serif",
                            boxShadow: isRegistered ? "none" : "0 2px 12px rgba(99,102,241,0.25)",
                          }}
                          onMouseEnter={e => { if (!isRegistered) e.currentTarget.style.boxShadow = "0 4px 20px rgba(99,102,241,0.4)"; }}
                          onMouseLeave={e => { if (!isRegistered) e.currentTarget.style.boxShadow = "0 2px 12px rgba(99,102,241,0.25)"; }}
                        >
                          {isRegistered ? "✅ Registered" : "Register Now"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── MY REGISTRATIONS TAB ── */}
        {activeTab === "myregistrations" && (
          <div className="eh-content eh-page-in" style={{ flex: 1, overflowY: "auto" }}>
            <div style={{ marginBottom: 28 }}>
              <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: "#f1f5f9" }}>My Registered Events</h1>
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                {registeredEvents.length} event{registeredEvents.length !== 1 ? "s" : ""} registered
              </p>
            </div>

            {registeredEvents.length === 0 ? (
              <div style={{ textAlign: "center", padding: "100px 0" }}>
                <div style={{ fontSize: 52, marginBottom: 16 }}>📭</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: "#475569" }}>No registrations yet</p>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>Head to Discover to find events</p>
                <button
                  onClick={() => setActiveTab("discover")}
                  style={{
                    marginTop: 20, padding: "10px 24px", borderRadius: 10, border: "none",
                    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                    color: "#fff", fontSize: 14, fontWeight: 600,
                    cursor: "pointer", fontFamily: "'Inter',sans-serif",
                  }}
                >
                  🏠 Browse Events
                </button>
              </div>
            ) : (
              <div className="eh-card-grid-wide eh-stagger">
                {registeredEvents.map(event => (
                  <div
                    key={event.id}
                    className="eh-3d-card"
                    style={{
                      background: "#1e2535", borderRadius: 16,
                      border: "1px solid rgba(255,255,255,0.06)",
                      overflow: "hidden",
                    }}
                  >
                    {/* Event banner */}
                    {event.image
                      ? <img src={event.image} alt={event.title} style={{ width: "100%", height: 140, objectFit: "cover" }} />
                      : <div style={{ width: "100%", height: 100, background: "linear-gradient(135deg,#252d42,#2d3654)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40 }}>🎫</div>
                    }
                    <div style={{ padding: "16px" }}>
                      <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>{event.title}</h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>
                        <span>📅 {event.event_date ? new Date(event.event_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "TBA"}</span>
                        <span>📍 {event.venue || "TBA"}</span>
                        <span>⏰ {event.event_time || "TBA"}</span>
                        {event.goodies && (
                          <span style={{
                            marginTop: 6,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            alignSelf: "flex-start",
                            background: "rgba(245,158,11,0.12)",
                            border: "1px solid rgba(245,158,11,0.28)",
                            color: "#fcd34d",
                            borderRadius: 8,
                            padding: "4px 9px",
                            fontSize: 11,
                            fontWeight: 600,
                          }}>
                            🎁 Goodies: {event.goodies} · {Number(event.goodies_price) > 0 ? `₹${Number(event.goodies_price)}` : "Free"}
                          </span>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {Number(event.goodies_price) > 0 && event.goodies_upi_id && (
                          <button
                            onClick={() => openPaymentModal(event)}
                            style={{
                              padding: "9px 14px", borderRadius: 9,
                              background: "rgba(245,158,11,0.14)", color: "#fcd34d",
                              border: "1px solid rgba(245,158,11,0.35)",
                              fontSize: 13, fontWeight: 600, cursor: "pointer",
                              transition: "all 0.2s", fontFamily: "'Inter',sans-serif",
                              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(245,158,11,0.24)"; e.currentTarget.style.borderColor = "rgba(245,158,11,0.55)"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(245,158,11,0.14)"; e.currentTarget.style.borderColor = "rgba(245,158,11,0.35)"; }}
                          >
                            💳 Pay ₹{Number(event.goodies_price)} for Goodies (UPI / QR)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setVideoEvent(event)}
                          style={{
                            padding: "9px 14px", borderRadius: 9,
                            background: "rgba(139,92,246,0.12)", color: "#c4b5fd",
                            border: "1px solid rgba(139,92,246,0.3)",
                            fontSize: 13, fontWeight: 600, cursor: "pointer",
                            transition: "all 0.2s", fontFamily: "'Inter',sans-serif",
                            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(139,92,246,0.22)"; e.currentTarget.style.borderColor = "rgba(139,92,246,0.55)"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(139,92,246,0.12)"; e.currentTarget.style.borderColor = "rgba(139,92,246,0.3)"; }}
                        >
                          ▶ Watch AI Video
                        </button>
                        <button
                          onClick={() => downloadTicket(event.id)}
                          style={{
                            padding: "9px 14px", borderRadius: 9,
                            background: "rgba(99,102,241,0.1)", color: "#a5b4fc",
                            border: "1px solid rgba(99,102,241,0.2)",
                            fontSize: 13, fontWeight: 600, cursor: "pointer",
                            transition: "all 0.2s", fontFamily: "'Inter',sans-serif",
                            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(99,102,241,0.2)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.4)"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(99,102,241,0.1)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.2)"; }}
                        >
                          🎫 Download Ticket
                        </button>

                        <div style={{ display: "flex", gap: 8 }}>
                          <a
                            href={getGoogleCalendarUrl(event)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ flex: 1, textDecoration: "none" }}
                          >
                            <button style={{
                              width: "100%", padding: "9px 10px", borderRadius: 9,
                              background: "rgba(245,158,11,0.1)", color: "#fbbf24",
                              border: "1px solid rgba(245,158,11,0.2)",
                              fontSize: 13, fontWeight: 600, cursor: "pointer",
                              transition: "all 0.2s", fontFamily: "'Inter',sans-serif",
                              display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                            }}
                              onMouseEnter={e => { e.currentTarget.style.background = "rgba(245,158,11,0.2)"; e.currentTarget.style.borderColor = "rgba(245,158,11,0.4)"; }}
                              onMouseLeave={e => { e.currentTarget.style.background = "rgba(245,158,11,0.1)"; e.currentTarget.style.borderColor = "rgba(245,158,11,0.2)"; }}
                            >
                              📅 Add to Calendar
                            </button>
                          </a>

                          <button
                            onClick={() => setActiveChat({
                              eventId: event.id,
                              otherUserId: event.organizer_id,
                              otherName: event.organizer_name,
                            })}
                            style={{
                              flex: 1, padding: "9px 10px", borderRadius: 9,
                              background: "rgba(16,185,129,0.1)", color: "#34d399",
                              border: "1px solid rgba(16,185,129,0.2)",
                              fontSize: 13, fontWeight: 600, cursor: "pointer",
                              transition: "all 0.2s", fontFamily: "'Inter',sans-serif",
                              display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(16,185,129,0.2)"; e.currentTarget.style.borderColor = "rgba(16,185,129,0.4)"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(16,185,129,0.1)"; e.currentTarget.style.borderColor = "rgba(16,185,129,0.2)"; }}
                          >
                            💬 Chat
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PROFILE TAB ── */}
        {activeTab === "profile" && (
          <div className="eh-content eh-page-in" style={{ flex: 1, overflowY: "auto" }}>
            {student ? (
              <>
                {/* Profile hero */}
                <div className="eh-profile-hero" style={{
                  background: "#1e2535", padding: "32px 36px", borderRadius: 20,
                  border: "1px solid rgba(255,255,255,0.06)", marginBottom: 40,
                }}>
                  <div style={{
                    width: 88, height: 88, borderRadius: "50%", flexShrink: 0,
                    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 36, fontWeight: 800, color: "#fff",
                    boxShadow: "0 0 0 4px rgba(99,102,241,0.2)",
                  }}>
                    {student.name[0].toUpperCase()}
                  </div>
                  <div>
                    <h2 style={{ margin: "0 0 4px", fontSize: 28, fontWeight: 800, color: "#f1f5f9" }}>
                      {student.name}
                    </h2>
                    <p style={{ margin: "0 0 12px", fontSize: 14, color: "#94a3b8" }}>{student.email}</p>
                    <span style={{
                      display: "inline-flex", alignItems: "center",
                      background: "rgba(99,102,241,0.15)", color: "#a5b4fc",
                      padding: "4px 14px", borderRadius: 999,
                      fontSize: 12, fontWeight: 600,
                    }}>
                      🎓 Student Account
                    </span>
                  </div>

                  {/* Stats */}
                  <div className="eh-profile-stats">
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 30, fontWeight: 800, color: "#a5b4fc" }}>
                        {registeredEvents.length}
                      </div>
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Registered</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 30, fontWeight: 800, color: "#34d399" }}>
                        {allEvents.length}
                      </div>
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Available</div>
                    </div>
                  </div>
                </div>

                {/* Upcoming registered events */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>
                    My Registrations
                  </h3>
                  <button
                    onClick={() => setActiveTab("myregistrations")}
                    style={{
                      padding: "6px 14px", borderRadius: 8, border: "none",
                      background: "rgba(99,102,241,0.12)", color: "#a5b4fc",
                      fontSize: 12, fontWeight: 600, cursor: "pointer",
                      fontFamily: "'Inter',sans-serif",
                    }}
                  >View all →</button>
                </div>

                {registeredEvents.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "48px 0" }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                    <p style={{ fontSize: 15, fontWeight: 500, color: "#475569" }}>No registrations yet</p>
                    <button
                      onClick={() => setActiveTab("discover")}
                      style={{
                        marginTop: 16, padding: "9px 22px", borderRadius: 10, border: "none",
                        background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                        color: "#fff", fontSize: 13, fontWeight: 600,
                        cursor: "pointer", fontFamily: "'Inter',sans-serif",
                      }}
                    >🏠 Discover Events</button>
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
                    {registeredEvents.slice(0, 6).map(event => (
                      <div key={event.id} style={{
                        background: "#1e2535", borderRadius: 14,
                        border: "1px solid rgba(255,255,255,0.06)",
                        padding: "16px", display: "flex", gap: 14, alignItems: "flex-start",
                        transition: "border-color 0.2s",
                      }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = "rgba(99,102,241,0.25)"}
                        onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)"}
                      >
                        {event.image
                          ? <img src={event.image} alt={event.title} style={{ width: 60, height: 60, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                          : <div style={{ width: 60, height: 60, borderRadius: 10, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0 }}>🎭</div>
                        }
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h4 style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 600, color: "#f1f5f9", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {event.title}
                          </h4>
                          <div style={{ fontSize: 11, color: "#94a3b8" }}>📅 {event.event_date ? new Date(event.event_date).toLocaleDateString() : "TBA"}</div>
                          <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>📍 {event.venue || "TBA"}</div>
                          <button
                            onClick={() => downloadTicket(event.id)}
                            style={{
                              marginTop: 10, padding: "4px 10px", borderRadius: 6,
                              background: "rgba(99,102,241,0.1)", color: "#a5b4fc",
                              border: "1px solid rgba(99,102,241,0.2)",
                              fontSize: 11, fontWeight: 600, cursor: "pointer",
                              fontFamily: "'Inter',sans-serif",
                            }}
                          >🎫 Download Ticket</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div style={{ textAlign: "center", padding: "100px 0", color: "#475569" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
                <p>Loading profile…</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═══ UPI / QR PAYMENT MODAL ═══ */}
      {paymentEvent && (
        <div
          onClick={() => setPaymentEvent(null)}
          style={{
            position: "fixed", inset: 0,
            backdropFilter: "blur(8px)", background: "rgba(0,0,0,0.65)",
            display: "flex", justifyContent: "center", alignItems: "center",
            zIndex: 350, padding: 16,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: "#1e2535", width: "100%", maxWidth: 420,
              borderRadius: 20, border: "1px solid rgba(245,158,11,0.25)",
              padding: "28px 24px", boxShadow: "0 24px 80px rgba(0,0,0,0.65)",
              color: "#f1f5f9", fontFamily: "'Inter',sans-serif",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: "#fcd34d", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  🎁 Goodies Payment (UPI / QR)
                </div>
                <h3 style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 800, color: "#f1f5f9" }}>
                  {paymentEvent.title}
                </h3>
              </div>
              <button
                onClick={() => setPaymentEvent(null)}
                style={{
                  background: "rgba(255,255,255,0.06)", border: "none",
                  color: "#94a3b8", borderRadius: 8, width: 32, height: 32,
                  fontSize: 16, cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <div style={{
              background: "rgba(245,158,11,0.08)",
              border: "1px solid rgba(245,158,11,0.22)",
              borderRadius: 12,
              padding: "12px 14px",
              marginBottom: 18,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}>
              <div style={{ fontSize: 12, color: "#cbd5e1", lineHeight: 1.4 }}>
                <strong style={{ color: "#fcd34d" }}>Includes:</strong> {paymentEvent.goodies}
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#fcd34d", flexShrink: 0 }}>
                ₹{Number(paymentEvent.goodies_price)}
              </div>
            </div>

            {/* QR Code */}
            <div style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              background: "#ffffff", borderRadius: 16, padding: 16, marginBottom: 18,
            }}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(getUpiPaymentUrl(paymentEvent))}`}
                alt="UPI Payment QR Code"
                style={{ width: 180, height: 180, display: "block" }}
              />
              <span style={{ marginTop: 8, fontSize: 11, color: "#475569", fontWeight: 600 }}>
                Scan with GPay, PhonePe, Paytm, or any UPI app
              </span>
            </div>

            {/* UPI ID copy box */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 10, padding: "10px 12px", marginBottom: 16,
            }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>UPI ID</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9", wordBreak: "break-all" }}>
                  {paymentEvent.goodies_upi_id}
                </div>
              </div>
              <button
                onClick={() => handleCopyUpi(paymentEvent.goodies_upi_id)}
                style={{
                  padding: "6px 12px", borderRadius: 8, border: "none",
                  background: copiedUpi ? "rgba(16,185,129,0.2)" : "rgba(99,102,241,0.2)",
                  color: copiedUpi ? "#6ee7b7" : "#a5b4fc",
                  fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0,
                }}
              >
                {copiedUpi ? "✅ Copied" : "Copy"}
              </button>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <a
                href={getUpiPaymentUrl(paymentEvent)}
                style={{ flex: 1, textDecoration: "none" }}
              >
                <button
                  type="button"
                  style={{
                    width: "100%", padding: "11px", border: "none", borderRadius: 10,
                    background: "linear-gradient(135deg,#f59e0b,#d97706)",
                    color: "#0f1117", fontSize: 13, fontWeight: 700, cursor: "pointer",
                  }}
                >
                  Open UPI App
                </button>
              </a>
              <button
                type="button"
                onClick={() => setPaymentEvent(null)}
                style={{
                  padding: "11px 18px", border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 10, background: "transparent", color: "#cbd5e1",
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ CHAT MODAL ═══ */}
      {activeChat && (
        <div style={{
          position: "fixed", inset: 0,
          backdropFilter: "blur(8px)", background: "rgba(0,0,0,0.45)",
          display: "flex", justifyContent: "center", alignItems: "center", zIndex: 300,
        }}>
          <div className="eh-modal-chat" style={{
            background: "#1e2535", width: 460, height: 600,
            borderRadius: 20, border: "1px solid rgba(255,255,255,0.08)",
            padding: 16, boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
          }}>
            <ChatWindow
              eventId={activeChat.eventId}
              otherUserId={activeChat.otherUserId}
              otherName={activeChat.otherName}
              currentUserId={Number(student?.id)}
              onClose={() => setActiveChat(null)}
            />
          </div>
        </div>
      )}
      {/* ═══ EXCITING REGISTRATION SUCCESS POPUP ═══ */}
      {registeredPopupEvent && (
        <div
          onClick={() => setRegisteredPopupEvent(null)}
          style={{
            position: "fixed",
            inset: 0,
            backdropFilter: "blur(10px)",
            background: "rgba(5,7,12,0.72)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 420,
            padding: 16,
            fontFamily: "'Inter',sans-serif",
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              position: "relative",
              overflow: "hidden",
              width: "100%",
              maxWidth: 440,
              background: "linear-gradient(160deg,#1e2535 0%,#141926 100%)",
              borderRadius: 24,
              border: "1px solid rgba(99,102,241,0.45)",
              padding: "32px 26px 26px",
              boxShadow: "0 28px 90px rgba(0,0,0,0.7), 0 0 60px rgba(99,102,241,0.28)",
              textAlign: "center",
              animation: "regPopIn 0.42s cubic-bezier(0.22, 1.3, 0.36, 1)",
            }}
          >
            {/* Confetti burst */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
              {[
                { left: "8%", color: "#f59e0b", delay: "0s", dur: "2.4s", rot: "25deg" },
                { left: "18%", color: "#ec4899", delay: "0.15s", dur: "2.8s", rot: "-40deg" },
                { left: "30%", color: "#6366f1", delay: "0.05s", dur: "2.2s", rot: "60deg" },
                { left: "44%", color: "#10b981", delay: "0.2s", dur: "2.6s", rot: "-20deg" },
                { left: "58%", color: "#38bdf8", delay: "0.1s", dur: "2.5s", rot: "45deg" },
                { left: "70%", color: "#f43f5e", delay: "0.25s", dur: "2.9s", rot: "-55deg" },
                { left: "82%", color: "#a855f7", delay: "0.08s", dur: "2.3s", rot: "35deg" },
                { left: "92%", color: "#facc15", delay: "0.18s", dur: "2.7s", rot: "-30deg" },
              ].map((c, idx) => (
                <span
                  key={idx}
                  style={{
                    position: "absolute",
                    top: -12,
                    left: c.left,
                    width: 8,
                    height: 14,
                    borderRadius: 2,
                    background: c.color,
                    opacity: 0.9,
                    transform: `rotate(${c.rot})`,
                    animation: `confettiFall ${c.dur} ease-in ${c.delay} infinite`,
                  }}
                />
              ))}
            </div>

            {/* Close icon */}
            <button
              type="button"
              onClick={() => setRegisteredPopupEvent(null)}
              aria-label="Close popup"
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                width: 30,
                height: 30,
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.08)",
                color: "#94a3b8",
                cursor: "pointer",
                fontSize: 14,
                zIndex: 2,
              }}
            >
              ✕
            </button>

            {/* Animated badge icon */}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                width: 78,
                height: 78,
                margin: "0 auto 16px",
                borderRadius: "50%",
                background: "linear-gradient(135deg,#6366f1,#ec4899)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 38,
                boxShadow: "0 0 0 8px rgba(99,102,241,0.16), 0 12px 30px rgba(236,72,153,0.4)",
                animation: "badgeBounce 0.65s cubic-bezier(0.22, 1.4, 0.36, 1)",
              }}
            >
              🎉
            </div>

            <div style={{ position: "relative", zIndex: 1 }}>
              <span
                style={{
                  display: "inline-block",
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: "rgba(16,185,129,0.15)",
                  border: "1px solid rgba(16,185,129,0.35)",
                  color: "#6ee7b7",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: 10,
                }}
              >
                ✅ Seat Confirmed
              </span>

              <h2 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 900, color: "#f8fafc" }}>
                You're In!
              </h2>
              <p style={{ margin: "0 0 18px", fontSize: 13, color: "#94a3b8", lineHeight: 1.5 }}>
                Successfully registered for <strong style={{ color: "#e2e8f0" }}>{registeredPopupEvent.title}</strong>.
              </p>

              {/* Event summary box */}
              <div
                style={{
                  background: "rgba(15,17,23,0.65)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 14,
                  padding: "14px 16px",
                  textAlign: "left",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  fontSize: 13,
                  color: "#cbd5e1",
                  marginBottom: 14,
                }}
              >
                <span>
                  📅 <strong>Date:</strong>{" "}
                  {registeredPopupEvent.event_date
                    ? new Date(registeredPopupEvent.event_date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
                    : "TBA"}
                </span>
                <span>⏰ <strong>Time:</strong> {registeredPopupEvent.event_time || "TBA"}</span>
                <span>📍 <strong>Venue:</strong> {registeredPopupEvent.venue || "TBA"}</span>
                {registeredPopupEvent.goodies && (
                  <span style={{ color: "#fcd34d" }}>
                    🎁 <strong>Goodies:</strong> {registeredPopupEvent.goodies} ·{" "}
                    {Number(registeredPopupEvent.goodies_price) > 0
                      ? `₹${Number(registeredPopupEvent.goodies_price)}`
                      : "Free"}
                  </span>
                )}
              </div>

              <p style={{ margin: "0 0 18px", fontSize: 11.5, color: "#94a3b8" }}>
                📧 We'll also email you a reminder <strong style={{ color: "#a5b4fc" }}>4 hours before</strong> the event starts!
              </p>

              {/* Paid goodies CTA if applicable */}
              {Number(registeredPopupEvent.goodies_price) > 0 && registeredPopupEvent.goodies_upi_id && (
                <button
                  type="button"
                  onClick={() => {
                    const evt = registeredPopupEvent;
                    setRegisteredPopupEvent(null);
                    openPaymentModal(evt);
                  }}
                  style={{
                    width: "100%",
                    padding: "11px",
                    marginBottom: 10,
                    border: "1px solid rgba(245,158,11,0.45)",
                    borderRadius: 12,
                    background: "linear-gradient(135deg,#f59e0b,#d97706)",
                    color: "#0f1117",
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  💳 Pay ₹{Number(registeredPopupEvent.goodies_price)} for Goodies (UPI / QR)
                </button>
              )}

              {/* Quick actions */}
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <button
                  type="button"
                  onClick={() => downloadTicket(registeredPopupEvent.id)}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: 10,
                    border: "1px solid rgba(99,102,241,0.3)",
                    background: "rgba(99,102,241,0.12)",
                    color: "#a5b4fc",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🎫 Download Ticket
                </button>
                <a
                  href={getGoogleCalendarUrl(registeredPopupEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ flex: 1, textDecoration: "none" }}
                >
                  <button
                    type="button"
                    style={{
                      width: "100%",
                      padding: "10px",
                      borderRadius: 10,
                      border: "1px solid rgba(245,158,11,0.28)",
                      background: "rgba(245,158,11,0.1)",
                      color: "#fbbf24",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    📅 Add to Calendar
                  </button>
                </a>
              </div>

              <button
                type="button"
                onClick={() => setRegisteredPopupEvent(null)}
                style={{
                  width: "100%",
                  padding: "11px",
                  border: "none",
                  borderRadius: 12,
                  background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 6px 22px rgba(99,102,241,0.4)",
                }}
              >
                Awesome, Let's Go! 🚀
              </button>
            </div>
          </div>

          <style>{`
            @keyframes regPopIn {
              from { opacity: 0; transform: scale(0.84) translateY(16px); }
              to { opacity: 1; transform: scale(1) translateY(0); }
            }
            @keyframes badgeBounce {
              0% { transform: scale(0.3); opacity: 0; }
              65% { transform: scale(1.12); opacity: 1; }
              100% { transform: scale(1); }
            }
            @keyframes confettiFall {
              0% { transform: translateY(-10px) rotate(0deg); opacity: 1; }
              100% { transform: translateY(460px) rotate(320deg); opacity: 0; }
            }
          `}</style>
        </div>
      )}

      {/* ═══ AI PROMO VIDEO MODAL ═══ */}
      {videoEvent && (
        <EventVideoModal
          event={videoEvent}
          isRegistered={registeredEvents.some(e => Number(e.id) === Number(videoEvent.id))}
          onRegister={(evt) => handleRegister(evt)}
          onClose={() => setVideoEvent(null)}
        />
      )}

      {/* ═══ ORGANIZER PROFILE & RATING MODAL ═══ */}
      {selectedOrganizerId && (
        <div
          onClick={() => setSelectedOrganizerId(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 430,
            background: "rgba(5,7,12,0.78)",
            backdropFilter: "blur(10px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
            fontFamily: "'Inter',sans-serif",
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="eh-modal-in"
            style={{
              width: "100%",
              maxWidth: 860,
              maxHeight: "90vh",
              background: "#131722",
              borderRadius: 22,
              border: "1px solid rgba(99,102,241,0.3)",
              boxShadow: "0 28px 90px rgba(0,0,0,0.75)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 20px",
                background: "#161b27",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: "#f1f5f9" }}>
                Organizer Profile & Ratings
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrganizerId(null)}
                aria-label="Close organizer profile"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: "none",
                  background: "rgba(255,255,255,0.08)",
                  color: "#e2e8f0",
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>
              <OrganizerProfileView organizerId={selectedOrganizerId} canRate={true} />
            </div>
          </div>
        </div>
      )}

      {/* ═══ AI MULTILINGUAL EVENT ASSISTANT ═══ */}
      <EventAssistant />
    </div>
  );
}

export default StudentDashboard;
