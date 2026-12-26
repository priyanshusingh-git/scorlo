import { ProfilePage } from "@/components/student-pages/profile";
import { getStudentProfile } from "@/lib/student-page-data";

export default async function Page() {
  return <ProfilePage student={await getStudentProfile()} />;
}
