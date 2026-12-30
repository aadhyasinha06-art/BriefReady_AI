import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRandom } from './genesisConfig';

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Living Quantum Plasma Nucleus
 * ────────────────────────────────────────────────────────────── */
const NUCLEUS_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vNoise;
  varying vec3 vLocalPos;

  float gyroid(vec3 p) {
    return dot(sin(p), cos(p.yzx));
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * gyroid(p);
      p = p * 1.92 + vec3(0.45, -0.35, 0.25);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 p = normal * (2.1 + uMorph * 1.15) + vec3(uTime * 0.48, -uTime * 0.34, uTime * 0.28);
    float n = fbm(p);
    float pulse = sin(uTime * 2.8 + length(position) * 4.0) * 0.035;
    float disp = (n * (0.14 + 0.16 * uMorph) + pulse) * (0.45 + 0.55 * uIntensity);

    vec3 displaced = position + normal * disp;
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vec4 mvPos = viewMatrix * worldPos;

    vLocalPos = displaced;
    vNoise = n;
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const NUCLEUS_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uMorph;
  uniform float uWireframe;
  uniform float uFlash;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vNoise;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
    float ridge = smoothstep(0.18, 0.72, abs(vNoise));
    float veins = pow(1.0 - clamp(abs(vNoise) * 2.6, 0.0, 1.0), 3.0);

    vec3 deep = vec3(0.02, 0.06, 0.19);
    vec3 cyan = vec3(0.0, 0.9, 1.0);
    vec3 violet = vec3(0.49, 0.30, 1.0);
    vec3 white = vec3(0.95, 0.99, 1.0);

    // Latitude scan pulse across the intelligence surface
    float scan = smoothstep(0.88, 1.0, sin(vLocalPos.y * 12.0 - uTime * 4.2));

    vec3 col = mix(deep, violet * 1.15, smoothstep(0.0, 0.8, ridge) * 0.65);
    col += cyan * veins * (0.95 + 0.55 * uIntensity);
    col += mix(cyan, violet, 0.35 + 0.35 * sin(uTime * 1.4 + uMorph * 3.0)) * fresnel * 1.95;
    col += white * (scan * 0.5 + pow(fresnel, 4.2) * 1.15 + uFlash * 0.9);
    col += cyan * uWireframe * 0.55;

    float alpha = clamp(0.62 + fresnel * 0.38 + veins * 0.25, 0.0, 1.0) * clamp(uIntensity * 1.15, 0.0, 1.0);
    gl_FragColor = vec4(col * (0.55 + 0.85 * uIntensity), alpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Synaptic Axons with Traveling Bioluminescent Pulses
 * ────────────────────────────────────────────────────────────── */
const AXON_VERT = /* glsl */ `
  attribute float aLineT;
  attribute float aSeed;
  varying float vLineT;
  varying float vSeed;
  void main() {
    vLineT = aLineT;
    vSeed = aSeed;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AXON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uWireframe;
  varying float vLineT;
  varying float vSeed;

  void main() {
    float speed = 1.65 + fract(vSeed * 13.37) * 1.8;
    float wave = sin((vLineT * 6.28318 * 1.5) - uTime * speed + vSeed * 25.0);
    float pulse = pow(max(0.0, wave), 6.0);
    float base = 0.20 + 0.16 * uWireframe;

    vec3 cyan = vec3(0.0, 0.9, 1.0);
    vec3 violet = vec3(0.55, 0.36, 1.0);
    vec3 white = vec3(0.95, 0.99, 1.0);

    vec3 col = mix(violet, cyan, fract(vSeed * 7.13));
    col = mix(col, white, pulse * 0.72);

    float alpha = (base + pulse * 0.88 * uIntensity) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Neural Node Sprites
 * ────────────────────────────────────────────────────────────── */
const NODE_VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uIntensity;
  varying float vSeed;
  varying float vPulse;
  void main() {
    vSeed = aSeed;
    vPulse = 0.6 + 0.4 * sin(uTime * 3.4 + aSeed * 31.4);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float size = (11.0 + fract(aSeed * 19.7) * 10.0) * (0.8 + 0.5 * vPulse) * (0.55 + 0.6 * uIntensity);
    gl_PointSize = clamp(size * uPixelRatio * (5.5 / max(-mvPos.z, 1.2)), 1.5, 28.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const NODE_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vSeed;
  varying float vPulse;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 7.5);
    float halo = exp(-d * 2.6) * 0.55;
    vec3 col = mix(vec3(0.0, 0.92, 1.0), vec3(0.62, 0.45, 1.0), fract(vSeed * 11.7));
    col = mix(col, vec3(1.0), core * 0.82);
    gl_FragColor = vec4(col, (core + halo) * vPulse * uOpacity);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Segmented Gyroscopic Hologram Ring
 * ────────────────────────────────────────────────────────────── */
const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSpeed;
  uniform float uPhase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float angle = atan(p.y, p.x + 1e-4);

    // Thin primary band + micro inner tick ring
    float mainBand = exp(-pow((r - 0.86) / 0.018, 2.0));
    float innerBand = exp(-pow((r - 0.77) / 0.008, 2.0)) * 0.55;

    // Rotating segmented energy arc
    float arc1 = smoothstep(-0.25, 0.88, sin(angle * 2.0 - uTime * uSpeed + uPhase));
    float arc2 = smoothstep(0.6, 0.98, sin(angle * 18.0 + uTime * uSpeed * 0.4));
    float comet = pow(max(0.0, sin(angle + uTime * uSpeed * 1.45 + uPhase)), 18.0);

    float intensity = mainBand * (0.28 + 0.85 * arc1 + comet * 1.65) + innerBand * (0.2 + 0.7 * arc2);
    vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(angle * 3.0 + uTime));
    col += vec3(0.95, 0.99, 1.0) * comet * mainBand * 1.25;

    float alpha = clamp(intensity, 0.0, 1.0) * uOpacity;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Volumetric Core Corona + Anamorphic Streak
 * ────────────────────────────────────────────────────────────── */
const CORONA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CORONA_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uSingularity;
  uniform float uFlash;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;

    float softHalo = exp(-d * d * 5.2) * (0.34 + 0.42 * uIntensity);
    float pinpoint = exp(-d * d * 120.0) * (0.5 + 1.9 * uSingularity + uFlash * 2.2);

    // Anamorphic sci-fi horizontal lens streak
    float hStreak = exp(-abs(p.y) * 58.0) * exp(-abs(p.x) * 2.65) * (0.28 + 0.95 * uSingularity + uFlash * 1.8);
    // Subtle vertical cross glint
    float vStreak = exp(-abs(p.x) * 78.0) * exp(-abs(p.y) * 5.2) * (0.12 + 0.55 * uSingularity);

    float shimmer = 0.92 + 0.08 * sin(uTime * 5.5 + atan(p.y, p.x + 1e-4) * 4.0);
    vec3 cyan = vec3(0.0, 0.92, 1.0);
    vec3 violet = vec3(0.49, 0.30, 1.0);
    vec3 white = vec3(0.96, 0.99, 1.0);

    vec3 col = mix(violet, cyan, smoothstep(0.65, 0.0, d)) * softHalo * shimmer;
    col += mix(cyan, white, 0.68) * (hStreak + vStreak);
    col += white * pinpoint;

    float alpha = clamp(softHalo * 0.78 + hStreak * 0.85 + vStreak * 0.6 + pinpoint, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function NeuralCore({ rigRef, quality, seed, pixelRatio }) {
  const rootRef = useRef();
  const nucleusRef = useRef();
  const emberRef = useRef();
  const poly1Ref = useRef();
  const poly2Ref = useRef();
  const poly3Ref = useRef();
  const synapticRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();
  const ring3Ref = useRef();
  const shardsRef = useRef();
  const coronaRef = useRef();

  // Seeded orbital inclinations so every session feels subtly alive & unique
  const orbitAngles = useMemo(() => {
    const rand = createSeededRandom(seed ^ 0xa53c);
    return {
      r1: [Math.PI * 0.36 + (rand() - 0.5) * 0.25, (rand() - 0.5) * 0.4, rand() * Math.PI],
      r2: [-Math.PI * 0.28 + (rand() - 0.5) * 0.25, Math.PI * 0.34, rand() * Math.PI],
      r3: [Math.PI * 0.49 + (rand() - 0.5) * 0.14, -Math.PI * 0.18, rand() * Math.PI],
    };
  }, [seed]);

  // Geometries & Shader Materials
  const resources = useMemo(() => {
    const rand = createSeededRandom(seed ^ 0x51f9);

    // 1. Nucleus
    const nucleusGeo = new THREE.IcosahedronGeometry(0.92, quality.nucleusDetail);
    const nucleusMat = new THREE.ShaderMaterial({
      vertexShader: NUCLEUS_VERT,
      fragmentShader: NUCLEUS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uIntensity: { value: 0 },
        uWireframe: { value: 0 },
        uFlash: { value: 0 },
      },
    });

    // 2. Polyhedral Morphing Exoskeletons
    const poly1Geo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1.42, 0));
    const poly2Geo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.94, 1));
    const poly3Geo = new THREE.EdgesGeometry(new THREE.DodecahedronGeometry(2.46, 0));

    const poly1Mat = new THREE.LineBasicMaterial({
      color: '#8ff6ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poly2Mat = new THREE.LineBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poly3Mat = new THREE.LineBasicMaterial({
      color: '#7c4dff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 3. Synaptic Neural Web (Fibonacci shells + nearest-neighbor axons)
    const nodeCount = quality.neuralNodes;
    const nodes = [];
    const nodePositions = new Float32Array(nodeCount * 3);
    const nodeSeeds = new Float32Array(nodeCount);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / (nodeCount - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i + (rand() - 0.5) * 0.25;
      const shellR = i % 3 === 0 ? 1.55 + rand() * 0.28 : 2.15 + rand() * 0.58;
      const nx = Math.cos(theta) * radiusAtY * shellR;
      const ny = y * shellR;
      const nz = Math.sin(theta) * radiusAtY * shellR;

      nodes.push(new THREE.Vector3(nx, ny, nz));
      nodePositions[i * 3] = nx;
      nodePositions[i * 3 + 1] = ny;
      nodePositions[i * 3 + 2] = nz;
      nodeSeeds[i] = rand();
    }

    const linkVerts = [];
    const linkT = [];
    const linkSeeds = [];
    const seen = new Set();

    for (let i = 0; i < nodeCount; i++) {
      const dists = [];
      for (let j = 0; j < nodeCount; j++) {
        if (i === j) continue;
        dists.push({ j, d: nodes[i].distanceToSquared(nodes[j]) });
      }
      dists.sort((a, b) => a.d - b.d);

      for (let k = 0; k < quality.neuralMaxLinks; k++) {
        const j = dists[k].j;
        if (dists[k].d > 2.35) continue;
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const s = rand();
        linkVerts.push(
          nodes[i].x, nodes[i].y, nodes[i].z,
          nodes[j].x, nodes[j].y, nodes[j].z
        );
        linkT.push(0, 1);
        linkSeeds.push(s, s);
      }
    }

    const axonGeo = new THREE.BufferGeometry();
    axonGeo.setAttribute('position', new THREE.Float32BufferAttribute(linkVerts, 3));
    axonGeo.setAttribute('aLineT', new THREE.Float32BufferAttribute(linkT, 1));
    axonGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(linkSeeds, 1));

    const axonMat = new THREE.ShaderMaterial({
      vertexShader: AXON_VERT,
      fragmentShader: AXON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uIntensity: { value: 0 },
        uWireframe: { value: 0 },
      },
    });

    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    nodeGeo.setAttribute('aSeed', new THREE.BufferAttribute(nodeSeeds, 1));

    const nodeMat = new THREE.ShaderMaterial({
      vertexShader: NODE_VERT,
      fragmentShader: NODE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uIntensity: { value: 0 },
        uOpacity: { value: 0 },
      },
    });

    // 4. Three Precision Hologram Gyro Rings (shader planes for infinite anti-aliasing)
    const ringPlaneGeo = new THREE.PlaneGeometry(1, 1);
    const makeRingMat = (colorA, colorB, speed, phase) =>
      new THREE.ShaderMaterial({
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uSpeed: { value: speed },
          uPhase: { value: phase },
          uColorA: { value: new THREE.Color(colorA) },
          uColorB: { value: new THREE.Color(colorB) },
        },
      });

    const ring1Mat = makeRingMat('#00e5ff', '#9be8ff', 1.15, 0.2);
    const ring2Mat = makeRingMat('#7c4dff', '#00e5ff', -0.92, 1.9);
    const ring3Mat = makeRingMat('#00e5ff', '#a78bfa', 0.68, 3.6);

    // 5. Floating Geometric Shards (InstancedMesh — single draw call!)
    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    shardGeo.scale(0.65, 1.85, 0.65);
    const shardMat = new THREE.MeshBasicMaterial({
      color: '#b8f4ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const shardData = Array.from({ length: quality.shardCount }, () => ({
      radius: 2.35 + rand() * 2.1,
      speed: (0.18 + rand() * 0.34) * (rand() > 0.5 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 1.45,
      yAmp: 0.4 + rand() * 1.1,
      scale: 0.55 + rand() * 1.1,
      spin: 0.6 + rand() * 1.8,
    }));

    // 6. Volumetric Corona + Anamorphic Lens Flare
    const coronaGeo = new THREE.PlaneGeometry(1, 1);
    const coronaMat = new THREE.ShaderMaterial({
      vertexShader: CORONA_VERT,
      fragmentShader: CORONA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uIntensity: { value: 0 },
        uSingularity: { value: 1 },
        uFlash: { value: 0 },
        uTime: { value: 0 },
      },
    });

    const emberGeo = new THREE.SphereGeometry(0.16, 16, 16);
    const emberMat = new THREE.MeshBasicMaterial({
      color: '#f4fbff',
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      nucleusGeo,
      nucleusMat,
      poly1Geo,
      poly2Geo,
      poly3Geo,
      poly1Mat,
      poly2Mat,
      poly3Mat,
      axonGeo,
      axonMat,
      nodeGeo,
      nodeMat,
      ringPlaneGeo,
      ring1Mat,
      ring2Mat,
      ring3Mat,
      shardGeo,
      shardMat,
      shardData,
      coronaGeo,
      coronaMat,
      emberGeo,
      emberMat,
      dummy: new THREE.Object3D(),
    };
  }, [quality, seed, pixelRatio]);

  // Explicit GPU resource disposal on unmount
  useEffect(() => {
    return () => {
      resources.nucleusGeo.dispose();
      resources.nucleusMat.dispose();
      resources.poly1Geo.dispose();
      resources.poly2Geo.dispose();
      resources.poly3Geo.dispose();
      resources.poly1Mat.dispose();
      resources.poly2Mat.dispose();
      resources.poly3Mat.dispose();
      resources.axonGeo.dispose();
      resources.axonMat.dispose();
      resources.nodeGeo.dispose();
      resources.nodeMat.dispose();
      resources.ringPlaneGeo.dispose();
      resources.ring1Mat.dispose();
      resources.ring2Mat.dispose();
      resources.ring3Mat.dispose();
      resources.shardGeo.dispose();
      resources.shardMat.dispose();
      resources.coronaGeo.dispose();
      resources.coronaMat.dispose();
      resources.emberGeo.dispose();
      resources.emberMat.dispose();
    };
  }, [resources]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const rig = rigRef.current;

    const coreOn = rig.coreIntensity;
    const morph = rig.morph;
    const split = rig.split; // Phase 8 orbital ring separation
    const wf = rig.wireframe;
    const flash = rig.flash;

    // Update shader uniforms
    resources.nucleusMat.uniforms.uTime.value = t;
    resources.nucleusMat.uniforms.uMorph.value = morph;
    resources.nucleusMat.uniforms.uIntensity.value = coreOn;
    resources.nucleusMat.uniforms.uWireframe.value = wf;
    resources.nucleusMat.uniforms.uFlash.value = flash;

    resources.axonMat.uniforms.uTime.value = t;
    resources.axonMat.uniforms.uOpacity.value = Math.min(1, coreOn * 0.95 + wf * 0.35);
    resources.axonMat.uniforms.uIntensity.value = coreOn;
    resources.axonMat.uniforms.uWireframe.value = wf;

    resources.nodeMat.uniforms.uTime.value = t;
    resources.nodeMat.uniforms.uIntensity.value = coreOn;
    resources.nodeMat.uniforms.uOpacity.value = Math.min(1, coreOn * 1.1);

    resources.ring1Mat.uniforms.uTime.value = t;
    resources.ring1Mat.uniforms.uOpacity.value = Math.min(0.95, coreOn * 0.9 + wf * 0.35) * (1 - split * 0.35);
    resources.ring2Mat.uniforms.uTime.value = t;
    resources.ring2Mat.uniforms.uOpacity.value = Math.min(0.9, coreOn * 0.85 + wf * 0.35) * (1 - split * 0.35);
    resources.ring3Mat.uniforms.uTime.value = t;
    resources.ring3Mat.uniforms.uOpacity.value = Math.min(0.82, coreOn * 0.78 + wf * 0.4) * (1 - split * 0.3);

    resources.coronaMat.uniforms.uIntensity.value = coreOn;
    resources.coronaMat.uniforms.uSingularity.value = rig.singularity;
    resources.coronaMat.uniforms.uFlash.value = flash;
    resources.coronaMat.uniforms.uTime.value = t;

    // Breathing singularity ember (shrinks/fades inside nucleus as core awakens)
    if (emberRef.current) {
      const emberScale = 0.25 + rig.singularity * 0.95 + flash * 1.6;
      emberRef.current.scale.setScalar(emberScale);
      resources.emberMat.opacity = Math.min(1, 0.25 + rig.singularity * 0.85 + coreOn * 0.4);
    }

    // Billboard corona directly toward active camera
    if (coronaRef.current) {
      coronaRef.current.quaternion.copy(state.camera.quaternion);
      const coronaSize = 5.4 + coreOn * 4.8 + rig.singularity * 2.2 + flash * 5.2;
      coronaRef.current.scale.set(coronaSize * 1.35, coronaSize * 0.95, 1);
    }

    // Overall core breathing scale & aggressive dimming behind brand reveal for crystal legibility
    if (rootRef.current) {
      const breathe = 1 + Math.sin(t * 1.65) * 0.018 * coreOn;
      const baseScale = Math.max(0.05, rig.coreScale * breathe);
      rootRef.current.scale.setScalar(baseScale);
      const dim = 1 - rig.logoReveal * 0.68;
      resources.nucleusMat.uniforms.uIntensity.value = coreOn * (1 - rig.logoReveal * 0.72);
      resources.coronaMat.uniforms.uIntensity.value = coreOn * (1 - rig.logoReveal * 0.78);
      resources.coronaMat.uniforms.uSingularity.value = rig.singularity * (1 - rig.logoReveal * 0.85);
      resources.coronaMat.uniforms.uFlash.value = flash * (1 - rig.logoReveal * 0.65);
      resources.axonMat.uniforms.uOpacity.value = Math.min(1, (coreOn * 0.95 + wf * 0.35) * dim);
      resources.nodeMat.uniforms.uOpacity.value = Math.min(1, coreOn * 1.1 * dim);
      resources.ring1Mat.uniforms.uOpacity.value = Math.min(0.95, coreOn * 0.9 + wf * 0.35) * (1 - split * 0.35) * (1 - rig.logoReveal * 0.55);
      resources.ring2Mat.uniforms.uOpacity.value = Math.min(0.9, coreOn * 0.85 + wf * 0.35) * (1 - split * 0.35) * (1 - rig.logoReveal * 0.55);
      resources.ring3Mat.uniforms.uOpacity.value = Math.min(0.82, coreOn * 0.78 + wf * 0.4) * (1 - split * 0.3) * (1 - rig.logoReveal * 0.48);
      resources.poly1Mat.opacity = Math.min(0.88, (coreOn * 0.62 + wf * 0.4) * dim);
      resources.poly2Mat.opacity = Math.min(0.75, (coreOn * 0.42 + wf * 0.52) * dim);
      resources.poly3Mat.opacity = Math.min(0.62, (coreOn * 0.28 + wf * 0.48) * dim);
      resources.shardMat.opacity = Math.min(0.85, coreOn * 0.72 * (1 - split * 0.45) * (1 - rig.logoReveal * 0.62));
    }

    // Nucleus rotation
    if (nucleusRef.current) {
      nucleusRef.current.rotation.y = t * 0.24;
      nucleusRef.current.rotation.x = Math.sin(t * 0.18) * 0.22;
      const ns = Math.max(0.02, Math.min(1.2, coreOn * 1.08 + morph * 0.14));
      nucleusRef.current.scale.setScalar(ns);
    }

    // Polyhedral exoskeleton counter-rotations & Event G morph expansion
    if (poly1Ref.current) {
      poly1Ref.current.rotation.set(t * 0.32, -t * 0.48, t * 0.18);
      poly1Ref.current.scale.setScalar(1 + morph * 0.22 + split * 1.8);
    }
    if (poly2Ref.current) {
      poly2Ref.current.rotation.set(-t * 0.22, t * 0.28, -t * 0.16);
      poly2Ref.current.scale.setScalar(1 + morph * 0.32 + wf * 0.45 + split * 2.5);
    }
    if (poly3Ref.current) {
      poly3Ref.current.rotation.set(t * 0.14, -t * 0.19, t * 0.24);
      poly3Ref.current.scale.setScalar(1 + morph * 0.4 + wf * 0.65 + split * 3.4);
    }

    // Synaptic neural web slow organic rotation
    if (synapticRef.current) {
      synapticRef.current.rotation.y = t * 0.13;
      synapticRef.current.rotation.z = Math.sin(t * 0.21) * 0.12;
      synapticRef.current.scale.setScalar(1 + morph * 0.16 + split * 2.2);
    }

    // Gyroscopic orbital rings expand & split open during Phase 8
    if (ring1Ref.current) {
      ring1Ref.current.rotation.set(orbitAngles.r1[0] + t * 0.24, orbitAngles.r1[1] - t * 0.18, orbitAngles.r1[2]);
      ring1Ref.current.scale.setScalar(4.85 + morph * 0.65 + split * 8.5);
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.set(orbitAngles.r2[0] - t * 0.19, orbitAngles.r2[1] + t * 0.28, orbitAngles.r2[2]);
      ring2Ref.current.scale.setScalar(5.85 + morph * 0.8 + split * 10.5);
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.set(orbitAngles.r3[0] + t * 0.12, orbitAngles.r3[1] - t * 0.14, orbitAngles.r3[2]);
      ring3Ref.current.scale.setScalar(6.9 + morph * 0.95 + wf * 0.9 + split * 12.8);
    }

    // Update InstancedMesh shards (zero garbage allocations)
    if (shardsRef.current) {
      const { dummy, shardData } = resources;
      for (let i = 0; i < shardData.length; i++) {
        const s = shardData[i];
        const a = t * s.speed + s.phase;
        const r = s.radius * (1 + morph * 0.28 + split * 2.6);
        dummy.position.set(
          Math.cos(a) * r,
          Math.sin(a * 1.4 + s.tilt) * s.yAmp * (1 + split * 1.8),
          Math.sin(a) * r * Math.cos(s.tilt)
        );
        dummy.rotation.set(t * s.spin, a, s.tilt);
        dummy.scale.setScalar(s.scale * (0.2 + coreOn * 0.85));
        dummy.updateMatrix();
        shardsRef.current.setMatrixAt(i, dummy.matrix);
      }
      shardsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Singularity ember (always born at center) */}
      <mesh ref={emberRef} geometry={resources.emberGeo} material={resources.emberMat} />

      {/* Volumetric corona & anamorphic lens flare */}
      <mesh ref={coronaRef} geometry={resources.coronaGeo} material={resources.coronaMat} renderOrder={4} />

      {/* Living quantum plasma nucleus */}
      <mesh ref={nucleusRef} geometry={resources.nucleusGeo} material={resources.nucleusMat} />

      {/* Layered morphing polyhedral exoskeletons */}
      <lineSegments ref={poly1Ref} geometry={resources.poly1Geo} material={resources.poly1Mat} />
      <lineSegments ref={poly2Ref} geometry={resources.poly2Geo} material={resources.poly2Mat} />
      <lineSegments ref={poly3Ref} geometry={resources.poly3Geo} material={resources.poly3Mat} />

      {/* Synaptic neural web: traveling light pulses + glowing nodes */}
      <group ref={synapticRef}>
        <lineSegments geometry={resources.axonGeo} material={resources.axonMat} />
        <points geometry={resources.nodeGeo} material={resources.nodeMat} />
      </group>

      {/* Precision gyroscopic holographic orbital rings */}
      <mesh ref={ring1Ref} geometry={resources.ringPlaneGeo} material={resources.ring1Mat} />
      <mesh ref={ring2Ref} geometry={resources.ringPlaneGeo} material={resources.ring2Mat} />
      <mesh ref={ring3Ref} geometry={resources.ringPlaneGeo} material={resources.ring3Mat} />

      {/* Floating crystalline fragments (single instanced draw call) */}
      <instancedMesh
        ref={shardsRef}
        args={[resources.shardGeo, resources.shardMat, quality.shardCount]}
      />
    </group>
  );
}
