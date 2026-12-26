import { HomePage } from "@/components/student-pages/home";
import { redirect } from "next/navigation";
import { getStudentPageSnapshot, getStudentShellData } from "@/lib/student-page-data";

export default async function Page() {
  const { user, link } = await getStudentShellData();
  if (!link || link.status === "pending_data" || link.status === "rejected") redirect("/profile");
  const snapshot = await getStudentPageSnapshot();
  const view = snapshot ? {
    dashboard: {
      student: snapshot.dashboard.student,
      metrics: snapshot.dashboard.metrics,
      semesters: snapshot.dashboard.semesters.slice(0, 1).map(({ semester_no }) => ({ semester_no }))
    },
    home_view: snapshot.home_view
  } : null;
  return <HomePage snapshot={view} fallbackName={user.email ?? "Student"} />;
}
