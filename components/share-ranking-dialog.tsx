"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Link2Off,
  LoaderCircle,
  Lock,
  QrCode,
  Share2,
  X
} from "lucide-react";
import {
  buildRankingCardFilename,
  canvasToBlob,
  renderRankingCardCanvas,
  SHARE_CARD_DIMENSIONS,
  type ShareCardOptions,
  type ShareCardStudentInfo,
  type ShareCardTheme
} from "@/lib/ranking-card-canvas";
import type { RankingMetricKey, RankingScopeKey, RankingsPayload } from "@/lib/queries/rankings";
import { useToast } from "@/components/toast-provider";

const THEMES: Array<{ key: ShareCardTheme; label: string; swatch: string }> = [
  { key: "midnight", label: "Midnight", swatch: "linear-gradient(135deg, #0b1623, #1e425e)" },
  { key: "teal", label: "Teal", swatch: "linear-gradient(135deg, #073b3e, #0e807b)" },
  { key: "cream", label: "Cream", swatch: "linear-gradient(135deg, #fffaf3, #e3d8c7)" },
  { key: "obsidian", label: "Obsidian", swatch: "linear-gradient(135deg, #0c0d10, #3a3220)" },
  { key: "indigo", label: "Indigo", swatch: "linear-gradient(135deg, #121036, #4338ca)" }
];

const METRICS: Array<{ key: RankingMetricKey; label: string; flag: "showCgpa" | "showPercentage" | "showLatest" }> = [
  { key: "cgpa", label: "CGPA", flag: "showCgpa" },
  { key: "percentage", label: "Percentage", flag: "showPercentage" },
  { key: "latest", label: "Latest SGPA", flag: "showLatest" }
];

type ShareLinkState = {
  isActive: boolean;
  url: string | null;
  token: string | null;
};

type ApiSharePayload = {
  share: {
    token: string;
    show_branch: boolean;
    show_batch: boolean;
    focus_metric: RankingMetricKey;
    show_cgpa: boolean;
    show_percentage: boolean;
    show_latest: boolean;
    show_semesters: boolean;
    hidden_semesters: number[];
    theme: ShareCardTheme;
    show_name: boolean;
    show_roll_no: boolean;
    show_institute: boolean;
    show_branch_label: boolean;
    show_batch_label: boolean;
    is_active: boolean;
  } | null;
  url: string | null;
};

