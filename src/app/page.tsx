"use client";

import { useManifoldStore, VisualMode } from "@/entities/manifold/model/store";
import { useAudioAnalyzer } from "@/shared/lib/audio/useAudioAnalyzer";
import { useAudioLoop } from "@/shared/lib/hooks/useAudioLoop";
import { useCallback, useState } from "react";

// Performer Imports
import { DanceMode } from "@/features/visualizer-modes/DanceMode";
import { GalaxyMode } from "@/features/visualizer-modes/GalaxyMode";
import { KinectPerformer } from "@/features/visualizer-modes/KinectPerformer";
import { MD2CharacterPerformer } from "@/features/visualizer-modes/MD2Performer";
import { MultipleSoldierPerformer } from "@/features/visualizer-modes/MultipleSoldierPerformer";
import { SpectrumGraph } from "@/features/visualizer-modes/SpectrumGraph";
import { ThreeDanceMode } from "@/features/visualizer-modes/ThreeDanceMode";
import { ThreeModelPerformer } from "@/features/visualizer-modes/ThreeModelPerformer";
import { WebcamMorphPerformer } from "@/features/visualizer-modes/WebcamMorphPerformer";
import { SignalHUD } from "@/widgets/SignalHUD";

export default function VJPlatform() {
  const { startMic } = useAudioAnalyzer();
  const [audioData, setAudioData] = useState<{
    analyser: AnalyserNode;
    ctx: AudioContext;
  } | null>(null);
  const { frames, visualMode, setVisualMode } = useManifoldStore();

  const handleStart = useCallback(async () => {
    try {
      const data = await startMic();
      setAudioData(data);
    } catch (err) {
      console.error("Microphone access denied", err);
    }
  }, [startMic]);

  useAudioLoop(audioData?.analyser || null, audioData?.ctx || null);

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-0 overflow-hidden">
      {!audioData ? (
        <div className="flex flex-col items-center gap-6 z-10">
          <h1 className="text-xl font-light tracking-[0.3em] uppercase opacity-80">
            Spectral Manifold
          </h1>
          <button
            onClick={handleStart}
            className="px-10 py-5 border border-white/10 hover:border-white/40 hover:bg-white/5 transition-all uppercase tracking-[0.2em] text-[10px]"
          >
            ● Initialize Signal Input
          </button>
        </div>
      ) : (
        // This relative container is the key. It must be w-full h-full to host the 3D scene.
        <div className="relative w-full h-screen flex flex-col items-center justify-center">
          {/* 1. The Stage */}
          <div className="w-full h-full z-0">
            {visualMode === "GRAPH" && <SpectrumGraph />}
            {visualMode === "SPECTRAL GALAXY" && <GalaxyMode />}
            {visualMode === "PUPPET" && <DanceMode />}
            {visualMode === "THREE_BASE" && <ThreeDanceMode />}
            {visualMode === "SOLDIER" && (
              <ThreeModelPerformer modelUrl="https://threejs.org/examples/models/gltf/Soldier.glb" />
            )}
            {/* {visualMode === "TORSO" && <TorsoPerformer />} */}
            {visualMode === "MULTIPLE" && <MultipleSoldierPerformer />}
            {visualMode === "KINECT" && <KinectPerformer />}
            {visualMode === "MD2_CHARACTER" && <MD2CharacterPerformer />}
            {visualMode === "WEBCAM_HEAD" && <WebcamMorphPerformer />}
          </div>

          {/* 2. Overlays */}
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between p-10 z-10">
            <div className="w-full pointer-events-auto">
              <SignalHUD />
            </div>

            <div className="flex flex-wrap justify-center gap-2 p-2 bg-black/40 backdrop-blur-md rounded-lg border border-white/5 pointer-events-auto">
              {(
                [
                  "SPECTRAL GALAXY",
                  "GRAPH",
                  "PUPPET",
                  "THREE_BASE",
                  "SOLDIER",
                  // "TORSO",
                  "MULTIPLE",
                  "KINECT",
                  "MD2_CHARACTER",
                  "WEBCAM_HEAD",
                ] as VisualMode[]
              ).map((m) => (
                <button
                  key={m}
                  onClick={() => setVisualMode(m)}
                  className={`px-3 py-1 text-[8px] uppercase tracking-tighter border transition-all ${
                    visualMode === m
                      ? "border-white text-white"
                      : "border-white/10 text-white/30"
                  }`}
                >
                  {m.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
