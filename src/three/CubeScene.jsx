// src/three/CubeScene.jsx
import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

function SpinningCube() {
  const meshRef = useRef();

  useFrame((_, delta) => {
    meshRef.current.rotation.x += delta * 0.6;
    meshRef.current.rotation.y += delta * 0.8;
  });

  return (
    <mesh ref={meshRef} scale={1.3}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#f59e0b" />
    </mesh>
  );
}

export default function CubeScene() {
  return (
    <Canvas camera={{ position: [0, 0, 4] }}>
      <color attach="background" args={["#0f172a"]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} />
      <SpinningCube />
      <OrbitControls enablePan={false} enableZoom={false} />
    </Canvas>
  );
}
