import Image from "next/image";
import { LoginBackground } from "@/components/login-background";

export default function Loading() {
  return (
    <main className="scorlo-login" aria-busy="true">
      <LoginBackground />
      <span className="sr-only" role="status">Loading Scorlo</span>
      <div className="scorlo-login-frame" aria-hidden="true">
        <div className="scorlo-login-top-brand">
          <Image
            src="/brand/scorlo-logo.svg"
            alt=""
            width={399}
            height={520}
            unoptimized
            preload
            fetchPriority="high"
            className="scorlo-login-logo"
          />
        </div>
        <div className="scorlo-login-layout">
          <aside className="scorlo-login-intro">
            <div className="scorlo-login-brand">
              <span>Academic workspace</span>
            </div>
            <div className="scorlo-login-intro-copy">
              <p className="scorlo-login-eyebrow">SCORLO WORKSPACE</p>
              <h1>Your academic journey, in one place.</h1>
              <p>View your results, track your progress, and stay connected to your academic workspace.</p>
            </div>
            <p className="scorlo-login-intro-footer">Made for the AKTU student journey</p>
          </aside>
          <section className="scorlo-login-form-panel">
            <div className="space-y-5">
              <div className="scorlo-skeleton h-10 w-28 rounded-lg" />
              <div className="scorlo-skeleton h-4 w-3/4 rounded-lg" />
              <div className="space-y-2"><div className="scorlo-skeleton h-3 w-16 rounded" /><div className="scorlo-skeleton h-12 w-full rounded-xl" /></div>
              <div className="space-y-2"><div className="scorlo-skeleton h-3 w-20 rounded" /><div className="scorlo-skeleton h-12 w-full rounded-xl" /></div>
              <div className="scorlo-skeleton h-12 w-full rounded-xl" />
              <div className="scorlo-skeleton mx-auto h-3 w-32 rounded" />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
