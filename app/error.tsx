"use client";

import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function AppError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-app px-4 py-12">
      <section className="w-full max-w-md rounded-shell border border-line bg-surface p-8 text-center shadow-scorlo">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-4xl leading-tight text-ink">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate">
          An unexpected error occurred while loading this page. Please try again.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface-muted/40 px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted"
          >
            Go home
          </Link>
        </div>
      </section>
    </main>
  );
}
