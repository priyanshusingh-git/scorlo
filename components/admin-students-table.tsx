"use client";

import { useDismissDetails } from "@/components/use-dismiss-details";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, LayoutGrid, List, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { DirectoryPagination } from "@/components/directory-pagination";
import { useSearchParams } from "next/navigation";
import { AdminStudentExportTrigger } from "@/components/admin-student-export-trigger";
import { formatBranchLabel } from "@/lib/branch-label";

type StudentRow = {
  id: number;
  batch_rank: number | null;
  roll_no: string;
  name: string | null;
  branch_name: string | null;
};

type StudentsResponse = {
  rows: StudentRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  availableBranches: string[];
  availableCourses: string[];
  message?: string;
};

const STUDENTS_TABLE_CACHE = new Map<string, { data: StudentsResponse; expiresAt: number }>();
const STUDENTS_CACHE_TTL = 120_000;

function readStudentsCache(key: string) {
  const entry = STUDENTS_TABLE_CACHE.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    STUDENTS_TABLE_CACHE.delete(key);
    return null;
  }
  return entry.data;
}

function writeStudentsCache(key: string, data: StudentsResponse) {
  if (STUDENTS_TABLE_CACHE.size >= 50) {
    const oldest = STUDENTS_TABLE_CACHE.keys().next().value;
    if (oldest !== undefined) STUDENTS_TABLE_CACHE.delete(oldest);
  }
  STUDENTS_TABLE_CACHE.set(key, { data, expiresAt: Date.now() + STUDENTS_CACHE_TTL });
}

function parsePositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function buildStudentsTableUrl(
  query: string,
  branch: string,
  course: string,
  page: number,
  pageSize: number
) {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (branch.trim()) params.set("branch", branch.trim());
  if (course.trim()) params.set("course", course.trim());
  if (page > 1) params.set("page", String(page));
  if (pageSize !== 10) params.set("pageSize", String(pageSize));
  const next = params.toString();
  return next ? `/admin/students?${next}` : "/admin/students";
}

