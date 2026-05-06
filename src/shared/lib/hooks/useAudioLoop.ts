"use client";

import { useEffect, useRef } from 'react';
import { useManifoldStore } from '@/entities/manifold/model/store';
import { AudioProcessor } from '@/shared/lib/audio/AudioProcessor';
import { ManifoldEngine } from '@/shared/lib/math/ManifoldEngine';

export const useAudioLoop = (analyser: AnalyserNode | null, audioCtx: AudioContext | null) => {
  const addFrame = useManifoldStore((state) => state.addFrame);
  
  // Fix: Provide initial values (null or new instances) to satisfy TypeScript
  const processor = useRef<AudioProcessor>(new AudioProcessor());
  const engine = useRef<ManifoldEngine>(new ManifoldEngine());
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!analyser || !audioCtx) return;

    // Initialize Mel Filters
    processor.current.buildMelFilters(analyser.fftSize, audioCtx.sampleRate);
    const fftData = new Uint8Array(analyser.frequencyBinCount);

    const loop = () => {
      analyser.getByteFrequencyData(fftData);
      
      // 1. Extract Audio DNA[cite: 1]
      const mfcc = processor.current.computeMFCC(fftData);
      const centroid = processor.current.spectralCentroid(fftData, audioCtx.sampleRate, analyser.fftSize);
      const spread = processor.current.spectralSpread(fftData, audioCtx.sampleRate, analyser.fftSize, centroid);

      // 2. Energy calculation[cite: 1]
      let rmsSum = 0;
      for (let i = 0; i < fftData.length; i++) rmsSum += (fftData[i] / 255) ** 2;
      const energy = Math.sqrt(rmsSum / fftData.length);

      // 3. Project into 2D space[cite: 1]
      const [px, py] = engine.current.project(mfcc);

      // 4. Update the global state[cite: 1]
      addFrame({
        mfcc,
        px,
        py,
        centroid,
        spread,
        energy,
        age: 0,
        time: audioCtx.currentTime
      });

      // 5. Occasionally recompute PCA[cite: 1]
      if (Math.random() > 0.95) { 
        const currentFrames = useManifoldStore.getState().frames;
        engine.current.recomputePCA(currentFrames);
      }

      animationRef.current = requestAnimationFrame(loop);
    };

    animationRef.current = requestAnimationFrame(loop);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, audioCtx, addFrame]);
};