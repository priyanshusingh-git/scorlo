import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminDangerButton } from "@/components/admin-actions";
import { AdminStudentExportTrigger } from "@/components/admin-student-export-trigger";
import { StatusBadge } from "@/components/status-badge";
import { isMainAdminUser, requireAdminSession } from "@/lib/auth/admin";
import { formatBranchLabel } from "@/lib/branch-label";
import { getAdminStudentDetailForScope } from "@/lib/queries/admin";
import { getDashboardForStudent } from "@/lib/queries/dashboard";
import { getRankingsForStudent } from "@/lib/queries/rankings";
import { getBranchScopedAccess } from "@/lib/staff-access";

type PageProps = {
  params: Promise<{
    studentId: string;
  }>;
  searchParams: Promise<{ directory?: string }>;
};

export default async function AdminStudentProfilePage({ params, searchParams }: PageProps) {
  const admin = await requireAdminSession();
  const isMainAdmin = isMainAdminUser(admin);
  const scopedBranch = getBranchScopedAccess(admin);
  const [{ studentId }, { directory }] = await Promise.all([params, searchParams]);
  const directoryParams = new URLSearchParams(directory ?? "");
  const returnParams = new URLSearchParams();
  for (const key of ["q", "branch", "course", "page", "pageSize"]) {
    const value = directoryParams.get(key);
    if (value) returnParams.set(key, value);
  }
  const directoryHref = returnParams.size ? `/admin/students?${returnParams.toString()}` : "/admin/students";
  const parsedStudentId = Number(studentId);

  if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
    notFound();
  }

  const detail = await getAdminStudentDetailForScope(parsedStudentId, scopedBranch);

  if (!detail) {
    notFound();
  }

  const [rankings, dashboard] = await Promise.all([
    getRankingsForStudent(parsedStudentId),
    getDashboardForStudent(parsedStudentId)
  ]);
  const dashboardBySem = new Map(
    (dashboard?.semesters ?? []).map((sem) => [sem.semester_no, sem])
  );

  return (
    <div className="admin-student-profile">
      <Link href={directoryHref} className="student-profile-back"><ArrowLeft size={16} /> Students</Link>
      <header className="student-profile-hero">
        <div className="student-profile-hero-top">
          <div className="student-profile-avatar" aria-hidden="true">{(detail.name ?? "S").slice(0, 1).toUpperCase()}</div>
          <div className="student-profile-heading">
            <h1>{detail.name ?? "Unnamed student"}</h1>
            <p>{detail.roll_no}{detail.branch_name ? ` · ${formatBranchLabel(detail.branch_name)}` : ""}</p>
          </div>
          <AdminStudentExportTrigger mode="single" studentId={detail.id} studentLabel={detail.name ?? detail.roll_no} />
        </div>
        <div className="student-profile-badges">
          <StatusBadge tone={detail.linked_app_user_id ? "success" : "warning"}>
            {detail.linked_app_user_id ? "Linked" : "Unlinked"}
          </StatusBadge>
          {detail.passing_year ? <StatusBadge tone="info">Batch {detail.passing_year}</StatusBadge> : null}
        </div>
      </header>

      <section className="student-profile-metrics" aria-label="Academic summary">
        <InfoTile label="CGPA" value={detail.cgpa ?? "--"} />
        <InfoTile label="Overall %" value={detail.overall_percentage ?? "--"} />
        <InfoTile label="Active backs" value={String(detail.active_backs)} />
        <InfoTile label="Cleared backs" value={String(detail.cleared_backs)} />
      </section>

      <details className="student-profile-extra">
        <summary className="student-profile-details-button">
          <span className="details-show">Show student details</span>
          <span className="details-hide">Hide student details</span>
        </summary>
        <div className="student-profile-extra-content">
      <section className="student-profile-panel">
        <h2>Student details</h2>
        <dl className="student-profile-detail-grid">
          <ProfileDetail label="Enrollment number" value={detail.enrollment_no} />
          <ProfileDetail label="Course" value={detail.course_name} />
          <ProfileDetail label="Branch" value={detail.branch_name ? formatBranchLabel(detail.branch_name) : null} />
          <ProfileDetail label="Institute" value={detail.institute_name} />
          <ProfileDetail label="Passing year" value={detail.passing_year} />
          <ProfileDetail label="Course code" value={detail.course_code} />
          <ProfileDetail label="Branch code" value={detail.branch_code} />
          <ProfileDetail label="Institute code" value={detail.institute_code} />
        </dl>
      </section>

      <section className="student-profile-panel">
        <h2>Personal details</h2>
        <dl className="student-profile-detail-grid">
          <ProfileDetail label="Gender" value={detail.gender} />
          <ProfileDetail label="Father's name" value={detail.father_name} />
          <ProfileDetail label="Mother's name" value={detail.mother_name} />
          <ProfileDetail label="Linked email" value={detail.linked_email} />
        </dl>
      </section>
        </div>
      </details>

      <section className="student-profile-panel">
        <h2>Rankings</h2>
        <div className="student-profile-rankings">
          <RankingScopeCard title="Branch ranking"
            metricRank={rankings?.scopes.branch.metrics.cgpa.self_rank ?? null}
            percentageRank={rankings?.scopes.branch.metrics.percentage.self_rank ?? null} />
          <RankingScopeCard title="Batch ranking"
            metricRank={rankings?.scopes.batch.metrics.cgpa.self_rank ?? null}
            percentageRank={rankings?.scopes.batch.metrics.percentage.self_rank ?? null} />
        </div>
      </section>

      <section className="student-profile-panel">
        <h2>Semesters</h2>
        {detail.recent_semesters.length ? (
          <div className="student-profile-semester-scroll" role="region" aria-label="Semester summary" tabIndex={0}>
            <table className="student-profile-semester-table">
              <thead><tr><th scope="col">Sem</th><th scope="col">SGPA</th><th scope="col">Branch rank</th><th scope="col">Batch rank</th><th scope="col" className="student-extra-column">Marks</th><th scope="col" className="student-extra-column">Percentage</th><th scope="col" className="student-extra-column">Session</th><th scope="col" className="student-extra-column">Declared</th><th scope="col">Status</th></tr></thead>
              <tbody>{detail.recent_semesters.map((semester) => {
                const branchRank = rankings?.scopes.branch.semester_metrics.find((item) => item.semester_no === semester.semester_no)?.self_rank ?? null;
                const batchRank = rankings?.scopes.batch.semester_metrics.find((item) => item.semester_no === semester.semester_no)?.self_rank ?? null;
                const canonicalSem = dashboardBySem.get(semester.semester_no);
                const maxMarks = canonicalSem?.max_marks ?? semester.max_marks;
                const pct = canonicalSem?.percentage ?? semester.percentage;
                const statusLabel = canonicalSem?.status_badge_label ?? normalizeSemesterStatus(semester.result_status, detail.active_backs);
                const statusTone = canonicalSem?.status_badge_tone ?? normalizeSemesterStatusTone(semester.result_status, detail.active_backs);
                return (
                  <tr key={semester.semester_no}>
                    <th scope="row">Sem {semester.semester_no}</th>
                    <td>{semester.sgpa ?? "--"}</td>
                    <td>{formatRankValue(branchRank)}</td>
                    <td>{formatRankValue(batchRank)}</td>
                    <td className="student-extra-column">{semester.total_marks_obtained ?? "—"}{maxMarks !== null ? ` / ${maxMarks}` : ""}</td>
                    <td className="student-extra-column">{pct !== null ? `${pct}%` : "—"}</td>
                    <td className="student-extra-column">{[semester.session_id, semester.session_type].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="student-extra-column">{semester.date_of_declaration ?? "—"}</td>
                    <td><StatusBadge tone={statusTone}>{statusLabel}</StatusBadge></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <p className="text-sm text-slate">No semester records available.</p>}
      </section>

      {isMainAdmin ? (
        <details className="student-profile-danger">
          <summary>Danger zone</summary>
          <div className="student-profile-danger-body">
            <AdminDangerButton label="Delete student academic record" url={`/api/admin/students/${detail.id}`}
              confirmMessage={`Delete the academic record for ${detail.roll_no}? This removes dependent academic tables and resets any linked app account.`}
              successMessage="Student record deleted." />
          </div>
        </details>
      ) : null}
    </div>
  );
}

function ProfileDetail({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="student-profile-detail">
      <dt>{label}</dt>
      <dd>{value === null || value === undefined || value === "" ? "—" : value}</dd>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="student-profile-tile">
      <div>{label}</div>
      <strong>{value}</strong>
    </div>
  );
}

function RankingScopeCard({ title, metricRank, percentageRank }: {
  title: string;
  metricRank: number | null;
  percentageRank: number | null;
}) {
  return (
    <article className="student-profile-rank-card">
      <h3>{title}</h3>
      <div className="student-profile-rank-values">
        <InfoTile label="CGPA rank" value={formatRankValue(metricRank)} />
        <InfoTile label="Percentage rank" value={formatRankValue(percentageRank)} />
      </div>
    </article>
  );
}

function formatRankValue(rank: number | null) {
  if (!rank) return "--";
  return String(rank);
}

function normalizeSemesterStatus(value: string | null, activeBacks: number) {
  const raw = (value ?? "").trim();
  const normalized = raw.toUpperCase();

  if (!normalized || normalized === "PASS") {
    return "Pass";
  }

  if (normalized.replace(/\s+/g, "").includes("CP(0)")) {
    return "Pass";
  }

  if (normalized.includes("PWG")) {
    return "PWG";
  }

  if (activeBacks === 0 && (normalized.includes("CP") || normalized.includes("PCP"))) {
    return "Cleared";
  }

  return raw || "Unknown";
}

function normalizeSemesterStatusTone(value: string | null, activeBacks: number) {
  const raw = (value ?? "").trim();
  const normalized = raw.toUpperCase();

  if (!normalized || normalized === "PASS" || normalized.replace(/\s+/g, "").includes("CP(0)")) {
    return "success";
  }

  if (normalized.includes("PWG")) {
    return "accent";
  }

  if (activeBacks === 0 && (normalized.includes("CP") || normalized.includes("PCP"))) {
    return "success";
  }

  if (normalized.includes("CP") || normalized.includes("PCP")) {
    return "warning";
  }

  return "info";
}
