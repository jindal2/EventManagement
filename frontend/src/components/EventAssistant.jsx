import { useState, useRef, useEffect } from "react";
import { apiFetch } from "../utils/api.js";

const LANGUAGES = [
  { value: "auto", label: "Auto-detect" },
  { value: "English", label: "English" },
  { value: "Hindi", label: "हिन्दी (Hindi)" },
  { value: "Punjabi", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { value: "Bengali", label: "বাংলা (Bengali)" },
  { value: "Marathi", label: "मराठी (Marathi)" },
  { value: "Tamil", label: "தமிழ் (Tamil)" },
  { value: "Telugu", label: "తెలుగు (Telugu)" },
  { value: "Gujarati", label: "ગુજરાતી (Gujarati)" },
  { value: "Spanish", label: "Español (Spanish)" },
  { value: "French", label: "Français (French)" },
];

const QUICK_PROMPTS = [
  { lang: "auto", text: "What is the next upcoming event?" },
  { lang: "Hindi", text: "अगला टेक्निकल इवेंट कब है?" },
  { lang: "Punjabi", text: "ਅਗਲਾ ਇਵੈਂਟ ਕਦੋਂ ਹੈ?" },
  { lang: "auto", text: "Which events include goodies?" },
];

export default function EventAssistant() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("auto");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendQuestion = async (textOverride, langOverride) => {
    const question = (textOverride ?? input).trim();
    const chosenLang = langOverride ?? language;
    if (!question || loading) return;

    if (langOverride) setLanguage(langOverride);
    setError("");
    setInput("");

    const nextMessages = [...messages, { role: "user", text: question }];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const res = await apiFetch("/api/ai/assistant", {
        method: "POST",
        body: JSON.stringify({
          question,
          language: chosenLang,
          history: nextMessages.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to get AI response.");
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion();
  };

  return (
    <>
      {/* Floating launcher button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 250,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "12px 18px",
            borderRadius: 999,
            border: "1px solid rgba(165,180,252,0.35)",
            background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
            color: "#fff",
            fontSize: 14,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 10px 30px rgba(99,102,241,0.45)",
            fontFamily: "'Inter',sans-serif",
            transition: "transform 0.2s, box-shadow 0.2s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow = "0 14px 36px rgba(99,102,241,0.6)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 10px 30px rgba(99,102,241,0.45)";
          }}
        >
          <span>✨</span>
          <span>Ask AI</span>
        </button>
      )}

      {/* Assistant drawer */}
      {open && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 260,
            width: "min(400px, calc(100vw - 32px))",
            height: "min(560px, calc(100vh - 48px))",
            background: "#161b27",
            borderRadius: 20,
            border: "1px solid rgba(99,102,241,0.3)",
            boxShadow: "0 24px 80px rgba(0,0,0,0.65)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            fontFamily: "'Inter',sans-serif",
            color: "#f1f5f9",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "14px 16px",
              background: "linear-gradient(135deg,rgba(99,102,241,0.2),rgba(139,92,246,0.12))",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 17,
                  }}
                >
                  🌐
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>
                    AI Event Assistant
                  </div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    Ask in English, Hindi, Punjabi & more
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setError("");
                    }}
                    title="Clear conversation"
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "none",
                      color: "#94a3b8",
                      borderRadius: 8,
                      padding: "5px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "none",
                    color: "#94a3b8",
                    borderRadius: 8,
                    width: 28,
                    height: 28,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Language selector */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600, flexShrink: 0 }}>
                Reply language:
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                style={{
                  flex: 1,
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "#0f1117",
                  color: "#f1f5f9",
                  fontSize: 12,
                  outline: "none",
                  cursor: "pointer",
                  fontFamily: "'Inter',sans-serif",
                }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "14px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {messages.length === 0 ? (
              <div style={{ margin: "auto 0", textAlign: "center", padding: "8px 4px" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
                <p style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>
                  Ask about any campus event
                </p>
                <p style={{ margin: "0 0 16px", fontSize: 12, color: "#64748b", lineHeight: 1.5 }}>
                  Type in any language — I'll check live EventHub events and reply in your language.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q.text}
                      type="button"
                      onClick={() => sendQuestion(q.text, q.lang)}
                      style={{
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.03)",
                        color: "#cbd5e1",
                        fontSize: 12,
                        textAlign: "left",
                        cursor: "pointer",
                        transition: "all 0.15s",
                        fontFamily: "'Inter',sans-serif",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(99,102,241,0.14)";
                        e.currentTarget.style.borderColor = "rgba(99,102,241,0.35)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                        e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                      }}
                    >
                      {q.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                    maxWidth: "85%",
                    padding: "10px 13px",
                    borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                    background:
                      m.role === "user"
                        ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                        : "#1e2535",
                    border: m.role === "user" ? "none" : "1px solid rgba(255,255,255,0.07)",
                    color: "#f1f5f9",
                    fontSize: 13,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {m.text}
                </div>
              ))
            )}

            {loading && (
              <div
                style={{
                  alignSelf: "flex-start",
                  padding: "9px 13px",
                  borderRadius: "14px 14px 14px 4px",
                  background: "#1e2535",
                  border: "1px solid rgba(255,255,255,0.07)",
                  fontSize: 12,
                  color: "#a5b4fc",
                }}
              >
                ✨ Checking events & replying…
              </div>
            )}

            {error && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "rgba(239,68,68,0.12)",
                  border: "1px solid rgba(239,68,68,0.28)",
                  color: "#fca5a5",
                  fontSize: 12,
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            style={{
              padding: "12px",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              background: "#121722",
              display: "flex",
              gap: 8,
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in any language…"
              disabled={loading}
              style={{
                flex: 1,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#f1f5f9",
                fontSize: 13,
                outline: "none",
                fontFamily: "'Inter',sans-serif",
              }}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background:
                  loading || !input.trim()
                    ? "rgba(99,102,241,0.35)"
                    : "linear-gradient(135deg,#6366f1,#8b5cf6)",
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                fontFamily: "'Inter',sans-serif",
              }}
            >
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
