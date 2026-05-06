"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type SoldierBehavior = "IDLE" | "WALK" | "RUN" | "NEURAL_DANCE";

export const ThreeModelPerformer = ({ modelUrl }: { modelUrl: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [behavior, setBehavior] = useState<SoldierBehavior>("NEURAL_DANCE");

  const smoothEnergy = useRef(0);
  const velocityY = useRef(0);
  const posY = useRef(0);

  const behaviorRef = useRef(behavior);
  useEffect(() => {
    behaviorRef.current = behavior;
  }, [behavior]);

  useEffect(() => {
    if (!canvasContainerRef.current) return;
    canvasContainerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );

    // --- RENDERER: Punchy & Raw ---
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    canvasContainerRef.current.appendChild(renderer.domElement);

    // --- LIGHTING: High Intensity Protocol ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    // Main Sunlight
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2.5);
    directionalLight.position.set(5, 10, 7.5);
    scene.add(directionalLight);

    // NEW: Ultra-high intensity Stage Light for the "Performer" colors
    const stageLight = new THREE.PointLight(0xffffff, 0, 100);
    stageLight.position.set(0, 5, 5);
    scene.add(stageLight);

    // Backlight for rim-lighting (makes him pop from background)
    const rimLight = new THREE.PointLight(0x00ffff, 0, 50);
    rimLight.position.set(0, 2, -5);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(20, 20, 0x444444, 0x222222);
    scene.add(grid);

    camera.position.set(0, 1.5, 5);
    const clock = new THREE.Clock();

    let mixer: THREE.AnimationMixer;
    let model: THREE.Group;
    let headBone: THREE.Object3D | null = null;
    let actions: THREE.AnimationAction[] = [];

    const loader = new GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      model = gltf.scene;
      model.rotation.y = Math.PI;
      scene.add(model);

      model.traverse((child) => {
        if (
          (child as THREE.Bone).isBone &&
          child.name.toLowerCase().includes("head")
        ) {
          headBone = child;
        }
      });

      mixer = new THREE.AnimationMixer(model);
      actions = gltf.animations.map((clip) => {
        const action = mixer.clipAction(clip);
        action.play();
        action.setEffectiveWeight(0);
        return action;
      });
    });

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];

      if (model && f && mixer) {
        const energy = f.energy * state.sensitivity;
        smoothEnergy.current += (energy - smoothEnergy.current) * 0.15;
        const e = smoothEnergy.current;
        const delta = clock.getDelta();
        const mode = behaviorRef.current;

        actions.forEach((a) => a.setEffectiveWeight(0));

        // --- PROTOCOL LOGIC ---
        if (mode === "NEURAL_DANCE") {
          // Jumping & Headbanging
          if (energy > 0.92 && posY.current <= 0) velocityY.current = 0.14;
          posY.current += velocityY.current;
          velocityY.current -= 0.01;
          if (posY.current <= 0) {
            posY.current = 0;
            velocityY.current = 0;
          }
          model.position.y = posY.current;

          // Blend Idle, Walk, Run
          if (actions[0]) actions[0].setEffectiveWeight(Math.max(0, 1 - e * 2));
          if (actions[3])
            actions[3].setEffectiveWeight(e < 0.5 ? e * 2 : 1 - (e - 0.5) * 2);
          if (actions[1])
            actions[1].setEffectiveWeight(Math.max(0, (e - 0.5) * 2));

          mixer.timeScale = 0.7 + e * 1.6;
          if (headBone) headBone.rotation.x = -0.2 + e * 0.9;

          // CRANKED LIGHTS: Multi-point colored strobe
          const hue = (f.centroid / 7000) % 1;
          stageLight.color.setHSL(hue, 1, 0.5);
          stageLight.intensity = 80 * e; // Massive boost

          rimLight.color.setHSL((hue + 0.5) % 1, 1, 0.5); // Complementary rim light
          rimLight.intensity = 40 * e;
        } else if (mode === "IDLE") {
          if (actions[0]) actions[0].setEffectiveWeight(1);
          mixer.timeScale = 0.4 + e * 1.2;
          if (headBone)
            headBone.rotation.y =
              Math.sin(Date.now() * 0.001) * 0.2 + (f.centroid - 2000) / 4000;
          model.position.set(0, 0, 0);
          stageLight.intensity = 0;
          rimLight.intensity = 0;
        } else {
          // Manual Walk/Run
          model.position.set(0, 0, 0);
          if (headBone) headBone.rotation.x = 0;
          stageLight.intensity = 0;
          rimLight.intensity = 0;
          mixer.timeScale = 0.5 + energy * 2;

          if (mode === "RUN" && actions[1]) actions[1].setEffectiveWeight(1);
          if (mode === "WALK" && actions[3]) actions[3].setEffectiveWeight(1);
        }

        model.scale.setScalar(1 + e * 0.15);
        mixer.update(delta);
      }

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    let animId = requestAnimationFrame(animate);

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animId);
      renderer.dispose();
      scene.clear();
    };
  }, [modelUrl]);

  return (
    <div
      ref={containerRef}
      className="w-full h-screen bg-black relative overflow-hidden"
    >
      <div ref={canvasContainerRef} className="w-full h-full" />

      {/* THE UPDATED 4-MODE BEHAVIOR RACK */}
      <div className="absolute top-48 left-6 z-[9999] flex flex-col gap-1 bg-zinc-950/90 p-3 rounded-lg border border-white/10 backdrop-blur-xl min-w-[150px] shadow-2xl">
        <div className="px-2 pb-2 text-[8px] text-zinc-500 uppercase tracking-[0.3em] font-bold border-b border-white/5 mb-2">
          Soldier Protocols
        </div>
        <button
          onClick={() => setBehavior("IDLE")}
          className={`px-3 py-1.5 rounded text-[9px] uppercase tracking-wider text-left transition-all ${behavior === "IDLE" ? "bg-white text-black font-bold" : "text-white/40 hover:text-white hover:bg-white/5"}`}
        >
          01. Idle State
        </button>
        <button
          onClick={() => setBehavior("WALK")}
          className={`px-3 py-1.5 rounded text-[9px] uppercase tracking-wider text-left transition-all ${behavior === "WALK" ? "bg-white text-black font-bold" : "text-white/40 hover:text-white hover:bg-white/5"}`}
        >
          02. Linear Walk
        </button>
        <button
          onClick={() => setBehavior("RUN")}
          className={`px-3 py-1.5 rounded text-[9px] uppercase tracking-wider text-left transition-all ${behavior === "RUN" ? "bg-white text-black font-bold" : "text-white/40 hover:text-white hover:bg-white/5"}`}
        >
          03. Velocity Run
        </button>
        <div className="my-1 border-t border-white/5" />
        <button
          onClick={() => setBehavior("NEURAL_DANCE")}
          className={`px-3 py-2 rounded text-[9px] uppercase tracking-wider text-left transition-all ${behavior === "NEURAL_DANCE" ? "bg-cyan-500 text-black font-bold shadow-[0_0_15px_rgba(6,182,212,0.3)]" : "text-white/40 hover:text-white hover:bg-white/5"}`}
        >
          04. Neural Dance
        </button>
      </div>
    </div>
  );
};
