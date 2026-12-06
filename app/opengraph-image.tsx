import { ImageResponse } from "next/og";
import { SITE } from "@/lib/content";

export const alt = `${SITE.name} — the online photobooth for moments together`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          color: "#2a2724",
          padding: "80px 88px",
          position: "relative",
          border: "1px solid #e8e2d9",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: "-160px",
            top: "-160px",
            width: "520px",
            height: "520px",
            borderRadius: "9999px",
            border: "1px solid #e8e2d9",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: "14px",
            fontSize: "26px",
            fontWeight: 600,
            letterSpacing: "6px",
            textTransform: "uppercase",
          }}
        >
          <span>Snap</span>
          <span style={{ color: "#9c5a3c", textTransform: "none", letterSpacing: "0px", fontSize: "42px", fontStyle: "italic" }}>
            Booth
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              gap: "16px",
              fontSize: "62px",
              fontWeight: 600,
              letterSpacing: "5px",
              textTransform: "uppercase",
              lineHeight: 1.12,
              maxWidth: "920px",
            }}
          >
            <span>The online photobooth for</span>
            <span
              style={{
                color: "#a4603f",
                textTransform: "none",
                letterSpacing: "0px",
                fontSize: "96px",
                fontStyle: "italic",
              }}
            >
              moments
            </span>
            <span>together.</span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <span style={{ width: "64px", height: "1px", backgroundColor: "#d2cabf" }} />
            <span style={{ fontSize: "26px", color: "#86827a", fontStyle: "italic" }}>
              One link, one countdown, every camera in sync.
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "28px",
            fontSize: "14px",
            letterSpacing: "4px",
            textTransform: "uppercase",
            color: "#86827a",
          }}
        >
          <span>No install</span>
          <span style={{ color: "#d2cabf" }}>/</span>
          <span>Private by default</span>
          <span style={{ color: "#d2cabf" }}>/</span>
          <span>Up to 4 faces</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
