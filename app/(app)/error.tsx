"use client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="py-10">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="mt-2 text-mut">The page couldn't load. Your data is safe. Try again, and if it keeps happening, share this code: {error.digest ?? "n/a"}.</p>
      <button type="button" className="btn mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
