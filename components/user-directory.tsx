"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DirectoryPagination } from "@/components/directory-pagination";
import { UserSearch } from "@/components/user-search";
import { UserDirectoryFilterControl } from "@/components/user-directory-filters";
import type { UserDirectoryFilters } from "@/lib/user-directory-filters";
import { LayoutGrid, List, Settings2, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";

type UserEntry = {
  id: number;
  name: string;
  email: string;
  roll: string | null;
  linkStatus: string | null;
  verified: boolean;
  dashboardEnabled: boolean;
  management: React.ReactNode;
};

function UserManage({ entry }: { entry: UserEntry }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" className="staff-manage-button" title="Manage" aria-label={`Manage ${entry.name}`} onClick={() => dialog.current?.showModal()}>
        <Settings2 size={17} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="staff-manage-dialog" aria-label={`Manage ${entry.name}`} onClose={() => trigger.current?.focus()}>
        <div className="staff-dialog-heading">
          <div><h2>Manage user</h2><p>{entry.name}</p></div>
          <button type="button" className="staff-dialog-close" aria-label="Close dialog" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <div className="staff-dialog-body">{entry.management}</div>
      </dialog>
    </>
  );
}

export function UserDirectory({ entries, page, pageSize, initialQuery, total, filters }: {
  entries: UserEntry[]; page: number; pageSize: number; initialQuery: string; total: number; filters: UserDirectoryFilters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  function changePage(nextPage: number) {
    const params = new URLSearchParams(window.location.search);
    if (nextPage <= 1) params.delete("page");
    else params.set("page", String(nextPage));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }
  function changePageSize(size: number) {
    const params = new URLSearchParams(window.location.search);
    params.delete("page");
    if (size === 10) params.delete("size");
    else params.set("size", String(size));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }
  const [view, setView] = useState<"table" | "cards">("table");
  return (
    <section className="user-directory">
      <div className="user-directory-toolbar">
        <UserSearch initialQuery={initialQuery} />
        <div className="user-toolbar-actions">
        <UserDirectoryFilterControl filters={filters} />
        <div className="staff-view-switch" role="group" aria-label="User view">
          <button type="button" aria-label="Table view" title="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}><List size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Card view" title="Card view" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid size={18} aria-hidden="true" /></button>
        </div>
        </div>
      </div>
      {!entries.length ? <p className="staff-search-empty">No matching users found.</p> : view === "table" ? (
        <div className="staff-table-scroll" role="region" aria-label="Users table" tabIndex={0}>
          <table className="staff-table user-table">
            <thead><tr><th scope="col">User</th><th scope="col">Roll number</th><th scope="col">Link</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
            <tbody>{entries.map((entry) => (
              <tr key={entry.id}>
                <td><div className="admin-staff-identity"><strong>{entry.name}</strong><p>{entry.email}</p>{entry.roll ? <p className="user-mobile-roll">{entry.roll}</p> : null}</div></td>
                <td className="user-roll-column">{entry.roll ?? "—"}</td>
                <td><StatusBadge tone={entry.linkStatus === "linked" ? "success" : entry.linkStatus === "rejected" ? "danger" : "warning"}>{entry.linkStatus?.replaceAll("_", " ") ?? "No link"}</StatusBadge></td>
                <td><StatusBadge tone={entry.dashboardEnabled ? "success" : "danger"}>{entry.dashboardEnabled ? "Enabled" : "Disabled"}</StatusBadge>{!entry.verified ? <p className="user-verification-label">Unverified</p> : null}</td>
                <td><UserManage entry={entry} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="admin-staff-list">
          {entries.map((entry) => (
            <article key={entry.id} className="admin-staff-card">
              <div className="admin-staff-card-heading">
                <div className="admin-staff-avatar" aria-hidden="true">{entry.name.slice(0, 1).toUpperCase()}</div>
                <div className="admin-staff-identity"><h3>{entry.name}</h3><p>{entry.email}</p></div>
                <div className="directory-card-action"><UserManage entry={entry} /></div>
              </div>
              <div className="admin-staff-badges">
                {entry.roll ? <StatusBadge tone="info">{entry.roll}</StatusBadge> : null}
                <StatusBadge tone={entry.verified ? "success" : "danger"}>{entry.verified ? "Verified" : "Unverified"}</StatusBadge>
                <StatusBadge tone={entry.dashboardEnabled ? "success" : "danger"}>{entry.dashboardEnabled ? "Enabled" : "Disabled"}</StatusBadge>
                <StatusBadge tone={entry.linkStatus === "linked" ? "success" : "warning"}>{entry.linkStatus?.replaceAll("_", " ") ?? "No link"}</StatusBadge>
              </div>
            </article>
          ))}
        </div>
      )}
      <DirectoryPagination page={page} total={total} pageSize={pageSize} itemType={view === "cards" ? "cards" : "rows"} onPageChange={changePage} onPageSizeChange={changePageSize} />
      {page > 1 && total === 0 ? <button type="button" className="directory-first-page" onClick={() => changePage(1)}>Back to first page</button> : null}
    </section>
  );
}
