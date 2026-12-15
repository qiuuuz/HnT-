/**
 * High-Density 3D Procedural Oriental Pink Lily Bouquet -> Colored ASCII Engine
 *
 * Inspired by "lily_bouquet" ASCII 3D growth + 95-day Oriental Lily time-lapse:
 *  - Stage 1 (0.00 - 0.30): Lush cluster of 7 arching 3D stems & dense lanceolate lily leaves shoot upward
 *  - Stage 2 (0.30 - 0.52): 7 ribbed Oriental lily buds swell at the apex of every stem
 *  - Stage 3 (0.52 - 1.00): Staggered 3D blooming into a full overlapping Soft Pink Lily bouquet
 *                           with 6 star-shaped tepals, midribs, freckles, and 6 terracotta stamens each.
 */

export interface LilyGrowthStage {
  day: number;
  phase: "bulb" | "leaves" | "bud" | "bloom";
  label: string;
  emoji: string;
}

export interface AsciiCell {
  z: number;
  char: string;
  color: string;
}

interface FlowerSpec {
  id: number;
  /** Top of stem in 3D bouquet space */
  tipX: number;
  tipY: number;
  tipZ: number;
  /** Base offset near bouquet cluster bottom */
  baseX: number;
  baseZ: number;
  /** Flower facing angles (pitch toward camera + yaw left/right) */
  facePitch: number;
  faceYaw: number;
  scale: number;
  /** Slight stagger so blooms open organically */
  bloomDelay: number;
  /** 4-step shade ramp: [highlight, mid-light, mid-deep, shadow] */
  palette: [string, string, string, string];
}

const DENSITY_RAMP = " .,:;-~=+*#%@MW";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function getLilyGrowthStage(progress: number): LilyGrowthStage {
  const p = clamp01(progress);
  const day = Math.max(1, Math.min(95, Math.round(1 + p * 94)));

  if (day <= 15) {
    return { day, phase: "bulb", label: "Umbi & Tunas", emoji: "🌱" };
  }
  if (day <= 48) {
    return { day, phase: "leaves", label: "Batang & Daun Lily", emoji: "🌿" };
  }
  if (day <= 74) {
    return { day, phase: "bud", label: "Kuncup Lily", emoji: "🌷" };
  }
  return { day, phase: "bloom", label: "Mekar Sempurna", emoji: "🌸" };
}

// Harmonious Soft Pink Lily Bouquet Palettes (zero neon, zero dark-terminal Matrix look)
const LEAF_PALETTE: [string, string, string, string] = [
  "#A5C2A9",
  "#7FA185",
  "#5D8164",
  "#426349",
];
const BUD_PALETTE: [string, string, string, string] = [
  "#C5D6C7",
  "#9DB7A0",
  "#8A8E7D",
  "#725C62",
];
const THROAT_PALETTE: [string, string, string, string] = [
  "#F4F2E8",
  "#E3E8D8",
  "#D4B9C1",
  "#B58693",
];
const ANTHER_PALETTE: [string, string, string, string] = [
  "#E4A684",
  "#CB8565",
  "#AE684B",
  "#8A4E36",
];

