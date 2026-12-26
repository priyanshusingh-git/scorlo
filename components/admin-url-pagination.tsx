"use client";

import { usePathname, useRouter } from "next/navigation";
import { DirectoryPagination } from "@/components/directory-pagination";

export function AdminUrlPagination({ page, total, pageSize }: { page: number; total: number; pageSize: number }) {
  const router = useRouter();
  const pathname = usePathname();
  function navigate(nextPage: number, size: number) {
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(nextPage));
    params.set("pageSize", String(size));
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }
  return <DirectoryPagination page={page} total={total} pageSize={pageSize} itemType="cards" sizes={[10, 20, 50]}
    onPageChange={(next) => navigate(next, pageSize)} onPageSizeChange={(size) => navigate(1, size)} />;
}
