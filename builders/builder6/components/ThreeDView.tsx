
import React, { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { PerspectiveParams } from '../types';

interface ThreeDViewProps {
  paddedImageUrl: string | undefined | null;
  params: PerspectiveParams;
  setParams: React.Dispatch<React.SetStateAction<PerspectiveParams>>;
}

export const ThreeDView: React.FC<ThreeDViewProps> = ({ paddedImageUrl, params, setParams }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    isUserInteracting: false,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    lastPointerDown: { x: 0, y: 0, time: 0 },
  });

  const updateParamsFromCamera = useCallback((camera: THREE.PerspectiveCamera) => {
    const spherical = new THREE.Spherical().setFromVector3(camera.position);
    const newPitch = 90 - THREE.MathUtils.radToDeg(spherical.phi);
    const newYaw = -THREE.MathUtils.radToDeg(spherical.theta);
    const newRoll = THREE.MathUtils.radToDeg(camera.rotation.z);
    
    setParams(prevParams => ({
      pitch: newPitch,
      yaw: newYaw,
      distance: spherical.radius,
      roll: prevParams.roll, // Roll is not affected by orbit controls
    }));
  }, [setParams]);


  const handleControlsChange = useCallback(() => {
    stateRef.current.isUserInteracting = false;
    const { camera } = (mountRef.current as any).__three;
    updateParamsFromCamera(camera);
  }, [updateParamsFromCamera]);


  useEffect(() => {
    if (!mountRef.current) return;
    const currentMount = mountRef.current;
    
    // Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, currentMount.clientWidth / currentMount.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    currentMount.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 0.5;
    controls.maxDistance = 5;

    // Objects
    const planeGeometry = new THREE.PlaneGeometry(2, 2);
    const planeMaterial = new THREE.MeshBasicMaterial({ color: 0x555555, side: THREE.DoubleSide, transparent: true, opacity: 0.5 });
    const imagePlane = new THREE.Mesh(planeGeometry, planeMaterial);
    scene.add(imagePlane);
    
    const sphereGeometry = new THREE.SphereGeometry(2.5, 32, 16);
    const wireframe = new THREE.WireframeGeometry(sphereGeometry);
    const hemisphere = new THREE.LineSegments(wireframe, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 }));
    scene.add(hemisphere);
    
    const pointsMaterial = new THREE.PointsMaterial({ color: 0x888888, size: 0.05, transparent: true, opacity: 0.5 });
    const hemispherePoints = new THREE.Points(sphereGeometry, pointsMaterial);
    scene.add(hemispherePoints);
    
    const cameraHelperMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.3, 8),
        new THREE.MeshBasicMaterial({ color: 0x9333ea, wireframe: true })
    );
    scene.add(cameraHelperMesh);
    
    (currentMount as any).__three = { scene, camera, renderer, controls, hemispherePoints, cameraHelperMesh };

    controls.addEventListener('start', () => { stateRef.current.isUserInteracting = true; });
    controls.addEventListener('end', handleControlsChange);
    
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      controls.update();
      cameraHelperMesh.position.copy(camera.position);
      cameraHelperMesh.lookAt(scene.position);
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
        if (!currentMount) return;
        camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    }
    window.addEventListener('resize', handleResize);
    
    const handlePointerDown = (event: PointerEvent) => {
        stateRef.current.lastPointerDown.x = event.clientX;
        stateRef.current.lastPointerDown.y = event.clientY;
        stateRef.current.lastPointerDown.time = Date.now();
    }

    const handlePointerUp = (event: PointerEvent) => {
        const { lastPointerDown } = stateRef.current;
        const dx = event.clientX - lastPointerDown.x;
        const dy = event.clientY - lastPointerDown.y;
        const dt = Date.now() - lastPointerDown.time;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 10 && dt < 200) { // It's a click/tap
            const rect = renderer.domElement.getBoundingClientRect();
            stateRef.current.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            stateRef.current.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            
            stateRef.current.raycaster.setFromCamera(stateRef.current.pointer, camera);
            const intersects = stateRef.current.raycaster.intersectObject(hemispherePoints);
            
            if (intersects.length > 0) {
                const point = intersects[0].point;
                const distance = camera.position.length();
                camera.position.copy(point).setLength(distance);
                updateParamsFromCamera(camera);
            }
        }
    }
    
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      cancelAnimationFrame(animationFrameId);
      controls.removeEventListener('end', handleControlsChange);
      controls.dispose();
      renderer.dispose();
      currentMount.removeChild(renderer.domElement);
    };
  }, [handleControlsChange, updateParamsFromCamera]);


  useEffect(() => {
    if (!mountRef.current || !(mountRef.current as any).__three) return;
    const { scene } = (mountRef.current as any).__three;
    const imagePlane = scene.children.find(child => child instanceof THREE.Mesh && child.geometry.type === 'PlaneGeometry') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    
    if (imagePlane) {
      if (paddedImageUrl) {
        new THREE.TextureLoader().load(paddedImageUrl, (texture) => {
            const aspectRatio = texture.image.width / texture.image.height;
            const planeBaseSize = 1.8;
            imagePlane.scale.set(aspectRatio > 1 ? planeBaseSize : planeBaseSize * aspectRatio, aspectRatio > 1 ? planeBaseSize / aspectRatio : planeBaseSize, 1);
            imagePlane.material.map = texture;
            imagePlane.material.opacity = 1;
            imagePlane.material.needsUpdate = true;
        });
      } else {
        imagePlane.material.map = null;
        imagePlane.material.opacity = 0.5;
        imagePlane.scale.set(1,1,1);
        imagePlane.material.needsUpdate = true;
      }
    }
  }, [paddedImageUrl]);

  useEffect(() => {
    if (stateRef.current.isUserInteracting) return;
    if (!mountRef.current || !(mountRef.current as any).__three) return;

    const { camera, controls, scene } = (mountRef.current as any).__three;
    const { pitch, yaw, distance, roll } = params;

    const phi = THREE.MathUtils.degToRad(90 - pitch);
    const theta = THREE.MathUtils.degToRad(-yaw);

    camera.position.setFromSphericalCoords(distance, phi, theta);
    camera.lookAt(scene.position);
    camera.up.set(0, 1, 0); // Reset up vector before applying roll
    camera.up.applyAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(roll));
    
    controls.update();

  }, [params]);

  return (
    <div className="bg-[#1a2035] border border-gray-700/50 rounded-lg p-4 h-full flex flex-col min-h-[400px] lg:min-h-0">
      <h2 className="text-lg font-semibold text-blue-300 mb-4 px-2">3D 뷰 조정</h2>
      <div 
        ref={mountRef} 
        className="flex-grow bg-black rounded-md cursor-grab active:cursor-grabbing"
      >
      </div>
    </div>
  );
};
