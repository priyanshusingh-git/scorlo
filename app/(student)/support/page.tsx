import { SupportNewRequest } from "@/components/support-new-request";
import { StudentSupportIssues } from "@/components/student-support-issues";

export default function SupportPage() {
  return <div className="student-detail-page">
    <header className="support-page-heading">
      <h1 className="student-detail-title">Support</h1>
      <SupportNewRequest />
    </header>
    <section className="student-detail-panel">
      <div className="student-detail-panel-heading"><h2>My tickets</h2></div>
      <StudentSupportIssues />
    </section>
  </div>;
}
