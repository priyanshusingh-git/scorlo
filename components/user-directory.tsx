"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DirectoryPagination } from "@/components/directory-pagination";
import { UserSearch } from "@/components/user-search";
import { UserDirectoryFilterControl } from "@/components/user-directory-filters";
import type { UserDirectoryFilters } from "@/lib/user-directory-filters";
import { GraduationCap, LayoutGrid, List, Settings2, UserRound, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";

type UserEntry = {
  id: number;
  name: string;
  email: string;
  roll: string | null;
  linkStatus: string | null;
  verified: boolean;
  dashboardEnabled: boolean;
  overview: React.ReactNode;
  academic: React.ReactNode;
  accountActions: React.ReactNode;
};

function UserManage({ entry }: { entry: UserEntry }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [section, setSection] = useState<"overview" | "academic" | "actions">("overview");
  const sections = [
    { key: "overview", label: "Overview" },
    { key: "academic", label: "Academic record" },
    { key: "actions", label: "Account actions" }
  ] as const;

  return (
    <>
      <button ref={trigger} type="button" className="staff-manage-button" title="Manage" aria-label={`Manage ${entry.name}`} onClick={() => dialog.current?.showModal()}>
        <Settings2 size={17} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="user-manage-dialog" aria-label={`Manage ${entry.name}`} onClose={() => {
        setSection("overview");
        trigger.current?.focus();
      }}>
        <header className="user-manage-header">
          <div className="user-manage-heading">
            <div className="user-manage-avatar" aria-hidden="true">{entry.name.slice(0, 1).toUpperCase()}</div>
            <div className="user-manage-identity">
              <p>Manage user</p>
              <h2>{entry.name}</h2>
              <span>{entry.email}</span>
            </div>
          </div>
          <button type="button" className="user-manage-close" aria-label="Close manage user" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        <nav className="user-manage-tabs" aria-label="Manage user sections">
          {sections.map(({ key, label }) => <button key={key} type="button" aria-pressed={section === key}
            onClick={() => setSection(key)}>{label}</button>)}
        </nav>
        <div className="user-manage-content">
          <section hidden={section !== "overview"} className="user-manage-section">
            <h3><UserRound size={17} aria-hidden="true" /> Account overview</h3>
            <div className="user-manage-facts">
              <div><span>Email verification</span><StatusBadge tone={entry.verified ? "success" : "warning"}>{entry.verified ? "Verified" : "Unverified"}</StatusBadge></div>
              <div><span>Academic link</span><StatusBadge tone={entry.linkStatus === "linked" ? "success" : "warning"}>{entry.linkStatus?.replaceAll("_", " ") ?? "No link"}</StatusBadge></div>
              <div><span>Roll number</span><strong>{entry.roll ?? "—"}</strong></div>
            </div>
            <div className="user-manage-form">{entry.overview}</div>
          </section>
          <section hidden={section !== "academic"} className="user-manage-section">
            <h3><GraduationCap size={18} aria-hidden="true" /> Academic record</h3>
            {entry.academic ? <div className="user-manage-form">{entry.academic}</div> :
              <p className="user-manage-empty">No academic link or pending request is available.</p>}
          </section>
          <section hidden={section !== "actions"} className="user-manage-section">
            <h3>Account actions</h3>
            <div className="user-manage-danger">
              <strong>Delete account</strong>
              <p>Deleting this user also removes linked app records.</p>
              {entry.accountActions}
            </div>
          </section>
        </div>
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
