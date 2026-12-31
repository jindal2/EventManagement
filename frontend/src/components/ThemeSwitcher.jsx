import { useEffect, useState } from "react";

const THEMES = [
  { id: "indigo", name: "Indigo", swatch: "linear-gradient(135deg,#6366f1,#ec4899)" },
  { id: "ocean", name: "Ocean", swatch: "linear-gradient(135deg,#06b6d4,#3b82f6)" },
  { id: "sunset", name: "Sunset", swatch: "linear-gradient(135deg,#f97316,#ec4899)" },
  { id: "emerald", name: "Emerald", swatch: "linear-gradient(135deg,#10b981,#06b6d4)" },
  { id: "rose", name: "Rose", swatch: "linear-gradient(135deg,#f43f5e,#a855f7)" },
];

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(() => localStorage.getItem("eh_theme") || "indigo");
  const [mode, setMode] = useState(() => localStorage.getItem("eh_mode") || "dark");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("eh_theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
    localStorage.setItem("eh_mode", mode);
  }, [mode]);

  const current = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <>
      {/* Floating Theme Switcher */}
      <div
        style={{
          position: "fixed",
          bottom: 24,
          left: 24,
          zIndex: 255,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 10,
          fontFamily: "'Inter',sans-serif",
        }}
      >
        {open && (
          <div
            className="eh-modal-in"
            style={{
              background: "rgba(22,27,39,0.92)",
              backdropFilter: "blur(16px)",
              border: "1px solid var(--eh-border-glow)",
              borderRadius: 16,
              padding: "12px 14px",
              boxShadow: "0 16px 44px rgba(0,0,0,0.6), 0 0 24px var(--eh-glow-soft)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", letterSpacing: "0.05em", textTransform: "uppercase" }}>
              Appearance
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {[
                { id: "dark", label: "🌙 Dark" },
                { id: "light", label: "☀️ Light" },
              ].map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    style={{
                      flex: 1,
                      padding: "6px 12px",
                      borderRadius: 999,
                      border: active ? "1.5px solid var(--eh-primary)" : "1px solid rgba(255,255,255,0.12)",
                      background: active ? "var(--eh-glow-soft)" : "rgba(255,255,255,0.04)",
                      color: active ? "var(--eh-primary)" : "#cbd5e1",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", letterSpacing: "0.05em", textTransform: "uppercase", marginTop: 2 }}>
              Choose Color Theme
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {THEMES.map((t) => {
                const active = t.id === theme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    title={t.name}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 10px",
                      borderRadius: 999,
                      border: active ? "1.5px solid #fff" : "1px solid rgba(255,255,255,0.12)",
                      background: active ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.04)",
                      color: active ? "#fff" : "#cbd5e1",
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: t.swatch,
                        flexShrink: 0,
                      }}
                    />
                    <span>{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setMode((m) => (m === "dark" ? "light" : "dark"))}
            title={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "1px solid var(--eh-border-glow)",
              background: mode === "light" ? "rgba(255,255,255,0.92)" : "rgba(22,27,39,0.88)",
              backdropFilter: "blur(12px)",
              fontSize: 16,
              cursor: "pointer",
              boxShadow: "0 10px 28px rgba(0,0,0,0.28)",
              transition: "all 0.2s",
            }}
          >
            {mode === "dark" ? "☀️" : "🌙"}
          </button>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "9px 14px",
              borderRadius: 999,
              border: "1px solid var(--eh-border-glow)",
              background: mode === "light" ? "rgba(255,255,255,0.92)" : "rgba(22,27,39,0.88)",
              backdropFilter: "blur(12px)",
              color: mode === "light" ? "#0f172a" : "#f1f5f9",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 10px 28px rgba(0,0,0,0.28), 0 0 18px var(--eh-glow-soft)",
              transition: "all 0.2s",
            }}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                background: current.swatch,
                boxShadow: "0 0 10px var(--eh-primary)",
              }}
            />
            <span>🎨 Color</span>
          </button>
        </div>
      </div>
    </>
  );
}
