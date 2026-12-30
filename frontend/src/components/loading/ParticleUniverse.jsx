import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRandom } from './genesisConfig';

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Spatial Particle Universe
 * Handles birth expansion, Event A explosion, Event E convergence,
 * Event C wireframe crystallization, and Event D tunnel swirl — 100% on GPU!
 * ────────────────────────────────────────────────────────────── */
const UNIVERSE_VERT = /* glsl */ `
  attribute vec3 aDir;
  attribute float aSeed;
  attribute float aColorMix;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBirth;
  uniform float uBurst;
  uniform float uConverge;
  uniform float uTunnel;
  uniform float uWireframe;
  uniform float uOpacity;

  varying float vColorMix;
  varying float vAlpha;

  void main() {
    vColorMix = aColorMix;

    // Start collapsed inside the distant singularity point
    vec3 pos = position * mix(0.015, 1.0, uBirth);

    // Subtle organic orbital breathing
    float angle = uTime * (0.04 + fract(aSeed * 7.1) * 0.08) * (aSeed > 0.5 ? 1.0 : -1.0);
    float cs = cos(angle);
    float sn = sin(angle);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
    pos.y += sin(uTime * 0.55 + aSeed * 19.0) * 0.18 * uBirth;

    // EVENT A: Sudden radial explosion streaming toward camera
    float burstMask = 0.45 + 0.95 * fract(aSeed * 17.3);
    pos += aDir * (uBurst * 16.0 * burstMask);
    pos.z += uBurst * 11.5 * fract(aSeed * 9.7);

    // EVENT E: Vacuum convergence toward the neural core center
    float pull = uConverge * (0.76 + 0.16 * fract(aSeed * 13.7));
    pos = mix(pos, pos * 0.08, pull);

    // EVENT D & Phase 8: High-velocity spiral tunnel warp
    if (uTunnel > 0.001) {
      float zFlow = mod(position.z + uTime * 22.0 + aSeed * 40.0, 52.0) - 36.0;
      float tAngle = atan(position.y, position.x + 1e-4) + zFlow * 0.06 + uTime * 0.65;
      float tRad = 2.6 + fract(aSeed * 23.1) * 7.5;
      vec3 tunnelPos = vec3(cos(tAngle) * tRad, sin(tAngle) * tRad, zFlow);
      pos = mix(pos, tunnelPos, uTunnel);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 0.7);

    float twinkle = 0.68 + 0.32 * sin(uTime * 3.1 + aSeed * 41.2);
    float baseSize = 7.5 + fract(aSeed * 29.3) * 16.5;
    float boost = 1.0 + uBurst * 0.75 + uTunnel * 0.65 + uWireframe * 0.45 + uConverge * 0.5;
    gl_PointSize = clamp(baseSize * boost * uPixelRatio * (5.2 / dist), 1.0, 26.0);

    float nearFade = smoothstep(0.55, 2.4, -mvPos.z);
    float farFade = smoothstep(46.0, 12.0, -mvPos.z);
    vAlpha = uOpacity * twinkle * nearFade * farFade * (0.28 + 0.72 * uBirth);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const UNIVERSE_FRAG = /* glsl */ `
  uniform float uWireframe;
  varying float vColorMix;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 6.8);
    float glow = exp(-d * 2.4) * 0.52;

    vec3 cyan = vec3(0.0, 0.90, 1.0);
    vec3 ice = vec3(0.76, 0.96, 1.0);
    vec3 violet = vec3(0.50, 0.31, 1.0);

    vec3 col = vColorMix < 0.52
      ? mix(cyan, ice, vColorMix / 0.52)
      : mix(violet, cyan, (vColorMix - 0.52) / 0.48);

    col = mix(col, vec3(0.95, 0.99, 1.0), core * 0.6 + uWireframe * 0.25);

    gl_FragColor = vec4(col, (core + glow) * vAlpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Hyper-Velocity Neural Tunnel Light Streaks
 * Single LineSegments draw call — cinema speed-blur feel!
 * ────────────────────────────────────────────────────────────── */
const TUNNEL_VERT = /* glsl */ `
  attribute float aEnd;
  attribute float aSeed;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  varying float vEnd;
  varying float vSeed;

  void main() {
    vEnd = aEnd;
    vSeed = aSeed;

    float zBase = mod(position.z + uTime * (16.0 + uSpeed * 32.0 + fract(aSeed * 11.1) * 14.0), 58.0) - 44.0;
    float streakLen = (0.75 + uIntensity * 4.4) * (0.65 + fract(aSeed * 19.3) * 0.85);
    float z = zBase - aEnd * streakLen;

    float angle = atan(position.y, position.x) + uTime * 0.25 * (aSeed > 0.5 ? 1.0 : -1.0);
    float rad = length(position.xy);
    vec3 p = vec3(cos(angle) * rad, sin(angle) * rad, z);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const TUNNEL_FRAG = /* glsl */ `
  uniform float uIntensity;
  varying float vEnd;
  varying float vSeed;

  void main() {
    float headFade = 1.0 - vEnd;
    vec3 cyan = vec3(0.0, 0.92, 1.0);
    vec3 violet = vec3(0.52, 0.34, 1.0);
    vec3 white = vec3(0.95, 0.99, 1.0);
    vec3 col = mix(mix(violet, cyan, fract(vSeed * 5.7)), white, headFade * 0.6);
    float alpha = headFade * headFade * uIntensity * 0.85;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function ParticleUniverse({ rigRef, quality, seed, pixelRatio }) {
  const universeMatRef = useRef();
  const tunnelMatRef = useRef();

  const resources = useMemo(() => {
    const rand = createSeededRandom(seed ^ 0x91e1);

    // 1. Spatial Particle Universe
    const count = quality.universeParticles;
    const positions = new Float32Array(count * 3);
    const dirs = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const colorMix = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Blend deep sphere shell + wide galactic disk for immense spatial depth
      const isDisk = rand() < 0.42;
      const theta = rand() * Math.PI * 2;
      let x, y, z;

      if (isDisk) {
        const r = 2.2 + Math.pow(rand(), 0.72) * 20.0;
        x = Math.cos(theta) * r;
        y = (rand() - 0.5) * (0.8 + r * 0.16);
        z = Math.sin(theta) * r;
      } else {
        const u = rand() * 2 - 1;
        const r = 2.4 + Math.pow(rand(), 0.65) * 24.0;
        const sq = Math.sqrt(Math.max(0, 1 - u * u));
        x = Math.cos(theta) * sq * r;
        y = u * r * 0.78;
        z = Math.sin(theta) * sq * r;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const invLen = 1 / Math.max(0.001, Math.hypot(x, y, z));
      dirs[i * 3] = x * invLen;
      dirs[i * 3 + 1] = y * invLen;
      dirs[i * 3 + 2] = z * invLen;

      seeds[i] = rand();
      colorMix[i] = rand();
    }

    const universeGeo = new THREE.BufferGeometry();
    universeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    universeGeo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    universeGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    universeGeo.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

    const universeMat = new THREE.ShaderMaterial({
      vertexShader: UNIVERSE_VERT,
      fragmentShader: UNIVERSE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uBirth: { value: 0 },
        uBurst: { value: 0 },
        uConverge: { value: 0 },
        uTunnel: { value: 0 },
        uWireframe: { value: 0 },
        uOpacity: { value: 0.92 },
      },
    });

    // 2. Hyper-Velocity Neural Tunnel Streaks
    const streakCount = quality.tunnelParticles;
    const tPos = new Float32Array(streakCount * 2 * 3);
    const tEnd = new Float32Array(streakCount * 2);
    const tSeed = new Float32Array(streakCount * 2);

    for (let i = 0; i < streakCount; i++) {
      const angle = rand() * Math.PI * 2;
      const rad = 1.9 + Math.pow(rand(), 0.7) * 11.5;
      const z = (rand() - 0.5) * 58.0;
      const s = rand();

      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad;

      const idx = i * 6;
      tPos[idx] = x;
      tPos[idx + 1] = y;
      tPos[idx + 2] = z;
      tPos[idx + 3] = x;
      tPos[idx + 4] = y;
      tPos[idx + 5] = z;

      tEnd[i * 2] = 0;
      tEnd[i * 2 + 1] = 1;
      tSeed[i * 2] = s;
      tSeed[i * 2 + 1] = s;
    }

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
    tunnelGeo.setAttribute('aEnd', new THREE.BufferAttribute(tEnd, 1));
    tunnelGeo.setAttribute('aSeed', new THREE.BufferAttribute(tSeed, 1));

    const tunnelMat = new THREE.ShaderMaterial({
      vertexShader: TUNNEL_VERT,
      fragmentShader: TUNNEL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: 0 },
        uIntensity: { value: 0 },
      },
    });

    return { universeGeo, universeMat, tunnelGeo, tunnelMat };
  }, [quality, seed, pixelRatio]);

  useEffect(() => {
    universeMatRef.current = resources.universeMat;
    tunnelMatRef.current = resources.tunnelMat;
    return () => {
      resources.universeGeo.dispose();
      resources.universeMat.dispose();
      resources.tunnelGeo.dispose();
      resources.tunnelMat.dispose();
    };
  }, [resources]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const rig = rigRef.current;

    if (universeMatRef.current) {
      const u = universeMatRef.current.uniforms;
      u.uTime.value = t;
      u.uBirth.value = rig.birth;
      u.uBurst.value = rig.burst;
      u.uConverge.value = rig.converge;
      u.uTunnel.value = rig.tunnel;
      u.uWireframe.value = rig.wireframe;
      u.uOpacity.value = 0.88 + rig.flash * 0.12;
    }

    if (tunnelMatRef.current) {
      const u = tunnelMatRef.current.uniforms;
      u.uTime.value = t;
      u.uSpeed.value = rig.tunnel;
      u.uIntensity.value = Math.max(rig.tunnel, rig.burst * 0.65);
    }
  });

  return (
    <group>
      <points geometry={resources.universeGeo} material={resources.universeMat} frustumCulled={false} />
      <lineSegments geometry={resources.tunnelGeo} material={resources.tunnelMat} frustumCulled={false} />
    </group>
  );
}
