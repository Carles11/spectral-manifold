"use client";

import React, { useRef, useEffect } from 'react';
import { useManifoldStore } from '@/entities/manifold/model/store';

export const GraphMode = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useManifoldStore((state) => state.frames);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || frames.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      // Helper to map manifold coordinates to screen
      const toScreen = (px: number, py: number) => {
        const x = (px + 2) * (width / 4);
        const y = (py + 2) * (height / 4);
        return [x, y];
      };

      // Draw KNN connections as seen in the original
      frames.forEach((f, i) => {
        const [sx, sy] = toScreen(f.px, f.py);
        const alpha = Math.max(0, 1 - f.age / 160);

        // Draw connections to previous similar frames
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.2})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.stroke();
      });

      requestAnimationFrame(render);
    };

    const animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [frames]);

  return <canvas ref={canvasRef} width={800} height={600} className="w-full h-full" />;
};