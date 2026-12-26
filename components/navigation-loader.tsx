"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationLoader() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const active = useRef(false);
  const interval = useRef<number | null>(null);
  const timeout = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    function clearTimers() {
      if (interval.current !== null) window.clearInterval(interval.current);
      if (timeout.current !== null) window.clearTimeout(timeout.current);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      interval.current = timeout.current = hideTimer.current = null;
    }

    function start() {
      clearTimers();
      if (!active.current) {
        active.current = true;
        setProgress(8);
        setVisible(true);
      }
      interval.current = window.setInterval(() => {
        setProgress((value) => Math.min(88, value + Math.max(1, (90 - value) * 0.12)));
      }, 250);
      timeout.current = window.setTimeout(finish, 15000);
    }

    function finish() {
      clearTimers();
      if (!active.current) return;
      active.current = false;
      setProgress(100);
      hideTimer.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    }

    function handleClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.target && anchor.target !== "_self" || anchor.hasAttribute("download")) return;
      const next = new URL(anchor.href, window.location.href);
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      start();
    }

    function handleLoading(event: Event) {
      const loading = (event as CustomEvent<boolean>).detail;
      if (loading) start();
      else finish();
    }

    document.addEventListener("click", handleClick);
    window.addEventListener("scorlo:loading", handleLoading);
    window.addEventListener("pageshow", finish);
    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("scorlo:loading", handleLoading);
      window.removeEventListener("pageshow", finish);
      clearTimers();
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (active.current) {
      window.dispatchEvent(new CustomEvent("scorlo:loading", { detail: false }));
    }
  }, [pathname, search]);

  return (
    <div className={`navigation-progress ${visible ? "is-visible" : ""}`} aria-hidden="true">
      <div style={{ width: `${progress}%` }} />
    </div>
  );
}
