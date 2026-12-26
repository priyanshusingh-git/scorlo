function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`scorlo-skeleton rounded-lg ${className}`} />;
}

export default function AdminStudentProfileLoading() {
  return (
    <div className="admin-student-profile" aria-busy="true">
      <span className="sr-only" role="status">Loading student profile</span>
      <Skeleton className="h-4 w-20" />
      <div className="student-profile-hero" aria-hidden="true">
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <Skeleton className="mt-4 h-6 w-20" />
      </div>
      <div className="student-profile-metrics" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="student-profile-tile space-y-2">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-6 w-1/2" />
          </div>
        ))}
      </div>
      {["Rankings", "Semesters"].map((section) => (
        <section key={section} className="student-profile-panel" aria-hidden="true">
          <Skeleton className="mb-4 h-5 w-28" />
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </section>
      ))}
    </div>
  );
}
