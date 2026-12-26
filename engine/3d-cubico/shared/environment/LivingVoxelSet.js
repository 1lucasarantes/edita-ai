import * as THREE from "../../lib/three/three.module.js";
import { clamp, lerp, mulberry32 } from "../prng.js";
import { sharedPool } from "../core/ResourcePool.js";
import {
  makeWoodPlankTexture,
  makeStoneWallTexture,
  makeGrassTopTexture,
  makeLeafTexture,
  makeBarkTexture,
  makeVoxelCobbleTexture,
  makeVoxelWaterTexture,
  makeVoxelBannerTexture,
} from "../textures.js";

/**
 * Reusable Living Voxel Village Set with:
 * - Multi-tone textured cobblestone plaza, grass borders, timber cottages
 * - Animated voxel water pond, drifting clouds, swaying trees, waving flags
 * - Day sun disc / Night moon + twinkling stars + warm glowing windows & street lanterns
 * - Foreground depth prop (tree branch silhouette) for close-up parallax depth
 */
export function createLivingVoxelSet(pool = sharedPool) {
  const scene = new THREE.Scene();

  // Ground: varied voxel grass + cobblestone plaza
  const grassMat = new THREE.MeshStandardMaterial({
    map: makeGrassTopTexture("#2B6336", 801, 16, 16, pool),
    roughness: 0.94,
  });
  const ground = new THREE.Mesh(pool.getBoxGeometry(48, 0.4, 52), grassMat);
  ground.position.set(0, -0.2, -10);
  ground.receiveShadow = true;
  scene.add(ground);

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: makeVoxelCobbleTexture("#64748B", 802, 5, 6, pool),
    roughness: 0.90,
  });
  const plaza = new THREE.Mesh(pool.getBoxGeometry(7.2, 0.08, 16.0), cobbleMat);
  plaza.position.set(0, 0.02, -3.5);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Animated Voxel Water Pond on the right side
  const waterMat = new THREE.MeshStandardMaterial({
    map: makeVoxelWaterTexture("#0EA5E9", 803, 2, 2, pool),
    roughness: 0.25,
    metalness: 0.15,
  });
  const waterTiles = [];
  const pondBorder = new THREE.Mesh(
    pool.getBoxGeometry(3.4, 0.12, 4.4),
    new THREE.MeshStandardMaterial({
      map: makeStoneWallTexture("#475569", 804, 2, 2, pool),
      roughness: 0.9,
    })
  );
  pondBorder.position.set(5.4, 0.04, -2.5);
  pondBorder.receiveShadow = true;
  scene.add(pondBorder);

  for (let gx = 0; gx < 3; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const tile = new THREE.Mesh(pool.getBoxGeometry(0.95, 0.10, 0.95), waterMat);
      const bx = 4.45 + gx * 0.95;
      const bz = -3.9 + gz * 0.95;
      tile.position.set(bx, 0.07, bz);
      tile.receiveShadow = true;
      scene.add(tile);
      waterTiles.push({ mesh: tile, baseY: 0.07, phase: gx * 1.1 + gz * 0.8 });
    }
  }

  // Timber & stone cottages with warm night windows
  const wallMat = new THREE.MeshStandardMaterial({
    map: makeStoneWallTexture("#4A4542", 810, 2, 2, pool),
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: makeWoodPlankTexture("#7C5032", 811, 2, 1, pool),
    roughness: 0.86,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: makeWoodPlankTexture("#4C2F27", 812, 2, 2, pool),
    roughness: 0.88,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: "#334155",
    emissive: "#F59E0B",
    emissiveIntensity: 0.0,
    roughness: 0.4,
  });

  const cottageSpecs = [
    { x: -5.4, z: -2.0, ry: 0.18 },
    { x: -5.6, z: -9.0, ry: 0.08 },
    { x: 5.8, z: -9.4, ry: -0.14 },
  ];
  cottageSpecs.forEach((c) => {
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.ry;

    const body = new THREE.Mesh(pool.getBoxGeometry(3.4, 2.7, 3.2), wallMat);
    body.position.y = 1.35;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const beam = new THREE.Mesh(pool.getBoxGeometry(3.52, 0.28, 3.32), woodMat);
    beam.position.y = 2.68;
    g.add(beam);

    const roof1 = new THREE.Mesh(pool.getBoxGeometry(3.9, 0.55, 3.6), roofMat);
    roof1.position.y = 3.05;
    roof1.castShadow = true;
    g.add(roof1);

    const roof2 = new THREE.Mesh(pool.getBoxGeometry(2.7, 0.55, 3.1), roofMat);
    roof2.position.y = 3.55;
    g.add(roof2);

    const win = new THREE.Mesh(pool.getBoxGeometry(0.75, 0.75, 0.12), windowMat);
    win.position.set(c.x < 0 ? 1.68 : -1.68, 1.45, 0.4);
    win.rotation.y = Math.PI / 2;
    g.add(win);

    scene.add(g);
  });

  // Street lanterns with warm night glow
  const lanternPostMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.7 });
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: "#E2E8F0",
    emissive: "#FBBF24",
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });
  const lanternLights = [];
  [
    [-3.1, -1.2],
    [3.1, -1.2],
    [-3.1, -7.2],
    [3.1, -7.2],
  ].forEach(([lx, lz], idx) => {
    const post = new THREE.Mesh(pool.getBoxGeometry(0.18, 2.8, 0.18), lanternPostMat);
    post.position.set(lx, 1.4, lz);
    post.castShadow = true;
    scene.add(post);

    const bulb = new THREE.Mesh(pool.getBoxGeometry(0.36, 0.40, 0.36), lanternBulbMat);
    bulb.position.set(lx, 2.95, lz);
    scene.add(bulb);

    if (idx < 2) {
      const pt = new THREE.PointLight("#FBBF24", 0, 9.0);
      pt.position.set(lx, 2.9, lz);
      scene.add(pt);
      lanternLights.push({ light: pt, phase: idx * 1.9 });
    }
  });

  // Swaying voxel trees
  const barkMat = new THREE.MeshStandardMaterial({
    map: makeBarkTexture(0, 820, pool),
    roughness: 0.92,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: makeLeafTexture("#2A6F3B", 821, pool),
    roughness: 0.88,
  });
  const trees = [];
  [
    [-4.2, -5.6, 1.0],
    [4.4, -6.2, 1.1],
    [-2.5, -12.5, 1.25],
    [3.2, -13.0, 1.15],
  ].forEach(([tx, tz, sc], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(pool.getBoxGeometry(0.55 * sc, 2.4 * sc, 0.55 * sc), barkMat);
    trunk.position.y = 1.2 * sc;
    trunk.castShadow = true;
    tree.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 2.4 * sc;
    const c1 = new THREE.Mesh(pool.getBoxGeometry(2.1 * sc, 1.4 * sc, 2.1 * sc), leafMat);
    c1.position.y = 0.5 * sc;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(pool.getBoxGeometry(1.4 * sc, 0.9 * sc, 1.4 * sc), leafMat);
    c2.position.y = 1.35 * sc;
    c2.castShadow = true;
    canopy.add(c1, c2);
    tree.add(canopy);
    scene.add(tree);
    trees.push({ canopy, phase: idx * 1.4 });
  });

  // Waving voxel banners
  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeVoxelBannerTexture("#F59E0B", "#FEF3C7", 830, pool),
    roughness: 0.78,
  });
  const flags = [];
  [
    [-3.1, 2.55, -1.2],
    [3.1, 2.55, -1.2],
  ].forEach(([fx, fy, fz], idx) => {
    const flagGroup = new THREE.Group();
    flagGroup.position.set(fx, fy, fz);
    const segs = [];
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(pool.getBoxGeometry(0.28, 0.34, 0.05), bannerMat);
      seg.position.set((idx === 0 ? 1 : -1) * (0.22 + s * 0.27), 0, 0);
      flagGroup.add(seg);
      segs.push(seg);
    }
    scene.add(flagGroup);
    flags.push({ segs, phase: idx * 1.7 });
  });

  // Drifting voxel clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#F8FAFC",
    roughness: 0.95,
    fog: false,
  });
  const clouds = [];
  const cloudRand = mulberry32(905);
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(pool.getBoxGeometry(2.8, 0.65, 1.2), cloudMat);
    const b2 = new THREE.Mesh(pool.getBoxGeometry(1.7, 0.55, 1.0), cloudMat);
    b2.position.set(0.3, 0.48, 0);
    cg.add(b1, b2);
    const startX = -14 + i * 5.4;
    const y = 7.2 + cloudRand() * 2.8;
    const z = -18 - cloudRand() * 7;
    cg.position.set(startX, y, z);
    scene.add(cg);
    clouds.push({ mesh: cg, startX, y, z, speed: 0.45 + cloudRand() * 0.35 });
  }

  // Sun disc (day) & Moon + Stars (night)
  const sunMat = new THREE.MeshBasicMaterial({ color: "#FEF08A", fog: false, toneMapped: false });
  const sunDisc = new THREE.Mesh(pool.getBoxGeometry(2.6, 2.6, 0.5), sunMat);
  sunDisc.position.set(6.5, 10.2, -25.0);
  scene.add(sunDisc);

  const moonMat = new THREE.MeshBasicMaterial({
    color: "#F8FAFC",
    transparent: true,
    opacity: 0,
    fog: false,
    toneMapped: false,
  });
  const moonDisc = new THREE.Mesh(pool.getBoxGeometry(2.8, 2.8, 0.5), moonMat);
  moonDisc.position.set(-4.2, 9.8, -24.5);
  scene.add(moonDisc);

  const stars = [];
  const starRand = mulberry32(991);
  for (let i = 0; i < 24; i++) {
    const sm = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? "#BAE6FD" : "#FFFFFF",
      transparent: true,
      opacity: 0,
      fog: false,
      toneMapped: false,
    });
    const sz = 0.22 + starRand() * 0.16;
    const star = new THREE.Mesh(pool.getBoxGeometry(sz, sz, sz), sm);
    star.position.set(
      (starRand() - 0.5) * 20,
      5.2 + starRand() * 8.5,
      -22.5 - starRand() * 4.5
    );
    scene.add(star);
    stars.push({ mesh: star, mat: sm, phase: starRand() * Math.PI * 2 });
  }

  // Foreground depth prop (subtle out-of-focus branch/leaves at top-left edge during close-ups)
  const fgBranch = new THREE.Group();
  const fgLeaf = new THREE.Mesh(pool.getBoxGeometry(0.95, 0.55, 0.55), leafMat);
  fgLeaf.position.set(-1.35, 2.55, 1.85);
  fgLeaf.rotation.z = -0.25;
  fgBranch.add(fgLeaf);
  fgBranch.visible = false;
  scene.add(fgBranch);

  function update(t, { nightFactor = 0, showForeground = false } = {}) {
    const nf = clamp(nightFactor, 0, 1);

    // Water animation
    waterTiles.forEach((wt) => {
      wt.mesh.position.y = wt.baseY + Math.sin(t * 3.4 + wt.phase) * 0.025;
    });

    // Trees swaying in wind
    trees.forEach((tr) => {
      tr.canopy.rotation.z = Math.sin(t * 1.6 + tr.phase) * 0.045;
      tr.canopy.rotation.x = Math.cos(t * 1.2 + tr.phase) * 0.03;
    });

    // Waving flags
    flags.forEach((fl) => {
      fl.segs.forEach((seg, idx) => {
        seg.position.z = Math.sin(t * 6.5 - idx * 0.8 + fl.phase) * 0.08 * (idx + 1);
      });
    });

    // Drifting clouds
    clouds.forEach((cl) => {
      const span = 30;
      const x = ((cl.startX + t * cl.speed + 15) % span) - 15;
      cl.mesh.position.x = x;
      cl.mesh.position.y = cl.y + Math.sin(t * 0.6 + cl.startX) * 0.1;
    });

    // Day/Night sky bodies & warm lights
    sunDisc.visible = nf < 0.85;
    sunDisc.position.y = lerp(10.2, 4.0, nf);

    moonDisc.visible = nf > 0.15;
    moonMat.opacity = nf;

    stars.forEach((st) => {
      st.mesh.visible = nf > 0.2;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 3.2 + st.phase);
      st.mat.opacity = nf * twinkle;
    });

    windowMat.emissiveIntensity = nf * 1.8;
    lanternBulbMat.emissiveIntensity = nf * 2.2;
    lanternLights.forEach((ll) => {
      const flicker = 0.92 + 0.08 * Math.sin(t * 7.5 + ll.phase);
      ll.light.intensity = nf * 3.4 * flicker;
    });

    fgBranch.visible = showForeground;
    if (showForeground) {
      fgBranch.rotation.z = Math.sin(t * 1.5) * 0.03;
    }
  }

  function dispose() {
    grassMat.dispose();
    cobbleMat.dispose();
    waterMat.dispose();
    wallMat.dispose();
    woodMat.dispose();
    roofMat.dispose();
    windowMat.dispose();
    lanternPostMat.dispose();
    lanternBulbMat.dispose();
    barkMat.dispose();
    leafMat.dispose();
    bannerMat.dispose();
    cloudMat.dispose();
    sunMat.dispose();
    moonMat.dispose();
    stars.forEach((s) => s.mat.dispose());
  }

  return { scene, update, dispose };
}
