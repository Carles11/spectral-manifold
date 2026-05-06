"use client";
import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";

export const SpectrumGraph = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useManifoldStore((state) => state.frames);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || frames.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas) return;

    const render = () => {
      ctx.fillStyle = "rgba(0, 0, 0, 0.2)"; // Motion trail
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const f = frames[frames.length - 1];
      const barWidth = canvas.width / f.mfcc.length;

      // 1. Draw MFCC Spectrum Bars (The "DNA")[cite: 1]
      f.mfcc.forEach((val, i) => {
        const h = (val + 30) * 4;
        ctx.fillStyle = `hsla(${f.centroid / 20}, 80%, 60%, 0.8)`;
        ctx.fillRect(i * barWidth, canvas.height - h, barWidth - 2, h);
      });

      // 2. Draw the Manifold Path[cite: 1]
      ctx.beginPath();
      ctx.strokeStyle = "white";
      frames.forEach((frame, i) => {
        // Map PCA px/py to screen coordinates[cite: 1]
        const x = (frame.px + 2) * (canvas.width / 4);
        const y = (frame.py + 2) * (canvas.height / 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    render();
  }, [frames]);

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={800}
      className="w-full h-full"
    />
  );
};
