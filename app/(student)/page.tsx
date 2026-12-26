import { getBestSemester } from "@/lib/dashboard-view";
import { HomePage } from "@/components/student-pages/home";
import { redirect } from "next/navigation";
import { getStudentPageSnapshot, getStudentShellData } from "@/lib/student-page-data";

export default async function Page() {
  const { user, link } = await getStudentShellData();
  if (!link || link.status === "pending_data" || link.status === "rejected") redirect("/profile");
  const snapshot = await getStudentPageSnapshot();
  const bestSemester = snapshot ? getBestSemester(snapshot.dashboard) : null;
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
  return <HomePage snapshot={view} fallbackName={user.email ?? "Student"} />;
}