// 7-bloom Oriental Soft Pink Lily Bouquet layout (rich overlapping star silhouette)
const BOUQUET_FLOWERS: FlowerSpec[] = [
  // 1. Center Hero Bloom (facing viewer)
  {
    id: 0,
    tipX: 0.02,
    tipY: 0.72,
    tipZ: 0.42,
    baseX: 0.0,
    baseZ: 0.05,
    facePitch: 1.18,
    faceYaw: 0.04,
    scale: 1.05,
    bloomDelay: 0.0,
    palette: ["#F9DCE4", "#E6A6B8", "#C87289", "#9B485E"],
  },
  // 2. Top Crown Bloom (dusty rose-pink)
  {
    id: 1,
    tipX: 0.08,
    tipY: 1.62,
    tipZ: -0.08,
    baseX: 0.04,
    baseZ: -0.06,
    facePitch: 1.05,
    faceYaw: -0.06,
    scale: 0.96,
    bloomDelay: 0.03,
    palette: ["#F3C1CF", "#D88299", "#B85972", "#8A364D"],
  },
  // 3. Mid-Left Bloom (soft blush-lilac pink)
  {
    id: 2,
    tipX: -0.82,
    tipY: 0.86,
    tipZ: 0.24,
    baseX: -0.14,
    baseZ: 0.04,
    facePitch: 1.15,
    faceYaw: -0.34,
    scale: 0.94,
    bloomDelay: 0.05,
    palette: ["#F7D1E2", "#DF93B5", "#BE648C", "#8F3E63"],
  },
  // 4. Mid-Right Bloom (creamy pearl pink)
  {
    id: 3,
    tipX: 0.84,
    tipY: 0.82,
    tipZ: 0.22,
    baseX: 0.14,
    baseZ: 0.04,
    facePitch: 1.15,
    faceYaw: 0.36,
    scale: 0.92,
    bloomDelay: 0.06,
    palette: ["#FCE9EE", "#EBB8C7", "#CE8499", "#A1566B"],
  },
  // 5. Upper-Left Bloom (warm peach-blush lily)
  {
    id: 4,
    tipX: -0.68,
    tipY: 1.44,
    tipZ: -0.14,
    baseX: -0.1,
    baseZ: -0.05,
    facePitch: 1.06,
    faceYaw: -0.28,
    scale: 0.84,
    bloomDelay: 0.09,
    palette: ["#FBE2DE", "#E4A49E", "#C47570", "#954B48"],
  },
  // 6. Upper-Right Bloom (soft rose-berry lily)
  {
    id: 5,
    tipX: 0.72,
    tipY: 1.42,
    tipZ: -0.16,
    baseX: 0.1,
    baseZ: -0.05,
    facePitch: 1.06,
    faceYaw: 0.28,
    scale: 0.84,
    bloomDelay: 0.1,
    palette: ["#F5C8D5", "#D77F98", "#B55571", "#85344C"],
  },
  // 7. Lower-Front Accent Bloom (soft creamy pink)
  {
    id: 6,
    tipX: -0.32,
    tipY: 0.22,
    tipZ: 0.56,
    baseX: -0.06,
    baseZ: 0.1,
    facePitch: 1.24,
    faceYaw: -0.18,
    scale: 0.82,
    bloomDelay: 0.12,
    palette: ["#FDF0F3", "#E9B5C3", "#CA7F94", "#9B5267"],
  },
];

function pickShade(palette: [string, string, string, string], light: number): string {
  const l = clamp01(light);
  if (l > 0.72) return palette[0];
  if (l > 0.48) return palette[1];
  if (l > 0.26) return palette[2];
  return palette[3];
}

function pickChar(light: number, ramp = DENSITY_RAMP): string {
  // Richer ASCII glyphs on contour/mid-tones for embroidered look on light cotton paper
  const intensity = clamp01(0.32 + (1 - light) * 0.68);
  const idx = Math.min(
    ramp.length - 1,
    Math.max(1, Math.floor(intensity * (ramp.length - 1)))
  );
  return ramp[idx];
}

export interface RenderAsciiOptions {
  cols: number;
  rows: number;
  progress: number; // 0..1 scroll progress
  timeSec: number;
}

