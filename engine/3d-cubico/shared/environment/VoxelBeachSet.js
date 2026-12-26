import * as THREE from "../../lib/three/three.module.js";
import { clamp, mulberry32 } from "../prng.js";
import { sharedPool } from "../core/ResourcePool.js";
import {
  makeGrassTopTexture,
  makeLeafTexture,
  makeBarkTexture,
  makeVoxelWaterTexture,
  makeVoxelCobbleTexture,
  makeWoodPlankTexture,
} from "../textures.js";

/**
 * Reusable Sunny Voxel Beach + Night/Flashback Environment:
 * - Multi-tone sand shore, animated turquoise ocean waves & foam
 * - Swaying voxel palm trees, beach umbrella, drifting clouds
 * - Night mode (moon + stars + glowing cyan smartphone light)
 * - Flashback mode (cool desaturated ambiance + voxel suitcase prop)
 */
export function createVoxelBeachSet(pool = sharedPool) {
  const scene = new THREE.Scene();

  // Sand ground (multi-tone voxel texture)
  const sandMat = new THREE.MeshStandardMaterial({
    map: makeGrassTopTexture("#E9C98B", 701, 14, 14, pool),
    roughness: 0.94,
  });
  const sand = new THREE.Mesh(pool.getBoxGeometry(48, 0.4, 34), sandMat);
  sand.position.set(0, -0.2, 2.0);
  sand.receiveShadow = true;
  scene.add(sand);

  // Wooden boardwalk / pier path
  const woodMat = new THREE.MeshStandardMaterial({
    map: makeWoodPlankTexture("#9C6B43", 702, 4, 2, pool),
    roughness: 0.88,
  });
  const boardwalk = new THREE.Mesh(pool.getBoxGeometry(5.6, 0.08, 12.0), woodMat);
  boardwalk.position.set(0, 0.02, 1.5);
  boardwalk.receiveShadow = true;
  scene.add(boardwalk);

  // Animated turquoise ocean tiles in background
  const waterMat = new THREE.MeshStandardMaterial({
    map: makeVoxelWaterTexture("#06B6D4", 703, 6, 4, pool),
    roughness: 0.28,
    metalness: 0.12,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    map: makeVoxelCobbleTexture("#E0F2FE", 704, 4, 1, pool),
    roughness: 0.65,
  });
  const oceanTiles = [];
  for (let gx = -5; gx <= 5; gx++) {
    const foam = new THREE.Mesh(pool.getBoxGeometry(3.2, 0.09, 1.2), foamMat);
    foam.position.set(gx * 3.1, 0.03, -10.8);
    scene.add(foam);
    oceanTiles.push({ mesh: foam, baseY: 0.03, baseZ: -10.8, phase: gx * 0.7, isFoam: true });

    for (let gz = 0; gz < 3; gz++) {
      const wave = new THREE.Mesh(pool.getBoxGeometry(3.2, 0.12, 3.6), waterMat);
      wave.position.set(gx * 3.1, -0.02, -13.2 - gz * 3.5);
      wave.receiveShadow = true;
      scene.add(wave);
      oceanTiles.push({ mesh: wave, baseY: -0.02, baseZ: -13.2 - gz * 3.5, phase: gx * 0.6 + gz * 1.1, isFoam: false });
    }
  }

  // Swaying voxel palm trees
  const barkMat = new THREE.MeshStandardMaterial({ map: makeBarkTexture(0, 705, pool), roughness: 0.92 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ map: makeLeafTexture("#2E8B57", 706, pool), roughness: 0.85 });
  const palms = [];
  [
    [-4.2, -5.2, 1.15],
    [4.4, -5.8, 1.05],
    [-6.2, -9.0, 1.25],
    [6.0, -9.2, 1.2],
  ].forEach(([px, pz, sc], idx) => {
    const palm = new THREE.Group();
    palm.position.set(px, 0, pz);
    const trunk = new THREE.Mesh(pool.getBoxGeometry(0.42 * sc, 3.6 * sc, 0.42 * sc), barkMat);
    trunk.position.y = 1.8 * sc;
    trunk.rotation.z = (px < 0 ? -1 : 1) * 0.08;
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set((px < 0 ? 1 : -1) * 0.15, 3.6 * sc, 0);
    for (let a = 0; a < 4; a++) {
      const frond = new THREE.Mesh(pool.getBoxGeometry(1.9 * sc, 0.22 * sc, 0.72 * sc), palmLeafMat);
      frond.rotation.y = (a * Math.PI) / 2 + 0.4;
      frond.rotation.z = -0.18;
      frond.position.x = Math.cos(frond.rotation.y) * 0.75 * sc;
      frond.position.z = -Math.sin(frond.rotation.y) * 0.75 * sc;
      frond.castShadow = true;
      crown.add(frond);
    }
    palm.add(crown);
    scene.add(palm);
    palms.push({ crown, phase: idx * 1.3 });
  });

  // Beach umbrella on the left
  const umbGroup = new THREE.Group();
  umbGroup.position.set(-2.9, 0, -2.5);
  const pole = new THREE.Mesh(pool.getBoxGeometry(0.14, 2.7, 0.14), woodMat);
  pole.position.y = 1.35;
  const umbRed = new THREE.MeshStandardMaterial({ color: "#F43F5E", roughness: 0.8 });
  const umbTop = new THREE.Mesh(pool.getBoxGeometry(2.2, 0.35, 2.2), umbRed);
  umbTop.position.y = 2.65;
  umbTop.castShadow = true;
  umbGroup.add(pole, umbTop);
  scene.add(umbGroup);

  // Drifting voxel clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.95, fog: false });
  const clouds = [];
  const cRand = mulberry32(777);
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    cg.add(new THREE.Mesh(pool.getBoxGeometry(2.8, 0.65, 1.2), cloudMat));
    const b2 = new THREE.Mesh(pool.getBoxGeometry(1.7, 0.55, 1.0), cloudMat);
    b2.position.set(0.3, 0.48, 0);
    cg.add(b2);
    const startX = -14 + i * 5.4;
    const y = 7.4 + cRand() * 2.4;
    const z = -19 - cRand() * 6;
    cg.position.set(startX, y, z);
    scene.add(cg);
    clouds.push({ mesh: cg, startX, y, z, speed: 0.42 + cRand() * 0.3 });
  }

  // Sun & Night Moon/Stars
  const sunMat = new THREE.MeshBasicMaterial({ color: "#FEF08A", fog: false, toneMapped: false });
  const sunDisc = new THREE.Mesh(pool.getBoxGeometry(2.6, 2.6, 0.5), sunMat);
  sunDisc.position.set(6.2, 10.4, -25.0);
  scene.add(sunDisc);

  const moonMat = new THREE.MeshBasicMaterial({ color: "#F8FAFC", transparent: true, opacity: 0, fog: false, toneMapped: false });
  const moonDisc = new THREE.Mesh(pool.getBoxGeometry(2.8, 2.8, 0.5), moonMat);
  moonDisc.position.set(-4.2, 9.8, -24.5);
  scene.add(moonDisc);

  const stars = [];
  const sRand = mulberry32(888);
  for (let i = 0; i < 24; i++) {
    const sm = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0, fog: false, toneMapped: false });
    const sz = 0.22 + sRand() * 0.14;
    const st = new THREE.Mesh(pool.getBoxGeometry(sz, sz, sz), sm);
    st.position.set((sRand() - 0.5) * 20, 5.2 + sRand() * 8.5, -22.5 - sRand() * 4);
    scene.add(st);
    stars.push({ mesh: st, mat: sm, phase: sRand() * Math.PI * 2 });
  }

  // Props: Voxel Suitcase (Scene 2) & Smartphone + Glow Light (Scene 3)
  const suitcase = new THREE.Group();
  const scMat = new THREE.MeshStandardMaterial({ color: "#0284C7", roughness: 0.6 });
  const scTrim = new THREE.MeshStandardMaterial({ color: "#FACC15", roughness: 0.5 });
  const scBody = new THREE.Mesh(pool.getBoxGeometry(0.55, 0.72, 0.28), scMat);
  scBody.position.y = 0.36;
  scBody.castShadow = true;
  const scHandle = new THREE.Mesh(pool.getBoxGeometry(0.24, 0.22, 0.08), scTrim);
  scHandle.position.y = 0.80;
  suitcase.add(scBody, scHandle);
  suitcase.visible = false;
  scene.add(suitcase);

  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(
    pool.getBoxGeometry(0.24, 0.42, 0.04),
    new THREE.MeshStandardMaterial({ color: "#0F172A", roughness: 0.4 })
  );
  const phoneScreen = new THREE.Mesh(
    pool.getBoxGeometry(0.20, 0.34, 0.045),
    new THREE.MeshBasicMaterial({ color: "#38BDF8", toneMapped: false })
  );
  phoneGroup.add(phoneBody, phoneScreen);
  phoneGroup.visible = false;
  scene.add(phoneGroup);

  const phoneLight = new THREE.PointLight("#38BDF8", 0, 5.5);
  scene.add(phoneLight);

  // Foreground palm frond for close-up depth
  const fgFrond = new THREE.Mesh(pool.getBoxGeometry(1.05, 0.45, 0.45), palmLeafMat);
  fgFrond.position.set(-1.45, 2.55, 1.95);
  fgFrond.rotation.z = -0.25;
  fgFrond.visible = false;
  scene.add(fgFrond);

  function update(t, { nightFactor = 0, showForeground = false, phonePos = null, suitcasePos = null } = {}) {
    const nf = clamp(nightFactor, 0, 1);

    oceanTiles.forEach((wt) => {
      wt.mesh.position.y = wt.baseY + Math.sin(t * 2.8 + wt.phase) * 0.04;
      if (wt.isFoam) {
        wt.mesh.position.z = wt.baseZ + Math.sin(t * 2.2 + wt.phase) * 0.22;
      }
    });

    palms.forEach((p) => {
      p.crown.rotation.z = Math.sin(t * 1.5 + p.phase) * 0.055;
      p.crown.rotation.x = Math.cos(t * 1.1 + p.phase) * 0.035;
    });

    clouds.forEach((cl) => {
      const span = 30;
      cl.mesh.position.x = ((cl.startX + t * cl.speed + 15) % span) - 15;
    });

    sunDisc.visible = nf < 0.85;
    moonDisc.visible = nf > 0.15;
    moonMat.opacity = nf;
    stars.forEach((st) => {
      st.mesh.visible = nf > 0.2;
      st.mat.opacity = nf * (0.65 + 0.35 * Math.sin(t * 3.2 + st.phase));
    });

    umbGroup.visible = nf < 0.5;
    fgFrond.visible = showForeground;

    if (suitcasePos) {
      suitcase.visible = true;
      suitcase.position.set(suitcasePos[0], suitcasePos[1], suitcasePos[2]);
    } else {
      suitcase.visible = false;
    }

    if (phonePos) {
      phoneGroup.visible = true;
      phoneGroup.position.set(phonePos[0], phonePos[1], phonePos[2]);
      phoneGroup.rotation.x = -0.55;
      phoneLight.position.set(phonePos[0], phonePos[1] + 0.15, phonePos[2] + 0.15);
      phoneLight.intensity = 2.6;
    } else {
      phoneGroup.visible = false;
      phoneLight.intensity = 0;
    }
  }

  return { scene, update };
}
