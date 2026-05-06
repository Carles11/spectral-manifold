"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export const WebcamMorphPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);

  const isMounted = useRef(true);
  const isAiBusy = useRef(false);
  const lastAiTimestamp = useRef(-1);
  const blendshapeTargets = useRef<Record<string, number>>({});

  useEffect(() => {
    isMounted.current = true;
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );
    // SCALE FIX: Pulled back to 12 so the head is framed perfectly
    camera.position.set(0, 0, 12);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    const ktx2Loader = new KTX2Loader()
      .setTranscoderPath(
        "https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/libs/basis/",
      )
      .detectSupport(renderer);

    const loader = new GLTFLoader();
    loader.setKTX2Loader(ktx2Loader).setMeshoptDecoder(MeshoptDecoder);

    const video = document.createElement("video");
    video.setAttribute("autoplay", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    videoRef.current = video;

    const snapshotCanvas = document.createElement("canvas");
    snapshotCanvas.width = 320;
    snapshotCanvas.height = 240;
    const ctx = snapshotCanvas.getContext("2d", { willReadFrequently: true });

    let headMesh: THREE.Mesh | null = null;
    loader.load(
      "https://threejs.org/examples/models/gltf/facecap.glb",
      (gltf) => {
        gltf.scene.traverse((child) => {
          if (
            (child as THREE.Mesh).isMesh &&
            (child as THREE.Mesh).morphTargetInfluences
          ) {
            headMesh = child as THREE.Mesh;
            headMesh.material = new THREE.MeshNormalMaterial();
          }
        });
        // SCALE FIX: Using 1.0 scale to prevent the "giant head" issue
        gltf.scene.scale.set(1, 1, 1);
        gltf.scene.position.y = -1.5;
        scene.add(gltf.scene);
      },
    );

    const initAI = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm",
        );
        if (!isMounted.current) return;

        landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "GPU",
          },
          outputFaceBlendshapes: true,
          runningMode: "VIDEO",
          numFaces: 1,
        });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240 },
        });
        video.srcObject = stream;
        await video.play();

        const pulse = async () => {
          if (
            !isMounted.current ||
            !landmarkerRef.current ||
            !ctx ||
            isAiBusy.current
          ) {
            if (isMounted.current) requestAnimationFrame(pulse);
            return;
          }

          if (video.readyState >= 3 && video.videoWidth > 0) {
            isAiBusy.current = true;
            try {
              const now = performance.now();
              // MONOTONIC FIX: Never use a timestamp <= previous
              if (now > lastAiTimestamp.current) {
                ctx.drawImage(video, 0, 0, 320, 240);
                const result = landmarkerRef.current.detectForVideo(
                  snapshotCanvas,
                  now,
                );
                lastAiTimestamp.current = now;

                if (result?.faceBlendshapes?.[0] && headMesh) {
                  result.faceBlendshapes[0].categories.forEach((shape) => {
                    blendshapeTargets.current[shape.categoryName] = shape.score;
                  });
                }
              }
            } catch (err) {
              // Silently catch the _waitUntilIdle error to prevent console spam
            } finally {
              isAiBusy.current = false;
            }
          }

          // CONGESTION FIX: 300ms breathing room for the WASM thread
          await new Promise((resolve) => setTimeout(resolve, 300));

          if (isMounted.current) {
            requestAnimationFrame(pulse);
          }
        };

        pulse();
      } catch (e) {
        console.error("AI Initialization Error", e);
      }
    };
    initAI();

    // 2026 THREE.Timer Implementation
    const timer = new THREE.Timer();
    let renderId: number;

    const render = (timestamp: number) => {
      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];

      timer.update(timestamp);
      const delta = timer.getDelta();

      if (headMesh) {
        // Smoothly glide toward AI targets using Lerp
        // $v_{new} = v_{current} + (v_{target} - v_{current}) \times lerpFactor$
        const lerpFactor = Math.min(delta * 8, 1.0);

        Object.keys(blendshapeTargets.current).forEach((name) => {
          const idx = headMesh!.morphTargetDictionary?.[name];
          if (idx !== undefined) {
            const target = blendshapeTargets.current[name] || 0;
            const current = headMesh!.morphTargetInfluences![idx];
            headMesh!.morphTargetInfluences![idx] = THREE.MathUtils.lerp(
              current,
              target,
              lerpFactor,
            );
          }
        });

        if (frame) {
          const pulseScale = 1.0 + frame.energy * state.sensitivity * 0.3;
          headMesh.parent!.scale.setScalar(pulseScale);
        }
      }

      renderer.render(scene, camera);
      renderId = requestAnimationFrame(render);
    };
    renderId = requestAnimationFrame(render);

    return () => {
      isMounted.current = false;
      cancelAnimationFrame(renderId);
      if (video.srcObject)
        (video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      landmarkerRef.current?.close();
      ktx2Loader.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      scene.clear();
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full bg-black" />;
};
