"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";

export const ThreeDanceMode = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  const smoothEnergy = useRef(0);
  const smoothCentroid = useRef(0);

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

    const hemiLight = new THREE.HemisphereLight(0x00ffff, 0xff00ff, 2);
    scene.add(hemiLight);
    const point = new THREE.PointLight(0xffffff, 10, 100);
    point.position.set(10, 10, 10);
    scene.add(point);

    // --- THE GOLEM PARTS ---
    const nodes: THREE.Mesh[] = [];
    const sphereGeom = new THREE.SphereGeometry(0.5, 32, 32);

    // Indices: 0:Head, 1:Torso, 2:L_Hand, 3:R_Hand, 4:L_Foot, 5:R_Foot, 6:L_Eye, 7:R_Eye, 8:Hat
    for (let i = 0; i < 9; i++) {
      let geom: THREE.BufferGeometry = sphereGeom;
      let color = 0x00ff88;

      if (i === 8) {
        geom = new THREE.ConeGeometry(0.4, 1.2, 16); // The Hat
        color = 0xffaa00;
      }

      const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.2,
        metalness: 0.6,
      });
      const mesh = new THREE.Mesh(geom, mat);
      nodes.push(mesh);
      scene.add(mesh);
    }

    // Eye color
    nodes[6].material = new THREE.MeshStandardMaterial({ color: 0x111111 });
    nodes[7].material = new THREE.MeshStandardMaterial({ color: 0x111111 });

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.3,
    });
    const lineGeom = new THREE.BufferGeometry();
    const linePositions = new Float32Array(18 * 3);
    lineGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(linePositions, 3),
    );
    const skeleton = new THREE.LineSegments(lineGeom, lineMat);
    scene.add(skeleton);

    const grid = new THREE.GridHelper(50, 40, 0x333333, 0x111111);
    grid.position.y = -7;
    scene.add(grid);

    camera.position.set(0, 1, 15);

    const animate = () => {
      const state = useManifoldStore.getState();
      const f = state.frames[state.frames.length - 1];
      const time = Date.now() * 0.001;

      if (f) {
        const targetEnergy = f.energy * state.sensitivity;
        smoothEnergy.current += (targetEnergy - smoothEnergy.current) * 0.15;
        smoothCentroid.current += (f.centroid - smoothCentroid.current) * 0.1;

        const e = smoothEnergy.current;
        const c = smoothCentroid.current;
        const colorHue = (c / 6000) % 1;

        // 1. TORSO (Belly)
        const torsoY = -1.5 + Math.sin(time * 8) * e * 1.5;
        nodes[1].position.set(0, torsoY, 0);
        nodes[1].scale.set(1 + e * 0.8, 1 - e * 0.3, 1 + e * 0.8);

        // 2. HEAD (Now with limited Eye scaling)
        const headWobble = Math.cos(time * 6) * e * 2;
        nodes[0].position.set(headWobble, torsoY + 4 + e * 2, 0);
        nodes[0].scale.setScalar(0.9 + e * 0.5);

        // Clamped "Shocked" Eyes
        const eyeSize = 0.15 + f.mfcc[10] * 0.02; // Much subtler scaling
        const eyePopZ = 0.4 + e * 1.5; // Eyes move FORWARD instead of getting huge
        nodes[6].position.set(
          nodes[0].position.x - 0.3,
          nodes[0].position.y + 0.2,
          eyePopZ,
        );
        nodes[7].position.set(
          nodes[0].position.x + 0.3,
          nodes[0].position.y + 0.2,
          eyePopZ,
        );
        nodes[6].scale.setScalar(eyeSize);
        nodes[7].scale.setScalar(eyeSize);

        // 3. THE PARTY HAT
        nodes[8].position.set(
          nodes[0].position.x,
          nodes[0].position.y + 0.8,
          0,
        );
        nodes[8].rotation.z = Math.sin(time * 12) * e * 2;
        nodes[8].scale.setScalar(1 + f.energy * 0.5);

        // 4. NOODLE ARMS
        const armSpeed = time * 10;
        nodes[2].position.set(
          -3 - e * 4,
          torsoY + 2 + Math.sin(armSpeed) * 3 * e,
          1,
        );
        nodes[3].position.set(
          3 + e * 4,
          torsoY + 2 + Math.cos(armSpeed) * 3 * e,
          1,
        );

        // 5. FEET
        const walk = time * 12;
        nodes[4].position.set(
          -2,
          -6 + Math.abs(Math.sin(walk)) * 3 * e,
          Math.cos(walk) * 2,
        );
        nodes[5].position.set(
          2,
          -6 + Math.abs(Math.cos(walk)) * 3 * e,
          -Math.cos(walk) * 2,
        );

        // 6. CONNECT SKELETON
        const positions = lineGeom.attributes.position.array as Float32Array;
        const setLine = (
          index: number,
          p1: THREE.Vector3,
          p2: THREE.Vector3,
        ) => {
          const i = index * 6;
          positions[i] = p1.x;
          positions[i + 1] = p1.y;
          positions[i + 2] = p1.z;
          positions[i + 3] = p2.x;
          positions[i + 4] = p2.y;
          positions[i + 5] = p2.z;
        };
        setLine(0, nodes[0].position, nodes[1].position); // Neck
        setLine(1, nodes[1].position, nodes[2].position); // L-Arm
        setLine(2, nodes[1].position, nodes[3].position); // R-Arm
        setLine(3, nodes[1].position, nodes[4].position); // L-Leg
        setLine(4, nodes[1].position, nodes[5].position); // R-Leg
        setLine(5, nodes[0].position, nodes[8].position); // Hat
        lineGeom.attributes.position.needsUpdate = true;

        // 7. DYNAMIC GLOW
        nodes.forEach((n, idx) => {
          if (
            n.material instanceof THREE.MeshStandardMaterial &&
            idx !== 6 &&
            idx !== 7
          ) {
            n.material.color.setHSL(colorHue, 0.8, 0.5);
          }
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
      className="w-full h-full bg-black overflow-hidden"
    />
  );
};
