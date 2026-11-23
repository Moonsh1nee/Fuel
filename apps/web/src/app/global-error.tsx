"use client";

/**
 * Root error boundary for failures that escape the per-segment error.tsx
 * (e.g. errors thrown in the root layout). Must render its own <html>/<body>.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          fontFamily: "system-ui, sans-serif",
          background: "#0b0f14",
          color: "#f4f6f8",
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>Что-то пошло не так</h1>
        <p style={{ fontSize: 13, color: "#8b98a5", maxWidth: 420, textAlign: "center" }}>
          {error.message || "Неизвестная ошибка приложения"}
          {error.digest ? ` (${error.digest})` : ""}
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            marginTop: 8,
            padding: "10px 18px",
            borderRadius: 10,
            border: "none",
            background: "#2f7dff",
            color: "#fff",
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          Попробовать снова
        </button>
      </body>
    </html>
  );
}
