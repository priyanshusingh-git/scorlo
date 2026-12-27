import QRCode from "qrcode";
import type { RankingMetricKey, RankingScopeKey, RankingsPayload } from "@/lib/queries/rankings";

export type ShareCardTheme = "midnight" | "teal" | "cream" | "obsidian" | "indigo";
export type ShareCardFormat = "story";

export type ShareCardStudentInfo = {
  name: string | null;
  roll_no: string;
  branch_name: string | null;
  course_name: string | null;
  institute_name: string | null;
};

export type ShareCardOptions = {
  showBranch: boolean;
  showBatch: boolean;
  focusMetric: RankingMetricKey;
  showCgpa: boolean;
  showPercentage: boolean;
  showLatest: boolean;
  showSemesters: boolean;
  hiddenSemesters: number[];
  theme: ShareCardTheme;
  format: ShareCardFormat;
  showName: boolean;
  showRollNo: boolean;
  showInstitute: boolean;
  showBranchLabel: boolean;
  showBatchLabel: boolean;
  qrUrl?: string | null;
};

export const SHARE_CARD_DIMENSIONS: Record<ShareCardFormat, { width: number; height: number; label: string; ratio: string }> = {
  story: { width: 1080, height: 1920, label: "Story", ratio: "9:16" }
};

type ThemePalette = {
  bgStart: string;
  bgEnd: string;
  glowA: string;
  glowB: string;
  ring: string;
  cardBg: string;
  cardBorder: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  badgeBg: string;
  badgeText: string;
  ink: string;
  muted: string;
  accent: string;
  gold: string;
  divider: string;
  logoPlateBg: string;
  gridLine: string;
};

const THEME_PALETTES: Record<ShareCardTheme, ThemePalette> = {
  midnight: {
    bgStart: "#0b1623",
    bgEnd: "#162d42",
    glowA: "rgba(14, 128, 123, 0.42)",
    glowB: "rgba(209, 154, 44, 0.24)",
    ring: "rgba(233, 203, 87, 0.12)",
    cardBg: "rgba(255, 250, 243, 0.06)",
    cardBorder: "rgba(255, 250, 243, 0.14)",
    pillBg: "rgba(14, 128, 123, 0.24)",
    pillBorder: "rgba(94, 212, 203, 0.35)",
    pillText: "#9beee7",
    badgeBg: "rgba(233, 203, 87, 0.18)",
    badgeText: "#f6d87b",
    ink: "#fffaf3",
    muted: "rgba(220, 231, 239, 0.76)",
    accent: "#4fd1c5",
    gold: "#f0c85a",
    divider: "rgba(255, 250, 243, 0.14)",
    logoPlateBg: "#fffaf3",
    gridLine: "rgba(255, 250, 243, 0.035)"
  },
  teal: {
    bgStart: "#073b3e",
    bgEnd: "#0d6e6a",
    glowA: "rgba(233, 203, 87, 0.24)",
    glowB: "rgba(9, 25, 40, 0.38)",
    ring: "rgba(255, 250, 243, 0.11)",
    cardBg: "rgba(255, 250, 243, 0.09)",
    cardBorder: "rgba(255, 250, 243, 0.2)",
    pillBg: "rgba(255, 250, 243, 0.16)",
    pillBorder: "rgba(255, 250, 243, 0.3)",
    pillText: "#fffaf3",
    badgeBg: "rgba(246, 216, 123, 0.2)",
    badgeText: "#fae194",
    ink: "#fffaf3",
    muted: "rgba(229, 246, 243, 0.8)",
    accent: "#b5f4ed",
    gold: "#f7d56e",
    divider: "rgba(255, 250, 243, 0.18)",
    logoPlateBg: "#fffaf3",
    gridLine: "rgba(255, 250, 243, 0.04)"
  },
  cream: {
    bgStart: "#fffaf3",
    bgEnd: "#eae2d5",
    glowA: "rgba(14, 128, 123, 0.15)",
    glowB: "rgba(209, 154, 44, 0.18)",
    ring: "rgba(14, 128, 123, 0.11)",
    cardBg: "rgba(255, 253, 250, 0.82)",
    cardBorder: "rgba(16, 32, 49, 0.12)",
    pillBg: "#d2eeea",
    pillBorder: "rgba(14, 128, 123, 0.26)",
    pillText: "#095c60",
    badgeBg: "#f9ebd1",
    badgeText: "#875614",
    ink: "#102031",
    muted: "#536273",
    accent: "#0e807b",
    gold: "#b57529",
    divider: "rgba(16, 32, 49, 0.12)",
    logoPlateBg: "#ffffff",
    gridLine: "rgba(16, 32, 49, 0.035)"
  },
  obsidian: {
    bgStart: "#0c0d10",
    bgEnd: "#1b1d24",
    glowA: "rgba(218, 178, 86, 0.28)",
    glowB: "rgba(120, 125, 145, 0.18)",
    ring: "rgba(218, 178, 86, 0.13)",
    cardBg: "rgba(255, 255, 255, 0.045)",
    cardBorder: "rgba(232, 200, 118, 0.18)",
    pillBg: "rgba(218, 178, 86, 0.16)",
    pillBorder: "rgba(232, 200, 118, 0.36)",
    pillText: "#f6df98",
    badgeBg: "rgba(255, 255, 255, 0.1)",
    badgeText: "#e6c36a",
    ink: "#faf8f5",
    muted: "rgba(212, 214, 224, 0.72)",
    accent: "#e6c36a",
    gold: "#e6c36a",
    divider: "rgba(255, 255, 255, 0.12)",
    logoPlateBg: "#faf8f5",
    gridLine: "rgba(255, 255, 255, 0.028)"
  },
  indigo: {
    bgStart: "#121036",
    bgEnd: "#241e63",
    glowA: "rgba(124, 92, 255, 0.42)",
    glowB: "rgba(56, 189, 248, 0.22)",
    ring: "rgba(196, 181, 253, 0.14)",
    cardBg: "rgba(255, 255, 255, 0.065)",
    cardBorder: "rgba(196, 181, 253, 0.2)",
    pillBg: "rgba(139, 92, 246, 0.26)",
    pillBorder: "rgba(196, 181, 253, 0.4)",
    pillText: "#e2d8ff",
    badgeBg: "rgba(56, 189, 248, 0.2)",
    badgeText: "#bae6fd",
    ink: "#f8f7ff",
    muted: "rgba(221, 214, 254, 0.76)",
    accent: "#a5b4fc",
    gold: "#f5d073",
    divider: "rgba(221, 214, 254, 0.16)",
    logoPlateBg: "#f8f7ff",
    gridLine: "rgba(221, 214, 254, 0.038)"
  }
};

