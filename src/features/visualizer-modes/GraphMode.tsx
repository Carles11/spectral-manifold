"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";

export const GraphMode = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useManifoldStore((state) => state.frames);
  const sensitivity = useManifoldStore((state) => state.sensitivity);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
    };
    resize();
    window.addEventListener("resize", resize);

    const render = () => {
      const { width, height } = canvas;

      // 1. CLEAR TO DEEP BLACK
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);

      const n = frames.length;
      if (n < 2) {
        requestAnimationFrame(render);
        return;
      }

      // 2. THE "GALAXY" ENGINE: DYNAMIC BOUNDS (updateBounds from HTML)
      // This is the secret—it recalculates the min/max every single frame
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (let i = 0; i < n; i++) {
        const f = frames[i];
        if (f.px < x0) x0 = f.px;
        if (f.px > x1) x1 = f.px;
        if (f.py < y0) y0 = f.py;
        if (f.py > y1) y1 = f.py;
      }

      // Add 18% padding so nodes don't hit the bezel
      const pW = (x1 - x0) * 0.18 || 0.1;
      const pH = (y1 - y0) * 0.18 || 0.1;
      const lo = [x0 - pW, y0 - pH];
      const hi = [x1 + pW, y1 + pH];

      const toScreen = (px: number, py: number) => {
        const rX = hi[0] - lo[0];
        const rY = hi[1] - lo[1];
        return [((px - lo[0]) / rX) * width, ((py - lo[1]) / rY) * height];
      };

      // 3. ORIGINAL HSL COLOR LOGIC
      const nodeColor = (centroid: number, energy: number, alpha: number) => {
        const t = Math.min(1, centroid / 6500);
        const hue = t * 220; // 0 (red) to 220 (cyan)
        const sat = 70 + energy * 30;
        const lum = 40 + energy * 50;
        return `hsla(${hue | 0}, ${sat | 0}%, ${lum | 0}%, ${alpha})`;
      };

      // 4. DRAW THE MANIFOLD WEB
      ctx.lineWidth = 0.8;

      for (let i = 0; i < n; i++) {
        const f = frames[i];
        const [sx, sy] = toScreen(f.px, f.py);

        // Age fading logic (160 frame buffer)
        const ageAlpha = Math.max(0, 1 - f.age / 160);
        const sBass = f.energy * sensitivity;

        // Path connections to previous frame
        if (i > 0) {
          const prev = frames[i - 1];
          const [psx, psy] = toScreen(prev.px, prev.py);
          ctx.strokeStyle = nodeColor(f.centroid, sBass, 0.2 * ageAlpha);
          ctx.beginPath();
          ctx.moveTo(psx, psy);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }

        // Bass Glow (createRadialGradient exactly like HTML)
        if (sBass > 0.25) {
          const r = Math.max(1, 1.4 * sBass * 3);
          const gr = Math.max(1, r * 4 + sBass * 30);
          const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, gr);
          glow.addColorStop(
            0,
            nodeColor(f.centroid, 1.0, sBass * 0.25 * ageAlpha),
          );
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sx, sy, gr, 0, Math.PI * 2);
          ctx.fill();
        }

        // The Particle
        const r = Math.max(1, 1.4 * sBass);
        ctx.fillStyle = nodeColor(f.centroid, sBass, ageAlpha);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. MFCC READOUT (The tiny text labels)
      const last = frames[n - 1];
      const [lsx, lsy] = toScreen(last.px, last.py);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.font = '6px "Space Mono", monospace';
      for (let k = 0; k < 3; k++) {
        ctx.fillText(
          `c${k}:${last.mfcc[k].toFixed(2)}`,
          lsx - 16,
          lsy + 16 + k * 9,
        );
      }

      requestAnimationFrame(render);
    };

    const animId = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animId);
    };
  }, [frames, sensitivity]);

  return <canvas ref={canvasRef} className="w-full h-full block bg-black" />;
};