export function computeLilyAsciiGrid(opts: RenderAsciiOptions): (AsciiCell | null)[] {
  const { cols, rows, timeSec } = opts;
  const p = clamp01(opts.progress);
  const total = cols * rows;
  const buffer: (AsciiCell | null)[] = new Array(total).fill(null);

  // Growth curves matching the video's lush bouquet timeline:
  // At scroll=0, tender shoots & young leaves are already visible like frame 00:00
  const stemGrow = 0.24 + 0.76 * smoothstep(0.0, 0.34, p);
  const leafGrow = 0.2 + 0.8 * smoothstep(0.02, 0.42, p);
  const budGrow = smoothstep(0.26, 0.52, p);
  const baseBloom = smoothstep(0.48, 0.96, p);

  // Subtle 3D camera orbit + gentle breeze
  const camYaw = -0.18 + p * 0.36 + Math.sin(timeSec * 0.55) * 0.06;
  const camPitch = 0.06;
  const breeze = Math.sin(timeSec * 1.1) * 0.045;

  const cosY = Math.cos(camYaw);
  const sinY = Math.sin(camYaw);
  const cosP = Math.cos(camPitch);
  const sinP = Math.sin(camPitch);

  const camTargetY = lerp(-0.55, 0.48, stemGrow) + baseBloom * 0.08;
  const camDist = 4.35;
  const fov = Math.min(cols * 0.56, rows * 1.18);
  const aspectX = 1.72;

  // Soft warm directional sunlight (front-top-left)
  const lx = -0.35;
  const ly = 0.68;
  const lz = 0.64;

  function plot3D(
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number,
    palette: [string, string, string, string],
    overrideRamp?: string
  ) {
    const hFactor = Math.max(0, wy + 1.1);
    const px = wx + breeze * hFactor * 0.07;
    const py = wy - camTargetY;
    const pz = wz;

    const rx = px * cosY - pz * sinY;
    const rz1 = px * sinY + pz * cosY;
    const ry = py * cosP - rz1 * sinP;
    const rz = py * sinP + rz1 * cosP + camDist;

    if (rz <= 0.4) return;

    const invZ = fov / rz;
    const sx = Math.round(cols * 0.5 + rx * invZ * aspectX);
    const sy = Math.round(rows * 0.52 - ry * invZ);

    if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) return;

    const idx = sy * cols + sx;
    const existing = buffer[idx];
    if (existing && existing.z <= rz) return;

    const rnx = nx * cosY - nz * sinY;
    const rnz = nx * sinY + nz * cosY;
    const dot = rnx * lx + ny * ly + rnz * lz;
    const light = clamp01(0.24 + Math.max(0, dot) * 0.76);

    buffer[idx] = {
      z: rz,
      char: pickChar(light, overrideRamp),
      color: pickShade(palette, light),
    };
  }

  const baseY = -1.25;

  function getStemPos(spec: FlowerSpec, t: number): [number, number, number] {
    const growT = t * stemGrow;
    const y = lerp(baseY, spec.tipY, growT);
    // Graceful outward S-curve from tight bouquet base to flower tip
    const curve = Math.pow(growT, 1.15);
    const x = lerp(spec.baseX, spec.tipX, curve);
    const z = lerp(spec.baseZ, spec.tipZ, curve);
    return [x, y, z];
  }

  // ------------------------------------------------------------------
  // 1. ALL 7 STEMS & DENSE LANCEOLATE LILY LEAVES
  // ------------------------------------------------------------------
  for (let fIdx = 0; fIdx < BOUQUET_FLOWERS.length; fIdx++) {
    const spec = BOUQUET_FLOWERS[fIdx];

    // Stem cylinder
    const stemSteps = Math.max(16, Math.floor(38 * stemGrow));
    for (let s = 0; s <= stemSteps; s++) {
      const t = s / Math.max(1, stemSteps);
      const [cx, cy, cz] = getStemPos(spec, t);
      const rad = lerp(0.048, 0.026, t);
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
        const nx = Math.cos(a);
        const nz = Math.sin(a);
        plot3D(cx + nx * rad, cy, cz + nz * rad, nx, 0.15, nz, LEAF_PALETTE, "|!;:+=#");
      }
    }

    // 5 lush lanceolate lily leaves per stem (35 leaves total in bouquet!)
    if (leafGrow > 0.02) {
      const leavesPerStem = 5;
      for (let l = 0; l < leavesPerStem; l++) {
        const frac = 0.12 + (l / leavesPerStem) * 0.62;
        const localLeaf = smoothstep(frac * 0.55, frac * 0.55 + 0.35, leafGrow);
        if (localLeaf <= 0.02) continue;

        const [bx, by, bz] = getStemPos(spec, frac);
        const angle = fIdx * 1.1 + l * 2.39996;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        const sx = -dz;
        const sz = dx;

        const leafLen = lerp(0.78, 0.48, frac) * localLeaf;
        const maxW = lerp(0.13, 0.08, frac) * localLeaf;

        for (let u = 0; u <= 1; u += 0.055) {
          const width = Math.sin(Math.pow(u, 0.7) * Math.PI) * maxW;
          const reach = u * leafLen;
          const archY = Math.sin(u * Math.PI * 0.82) * 0.34 * localLeaf - u * u * 0.12;

          for (let v = -1; v <= 1; v += 0.34) {
            plot3D(
              bx + dx * reach + sx * (v * width),
              by + archY - Math.abs(v) * 0.015,
              bz + dz * reach + sz * (v * width),
              dx * 0.3 + sx * v * 0.35,
              0.8,
              dz * 0.3 + sz * v * 0.35,
              LEAF_PALETTE,
              ".:-~=+*#M"
            );
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. ALL 7 ORIENTAL PINK LILY BLOOMS (6 Star Tepals + 6 Stamens each)
  // ------------------------------------------------------------------
  if (budGrow > 0.02) {
    for (let fIdx = 0; fIdx < BOUQUET_FLOWERS.length; fIdx++) {
      const spec = BOUQUET_FLOWERS[fIdx];
      const [ox, oy, oz] = getStemPos(spec, 1);

      const localBloom = clamp01((baseBloom - spec.bloomDelay) / (1 - spec.bloomDelay));
      const petalLen = 0.72 * spec.scale * budGrow;
      const petalMaxW = 0.215 * spec.scale * budGrow;

      // Flower orientation basis (tilts the star flower toward the viewer!)
      const cp = Math.cos(spec.facePitch);
      const sp = Math.sin(spec.facePitch);
      const cy = Math.cos(spec.faceYaw);
      const sy = Math.sin(spec.faceYaw);

      const orient = (lx0: number, ly0: number, lz0: number): [number, number, number] => {
        // Rotate around X by facePitch (tilts +Y stem axis forward toward +Z viewer)
        const y1 = ly0 * cp - lz0 * sp;
        const z1 = ly0 * sp + lz0 * cp;
        // Rotate around Y by faceYaw
        const x2 = lx0 * cy + z1 * sy;
        const z2 = -lx0 * sy + z1 * cy;
        return [x2, y1, z2];
      };

      // 6 pointed Oriental Lily tepals (3 outer + 3 inner)
      for (let k = 0; k < 6; k++) {
        const isOuter = k % 2 === 0;
        const angle = (k * Math.PI) / 3 + (fIdx % 2) * 0.16;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        const sideX = -dirZ;
        const sideZ = dirX;

        const tepalOpen = clamp01(localBloom * (isOuter ? 1.06 : 0.96));
        // Closed ribbed bud (~0.16 rad) -> wide star-shaped Oriental lily (~1.42 rad)
        const spread = lerp(0.16, isOuter ? 1.44 : 1.28, tepalOpen);

        for (let u = 0; u <= 1; u += 0.042) {
          const width =
            Math.sin(Math.pow(u, 0.72) * Math.PI) *
            petalMaxW *
            (isOuter ? 0.92 : 1.06);

          const localAngle = spread * Math.pow(u, 0.84) + tepalOpen * 0.26 * u * u;
          const radial = Math.sin(localAngle) * (u * petalLen);
          const axial = Math.cos(localAngle) * (u * petalLen);

          for (let v = -1; v <= 1; v += 0.22) {
            const cup = (1 - v * v) * 0.03 * spec.scale;
            const localX = dirX * (radial + cup) + sideX * (v * width);
            const localY = axial;
            const localZ = dirZ * (radial + cup) + sideZ * (v * width);

            const [wx, wy, wz] = orient(localX, localY, localZ);
            const [wnx, wny, wnz] = orient(
              dirX * Math.cos(localAngle) + sideX * v * 0.45,
              Math.sin(localAngle) * 0.8 + 0.25,
              dirZ * Math.cos(localAngle) + sideZ * v * 0.45
            );

            // Midrib + throat + delicate pink freckles
            let pal = spec.palette;
            if (localBloom < 0.22 && u < 0.65) {
              pal = BUD_PALETTE;
            } else if (u < 0.2) {
              pal = THROAT_PALETTE;
            }

            const isFreckle =
              localBloom > 0.4 &&
              u > 0.2 &&
              u < 0.56 &&
              Math.abs(v) < 0.42 &&
              (Math.round(u * 26) + k * 3 + fIdx) % 5 === 0;

            plot3D(
              ox + wx,
              oy + wy,
              oz + wz,
              wnx,
              wny,
              wnz,
              pal,
              isFreckle ? "*#@" : undefined
            );
          }
        }
      }

      // 6 curving stamens + terracotta anthers + central pistil
      if (localBloom > 0.25) {
        const stVis = smoothstep(0.25, 0.78, localBloom);
        const stLen = 0.48 * spec.scale * stVis;

        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3 + Math.PI / 6;
          const dx = Math.cos(a);
          const dz = Math.sin(a);
          for (let u = 0.1; u <= 1; u += 0.12) {
            const r = Math.pow(u, 1.3) * 0.18 * spec.scale * stVis;
            const [wx, wy, wz] = orient(dx * r, u * stLen, dz * r);
            const isAnther = u >= 0.85;
            plot3D(
              ox + wx,
              oy + wy,
              oz + wz,
              0,
              0.5,
              0.85,
              isAnther ? ANTHER_PALETTE : THROAT_PALETTE,
              isAnther ? "@#*" : "|:;"
            );
          }
        }
      }
    }
  }

  return buffer;
}
