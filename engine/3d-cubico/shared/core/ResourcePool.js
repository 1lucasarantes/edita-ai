import * as THREE from "../../lib/three/three.module.js";

/**
 * Shared geometry, material, and texture cache to reuse GPU resources
 * across characters and scenes and prevent memory leaks between episodes.
 */
export class ResourcePool {
  constructor() {
    this.geometries = new Map();
    this.materials = new Map();
    this.textures = new Map();
    this.disposables = new Set();
  }

  getBoxGeometry(w, h, d) {
    const key = `box:${w.toFixed(4)}:${h.toFixed(4)}:${d.toFixed(4)}`;
    let geo = this.geometries.get(key);
    if (!geo) {
      geo = new THREE.BoxGeometry(w, h, d);
      this.geometries.set(key, geo);
    }
    return geo;
  }

  getPlaneGeometry(w, h) {
    const key = `plane:${w.toFixed(4)}:${h.toFixed(4)}`;
    let geo = this.geometries.get(key);
    if (!geo) {
      geo = new THREE.PlaneGeometry(w, h);
      this.geometries.set(key, geo);
    }
    return geo;
  }

  getSphereGeometry(radius, widthSegments = 16, heightSegments = 12) {
    const key = `sphere:${radius.toFixed(4)}:${widthSegments}:${heightSegments}`;
    let geo = this.geometries.get(key);
    if (!geo) {
      geo = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
      this.geometries.set(key, geo);
    }
    return geo;
  }

  cacheTexture(key, factory) {
    let tex = this.textures.get(key);
    if (!tex) {
      tex = factory();
      this.textures.set(key, tex);
    }
    return tex;
  }

  cacheMaterial(key, factory) {
    let mat = this.materials.get(key);
    if (!mat) {
      mat = factory();
      this.materials.set(key, mat);
    }
    return mat;
  }

  trackDisposable(obj) {
    if (obj && typeof obj.dispose === "function") {
      this.disposables.add(obj);
    }
    return obj;
  }

  disposeAll() {
    for (const geo of this.geometries.values()) geo.dispose();
    for (const mat of this.materials.values()) mat.dispose();
    for (const tex of this.textures.values()) tex.dispose();
    for (const obj of this.disposables) obj.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
    this.disposables.clear();
  }
}

export const sharedPool = new ResourcePool();
