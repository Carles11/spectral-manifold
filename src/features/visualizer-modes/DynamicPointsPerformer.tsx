"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";

export const DynamicPointsPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const refs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    points: THREE.Points;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      1,
      10000,
    );
    camera.position.z = 250;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    containerRef.current.appendChild(renderer.domElement);

    // Create 10,000 points
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (let i = 0; i < 10000; i++) {
      vertices.push(THREE.MathUtils.randFloatSpread(2000)); // x
      vertices.push(THREE.MathUtils.randFloatSpread(2000)); // y
      vertices.push(THREE.MathUtils.randFloatSpread(2000)); // z
    }
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3),
    );

    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 3,
      blending: THREE.AdditiveBlending,
      transparent: true,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    refs.current = { renderer, scene, camera, points };

    const animate = () => {
      if (!refs.current) return;
      const { renderer, scene, camera, points } = refs.current;

      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];
      const energy = frame?.energy || 0;
      const centroid = frame?.centroid || 0;

      // Rotate based on music pitch
      points.rotation.y += 0.005 + centroid / 10000;
      points.rotation.x += 0.002;

      // Color Shift based on spectral data
      const hue = (centroid / 50) % 360;
      (points.material as THREE.PointsMaterial).color.setHSL(
        hue / 360,
        0.8,
        0.5,
      );

      // Pulse size with Energy
      (points.material as THREE.PointsMaterial).size =
        2 + energy * state.sensitivity * 5;

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };
    const animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full" />;
};
