"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <p role="alert">Unable to load this screen.</p>
      <button className="secondary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
