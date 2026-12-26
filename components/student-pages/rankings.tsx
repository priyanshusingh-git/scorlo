"use client";

import { ClientRedirect } from "@/components/client-redirect";
import { LeaderboardTabs } from "@/components/leaderboard";
import type { RankingsPayload } from "@/lib/queries/rankings";
import { useStudentShell } from "@/components/student-shell-provider";

export function RankingsPage({ rankings }: { rankings: RankingsPayload | null }) {
  const { link } = useStudentShell();

  if (!link || link.status !== "linked") {
    return <ClientRedirect href="/profile" />;
  }

  if (!rankings) {
    return <ClientRedirect href="/profile" />;
  }

  return (
    <>
      <LeaderboardTabs rankings={rankings} />
    </>
  );
}
