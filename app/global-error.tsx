"use client";

export default function GlobalError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          background: "#f2ede5",
          color: "#102031",
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        }}
      >
        <section
          style={{
            width: "100%",
            maxWidth: "420px",
            borderRadius: "28px",
            border: "1px solid #cbb9a1",
            background: "#fffaf3",
            padding: "32px",
            textAlign: "center",
            boxShadow: "0 16px 36px rgba(17, 24, 39, 0.08)"
          }}
        >
          <h1 style={{ margin: 0, fontSize: "28px", fontWeight: 700, letterSpacing: "-0.03em" }}>
            Something went wrong
          </h1>
          <p style={{ marginTop: "12px", fontSize: "14px", lineHeight: 1.6, color: "#536273" }}>
            Scorlo encountered an unexpected error. Please reload to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "20px",
              minHeight: "44px",
              padding: "10px 20px",
              borderRadius: "12px",
              border: 0,
              background: "#102031",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Reload page
          </button>
        </section>
      </body>
    </html>
  );
}
