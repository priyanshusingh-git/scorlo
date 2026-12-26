import { HomePage } from "@/components/student-pages/home";
import { getStudentPageSnapshot } from "@/lib/student-page-data";

export default async function Page() {
  const snapshot = await getStudentPageSnapshot();
  const view = snapshot ? {
    dashboard: {
      student: snapshot.dashboard.student,
      metrics: snapshot.dashboard.metrics,
      semesters: snapshot.dashboard.semesters.slice(0, 1).map(({ semester_no }) => ({ semester_no }))
    },
    home_view: snapshot.home_view
  } : null;
  return <HomePage snapshot={view} />;
}
