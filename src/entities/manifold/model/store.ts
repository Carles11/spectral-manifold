// src/entities/manifold/model/store.ts
import { ManifoldFrame } from "@/shared/lib/math/ManifoldEngine";
import { create } from "zustand";

export type VisualMode =
  | "GRAPH"
  | "SPECTRAL GALAXY"
  | "PUPPET"
  | "THREE_BASE"
  | "SOLDIER"
  // | "TORSO"
  | "MULTIPLE"
  | "CSG"
  | "DYNAMIC_POINTS"
  | "MD2_CHARACTER"
  | "KINECT"
  | "WEBCAM_HEAD";

interface ManifoldState {
  frames: ManifoldFrame[];
  visualMode: VisualMode;
  sensitivity: number;
  decay: number;

  // Actions
  addFrame: (frame: ManifoldFrame) => void;
  setVisualMode: (mode: VisualMode) => void;
  setParam: (key: "sensitivity" | "decay", value: number) => void;
}

export const useManifoldStore = create<ManifoldState>((set) => ({
  frames: [],
  visualMode: "SPECTRAL GALAXY",
  sensitivity: 1.8,
  decay: 0.7,

  addFrame: (frame) =>
    set((state) => {
      const newFrames = [...state.frames, frame];
      if (newFrames.length > 160) newFrames.shift();
      return { frames: newFrames };
    }),

  setVisualMode: (visualMode) => set({ visualMode }),
  setParam: (key, value) => set({ [key]: value } as Record<string, number>),
}));
