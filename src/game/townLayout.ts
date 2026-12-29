import { StreetDef } from './types';
import { BuildingKind } from './models';

export interface BuildingPlacement {
  id: string;
  kind: BuildingKind;
  x: number;
  z: number;
  rotY: number;
  halfW: number; // collision half-width (axis-aligned after accounting for rotation)
  halfD: number; // collision half-depth
  tintHex: string;
  roofHex: string;
}

export interface LampPlacement {
  x: number;
  z: number;
  rotY: number;
}

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
}

export interface FenceSegment {
  x: number;
  z: number;
  rotY: number;
  length: number;
}

export interface ColliderBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export const WORLD_HALF_X = 52;
export const WORLD_HALF_Z = 46;

export const PLAZA_CENTER = { x: 0, z: 0, radius: 10.6 };

export const POND = { x: 16.5, z: 13.5, rx: 8.6, rz: 5.8 };

export const SPAWN_POINT = { x: -16, z: 0, rotY: Math.PI / 2 };

export const STREETS: StreetDef[] = [
  { id: 'main', name: 'Main Street', x1: -33, z1: 0, x2: 33, z2: 0, width: 10.2 },
  { id: 'pine', name: 'Pine Ridge', x1: -33, z1: -26, x2: 33, z2: -26, width: 9.4 },
  { id: 'maple', name: 'Maple Lane', x1: -33, z1: 26, x2: 33, z2: 26, width: 9.4 },
  { id: 'church', name: 'Church Ave', x1: -33, z1: -26, x2: -33, z2: 26, width: 9.4 },
  { id: 'mill', name: 'Mill Road', x1: 0, z1: -26, x2: 0, z2: 26, width: 9.4 },
  { id: 'pond', name: 'Pond Way', x1: 33, z1: -26, x2: 33, z2: 26, width: 9.4 },
];

export const BUILDINGS: BuildingPlacement[] = [
  // Central quadrants (plenty of clearance from street edges!)
  { id: 'church_main', kind: 'church', x: -20.5, z: -13.5, rotY: 0, halfW: 3.8, halfD: 5.8, tintHex: '#f1ebe1', roofHex: '#35495e' },
  { id: 'aframe_nw', kind: 'aframe', x: -10.5, z: -13.5, rotY: 0, halfW: 3.2, halfD: 3.5, tintHex: '#5a4332', roofHex: '#2f4858' },

  { id: 'cafe_main', kind: 'cafe', x: 11.8, z: -13.2, rotY: 0, halfW: 4.4, halfD: 3.4, tintHex: '#d9c6b0', roofHex: '#523a35' },
  { id: 'store_main', kind: 'store', x: 22.8, z: -13.2, rotY: 0, halfW: 4.6, halfD: 3.3, tintHex: '#8d5d3f', roofHex: '#3a4a5a' },

  { id: 'depot_main', kind: 'depot', x: -20.2, z: 13.4, rotY: Math.PI, halfW: 5.0, halfD: 3.7, tintHex: '#a14332', roofHex: '#2f3b4a' },
  { id: 'cabin_sw', kind: 'cabin_b', x: -9.8, z: 13.4, rotY: Math.PI, halfW: 3.0, halfD: 3.3, tintHex: '#7d5438', roofHex: '#3b4a5e' },

  // Outer north cabins (facing Pine Ridge Rd)
  { id: 'cabin_n1', kind: 'cabin_a', x: -25, z: -37.5, rotY: 0, halfW: 3.4, halfD: 2.9, tintHex: '#8a5a3c', roofHex: '#3f4f61' },
  { id: 'cabin_n2', kind: 'aframe', x: -12, z: -38.2, rotY: 0, halfW: 3.2, halfD: 3.5, tintHex: '#634131', roofHex: '#334e48' },
  { id: 'cabin_n3', kind: 'cabin_b', x: 12, z: -37.6, rotY: 0, halfW: 3.0, halfD: 3.3, tintHex: '#9e6240', roofHex: '#3c4558' },
  { id: 'cabin_n4', kind: 'cabin_a', x: 25, z: -37.5, rotY: 0, halfW: 3.4, halfD: 2.9, tintHex: '#704d37', roofHex: '#433e54' },

  // Outer south cabins (facing Maple Lane)
  { id: 'cabin_s1', kind: 'cabin_a', x: -22, z: 37.5, rotY: Math.PI, halfW: 3.4, halfD: 2.9, tintHex: '#7c5338', roofHex: '#3e4c5c' },
  { id: 'cabin_s2', kind: 'cabin_b', x: -8, z: 37.5, rotY: Math.PI, halfW: 3.0, halfD: 3.3, tintHex: '#995c3c', roofHex: '#394f47' },
  { id: 'cabin_s3', kind: 'aframe', x: 14, z: 38.0, rotY: Math.PI, halfW: 3.2, halfD: 3.5, tintHex: '#5c4132', roofHex: '#344154' },

  // Outer west & east cozy cabins
  { id: 'cabin_w1', kind: 'cabin_b', x: -44.2, z: -12, rotY: Math.PI / 2, halfW: 3.3, halfD: 3.0, tintHex: '#8d5b3d', roofHex: '#3e4b59' },
  { id: 'cabin_w2', kind: 'cabin_a', x: -44.2, z: 12, rotY: Math.PI / 2, halfW: 2.9, halfD: 3.4, tintHex: '#6c4935', roofHex: '#443c4f' },
  { id: 'cabin_e1', kind: 'cabin_a', x: 44.2, z: -12, rotY: -Math.PI / 2, halfW: 2.9, halfD: 3.4, tintHex: '#87573b', roofHex: '#3a4c4b' },
  { id: 'cabin_e2', kind: 'cabin_b', x: 44.2, z: 12, rotY: -Math.PI / 2, halfW: 3.3, halfD: 3.0, tintHex: '#784f36', roofHex: '#38465a' },
];

