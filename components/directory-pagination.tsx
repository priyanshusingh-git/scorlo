"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export const DIRECTORY_PAGE_SIZES = [10, 20, 50, 100] as const;

export function DirectoryPagination({ page, total, pageSize, itemType, sizes = DIRECTORY_PAGE_SIZES, onPageChange, onPageSizeChange }: {
  page: number;
  total: number;
  pageSize: number;
  itemType: "cards" | "rows";
  sizes?: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= 10 && page === 1) return null;
  return (
    <nav className="directory-pagination" aria-label="Directory pagination">
      <label className="directory-page-size">
        <span className="sr-only">Items per page</span>
        <select aria-label="Items per page" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {sizes.map((size) => <option key={size} value={size}>{size} {itemType}</option>)}
        </select>
      </label>
      <div className="directory-pagination-actions">
        <span aria-live="polite">Page {page} of {pages}</span>
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft size={17} /></button>
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPageChange(page + 1)}><ChevronRight size={17} /></button>
      </div>
    </nav>
  );
}
