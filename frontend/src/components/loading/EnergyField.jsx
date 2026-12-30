import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Atmospheric Deep Space Backdrop Dome
 * ────────────────────────────────────────────────────────────── */
const DOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOME_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uWireframe;
  uniform float uFlash;
  varying vec3 vWorldDir;

  void main() {
    float horizon = 1.0 - abs(vWorldDir.y);
    float centerGlow = pow(max(0.0, dot(vWorldDir, vec3(0.0, 0.0, -1.0))), 3.5);

    vec3 absVoid = vec3(0.006, 0.010, 0.028);
    vec3 midnight = vec3(0.014, 0.036, 0.095);
    vec3 deepNavy = vec3(0.028, 0.055, 0.145);
    vec3 cyanTint = vec3(0.0, 0.36, 0.48);
    vec3 violetTint = vec3(0.18, 0.09, 0.36);

    vec3 col = mix(absVoid, midnight, pow(horizon, 2.2) * (0.35 + 0.65 * uIntensity));
    col += mix(deepNavy, cyanTint, 0.42) * centerGlow * (0.15 + 0.65 * uIntensity);
    col += violetTint * pow(max(0.0, vWorldDir.x * 0.6 + vWorldDir.y * 0.3), 2.0) * 0.25 * uIntensity;
    col += vec3(0.02, 0.18, 0.28) * uWireframe * 0.55;
    col += vec3(0.32, 0.72, 0.92) * uFlash * 0.32;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Event B — Massive Expanding Shockwave Energy Ring
 * Chromatic cyan/violet plasma edge split evaluated analytically.
 * ────────────────────────────────────────────────────────────── */
const SHOCK_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCK_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float angle = atan(p.y, p.x + 1e-4);

    float wave = 0.012 * sin(angle * 12.0 + uTime * 8.0);
    float radius = uProgress * 0.94 + wave;
    float width = 0.03 + (1.0 - uProgress) * 0.04;

    // Chromatic edge split (cyan leading, violet trailing)
    float ringC = exp(-pow((r - (radius + 0.016)) / width, 2.0));
    float ringW = exp(-pow((r - radius) / (width * 0.55), 2.0));
    float ringV = exp(-pow((r - (radius - 0.022)) / (width * 1.25), 2.0));

    float fade = smoothstep(0.0, 0.08, uProgress) * (1.0 - smoothstep(0.68, 1.0, uProgress));
    vec3 col = vec3(0.0, 0.92, 1.0) * ringC * 1.15
             + vec3(0.95, 0.99, 1.0) * ringW * 1.3
             + vec3(0.52, 0.30, 1.0) * ringV * 0.95;

    float alpha = clamp((ringC * 0.75 + ringW * 0.95 + ringV * 0.65), 0.0, 1.0) * fade * uOpacity;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Event C — Holographic Wireframe Universe Lattice
 * Infinite perspective anti-aliased grid + traveling radial pulse.
 * ────────────────────────────────────────────────────────────── */
const GRID_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRID_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uDivisions;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 g = vWorldPos.xz * (uDivisions * 0.032);
    vec2 cell = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), vec2(0.001));
    float line = 1.0 - min(min(cell.x, cell.y), 1.0);

    float dist = length(vWorldPos.xz);
    float radialFade = smoothstep(32.0, 5.5, dist);
    float scanner = exp(-pow(abs(dist - mod(uTime * 11.0, 32.0)) / 1.4, 2.0));

    vec3 cyan = vec3(0.0, 0.88, 1.0);
    vec3 violet = vec3(0.50, 0.30, 1.0);
    vec3 col = mix(violet, cyan, 0.65 + 0.35 * sin(dist * 0.25 - uTime * 2.0));
    col += vec3(0.88, 0.98, 1.0) * scanner * 0.95;

    float alpha = (line * 0.68 + scanner * line * 1.1) * radialFade * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/* ──────────────────────────────────────────────────────────────
 * Custom GLSL: Volumetric God-Ray Light Shafts
 * ────────────────────────────────────────────────────────────── */
const RAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAY_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    float axial = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    float crossFade = pow(max(0.0, 1.0 - abs(vUv.x * 2.0 - 1.0)), 2.2);
    float shimmer = 0.78 + 0.22 * sin(uTime * 2.4 + vUv.y * 5.0);
    float alpha = axial * crossFade * shimmer * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function EnergyField({ rigRef, quality }) {
  const shock1Ref = useRef();
  const shock2Ref = useRef();
  const raysRef = useRef();

  const resources = useMemo(() => {
    const domeGeo = new THREE.SphereGeometry(62, 32, 24);
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: DOME_VERT,
      fragmentShader: DOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uIntensity: { value: 0 },
        uWireframe: { value: 0 },
        uFlash: { value: 0 },
      },
    });

    const shockGeo = new THREE.PlaneGeometry(1, 1);
    const makeShockMat = () =>
      new THREE.ShaderMaterial({
        vertexShader: SHOCK_VERT,
        fragmentShader: SHOCK_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
      });
    const shock1Mat = makeShockMat();
    const shock2Mat = makeShockMat();

    const gridGeo = new THREE.PlaneGeometry(76, 76, 1, 1);
    const gridMat = new THREE.ShaderMaterial({
      vertexShader: GRID_VERT,
      fragmentShader: GRID_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uDivisions: { value: quality.gridDivisions },
      },
    });

    const rayGeo = new THREE.PlaneGeometry(2.6, 14);
    rayGeo.translate(0, 7, 0);
    const makeRayMat = (color) =>
      new THREE.ShaderMaterial({
        vertexShader: RAY_VERT,
        fragmentShader: RAY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(color) },
        },
      });

    const rayMats = [
      makeRayMat('#00e5ff'),
      makeRayMat('#7c4dff'),
    ];

    const rayAngles = [0.22, 1.15, 2.08, 3.05, 4.12, 5.18];

    return {
      domeGeo,
      domeMat,
      shockGeo,
      shock1Mat,
      shock2Mat,
      gridGeo,
      gridMat,
      rayGeo,
      rayMats,
      rayAngles,
    };
  }, [quality.gridDivisions]);

  useEffect(() => {
    return () => {
      resources.domeGeo.dispose();
      resources.domeMat.dispose();
      resources.shockGeo.dispose();
      resources.shock1Mat.dispose();
      resources.shock2Mat.dispose();
      resources.gridGeo.dispose();
      resources.gridMat.dispose();
      resources.rayGeo.dispose();
      resources.rayMats.forEach((m) => m.dispose());
    };
  }, [resources]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const rig = rigRef.current;

    // Atmospheric dome
    resources.domeMat.uniforms.uIntensity.value = rig.coreIntensity;
    resources.domeMat.uniforms.uWireframe.value = rig.wireframe;
    resources.domeMat.uniforms.uFlash.value = rig.flash;

    // Shockwave Ring 1 (Event B — equatorial blast)
    if (shock1Ref.current) {
      const p1 = rig.ringWave;
      resources.shock1Mat.uniforms.uProgress.value = p1;
      resources.shock1Mat.uniforms.uOpacity.value = p1 > 0.005 ? 1.0 : 0.0;
      resources.shock1Mat.uniforms.uTime.value = t;
      shock1Ref.current.scale.setScalar(18.5);
    }

    // Shockwave Ring 2 (secondary echo during Event F brand reveal)
    if (shock2Ref.current) {
      const p2 = rig.revealWave;
      resources.shock2Mat.uniforms.uProgress.value = p2;
      resources.shock2Mat.uniforms.uOpacity.value = p2 > 0.005 ? 0.92 : 0.0;
      resources.shock2Mat.uniforms.uTime.value = t * 1.15;
      shock2Ref.current.scale.setScalar(22.0);
    }

    // Event C: Holographic wireframe universe planes
    resources.gridMat.uniforms.uTime.value = t;
    resources.gridMat.uniforms.uOpacity.value = Math.max(rig.wireframe * 0.65, rig.coreIntensity * 0.12);

    // Volumetric light shafts
    resources.rayMats.forEach((mat, i) => {
      mat.uniforms.uTime.value = t + i * 1.7;
      mat.uniforms.uOpacity.value = Math.min(0.24, rig.coreIntensity * 0.12 + rig.singularity * 0.08 + rig.flash * 0.18);
    });
    if (raysRef.current) {
      raysRef.current.rotation.z = t * 0.035;
    }
  });

  return (
    <group>
      {/* Atmospheric midnight-navy dome */}
      <mesh geometry={resources.domeGeo} material={resources.domeMat} />

      {/* Volumetric light shafts behind the core */}
      <group ref={raysRef} position={[0, 0, -1.8]}>
        {resources.rayAngles.map((angle, idx) => (
          <mesh
            key={angle}
            geometry={resources.rayGeo}
            material={resources.rayMats[idx % 2]}
            rotation={[0, 0, angle]}
          />
        ))}
      </group>

      {/* Event B: Primary tilted shockwave blast */}
      <mesh
        ref={shock1Ref}
        geometry={resources.shockGeo}
        material={resources.shock1Mat}
        rotation={[Math.PI * 0.42, -0.18, 0]}
      />

      {/* Event F: Secondary vertical pulse behind logo reveal */}
      <mesh
        ref={shock2Ref}
        geometry={resources.shockGeo}
        material={resources.shock2Mat}
        position={[0, 0, -0.5]}
      />

      {/* Event C: Holographic wireframe universe floor & ceiling lattice */}
      {quality.enableGrid && (
        <>
          <mesh
            geometry={resources.gridGeo}
            material={resources.gridMat}
            position={[0, -5.2, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
          <mesh
            geometry={resources.gridGeo}
            material={resources.gridMat}
            position={[0, 6.2, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        </>
      )}
    </group>
  );
}