export const LAMPS: LampPlacement[] = [
  // Along Main Street
  { x: -24, z: -5.9, rotY: Math.PI / 2 },
  { x: -12, z: 5.9, rotY: -Math.PI / 2 },
  { x: 12, z: -5.9, rotY: Math.PI / 2 },
  { x: 24, z: 5.9, rotY: -Math.PI / 2 },
  // Town square corners
  { x: -7.5, z: -7.5, rotY: -Math.PI * 0.25 },
  { x: 7.5, z: -7.5, rotY: -Math.PI * 0.75 },
  { x: -7.5, z: 7.5, rotY: Math.PI * 0.25 },
  { x: 7.5, z: 7.5, rotY: Math.PI * 0.75 },
  // Pine Ridge
  { x: -18, z: -20.5, rotY: -Math.PI / 2 },
  { x: 18, z: -20.5, rotY: -Math.PI / 2 },
  // Maple Lane & Pond overlook
  { x: -18, z: 20.5, rotY: Math.PI / 2 },
  { x: 18, z: 20.5, rotY: Math.PI / 2 },
  // Outer avenues
  { x: -27.5, z: -13, rotY: Math.PI },
  { x: -27.5, z: 13, rotY: Math.PI },
  { x: 27.5, z: -13, rotY: 0 },
  { x: 27.5, z: 13, rotY: 0 },
];

export const SNOWMEN_POS: [number, number, number][] = [
  [-6.8, 12.2, 0.4],
  [9.2, 19.2, -0.5],
  [6.2, -11.5, 0.2],
  [-15.2, -20.2, 0.8],
];

export const FENCES: FenceSegment[] = [
  // Split-rail fences lining outer park & pond overlook
  { x: 11, z: 20.1, rotY: 0, length: 6.5 },
  { x: 22, z: 20.1, rotY: 0, length: 6.5 },
  { x: -12, z: -32.2, rotY: 0, length: 7.5 },
  { x: 12, z: -32.2, rotY: 0, length: 7.5 },
  { x: -39.2, z: 0, rotY: Math.PI / 2, length: 8.5 },
  { x: 39.2, z: 0, rotY: Math.PI / 2, length: 8.5 },
];

