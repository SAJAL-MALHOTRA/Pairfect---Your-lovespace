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
    console.error("[Pairfect Global Error Boundary]:", error);
  }, [error]);

  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Pairfect — Something went sideways</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFF9FB",
          color: "#24141E",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          padding: "24px",
          colorScheme: "light",
        }}
      >
        <main
          style={{
            maxWidth: "420px",
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "1px solid #F5CAD6",
            borderRadius: "28px",
            padding: "36px 28px",
            textAlign: "center",
            boxShadow: "0 20px 50px -20px rgba(180, 62, 99, 0.22)",
          }}
        >
          <p
            style={{
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#B42854",
              margin: "0 0 8px",
            }}
          >
            Pairfect
          </p>
          <h1 style={{ fontSize: "22px", fontWeight: 700, margin: "0 0 10px" }}>
            Something went sideways
          </h1>
          <p style={{ fontSize: "14px", color: "#573846", lineHeight: 1.55, margin: "0 0 24px" }}>
            We hit an unexpected snag loading Pairfect. Your memories are safe—try again or reload this screen.
          </p>
          {error.digest && (
            <p
              style={{
                fontSize: "11px",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                color: "#6E495B",
                margin: "0 0 20px",
              }}
            >
              Ref: {error.digest}
            </p>
          )}
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                padding: "11px 22px",
                borderRadius: "9999px",
                border: "none",
                background: "linear-gradient(180deg, #C93563 0%, #B42854 100%)",
                color: "#FFFFFF",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "11px 18px",
                borderRadius: "9999px",
                border: "1px solid #F5CAD6",
                backgroundColor: "#FFF4F7",
                color: "#24141E",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Reload page
            </button>
            {/* Intentionally a plain anchor so recovery works even if Next.js client routing failed */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                padding: "11px 18px",
                borderRadius: "9999px",
                border: "1px solid #F5CAD6",
                backgroundColor: "#FFFFFF",
                color: "#24141E",
                fontWeight: 600,
                fontSize: "13px",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Back Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
