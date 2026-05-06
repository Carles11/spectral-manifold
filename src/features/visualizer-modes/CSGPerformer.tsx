"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";

export const CSGPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const refs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    evaluator: Evaluator;
    brushA: Brush;
    brushB: Brush;
    resultMesh: THREE.Mesh;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    containerRef.current.appendChild(renderer.domElement);

    const light = new THREE.DirectionalLight(0xffffff, 3);
    light.position.set(5, 5, 5);
    scene.add(light, new THREE.AmbientLight(0x404040));

    // 1. Create Brushes (The "Source" Shapes)
    const material = new THREE.MeshStandardMaterial({
      color: 0x0088ff,
      roughness: 0.1,
    });
    const brushA = new Brush(new THREE.BoxGeometry(3, 3, 3), material);
    const brushB = new Brush(new THREE.SphereGeometry(2.2, 32, 32), material);

    const evaluator = new Evaluator();
    const resultMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);

    scene.add(resultMesh);
    camera.position.set(0, 0, 10);

    refs.current = {
      renderer,
      scene,
      camera,
      evaluator,
      brushA,
      brushB,
      resultMesh,
    };

    const animate = () => {
      if (!refs.current) return;
      const { renderer, scene, camera, evaluator, brushA, brushB, resultMesh } =
        refs.current;

      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];
      const energy = frame?.energy || 0;
      const sens = state.sensitivity;

      // 2. Map Audio to Geometry Displacement
      // Energy moves the sphere in and out of the box
      brushB.position.set(
        Math.sin(Date.now() * 0.002) * (energy * sens * 2),
        0,
        0,
      );
      brushB.updateMatrixWorld();
      brushA.updateMatrixWorld();

      // 3. Perform CSG Operation (Substract Sphere from Box)
      const result = evaluator.evaluate(brushA, brushB, SUBTRACTION);
      resultMesh.geometry = result.geometry;
      resultMesh.material = result.material;

      // 4. Rotation based on Centroid
      resultMesh.rotation.y += 0.01;
      resultMesh.rotation.x = (frame?.centroid || 0) / 5000;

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
    };
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />
  );
};
