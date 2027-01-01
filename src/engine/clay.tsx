import React from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Deterministic RNG (every render tab must produce identical textures)
function mulberry(a: number) {
  return () => {a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;};
}

let tex: THREE.DataTexture | null = null;
/** Tileable lumpy value-noise used as a bump map → hand-sculpted clay surface. */
export function clayTexture() {
  if (tex) return tex;
  const S = 256, rnd = mulberry(1234), data = new Uint8Array(S * S * 4);
  const octaves = [8, 16, 32, 64].map((n) => ({n, g: Array.from({length: n * n}, rnd)}));
  const smooth = (x: number) => x * x * (3 - 2 * x);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, w = 0.55;
    for (const {n, g} of octaves) {
      const fx = (x / S) * n, fy = (y / S) * n, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = smooth(fx - x0), ty = smooth(fy - y0), at = (i: number, j: number) => g[((j % n) * n) + (i % n)];
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      v += w * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty); w *= 0.5;
    }
    const i = (y * S + x) * 4, c = Math.min(255, v * 255);
    data[i] = data[i + 1] = data[i + 2] = c; data[i + 3] = 255;
  }
  tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
  return tex;
}

const mats = new Map<string, THREE.Material>();
export function mat(color: string, emissive?: string, opacity = 1) {
  const key = `${color}|${emissive ?? ''}|${opacity}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: 0.78, metalness: 0, bumpMap: clayTexture(), bumpScale: 0.35,
      emissive: emissive ?? '#000000', emissiveIntensity: emissive ? 2.2 : 0,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
    });
    mats.set(key, m);
  }
  return m;
}

/** One smooth head surface: a sphere whose lower half tapers into a narrower jaw and a slightly forward chin,
 *  so face and jaw share one continuous shading (no seams between separate balls). */
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 64, 48), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) {
      const d = -y;                                   // 0 at the cheekbones → 1 at the chin
      x *= 1 - 0.34 * Math.pow(d, 1.6);              // narrower jaw
      z *= 1 - 0.12 * Math.pow(d, 1.4);
      if (z > 0) z += 0.1 * Math.pow(d, 2) * z;      // chin comes forward a little
      y *= 1 + 0.08 * d;                              // slightly longer lower face
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

let G: Record<string, THREE.BufferGeometry> | null = null;
export function geo(name: string) {
  if (!G) G = {
    sphere: new THREE.SphereGeometry(1, 40, 28),
    box: new RoundedBoxGeometry(1, 1, 1, 4, 0.14),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 32),
    cone: new THREE.ConeGeometry(1, 1, 28),
    roof: new THREE.ConeGeometry(1, 1, 4),
    capsule: new THREE.CapsuleGeometry(0.5, 1, 10, 24),
    torus: new THREE.TorusGeometry(1, 0.25, 12, 40, Math.PI),
    head: headGeometry(),
  };
  return G[name];
}

type PartProps = {g: string; c: string; e?: string; o?: number; p?: number[]; s?: number | number[]; r?: number[]; shadow?: boolean};
/** One clay lump. */
export const Part: React.FC<PartProps> = ({g, c, e, o = 1, p = [0, 0, 0], s = 1, r = [0, 0, 0], shadow = true}) => (
  <mesh geometry={geo(g)} material={mat(c, e, o)} position={p as any} rotation={r as any}
    scale={(typeof s === 'number' ? [s, s, s] : s) as any} castShadow={shadow} receiveShadow />
);
