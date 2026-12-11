import { ImageResponse } from "next/og";

export const alt = "StackPilot - AI Career Intelligence for Developers";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          backgroundColor: "#0d0d0d",
          color: "#f5f0e8",
          fontFamily: "sans-serif",
          border: "2px solid rgba(245, 200, 66, 0.25)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <div
              style={{
                width: "18px",
                height: "18px",
                borderRadius: "9999px",
                backgroundColor: "#f5c842",
              }}
            />
            <span
              style={{
                fontSize: "34px",
                fontWeight: 900,
                letterSpacing: "-0.02em",
                color: "#ffffff",
              }}
            >
              StackPilot
            </span>
          </div>
          <span
            style={{
              fontSize: "18px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#f5c842",
              border: "1px solid rgba(245, 200, 66, 0.45)",
              borderRadius: "9999px",
              padding: "10px 22px",
            }}
          >
            AI CAREER INTELLIGENCE
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontSize: "66px",
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#f5f0e8",
            }}
          >
            Optimize your resume across 6 ATS categories.
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "rgba(245, 240, 232, 0.72)",
            }}
          >
            Gemini AI resume parsing, weighted developer job matching, and
            actionable skill-gap analysis.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
            fontSize: "20px",
            color: "#f5c842",
          }}
        >
          <span>6 ATS Categories</span>
          <span style={{ color: "rgba(245, 240, 232, 0.35)" }}>•</span>
          <span>3 Live Job Sources</span>
          <span style={{ color: "rgba(245, 240, 232, 0.35)" }}>•</span>
          <span>stackpilot-jext.onrender.com</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
