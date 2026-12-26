"use client";

import { useDismissDetails } from "@/components/use-dismiss-details";

import { useEffect, useRef, useState } from "react";
import { LayoutGrid, List, Search, Settings2, SlidersHorizontal, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { DirectoryPagination } from "@/components/directory-pagination";

type StaffEntry = {
  id: number;
  name: string;
  email: string;
  role: string;
  branch: string | null;
  status: string;
  verified: boolean;
  current: boolean;
  management?: React.ReactNode;
};

function ManageStaff({ entry }: { entry: StaffEntry }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!entry.management) return null;
  return (
    <>
      <button ref={trigger} type="button" className="staff-manage-button" aria-label={`Manage ${entry.name}`} title="Manage" onClick={() => dialog.current?.showModal()}>
        <Settings2 size={17} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className="staff-manage-dialog"
        aria-label={`Manage ${entry.name}`}
        onClose={() => trigger.current?.focus()}
      >
        <div className="staff-dialog-heading">
          <div><h2>Manage staff</h2><p>{entry.name}</p></div>
          <button type="button" className="staff-dialog-close" aria-label="Close dialog" onClick={() => dialog.current?.close()}>
            <X size={19} />
          </button>
        </div>
        <div className="staff-dialog-body">{entry.management}</div>
      </dialog>
    </>
  );
}

function StaffStatus({ entry }: { entry: StaffEntry }) {
  return <StatusBadge tone={entry.status === "active" ? "success" : "danger"}>{entry.status}</StatusBadge>;
}

