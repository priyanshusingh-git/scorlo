export function HeroCard({ name }: { name: string }) {
  return (
    <section className="student-welcome">
      <div className="student-welcome-copy">
        <h1>Welcome, <span>{name}</span></h1>
      </div>
      <div className="student-welcome-decoration" aria-hidden="true" />
    </section>
  );
}
