import { ResultsPage } from "@/components/student-pages/results";
import { getStudentPageSnapshot } from "@/lib/student-page-data";

export default async function Page() {
  const snapshot = await getStudentPageSnapshot();
  return <ResultsPage dashboard={snapshot?.dashboard ?? null} />;
}
