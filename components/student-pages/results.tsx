"use client";

import { ClientRedirect } from "@/components/client-redirect";
import { ResultsSummaryActions } from "@/components/results-summary-actions";
import { SemesterCards } from "@/components/semester-card";
import type { DashboardPayload } from "@/lib/queries/dashboard";
import { useStudentShell } from "@/components/student-shell-provider";

export function ResultsPage({ dashboard }: { dashboard: DashboardPayload | null }) {
  const { link } = useStudentShell();

  if (!link || link.status !== "linked") {
    return <ClientRedirect href="/profile" />;
  }

  if (!dashboard) {
    return <ClientRedirect href="/profile" />;
  }

  return (
    <div className="student-results">
      <header className="student-results-header">
        <h1>Results</h1>
        <ResultsSummaryActions dashboard={dashboard} />
      </header>
      {dashboard.semesters.length ? (
        <SemesterCards semesters={dashboard.semesters} />
      ) : (
        <div className="student-results-empty">No semester results available.</div>
      )}
    </div>
  );
}
