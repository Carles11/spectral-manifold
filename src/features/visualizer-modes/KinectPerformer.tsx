"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { useEffect, useRef } from "react";
import * as THREE from "three";

export const KinectPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const video = document.createElement("video");
    video.src = "https://threejs.org/examples/textures/kinect.webm";
    video.loop = true;
    video.muted = true;
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.play();
    videoRef.current = video;

    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.minFilter = THREE.NearestFilter;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      1,
      10000,
    );
    camera.position.set(0, 0, 1500);

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const width = 640,
      height = 480;
    const geometry = new THREE.BufferGeometry();
    const vertices = new Float32Array(width * height * 3);

    for (let i = 0, j = 0; i < width * height; i++, j += 3) {
      vertices[j] = i % width;
      vertices[j + 1] = Math.floor(i / width);
      vertices[j + 2] = 0;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: videoTexture },
        width: { value: width },
        height: { value: height },
        nearClipping: { value: 850 },
        farClipping: { value: 4000 },
        pointSize: { value: 2.0 },
        zOffset: { value: 1000 },
        audioBoost: { value: 0.0 },
      },
      vertexShader: `
        uniform sampler2D map;
        uniform float width;
        uniform float height;
        uniform float nearClipping;
        uniform float farClipping;
        uniform float pointSize;
        uniform float zOffset;
        uniform float audioBoost;
        varying vec2 vUv;

        void main() {
          vUv = vec2(position.x / width, position.y / height);
          vec4 color = texture2D(map, vUv);
          
          float depth = (color.r + color.g + color.b) / 3.0;
          float z = (1.0 - depth) * (farClipping - nearClipping) + nearClipping;

          // Vibration only happens when there is audio energy
          float vibration = audioBoost * 350.0; 

          vec3 newPosition = vec3(
            (position.x - width / 2.0) * (z - zOffset) * 0.0021,
            (position.y - height / 2.0) * (z - zOffset) * 0.0021, 
            -z + vibration
          );

          // Points physically shrink to almost zero when music stops
          gl_PointSize = (pointSize * 0.5) + (audioBoost * 6.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        uniform float audioBoost;
        varying vec2 vUv;

        void main() {
          vec4 color = texture2D(map, vUv);
          
          // Noise floor: If audio is very low, discard the pixel entirely
          if (color.r < 0.05 || audioBoost < 0.01) discard; 
          
          // Opacity is now tied to the music energy
          float alpha = clamp(audioBoost * 2.0, 0.0, 1.0);
          
          // Color gets more intense/white with more energy
          vec3 baseColor = vec3(0.0, color.g * 1.5, color.b * 1.8);
          vec3 peakColor = vec3(audioBoost * 0.5, 1.0, 1.0);
          
          gl_FragColor = vec4(mix(baseColor, peakColor, audioBoost * 0.5), alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Points(geometry, material);
    scene.add(mesh);

    const animate = () => {
      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];

      if (frame) {
        // We apply a slight threshold to make the "cutoff" feel sharper
        const rawEnergy = frame.energy * state.sensitivity;
        material.uniforms.audioBoost.value = rawEnergy > 0.05 ? rawEnergy : 0;
      } else {
        material.uniforms.audioBoost.value = 0;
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
