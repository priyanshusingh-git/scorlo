import { getBestSemester } from "@/lib/dashboard-view";
import { HomePage } from "@/components/student-pages/home";
import { redirect } from "next/navigation";
import { getStudentPageSnapshot, getStudentShellData } from "@/lib/student-page-data";

export default async function Page() {
  const { user, link } = await getStudentShellData();
  if (!link || link.status === "pending_data" || link.status === "rejected") redirect("/profile");
  const snapshot = await getStudentPageSnapshot();
  const bestSemester = snapshot ? getBestSemester(snapshot.dashboard) : null;
  const pwgCount = snapshot
    ? (() => {
        const graceSubjects = new Set<string>();
        let pwgSemesters = 0;
        for (const semester of snapshot.dashboard.semesters) {
          let semHasGrace = false;
          for (const subject of semester.subjects) {
            if ((subject.grade ?? "").trim().toUpperCase() === "E#") {
              graceSubjects.add(`${semester.semester_no}:${(subject.code ?? "").trim().toUpperCase()}`);
              semHasGrace = true;
            }
          }
          if (
            !semHasGrace &&
            (semester.status_badge_label === "PWG" ||
              (semester.result_status ?? "").trim().toUpperCase().includes("PWG"))
          ) {
            pwgSemesters += 1;
          }
        }
        return graceSubjects.size + pwgSemesters;
      })()
    : 0;
  const view = snapshot ? {
    dashboard: {
      student: snapshot.dashboard.student,
      metrics: snapshot.dashboard.metrics,
      semesters: snapshot.dashboard.semesters.slice(0, 1).map(({ semester_no }) => ({ semester_no }))
    },
    home_view: {
      ...snapshot.home_view,
      // Support existing cached snapshots until they are rebuilt.
      metric_tiles: snapshot.home_view.metric_tiles.map((tile) =>
        tile.label === "Active backs" ? {
          label: "Peak SGPA",
          value: bestSemester?.sgpa ?? "--",
          hint: bestSemester ? `Semester ${bestSemester.semester_no} result` : "No semester result found yet",
          tone: "accent" as const
        } : tile
      )
    }
  } : null;
  return <HomePage snapshot={view} fallbackName={user.email ?? "Student"} pwgCount={pwgCount} />;
}
