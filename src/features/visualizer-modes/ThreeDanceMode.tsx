"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";

export const ThreeDanceMode = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = ""; // Clear any previous canvases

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

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
    scene.add(hemiLight);

    const nodes: THREE.Mesh[] = [];
    const geometry = new THREE.SphereGeometry(0.6, 32, 32);
    const material = new THREE.MeshPhongMaterial({ color: 0x0088ff });

    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(geometry, material.clone());
      nodes.push(mesh);
      scene.add(mesh);
    }

    const grid = new THREE.GridHelper(40, 40, 0x444444, 0x222222);
    grid.position.y = -5;
    scene.add(grid);

    camera.position.set(0, 2, 15);

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];

      if (f) {
        const energy = f.energy * state.sensitivity;
        const bounce = energy * 2;
        const hue = (f.centroid / 30) % 360;

        nodes[0].position.set(0, 4 + f.centroid / 1000 + bounce, 0);
        nodes[1].position.set(0, 1 + bounce, 0);
        const armX = 3 + f.mfcc[5] * 0.5;
        nodes[2].position.set(-armX, 2 + bounce, 1);
        nodes[3].position.set(armX, 2 + bounce, 1);
        const legX = 2 + f.mfcc[1] * 0.4;
        nodes[4].position.set(-legX, -4, 0);
        nodes[5].position.set(legX, -4, 0);

        nodes.forEach((n) =>
          (n.material as THREE.MeshPhongMaterial).color.setHSL(
            hue / 360,
            0.8,
            0.5,
          ),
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

      // --- THE NUCLEAR CLEANUP ---
      renderer.dispose();
      renderer.forceContextLoss(); // EXPLICITLY KILL THE GPU CONTEXT
      scene.clear();
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full" />;
};