export function StaffDirectorySearch({ entries }: { entries: StaffEntry[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [roleFilter, setRoleFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("");
  const filterPanel = useRef<HTMLDetailsElement>(null);
  useDismissDetails(filterPanel);
  const roles = Array.from(new Set(entries.map((entry) => entry.role))).sort();
  const branches = Array.from(new Set(entries.flatMap((entry) => entry.branch ? [entry.branch] : []))).sort();
  const activeFilters = [roleFilter, branchFilter, statusFilter, verificationFilter].filter(Boolean).length;

  function clearFilters() {
    setRoleFilter("");
    setBranchFilter("");
    setStatusFilter("");
    setVerificationFilter("");
    setPage(1);
    if (filterPanel.current) filterPanel.current.open = false;
  }
  const [view, setView] = useState<"table" | "cards">("table");

  useEffect(() => {
    try {
      const savedView = window.localStorage.getItem("scorlo:staff-directory-view");
      if (savedView === "table" || savedView === "cards") setView(savedView);
    } catch {
      // Keep the default view if browser storage is unavailable.
    }
  }, []);

  function changeView(nextView: "table" | "cards") {
    setView(nextView);
    try {
      window.localStorage.setItem("scorlo:staff-directory-view", nextView);
    } catch {
      // The view still works without persistent browser storage.
    }
  }
  const normalized = query.trim().toLowerCase();
  const matches = entries.filter((entry) =>
    [entry.name, entry.email, entry.role, entry.branch].filter(Boolean).join(" ").toLowerCase().includes(normalized) &&
    (!roleFilter || entry.role === roleFilter) &&
    (!branchFilter || (branchFilter === "__none" ? !entry.branch : entry.branch === branchFilter)) &&
    (!statusFilter || entry.status === statusFilter) &&
    (!verificationFilter || entry.verified === (verificationFilter === "verified"))
  );

  const currentPage = Math.min(page, Math.max(1, Math.ceil(matches.length / pageSize)));
  const visible = matches.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="staff-search-area">
      <div className="staff-directory-toolbar">
        <div className="staff-search-control">
          <Search size={18} aria-hidden="true" />
          <input type="search" aria-label="Search staff directory" placeholder="Search name, email or branch" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          {query ? <button type="button" onClick={() => { setQuery(""); setPage(1); }} aria-label="Clear staff search"><X size={16} /></button> : null}
        </div>
        <div className="user-toolbar-actions">
          <details ref={filterPanel} className="user-filter-panel">
            <summary aria-label={activeFilters ? `Staff filters, ${activeFilters} active` : "Staff filters"}>
              <SlidersHorizontal size={17} aria-hidden="true" />
              <span className="staff-filter-label">Filters</span>
              {activeFilters ? <span className="user-filter-count">{activeFilters}</span> : null}
            </summary>
            <div className="user-filter-options">
              <label>Role
                <select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}>
                  <option value="">All roles</option>
                  {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <label>Branch
                <select value={branchFilter} onChange={(event) => { setBranchFilter(event.target.value); setPage(1); }}>
                  <option value="">All branches</option>
                  <option value="__none">No branch</option>
                  {branches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
                </select>
              </label>
              <label>Status
                <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <label>Verification
                <select value={verificationFilter} onChange={(event) => { setVerificationFilter(event.target.value); setPage(1); }}>
                  <option value="">All verification statuses</option>
                  <option value="verified">Verified</option>
                  <option value="unverified">Unverified</option>
                </select>
              </label>
              <button type="button" disabled={!activeFilters} onClick={clearFilters}>Clear filters</button>
            </div>
          </details>
        <div className="staff-view-switch" role="group" aria-label="Directory view">
          <button type="button" aria-label="Table view" title="Table view" aria-pressed={view === "table"} onClick={() => changeView("table")}><List size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Card view" title="Card view" aria-pressed={view === "cards"} onClick={() => changeView("cards")}><LayoutGrid size={18} aria-hidden="true" /></button>
        </div>
        </div>
      </div>
      {!matches.length ? (
        <p className="staff-search-empty">{normalized || activeFilters ? "No staff match your filters or search." : "No staff accounts found."}</p>
      ) : view === "table" ? (
        <div className="staff-table-scroll" role="region" aria-label="Staff table" tabIndex={0}>
          <table className="staff-table" role="table">
            <thead role="rowgroup"><tr role="row"><th scope="col">Staff</th><th scope="col">Role</th><th scope="col" className="staff-branch-column">Branch</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
            <tbody role="rowgroup">
              {visible.map((entry) => (
                <tr key={entry.id} role="row">
                  <td data-label="Staff"><div className="admin-staff-identity"><strong>{entry.name}</strong><p>{entry.email}</p></div></td>
                  <td data-label="Role">{entry.role}</td>
                  <td data-label="Branch" className="staff-branch-column">{entry.branch ?? "—"}</td>
                  <td data-label="Status"><div className="staff-table-status"><StaffStatus entry={entry} />{entry.current ? <span className="staff-current">Current session</span> : null}{!entry.verified ? <span className="staff-current">Unverified</span> : null}</div></td>
                  <td data-label="Action"><ManageStaff entry={entry} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-staff-list">
          {visible.map((entry) => (
            <article key={entry.id} className="admin-staff-card">
              <div className="admin-staff-card-heading">
                <div className="admin-staff-avatar" aria-hidden="true">{entry.name.slice(0, 1).toUpperCase()}</div>
                <div className="admin-staff-identity"><h3>{entry.name}</h3><p>{entry.email}</p></div>
                <div className="directory-card-action"><ManageStaff entry={entry} /></div>
              </div>
              <div className="admin-staff-badges">
                <StatusBadge tone="info">{entry.role}</StatusBadge>
                {entry.branch ? <StatusBadge tone="accent">{entry.branch}</StatusBadge> : null}
                <StaffStatus entry={entry} />
                {!entry.verified ? <StatusBadge tone="danger">Unverified</StatusBadge> : null}
                {entry.current ? <StatusBadge tone="info">Current session</StatusBadge> : null}
              </div>
            </article>
          ))}
        </div>
      )}
      <DirectoryPagination page={currentPage} total={matches.length} pageSize={pageSize} itemType={view === "cards" ? "cards" : "rows"} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  );
}
