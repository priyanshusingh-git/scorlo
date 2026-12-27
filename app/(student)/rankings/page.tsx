import { RankingsPage } from "@/components/student-pages/rankings";
import { getStudentPageSnapshot } from "@/lib/student-page-data";

export default async function Page() {
  const snapshot = await getStudentPageSnapshot();
  return (
    <RankingsPage
      rankings={snapshot?.rankings ?? null}
      student={snapshot?.dashboard.student ?? null}
    />
  );
}
