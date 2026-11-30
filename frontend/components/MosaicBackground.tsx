"use client";

import React, { useEffect, useRef } from "react";

export type MosaicScene = "columns" | "silk" | "bloom";

interface MosaicBackgroundProps {
  scene?: MosaicScene;
  interactive?: boolean;
  className?: string;
  children?: React.ReactNode;
  contentClassName?: string;
  showRuler?: boolean;
  rulerLabel?: string;
  density?: "compact" | "normal" | "coarse";
}

const PALETTE_COBALT = ["#1b36f2", "#3b82f6", "#818cf8", "#dbeafe"];

// Math helpers
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hash2(x: number, y: number, s: number) {
  let h =
    (Math.imul(x | 0, 374761393) +
      Math.imul(y | 0, 668265263) +
      Math.imul(s | 0, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function noise2(x: number, y: number, s: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, s: number) {
  return (
    (noise2(x, y, s) * 0.5 +
      noise2(x * 2, y * 2, s + 17) * 0.25 +
      noise2(x * 4, y * 4, s + 34) * 0.125) /
    0.875
  );
}

function fieldAt(
  scene: MosaicScene,
  x: number,
  y: number,
  t: number,
  w: number,
  h: number,
  shift: number
) {
  if (scene === "silk") {
    const n = fbm(x / 240 + t * 0.035 + shift, y / 240 - shift * 0.4, 7);
    const s = Math.sin((x * 0.62 + y) / 85 + n * 5.5 + t * 0.32 + shift * 2);
    return clamp01(0.48 + 0.44 * s + (n - 0.5) * 0.6);
  }
  if (scene === "bloom") {
    const cx = x / w - 0.5;
    const cy = y / h - 1.04;
    const r = Math.sqrt(cx * cx * 1.5 + cy * cy);
    const n = fbm(x / 190 + t * 0.045, y / 190 - t * 0.035 + shift, 3);
    return clamp01(1.18 - r * 1.2 + (n - 0.5) * 0.6);
  }
  // columns: lit field in the center where content sits
  const n = fbm(x / 160 + t * 0.045 + shift, y / 820 - t * 0.028, 11);
  const band = noise2(x / 58 + shift * 3, 0.5, 5);
  const cx = x / w - 0.5;
  const cy = y / h - 0.5;
  const glow = Math.exp(-(cx * cx * 3.4 + cy * cy * 4.2));
  const v = n * 0.78 + band * 0.24 + glow * 0.46 - 0.26;
  return clamp01((v - 0.42) * 1.55 + 0.45);
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [128, 128, 128];
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildRamp(stops: string[], n: number): string[] {
  const rgb = stops.map(hexToRgb);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const f = (n === 1 ? 0 : i / (n - 1)) * (rgb.length - 1);
    const k = Math.min(rgb.length - 2, Math.floor(f));
    const u = f - k;
    const a = rgb[k];
    const b = rgb[k + 1];
    out.push(
      "rgb(" +
        Math.round(a[0] + (b[0] - a[0]) * u) +
        "," +
        Math.round(a[1] + (b[1] - a[1]) * u) +
        "," +
        Math.round(a[2] + (b[2] - a[2]) * u) +
        ")"
    );
  }
  return out;
}

export function MosaicBackground({
  scene = "columns",
  interactive = true,
  className = "",
  children,
  contentClassName = "",
  showRuler = false,
  rulerLabel = "01 // QUANTIZED AI AGENT RUNTIME",
  density = "normal",
}: MosaicBackgroundProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    let running = false;
    let visible = false;

    // Check prefers-reduced-motion
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Check dark mode
    const isDark =
      document.documentElement.getAttribute("data-theme") === "dark" ||
      (!document.documentElement.getAttribute("data-theme") &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);

    const rampStops = isDark
      ? ["#0c1445", "#192c8a", "#2563eb", "#60a5fa"]
      : PALETTE_COBALT;

    let ramp = buildRamp(rampStops, 16);

    const updateThemeRamp = () => {
      const darkNow =
        document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      ramp = buildRamp(
        darkNow ? ["#0c1445", "#192c8a", "#2563eb", "#60a5fa"] : PALETTE_COBALT,
        16
      );
      if (reduced) draw(performance.now());
    };

    const mo = new MutationObserver(updateThemeRamp);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const n = ramp.length;
    const buckets: number[][] = [];
    for (let i = 0; i < n; i++) buckets.push([]);

    const ptr = { x: -9999, y: -9999, on: false, k: 0 };
    const t0 = performance.now();

    const baseCell = density === "compact" ? 10 : density === "coarse" ? 20 : 14;

    const draw = (now: number) => {
      if (!w || !h) return;
      const t = reduced ? 4 : (now - t0) / 1000;
      const cell = baseCell;
      const shift = 0;

      ptr.k += ((ptr.on ? 1 : 0) - ptr.k) * (reduced ? 1 : 0.12);
      const R = 150 * ptr.k;

      for (let i = 0; i < n; i++) buckets[i].length = 0;

      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const ox = (w - cols * cell) / 2;
      const oy = (h - rows * cell) / 2;

      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          const x0 = ox + cx * cell;
          const y0 = oy + cy * cell;
          const mx = x0 + cell / 2;
          const my = y0 + cell / 2;
          const dx = mx - ptr.x;
          const dy = my - ptr.y;
          const d = R > 1 ? Math.sqrt(dx * dx + dy * dy) : 1e9;

          if (d < R) {
            // Loupe magnification effect near cursor
            const k = d < R * 0.45 ? 4 : 2;
            const sub = cell / k;
            const boost = 0.16 * (1 - d / R) * (1 - d / R);
            for (let sy = 0; sy < k; sy++) {
              for (let sx = 0; sx < k; sx++) {
                const px = x0 + sx * sub;
                const py = y0 + sy * sub;
                const v =
                  fieldAt(scene, px + sub / 2, py + sub / 2, t, w, h, shift) + boost;
                const b = Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
                buckets[b].push(px, py, sub);
              }
            }
            continue;
          }

          const grain = (hash2(cx, cy, 3) - 0.5) * 0.07;
          const v = fieldAt(scene, mx, my, t, w, h, shift) + grain;
          const b = Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
          buckets[b].push(x0, y0, cell);
        }
      }

      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        const list = buckets[i];
        if (!list.length) continue;
        ctx.fillStyle = ramp[i];
        ctx.beginPath();
        for (let j = 0; j < list.length; j += 3) {
          ctx.rect(list[j], list[j + 1], list[j + 2] + 0.6, list[j + 2] + 0.6);
        }
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const sync = () => {
      if (visible && !reduced && !document.hidden) start();
      else stop();
      if (reduced) draw(performance.now());
    };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      sync();
    });
    io.observe(wrap);

    const vis = () => (document.hidden ? stop() : sync());
    document.addEventListener("visibilitychange", vis);

    const host = interactive ? wrap : null;
    const move = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.on = true;
      if (reduced) draw(performance.now());
    };
    const leave = () => {
      ptr.on = false;
      if (reduced) draw(performance.now());
    };

    if (host) {
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
    }

    return () => {
      stop();
      mo.disconnect();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      if (host) {
        host.removeEventListener("pointermove", move);
        host.removeEventListener("pointerleave", leave);
      }
    };
  }, [scene, density, interactive]);

  return (
    <div
      ref={wrapRef}
      className={`relative overflow-hidden isolation-auto select-none ${className}`}
      data-interactive={interactive ? "" : undefined}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90 transition-opacity"
        aria-hidden="true"
      />
      {/* Subtle vignette overlay so text always stays readable */}
      <div
        className="pointer-events-none absolute inset-0 bg-radial-[circle_at_center,_transparent_35%,_rgba(0,0,0,0.35)_100%]"
        aria-hidden="true"
      />

      {showRuler && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 flex items-center justify-between border-t border-white/10 px-4 py-2 font-mono text-[10px] tracking-wider text-white/70">
          <span>{rulerLabel}</span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
            LIVE // FIELD READY
          </span>
        </div>
      )}

      {/* Children content (placed above canvas) */}
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  );
}
