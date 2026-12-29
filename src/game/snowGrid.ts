import * as THREE from 'three';
import { STREETS, getStreetsAtPoint, isPointOnRoad } from './townLayout';
import { StreetProgress } from './types';

export interface PlowResult {
  clearedAmount: number; // total snow volume shaved this step
  bankedAmount: number; // amount pushed into snow banks
  newlyClearedStreets: string[];
}

export class SnowGrid {
  public readonly mesh: THREE.Mesh;
  public readonly geometry: THREE.BufferGeometry;
  public readonly material: THREE.MeshStandardMaterial;

  // Minimap live canvas mask
  public readonly minimapCanvas: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D;

  private readonly minX = -42;
  private readonly maxX = 42;
  private readonly minZ = -35;
  private readonly maxZ = 35;
  private readonly cellSize = 1.0;

  private readonly cols: number;
  private readonly rows: number;

  // Grid state per vertex/cell
  private readonly snowHeight: Float32Array;
  private readonly initialSnow: Float32Array;
  private readonly isRoadCell: Uint8Array;
  private readonly isShoulderCell: Uint8Array;
  private readonly streetIdsAtCell: number[][]; // indices into STREETS

  // Cached counters
  private roadCellIndices: number[] = [];
  private streetCellIndices: number[][] = [];
  private streetClearedFlags: boolean[] = [];

  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly _colClean = new THREE.Color('#eef5fc');
  private readonly _colBank = new THREE.Color('#d3e2f2');
  private readonly _colSlush = new THREE.Color('#b6c8dc');

  private snowDepthScale = 0.7;

  constructor() {
    this.cols = Math.round((this.maxX - this.minX) / this.cellSize) + 1;
    this.rows = Math.round((this.maxZ - this.minZ) / this.cellSize) + 1;
    const total = this.cols * this.rows;

    this.snowHeight = new Float32Array(total);
    this.initialSnow = new Float32Array(total);
    this.isRoadCell = new Uint8Array(total);
    this.isShoulderCell = new Uint8Array(total);
    this.streetIdsAtCell = new Array(total);
    this.streetCellIndices = STREETS.map(() => []);
    this.streetClearedFlags = STREETS.map(() => false);

    // Precompute road & shoulder mask
    for (let r = 0; r < this.rows; r++) {
      const z = this.minZ + r * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const x = this.minX + c * this.cellSize;
        const idx = r * this.cols + c;
        const onRoad = isPointOnRoad(x, z, 0.2);
        const onShoulder = !onRoad && isPointOnRoad(x, z, 2.4);

        this.isRoadCell[idx] = onRoad ? 1 : 0;
        this.isShoulderCell[idx] = onShoulder ? 1 : 0;

        if (onRoad) {
          this.roadCellIndices.push(idx);
          const names = getStreetsAtPoint(x, z);
          const streetNums: number[] = [];
          for (const id of names) {
            const si = STREETS.findIndex((s) => s.id === id);
            if (si >= 0) {
              streetNums.push(si);
              this.streetCellIndices[si].push(idx);
            }
          }
          this.streetIdsAtCell[idx] = streetNums;
        } else {
          this.streetIdsAtCell[idx] = [];
        }
      }
    }

    // Build custom indexed BufferGeometry only containing quads that touch road/shoulder
    // (dramatically faster GPU & crisp visual borders — zero waste over mountains!)
    const positions = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const indices: number[] = [];

