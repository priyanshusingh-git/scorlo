"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

export function UserSearch({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === initialQuery) return;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete("page");
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");
      const suffix = params.toString();
      router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, initialQuery, pathname, router]);

  useEffect(() => {
    const handleBack = () => setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, []);

  return (
    <div className="staff-search-control user-live-search">
      <Search size={18} aria-hidden="true" />
      <input type="search" aria-label="Search users" placeholder="Search email, roll number or name" value={query} onChange={(event) => setQuery(event.target.value)} />
      {query ? <button type="button" aria-label="Clear user search" onClick={() => setQuery("")}><X size={16} /></button> : null}
    </div>
  );
}
