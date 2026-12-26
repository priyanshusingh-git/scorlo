import { AppShell } from "@/components/app-shell";
import { StudentShellProvider } from "@/components/student-shell-provider";
import { getStudentShellData } from "@/lib/student-page-data";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user, link } = await getStudentShellData();
  return <StudentShellProvider value={{ user, link }}><AppShell>{children}</AppShell></StudentShellProvider>;
}
