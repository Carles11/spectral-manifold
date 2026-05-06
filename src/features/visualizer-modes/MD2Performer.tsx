"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MD2Loader } from "three/examples/jsm/loaders/MD2Loader.js";

interface MD2Geometry extends THREE.BufferGeometry {
  animations: THREE.AnimationClip[];
}

export const MD2CharacterPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      1,
      1000,
    );

    // Lowering the camera Y slightly to frame him higher
    camera.position.set(0, 120, 400);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const light = new THREE.DirectionalLight(0xffffff, 3);
    light.position.set(200, 450, 500);
    scene.add(light, new THREE.AmbientLight(0x404040, 1));
    scene.add(new THREE.GridHelper(500, 20, 0x444444, 0x222222));

    // REVERTED: Use Clock instead of Timer for easier delta management
    const clock = new THREE.Clock();
    let mixer: THREE.AnimationMixer;
    let character: THREE.Mesh;

    const loader = new MD2Loader();

    loader.load(
      "https://threejs.org/examples/models/md2/ogro/ogro.md2",
      (geometry: THREE.BufferGeometry) => {
        const md2Geo = geometry as MD2Geometry;

        const material = new THREE.MeshPhongMaterial({
          color: 0xff3300,
          specular: 0x111111,
          shininess: 50,
          flatShading: true,
        });

        character = new THREE.Mesh(md2Geo, material);
        character.scale.set(3, 3, 3);

        // POSITION FIX: Move him up on the Y axis to sit higher in the screen
        character.position.set(0, 100, 0);
        character.rotation.y = -Math.PI / 2;

        scene.add(character);

        mixer = new THREE.AnimationMixer(character);

        if (md2Geo.animations && md2Geo.animations.length > 1) {
          const action = mixer.clipAction(md2Geo.animations[1]);
          action.play();
        }
      },
    );

    const animate = () => {
      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];

      // Clock.getDelta() works automatically here
      const delta = clock.getDelta();

      if (character && frame) {
        const energy = frame.energy * state.sensitivity;

        const scaleBase = 3;
        const pulse = scaleBase + energy * 0.8;
        character.scale.set(pulse, pulse, pulse);

        if (mixer) {
          mixer.timeScale = 0.5 + energy * 2.5;
          mixer.update(delta);
        }

        if (energy > 0.8) {
          (character.material as THREE.MeshPhongMaterial).emissive.setHex(
            0xff0000,
          );
        } else {
          (character.material as THREE.MeshPhongMaterial).emissive.setHex(
            0x000000,
          );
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
      renderer.forceContextLoss();
      scene.clear();
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full bg-black" />;
};
