"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const TorsoPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );

    // 1. Move camera further back (from 3 to 10) to see the full head
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    const spot = new THREE.SpotLight(0xffffff, 15);
    spot.position.set(5, 10, 10);
    scene.add(ambient, spot);

    let headMesh: THREE.Mesh | null = null;

    const loader = new GLTFLoader();
    loader.load(
      "https://threejs.org/examples/models/gltf/LeePerrySmith/LeePerrySmith.glb",
      (gltf) => {
        const model = gltf.scene;
        const mesh = model.children[0] as THREE.Mesh;

        mesh.material = new THREE.MeshPhongMaterial({
          color: 0x888888,
          specular: 0x111111,
          shininess: 50,
        });

        // 2. Reduce the model scale physically
        model.scale.set(0.6, 0.6, 0.6);
        model.position.y = 0; // Center it better in the frame

        scene.add(model);
        headMesh = mesh;
      },
    );

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];

      if (headMesh && f) {
        const energy = f.energy * state.sensitivity;
        const centroid = f.centroid;

        // Singing Effect
        if (headMesh.morphTargetInfluences) {
          // Subtle mouth movement (clamped to prevent distortion)
          headMesh.morphTargetInfluences[0] = Math.min(energy, 1.2);
        }

        // Head tilt reacts to pitch (Centroid)
        headMesh.rotation.y = centroid / 4000;
        headMesh.rotation.x = Math.sin(Date.now() * 0.0015) * 0.05;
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