export function isPointOnRoad(x: number, z: number, margin = 0): boolean {
  // Check central plaza
  const dx = x - PLAZA_CENTER.x;
  const dz = z - PLAZA_CENTER.z;
  if (dx * dx + dz * dz <= (PLAZA_CENTER.radius + margin) * (PLAZA_CENTER.radius + margin)) {
    return true;
  }

  for (const s of STREETS) {
    const hw = s.width / 2 + margin;
    if (Math.abs(s.z1 - s.z2) < 0.01) {
      // horizontal street
      const minX = Math.min(s.x1, s.x2) - s.width / 2 - margin;
      const maxX = Math.max(s.x1, s.x2) + s.width / 2 + margin;
      if (x >= minX && x <= maxX && Math.abs(z - s.z1) <= hw) return true;
    } else {
      // vertical street
      const minZ = Math.min(s.z1, s.z2) - s.width / 2 - margin;
      const maxZ = Math.max(s.z1, s.z2) + s.width / 2 + margin;
      if (z >= minZ && z <= maxZ && Math.abs(x - s.x1) <= hw) return true;
    }
  }
  return false;
}

export function getStreetsAtPoint(x: number, z: number): string[] {
  const result: string[] = [];
  for (const s of STREETS) {
    const hw = s.width / 2;
    if (Math.abs(s.z1 - s.z2) < 0.01) {
      const minX = Math.min(s.x1, s.x2) - s.width / 2;
      const maxX = Math.max(s.x1, s.x2) + s.width / 2;
      if (x >= minX && x <= maxX && Math.abs(z - s.z1) <= hw) result.push(s.id);
    } else {
      const minZ = Math.min(s.z1, s.z2) - s.width / 2;
      const maxZ = Math.max(s.z1, s.z2) + s.width / 2;
      if (z >= minZ && z <= maxZ && Math.abs(x - s.x1) <= hw) result.push(s.id);
    }
  }
  return result;
}

export function isInsidePond(x: number, z: number, margin = 0): boolean {
  const nx = (x - POND.x) / (POND.rx + margin);
  const nz = (z - POND.z) / (POND.rz + margin);
  return nx * nx + nz * nz <= 1.0;
}

export function buildColliders(): ColliderBox[] {
  const boxes: ColliderBox[] = BUILDINGS.map((b) => ({
    x: b.x,
    z: b.z,
    halfW: b.halfW,
    halfD: b.halfD,
  }));
  return boxes;
}

export function generateTreePlacements(): TreePlacement[] {
  const trees: TreePlacement[] = [];
  // Seeded deterministic pseudo-random for consistent, tasteful placement
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Town accent trees (tucked beside pond, church yard, corners)
  const accentSpots: [number, number, number][] = [
    [-25.5, -9.2, 0.92],
    [-15.2, -9.2, 0.8],
    [6.8, -17.8, 0.88],
    [25.6, -18.0, 0.95],
    [-25.8, 17.5, 0.9],
    [-14.5, 17.8, 0.78],
    [8.2, 8.8, 0.76],
    [25.2, 18.2, 0.95],
    [25.8, 8.5, 0.86],
    [-6.6, -18.0, 0.84],
  ];
  for (const [x, z, scale] of accentSpots) {
    trees.push({ x, z, scale, rotY: rand() * Math.PI * 2 });
  }

  // Dense alpine forest ring surrounding the town valley
  for (let i = 0; i < 240; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 48 + rand() * 44;
    const x = Math.cos(angle) * dist * 1.12;
    const z = Math.sin(angle) * dist * 0.96;

    if (isPointOnRoad(x, z, 5.5)) continue;
    if (isInsidePond(x, z, 3.2)) continue;
    let blocked = false;
    for (const b of BUILDINGS) {
      if (Math.abs(x - b.x) < b.halfW + 3.8 && Math.abs(z - b.z) < b.halfD + 3.8) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Avoid piling on top of previous trees
    for (const t of trees) {
      if ((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z) < 12.5) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    trees.push({
      x,
      z,
      scale: 0.78 + rand() * 0.68,
      rotY: rand() * Math.PI * 2,
    });
  }

  return trees;
}
