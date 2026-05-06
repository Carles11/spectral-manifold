"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const ThreeModelPerformer = ({ modelUrl }: { modelUrl: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(5, 10, 7.5);
    scene.add(ambientLight, directionalLight);
    scene.add(new THREE.GridHelper(20, 20, 0x444444, 0x222222));

    camera.position.set(0, 1, 4.5);
    const clock = new THREE.Clock();

    let mixer: THREE.AnimationMixer;
    let model: THREE.Group;
    let actions: THREE.AnimationAction[] = [];

    const loader = new GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      model = gltf.scene;
      model.rotation.y = Math.PI;
      scene.add(model);

      mixer = new THREE.AnimationMixer(model);
      actions = gltf.animations.map((clip) => mixer.clipAction(clip));
      if (actions[3]) actions[3].play();
    });

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];

      if (model && f) {
        const energy = f.energy * state.sensitivity;
        const scale = 1 + energy * 0.15;
        model.scale.set(scale, scale, scale);

        if (mixer) {
          mixer.timeScale = 0.5 + energy * 2;

          if (actions[1] && actions[3]) {
            const isHeavy = energy > 0.8;
            actions[1].enabled = isHeavy;
            actions[3].enabled = !isHeavy;
            if (isHeavy) {
              actions[1].play();
              actions[3].stop();
            } else {
              actions[3].play();
              actions[1].stop();
            }
          }
          mixer.update(clock.getDelta());
        }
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
      scene.clear();
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [modelUrl]);

  return <div ref={containerRef} className="w-full h-full" />;
};
