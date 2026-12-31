import { useEffect, useState, useRef, useCallback } from "react";
import { apiFetch } from "../utils/api.js";

export default function EventVideoModal({
  event,
  isRegistered = false,
  onRegister = null,
  onClose,
}) {
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [progress, setProgress] = useState(0); // 0..100 for current scene
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const lastSpokenRef = useRef(-1);

  const stopSpeech = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore if speech synthesis unavailable
    }
  }, []);

  const fetchVideo = useCallback(
    async (regenerate = false) => {
      setLoading(true);
      setError("");
      setEnded(false);
      setSceneIdx(0);
      setProgress(0);
      lastSpokenRef.current = -1;
      stopSpeech();

      try {
        const res = await apiFetch(`/api/ai/event-video/${event.id}`, {
          method: "POST",
          body: JSON.stringify({ regenerate }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.msg || "Could not generate AI video.");
        setVideo(data.video);
        setPlaying(true);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [event.id, stopSpeech]
  );

  useEffect(() => {
    fetchVideo(false);
    return () => stopSpeech();
  }, [fetchVideo, stopSpeech]);

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const scenes = video?.scenes || [];
  const currentScene = scenes[sceneIdx];

  // Voiceover narration per scene
  useEffect(() => {
    if (!video || !currentScene || !playing || ended || muted) {
      stopSpeech();
      return;
    }
    if (lastSpokenRef.current === sceneIdx) return;
    lastSpokenRef.current = sceneIdx;

    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    stopSpeech();
    try {
      const utter = new SpeechSynthesisUtterance(currentScene.narration);
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.lang = "en-IN";
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech errors on unsupported browsers
    }
  }, [video, currentScene, sceneIdx, playing, ended, muted, stopSpeech]);

  // Auto-advance timer with smooth progress bar
  useEffect(() => {
    if (!video || !currentScene || !playing || ended) return;

    const durationMs = (currentScene.durationSec || 5) * 1000;
    const stepMs = 50;
    const increment = (stepMs / durationMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + increment;
        if (next >= 100) {
          if (sceneIdx < scenes.length - 1) {
            setSceneIdx((idx) => idx + 1);
            return 0;
          } else {
            setPlaying(false);
            setEnded(true);
            return 100;
          }
        }
        return next;
      });
    }, stepMs);

    return () => clearInterval(timer);
  }, [video, currentScene, sceneIdx, scenes.length, playing, ended]);

  const goToScene = (idx) => {
    const clamped = Math.max(0, Math.min(scenes.length - 1, idx));
    lastSpokenRef.current = -1;
    setSceneIdx(clamped);
    setProgress(0);
    setEnded(false);
    setPlaying(true);
  };

  const togglePlay = () => {
    if (ended) {
      goToScene(0);
      return;
    }
    setPlaying((p) => {
      if (p) {
        stopSpeech();
      } else {
        lastSpokenRef.current = -1;
      }
      return !p;
    });
  };

  const primary = video?.theme?.primary || "#6366f1";
  const secondary = video?.theme?.secondary || "#ec4899";

  return (
    <div
      onClick={() => {
        stopSpeech();
        onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 400,
        background: "rgba(5,7,12,0.85)",
        backdropFilter: "blur(12px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        fontFamily: "'Inter',sans-serif",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 780,
          borderRadius: 24,
          overflow: "hidden",
          background: "#0f1117",
          border: `1px solid ${primary}55`,
          boxShadow: `0 30px 90px rgba(0,0,0,0.75), 0 0 60px ${primary}28`,
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 18px",
            background: "#131722",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <span
              style={{
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.06em",
                background: `linear-gradient(135deg,${primary},${secondary})`,
                color: "#fff",
                flexShrink: 0,
              }}
            >
              ✨ AI VIDEO
            </span>
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: "#f1f5f9",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {event.title}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {!loading && video && (
              <button
                type="button"
                onClick={() => fetchVideo(true)}
                title="Generate a fresh AI video cut"
                style={{
                  padding: "5px 11px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#cbd5e1",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                ↻ Regenerate
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              aria-label="Close video"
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
        </div>

        {/* 16:9 Stage */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            background: `radial-gradient(circle at 20% 20%, ${primary}55, transparent 55%), radial-gradient(circle at 80% 80%, ${secondary}55, transparent 55%), #090c14`,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Loading */}
          {loading && (
            <div style={{ textAlign: "center", padding: 24, zIndex: 2 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  border: "3px solid rgba(255,255,255,0.12)",
                  borderTopColor: "#a5b4fc",
                  margin: "0 auto 16px",
                  animation: "evSpin 0.9s linear infinite",
                }}
              />
              <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9", marginBottom: 6 }}>
                Creating AI Promo Video…
              </div>
              <div style={{ fontSize: 12, color: "#94a3b8" }}>
                Directing scenes, theme & voiceover from the event description
              </div>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div style={{ textAlign: "center", padding: 32, maxWidth: 440, zIndex: 2 }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>⚠️</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fca5a5", marginBottom: 8 }}>
                Could not generate video
              </div>
              <div style={{ fontSize: 13, color: "#cbd5e1", marginBottom: 18, lineHeight: 1.5 }}>
                {error}
              </div>
              <button
                type="button"
                onClick={() => fetchVideo(true)}
                style={{
                  padding: "9px 20px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Try Again
              </button>
            </div>
          )}

          {/* Active Video Reel */}
          {!loading && !error && currentScene && (
            <>
              {/* Animated background banner image (Ken Burns) */}
              {event.image && (
                <img
                  key={`bg-${sceneIdx}`}
                  src={event.image}
                  alt=""
                  style={{
                    position: "absolute",
                    inset: -20,
                    width: "calc(100% + 40px)",
                    height: "calc(100% + 40px)",
                    objectFit: "cover",
                    opacity: 0.42,
                    filter: "blur(1.5px)",
                    animation: playing
                      ? `kenBurns${sceneIdx % 2 === 0 ? "In" : "Out"} ${currentScene.durationSec || 5}s ease-out forwards`
                      : "none",
                    transform: "scale(1.06)",
                  }}
                />
              )}

              {/* Gradient scrim */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `linear-gradient(180deg, rgba(9,12,20,0.65) 0%, ${primary}28 45%, rgba(9,12,20,0.88) 100%)`,
                }}
              />

              {/* Segmented top progress bars */}
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  left: 16,
                  right: 16,
                  display: "flex",
                  gap: 6,
                  zIndex: 5,
                }}
              >
                {scenes.map((_, i) => {
                  const pct = i < sceneIdx ? 100 : i === sceneIdx ? progress : 0;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goToScene(i)}
                      aria-label={`Go to scene ${i + 1}`}
                      style={{
                        flex: 1,
                        height: 4,
                        borderRadius: 999,
                        border: "none",
                        padding: 0,
                        background: "rgba(255,255,255,0.22)",
                        overflow: "hidden",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          background: `linear-gradient(90deg,${primary},${secondary})`,
                          transition: i === sceneIdx ? "width 50ms linear" : "none",
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Scene content */}
              <div
                key={`scene-${sceneIdx}`}
                style={{
                  position: "relative",
                  zIndex: 4,
                  textAlign: "center",
                  padding: "0 36px",
                  maxWidth: 640,
                  animation: "evSceneIn 0.55s cubic-bezier(0.22,1,0.36,1)",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 14px",
                    borderRadius: 999,
                    background: "rgba(15,17,23,0.6)",
                    border: `1px solid ${secondary}88`,
                    color: "#f8fafc",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    marginBottom: 14,
                  }}
                >
                  <span>{currentScene.emoji}</span>
                  <span>{currentScene.badge}</span>
                </div>

                <h2
                  style={{
                    margin: "0 0 12px",
                    fontSize: "clamp(24px, 4vw, 40px)",
                    fontWeight: 900,
                    color: "#ffffff",
                    lineHeight: 1.12,
                    textShadow: "0 4px 24px rgba(0,0,0,0.65)",
                  }}
                >
                  {currentScene.headline}
                </h2>

                <p
                  style={{
                    margin: "0 auto 18px",
                    fontSize: "clamp(13px, 1.8vw, 17px)",
                    color: "#e2e8f0",
                    lineHeight: 1.5,
                    maxWidth: 540,
                    textShadow: "0 2px 12px rgba(0,0,0,0.7)",
                  }}
                >
                  {currentScene.caption}
                </p>

                {/* Final scene CTA */}
                {(sceneIdx === scenes.length - 1 || ended) && onRegister && (
                  <button
                    type="button"
                    disabled={isRegistered}
                    onClick={() => {
                      stopSpeech();
                      onRegister(event);
                    }}
                    style={{
                      padding: "11px 26px",
                      borderRadius: 12,
                      border: "none",
                      background: isRegistered
                        ? "rgba(16,185,129,0.22)"
                        : `linear-gradient(135deg,${primary},${secondary})`,
                      color: isRegistered ? "#6ee7b7" : "#fff",
                      fontSize: 14,
                      fontWeight: 800,
                      cursor: isRegistered ? "default" : "pointer",
                      boxShadow: isRegistered ? "none" : `0 8px 28px ${primary}66`,
                    }}
                  >
                    {isRegistered ? "✅ Already Registered" : "Register Now →"}
                  </button>
                )}
              </div>

              {/* Bottom caption / narration strip */}
              <div
                style={{
                  position: "absolute",
                  bottom: 14,
                  left: 20,
                  right: 20,
                  zIndex: 4,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: "rgba(241,245,249,0.8)",
                    background: "rgba(9,12,20,0.55)",
                    padding: "4px 10px",
                    borderRadius: 8,
                    maxWidth: "80%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {video.tagline}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#cbd5e1",
                    background: "rgba(9,12,20,0.55)",
                    padding: "4px 10px",
                    borderRadius: 8,
                    flexShrink: 0,
                  }}
                >
                  {sceneIdx + 1} / {scenes.length}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Player controls bar */}
        {!loading && !error && video && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 18px",
              background: "#131722",
              borderTop: "1px solid rgba(255,255,255,0.06)",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                onClick={() => goToScene(sceneIdx - 1)}
                disabled={sceneIdx === 0}
                style={ctrlBtn(sceneIdx === 0)}
                title="Previous scene"
              >
                ⏮
              </button>
              <button
                type="button"
                onClick={togglePlay}
                style={{
                  ...ctrlBtn(false),
                  background: `linear-gradient(135deg,${primary},${secondary})`,
                  color: "#fff",
                  padding: "7px 16px",
                  fontWeight: 700,
                }}
              >
                {ended ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}
              </button>
              <button
                type="button"
                onClick={() => goToScene(sceneIdx + 1)}
                disabled={sceneIdx >= scenes.length - 1}
                style={ctrlBtn(sceneIdx >= scenes.length - 1)}
                title="Next scene"
              >
                ⏭
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMuted((m) => {
                  if (!m) stopSpeech();
                  else lastSpokenRef.current = -1;
                  return !m;
                });
              }}
              style={ctrlBtn(false)}
            >
              {muted ? "🔇 Voice Off" : "🔊 Voice On"}
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes evSpin { to { transform: rotate(360deg); } }
        @keyframes evSceneIn {
          from { opacity: 0; transform: translateY(18px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes kenBurnsIn {
          from { transform: scale(1.02) translate(0, 0); }
          to { transform: scale(1.16) translate(-1.5%, -1%); }
        }
        @keyframes kenBurnsOut {
          from { transform: scale(1.16) translate(1.5%, 1%); }
          to { transform: scale(1.03) translate(0, 0); }
        }
      `}</style>
    </div>
  );
}

const ctrlBtn = (disabled) => ({
  padding: "7px 12px",
  borderRadius: 9,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(255,255,255,0.05)",
  color: disabled ? "#475569" : "#e2e8f0",
  fontSize: 12,
  fontWeight: 600,
  cursor: disabled ? "not-allowed" : "pointer",
  fontFamily: "'Inter',sans-serif",
});
