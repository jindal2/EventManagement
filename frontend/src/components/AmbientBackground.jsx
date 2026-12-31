const FLOATING_SIGNS = [
  { symbol: "✦", top: "14%", left: "6%", size: 22, dur: "7.5s", delay: "0s" },
  { symbol: "🎫", top: "24%", right: "7%", size: 26, dur: "8.8s", delay: "0.8s" },
  { symbol: "♪", top: "46%", left: "4%", size: 28, dur: "9.2s", delay: "1.4s" },
  { symbol: "✧", top: "62%", right: "5%", size: 24, dur: "7.8s", delay: "0.4s" },
  { symbol: "★", top: "78%", left: "9%", size: 20, dur: "8.4s", delay: "1.1s" },
  { symbol: "🎉", top: "82%", right: "10%", size: 24, dur: "9.6s", delay: "0.6s" },
  { symbol: "◆", top: "36%", right: "13%", size: 16, dur: "8.1s", delay: "1.7s" },
  { symbol: "○", top: "70%", left: "16%", size: 20, dur: "10.2s", delay: "0.3s" },
  { symbol: "🎪", top: "12%", right: "20%", size: 22, dur: "9.4s", delay: "1.2s" },
  { symbol: "✦", top: "54%", left: "11%", size: 16, dur: "7.2s", delay: "0.9s" },
];

/**
 * Subtle floating event-themed background signs & geometric accents.
 * Adapts automatically to Dark Mode, Light Mode, and active color theme.
 */
export default function AmbientBackground() {
  return (
    <div className="eh-ambient-layer" aria-hidden="true">
      {FLOATING_SIGNS.map((item, idx) => (
        <span
          key={idx}
          className="eh-ambient-sign"
          style={{
            top: item.top,
            left: item.left,
            right: item.right,
            fontSize: item.size,
            animationDuration: item.dur,
            animationDelay: item.delay,
          }}
        >
          {item.symbol}
        </span>
      ))}
    </div>
  );
}
