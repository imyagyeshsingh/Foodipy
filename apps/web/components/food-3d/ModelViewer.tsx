"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AlertCircle, RotateCcw, Box, Eye } from "lucide-react";

interface ModelViewerProps {
  modelUrl: string;
  fallbackImageUrl?: string;
  dishName: string;
}

export default function ModelViewer({
  modelUrl,
  fallbackImageUrl,
  dishName,
}: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [userInteracting, setUserInteracting] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !modelUrl) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId: number;

    try {
      // Scene
      const scene = new THREE.Scene();

      // Camera
      const camera = new THREE.PerspectiveCamera(
        45,
        container.clientWidth / container.clientHeight,
        0.1,
        1000
      );
      camera.position.set(0, 1.2, 2.8);

      // Renderer
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      // Clear container and append canvas
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Controls
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
      controls.enableZoom = true;
      controls.minDistance = 1.2;
      controls.maxDistance = 5.0;
      controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't flip under the plate

      controls.addEventListener("start", () => setUserInteracting(true));
      controls.addEventListener("end", () => {
        setTimeout(() => setUserInteracting(false), 2000);
      });

      // Culinary Warm Lighting
      const ambientLight = new THREE.AmbientLight(0xfff6e5, 1.4);
      scene.add(ambientLight);

      const mainLight = new THREE.DirectionalLight(0xffffff, 2.0);
      mainLight.position.set(3, 5, 4);
      mainLight.castShadow = true;
      scene.add(mainLight);

      const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.2);
      rimLight.position.set(-3, 2, -3);
      scene.add(rimLight);

      // Subtle contact shadow plate
      const shadowPlaneGeo = new THREE.PlaneGeometry(3, 3);
      const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.25 });
      const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.5;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);

      // Load 3D GLB Model
      const loader = new GLTFLoader();
      let modelObject: THREE.Object3D | null = null;

      loader.load(
        modelUrl,
        (gltf) => {
          modelObject = gltf.scene;

          // Compute bounding box and center/scale model nicely
          const box = new THREE.Box3().setFromObject(modelObject);
          const size = new THREE.Vector3();
          box.getSize(size);
          const center = new THREE.Vector3();
          box.getCenter(center);

          // Center model at origin
          modelObject.position.x += -center.x;
          modelObject.position.y += -center.y;
          modelObject.position.z += -center.z;

          // Normalize size to ~1.4 units
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 0) {
            const scale = 1.3 / maxDim;
            modelObject.scale.set(scale, scale, scale);
          }

          modelObject.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });

          scene.add(modelObject);
          setLoading(false);
        },
        undefined,
        (error) => {
          console.warn("Failed to load 3D GLB model, falling back to static photo:", error);
          setLoadError(true);
          setLoading(false);
        }
      );

      // Animation Loop
      const animate = () => {
        animId = requestAnimationFrame(animate);

        // Slow gentle idle auto-spin when diner is not actively touching
        if (modelObject && !userInteracting) {
          modelObject.rotation.y += 0.005;
        }

        controls.update();
        if (renderer) renderer.render(scene, camera);
      };
      animate();

      // Resize listener
      const handleResize = () => {
        if (!container || !renderer) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
      };
      window.addEventListener("resize", handleResize);

      return () => {
        window.removeEventListener("resize", handleResize);
        cancelAnimationFrame(animId);
        controls.dispose();
        if (renderer) {
          renderer.dispose();
          if (container && renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch (err) {
      console.warn("WebGL initialization failed:", err);
      setLoadError(true);
      setLoading(false);
    }
  }, [modelUrl, userInteracting]);

  // Graceful Fallback to image if model fails or WebGL fails
  if (loadError) {
    return (
      <div className="relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden bg-[#F0F2EF] flex flex-col items-center justify-center border border-[#E3E0DE]">
        {fallbackImageUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fallbackImageUrl}
              alt={dishName}
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded-lg bg-[#5C5346]/85 backdrop-blur-md border border-white/10 flex items-center gap-2 text-xs text-white">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#D9EAD6]" />
              <span>3D model unavailable; displaying dish photo</span>
            </div>
          </>
        ) : (
          <div className="text-center p-6 text-[#5C5346]/60">
            <Box className="w-10 h-10 mx-auto mb-2 text-[#5C5346]/40" />
            <p className="text-xs">3D Preview unavailable</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-72 sm:h-84 rounded-2xl overflow-hidden bg-gradient-to-b from-[#FAFBF9] to-[#F0F2EF] border border-[#E3E0DE] shadow-sm">
      {/* Three.js Canvas Container */}
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Loading Spinner */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F0F2EF]/80 backdrop-blur-sm z-10">
          <div className="w-10 h-10 border-2 border-[#8C6057]/20 border-t-[#8C6057] rounded-full animate-spin mb-3" />
          <span className="text-xs text-[#5C5346] font-bold tracking-wide">
            Rendering 3D Dish...
          </span>
          <span className="text-[10px] text-[#5C5346]/60 mt-0.5">Drag to rotate &bull; Pinch to zoom</span>
        </div>
      )}

      {/* 3D Interaction Badge */}
      {!loading && (
        <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9EAD6] border border-[#D9EAD6] text-[#5C5346] text-[11px] font-bold shadow-sm">
          <Eye className="w-3.5 h-3.5 text-[#5C5346]" />
          <span>Interactive 3D Dish</span>
        </div>
      )}

      {/* Touch Interaction Helper */}
      {!loading && (
        <div className="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded-md bg-white/80 backdrop-blur-md text-[10px] text-[#5C5346] font-medium flex items-center gap-1 border border-[#E3E0DE] pointer-events-none shadow-sm">
          <RotateCcw className="w-3 h-3 text-[#8C6057] animate-pulse" />
          <span>Rotate &bull; Zoom</span>
        </div>
      )}
    </div>
  );
}
