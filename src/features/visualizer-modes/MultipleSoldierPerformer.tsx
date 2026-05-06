"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const MultipleSoldierPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const phys3 = useRef({ velocityY: 0, posY: 0 });

  useEffect(() => {
    if (!canvasContainerRef.current) return;
    canvasContainerRef.current.innerHTML = "";

    const scene = new THREE.Scene();

    // Adjust FOV slightly for mobile to keep perspective tight
    const isMobile = window.innerWidth < 768;
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 42 : 35,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    canvasContainerRef.current.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2.5);
    directionalLight.position.set(5, 10, 7.5);
    scene.add(ambientLight, directionalLight);

    const grid = new THREE.GridHelper(50, 20, 0x333333, 0x111111);
    grid.position.y = -2;
    scene.add(grid);

    // Camera focused higher to keep the "Big" soldiers in frame
    camera.position.set(0, 4, isMobile ? 24 : 16);
    camera.lookAt(0, 5, 0);

    const clock = new THREE.Clock();
    interface Soldier {
      model: THREE.Group;
      mixer: THREE.AnimationMixer;
      actions: {
        idle: THREE.AnimationAction;
        run: THREE.AnimationAction;
        walk: THREE.AnimationAction;
      };
      headBone: THREE.Object3D | null;
    }
    const soldiers: Soldier[] = [];

    const loader = new GLTFLoader();
    loader.load(
      "https://threejs.org/examples/models/gltf/Soldier.glb",
      (gltf) => {
        const baseModel = gltf.scene;

        // Tighten spacing on mobile to keep the quad centered
        const spacing = window.innerWidth < 768 ? 6 : 9;

        for (let i = 0; i < 4; i++) {
          const clone = SkeletonUtils.clone(baseModel) as THREE.Group;
          const x = (i % 2 === 0 ? -1 : 1) * (spacing / 2);
          const z = (i < 2 ? 1 : -1) * (spacing / 2);

          clone.position.set(x, 2, z);
          clone.rotation.y = Math.PI;
          scene.add(clone);

          const mixer = new THREE.AnimationMixer(clone);
          const actions = {
            idle: mixer.clipAction(gltf.animations[0]),
            run: mixer.clipAction(gltf.animations[1]),
            walk: mixer.clipAction(gltf.animations[3]),
          };

          let headBone: THREE.Object3D | null = null;
          clone.traverse((child) => {
            if (
              (child as THREE.Bone).isBone &&
              child.name.toLowerCase().includes("head")
            )
              headBone = child;
          });

          Object.values(actions).forEach((a) => {
            a.play();
            a.setEffectiveWeight(0);
          });
          soldiers.push({ model: clone, mixer, actions, headBone });
        }
      },
    );

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];
      const delta = clock.getDelta();

      if (f && soldiers.length === 4) {
        const energy = f.energy * state.sensitivity;

        // RESPONSIVE SCALING LOGIC
        // Desktop/iPad (1024px+) -> 1.8
        // Small Mobile (<768px) -> ~2.2 to 2.4 to fill vertical space
        const screenFactor = window.innerWidth < 768 ? 2.3 : 1.8;
        const dynamicScale = screenFactor + energy * 0.3;

        const baseHeight = 2;

        soldiers.forEach((s, idx) => {
          s.model.scale.setScalar(dynamicScale);
          Object.values(s.actions).forEach((a) => a.setEffectiveWeight(0));

          if (idx === 0 || idx === 1) {
            s.actions.walk.setEffectiveWeight(1);
            s.mixer.timeScale = 0.6 + energy * 2.0;
            s.model.position.y = baseHeight;
          } else if (idx === 2) {
            s.actions.run.setEffectiveWeight(1);
            s.mixer.timeScale = 0.5 + energy * 2.5;
            s.model.position.y = baseHeight;
          } else if (idx === 3) {
            const p = phys3.current;
            if (energy > 0.88 && p.posY <= 0) p.velocityY = 0.15;
            p.posY += p.velocityY;
            p.velocityY -= 0.01;
            if (p.posY <= 0) {
              p.posY = 0;
              p.velocityY = 0;
            }
            s.model.position.y = baseHeight + p.posY;
            s.actions.idle.setEffectiveWeight(Math.max(0, 1 - energy * 2));
            s.actions.walk.setEffectiveWeight(
              energy < 0.5 ? energy * 2 : 1 - (energy - 0.5) * 2,
            );
            s.actions.run.setEffectiveWeight(Math.max(0, (energy - 0.5) * 2));
            s.mixer.timeScale = 0.8 + energy * 1.8;
            if (s.headBone) s.headBone.rotation.x = -0.2 + energy * 0.9;
          }
          s.mixer.update(delta);
        });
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
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-screen bg-black relative overflow-hidden"
    >
      <div ref={canvasContainerRef} className="w-full h-full" />
      {/* HUD moved up on mobile to avoid clashing with the bigger soldiers */}
      <div className="absolute top-20 md:top-48 left-6 text-[8px] text-cyan-500/40 uppercase tracking-[0.4em] font-mono select-none">
        Squad Protocol // Formation 05 // Active
      </div>
    </div>
  );
};
