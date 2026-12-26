import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-app px-4 py-12">
      <section className="w-full max-w-md rounded-shell border border-line bg-surface p-8 text-center shadow-scorlo">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-mist">404</p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-ink">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Scorlo
          </Link>
        </div>
      </section>
    </main>
  );
}
