"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef, useState } from "react";

export const DanceMode = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  // Subscribe to the latest frames from the store
  const frames = useManifoldStore((state) => state.frames);
  const sensitivity = useManifoldStore((state) => state.sensitivity);
  const decay = useManifoldStore((state) => state.decay); // Pulling the setting here
  // 1. Handle Responsive Sizing
  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 2. The Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || frames.length === 0 || dimensions.width === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const f = frames[frames.length - 1];
    const energy = f.energy * sensitivity;
    const centroid = f.centroid;

    const { width, height } = dimensions;

    // --- MOTION TRAIL LOGIC ---[cite: 1]
    // Instead of clearRect, we paint a semi-transparent black layer.
    // Higher decay values (closer to 1) make the trails shorter.
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - decay})`;
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2 + 100;

    // Head reacts to Pitch
    const headY = cy - 200 - centroid / 100;
    const bounce = energy * 30;

    // Visual Style[cite: 1]
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = `hsla(${centroid / 20}, 80%, 60%, 0.9)`;
    ctx.shadowBlur = 15;
    ctx.shadowColor = `hsla(${centroid / 20}, 80%, 60%, 0.5)`;

    // Draw Skeleton[cite: 1]
    // Head
    ctx.beginPath();
    ctx.arc(cx, headY - bounce, 30, 0, Math.PI * 2);
    ctx.stroke();

    // Spine
    ctx.beginPath();
    ctx.moveTo(cx, headY + 30 - bounce);
    ctx.lineTo(cx, cy - 50 - bounce);
    ctx.stroke();

    // Arms - mapped to MFCC mid-bands[cite: 1]
    const armX = 60 + f.mfcc[5] * 5;
    ctx.beginPath();
    ctx.moveTo(cx - armX, cy - 120 - bounce);
    ctx.lineTo(cx + armX, cy - 120 - bounce);
    ctx.stroke();

    // Legs - mapped to MFCC low-bands[cite: 1]
    const legX = 40 + f.mfcc[1] * 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 50 - bounce);
    ctx.lineTo(cx - legX, cy + 100);
    ctx.moveTo(cx, cy - 50 - bounce);
    ctx.lineTo(cx + legX, cy + 100);
    ctx.stroke();
  }, [frames, dimensions, sensitivity]); // Re-run whenever a new frame or resize happens[cite: 1]

  return (
    <canvas
      ref={canvasRef}
      width={dimensions.width}
      height={dimensions.height}
      className="block w-full h-full"
    />
  );
};
