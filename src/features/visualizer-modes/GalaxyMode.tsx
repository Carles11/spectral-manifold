"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";

interface NebulaSpot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  h: number;
}

export const GalaxyMode = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Persistence for Spectral Frames
  const framesRef = useRef(useManifoldStore.getState().frames);
  const sensitivity = useManifoldStore((state) => state.sensitivity);

  // 1. NEBULA STATE: Persist background spots across renders
  const nebulaSpotsRef = useRef<NebulaSpot[]>([]);

  useEffect(() => {
    return useManifoldStore.subscribe((state) => {
      framesRef.current = state.frames;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let animId: number;

    const resize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth * window.devicePixelRatio;
      const h = containerRef.current.clientHeight * window.devicePixelRatio;
      canvas.width = w;
      canvas.height = h;

      // Initialize Nebula Spots (the "colored moving background spots")
      const spots = [];
      for (let i = 0; i < 40; i++) {
        spots.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          r: 80 + Math.random() * 220,
          h: Math.random() * 360,
        });
      }
      nebulaSpotsRef.current = spots;
    };

    resize();
    window.addEventListener("resize", resize);

    const render = () => {
      const { width, height } = canvas;
      const frames = framesRef.current;

      // 2. DRAW NEBULA BACKGROUND (Drifting spots)
      // Use a slightly opaque black to create the galaxy trail
      ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
      ctx.fillRect(0, 0, width, height);

      nebulaSpotsRef.current.forEach((s) => {
        // Move spots
        s.x += s.vx;
        s.y += s.vy;
        // Bounce
        if (s.x < 0 || s.x > width) s.vx *= -1;
        if (s.y < 0 || s.y > height) s.vy *= -1;

        // Draw soft radial glow
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
        // Extremely low alpha (0.04) makes it look like a real nebula
        g.addColorStop(0, `hsla(${s.h}, 70%, 45%, 0.04)`);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      if (frames.length < 2) {
        animId = requestAnimationFrame(render);
        return;
      }

      // 3. DYNAMIC BOUNDS (Same as your working version)
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        if (f.px < x0) x0 = f.px;
        if (f.px > x1) x1 = f.px;
        if (f.py < y0) y0 = f.py;
        if (f.py > y1) y1 = f.py;
      }

      const pW = (x1 - x0) * 0.2 || 1;
      const pH = (y1 - y0) * 0.2 || 1;
      const lo = [x0 - pW, y0 - pH];
      const hi = [x1 + pW, y1 + pH];

      const toScreen = (px: number, py: number) => {
        const rX = hi[0] - lo[0];
        const rY = hi[1] - lo[1];
        return [((px - lo[0]) / rX) * width, ((py - lo[1]) / rY) * height];
      };

      const getGalaxyColor = (
        centroid: number,
        energy: number,
        alpha: number,
      ) => {
        const hue = Math.min(1, centroid / 6500) * 220;
        const sat = 70 + energy * 30;
        const lum = 35 + energy * 55;
        return `hsla(${hue | 0}, ${sat | 0}%, ${lum | 0}%, ${alpha})`;
      };

      // 4. DRAW THE SWARM & DATA LABELS
      ctx.lineWidth = 0.6;
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        const [sx, sy] = toScreen(f.px, f.py);
        const ageAlpha = Math.max(0, 1 - f.age / 160);
        const sBass = f.energy * sensitivity;

        // Draw connections
        if (i > 0) {
          const prev = frames[i - 1];
          const [psx, psy] = toScreen(prev.px, prev.py);
          ctx.strokeStyle = getGalaxyColor(f.centroid, sBass, 0.15 * ageAlpha);
          ctx.beginPath();
          ctx.moveTo(psx, psy);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }

        // Bloom
        if (sBass > 0.3) {
          const gr = Math.max(1, sBass * 40);
          const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, gr);
          glow.addColorStop(0, getGalaxyColor(f.centroid, 1, 0.2 * ageAlpha));
          glow.addColorStop(1, "transparent");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sx, sy, gr, 0, Math.PI * 2);
          ctx.fill();
        }

        // Core Particle
        ctx.fillStyle = getGalaxyColor(f.centroid, sBass, ageAlpha);
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
        ctx.fill();

        // 5. TINY DATA LABELS (The "Code" readouts beside dots)
        // We only show labels for the last 5 points to keep it clean
        if (i > frames.length - 6) {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * ageAlpha})`;
          ctx.font = '6px "Space Mono", monospace';
          // Match the HTML: Show top 2 MFCC values
          ctx.fillText(`c0:${f.mfcc[0].toFixed(1)}`, sx + 8, sy + 4);
          ctx.fillText(`c1:${f.mfcc[1].toFixed(1)}`, sx + 8, sy + 11);
        }
      }

      // HUD Label for Live Centroid
      const last = frames[frames.length - 1];
      const [lsx, lsy] = toScreen(last.px, last.py);
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.font = "7px monospace";
      ctx.fillText(
        `manifold_centroid: ${last.centroid.toFixed(0)}hz`,
        lsx + 8,
        lsy - 8,
      );

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animId);
    };
  }, [sensitivity]);

  return (
    <div
      ref={containerRef}
      className="w-full h-screen bg-black overflow-hidden relative"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute top-4 left-4 text-[7px] text-white/20 uppercase tracking-[0.3em] font-mono">
        Spectral Galaxy // Nebula Manifold v2.8
      </div>
    </div>
  );
};