const METRIC_LABELS: Record<RankingMetricKey, { title: string }> = {
  cgpa: { title: "CGPA RANK" },
  percentage: { title: "PERCENTAGE RANK" },
  latest: { title: "LATEST SGPA RANK" }
};

const UI_FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function loadLogoImage(): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      cachedLogoPromise = null;
      resolve(null);
    };
    img.src = "/brand/scorlo-logo.svg";
  });

  return cachedLogoPromise;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = "…";
  let result = text;
  while (result.length > 0 && ctx.measureText(result + ellipsis).width > maxWidth) {
    result = result.slice(0, -1).trimEnd();
  }
  return result ? result + ellipsis : text;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }

  const consumedWords = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(consumedWords).join(" ");
  if (remaining) {
    lines.push(truncateText(ctx, remaining, maxWidth));
  }

  return lines.slice(0, maxLines);
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, tracking: number) {
  if (!tracking || text.length <= 1) return ctx.measureText(text).width;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += tracking;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number
) {
  if (!tracking || text.length <= 1) {
    ctx.fillText(text, x, y);
    return;
  }
  const align = ctx.textAlign;
  const totalWidth = measureTrackedText(ctx, text, tracking);
  let cursor = x;
  if (align === "center") cursor = x - totalWidth / 2;
  else if (align === "right" || align === "end") cursor = x - totalWidth;

  ctx.save();
  ctx.textAlign = "left";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  options: {
    bg: string;
    border: string;
    color: string;
    fontSize: number;
    paddingX: number;
    height: number;
    letterSpacing?: number;
  }
) {
  ctx.save();
  ctx.font = `700 ${options.fontSize}px ${UI_FONT}`;
  const textWidth = measureTrackedText(ctx, text, options.letterSpacing ?? 0);
  const w = textWidth + options.paddingX * 2;
  const h = options.height;
  const x = centerX - w / 2;
  const y = centerY - h / 2;

  drawRoundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = options.bg;
  ctx.fill();
  ctx.strokeStyle = options.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = options.color;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  drawTrackedText(ctx, text, centerX, centerY + 1, options.letterSpacing ?? 0);
  ctx.restore();
  return w;
}

