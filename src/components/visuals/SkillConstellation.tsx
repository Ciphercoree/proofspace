"use client";

import { useEffect, useRef } from "react";

/**
 * Hero visual: a slowly turning sphere of skill nodes, drawn in Canvas 2D with a
 * hand-rolled perspective projection (no WebGL library, so it costs a few KB).
 *
 * The story it tells: "proof pulses" travel along the connections. When one
 * arrives, the node it reaches climbs one step up the evidence ladder
 * (self-reported → AI-assessed → human-reviewed → verified). Now and then a node
 * drops back to self-reported, like a newly added skill, so the cycle continues.
 *
 * Pauses off-screen and in hidden tabs, uses fewer nodes on small or low-power
 * devices, and draws a single still frame for reduced-motion users.
 */

const LABELS = [
  "TypeScript",
  "Systems design",
  "UX research",
  "Python",
  "SQL",
  "Figma",
  "Data viz",
  "Public speaking",
  "Rust",
  "Copywriting",
  "Kubernetes",
  "Motion design",
  "Product strategy",
  "Accessibility",
];

type Node = {
  x: number;
  y: number;
  z: number;
  level: number; // 0 self · 1 ai · 2 review · 3 verified
  bloom: number; // 0..1, ring animation after a level-up
  size: number;
  label?: string;
};
type Pulse = { from: number; to: number; t: number; speed: number };

