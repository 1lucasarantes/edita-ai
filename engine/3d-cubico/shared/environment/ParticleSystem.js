import * as THREE from "../../lib/three/three.module.js";
import { clamp, hashFloat } from "../prng.js";
import { sharedPool } from "../core/ResourcePool.js";

/**
 * Deterministic pre-allocated voxel particle system supporting:
 * dust, leaves, fireflies, sparks (impact burst), hearts (rising love), confetti.
 */
export class ParticleSystem {
  constructor(scene, pool = sharedPool) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.dummy = new THREE.Object3D();

    // Ambient pool (dust / leaves / fireflies)
    this.ambientCount = 36;
    this.ambientMat = new THREE.MeshBasicMaterial({
      color: "#FEF08A",
      transparent: true,
      opacity: 0.75,
      toneMapped: false,
    });
    this.ambientMesh = new THREE.InstancedMesh(
      pool.getBoxGeometry(0.07, 0.07, 0.07),
      this.ambientMat,
      this.ambientCount
    );
    this.ambientMesh.frustumCulled = false;
    this.group.add(this.ambientMesh);

    // Impact sparks burst pool
    this.sparkCount = 26;
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: "#38BDF8",
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(
      pool.getBoxGeometry(0.09, 0.09, 0.09),
      this.sparkMat,
      this.sparkCount
    );
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.visible = false;
    this.group.add(this.sparkMesh);

