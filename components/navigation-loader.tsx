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
  const restoreTab = useRef<(() => void) | null>(null);

  useEffect(() => {
    function clearTimers() {
      if (interval.current !== null) window.clearInterval(interval.current);
      if (timeout.current !== null) window.clearTimeout(timeout.current);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      interval.current = timeout.current = hideTimer.current = null;
    }

    function startTabLoader() {
      if (restoreTab.current) return;
      const icons = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
      const saved = icons.map((link) => ({
        link, href: link.getAttribute("href"), type: link.getAttribute("type"), sizes: link.getAttribute("sizes")
      }));
      const title = document.title;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext("2d");
      let frame = 0;
      let lastTitle = title;
      const frames = ["◐", "◓", "◑", "◒"];
      const draw = () => {
        frame = (frame + 1) % frames.length;
        if (document.title === lastTitle) {
          lastTitle = `${frames[frame]} ${title}`;
          document.title = lastTitle;
        }
        if (!ctx) return;
        ctx.clearRect(0, 0, 32, 32);
        ctx.fillStyle = "#17283a";
        ctx.beginPath();
        ctx.arc(16, 16, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#e9b95c";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        const angle = frame * Math.PI / 2;
        ctx.arc(16, 16, 9, angle, angle + Math.PI * 1.4);
        ctx.stroke();
        const url = canvas.toDataURL("image/png");
        for (const icon of icons) {
          icon.type = "image/png";
          icon.setAttribute("sizes", "32x32");
          icon.href = url;
        }
      };
      draw();
      const tabTimer = window.setInterval(draw, 250);
      restoreTab.current = () => {
        window.clearInterval(tabTimer);
        if (document.title === lastTitle) document.title = title;
        for (const item of saved) {
          for (const [key, value] of [["href", item.href], ["type", item.type], ["sizes", item.sizes]] as const) {
            if (value === null) item.link.removeAttribute(key);
            else item.link.setAttribute(key, value);
          }
        }
        restoreTab.current = null;
      };
    }

    function start() {
      clearTimers();
      if (!active.current) {
        active.current = true;
        setProgress(8);
        setVisible(true);
        startTabLoader();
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
      restoreTab.current?.();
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
      restoreTab.current?.();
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
