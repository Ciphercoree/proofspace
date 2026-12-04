import { ImageResponse } from "next/og";

export const alt = "PROOFSPACE: Your Potential. Proven.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "radial-gradient(circle at 85% 20%, #1d3190 0%, #070a13 55%)", color: "#f3efe6", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="56" height="56" viewBox="0 0 32 32">
            <path d="M6 18.5 13 25 26 7" fill="none" stroke="#f3efe6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="6" cy="18.5" r="2.6" fill="#070a13" stroke="#f3efe6" strokeWidth="1.8" />
            <circle cx="13" cy="25" r="2.6" fill="#070a13" stroke="#f3efe6" strokeWidth="1.8" />
            <circle cx="26" cy="7" r="3.6" fill="#4672ff" />
          </svg>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>PROOFSPACE</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>Your potential.</div>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -5, lineHeight: 1, color: "#7a9bff" }}>Proven.</div>
        </div>
        <div style={{ fontSize: 28, color: "#a7abb8" }}>Proof-of-work for skills · evidence over claims</div>
      </div>
    ),
    size,
  );
}