export function SkillConstellation({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4;

    let w = 0;
    let h = 0;
    let raf = 0;
    let running = false;
    let last = performance.now();

    const css = getComputedStyle(document.documentElement);
    const col = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    const LEVEL_COLORS = [
      col("--ev-self", "#c9c3b6"),
      col("--ev-ai", "#6f93ff"),
      col("--ev-review", "#b39bff"),
      col("--ev-verified", "#4be3ac"),
    ];
    const FG = col("--fg", "#f3efe6");
    const VOLT = col("--volt", "#4672ff");

    // Deterministic pseudo-random so every visit starts from the same composition.
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    let nodes: Node[] = [];
    let edges: [number, number][] = [];
    const pulses: Pulse[] = [];

    const build = () => {
      seed = 7;
      const count = w < 640 || lowPower ? 54 : 86;
      // Pulses hold node indices: drop them, or they could point past a smaller node list.
      pulses.length = 0;
      nodes = [];
      // Fibonacci sphere gives an even spread
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const y = 1 - (i / (count - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = golden * i;
        const jitter = 0.86 + rand() * 0.22;
        nodes.push({
          x: Math.cos(th) * r * jitter,
          y: y * jitter,
          z: Math.sin(th) * r * jitter,
          level: rand() < 0.55 ? 0 : rand() < 0.6 ? 1 : rand() < 0.6 ? 2 : 3,
          bloom: 0,
          size: 1.4 + rand() * 1.6,
        });
      }
      // Give a handful of evenly spaced nodes a label and a larger body
      const step = Math.floor(count / LABELS.length);
      LABELS.forEach((label, k) => {
        const n = nodes[(k * step + 3) % count];
        n.label = label;
        n.size = 3.4;
      });
      // Connect each node to its two nearest neighbours
      const seen = new Set<string>();
      edges = [];
      nodes.forEach((a, i) => {
        const near = nodes
          .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
          .filter((o) => o.j !== i)
          .sort((p, q) => p.d - q.d)
          .slice(0, 2);
        for (const { j } of near) {
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!seen.has(key)) {
            seen.add(key);
            edges.push([i, j]);
          }
        }
      });
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };

    const rot = { y: 0.6, x: -0.25, ty: 0, tx: -0.25 };
    const onPointer = (e: PointerEvent) => {
      if (!fine) return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      rot.tx = -0.25 + ny * 0.5;
      rot.ty = nx * 0.9;
    };

    let spin = 0;
    let pulseClock = 0;
    let resetClock = 0;

    const project = (n: Node) => {
      // rotate around Y then X
      const cy = Math.cos(rot.y + spin);
      const sy = Math.sin(rot.y + spin);
      const cx = Math.cos(rot.x);
      const sx = Math.sin(rot.x);
      const x1 = n.x * cy - n.z * sy;
      const z1 = n.x * sy + n.z * cy;
      const y1 = n.y * cx - z1 * sx;
      const z2 = n.y * sx + z1 * cx;
      const R = Math.min(w, h) * (w < 640 ? 0.46 : 0.4);
      const persp = 2.6 / (2.6 - z2);
      return { sx: w / 2 + x1 * R * persp, sy: h / 2 + y1 * R * persp, z: z2, p: persp };
    };

    const spawnPulse = () => {
      if (!edges.length) return;
      const [a, b] = edges[Math.floor(Math.random() * edges.length)];
      const fwd = Math.random() < 0.5;
      pulses.push({ from: fwd ? a : b, to: fwd ? b : a, t: 0, speed: 0.55 + Math.random() * 0.5 });
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      if (!reduce) {
        spin += dt * 0.07;
        rot.x += (rot.tx - rot.x) * Math.min(1, dt * 2.5);
        rot.y += (rot.ty - rot.y) * Math.min(1, dt * 2.5);
        pulseClock += dt;
        resetClock += dt;
        if (pulseClock > 0.38 && pulses.length < 9) {
          pulseClock = 0;
          spawnPulse();
        }
        if (resetClock > 2.6) {
          resetClock = 0;
          const promoted = nodes.filter((n) => n.level > 0);
          const n = promoted[Math.floor(Math.random() * promoted.length)];
          if (n) n.level = 0;
        }
      }

      const P = nodes.map(project);

      // Edges
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const pa = P[a];
        const pb = P[b];
        const depth = (pa.z + pb.z) / 2;
        ctx.globalAlpha = 0.05 + (depth + 1) * 0.07;
        ctx.strokeStyle = FG;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.stroke();
      }

      // Pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pu = pulses[i];
        pu.t += dt * pu.speed;
        const a = P[pu.from];
        const b = P[pu.to];
        const t = Math.min(1, pu.t);
        const x = a.sx + (b.sx - a.sx) * t;
        const y = a.sy + (b.sy - a.sy) * t;
        const tail = Math.max(0, t - 0.22);
        const grad = ctx.createLinearGradient(a.sx + (b.sx - a.sx) * tail, a.sy + (b.sy - a.sy) * tail, x, y);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(1, VOLT);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(a.sx + (b.sx - a.sx) * tail, a.sy + (b.sy - a.sy) * tail);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.lineWidth = 1;
        if (pu.t >= 1) {
          const n = nodes[pu.to];
          if (n.level < 3) {
            n.level += 1;
            n.bloom = 1;
          }
          pulses.splice(i, 1);
        }
      }

      // Nodes, back to front
      const order = P.map((p, i) => i).sort((i, j) => P[i].z - P[j].z);
      for (const i of order) {
        const n = nodes[i];
        const p = P[i];
        const depth = (p.z + 1) / 2; // 0 back · 1 front
        const r = n.size * p.p;
        const color = LEVEL_COLORS[n.level];
        ctx.globalAlpha = 0.25 + depth * 0.75;

        if (n.level === 0) {
          // self-reported: hollow, honest about being a claim
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
          ctx.fill();
          if (n.level === 3) {
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, r + 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        if (n.bloom > 0) {
          ctx.globalAlpha = n.bloom * 0.8 * (0.4 + depth * 0.6);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r + (1 - n.bloom) * 18, 0, Math.PI * 2);
          ctx.stroke();
          n.bloom = Math.max(0, n.bloom - dt * 1.4);
        }

        if (n.label && p.z > -0.15) {
          ctx.globalAlpha = Math.min(1, (p.z + 0.15) * 1.6) * 0.85;
          ctx.fillStyle = FG;
          ctx.font = `500 ${w < 640 ? 10 : 11}px ${css.getPropertyValue("--font-code") || "monospace"}, monospace`;
          ctx.fillText(n.label, p.sx + r + 7, p.sy + 3.5);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || reduce) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    draw(0);

    // Rebuild only when the size really changed (mobile URL-bar jitter fires this often).
    let lastSize = `${w}x${h}`;
    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      if (`${r.width}x${r.height}` === lastSize) return;
      resize();
      lastSize = `${w}x${h}`;
      draw(0);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`block size-full ${className}`} />;
}