export function buildRankingCardFilename(options: ShareCardOptions) {
  const scopeSlug =
    options.showBranch && options.showBatch
      ? "branch-batch"
      : options.showBatch
      ? "batch"
      : "branch";
  return `scorlo-rank-${scopeSlug}-${options.focusMetric}-${options.format}.png`;
}

export async function renderRankingCardCanvas(
  rankings: RankingsPayload,
  student: ShareCardStudentInfo | null,
  options: ShareCardOptions
): Promise<HTMLCanvasElement> {
  const { width, height } = SHARE_CARD_DIMENSIONS[options.format];
  const palette = THEME_PALETTES[options.theme];
  const isSquare = false;
  const isStory = true;

  const enabledScopes: RankingScopeKey[] = [];
  if (options.showBranch) enabledScopes.push("branch");
  if (options.showBatch) enabledScopes.push("batch");
  if (enabledScopes.length === 0) enabledScopes.push("branch");

  const enabledMetrics: RankingMetricKey[] = [];
  if (options.showPercentage) enabledMetrics.push("percentage");
  if (options.showCgpa) enabledMetrics.push("cgpa");
  if (options.showLatest) enabledMetrics.push("latest");
  if (enabledMetrics.length === 0) enabledMetrics.push("cgpa");

  const focusKey: RankingMetricKey = enabledMetrics.includes(options.focusMetric)
    ? options.focusMetric
    : enabledMetrics[0];

  const primaryScope = rankings.scopes[enabledScopes[0]];
  const isDualScope = enabledScopes.length === 2;
  const hiddenSet = new Set(options.hiddenSemesters);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize canvas context.");
  }

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Ignore font readiness errors
  }

  const logo = await loadLogoImage();

  // 1. Background gradient
  const bg = ctx.createLinearGradient(0, 0, width * 0.85, height);
  bg.addColorStop(0, palette.bgStart);
  bg.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle grid
  ctx.save();
  ctx.strokeStyle = palette.gridLine;
  ctx.lineWidth = 1.5;
  for (let gx = 64; gx < width; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 64; gy < height; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Ambient glows
  const glow1 = ctx.createRadialGradient(width * 0.88, height * 0.14, 0, width * 0.88, height * 0.14, width * 0.72);
  glow1.addColorStop(0, palette.glowA);
  glow1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.1, height * 0.88, 0, width * 0.1, height * 0.88, width * 0.65);
  glow2.addColorStop(0, palette.glowB);
  glow2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // 4. Concentric rings
  ctx.save();
  ctx.strokeStyle = palette.ring;
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(width * 0.92, height * 0.12, 140 + i * 72, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const padX = 76;
  const topY = isStory ? 116 : isSquare ? 58 : 72;
  const bottomY = isStory ? height - 104 : isSquare ? height - 52 : height - 68;
  const contentW = width - padX * 2;

  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 42);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5. Header
  let y = topY;
  const plateSize = isSquare ? 62 : 70;
  drawRoundedRect(ctx, padX, y, plateSize, plateSize, 18);
  ctx.fillStyle = palette.logoPlateBg;
  ctx.fill();
  if (logo) {
    const pad = 10;
    const aspect = logo.width && logo.height ? logo.width / logo.height : 0.77;
    let drawH = plateSize - pad * 2;
    let drawW = drawH * aspect;
    if (drawW > plateSize - pad * 2) {
      drawW = plateSize - pad * 2;
      drawH = drawW / aspect;
    }
    ctx.drawImage(logo, padX + (plateSize - drawW) / 2, y + (plateSize - drawH) / 2, drawW, drawH);
  } else {
    ctx.fillStyle = "#0e807b";
    ctx.font = `800 32px ${UI_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", padX + plateSize / 2, y + plateSize / 2 + 2);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = palette.ink;
  ctx.font = `800 ${isSquare ? 34 : 38}px ${UI_FONT}`;
  ctx.fillText("Scorlo", padX + plateSize + 20, y + (isSquare ? 6 : 8));
  ctx.fillStyle = palette.muted;
  ctx.font = `600 ${isSquare ? 18 : 20}px ${UI_FONT}`;
  ctx.fillText("Academic Standings", padX + plateSize + 21, y + (isSquare ? 42 : 48));

  const scopeBadgeText = isDualScope
    ? "BRANCH & BATCH"
    : enabledScopes[0] === "branch"
    ? "BRANCH RANKING"
    : "BATCH RANKING";

  ctx.save();
  ctx.font = `700 ${isSquare ? 18 : 20}px ${UI_FONT}`;
  const scopeTW = measureTrackedText(ctx, scopeBadgeText, 2.2);
  const scopeH = isSquare ? 46 : 52;
  const scopeW = scopeTW + 48;
  drawRoundedRect(ctx, width - padX - scopeW, y + (plateSize - scopeH) / 2, scopeW, scopeH, scopeH / 2);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.fillStyle = palette.badgeText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawTrackedText(ctx, scopeBadgeText, width - padX - scopeW / 2, y + plateSize / 2 + 1, 2.2);
  ctx.restore();

  const hasVisibleSemesters =
    options.showSemesters &&
    primaryScope.semester_metrics.some((sem) => !hiddenSet.has(sem.semester_no));

  const heroH = hasVisibleSemesters ? 408 : 540;
  const metricTileGap = hasVisibleSemesters ? 36 : 44;
  const tileH = hasVisibleSemesters
    ? isDualScope ? 236 : 212
    : isDualScope ? 276 : 244;

  if (!hasVisibleSemesters) {
    // Center Hero + Metric tiles cleanly in the open middle band when semesters are off
    const hasQrPre = Boolean(options.qrUrl);
    const qrTotalPre = 148 + 20;
    const footerReservePre = 54;
    const identityReservePre = (hasQrPre ? Math.max(qrTotalPre + 26, 148) : 148) + 28;
    const bandTop = y + plateSize + 40;
    const bandBottom = bottomY - footerReservePre - identityReservePre - 24;
    const blockTotal = heroH + metricTileGap + tileH;
    y = Math.round(bandTop + Math.max(0, (bandBottom - bandTop - blockTotal) / 2));
  } else {
    y += plateSize + 64;
  }

  // 6. Hero spotlight card
  drawRoundedRect(ctx, padX, y, contentW, heroH, 36);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top accent bar
  ctx.save();
  drawRoundedRect(ctx, padX + 48, y, contentW - 96, 5, 3);
  const barGrad = ctx.createLinearGradient(padX, y, padX + contentW, y);
  barGrad.addColorStop(0, "rgba(0,0,0,0)");
  barGrad.addColorStop(0.5, palette.gold);
  barGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.restore();

  const heroCx = width / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = palette.gold;
  ctx.font = `700 ${hasVisibleSemesters ? 22 : 25}px ${UI_FONT}`;
  drawTrackedText(ctx, METRIC_LABELS[focusKey].title, heroCx, y + (hasVisibleSemesters ? 40 : 62), 4);

  if (isDualScope) {
    // Side-by-side Branch & Batch ranks
    const colW = contentW / 2;
    const midX = padX + colW;

    ctx.save();
    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, y + (hasVisibleSemesters ? 98 : 132));
    ctx.lineTo(midX, y + heroH - (hasVisibleSemesters ? 48 : 66));
    ctx.stroke();
    ctx.restore();

    enabledScopes.forEach((scopeKey, idx) => {
      const cx = padX + colW * idx + colW / 2;
      const metric = rankings.scopes[scopeKey].metrics[focusKey];
      let cy = y + (hasVisibleSemesters ? 102 : 138);

      ctx.fillStyle = palette.muted;
      ctx.font = `700 ${hasVisibleSemesters ? 19 : 22}px ${UI_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      drawTrackedText(ctx, scopeKey === "branch" ? "BRANCH" : "BATCH", cx, cy, 3);
      cy += hasVisibleSemesters ? 38 : 48;

      const rankSize = hasVisibleSemesters ? 132 : 172;
      ctx.fillStyle = palette.ink;
      ctx.font = `800 ${rankSize}px ${UI_FONT}`;
      ctx.textBaseline = "alphabetic";
      cy += rankSize * 0.84;
      ctx.fillText(metric.self_rank !== null ? String(metric.self_rank) : "—", cx, cy);

      cy += hasVisibleSemesters ? 42 : 58;
      drawPill(ctx, metric.percentile_label || "Ranked", cx, cy + 22, {
        bg: palette.pillBg,
        border: palette.pillBorder,
        color: palette.pillText,
        fontSize: hasVisibleSemesters ? 21 : 23,
        paddingX: 26,
        height: hasVisibleSemesters ? 46 : 52,
        letterSpacing: 0.4
      });
    });
  } else {
    const focus = primaryScope.metrics[focusKey];
    let hy = y + (hasVisibleSemesters ? 92 : 128);

    const rankFontSize = hasVisibleSemesters ? 172 : 228;
    ctx.fillStyle = palette.ink;
    ctx.font = `800 ${rankFontSize}px ${UI_FONT}`;
    ctx.textBaseline = "alphabetic";
    hy += rankFontSize * 0.84;
    ctx.fillText(focus.self_rank !== null ? String(focus.self_rank) : "—", heroCx, hy);

    hy += hasVisibleSemesters ? 56 : 74;
    drawPill(ctx, focus.percentile_label || "Ranked", heroCx, hy + 24, {
      bg: palette.pillBg,
      border: palette.pillBorder,
      color: palette.pillText,
      fontSize: hasVisibleSemesters ? 23 : 25,
      paddingX: 30,
      height: hasVisibleSemesters ? 50 : 56,
      letterSpacing: 0.5
    });
  }

  y += heroH + metricTileGap;

  // 7. Metric tiles
  const gap = 22;
  const tileW = (contentW - gap * (enabledMetrics.length - 1)) / enabledMetrics.length;

  enabledMetrics.forEach((key, idx) => {
    const tx = padX + idx * (tileW + gap);
    const isFocused = key === focusKey;

    drawRoundedRect(ctx, tx, y, tileW, tileH, 26);
    ctx.fillStyle = isFocused ? palette.pillBg : palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = isFocused ? palette.pillBorder : palette.cardBorder;
    ctx.lineWidth = isFocused ? 2.5 : 2;
    ctx.stroke();

    const labelText = primaryScope.metrics[key].label;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = isFocused ? palette.pillText : palette.muted;
    ctx.font = `700 22px ${UI_FONT}`;
    ctx.fillText(labelText, tx + 26, y + 26);

    if (isDualScope) {
      const bMetric = rankings.scopes.branch.metrics[key];
      const baMetric = rankings.scopes.batch.metrics[key];

      const row1Y = y + (hasVisibleSemesters ? 80 : 94);
      ctx.fillStyle = palette.muted;
      ctx.font = `600 ${hasVisibleSemesters ? 20 : 22}px ${UI_FONT}`;
      ctx.fillText("Branch", tx + 26, row1Y + 12);
      ctx.textAlign = "right";
      ctx.fillStyle = palette.ink;
      ctx.font = `800 ${hasVisibleSemesters ? 46 : 52}px ${UI_FONT}`;
      ctx.fillText(bMetric.self_rank !== null ? String(bMetric.self_rank) : "—", tx + tileW - 26, row1Y - 2);

      const row2Y = y + (hasVisibleSemesters ? 148 : 172);
      ctx.textAlign = "left";
      ctx.fillStyle = palette.muted;
      ctx.font = `600 ${hasVisibleSemesters ? 20 : 22}px ${UI_FONT}`;
      ctx.fillText("Batch", tx + 26, row2Y + 12);
      ctx.textAlign = "right";
      ctx.fillStyle = palette.ink;
      ctx.font = `800 ${hasVisibleSemesters ? 46 : 52}px ${UI_FONT}`;
      ctx.fillText(baMetric.self_rank !== null ? String(baMetric.self_rank) : "—", tx + tileW - 26, row2Y - 2);
    } else {
      const metric = primaryScope.metrics[key];
      ctx.fillStyle = palette.ink;
      ctx.font = `800 ${hasVisibleSemesters ? 66 : 78}px ${UI_FONT}`;
      ctx.fillText(metric.self_rank !== null ? String(metric.self_rank) : "—", tx + 26, y + (hasVisibleSemesters ? 66 : 76));

      ctx.fillStyle = palette.muted;
      ctx.font = `600 ${hasVisibleSemesters ? 22 : 24}px ${UI_FONT}`;
      ctx.fillText(truncateText(ctx, metric.percentile_label, tileW - 52), tx + 26, y + tileH - (hasVisibleSemesters ? 46 : 52));
    }
  });

  y += tileH + 44;

  // 8. Semester ranks strip (show ALL visible semesters; Branch & Batch inside each tile when both enabled)
  if (options.showSemesters) {
    const visibleSemesters = primaryScope.semester_metrics.filter(
      (sem) => !hiddenSet.has(sem.semester_no)
    );

    if (visibleSemesters.length > 0) {
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.muted;
      ctx.font = `700 19px ${UI_FONT}`;
      drawTrackedText(ctx, "SEMESTER RANKS", padX, y, 2.5);
      y += 34;

      const cols = visibleSemesters.length <= 2 ? visibleSemesters.length : visibleSemesters.length === 4 ? 2 : 3;
      const rows = Math.ceil(visibleSemesters.length / cols);
      const sGap = rows >= 3 ? 12 : 16;
      const sW = (contentW - sGap * (cols - 1)) / cols;
      const hasQrPre = Boolean(options.qrUrl);
      const qrTotalPre = 148 + 20;
      const footerReservePre = 54;
      const identityReservePre = (hasQrPre ? Math.max(qrTotalPre + 26, 148) : 148) + 28;
      const availableH = bottomY - footerReservePre - identityReservePre - y - 48;
      const idealH = isDualScope ? 196 : 164;
      const sH = Math.max(
        isDualScope ? 118 : 92,
        Math.min(idealH, Math.floor((availableH - sGap * (rows - 1)) / rows))
      );
      const compactSem = isDualScope ? sH < 140 : sH < 108;

      visibleSemesters.forEach((sem, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const sx = padX + col * (sW + sGap);
        const sy = y + row * (sH + sGap);
        const batchSem = isDualScope
          ? rankings.scopes.batch.semester_metrics.find((s) => s.semester_no === sem.semester_no)
          : null;

        drawRoundedRect(ctx, sx, sy, sW, sH, compactSem ? 16 : 20);
        ctx.fillStyle = palette.cardBg;
        ctx.fill();
        ctx.strokeStyle = palette.cardBorder;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = palette.muted;
        ctx.font = `700 ${compactSem ? 15 : 17}px ${UI_FONT}`;
        ctx.fillText(sem.label.replace(/^Semester\s+/i, "Sem "), sx + 20, sy + (compactSem ? 12 : 16));

        if (isDualScope) {
          const r1Y = sy + (compactSem ? 42 : 54);
          ctx.textAlign = "left";
          ctx.fillStyle = palette.muted;
          ctx.font = `600 ${compactSem ? 16 : 19}px ${UI_FONT}`;
          ctx.fillText("Branch", sx + 22, r1Y + 8);
          ctx.textAlign = "right";
          ctx.fillStyle = palette.ink;
          ctx.font = `800 ${compactSem ? 30 : 38}px ${UI_FONT}`;
          ctx.fillText(sem.self_rank !== null ? String(sem.self_rank) : "—", sx + sW - 22, r1Y - 2);

          const r2Y = sy + (compactSem ? 78 : 104);
          ctx.textAlign = "left";
          ctx.fillStyle = palette.muted;
          ctx.font = `600 ${compactSem ? 16 : 19}px ${UI_FONT}`;
          ctx.fillText("Batch", sx + 22, r2Y + 8);
          ctx.textAlign = "right";
          ctx.fillStyle = palette.ink;
          ctx.font = `800 ${compactSem ? 30 : 38}px ${UI_FONT}`;
          ctx.fillText(
            batchSem && batchSem.self_rank !== null ? String(batchSem.self_rank) : "—",
            sx + sW - 22,
            r2Y - 2
          );
        } else {
          ctx.fillStyle = palette.ink;
          ctx.font = `800 ${compactSem ? 36 : 44}px ${UI_FONT}`;
          ctx.fillText(sem.self_rank !== null ? String(sem.self_rank) : "—", sx + 22, sy + (compactSem ? 38 : 52));

          ctx.textAlign = "right";
          ctx.fillStyle = palette.muted;
          ctx.font = `600 ${compactSem ? 16 : 19}px ${UI_FONT}`;
          ctx.fillText(sem.percentile_label, sx + sW - 22, sy + (compactSem ? 48 : 66));
        }
      });

      y += rows * sH + (rows - 1) * sGap + (compactSem ? 22 : 34);
    }
  }

  // 9. Student Identity + optional QR Code anchored cleanly at bottom
  const hasQr = Boolean(options.qrUrl);
  const qrSize = 136;
  const qrBoxPad = 12;
  const qrTotal = qrSize + qrBoxPad * 2;
  const footerReserve = 52;
  const qrCaptionH = 26;
  const qrBlockH = qrTotal + qrCaptionH;
  const identityContentH = 148;
  const blockH = hasQr ? Math.max(qrBlockH, identityContentH) : identityContentH;
  const dividerGap = 28;
  const identityY = bottomY - footerReserve - blockH - dividerGap;

  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, identityY);
  ctx.lineTo(width - padX, identityY);
  ctx.stroke();

  const identityMaxW = hasQr ? contentW - qrTotal - 76 : contentW;
  const displayName = options.showName && student?.name?.trim()
    ? student.name.trim()
    : "Scorlo Student";

  const branchLabel = options.showBranchLabel
    ? (primaryScope.branch_name ?? student?.branch_name ?? student?.course_name ?? null)
    : null;
  const yearLabel = options.showBatchLabel && primaryScope.passing_year
    ? `Batch ${primaryScope.passing_year}`
    : null;
  const metaParts = [branchLabel, yearLabel].filter(Boolean);
  const inst = options.showInstitute
    ? (primaryScope.institute_name ?? student?.institute_name ?? null)
    : null;
  const instLines = inst ? wrapText(ctx, inst, identityMaxW, 2) : [];

  // Measure left column text height so it aligns vertically with the QR block
  let textTotalH = 54;
  if (options.showRollNo && student?.roll_no && hasQr) textTotalH += 30;
  if (metaParts.length > 0) textTotalH += 36;
  if (instLines.length > 0) textTotalH += instLines.length * 28;

  const bandStartY = identityY + dividerGap;
  const bandCenterY = bandStartY + blockH / 2;
  let iy = hasQr ? bandCenterY - textTotalH / 2 : bandStartY;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = palette.ink;
  ctx.font = `700 40px ${UI_FONT}`;
  const nameLine = truncateText(
    ctx,
    displayName,
    options.showRollNo && student?.roll_no && !hasQr ? identityMaxW - 240 : identityMaxW
  );
  ctx.fillText(nameLine, padX, iy);

  if (options.showRollNo && student?.roll_no && !hasQr) {
    ctx.save();
    ctx.font = `700 20px ${UI_FONT}`;
    const rText = student.roll_no;
    const rW = ctx.measureText(rText).width + 32;
    drawRoundedRect(ctx, width - padX - rW, iy + 6, rW, 42, 12);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rText, width - padX - rW / 2, iy + 27);
    ctx.restore();
  }

  iy += 52;

  if (options.showRollNo && student?.roll_no && hasQr) {
    ctx.fillStyle = palette.muted;
    ctx.font = `600 20px ${UI_FONT}`;
    ctx.fillText(truncateText(ctx, student.roll_no, identityMaxW), padX, iy);
    iy += 30;
  }

  if (metaParts.length > 0) {
    ctx.fillStyle = palette.accent;
    ctx.font = `600 23px ${UI_FONT}`;
    ctx.fillText(truncateText(ctx, metaParts.join("  ·  "), identityMaxW), padX, iy);
    iy += 34;
  }

  if (instLines.length > 0) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 20px ${UI_FONT}`;
    instLines.forEach((line) => {
      ctx.fillText(line, padX, iy);
      iy += 28;
    });
  }

  if (hasQr && options.qrUrl) {
    try {
      const qrCanvas = document.createElement("canvas");
      await QRCode.toCanvas(qrCanvas, options.qrUrl, {
        width: qrSize,
        margin: 1,
        color: {
          dark: "#102031",
          light: "#ffffff"
        }
      });
      const qrZoneStart = padX + identityMaxW + 24;
      const qrZoneW = width - padX - qrZoneStart;
      const qx = Math.round(qrZoneStart + (qrZoneW - qrTotal) / 2 - 18);
      const qy = bandCenterY - qrBlockH / 2;
      drawRoundedRect(ctx, qx, qy, qrTotal, qrTotal, 20);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.drawImage(qrCanvas, qx + qrBoxPad, qy + qrBoxPad, qrSize, qrSize);

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.muted;
      ctx.font = `600 16px ${UI_FONT}`;
      ctx.fillText("Scan for live rank", qx + qrTotal / 2, qy + qrTotal + 10);
    } catch (qrError) {
      console.error("QR generation failed:", qrError);
    }
  }

  // 10. Footer (clean, centered, no date)
  const fy = bottomY;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.muted;
  ctx.font = `600 20px ${UI_FONT}`;
  ctx.fillText("Tracked & ranked on Scorlo", width / 2, fy);

  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to export image."));
      },
      "image/png",
      1
    );
  });
}