    for (let r = 0; r < this.rows; r++) {
      const z = this.minZ + r * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const x = this.minX + c * this.cellSize;
        const idx = r * this.cols + c;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = -0.15;
        positions[idx * 3 + 2] = z;

        colors[idx * 3] = 0.93;
        colors[idx * 3 + 1] = 0.96;
        colors[idx * 3 + 2] = 0.99;
      }
    }

    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols - 1; c++) {
        const a = r * this.cols + c;
        const b = a + 1;
        const d = (r + 1) * this.cols + c;
        const e = d + 1;
        const touches =
          this.isRoadCell[a] || this.isRoadCell[b] || this.isRoadCell[d] || this.isRoadCell[e] ||
          this.isShoulderCell[a] || this.isShoulderCell[b] || this.isShoulderCell[d] || this.isShoulderCell[e];
        if (!touches) continue;
        indices.push(a, d, b);
        indices.push(b, d, e);
      }
    }

    this.positions = positions;
    this.colors = colors;

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setIndex(indices);

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();

    // Minimap snow canvas
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.width = this.cols;
    this.minimapCanvas.height = this.rows;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;

    this.reset(0.75);
  }

  public reset(depthScale: number): void {
    this.snowDepthScale = depthScale;
    this.streetClearedFlags = STREETS.map(() => false);

    for (let r = 0; r < this.rows; r++) {
      const z = this.minZ + r * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const x = this.minX + c * this.cellSize;
        const idx = r * this.cols + c;

        // Organic gentle snowdrift variation
        const drift =
          0.86 +
          0.14 * Math.sin(x * 0.22 + z * 0.14) +
          0.09 * Math.cos(x * 0.41 - z * 0.37);

        if (this.isRoadCell[idx]) {
          const h = depthScale * drift;
          this.snowHeight[idx] = h;
          this.initialSnow[idx] = h;
        } else if (this.isShoulderCell[idx]) {
          // Soft curb bank starting slightly taller than road
          const h = depthScale * 0.95 * drift;
          this.snowHeight[idx] = h;
          this.initialSnow[idx] = h;
        } else {
          this.snowHeight[idx] = 0;
          this.initialSnow[idx] = 0;
        }

        this.syncVertex(idx);
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    this.redrawMinimap();
  }

  private syncVertex(idx: number): void {
    const h = this.snowHeight[idx];
    let y: number;
    if (this.isRoadCell[idx]) {
      // Beneath 0.08 snow cleanly ducks beneath asphalt (y = 0.04) revealing crisp dark road!
      if (h <= 0.09) {
        y = -0.04 + h * 0.5;
      } else {
        y = 0.045 + Math.min(0.88, h * 0.46);
      }
    } else if (this.isShoulderCell[idx]) {
      y = 0.05 + Math.min(0.95, h * 0.42);
    } else {
      y = -0.22;
    }

    this.positions[idx * 3 + 1] = y;

    // Color blending: fresh sunlit snow -> banked ridge -> thin slushy edge
    const cIdx = idx * 3;
    if (h > 1.02) {
      const t = Math.min(1, (h - 1.02) * 0.9);
      this.colors[cIdx] = THREE.MathUtils.lerp(this._colClean.r, this._colBank.r, t);
      this.colors[cIdx + 1] = THREE.MathUtils.lerp(this._colClean.g, this._colBank.g, t);
      this.colors[cIdx + 2] = THREE.MathUtils.lerp(this._colClean.b, this._colBank.b, t);
    } else if (h < 0.24 && this.isRoadCell[idx]) {
      const t = Math.max(0, Math.min(1, h / 0.24));
      this.colors[cIdx] = THREE.MathUtils.lerp(this._colSlush.r, this._colClean.r, t);
      this.colors[cIdx + 1] = THREE.MathUtils.lerp(this._colSlush.g, this._colClean.g, t);
      this.colors[cIdx + 2] = THREE.MathUtils.lerp(this._colSlush.b, this._colClean.b, t);
    } else {
      this.colors[cIdx] = this._colClean.r;
      this.colors[cIdx + 1] = this._colClean.g;
      this.colors[cIdx + 2] = this._colClean.b;
    }
  }

  /**
   * Sweeps the angled plow blade segment from (ax, az) to (bx, bz),
   * clearing snow along its line and piling pushed snow onto the trailing side!
   */
  public plowBlade(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    pushDirX: number,
    pushDirZ: number,
    streetGoals: Record<string, number>,
  ): PlowResult {
    const pad = 2.1;
    const minC = Math.max(0, Math.floor((Math.min(ax, bx) - pad - this.minX) / this.cellSize));
    const maxC = Math.min(this.cols - 1, Math.ceil((Math.max(ax, bx) + pad - this.minX) / this.cellSize));
    const minR = Math.max(0, Math.floor((Math.min(az, bz) - pad - this.minZ) / this.cellSize));
    const maxR = Math.min(this.rows - 1, Math.ceil((Math.max(az, bz) + pad - this.minZ) / this.cellSize));

    const abx = bx - ax;
    const abz = bz - az;
    const abLenSq = abx * abx + abz * abz || 1;
    const clearRadius = 1.25;
    const clearRadiusSq = clearRadius * clearRadius;

    let clearedAmount = 0;
    let bankedAmount = 0;
    let dirty = false;

    for (let r = minR; r <= maxR; r++) {
      const cz = this.minZ + r * this.cellSize;
      for (let c = minC; c <= maxC; c++) {
        const idx = r * this.cols + c;
        if (!this.isRoadCell[idx]) continue;
        const h = this.snowHeight[idx];
        if (h <= 0.02) continue;

        const cx = this.minX + c * this.cellSize;
        const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cz - az) * abz) / abLenSq));
        const px = ax + abx * t;
        const pz = az + abz * t;
        const dx = cx - px;
        const dz = cz - pz;
        const distSq = dx * dx + dz * dz;

        if (distSq <= clearRadiusSq) {
          const factor = 1 - distSq / clearRadiusSq;
          const shave = Math.min(h, Math.max(0.14, h * (0.65 + 0.35 * factor)));
          const newH = Math.max(0, h - shave);
          const actualRemoved = h - newH;
          if (actualRemoved > 0.005) {
            this.snowHeight[idx] = newH;
            clearedAmount += actualRemoved;
            this.syncVertex(idx);
            dirty = true;

            // Deposit pushed snow into side bank/shoulder
            const bankX = cx + pushDirX * 1.9;
            const bankZ = cz + pushDirZ * 1.9;
            const bc = Math.round((bankX - this.minX) / this.cellSize);
            const br = Math.round((bankZ - this.minZ) / this.cellSize);
            if (bc >= 0 && bc < this.cols && br >= 0 && br < this.rows) {
              const bIdx = br * this.cols + bc;
              if (this.isShoulderCell[bIdx] || !this.isRoadCell[bIdx]) {
                if (this.snowHeight[bIdx] < 1.85) {
                  const add = actualRemoved * 0.42;
                  this.snowHeight[bIdx] = Math.min(1.85, this.snowHeight[bIdx] + add);
                  bankedAmount += add;
                  this.syncVertex(bIdx);
                }
              }
            }
          }
        }
      }
    }

    const newlyClearedStreets: string[] = [];
    if (dirty) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this.redrawMinimapRegion(minC, maxC, minR, maxR);

      // Check newly completed street bonuses
      const stats = this.getStreetProgress(streetGoals);
      stats.forEach((st, i) => {
        if (!this.streetClearedFlags[i] && st.percent >= Math.max(st.goalPercent, 85)) {
          this.streetClearedFlags[i] = true;
          newlyClearedStreets.push(st.name);
        }
      });
    }

    return { clearedAmount, bankedAmount, newlyClearedStreets };
  }

  public applySnowfall(ratePerSec: number, dt: number): void {
    if (ratePerSec <= 0) return;
    const add = ratePerSec * dt;
    let changed = false;
    for (let i = 0; i < this.roadCellIndices.length; i++) {
      const idx = this.roadCellIndices[i];
      const maxH = this.snowDepthScale * 0.92;
      if (this.snowHeight[idx] < maxH) {
        // Re-snow slightly faster on bare asphalt for lively visual feedback
        const factor = this.snowHeight[idx] < 0.15 ? 1.15 : 0.75;
        this.snowHeight[idx] = Math.min(maxH, this.snowHeight[idx] + add * factor);
        this.syncVertex(idx);
        changed = true;
      }
    }
    if (changed) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
      this.redrawMinimap();
    }
  }

  public getTownPercentCleared(): number {
    if (this.roadCellIndices.length === 0) return 0;
    let cleared = 0;
    for (let i = 0; i < this.roadCellIndices.length; i++) {
      const idx = this.roadCellIndices[i];
      const ratio = this.snowHeight[idx] <= 0.16 ? 1 : Math.max(0, 1 - this.snowHeight[idx] / Math.max(0.2, this.initialSnow[idx]));
      cleared += ratio;
    }
    return Math.min(100, (cleared / this.roadCellIndices.length) * 100);
  }

  public getStreetProgress(streetGoals: Record<string, number>): StreetProgress[] {
    return STREETS.map((s, si) => {
      const cells = this.streetCellIndices[si];
      let cleared = 0;
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        const ratio = this.snowHeight[idx] <= 0.16 ? 1 : Math.max(0, 1 - this.snowHeight[idx] / Math.max(0.2, this.initialSnow[idx]));
        cleared += ratio;
      }
      const pct = cells.length > 0 ? Math.min(100, (cleared / cells.length) * 100) : 0;
      const goal = streetGoals[s.id] ?? 0;
      return {
        id: s.id,
        name: s.name,
        percent: Math.round(pct),
        goalPercent: goal,
        completed: goal > 0 ? pct >= goal : pct >= 85,
      };
    });
  }

  public worldToMinimap(x: number, z: number): { u: number; v: number } {
    return {
      u: (x - this.minX) / (this.maxX - this.minX),
      v: (z - this.minZ) / (this.maxZ - this.minZ),
    };
  }

  private redrawMinimap(): void {
    const img = this.minimapCtx.createImageData(this.cols, this.rows);
    const data = img.data;
    for (let i = 0; i < this.cols * this.rows; i++) {
      const p = i * 4;
      if (this.isRoadCell[i]) {
        const hNorm = Math.max(0, Math.min(1, this.snowHeight[i] / Math.max(0.2, this.snowDepthScale)));
        // Cleared = crisp slate asphalt (#334155), snow-covered = bright frost (#dce9f8)
        data[p] = Math.round(52 + hNorm * 172);
        data[p + 1] = Math.round(65 + hNorm * 168);
        data[p + 2] = Math.round(85 + hNorm * 162);
        data[p + 3] = 255;
      } else {
        data[p] = 0;
        data[p + 1] = 0;
        data[p + 2] = 0;
        data[p + 3] = 0;
      }
    }
    this.minimapCtx.putImageData(img, 0, 0);
  }

  private redrawMinimapRegion(minC: number, maxC: number, minR: number, maxR: number): void {
    const ctx = this.minimapCtx;
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const idx = r * this.cols + c;
        if (!this.isRoadCell[idx]) continue;
        const hNorm = Math.max(0, Math.min(1, this.snowHeight[idx] / Math.max(0.2, this.snowDepthScale)));
        const red = Math.round(52 + hNorm * 172);
        const green = Math.round(65 + hNorm * 168);
        const blue = Math.round(85 + hNorm * 162);
        ctx.fillStyle = `rgb(${red},${green},${blue})`;
        ctx.fillRect(c, r, 1, 1);
      }
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
