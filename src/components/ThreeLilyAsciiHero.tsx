"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { useScroll, useSpring } from "motion/react";

interface ThreeLilyAsciiHeroProps {
  scrollTargetRef: RefObject<HTMLElement | null>;
  onProgressChange?: (progress: number) => void;
}

interface FlowerRig {
  curve: THREE.CatmullRomCurve3;
  stemGeom: THREE.BufferGeometry;
  stemTotalIndices: number;
  headGroup: THREE.Group;
  calyxMesh: THREE.Mesh;
  outerTepals: THREE.Group[];
  innerTepals: THREE.Group[];
  stamenGroup: THREE.Group;
  leafGroups: { group: THREE.Group; t: number }[];
  bloomDelay: number;
  baseScale: number;
}

// Curated 17-step high-contrast botanical ASCII shading ramp (delicate edges -> deep cores)
const ASCII_RAMP = " .·,:;-~=+*ox#%@&";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function boostColorForLightCanvas(
  r: number,
  g: number,
  b: number
): [number, number, number] {
  const avg = (r + g + b) / 3;
  const sat = 1.52;
  const dark = 0.9;
  return [
    Math.max(0, Math.min(255, Math.round((avg + (r - avg) * sat) * dark))),
    Math.max(0, Math.min(255, Math.round((avg + (g - avg) * sat) * dark))),
    Math.max(0, Math.min(255, Math.round((avg + (b - avg) * sat) * dark))),
  ];
}

/**
 * Builds a tapered cylindrical stem along a CatmullRomCurve3 (thick at base, slender at tip).
 * Uses drawRange during growth so it NEVER squashes ("gepeng") vertically!
 */
function createTaperedStemGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments = 28,
  radialSegments = 8,
  baseRadius = 0.032,
  tipRadius = 0.015
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color("#255432");
  const tipCol = new THREE.Color("#4d8a59");
  const tmpCol = new THREE.Color();
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    const radius = baseRadius + (tipRadius - baseRadius) * t;
    tmpCol.copy(baseCol).lerp(tipCol, t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const vx = P.x + radius * (cos * N.x + sin * B.x);
      const vy = P.y + radius * (cos * N.y + sin * B.y);
      const vz = P.z + radius * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-detail realistic Oriental Lily tepal:
 * - Trumpet-shaped lower throat, graceful S-curve recurved tip
 * - Subtle organic ruffled edges & recessed central midrib
 * - Realistic speckled burgundy-rose lily freckles near the lower-middle throat
 */
function createRealisticTepalGeometry(
  length: number,
  maxWidth: number,
  colorThroat: THREE.Color,
  colorMid: THREE.Color,
  colorTip: THREE.Color,
  colorFreckle: THREE.Color
): THREE.BufferGeometry {
  const uSegs = 22;
  const vSegs = 10;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    // Narrow trumpet base -> lush broad mid-petal -> graceful pointed tip
    const width =
      (0.14 + 0.86 * Math.sin(Math.pow(u, 0.78) * Math.PI)) *
      maxWidth *
      (1 - Math.pow(u, 6));

    // S-curve: upright cupped trumpet near base, arching outward & gently curling back at tip
    const y = u * length;
    const recurveZ = Math.pow(u, 2.35) * length * 0.36;

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1; // -1..1
      const absV = Math.abs(v);
      const x = v * width;

      // Cupped cross-section + central midrib groove + gentle Oriental lily edge ruffle
      const cupZ = (1 - v * v) * maxWidth * 0.28 * (1 - u * 0.35);
      const midribGroove = Math.exp(-absV * absV * 24) * 0.016 * (1 - u * 0.5);
      const ruffleZ =
        Math.sin(u * Math.PI * 4.5) * 0.018 * absV * absV * Math.sin(u * Math.PI);

      positions.push(x, y, recurveZ - cupZ + midribGroove + ruffleZ);

      // Rich botanical color gradient: pale lime-cream throat -> vivid mid -> soft edge
      if (u < 0.24) {
        tmpColor.copy(colorThroat).lerp(colorMid, smoothstep(0, 0.24, u));
      } else if (u < 0.78) {
        tmpColor.copy(colorMid).lerp(colorTip, smoothstep(0.24, 0.78, u));
      } else {
        tmpColor.copy(colorTip).lerp(colorThroat, (u - 0.78) * 0.35);
      }

      // Soft brighter margin + deeper midrib vein
      if (absV > 0.78) {
        tmpColor.lerp(new THREE.Color("#fff7f9"), 0.22);
      } else if (absV < 0.14 && u > 0.12 && u < 0.85) {
        tmpColor.multiplyScalar(0.91);
      }

      // Organic speckled Oriental lily freckles near lower-mid throat
      if (u > 0.16 && u < 0.54 && absV < 0.55) {
        const hash = Math.sin(iu * 12.9898 + iv * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.84) {
          tmpColor.lerp(colorFreckle, 0.72);
        }
      }

      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Slender, gracefully arching 3D lanceolate lily leaf with V-fold midrib.
 */
function createRealisticLeafGeometry(
  length: number,
  maxWidth: number
): THREE.BufferGeometry {
  const uSegs = 14;
  const vSegs = 6;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color("#22522f");
  const midCol = new THREE.Color("#3b7c4a");
  const tipCol = new THREE.Color("#6ca976");
  const tmp = new THREE.Color();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const width = Math.sin(Math.pow(u, 0.72) * Math.PI) * maxWidth;
    const z = u * length;
    // Graceful upward arch then gentle droop so leaves NEVER poke upward into petals!
    const y =
      Math.sin(u * Math.PI * 0.72) * length * 0.22 - u * u * length * 0.26;

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const x = v * width;
      const vFold = Math.abs(v) * maxWidth * 0.22;
      positions.push(x, y + vFold, z);

      if (u < 0.5) {
        tmp.copy(baseCol).lerp(midCol, u * 2);
      } else {
        tmp.copy(midCol).lerp(tipCol, (u - 0.5) * 2);
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 7-Bloom Non-Clipping 3D Tiered Bouquet Layout:
 * Carefully separated across X, Y, and Z depth layers so NO petals ever intersect
 * and the entire bouquet stays framed cleanly inside the viewport!
 */
const BOUQUET_LAYOUT = [
  // 1. Front-Center Hero Soft Pink Lily (foreground tier)
  {
    tip: [0.0, 0.52, 0.68],
    base: [0.0, -1.65, 0.08],
    face: [1.12, 0.0],
    scale: 1.0,
    delay: 0.0,
    colors: ["#eaf0d2", "#f285a8", "#cc3b6a", "#7a1939"],
  },
  // 2. Back-Top Crown Crimson-Rose Lily (back tier, elevated cleanly)
  {
    tip: [0.04, 1.48, -0.32],
    base: [0.02, -1.65, -0.08],
    face: [0.95, -0.04],
    scale: 0.94,
    delay: 0.04,
    colors: ["#f4ead0", "#e65c7e", "#b02046", "#660e26"],
  },
  // 3. Mid-Left Orchid Magenta Lily (mid tier, well separated left)
  {
    tip: [-1.14, 0.88, 0.14],
    base: [-0.14, -1.65, 0.02],
    face: [1.02, -0.42],
    scale: 0.92,
    delay: 0.06,
    colors: ["#f1e8f0", "#e06eb3", "#a22a74", "#5c1140"],
  },
  // 4. Mid-Right Soft Blush-Pearl Lily (mid tier, well separated right)
  {
    tip: [1.14, 0.86, 0.14],
    base: [0.14, -1.65, 0.02],
    face: [1.02, 0.42],
    scale: 0.92,
    delay: 0.07,
    colors: ["#eef2d8", "#f6a2bc", "#c95078", "#75223d"],
  },
  // 5. Back-Left Coral-Peach Lily (back tier)
  {
    tip: [-0.88, 1.56, -0.44],
    base: [-0.1, -1.65, -0.06],
    face: [0.92, -0.32],
    scale: 0.84,
    delay: 0.1,
    colors: ["#f6efd2", "#f08c74", "#c44535", "#6e1d14"],
  },
  // 6. Back-Right Warm Buttercup-Gold Lily (back tier)
  {
    tip: [0.9, 1.54, -0.44],
    base: [0.1, -1.65, -0.06],
    face: [0.92, 0.32],
    scale: 0.84,
    delay: 0.11,
    colors: ["#f8f3d8", "#edb547", "#c4741a", "#6e3b08"],
  },
  // 7. Lower-Left Sakura Accent Lily (lower-mid tier, clear of center)
  {
    tip: [-0.94, 0.06, 0.42],
    base: [-0.12, -1.65, 0.08],
    face: [1.14, -0.36],
    scale: 0.8,
    delay: 0.13,
    colors: ["#f4edd8", "#f07c9a", "#b83358", "#69142c"],
  },
];

export function ThreeLilyAsciiHero({
  scrollTargetRef,
  onProgressChange,
}: ThreeLilyAsciiHeroProps) {
  const asciiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const webglContainerRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: scrollTargetRef,
    offset: ["start start", "end end"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 75,
    damping: 22,
    mass: 0.45,
  });

  const progressRef = useRef(0);

  const callbackRef = useRef(onProgressChange);
  callbackRef.current = onProgressChange;

  useEffect(() => {
    const unsub = smoothProgress.on("change", (val) => {
      progressRef.current = val;
      callbackRef.current?.(val);
    });
    return () => unsub();
  }, [smoothProgress]);

  useEffect(() => {
    const asciiCanvas = asciiCanvasRef.current;
    const container = webglContainerRef.current;
    if (!asciiCanvas || !container) return;

    const asciiCtx = asciiCanvas.getContext("2d");
    if (!asciiCtx) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    let asciiCols = 160;
    let asciiRows = 86;
    let cellW = 5.6;
    let cellH = 9.4;
    let fontSize = 9;
    let renderTarget = new THREE.WebGLRenderTarget(asciiCols, asciiRows, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    let pixelBuffer = new Uint8Array(asciiCols * asciiRows * 4);

    // Properly distanced camera so even the tallest crown lily stays 100% inside the frame!
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      50
    );
    camera.position.set(0, 0.36, 5.15);
    camera.lookAt(0, 0.24, 0);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc9e0cc, 1.2);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff8f3, 1.55);
    sunLight.position.set(-3.0, 5.2, 5.0);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xffd6e4, 0.8);
    rimLight.position.set(3.5, 2.2, 3.0);
    scene.add(rimLight);

    const bouquetRoot = new THREE.Group();
    scene.add(bouquetRoot);

    const disposables: { dispose: () => void }[] = [];
    const stemMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.02,
    });
    const calyxMat = new THREE.MeshStandardMaterial({
      color: 0x4b8756,
      roughness: 0.6,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const petalMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.5,
      side: THREE.DoubleSide,
    });
    const filamentMat = new THREE.MeshStandardMaterial({
      color: 0xe6edd0,
      roughness: 0.55,
    });
    const antherMat = new THREE.MeshStandardMaterial({
      color: 0xa84c22,
      roughness: 0.48,
    });
    disposables.push(
      stemMat,
      calyxMat,
      leafMat,
      petalMat,
      filamentMat,
      antherMat
    );

    const sharedLeafGeom = createRealisticLeafGeometry(0.76, 0.13);
    const sharedCalyxGeom = new THREE.ConeGeometry(0.065, 0.16, 8);
    const sharedAntherGeom = new THREE.CapsuleGeometry(0.022, 0.065, 5, 10);
    const sharedStigmaGeom = new THREE.SphereGeometry(0.026, 8, 8);
    disposables.push(
      sharedLeafGeom,
      sharedCalyxGeom,
      sharedAntherGeom,
      sharedStigmaGeom
    );

    const rigs: FlowerRig[] = [];

    BOUQUET_LAYOUT.forEach((cfg, idx) => {
      const basePos = new THREE.Vector3(...cfg.base);
      const tipPos = new THREE.Vector3(...cfg.tip);
      const midPos = basePos.clone().lerp(tipPos, 0.48);
      midPos.x *= 0.58;
      midPos.z *= 0.65;

      const curve = new THREE.CatmullRomCurve3([basePos, midPos, tipPos]);
      const stemGeom = createTaperedStemGeometry(curve, 28, 8, 0.032, 0.015);
      const stemTotalIndices = stemGeom.index ? stemGeom.index.count : 0;
      disposables.push(stemGeom);

      const stemMesh = new THREE.Mesh(stemGeom, stemMat);
      bouquetRoot.add(stemMesh);

      // Keep leaves strictly on the lower-to-mid stem (t = 0.12..0.54) so ZERO leaves ever poke through flower petals!
      const leafGroups: { group: THREE.Group; t: number }[] = [];
      for (let l = 0; l < 4; l++) {
        const t = 0.12 + (l / 4) * 0.42;
        const pos = curve.getPointAt(t);
        const leafWrap = new THREE.Group();
        leafWrap.position.copy(pos);
        leafWrap.rotation.y = idx * 1.15 + l * 2.39996;
        // Angle slightly outward/downward away from flower heads
        leafWrap.rotation.x = 0.14;

        const leafMesh = new THREE.Mesh(sharedLeafGeom, leafMat);
        leafMesh.scale.setScalar(0.92 - t * 0.3);
        leafWrap.add(leafMesh);
        bouquetRoot.add(leafWrap);
        leafGroups.push({ group: leafWrap, t });
      }

      // Flower head anchored seamlessly at the live tip of the growing stem
      const headGroup = new THREE.Group();
      headGroup.position.copy(tipPos);
      headGroup.rotation.x = cfg.face[0];
      headGroup.rotation.y = cfg.face[1];
      bouquetRoot.add(headGroup);

      // Green tapered calyx cup connecting stem into the flower throat (zero floating gap or flat straw top!)
      const calyxMesh = new THREE.Mesh(sharedCalyxGeom, calyxMat);
      calyxMesh.rotation.x = Math.PI;
      calyxMesh.position.y = -0.02;
      headGroup.add(calyxMesh);

      const cThroat = new THREE.Color(cfg.colors[0]);
      const cMid = new THREE.Color(cfg.colors[1]);
      const cTip = new THREE.Color(cfg.colors[2]);
      const cFreckle = new THREE.Color(cfg.colors[3]);

      const outerGeom = createRealisticTepalGeometry(
        0.74,
        0.2,
        cThroat,
        cMid,
        cTip,
        cFreckle
      );
      const innerGeom = createRealisticTepalGeometry(
        0.71,
        0.22,
        cThroat,
        cMid,
        cTip,
        cFreckle
      );
      disposables.push(outerGeom, innerGeom);

      const outerTepals: THREE.Group[] = [];
      const innerTepals: THREE.Group[] = [];

      for (let k = 0; k < 6; k++) {
        const isOuter = k % 2 === 0;
        const radialPivot = new THREE.Group();
        radialPivot.rotation.y = (k * Math.PI) / 3 + (idx % 2) * 0.16;

        const hinge = new THREE.Group();
        // Slight radial offset between inner & outer whorls eliminates petal Z-fighting/clipping
        hinge.position.y = isOuter ? 0.0 : 0.028;
        hinge.position.z = isOuter ? 0.022 : 0.0;
        hinge.add(new THREE.Mesh(isOuter ? outerGeom : innerGeom, petalMat));
        radialPivot.add(hinge);
        headGroup.add(radialPivot);

        if (isOuter) outerTepals.push(hinge);
        else innerTepals.push(hinge);
      }

      // 6 curving stamens + terracotta anthers + 3-lobed pistil stigma
      const stamenGroup = new THREE.Group();
      stamenGroup.position.y = 0.03;
      headGroup.add(stamenGroup);

      const pistilCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.01, 0.22, 0.01),
        new THREE.Vector3(0.02, 0.44, 0.02),
      ]);
      const pistilGeom = new THREE.TubeGeometry(pistilCurve, 10, 0.011, 6, false);
      disposables.push(pistilGeom);
      stamenGroup.add(new THREE.Mesh(pistilGeom, filamentMat));

      const stigma = new THREE.Mesh(sharedStigmaGeom, filamentMat);
      stigma.position.set(0.02, 0.45, 0.02);
      stamenGroup.add(stigma);

      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3 + Math.PI / 6;
        const stCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08),
          new THREE.Vector3(Math.cos(a) * 0.19, 0.4, Math.sin(a) * 0.19),
        ]);
        const filGeom = new THREE.TubeGeometry(stCurve, 10, 0.0075, 5, false);
        disposables.push(filGeom);
        stamenGroup.add(new THREE.Mesh(filGeom, filamentMat));

        const anther = new THREE.Mesh(sharedAntherGeom, antherMat);
        anther.position.set(Math.cos(a) * 0.19, 0.41, Math.sin(a) * 0.19);
        anther.rotation.z = 0.55;
        anther.rotation.y = a;
        stamenGroup.add(anther);
      }

      rigs.push({
        curve,
        stemGeom,
        stemTotalIndices,
        headGroup,
        calyxMesh,
        outerTepals,
        innerTepals,
        stamenGroup,
        leafGroups,
        bloomDelay: cfg.delay,
        baseScale: cfg.scale,
      });
    });

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    function onPointerMove(e: PointerEvent) {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    function handleResize() {
      if (!asciiCanvas || !asciiCtx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      asciiCanvas.width = Math.floor(w * dpr);
      asciiCanvas.height = Math.floor(h * dpr);
      asciiCanvas.style.width = `${w}px`;
      asciiCanvas.style.height = `${h}px`;
      asciiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = w < 640;
      fontSize = isMobile ? 6.8 : 7.6;
      cellW = isMobile ? 4.1 : 4.5;
      cellH = isMobile ? 6.8 : 7.5;
      asciiCols = Math.max(88, Math.min(280, Math.floor(w / cellW)));
      asciiRows = Math.max(56, Math.min(148, Math.floor(h / cellH)));

      renderTarget.dispose();
      renderTarget = new THREE.WebGLRenderTarget(asciiCols, asciiRows, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
      pixelBuffer = new Uint8Array(asciiCols * asciiRows * 4);
    }

    handleResize();
    window.addEventListener("resize", handleResize);

    const startMs = performance.now();
    let lastAsciiMs = 0;
    const tipScratch = new THREE.Vector3();

    function animate() {
      const now = performance.now();
      const t = (now - startMs) / 1000;
      const p = clamp01(progressRef.current);

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      // TRUE 0 -> 100% emergence: completely empty at scroll=0, then organically sprouts,
      // grows stems, unfurls leaves, forms buds, and blooms into full Oriental Lilies!
      const isEmerging = p > 0.012;
      bouquetRoot.visible = isEmerging;

      const baseBloom = smoothstep(0.46, 0.96, p);

      bouquetRoot.rotation.y =
        -0.16 + p * 0.34 + pointer.x * 0.2 + Math.sin(t * 0.55) * 0.04;
      bouquetRoot.rotation.x = pointer.y * 0.07;
      bouquetRoot.position.y = 0.14;

      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const stemDelay = rig.bloomDelay * 0.18;

        // Stem starts at 0 rings (nothing) and extrudes smoothly upward with scroll
        const stemProgress = smoothstep(0.015 + stemDelay, 0.48 + stemDelay, p);
        const ringIndices = 8 * 6;
        const totalRings = Math.floor(rig.stemTotalIndices / ringIndices);
        const activeRings = Math.floor(stemProgress * totalRings);
        rig.stemGeom.setDrawRange(0, activeRings * ringIndices);

        // Leaves unfurl from 0 ONLY after the growing stem tip passes their anchor
        for (let l = 0; l < rig.leafGroups.length; l++) {
          const item = rig.leafGroups[l];
          const lg = smoothstep(item.t + 0.02, item.t + 0.26, stemProgress);
          item.group.visible = lg > 0.01;
          item.group.scale.setScalar(Math.max(0.001, lg));
          item.group.rotation.z = Math.sin(t * 1.15 + i + l) * 0.03;
        }

        // Flower bud emerges from 0 once the stem has grown enough, then blooms wide!
        const budScale = smoothstep(0.24 + stemDelay, 0.62 + stemDelay, p);
        rig.headGroup.visible = stemProgress > 0.18 && budScale > 0.015;
        rig.curve.getPointAt(clamp01(Math.max(0.001, stemProgress)), tipScratch);
        rig.headGroup.position.copy(tipScratch);
        rig.headGroup.scale.setScalar(Math.max(0.001, budScale * rig.baseScale));

        const localBloom = clamp01(
          (baseBloom - rig.bloomDelay) / (1 - rig.bloomDelay)
        );

        // Tight closed bud (0.06 rad) -> lush recurved Oriental Lily star (1.22 rad)
        const outerAngle = 0.06 + localBloom * 1.16;
        const innerAngle = 0.04 + localBloom * 0.98;
        for (const h of rig.outerTepals) h.rotation.x = outerAngle;
        for (const h of rig.innerTepals) h.rotation.x = innerAngle;

        const stScale = smoothstep(0.22, 0.72, localBloom);
        rig.stamenGroup.visible = stScale > 0.01;
        rig.stamenGroup.scale.setScalar(Math.max(0.001, stScale));
      }

      if (now - lastAsciiMs < 32) return;
      lastAsciiMs = now;

      if (!asciiCtx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      asciiCtx.clearRect(0, 0, w, h);

      // Completely clean canvas at scroll = 0 (nothing rendered yet!)
      if (!isEmerging) return;

      renderer.setRenderTarget(renderTarget);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(
        renderTarget,
        0,
        0,
        asciiCols,
        asciiRows,
        pixelBuffer
      );
      renderer.setRenderTarget(null);

      asciiCtx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      asciiCtx.textBaseline = "top";

      const offsetX = Math.floor((w - asciiCols * cellW) / 2);
      const offsetY = Math.floor((h - asciiRows * cellH) / 2);
      const rampMax = ASCII_RAMP.length - 1;

      for (let row = 0; row < asciiRows; row++) {
        const srcRow = asciiRows - 1 - row;
        const drawY = offsetY + row * cellH;

        for (let col = 0; col < asciiCols; col++) {
          const pIdx = (srcRow * asciiCols + col) * 4;
          const a = pixelBuffer[pIdx + 3];
          if (a < 16) continue;

          const [cr, cg, cb] = boostColorForLightCanvas(
            pixelBuffer[pIdx],
            pixelBuffer[pIdx + 1],
            pixelBuffer[pIdx + 2]
          );

          // Full-dynamic-range perceptual shading across all 17 ASCII glyphs
          const luma = (0.299 * cr + 0.587 * cg + 0.114 * cb) / 255;
          const alphaWeight = clamp01((a - 14) / 210);
          const shade = clamp01(Math.pow(1 - luma, 0.85) * 0.92 + 0.08) * alphaWeight;
          const charIdx = Math.min(
            rampMax,
            Math.max(1, Math.round(shade * rampMax))
          );

          const alphaDraw = Math.min(1, alphaWeight * 1.15);
          asciiCtx.fillStyle =
            alphaDraw > 0.95
              ? `rgb(${cr},${cg},${cb})`
              : `rgba(${cr},${cg},${cb},${alphaDraw.toFixed(2)})`;
          asciiCtx.fillText(ASCII_RAMP[charIdx], offsetX + col * cellW, drawY);
        }
      }
    }

    renderer.setAnimationLoop(animate);

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", onPointerMove);
      renderTarget.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      container.innerHTML = "";
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 select-none"
    >
      <div ref={webglContainerRef} className="hidden" />
      <canvas ref={asciiCanvasRef} className="absolute inset-0" />
    </div>
  );
}
