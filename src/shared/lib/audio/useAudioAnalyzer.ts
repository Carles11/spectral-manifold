"use client";

import { useRef, useCallback } from 'react';

/**
 * A hook to initialize and manage the microphone/line-in stream.
 * Specifically configured for high-fidelity audio analysis by disabling 
 * browser-level audio processing that would distort the spectral data.
 */
export const useAudioAnalyzer = () => {
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const startMic = useCallback(async () => {
    // 1. Create or Resume AudioContext
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    
    // Ensure we don't create multiple contexts if the button is clicked twice
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContextClass();
    }

    // Always resume context (browsers require a user gesture to start audio)
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }

    // 2. Initialize Analyser Node
    // fftSize of 4096 is required for the frequency resolution needed for MFCCs
    analyserRef.current = audioCtxRef.current.createAnalyser();
    analyserRef.current.fftSize = 4096;
    analyserRef.current.smoothingTimeConstant = 0.55; // [cite: 1]

    try {
      // 3. Request Microphone Access
      // We disable all automatic gain and noise suppression to get a "raw" signal 
      // from the DJ mixer or microphone.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      // 4. Connect Stream to Analyser
      const source = audioCtxRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);

      return {
        analyser: analyserRef.current,
        ctx: audioCtxRef.current,
      };
    } catch (err) {
      console.error("Spectral Manifold: Error accessing microphone", err);
      throw err;
    }
  }, []);

  return {
    startMic,
    analyserRef,
    audioCtxRef,
  };
};