import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ClearStaleSession } from "@/components/clear-stale-session";
import { SignInForm } from "@/components/sign-in-form";
import { LoginBackground } from "@/components/login-background";
import { getAppRuntimeControls } from "@/lib/app-runtime-controls";
import { getCurrentAdminSessionUser } from "@/lib/auth/admin";
import { getCurrentSessionUser } from "@/lib/auth/session";
import { getSessionCookieName } from "@/lib/session-cookie";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const cookieStore = await cookies();
  const hadSessionCookie = Boolean(cookieStore.get(getSessionCookieName())?.value);
  const user = await getCurrentSessionUser();
  const admin = user?.role === "admin" ? await getCurrentAdminSessionUser() : null;
  const controls = await getAppRuntimeControls();
  const params = await searchParams;
  const reason = typeof params.reason === "string" ? params.reason : "";
  const initialNotice =
    reason === "dashboard-disabled" || (user?.role === "student" && !user.dashboard_access_enabled)
      ? {
          tone: "error" as const,
          message: "Your dashboard access has been disabled by the admin."
        }
      : null;

  if (admin) {
    redirect("/admin");
  }

  if (user && user.dashboard_access_enabled) {
    redirect("/");
  }

  return (
    <main className="scorlo-login">
      {hadSessionCookie ? <ClearStaleSession /> : null}
      <LoginBackground />
      <div className="scorlo-login-frame">
        <div className="scorlo-login-top-brand">
          <Image
            src="/brand/scorlo-login-logo.png"
            alt="Scorlo"
            width={409}
            height={529}
            sizes="(max-width: 760px) 74px, 87px"
            className="scorlo-login-logo"
            priority
          />
        </div>
        <div className="scorlo-login-layout">
          <aside className="scorlo-login-intro">
            <div className="scorlo-login-brand">
              <span>Academic workspace</span>
            </div>
            <div className="scorlo-login-intro-copy">
              <p className="scorlo-login-eyebrow">SCORLO WORKSPACE</p>
              <p className="scorlo-login-hero-title">Your academic journey, in one place.</p>
              <p>View your results, track your progress, and stay connected to your academic workspace.</p>
            </div>
            <div className="scorlo-login-art" aria-hidden="true">
              <svg viewBox="0 0 440 150" fill="none" preserveAspectRatio="xMidYMid meet">
                <path d="M0 126H440M0 96H440M0 66H440M0 36H440" stroke="white" strokeOpacity=".10" />
                <path d="M20 114C75 112 82 96 126 99S181 84 220 78 269 80 308 54 375 52 420 19" stroke="#E9B95C" strokeWidth="3" strokeLinecap="round" />
                <circle cx="126" cy="99" r="5" fill="#E9B95C" />
                <circle cx="220" cy="78" r="5" fill="#E9B95C" />
                <circle cx="308" cy="54" r="5" fill="#E9B95C" />
                <circle cx="420" cy="19" r="6" fill="#E9B95C" />
              </svg>
            </div>
            <p className="scorlo-login-intro-footer">Made for the AKTU student journey</p>
          </aside>
          <section className="scorlo-login-form-panel" aria-label="Scorlo account access">
            <div className="scorlo-login-form-inner">
              <SignInForm signupsEnabled={controls.signupsEnabled} initialNotice={initialNotice} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
