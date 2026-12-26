"use client";

import { useDismissDetails } from "@/components/use-dismiss-details";

import { useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import type { UserDirectoryFilters } from "@/lib/user-directory-filters";

export function UserDirectoryFilterControl({ filters }: { filters: UserDirectoryFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const panel = useRef<HTMLDetailsElement>(null);
  useDismissDetails(panel);
  const active = Object.values(filters).filter(Boolean).length;

  function updateFilter(key: keyof UserDirectoryFilters, value: string) {
    const params = new URLSearchParams(window.location.search);
    params.delete("page");
    if (value) params.set(key, value);
    else params.delete(key);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function clearFilters() {
    const params = new URLSearchParams(window.location.search);
    for (const key of ["link", "verification", "dashboard", "page"]) params.delete(key);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    if (panel.current) panel.current.open = false;
  }

  return (
    <details ref={panel} className="user-filter-panel">
      <summary aria-label={active ? `Filters, ${active} active` : "Filters"}>
        <SlidersHorizontal size={17} aria-hidden="true" />
        <span>Filters</span>
        {active ? <span className="user-filter-count">{active}</span> : null}
      </summary>
      <div className="user-filter-options">
        <label>
          Link status
          <select value={filters.link} onChange={(event) => updateFilter("link", event.target.value)}>
            <option value="">All link statuses</option>
            <option value="linked">Linked</option>
            <option value="pending_data">Pending data</option>
            <option value="rejected">Rejected</option>
            <option value="no_link">Unlinked</option>
          </select>
        </label>
        <label>
          Email verification
          <select value={filters.verification} onChange={(event) => updateFilter("verification", event.target.value)}>
            <option value="">All verification statuses</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
        </label>
        <label>
          Dashboard status
          <select value={filters.dashboard} onChange={(event) => updateFilter("dashboard", event.target.value)}>
            <option value="">All dashboard statuses</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>
        <button type="button" onClick={clearFilters} disabled={!active}>Clear filters</button>
      </div>
    </details>
  );
}
