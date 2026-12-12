"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[snapbooth] global error", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#ffffff",
          color: "#2a2724",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "2rem",
        }}
      >
        <main style={{ maxWidth: "34rem" }}>
          <p
            style={{
              fontSize: "0.66rem",
              fontWeight: 600,
              letterSpacing: "0.3em",
              textTransform: "uppercase",
              color: "#6a655d",
            }}
          >
            SnapBooth
          </p>
          <h1 style={{ fontSize: "2rem", lineHeight: 1.2, marginTop: "1rem" }}>
            The booth could not load.
          </h1>
          <p style={{ marginTop: "1rem", color: "#6a655d", lineHeight: 1.6 }}>
            Your photos stay on your device. Reload the page to start again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              padding: "0.75rem 1.5rem",
              border: "1px solid #2a2724",
              background: "#2a2724",
              color: "#ffffff",
              fontWeight: 600,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              fontSize: "0.7rem",
              cursor: "pointer",
            }}
          >
            Reload SnapBooth
          </button>
        </main>
      </body>
    </html>
  );
}