    // Rising voxel hearts pool
    this.heartCount = 14;
    this.heartMat = new THREE.MeshBasicMaterial({
      color: "#FB7185",
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.heartMesh = new THREE.InstancedMesh(
      pool.getBoxGeometry(0.11, 0.11, 0.06),
      this.heartMat,
      this.heartCount
    );
    this.heartMesh.frustumCulled = false;
    this.heartMesh.visible = false;
    this.group.add(this.heartMesh);

    // Panic sweat droplets pool (only visible during freeze/panic moments)
    this.sweatCount = 10;
    this.sweatMat = new THREE.MeshBasicMaterial({
      color: "#7DD3FC",
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    });
    this.sweatMesh = new THREE.InstancedMesh(
      pool.getBoxGeometry(0.06, 0.10, 0.06),
      this.sweatMat,
      this.sweatCount
    );
    this.sweatMesh.frustumCulled = false;
    this.sweatMesh.visible = false;
    this.group.add(this.sweatMesh);
  }

  update(t, config = {}) {
    const {
      ambientType = "none", // "none" | "dust" | "leaves" | "fireflies"
      ambientColor = null,
      sparkBurst = null, // { hitTime, origin: [x,y,z], color }
      hearts = null, // { startTime, endTime, origin: [x,y,z] }
      sweat = null, // { startTime, endTime, origin: [x,y,z] }
    } = config;

    // 1. Ambient particles (ONLY shown when motivated by the scene)
    if (!ambientType || ambientType === "none") {
      this.ambientMesh.visible = false;
    } else {
      this.ambientMesh.visible = true;
      if (ambientColor) {
        this.ambientMat.color.set(ambientColor);
      } else if (ambientType === "leaves") {
        this.ambientMat.color.set("#4ADE80");
      } else if (ambientType === "fireflies") {
        this.ambientMat.color.set("#FDE047");
      } else {
        this.ambientMat.color.set("#FEF3C7");
      }

      for (let i = 0; i < this.ambientCount; i++) {
        const rx = hashFloat(i, 101);
        const ry = hashFloat(i, 202);
        const rz = hashFloat(i, 303);
        const spd = 0.25 + hashFloat(i, 404) * 0.45;

        let x = (rx - 0.5) * 11.0;
        let y = 0.35 + ((ry * 4.2 + t * (ambientType === "leaves" ? -spd : spd * 0.35)) % 4.2);
        if (y < 0.2) y += 4.2;
        let z = (rz - 0.5) * 10.0;

        if (ambientType === "leaves") {
          x += Math.sin(t * 2.2 + i) * 0.65;
          this.dummy.rotation.set(t * 1.5 + i, t * 2.1, i);
          this.dummy.scale.set(1.4, 0.4, 1.1);
        } else if (ambientType === "fireflies") {
          x += Math.sin(t * 1.8 + i * 1.3) * 0.45;
          y += Math.cos(t * 2.1 + i * 0.9) * 0.28;
          const glow = 0.45 + 0.55 * Math.max(0, Math.sin(t * 4.5 + i * 2.1));
          this.dummy.rotation.set(0, t + i, 0);
          this.dummy.scale.setScalar(glow * 1.15);
        } else {
          x += Math.sin(t * 0.9 + i) * 0.25;
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.setScalar(0.55 + 0.35 * Math.sin(t * 2.0 + i));
        }

        this.dummy.position.set(x, y, z);
        this.dummy.updateMatrix();
        this.ambientMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.ambientMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Impact sparks burst
    if (sparkBurst && t >= sparkBurst.hitTime && t <= sparkBurst.hitTime + 0.85) {
      const dt = t - sparkBurst.hitTime;
      const life = clamp(dt / 0.85, 0, 1);
      this.sparkMesh.visible = true;
      this.sparkMat.color.set(sparkBurst.color || "#38BDF8");
      this.sparkMat.opacity = 1.0 - life;

      const ox = sparkBurst.origin[0];
      const oy = sparkBurst.origin[1];
      const oz = sparkBurst.origin[2];

      for (let i = 0; i < this.sparkCount; i++) {
        const theta = hashFloat(i, 505) * Math.PI * 2;
        const phi = (hashFloat(i, 606) - 0.3) * Math.PI * 0.7;
        const speed = 2.6 + hashFloat(i, 707) * 4.2;
        const vx = Math.cos(theta) * Math.cos(phi) * speed;
        const vy = Math.sin(phi) * speed + 1.8;
        const vz = Math.sin(theta) * Math.cos(phi) * speed;

        this.dummy.position.set(
          ox + vx * dt,
          Math.max(0.05, oy + vy * dt - 4.8 * dt * dt),
          oz + vz * dt
        );
        this.dummy.rotation.set(dt * 8 + i, dt * 6, i);
        this.dummy.scale.setScalar((1 - life) * (0.7 + hashFloat(i, 808) * 0.7));
        this.dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.sparkMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.sparkMesh.visible = false;
    }

    // 3. Rising hearts
    if (hearts && t >= hearts.startTime && t <= hearts.endTime) {
      this.heartMesh.visible = true;
      const ox = hearts.origin[0];
      const oy = hearts.origin[1];
      const oz = hearts.origin[2];

      for (let i = 0; i < this.heartCount; i++) {
        const phase = ((t - hearts.startTime) * 0.75 + hashFloat(i, 909)) % 1;
        const angle = hashFloat(i, 919) * Math.PI * 2;
        const rad = 0.25 + hashFloat(i, 929) * 0.65;
        this.dummy.position.set(
          ox + Math.cos(angle + t) * rad,
          oy + phase * 1.9,
          oz + Math.sin(angle + t) * rad * 0.5
        );
        this.dummy.rotation.set(0, t * 1.8 + i, Math.PI * 0.25);
        const s = Math.sin(phase * Math.PI) * (0.75 + 0.45 * hashFloat(i, 939));
        this.dummy.scale.setScalar(s);
        this.dummy.updateMatrix();
        this.heartMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.heartMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.heartMesh.visible = false;
    }

    // 4. Panic sweat droplets
    if (sweat && t >= sweat.startTime && t <= sweat.endTime) {
      this.sweatMesh.visible = true;
      const ox = sweat.origin[0];
      const oy = sweat.origin[1];
      const oz = sweat.origin[2];

      for (let i = 0; i < this.sweatCount; i++) {
        const phase = ((t - sweat.startTime) * 1.35 + hashFloat(i, 1201)) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const spread = 0.28 + hashFloat(i, 1211) * 0.24;
        const vx = side * spread;
        const vy = 0.45 - phase * 1.15;
        this.dummy.position.set(
          ox + vx * (0.6 + phase * 1.1),
          oy + vy * 0.65,
          oz + (hashFloat(i, 1221) - 0.5) * 0.25
        );
        this.dummy.rotation.set(0, 0, -side * 0.35);
        const s = Math.sin(phase * Math.PI) * 0.95;
        this.dummy.scale.set(s, s * 1.35, s);
        this.dummy.updateMatrix();
        this.sweatMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.sweatMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.sweatMesh.visible = false;
    }
  }

  dispose() {
    this.ambientMat.dispose();
    this.sparkMat.dispose();
    this.heartMat.dispose();
    this.sweatMat.dispose();
  }
}
