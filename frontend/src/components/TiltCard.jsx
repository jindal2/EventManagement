import { useRef, useState } from "react";

/**
 * Interactive 3D perspective tilt wrapper with moving specular glare.
 */
export default function TiltCard({
  children,
  className = "",
  style = {},
  maxTilt = 8,
  scale = 1.02,
  glare = true,
  onClick,
  onMouseEnter,
  onMouseLeave,
}) {
  const ref = useRef(null);
  const [transform, setTransform] = useState("perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)");
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * maxTilt * 2;
    const rotX = (0.5 - py) * maxTilt * 2;

    setTransform(
      `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(${scale},${scale},${scale})`
    );
    if (glare) {
      setGlarePos({ x: px * 100, y: py * 100, opacity: 0.16 });
    }
  };

  const handleLeave = (e) => {
    setTransform("perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)");
    setGlarePos((g) => ({ ...g, opacity: 0 }));
    if (onMouseLeave) onMouseLeave(e);
  };

  return (
    <div
      ref={ref}
      className={className}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={handleLeave}
      style={{
        position: "relative",
        transform,
        transformStyle: "preserve-3d",
        transition: glarePos.opacity > 0 ? "transform 0.08s ease-out" : "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: "transform",
        ...style,
      }}
    >
      {children}
      {glare && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            opacity: glarePos.opacity,
            transition: "opacity 0.25s ease",
            background: `radial-gradient(circle at ${glarePos.x}% ${glarePos.y}%, rgba(255,255,255,0.65), transparent 55%)`,
          }}
        />
      )}
    </div>
  );
}
