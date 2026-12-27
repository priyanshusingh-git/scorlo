"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, Clock3, LifeBuoy, RefreshCw } from "lucide-react";
import { LinkStudentForm } from "@/components/link-student-form";
import { LogoutButton } from "@/components/logout-button";
import { ProtectedSessionGuard } from "@/components/protected-session-guard";
import { useStudentShell } from "@/components/student-shell-provider";

export function StudentOnboarding({ children }: { children?: ReactNode }) {
  const { link } = useStudentShell();
  const router = useRouter();
  const pathname = usePathname();
  const pending = link?.status === "pending_data" || Boolean(link?.locked);
  const rejected = link?.status === "rejected" && !link?.locked;

  if (pathname === "/support" && children) {
    return (
      <div className="onboarding-support-shell">
        <ProtectedSessionGuard />
        <header className="onboarding-support-header">
          <Link href="/" className="onboarding-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to verification</span>
          </Link>
          <LogoutButton className="onboarding-logout" />
        </header>
        <main className="onboarding-support-main">{children}</main>
      </div>
    );
  }

  return (
    <main className="onboarding-screen">
      <ProtectedSessionGuard />
      <section className="onboarding-card" aria-labelledby="onboarding-title">
        <div className="onboarding-brand">
          <Image
            src="/brand/scorlo-logo.svg"
            alt=""
            width={399}
            height={520}
            unoptimized
            preload
            fetchPriority="high"
            className="onboarding-brand-logo"
          />
          <span>Scorlo</span>
        </div>
        {pending ? (
          <>
            <div className="onboarding-heading">
              <span className="onboarding-symbol"><Clock3 size={24} aria-hidden="true" /></span>
              <h1 id="onboarding-title">{link?.locked ? "Admin verification required" : "Verification pending"}</h1>
              <p>{link?.locked
                ? "Your linking request is locked and waiting for admin review. You can contact support if you need help."
                : "Your academic record is waiting for review. Check again once it has been approved."}</p>
            </div>
            {link?.roll_no ? <p className="onboarding-pending-roll">Roll number <strong>{link.roll_no}</strong></p> : null}
            <Link href="/support" className="onboarding-submit" style={{ textDecoration: "none" }}>
              <LifeBuoy size={17} aria-hidden="true" /> Contact support
            </Link>
            <button className="onboarding-submit" type="button" onClick={() => router.refresh()}
              style={{ marginTop: 10, background: "transparent", color: "inherit", border: "1px solid currentColor", opacity: 0.85 }}>
              <RefreshCw size={17} aria-hidden="true" /> Check again
            </button>
          </>
        ) : (
          <>
            <div className="onboarding-heading">
              <h1 id="onboarding-title">{rejected ? "Update your academic link" : "Link your academic record"}</h1>
              <p>{rejected
                ? "Your previous request was not approved. Enter your details again to submit them for review."
                : "Enter your AKTU roll number and date of birth to connect your student record."}</p>
            </div>
            <LinkStudentForm link={link} onboarding />
          </>
        )}
        <footer className="onboarding-footer">
          <Link href="/support" className="onboarding-support-link">
            <LifeBuoy size={15} aria-hidden="true" />
            <span>Report an issue</span>
          </Link>
          <LogoutButton className="onboarding-logout" />
        </footer>
      </section>
    </main>
  );
}
