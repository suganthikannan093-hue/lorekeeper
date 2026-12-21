import { ImageResponse } from "next/og";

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
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #090b10 0%, #111622 55%, #1c150c 100%)",
          color: "#f4f4f5",
          padding: "56px 64px",
          fontFamily: "sans-serif",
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
              gap: "12px",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              background: "rgba(245, 158, 11, 0.12)",
              color: "#fcd34d",
              borderRadius: "999px",
              padding: "8px 18px",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            AWS Amplify Gen 3 · #personal-expression
          </div>
          <div
            style={{
              color: "#a1a1aa",
              fontSize: "18px",
            }}
          >
            lorekeeper-un9njv.amplify.app/demo
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "70px",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              color: "#fafafa",
            }}
          >
            LoreKeeper
          </div>
          <div
            style={{
              fontSize: "34px",
              fontWeight: 600,
              color: "#fbbf24",
              lineHeight: 1.2,
            }}
          >
            Continuity Compiler &amp; Spoiler-Proof Wiki for Worldbuilders
          </div>
          <div
            style={{
              fontSize: "22px",
              color: "#d4d4d8",
              maxWidth: "960px",
              lineHeight: 1.45,
            }}
          >
            Catch dead commanders in later battles, razed citadels, and broken oaths before you publish—not another AI chatbot.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "16px",
          }}
        >
          {[
            "Layer 1: $0 PostgreSQL 17 SQL RPC",
            "Layer 2: Amazon Nova Tool Calling",
            "PostgreSQL RLS Spoiler Shield",
          ].map((pill) => (
            <div
              key={pill}
              style={{
                display: "flex",
                border: "1px solid rgba(161, 161, 170, 0.3)",
                background: "rgba(24, 24, 27, 0.8)",
                borderRadius: "12px",
                padding: "12px 20px",
                fontSize: "18px",
                color: "#e4e4e7",
                fontWeight: 600,
              }}
            >
              {pill}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