function isSafeShareUrl(url: string | null): url is string {
  if (!url) return false;
  if (url.startsWith("/r/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function ShareRankingDialog({
  open,
  onClose,
  rankings,
  student,
  initialScope = "branch"
}: {
  open: boolean;
  onClose: () => void;
  rankings: RankingsPayload;
  student: ShareCardStudentInfo | null;
  initialScope?: RankingScopeKey;
}) {
  const { pushToast } = useToast();
  const [options, setOptions] = useState<Omit<ShareCardOptions, "qrUrl">>({
    showBranch: initialScope === "branch",
    showBatch: initialScope === "batch",
    focusMetric: "cgpa",
    showCgpa: true,
    showPercentage: true,
    showLatest: true,
    showSemesters: false,
    hiddenSemesters: [],
    theme: "cream",
    format: "story",
    showName: true,
    showRollNo: false,
    showInstitute: true,
    showBranchLabel: true,
    showBatchLabel: true
  });

  const [shareLink, setShareLink] = useState<ShareLinkState>({
    isActive: false,
    url: null,
    token: null
  });
  const [loadingShare, setLoadingShare] = useState(false);
  const [togglingShare, setTogglingShare] = useState(false);
  const [includeQr, setIncludeQr] = useState(true);
  const [linkCopied, setLinkCopied] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [busyAction, setBusyAction] = useState<"share" | "download-png" | "download-pdf" | null>(null);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const skipNextSyncRef = useRef(true);

  const availableSemesters = useMemo(() => {
    const primaryKey: RankingScopeKey = options.showBranch ? "branch" : "batch";
    return rankings.scopes[primaryKey].semester_metrics;
  }, [rankings, options.showBranch]);

  const effectiveOptions: ShareCardOptions = useMemo(
    () => ({
      ...options,
      qrUrl: shareLink.isActive && includeQr ? shareLink.url : null
    }),
    [options, shareLink.isActive, shareLink.url, includeQr]
  );

  // Build request payload for share API
  function buildSharePayload(opts: Omit<ShareCardOptions, "qrUrl">) {
    return {
      showBranch: opts.showBranch,
      showBatch: opts.showBatch,
      focusMetric: opts.focusMetric,
      showCgpa: opts.showCgpa,
      showPercentage: opts.showPercentage,
      showLatest: opts.showLatest,
      showSemesters: opts.showSemesters,
      hiddenSemesters: opts.hiddenSemesters,
      theme: opts.theme,
      showName: opts.showName,
      showRollNo: opts.showRollNo,
      showInstitute: opts.showInstitute,
      showBranchLabel: opts.showBranchLabel,
      showBatchLabel: opts.showBatchLabel
    };
  }

  // Load current share status (private by default)
  useEffect(() => {
    if (!open) return;
    setLinkCopied(false);
    skipNextSyncRef.current = true;

    let cancelled = false;
    setLoadingShare(true);
    fetch("/api/rankings/share", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as ApiSharePayload;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.share?.is_active && data.url) {
          const s = data.share;
          setShareLink({ isActive: true, url: data.url, token: s.token });
          setOptions((prev) => ({
            ...prev,
            showBranch: s.show_branch,
            showBatch: s.show_batch,
            focusMetric: s.focus_metric,
            showCgpa: s.show_cgpa,
            showPercentage: s.show_percentage,
            showLatest: s.show_latest,
            showSemesters: s.show_semesters,
            hiddenSemesters: s.hidden_semesters,
            theme: s.theme,
            showName: s.show_name,
            showRollNo: s.show_roll_no,
            showInstitute: s.show_institute,
            showBranchLabel: s.show_branch_label,
            showBatchLabel: s.show_batch_label
          }));
        } else {
          setShareLink({ isActive: false, url: null, token: null });
          setOptions((prev) => ({
            ...prev,
            showBranch: initialScope === "branch",
            showBatch: initialScope === "batch",
            showSemesters: false,
            hiddenSemesters: []
          }));
        }
      })
      .catch((error) => {
        console.error("Failed to fetch ranking share status:", error);
      })
      .finally(() => {
        if (!cancelled) setLoadingShare(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialScope]);

  // Auto-sync live link settings when active
  useEffect(() => {
    if (!open || !shareLink.isActive) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      fetch("/api/rankings/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSharePayload(options))
      })
        .then(async (res) => {
          if (!res.ok) {
            const data = (await res.json().catch(() => null)) as { message?: string } | null;
            throw new Error(data?.message || "Could not update live link settings.");
          }
        })
        .catch((error) => {
          console.error("Failed to sync public ranking settings:", error);
          pushToast({
            tone: "error",
            title: "Live link out of sync",
            description: error instanceof Error ? error.message : "Could not save changes to your public link."
          });
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [open, shareLink.isActive, options, pushToast]);

  // Detect browser capabilities
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const testFile = new File([""], "card.png", { type: "image/png" });
      setCanShareFiles(
        typeof navigator.share === "function" &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [testFile] })
      );
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  // Scroll lock + Escape + close download menu on outside click
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (downloadMenuOpen) setDownloadMenuOpen(false);
        else onClose();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open, onClose, downloadMenuOpen]);

  // Render preview
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setRendering(true);
    renderRankingCardCanvas(rankings, student, effectiveOptions)
      .then((canvas) => {
        if (cancelled) return;
        canvasRef.current = canvas;
        setPreviewUrl(canvas.toDataURL("image/png"));
      })
      .catch((error) => {
        console.error("Ranking card render failed:", error);
        if (!cancelled) {
          pushToast({
            tone: "error",
            title: "Could not generate card preview"
          });
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, rankings, student, effectiveOptions, pushToast]);

  if (!open) return null;

  function toggleScope(scope: RankingScopeKey) {
    setOptions((prev) => {
      const nextBranch = scope === "branch" ? !prev.showBranch : prev.showBranch;
      const nextBatch = scope === "batch" ? !prev.showBatch : prev.showBatch;
      if (!nextBranch && !nextBatch) return prev; // keep at least one scope enabled
      return { ...prev, showBranch: nextBranch, showBatch: nextBatch };
    });
  }

  function toggleMetric(flag: "showCgpa" | "showPercentage" | "showLatest") {
    setOptions((prev) => {
      const next = { ...prev, [flag]: !prev[flag] };
      if (!next.showCgpa && !next.showPercentage && !next.showLatest) return prev;

      const enabled: RankingMetricKey[] = [];
      if (next.showCgpa) enabled.push("cgpa");
      if (next.showPercentage) enabled.push("percentage");
      if (next.showLatest) enabled.push("latest");

      return {
        ...next,
        focusMetric: enabled.includes(next.focusMetric) ? next.focusMetric : enabled[0]
      };
    });
  }

  function toggleSemesterVisibility(semesterNo: number) {
    setOptions((prev) => {
      const isHidden = prev.hiddenSemesters.includes(semesterNo);
      const nextHidden = isHidden
        ? prev.hiddenSemesters.filter((n) => n !== semesterNo)
        : [...prev.hiddenSemesters, semesterNo].sort((a, b) => a - b);
      return { ...prev, hiddenSemesters: nextHidden };
    });
  }

  async function handleEnablePublicLink() {
    setTogglingShare(true);
    try {
      const res = await fetch("/api/rankings/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSharePayload(options))
      });
      const data = (await res.json().catch(() => null)) as {
        share?: { token: string };
        url?: string;
        message?: string;
      } | null;

      if (!res.ok || !data?.share?.token || !data.url) {
        throw new Error(data?.message || "Could not create public link.");
      }

      skipNextSyncRef.current = true;
      setShareLink({ isActive: true, url: data.url, token: data.share.token });
      setIncludeQr(true);
      pushToast({
        tone: "success",
        title: "Public live link enabled",
        description: "QR code added to your card. You can revoke it anytime."
      });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Could not enable link",
        description: error instanceof Error ? error.message : "Please try again."
      });
    } finally {
      setTogglingShare(false);
    }
  }

  async function handleRevokePublicLink() {
    setTogglingShare(true);
    try {
      const res = await fetch("/api/rankings/share", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not revoke link.");
      setShareLink({ isActive: false, url: null, token: null });
      pushToast({
        tone: "success",
        title: "Public link revoked",
        description: "Your ranking is private again and the old QR code will no longer work."
      });
    } catch {
      pushToast({
        tone: "error",
        title: "Could not revoke link",
        description: "Please try again."
      });
    } finally {
      setTogglingShare(false);
    }
  }

  async function handleCopyLink() {
    if (!shareLink.url) return;
    try {
      await navigator.clipboard.writeText(shareLink.url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
      pushToast({
        tone: "success",
        title: "Link copied",
        description: "Anyone with this link can view your live ranking until you revoke it."
      });
    } catch {
      pushToast({ tone: "error", title: "Could not copy link" });
    }
  }

  async function getBlob() {
    const canvas =
      canvasRef.current ?? (await renderRankingCardCanvas(rankings, student, effectiveOptions));
    canvasRef.current = canvas;
    return canvasToBlob(canvas);
  }

  async function downloadPngFile() {
    const blob = await getBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = buildRankingCardFilename(effectiveOptions);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast({
      tone: "success",
      title: "PNG downloaded",
      description: "Ready to post on Instagram, WhatsApp, or LinkedIn."
    });
  }

  async function handleDownloadPng() {
    setBusyAction("download-png");
    try {
      await downloadPngFile();
    } catch (error) {
      console.error("Download ranking card PNG error:", error);
      pushToast({ tone: "error", title: "Download failed", description: "Please try again." });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownloadPdf() {
    setBusyAction("download-pdf");
    try {
      const canvas =
        canvasRef.current ?? (await renderRankingCardCanvas(rankings, student, effectiveOptions));
      canvasRef.current = canvas;
      const imgData = canvas.toDataURL("image/png");
      const { jsPDF } = await import("jspdf");
      const pdfW = 540;
      const pdfH = Math.round((canvas.height / canvas.width) * pdfW);
      const doc = new jsPDF({
        orientation: pdfH >= pdfW ? "portrait" : "landscape",
        unit: "pt",
        format: [pdfW, pdfH]
      });
      doc.addImage(imgData, "PNG", 0, 0, pdfW, pdfH);
      doc.save(buildRankingCardFilename(effectiveOptions).replace(/\.png$/i, ".pdf"));
      pushToast({
        tone: "success",
        title: "PDF downloaded",
        description: "Saved in full Story card quality."
      });
    } catch (error) {
      console.error("Download ranking card PDF error:", error);
      pushToast({ tone: "error", title: "PDF export failed", description: "Please try again." });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleShare() {
    setBusyAction("share");
    try {
      const blob = await getBlob();
      const filename = buildRankingCardFilename(effectiveOptions);
      const file = new File([blob], filename, { type: "image/png" });
      const primaryKey: RankingScopeKey = options.showBranch ? "branch" : "batch";
      const focus = rankings.scopes[primaryKey].metrics[options.focusMetric];
      const scopeLabel =
        options.showBranch && options.showBatch
          ? "Branch & Batch"
          : options.showBatch
          ? "Batch"
          : "Branch";
      const rankPart = focus.self_rank !== null ? `Rank ${focus.self_rank}` : "My standings";
      const shareText =
        shareLink.isActive && shareLink.url
          ? `${rankPart} in ${focus.label} (${scopeLabel}) on Scorlo! ${shareLink.url}`
          : `${rankPart} in ${focus.label} (${scopeLabel}) on Scorlo!`;

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "My Scorlo Ranking", text: shareText, files: [file] });
      } else {
        await downloadPngFile();
      }
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") {
        console.error("Share ranking card error:", error);
        pushToast({
          tone: "error",
          title: "Share unavailable",
          description: "Try downloading the image instead."
        });
      }
    } finally {
      setBusyAction(null);
    }
  }

  const enabledSpotlightMetrics = METRICS.filter((m) => options[m.flag]);
  const dims = SHARE_CARD_DIMENSIONS.story;
  const aspectClass = "aspect-[9/16] max-h-[60vh] lg:max-h-[70vh]";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#09111b]/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-ranking-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[24px] border border-line bg-surface shadow-2xl sm:rounded-[24px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line/70 px-5 py-3.5 sm:px-6">
          <div>
            <h2 id="share-ranking-title" className="text-lg font-bold tracking-tight text-ink">
              Share ranking card
            </h2>
            <p className="text-xs text-slate">
              Private by default. Choose exactly what to share — scores are never shown.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line/70 bg-elevated text-slate transition hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_348px]">
          {/* Preview stage */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-line/60 bg-surface-muted/55 p-4 sm:p-6">
            <div className={`relative w-auto overflow-hidden rounded-2xl shadow-[0_24px_60px_-20px_rgba(9,17,27,0.45)] ${aspectClass}`}>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Shareable ranking card preview"
                  className={`h-full w-full object-contain transition-opacity duration-150 ${
                    rendering ? "opacity-65" : "opacity-100"
                  }`}
                />
              ) : (
                <div className="flex h-64 w-52 items-center justify-center bg-[#0b1623] text-white/70">
                  <LoaderCircle className="h-6 w-6 animate-spin" />
                </div>
              )}
              {rendering && previewUrl ? (
                <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#09111b]/70 p-1.5 text-white">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                </div>
              ) : null}
            </div>
            <p className="mt-3 text-[11px] font-medium text-mist">
              {dims.width} × {dims.height} PNG ({dims.ratio})
            </p>
          </div>

          {/* Controls sidebar */}
          <div className="flex flex-col justify-center gap-3.5">
            {/* Public live link & QR control */}
            <div className="rounded-xl border border-line/80 bg-elevated p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  {shareLink.isActive ? (
                    <Globe className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-mist" />
                  )}
                  <span>Public live link</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    shareLink.isActive
                      ? "bg-success-soft text-success"
                      : "bg-surface-muted text-slate"
                  }`}
                >
                  {loadingShare ? "Checking" : shareLink.isActive ? "Active" : "Private"}
                </span>
              </div>

              {shareLink.isActive && shareLink.url ? (
                <div className="mt-2.5 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 rounded-lg border border-line/70 bg-surface px-2.5 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate">
                      {shareLink.url}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="rounded-md p-1 text-ink transition hover:bg-surface-muted"
                      aria-label="Copy public link"
                      title="Copy link"
                    >
                      {linkCopied ? (
                        <Check className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {isSafeShareUrl(shareLink.url) ? (
                      <a
                        href={shareLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md p-1 text-ink transition hover:bg-surface-muted"
                        aria-label="Open public ranking page"
                        title="Open page"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={includeQr}
                        onChange={(event) => setIncludeQr(event.target.checked)}
                        className="h-3.5 w-3.5 rounded border-line-strong accent-accent"
                      />
                      <QrCode className="h-3.5 w-3.5 text-accent" />
                      <span>QR on card</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleRevokePublicLink}
                      disabled={togglingShare}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-danger transition hover:bg-danger-soft disabled:opacity-60"
                    >
                      {togglingShare ? (
                        <LoaderCircle className="h-3 w-3 animate-spin" />
                      ) : (
                        <Link2Off className="h-3 w-3" />
                      )}
                      Revoke
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] leading-4 text-slate">
                    Off by default. Enable to add a QR code.
                  </p>
                  <button
                    type="button"
                    onClick={handleEnablePublicLink}
                    disabled={togglingShare || loadingShare}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-accent-strong disabled:opacity-60"
                  >
                    {togglingShare ? (
                      <LoaderCircle className="h-3 w-3 animate-spin" />
                    ) : (
                      <QrCode className="h-3 w-3" />
                    )}
                    Enable link
                  </button>
                </div>
              )}
            </div>

            {/* Scopes (multi-select: Branch, Batch, or both) */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate">
                Scopes <span className="font-normal text-mist">(select one or both)</span>
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { key: "branch" as const, label: "Branch", active: options.showBranch },
                  { key: "batch" as const, label: "Batch", active: options.showBatch }
                ]).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={item.active}
                    onClick={() => toggleScope(item.key)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      item.active
                        ? "border-ink bg-ink text-white shadow-sm"
                        : "border-line/80 bg-elevated text-slate hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Metrics to include */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate">Rankings shown</span>
              <div className="grid grid-cols-3 gap-1.5">
                {METRICS.map((metric) => {
                  const active = options[metric.flag];
                  return (
                    <button
                      key={metric.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleMetric(metric.flag)}
                      className={`rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-accent bg-accent-soft text-accent-strong"
                          : "border-line/80 bg-elevated text-slate hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {metric.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spotlight rank (only shown if > 1 metric enabled) */}
            {enabledSpotlightMetrics.length > 1 ? (
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate">Spotlight rank</span>
                <div
                  className={`grid gap-1.5 ${
                    enabledSpotlightMetrics.length === 2 ? "grid-cols-2" : "grid-cols-3"
                  }`}
                >
                  {enabledSpotlightMetrics.map((metric) => (
                    <button
                      key={metric.key}
                      type="button"
                      aria-pressed={options.focusMetric === metric.key}
                      onClick={() => setOptions((prev) => ({ ...prev, focusMetric: metric.key }))}
                      className={`rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${
                        options.focusMetric === metric.key
                          ? "border-accent bg-accent-soft text-accent-strong"
                          : "border-line/80 bg-elevated text-slate hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {metric.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Semester ranks toggle + per-semester picker (OFF by default) */}
            {availableSemesters.length > 0 ? (
              <div className="rounded-xl border border-line/70 bg-elevated p-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-ink">
                  <span>Show semester ranks</span>
                  <input
                    type="checkbox"
                    checked={options.showSemesters}
                    onChange={(event) =>
                      setOptions((prev) => ({ ...prev, showSemesters: event.target.checked }))
                    }
                    className="h-4 w-4 rounded border-line-strong accent-accent"
                  />
                </label>

                {options.showSemesters ? (
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line/60 pt-2">
                    {availableSemesters.map((sem) => {
                      const shown = !options.hiddenSemesters.includes(sem.semester_no);
                      return (
                        <button
                          key={sem.semester_no}
                          type="button"
                          aria-pressed={shown}
                          onClick={() => toggleSemesterVisibility(sem.semester_no)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            shown
                              ? "border-accent bg-accent-soft text-accent-strong"
                              : "border-line/80 bg-surface text-mist line-through hover:text-ink"
                          }`}
                        >
                          {sem.label.replace(/^Semester\s+/i, "Sem ")}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Theme */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate">Theme</span>
              <div className="flex flex-wrap gap-1.5">
                {THEMES.map((theme) => (
                  <button
                    key={theme.key}
                    type="button"
                    aria-pressed={options.theme === theme.key}
                    onClick={() => setOptions((prev) => ({ ...prev, theme: theme.key }))}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                      options.theme === theme.key
                        ? "border-accent bg-accent-soft text-accent-strong"
                        : "border-line/80 bg-elevated text-slate hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ background: theme.swatch }}
                      aria-hidden="true"
                    />
                    <span>{theme.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Identity toggles */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate">Details shown</span>
              <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl border border-line/70 bg-elevated px-3 py-2.5">
                {[
                  { key: "showName" as const, label: "Name" },
                  { key: "showBranchLabel" as const, label: "Branch" },
                  { key: "showBatchLabel" as const, label: "Batch yr." },
                  { key: "showInstitute" as const, label: "Institute" },
                  { key: "showRollNo" as const, label: "Roll no." }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink"
                  >
                    <input
                      type="checkbox"
                      checked={options[item.key]}
                      onChange={(event) =>
                        setOptions((prev) => ({ ...prev, [item.key]: event.target.checked }))
                      }
                      className="h-3.5 w-3.5 rounded border-line-strong accent-accent"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className={`grid gap-2 pt-2 ${canShareFiles ? "grid-cols-2" : "grid-cols-1"}`}>
              {canShareFiles ? (
                <button
                  type="button"
                  onClick={handleShare}
                  disabled={busyAction !== null || rendering}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-strong disabled:opacity-60"
                >
                  {busyAction === "share" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Share2 className="h-4 w-4" />
                  )}
                  Share card
                </button>
              ) : null}

              <div ref={downloadMenuRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={downloadMenuOpen}
                  onClick={() => setDownloadMenuOpen((prev) => !prev)}
                  disabled={busyAction !== null || rendering}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                    canShareFiles
                      ? "border border-line-strong bg-elevated text-ink hover:bg-surface-muted"
                      : "bg-ink text-white hover:opacity-95"
                  }`}
                >
                  {busyAction === "download-png" || busyAction === "download-pdf" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download
                </button>

                {downloadMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Choose download format"
                    className="absolute bottom-full left-0 right-0 z-20 mb-2 overflow-hidden rounded-xl border border-line-strong bg-elevated p-1 shadow-[0_16px_36px_-12px_rgba(9,17,27,0.3)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDownloadMenuOpen(false);
                        void handleDownloadPng();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-ink transition hover:bg-surface-muted"
                    >
                      <span>PNG image</span>
                      <span className="text-[10px] font-medium text-mist">1080×1920</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDownloadMenuOpen(false);
                        void handleDownloadPdf();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-ink transition hover:bg-surface-muted"
                    >
                      <span>PDF document</span>
                      <span className="text-[10px] font-medium text-mist">9:16</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
