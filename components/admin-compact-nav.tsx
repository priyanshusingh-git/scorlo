"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, X } from "lucide-react";
import { useMobileChromeVisibility } from "@/components/use-mobile-chrome-visibility";
import { cn } from "@/lib/utils";
import type { AdminNavItem } from "@/lib/admin-nav-items";

const primaryHrefs = ["/admin", "/admin/students", "/admin/users", "/admin/issues"];

export function AdminCompactNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();
  const visible = useMobileChromeVisibility();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const primary = primaryHrefs.flatMap(href => items.filter(item => item.href === href));
  const more = items.filter(item => !primaryHrefs.includes(item.href));
  const active = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
  const moreActive = more.some(item => active(item.href));

  useEffect(() => { dialog.current?.close(); }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return <>
    <nav className={cn(
      "fixed inset-x-0 bottom-4 z-40 mx-auto flex w-[calc(100%-1rem)] items-center rounded-[1.9rem] border border-black/5 bg-[rgba(255,250,243,0.96)] shadow-[0_16px_34px_-24px_rgba(16,32,49,0.26)] transition-transform duration-300 ease-out lg:hidden",
      "max-w-[28rem] justify-between px-2 py-2",
      visible ? "translate-y-0" : "pointer-events-none translate-y-[calc(100%+1.5rem)]"
    )} aria-label="Admin navigation">
      {primary.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
        aria-current={active(href) ? "page" : undefined}
        className={cn("flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[1.2rem] border px-1.5 py-2 text-[10px] font-medium transition-all duration-200 ease-out",
          active(href) ? "-translate-y-0.5 border-accent/15 bg-accent-soft text-accent-strong shadow-[0_10px_25px_-18px_rgba(14,128,123,0.7)]" : "border-transparent text-mist hover:bg-white/30")}>
        <Icon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" /><span className="max-w-full truncate">{label}</span>
      </Link>)}
      <button ref={trigger} type="button" aria-label="More admin pages" aria-haspopup="dialog"
        className={cn("flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[1.2rem] border px-1.5 py-2 text-[10px] font-medium transition-all duration-200 ease-out",
          moreActive ? "-translate-y-0.5 border-accent/15 bg-accent-soft text-accent-strong shadow-[0_10px_25px_-18px_rgba(14,128,123,0.7)]" : "border-transparent text-mist hover:bg-white/30")} onClick={() => dialog.current?.showModal()}>
        <Ellipsis className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" /><span className="max-w-full truncate">More</span>
      </button>
    </nav>
    <dialog ref={dialog} className="admin-more-dialog" aria-label="More admin pages" onClose={() => trigger.current?.focus()}>
      <header><h2>More pages</h2><button type="button" aria-label="Close menu" onClick={() => dialog.current?.close()}><X size={19} /></button></header>
      <div className="admin-more-links">
        {more.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
          onClick={() => dialog.current?.close()}><Icon size={19} aria-hidden="true" />{label}</Link>)}
      </div>
    </dialog>
  </>;
}
