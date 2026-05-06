"use client";

import { useManifoldStore } from "@/entities/manifold/model/store";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

let ktx2LoaderInstance: KTX2Loader | null = null;

export const WebcamMorphPerformer = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);

  const isMounted = useRef(true);
  const isAiBusy = useRef(false);
  const blendshapeTargets = useRef<Record<string, number>>({});

  const headPosition = useRef(new THREE.Vector3());
  const headRotation = useRef(new THREE.Euler());

  useEffect(() => {
    isMounted.current = true;
    const currentContainer = containerRef.current;
    if (!currentContainer) return;
    currentContainer.innerHTML = "";

    // 1. Video Background
    const video = document.createElement("video");
    video.setAttribute("autoplay", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.className = "absolute top-0 left-0 w-full h-full object-cover z-0";
    video.style.transform = "scaleX(-1)";
    videoRef.current = video;
    video.style.opacity = "0";
    currentContainer.appendChild(video);

    // 2. Three.js Setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );
    camera.position.set(0, 0, 8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className =
      "absolute top-0 left-0 w-full h-full z-10 pointer-events-none";
    currentContainer.appendChild(renderer.domElement);

    if (!ktx2LoaderInstance) {
      ktx2LoaderInstance = new KTX2Loader()
        .setTranscoderPath(
          "https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/libs/basis/",
        )
        .detectSupport(renderer);
    }

    const loader = new GLTFLoader();
    loader.setKTX2Loader(ktx2LoaderInstance).setMeshoptDecoder(MeshoptDecoder);

    const snapshotCanvas = document.createElement("canvas");
    snapshotCanvas.width = 320;
    snapshotCanvas.height = 240;
    const ctx = snapshotCanvas.getContext("2d", { willReadFrequently: true });

    const headContainer = new THREE.Group();
    scene.add(headContainer);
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
        headContainer.add(gltf.scene);
        // PRESERVED: Your perfect alignment
        gltf.scene.scale.set(1.42, 1.42, 1.42);
        gltf.scene.position.y = -1.1;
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
          runningMode: "VIDEO", // Video mode is more stable for streams
          numFaces: 1,
        });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240 },
        });
        if (!isMounted.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
        video.style.opacity = "1";

        const runDetection = async () => {
          if (
            !isMounted.current ||
            !landmarkerRef.current ||
            !ctx ||
            isAiBusy.current
          ) {
            if (isMounted.current) requestAnimationFrame(runDetection);
            return;
          }

          if (video.readyState >= 2) {
            isAiBusy.current = true;

            // --- THE CONSOLE SILENCER ---
            const originalInfo = console.info;
            const originalWarn = console.warn;
            const originalLog = console.log;
            console.info = () => {};
            console.warn = () => {};
            console.log = () => {};

            try {
              const now = performance.now();
              ctx.drawImage(video, 0, 0, 320, 240);

              // Standard real-time detection
              const result = landmarkerRef.current.detectForVideo(
                snapshotCanvas,
                now,
              );

              if (result?.faceLandmarks?.[0] && headMesh) {
                result.faceBlendshapes[0].categories.forEach((shape) => {
                  const idx =
                    headMesh!.morphTargetDictionary?.[shape.categoryName];
                  if (idx !== undefined)
                    blendshapeTargets.current[shape.categoryName] = shape.score;
                });

                const landmarks = result.faceLandmarks[0];
                const nose = landmarks[1];
                const fhead = landmarks[10];
                const lEye = landmarks[33];
                const rEye = landmarks[263];
                const chin = landmarks[152];
                // head position
                // x for left-right
                // y for up-down (with a bit of extra lift)
                // z for depth (with an offset to keep it in front of the camera)
                headPosition.current.set(
                  (0.5 - nose.x) * 12,
                  (0.5 - nose.y) * 11 + 1.4,
                  (nose.z + 0.1) * 17,
                );
                const roll = Math.atan2(rEye.y - lEye.y, rEye.x - lEye.x);
                const pitch =
                  (Math.abs(fhead.y - nose.y) / Math.abs(nose.y - chin.y) - 1) *
                  1.25;
                headRotation.current.set(
                  pitch,
                  (rEye.z - lEye.z) * 6,
                  roll,
                  "XYZ",
                );
              }
            } catch (err) {
              // Silently ignore WASM hiccups
            } finally {
              // RESTORE CONSOLE
              console.info = originalInfo;
              console.warn = originalWarn;
              console.log = originalLog;

              // Hard sequential delay
              setTimeout(() => {
                isAiBusy.current = false;
                if (isMounted.current) requestAnimationFrame(runDetection);
              }, 250);
            }
          } else {
            requestAnimationFrame(runDetection);
          }
        };

        runDetection();
      } catch (e) {}
    };
    initAI();

    const timer = new THREE.Timer();
    let renderId: number;

    const render = (timestamp: number) => {
      const state = useManifoldStore.getState();
      const frame = state.frames[state.frames.length - 1];
      timer.update(timestamp);
      const delta = timer.getDelta();

      if (headMesh && headContainer) {
        const lerpFactor = Math.min(delta * 14, 1.0);

        Object.keys(blendshapeTargets.current).forEach((name) => {
          const idx = headMesh!.morphTargetDictionary?.[name];
          if (idx !== undefined) {
            headMesh!.morphTargetInfluences![idx] = THREE.MathUtils.lerp(
              headMesh!.morphTargetInfluences![idx],
              blendshapeTargets.current[name],
              lerpFactor,
            );
          }
        });

        headContainer.position.lerp(headPosition.current, lerpFactor * 0.7);
        headContainer.rotation.x +=
          (headRotation.current.x - headContainer.rotation.x) *
          (lerpFactor * 0.4);
        headContainer.rotation.y +=
          (headRotation.current.y - headContainer.rotation.y) *
          (lerpFactor * 0.4);
        headContainer.rotation.z +=
          (headRotation.current.z - headContainer.rotation.z) *
          (lerpFactor * 0.4);

        if (frame) {
          headContainer.scale.setScalar(
            1 + frame.energy * state.sensitivity * 0.35,
          );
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
      renderer.dispose();
      scene.clear();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-black relative overflow-hidden"
    />
  );
};
