import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/**
 * Precision-choreographed camera rig for GENESIS.
 * Reads exclusively from mutable rigRef to maintain 60fps with zero React re-renders.
 */
export function CinematicCamera({ rigRef, pointerRef, quality, reducedMotion }) {
  const { camera } = useThree();
  const smoothPointer = useRef({ x: 0, y: 0 });
  const targetLook = useRef({ x: 0, y: 0, z: 0 });

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const rig = rigRef.current;
    const pointer = pointerRef.current;

    // Silky damped pointer parallax
    const parallaxScale = reducedMotion ? 0.12 : 0.72;
    smoothPointer.current.x += (pointer.x * parallaxScale - smoothPointer.current.x) * 0.045;
    smoothPointer.current.y += (pointer.y * parallaxScale - smoothPointer.current.y) * 0.045;

    // Subtle organic handheld cinema drift
    const driftAmt = reducedMotion ? 0.02 : 0.16;
    const driftX = Math.sin(t * 0.42) * driftAmt + Math.cos(t * 0.19) * (driftAmt * 0.5);
    const driftY = Math.cos(t * 0.34) * (driftAmt * 0.75) + Math.sin(t * 0.23) * (driftAmt * 0.4);

    // Controlled micro-shake during explosive events (Event A / B / F)
    const shakeAmp = reducedMotion ? 0 : rig.shake * 0.18;
    const shakeX = shakeAmp > 0.001 ? Math.sin(t * 67.3) * shakeAmp : 0;
    const shakeY = shakeAmp > 0.001 ? Math.cos(t * 79.1) * shakeAmp : 0;

    // Scale base distance for responsive framing
    const baseRatio = quality.cameraBaseZ / 8.6;
    const desiredZ = rig.cameraZ * (rig.phase === 7 ? 1 : baseRatio);

    camera.position.set(
      rig.cameraX + smoothPointer.current.x + driftX + shakeX,
      rig.cameraY + smoothPointer.current.y * 0.65 + driftY + shakeY,
      desiredZ
    );

    // Dynamic cinema roll during tunnel / intelligence arcs
    const desiredRoll = (reducedMotion ? 0 : rig.cameraRoll) - smoothPointer.current.x * 0.022;
    camera.rotation.z = desiredRoll;

    // Look gently offset opposite pointer for tactile depth
    targetLook.current.x += (rig.lookX - smoothPointer.current.x * 0.12 - targetLook.current.x) * 0.08;
    targetLook.current.y += (rig.lookY - smoothPointer.current.y * 0.08 - targetLook.current.y) * 0.08;
    camera.lookAt(targetLook.current.x, targetLook.current.y, 0);

    // Apply subtle roll after lookAt (since lookAt resets rotation)
    camera.rotateZ(desiredRoll);

    // Dynamic FOV warp during Event D tunnel & Phase 8 flythrough
    const targetFov = quality.cameraFov + (reducedMotion ? 0 : rig.fovOffset);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * 0.14;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