export function AdminStudentsTable({ isScoped = false, cacheScope }: { isScoped?: boolean; cacheScope: number }) {
  const searchParams = useSearchParams();
  const urlQuery = useMemo(() => searchParams.get("q") ?? "", [searchParams]);
  const urlBranch = useMemo(() => searchParams.get("branch") ?? "", [searchParams]);
  const urlCourse = useMemo(() => searchParams.get("course") ?? "", [searchParams]);
  const urlPage = useMemo(() => parsePositiveInt(searchParams.get("page"), 1), [searchParams]);
  const urlPageSize = useMemo(() => parsePositiveInt(searchParams.get("pageSize"), 10), [searchParams]);
  const [view, setView] = useState<"table" | "cards">("table");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("scorlo:student-directory-view");
      if (saved === "table" || saved === "cards") setView(saved);
    } catch {
      // Use the default view when storage is unavailable.
    }
  }, []);

  function changeView(next: "table" | "cards") {
    setView(next);
    try {
      window.localStorage.setItem("scorlo:student-directory-view", next);
    } catch {
      // The view remains usable without storage.
    }
  }
  const [draftQuery, setDraftQuery] = useState(urlQuery);
  const [query, setQuery] = useState(urlQuery);
  const [branch, setBranch] = useState(urlBranch);
  const [course, setCourse] = useState(urlCourse);
  const [page, setPage] = useState(urlPage);
  const [pageSize, setPageSize] = useState(urlPageSize);
  const [data, setData] = useState<StudentsResponse | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const filterPanel = useRef<HTMLDetailsElement>(null);
  useDismissDetails(filterPanel);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const directoryRef = useRef<HTMLDivElement>(null);
  const lastPushedSearchRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const currentUrlSearch = buildStudentsTableUrl(urlQuery, urlBranch, urlCourse, urlPage, urlPageSize);
    if (lastPushedSearchRef.current === currentUrlSearch) {
      lastPushedSearchRef.current = null;
      return;
    }
    setDraftQuery(urlQuery);
    setQuery(urlQuery);
    setBranch(urlBranch);
    setCourse(urlCourse);
    setPage(urlPage);
    setPageSize(urlPageSize);
  }, [urlBranch, urlCourse, urlPage, urlPageSize, urlQuery]);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const cacheKey = JSON.stringify({ cacheScope, query, branch, course, page, pageSize });
    const cached = readStudentsCache(cacheKey);
    if (cached) {
      setData(cached);
      setPending(false);
      setError(null);
      return;
    }

    async function load() {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setPending(true);
        setError(null);
      }

      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (branch.trim()) params.set("branch", branch.trim());
        if (course.trim()) params.set("course", course.trim());
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));

        const response = await fetch(`/api/admin/students?${params.toString()}`);

        const payload = (await response.json()) as
          | ({ ok?: boolean; error?: string; message?: string } & Partial<StudentsResponse>)
          | null;

        if (!response.ok || !payload) {
          throw new Error(payload?.message ?? "Unable to load students.");
        }

        const nextData = {
          rows: payload.rows ?? [],
          totalCount: payload.totalCount ?? 0,
          page: payload.page ?? 1,
          pageSize: payload.pageSize ?? pageSize,
          availableBranches: payload.availableBranches ?? [],
          availableCourses: payload.availableCourses ?? []
        };
        writeStudentsCache(cacheKey, nextData);
        if (mountedRef.current && requestId === requestIdRef.current) {
          setData(nextData);
        }
      } catch (loadError) {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load students.");
        }
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setPending(false);
        }
      }
    }

    void load();
  }, [branch, cacheScope, course, page, pageSize, query]);

  const directoryQuery = buildStudentsTableUrl(query, branch, course, page, pageSize).split("?")[1] ?? "";
  const studentProfileHref = (id: number) => directoryQuery
    ? `/admin/students/${id}?directory=${encodeURIComponent(directoryQuery)}`
    : `/admin/students/${id}`;

  const positionKey = `scorlo:student-directory-position:${cacheScope}:${directoryQuery}`;

  function rememberPosition(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const table = event.currentTarget.closest<HTMLElement>(".staff-table-scroll");
    try {
      sessionStorage.setItem(positionKey, JSON.stringify({
        windowY: window.scrollY,
        tableTop: table?.scrollTop ?? 0,
        tableLeft: table?.scrollLeft ?? 0
      }));
    } catch {
      // The directory remains usable when session storage is unavailable.
    }
  }

  useLayoutEffect(() => {
    if (pending || !data) return;
    let saved: { windowY: number; tableTop: number; tableLeft: number } | null = null;
    try {
      const value = sessionStorage.getItem(positionKey);
      if (value) saved = JSON.parse(value);
    } catch {
      return;
    }
    if (!saved) return;
    const position = saved;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: position.windowY, behavior: "instant" });
      const table = directoryRef.current?.querySelector<HTMLElement>(".staff-table-scroll");
      if (table) {
        table.scrollTop = position.tableTop;
        table.scrollLeft = position.tableLeft;
      }
      try { sessionStorage.removeItem(positionKey); } catch { /* Storage unavailable. */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data, pending, positionKey]);

  const totalCount = data?.totalCount ?? 0;
  const currentPage = data?.page ?? page;
  const currentPageSize = data?.pageSize ?? pageSize;
  const rows = data?.rows ?? [];
  const availableBranches = data?.availableBranches ?? [];
  const availableCourses = data?.availableCourses ?? [];

  function pushStudentsUrl(
    nextQuery: string,
    nextBranch: string,
    nextCourse: string,
    nextPage: number,
    nextPageSize: number
  ) {
    const nextUrl = buildStudentsTableUrl(nextQuery, nextBranch, nextCourse, nextPage, nextPageSize);
    lastPushedSearchRef.current = nextUrl;
    window.history.pushState({}, "", nextUrl);
  }

  useEffect(() => {
    const nextQuery = draftQuery.trim();
    if (nextQuery === query) return;
    const timer = window.setTimeout(() => {
      pushStudentsUrl(nextQuery, branch, course, 1, pageSize);
      setQuery(nextQuery);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftQuery, query, branch, course, pageSize]);

  function changePage(nextPage: number) {
    pushStudentsUrl(query, branch, course, nextPage, pageSize);
    setPage(nextPage);
  }

  function changePageSize(nextSize: number) {
    pushStudentsUrl(query, branch, course, 1, nextSize);
    setPage(1);
    setPageSize(nextSize);
  }

  function changeBranch(nextBranch: string) {
    pushStudentsUrl(query, nextBranch, course, 1, pageSize);
    setBranch(nextBranch);
    setPage(1);
  }

  function changeCourse(nextCourse: string) {
    pushStudentsUrl(query, branch, nextCourse, 1, pageSize);
    setCourse(nextCourse);
    setPage(1);
  }

  return (
    <div className="admin-students-page" ref={directoryRef}>
      <header className="admin-staff-header">
        <div className="admin-overview-header"><h1>Students</h1></div>
        <AdminStudentExportTrigger mode="list" query={query} branch={branch} course={course}
          page={currentPage} pageSize={currentPageSize} totalCount={totalCount} />
      </header>
      <section className="staff-search-area">
        <div className="staff-directory-toolbar">
          <div className="staff-search-control student-directory-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label="Search students" placeholder="Search name, roll number or institute"
              value={draftQuery} onChange={(event) => setDraftQuery(event.target.value)} />
            {draftQuery ? <button type="button" aria-label="Clear student search" onClick={() => setDraftQuery("")}><X size={16} /></button> : null}
          </div>
          <div className="user-toolbar-actions">
            <details ref={filterPanel} className="user-filter-panel">
              <summary aria-label="Student filters">
                <SlidersHorizontal size={17} aria-hidden="true" />
                <span className="staff-filter-label">Filters</span>
                {branch || course ? <span className="user-filter-count">{Number(Boolean(branch)) + Number(Boolean(course))}</span> : null}
              </summary>
              <div className="user-filter-options">
                {!isScoped ? <>
                  <label>Branch
                    <select value={branch} onChange={(event) => changeBranch(event.target.value)}>
                      <option value="">All branches</option>
                      {availableBranches.map((option) => <option key={option} value={option}>{formatBranchLabel(option)}</option>)}
                    </select>
                  </label>
                  <label>Course
                    <select value={course} onChange={(event) => changeCourse(event.target.value)}>
                      <option value="">All courses</option>
                      {availableCourses.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <button type="button" disabled={!branch && !course} onClick={() => {
                    pushStudentsUrl(query, "", "", 1, pageSize);
                    setBranch(""); setCourse(""); setPage(1);
                  }}>Clear filters</button>
                </> : <p className="staff-search-count">No additional filters available.</p>}
              </div>
            </details>
            <div className="staff-view-switch" role="group" aria-label="Student view">
              <button type="button" aria-label="Table view" title="Table view" aria-pressed={view === "table"} onClick={() => changeView("table")}><List size={18} /></button>
              <button type="button" aria-label="Card view" title="Card view" aria-pressed={view === "cards"} onClick={() => changeView("cards")}><LayoutGrid size={18} /></button>
            </div>
          </div>
        </div>
        {pending ? <p className="student-directory-loading" role="status"><LoaderCircle size={15} className="animate-spin" /> Updating</p> : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {!rows.length ? <p className="staff-search-empty">{pending ? "Loading students..." : "No matching students found."}</p> : view === "table" ? (
          <div className="staff-table-scroll" role="region" aria-label="Students table" tabIndex={0}>
            <table className={`staff-table student-records-table ${isScoped || branch ? "student-table-with-rank" : ""}`}>
              <colgroup>
                <col className="student-col-serial" />
                <col className="student-col-name" />
                <col className="student-col-roll" />
                {isScoped || branch ? <col className="student-col-rank" /> : null}
                <col className="student-col-branch" />
                <col className="student-col-action" />
              </colgroup>
              <thead><tr>
                <th scope="col">S. No.</th><th scope="col">Student</th><th scope="col">Roll number</th>
                {isScoped || branch ? <th scope="col">Rank</th> : null}
                <th scope="col">Branch</th><th scope="col">Action</th>
              </tr></thead>
              <tbody>{rows.map((student, index) => (
                <tr key={student.id}>
                  <td>{(currentPage - 1) * currentPageSize + index + 1}</td>
                  <td className="font-semibold text-ink">{student.name ?? "Unnamed student"}</td>
                  <td>{student.roll_no}</td>
                  {isScoped || branch ? <td>{student.batch_rank ?? "—"}</td> : null}
                  <td>{formatBranchLabel(student.branch_name)}</td>
                  <td><Link className="staff-manage-button" href={studentProfileHref(student.id)} onClick={rememberPosition} aria-label={`View ${student.name ?? "student"}`} title="View student"><ArrowUpRight size={17} /></Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="admin-staff-list">
            {rows.map((student) => (
              <article key={student.id} className="admin-staff-card">
                <div className="admin-staff-card-heading">
                  <div className="admin-staff-avatar" aria-hidden="true">{(student.name ?? "S").slice(0, 1).toUpperCase()}</div>
                  <div className="admin-staff-identity"><h3>{student.name ?? "Unnamed student"}</h3><p>{student.roll_no}</p></div>
                  <div className="directory-card-action">
                    <Link className="staff-manage-button" href={studentProfileHref(student.id)} onClick={rememberPosition} aria-label={`View ${student.name ?? "student"}`} title="View student"><ArrowUpRight size={17} /></Link>
                  </div>
                </div>
                <div className="admin-staff-badges">
                  <span className="student-branch-tag">{formatBranchLabel(student.branch_name)}</span>
                  {isScoped || branch ? <span className="student-branch-tag">Rank {student.batch_rank ?? "—"}</span> : null}
                </div>
              </article>
            ))}
          </div>
        )}
        <DirectoryPagination page={currentPage} total={totalCount} pageSize={currentPageSize}
          itemType={view === "cards" ? "cards" : "rows"} onPageChange={changePage} onPageSizeChange={changePageSize} />
      </section>
    </div>
  );
}
