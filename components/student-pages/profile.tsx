"use client";

import { LinkStudentForm } from "@/components/link-student-form";
import { PendingVerification } from "@/components/pending-verification";
import type { DashboardPayload } from "@/lib/queries/dashboard";
import { useStudentShell } from "@/components/student-shell-provider";

function ProfileField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="student-profile-field">
      <div className="student-profile-label">{label}</div>
      <div className="student-profile-value">{value ?? "Not available"}</div>
    </div>
  );
}

export function ProfilePage({ student }: { student: DashboardPayload["student"] | null }) {
  const { user, link } = useStudentShell();
  const isPending = link?.status === "pending_data";
  const isRejected = link?.status === "rejected";

  return (
    <div className="student-detail-page">
      <h1 className="student-detail-title">Profile</h1>
      <section className="student-detail-panel">
        <div className="student-detail-panel-heading"><h2>Academic details</h2></div>
        {!link ? (
          <LinkStudentForm link={link} email={user.email ?? null} />
        ) : isPending ? (
          <PendingVerification rollNo={link?.roll_no ?? null} />
        ) : isRejected ? (
          <div className="space-y-5">
            <PendingVerification rollNo={link?.roll_no ?? null} rejected />
            <LinkStudentForm link={link} email={user.email ?? null} />
          </div>
        ) : (
          <div className="student-profile-grid">
            <ProfileField label="Name" value={student?.name} />
            <ProfileField label="Email" value={user.email} />
            <ProfileField label="Roll Number" value={student?.roll_no ?? link?.roll_no} />
            <ProfileField label="Branch" value={student?.branch_name} />
            <ProfileField label="Course" value={student?.course_name} />
            <ProfileField label="Institute" value={student?.institute_name} />
          </div>
        )}
      </section>
    </div>
  );
}
