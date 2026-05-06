"use client";

import React from 'react';
import { useManifoldStore } from '@/entities/manifold/model/store';

export const SignalHUD = () => {
  const frames = useManifoldStore((state) => state.frames);
  const latestFrame = frames[frames.length - 1];

  if (!latestFrame) return null;

  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-4 pointer-events-none text-right">
      {/* Spectral Metrics */}
      <div className="space-y-1">
        <Metric label="Centroid" value={latestFrame.centroid.toFixed(2)} />
        <Metric label="Spread" value={(latestFrame.spread / 1000).toFixed(2)} />
        <Metric label="Energy" value={(latestFrame.energy * 10).toFixed(2)} />
      </div>

      {/* MFCC Bar Graph */}
      <div className="flex flex-col gap-[2px] items-end">
        <p className="text-[7px] uppercase tracking-widest opacity-30 mb-1">Spectral DNA (MFCC)</p>
        {Array.from(latestFrame.mfcc).map((val, i) => {
          // Normalize for visualization (-30 to 30 range standard in original)
          const norm = Math.min(1, Math.max(0, (val + 30) / 60));
          return (
            <div key={i} className="flex items-center gap-2">
              <div 
                className="h-[2px] bg-white/40 transition-all duration-75" 
                style={{ 
                  width: `${norm * 60}px`,
                  opacity: 0.1 + (norm * 0.9)
                }} 
              />
              <span className="text-[6px] font-mono opacity-20 w-4">{i}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Metric = ({ label, value }: { label: string, value: string }) => (
  <div className="font-mono text-[9px] tracking-tighter">
    <span className="opacity-30 uppercase mr-2">{label}</span>
    <span className="text-white/80">{value}</span>
  </div>
);