"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const MultipleSoldierPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(5, 10, 7.5);
    scene.add(light, new THREE.AmbientLight(0x404040));
    scene.add(new THREE.GridHelper(40, 40, 0x444444, 0x222222));

    camera.position.set(0, 8, 20); // Higher and further back for the army view
    const clock = new THREE.Clock();

    const mixers: THREE.AnimationMixer[] = [];
    const soldiers: THREE.Object3D[] = [];

    const loader = new GLTFLoader();
    loader.load(
      "https://threejs.org/examples/models/gltf/Soldier.glb",
      (gltf) => {
        const baseModel = gltf.scene;
        const spacing = 5;

        // Create a 3x3 Grid
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const clone = SkeletonUtils.clone(baseModel);
            clone.position.set((i - 1) * spacing, 0, (j - 1) * spacing);
            clone.rotation.y = Math.PI;
            scene.add(clone);

            const mixer = new THREE.AnimationMixer(clone);
            const action = mixer.clipAction(gltf.animations[3]); // Walk
            action.play();

            mixers.push(mixer);
            soldiers.push(clone);
          }
        }
      },
    );

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];
      const delta = clock.getDelta();

      if (f && mixers.length > 0) {
        const energy = f.energy * state.sensitivity;

        mixers.forEach((mixer, index) => {
          // Map different MFCC bands to different soldiers for variety
          const bandValue = Math.abs(f.mfcc[index % 12] || 0);
          mixer.timeScale = 0.4 + energy * 1.2 + bandValue * 0.05;
          mixer.update(delta);
        });

        // Slight group pulse on the beat
        const groupScale = 1 + energy * 0.1;
        soldiers.forEach((s) =>
          s.scale.set(groupScale, groupScale, groupScale),
        );
      }

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };

    const animId = requestAnimationFrame(animate);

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
      renderer.forceContextLoss();
      scene.clear();
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full" />;
};
