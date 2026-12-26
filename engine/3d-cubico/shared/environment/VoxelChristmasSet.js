import * as THREE from "../../lib/three/three.module.js";
import { sharedPool } from "../core/ResourcePool.js";
import { makeWoodPlankTexture, makeVoxelCobbleTexture } from "../textures.js";

/**
 * Reusable cozy voxel holiday apartment set:
 * - Hardwood floor, warm cream/burgundy holiday walls, starry night window
 * - Layered Voxel Christmas Tree with golden star topper, 20+ toggleable lights,
 *   plus a custom heart ornament hanging slot
 * - Festive dinner table with red runner, candles, plates & chairs
 * - Wall clock showing 23:00
 * - Apartment front door & entryway on the right side
 * - Floor garland & soft red holiday rug
 */
export function createVoxelChristmasGroup(pool = sharedPool) {
  const group = new THREE.Group();
  group.visible = false;

  // 1. Hardwood floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: makeWoodPlankTexture("#6D4428", 1201, 6, 5, pool),
    roughness: 0.84,
  });
  const floor = new THREE.Mesh(pool.getBoxGeometry(11.0, 0.24, 9.0), floorMat);
  floor.position.set(0, -0.10, 0.6);
  floor.receiveShadow = true;
  group.add(floor);

  // Festive red & gold holiday rug
  const rug = new THREE.Mesh(
    pool.getBoxGeometry(4.4, 0.04, 3.1),
    new THREE.MeshStandardMaterial({ color: "#7F1D1D", roughness: 0.94 })
  );
  rug.position.set(-0.2, 0.03, 0.75);
  rug.receiveShadow = true;
  group.add(rug);
  const rugBorder = new THREE.Mesh(
    pool.getBoxGeometry(4.65, 0.03, 3.35),
    new THREE.MeshStandardMaterial({ color: "#B45309", roughness: 0.88 })
  );
  rugBorder.position.set(-0.2, 0.025, 0.75);
  group.add(rugBorder);

  // 2. Warm holiday walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: "#3F2B2E",
    roughness: 0.92,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: "#F5E6D3",
    roughness: 0.78,
  });
  const backWall = new THREE.Mesh(pool.getBoxGeometry(11.0, 5.4, 0.3), wallMat);
  backWall.position.set(0, 2.6, -2.55);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(pool.getBoxGeometry(0.3, 5.4, 9.0), wallMat);
  leftWall.position.set(-5.2, 2.6, 1.5);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(pool.getBoxGeometry(0.3, 5.4, 9.0), wallMat);
  rightWall.position.set(5.2, 2.6, 1.5);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Baseboard trim
  const baseBack = new THREE.Mesh(pool.getBoxGeometry(10.6, 0.22, 0.36), trimMat);
  baseBack.position.set(0, 0.11, -2.50);
  group.add(baseBack);

  // 3. Starry night window on back-center wall
  const winPaneMat = new THREE.MeshBasicMaterial({ color: "#0F1E42", toneMapped: false });
  const winPane = new THREE.Mesh(pool.getBoxGeometry(2.6, 1.8, 0.08), winPaneMat);
  winPane.position.set(-0.15, 2.45, -2.38);
  group.add(winPane);

  // Crisp stars in window
  const starMat = new THREE.MeshBasicMaterial({ color: "#FEF9C3", toneMapped: false });
  [
    [-0.95, 2.95], [-0.4, 2.65], [0.25, 3.05], [0.75, 2.7], [0.05, 2.25], [-0.72, 2.2],
  ].forEach(([sx, sy]) => {
    const s = new THREE.Mesh(pool.getBoxGeometry(0.06, 0.06, 0.05), starMat);
    s.position.set(sx, sy, -2.32);
    group.add(s);
  });

  // Moon glow square
  const moon = new THREE.Mesh(
    pool.getBoxGeometry(0.32, 0.32, 0.05),
    new THREE.MeshBasicMaterial({ color: "#FEF3C7", toneMapped: false })
  );
  moon.position.set(0.65, 2.92, -2.32);
  group.add(moon);

  // Window frame + snow-dusted sill
  const fTop = new THREE.Mesh(pool.getBoxGeometry(2.9, 0.15, 0.16), trimMat);
  fTop.position.set(-0.15, 3.38, -2.35);
  const fBot = new THREE.Mesh(pool.getBoxGeometry(2.9, 0.15, 0.22), trimMat);
  fBot.position.set(-0.15, 1.50, -2.33);
  const fL = new THREE.Mesh(pool.getBoxGeometry(0.15, 2.0, 0.16), trimMat);
  fL.position.set(-1.52, 2.44, -2.35);
  const fR = new THREE.Mesh(pool.getBoxGeometry(0.15, 2.0, 0.16), trimMat);
  fR.position.set(1.22, 2.44, -2.35);
  const fMidV = new THREE.Mesh(pool.getBoxGeometry(0.09, 1.85, 0.12), trimMat);
  fMidV.position.set(-0.15, 2.44, -2.34);
  const fMidH = new THREE.Mesh(pool.getBoxGeometry(2.65, 0.09, 0.12), trimMat);
  fMidH.position.set(-0.15, 2.44, -2.34);
  group.add(fTop, fBot, fL, fR, fMidV, fMidH);

  // Festive garland across top of back wall (with toggleable tiny bulbs)
  const garlandMat = new THREE.MeshStandardMaterial({ color: "#166534", roughness: 0.9 });
  const garlandBulbs = [];
  for (let i = -8; i <= 8; i++) {
    const gx = i * 0.48;
    const gy = 3.72 - Math.abs(Math.sin(i * 0.55)) * 0.20;
    const leaf = new THREE.Mesh(pool.getBoxGeometry(0.46, 0.18, 0.18), garlandMat);
    leaf.position.set(gx, gy, -2.32);
    group.add(leaf);
    if (i % 2 === 0) {
      const col = i % 4 === 0 ? "#FACC15" : "#FB7185";
      const bm = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.4,
        roughness: 0.35,
      });
      const b = new THREE.Mesh(pool.getBoxGeometry(0.10, 0.10, 0.10), bm);
      b.position.set(gx, gy - 0.12, -2.23);
      group.add(b);
      garlandBulbs.push({ mat: bm, baseColor: col });
    }
  }

  // 4. Wall Clock showing 23:00 (back wall, right of window)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(1.95, 2.75, -2.32);
  const clockRim = new THREE.Mesh(
    pool.getBoxGeometry(0.86, 0.86, 0.10),
    new THREE.MeshStandardMaterial({ color: "#92400E", roughness: 0.65 })
  );
  const clockFace = new THREE.Mesh(
    pool.getBoxGeometry(0.72, 0.72, 0.11),
    new THREE.MeshStandardMaterial({ color: "#FFFBEB", roughness: 0.45 })
  );
  // Hour ticks (12, 3, 6, 9, and 11)
  const tickMat = new THREE.MeshBasicMaterial({ color: "#1E293B" });
  [
    [0, 0.28], [0.28, 0], [0, -0.28], [-0.28, 0], [-0.14, 0.24],
  ].forEach(([tx, ty]) => {
    const tk = new THREE.Mesh(pool.getBoxGeometry(0.05, 0.05, 0.13), tickMat);
    tk.position.set(tx, ty, 0.02);
    clockGroup.add(tk);
  });
  // Minute hand pointing straight up (12)
  const minHand = new THREE.Mesh(
    pool.getBoxGeometry(0.04, 0.26, 0.13),
    new THREE.MeshBasicMaterial({ color: "#0F172A" })
  );
  minHand.position.set(0, 0.11, 0.03);
  // Hour hand pointing to 11 o'clock (30 deg left of 12)
  const hourHand = new THREE.Mesh(
    pool.getBoxGeometry(0.055, 0.19, 0.13),
    new THREE.MeshBasicMaterial({ color: "#DC2626" })
  );
  hourHand.position.set(-0.045, 0.075, 0.035);
  hourHand.rotation.z = Math.PI / 6;
  const centerPin = new THREE.Mesh(
    pool.getBoxGeometry(0.07, 0.07, 0.14),
    new THREE.MeshBasicMaterial({ color: "#DC2626" })
  );
  centerPin.position.z = 0.04;
  clockGroup.add(clockRim, clockFace, minHand, hourHand, centerPin);
  group.add(clockGroup);

  // 5. Apartment Front Door (right back wall)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(3.55, 0, -2.35);
  const doorFrame = new THREE.Mesh(
    pool.getBoxGeometry(1.52, 3.05, 0.14),
    trimMat
  );
  doorFrame.position.y = 1.525;
  const doorPanel = new THREE.Mesh(
    pool.getBoxGeometry(1.28, 2.86, 0.18),
    new THREE.MeshStandardMaterial({
      map: makeWoodPlankTexture("#5B3420", 1205, 2, 4, pool),
      roughness: 0.78,
    })
  );
  doorPanel.position.y = 1.43;
  const doorHandle = new THREE.Mesh(
    pool.getBoxGeometry(0.10, 0.10, 0.24),
    new THREE.MeshStandardMaterial({ color: "#FACC15", metalness: 0.7, roughness: 0.3 })
  );
  doorHandle.position.set(-0.46, 1.32, 0.08);
  // Small holiday wreath on door
  const wreath = new THREE.Mesh(
    pool.getBoxGeometry(0.46, 0.46, 0.08),
    new THREE.MeshStandardMaterial({ color: "#15803D", roughness: 0.85 })
  );
  wreath.position.set(0, 2.08, 0.12);
  const wreathBow = new THREE.Mesh(
    pool.getBoxGeometry(0.16, 0.12, 0.10),
    new THREE.MeshStandardMaterial({ color: "#DC2626", roughness: 0.6 })
  );
  wreathBow.position.set(0, 2.30, 0.14);
  doorGroup.add(doorFrame, doorPanel, doorHandle, wreath, wreathBow);
  group.add(doorGroup);

  // 6. Voxel Christmas Tree (left side of apartment)
  const treeGroup = new THREE.Group();
  treeGroup.position.set(-2.45, 0, -1.05);

  const trunk = new THREE.Mesh(
    pool.getBoxGeometry(0.42, 0.68, 0.42),
    new THREE.MeshStandardMaterial({ color: "#5C3A21", roughness: 0.92 })
  );
  trunk.position.y = 0.34;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  const pineDark = new THREE.MeshStandardMaterial({ color: "#14532D", roughness: 0.88 });
  const pineMid = new THREE.MeshStandardMaterial({ color: "#166534", roughness: 0.86 });
  const tiers = [
    { y: 0.95, w: 2.05, h: 0.72, mat: pineDark },
    { y: 1.56, w: 1.66, h: 0.66, mat: pineMid },
    { y: 2.12, w: 1.28, h: 0.60, mat: pineDark },
    { y: 2.62, w: 0.92, h: 0.54, mat: pineMid },
    { y: 3.04, w: 0.56, h: 0.44, mat: pineDark },
  ];
  tiers.forEach((tr) => {
    const m = new THREE.Mesh(pool.getBoxGeometry(tr.w, tr.h, tr.w), tr.mat);
    m.position.y = tr.y;
    m.castShadow = true;
    m.receiveShadow = true;
    treeGroup.add(m);
  });

  // Golden star topper
  const starTopMat = new THREE.MeshStandardMaterial({
    color: "#FACC15",
    emissive: "#F59E0B",
    emissiveIntensity: 1.6,
    roughness: 0.28,
  });
  const starTopA = new THREE.Mesh(pool.getBoxGeometry(0.40, 0.40, 0.14), starTopMat);
  starTopA.position.y = 3.46;
  const starTopB = new THREE.Mesh(pool.getBoxGeometry(0.32, 0.32, 0.14), starTopMat);
  starTopB.position.y = 3.46;
  starTopB.rotation.z = Math.PI / 4;
  treeGroup.add(starTopA, starTopB);

  // Decorative voxel tree lights (20 bulbs around front & sides)
  const treeBulbs = [];
  const palette = ["#FACC15", "#FB7185", "#FEF08A", "#38BDF8", "#F97316"];
  const bulbSpecs = [
    [-0.75, 0.88, 1.02], [-0.25, 1.05, 1.04], [0.35, 0.86, 1.03], [0.80, 1.08, 1.02],
    [1.04, 0.92, 0.30], [1.04, 1.06, -0.35],
    [-0.62, 1.48, 0.85], [-0.08, 1.66, 0.86], [0.55, 1.50, 0.84], [0.85, 1.62, 0.25],
    [-0.45, 2.08, 0.66], [0.12, 2.22, 0.67], [0.52, 2.04, 0.65], [0.66, 2.15, 0.08],
    [-0.28, 2.58, 0.48], [0.24, 2.70, 0.48], [0.47, 2.54, 0.12],
    [-0.14, 3.00, 0.30], [0.16, 3.10, 0.30], [0.0, 2.94, 0.31],
  ];
  bulbSpecs.forEach(([bx, by, bz], idx) => {
    const col = palette[idx % palette.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.65,
      roughness: 0.25,
    });
    const bulb = new THREE.Mesh(pool.getBoxGeometry(0.13, 0.13, 0.13), mat);
    bulb.position.set(bx, by, bz);
    treeGroup.add(bulb);
    treeBulbs.push({ mat, baseColor: col, phase: idx * 0.7 });
  });

  // Tree warm point light (toggled on/off and boosted during golden relight!)
  const treeLight = new THREE.PointLight("#FCD34D", 2.1, 7.8);
  treeLight.position.set(0.3, 2.2, 1.4);
  treeGroup.add(treeLight);

  // Gifts stacked under tree
  const giftSpecs = [
    { pos: [-0.72, 0.22, 0.92], sz: [0.46, 0.44, 0.44], col: "#DC2626", rib: "#FACC15" },
    { pos: [0.58, 0.18, 0.98], sz: [0.38, 0.36, 0.38], col: "#1D4ED8", rib: "#E0F2FE" },
    { pos: [-0.15, 0.16, 1.12], sz: [0.42, 0.32, 0.34], col: "#B45309", rib: "#FEF08A" },
  ];
  giftSpecs.forEach((gs) => {
    const box = new THREE.Mesh(
      pool.getBoxGeometry(...gs.sz),
      new THREE.MeshStandardMaterial({ color: gs.col, roughness: 0.6 })
    );
    box.position.set(...gs.pos);
    box.castShadow = true;
    const rib = new THREE.Mesh(
      pool.getBoxGeometry(gs.sz[0] + 0.03, gs.sz[1] + 0.03, 0.07),
      new THREE.MeshStandardMaterial({ color: gs.rib, roughness: 0.4 })
    );
    rib.position.set(...gs.pos);
    treeGroup.add(box, rib);
  });

  // Special heart ornament hanging slot on front-right of tree
  const ornamentGroup = new THREE.Group();
  ornamentGroup.position.set(0.46, 1.72, 0.90);
  const ornHook = new THREE.Mesh(
    pool.getBoxGeometry(0.03, 0.12, 0.03),
    new THREE.MeshBasicMaterial({ color: "#FACC15" })
  );
  ornHook.position.y = 0.14;
  const ornBody = new THREE.Mesh(
    pool.getBoxGeometry(0.28, 0.28, 0.09),
    new THREE.MeshStandardMaterial({
      color: "#F43F5E",
      emissive: "#E11D48",
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  const ornTrim = new THREE.Mesh(
    pool.getBoxGeometry(0.20, 0.06, 0.11),
    new THREE.MeshBasicMaterial({ color: "#FEF08A" })
  );
  ornTrim.position.y = 0.0;
  ornamentGroup.add(ornHook, ornBody, ornTrim);
  ornamentGroup.visible = false;
  treeGroup.add(ornamentGroup);

  group.add(treeGroup);

  // 7. Festive Christmas Eve Dinner Table (center-right foreground/midground)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0.65, 0, 1.05);

  const tableTop = new THREE.Mesh(
    pool.getBoxGeometry(2.95, 0.14, 1.32),
    new THREE.MeshStandardMaterial({
      map: makeWoodPlankTexture("#7C4D2B", 1209, 3, 2, pool),
      roughness: 0.62,
    })
  );
  tableTop.position.y = 0.88;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  // Festive crimson table runner
  const runner = new THREE.Mesh(
    pool.getBoxGeometry(2.85, 0.03, 0.56),
    new THREE.MeshStandardMaterial({ color: "#991B1B", roughness: 0.86 })
  );
  runner.position.y = 0.96;
  tableGroup.add(runner);

  // Table legs
  const legMat = new THREE.MeshStandardMaterial({ color: "#4A2E1A", roughness: 0.82 });
  [
    [-1.28, 0.44, -0.50], [1.28, 0.44, -0.50],
    [-1.28, 0.44, 0.50], [1.28, 0.44, 0.50],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(pool.getBoxGeometry(0.14, 0.88, 0.14), legMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    tableGroup.add(leg);
  });

  // Plates & gold accents
  const plateMat = new THREE.MeshStandardMaterial({ color: "#FFFDF5", roughness: 0.35 });
  [-0.95, -0.32, 0.32, 0.95].forEach((px) => {
    const pl = new THREE.Mesh(pool.getBoxGeometry(0.36, 0.04, 0.36), plateMat);
    pl.position.set(px, 0.98, 0.32);
    tableGroup.add(pl);
  });

  // Centerpiece candles (warm gentle glow, never blown out)
  const candleGlows = [];
  [-0.45, 0.45].forEach((cx) => {
    const cStick = new THREE.Mesh(
      pool.getBoxGeometry(0.10, 0.28, 0.10),
      new THREE.MeshStandardMaterial({ color: "#FEF3C7", roughness: 0.65 })
    );
    cStick.position.set(cx, 1.11, -0.10);
    const flameMat = new THREE.MeshBasicMaterial({ color: "#FDE047", toneMapped: false });
    const flame = new THREE.Mesh(pool.getBoxGeometry(0.06, 0.10, 0.06), flameMat);
    flame.position.set(cx, 1.30, -0.10);
    tableGroup.add(cStick, flame);
    candleGlows.push(flameMat);
  });

  // Chairs (pullable chair beside Mom!)
  const chairMat = new THREE.MeshStandardMaterial({ color: "#5C3A21", roughness: 0.78 });
  function makeChair() {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(pool.getBoxGeometry(0.56, 0.09, 0.54), chairMat);
    seat.position.y = 0.52;
    const back = new THREE.Mesh(pool.getBoxGeometry(0.56, 0.62, 0.09), chairMat);
    back.position.set(0, 0.86, -0.23);
    [[-0.22, -0.21], [0.22, -0.21], [-0.22, 0.21], [0.22, 0.21]].forEach(([lx, lz]) => {
      const lg = new THREE.Mesh(pool.getBoxGeometry(0.08, 0.52, 0.08), chairMat);
      lg.position.set(lx, 0.26, lz);
      ch.add(lg);
    });
    ch.add(seat, back);
    return ch;
  }
  const chairMom = makeChair();
  chairMom.position.set(-0.35, 0, -0.82);
  const chairGuest = makeChair();
  chairGuest.position.set(0.55, 0, -0.82);
  tableGroup.add(chairMom, chairGuest);

  group.add(tableGroup);

  // Subtle decorative wall art
  const artFrame = new THREE.Mesh(
    pool.getBoxGeometry(1.0, 0.78, 0.08),
    new THREE.MeshStandardMaterial({
      map: makeVoxelCobbleTexture("#E2E8F0", 1215, 2, 2, pool),
      roughness: 0.82,
    })
  );
  artFrame.position.set(-2.55, 2.55, -2.36);
  group.add(artFrame);

  function update({
    visible = false,
    t = 0,
    treeLightsLevel = 1.0, // 0 = off (blackout), 1 = warm normal, 1.45 = golden relight peak
    showTable = true,
    showOrnament = false,
    ornamentPop = 1.0,
    chairGuestOffsetX = 0.0,
  } = {}) {
    group.visible = visible;
    if (!visible) return;

    tableGroup.visible = showTable;
    chairGuest.position.x = 0.55 + chairGuestOffsetX;

    ornamentGroup.visible = showOrnament;
    if (showOrnament) {
      ornamentGroup.scale.setScalar(Math.max(0.01, ornamentPop));
      ornamentGroup.rotation.z = Math.sin(t * 3.8) * 0.09;
    }

    const lv = Math.max(0, treeLightsLevel);
    treeBulbs.forEach((b) => {
      const twinkle = 0.82 + 0.18 * Math.sin(t * 4.2 + b.phase);
      b.mat.emissiveIntensity = lv * 1.55 * twinkle;
      if (lv <= 0.05) {
        b.mat.color.set("#1F2937");
      } else if (lv > 1.15) {
        b.mat.color.set("#FEF08A");
        b.mat.emissive.set("#FACC15");
      } else {
        b.mat.color.set(b.baseColor);
        b.mat.emissive.set(b.baseColor);
      }
    });

    garlandBulbs.forEach((gb, idx) => {
      const twinkle = 0.86 + 0.14 * Math.sin(t * 3.0 + idx);
      gb.mat.emissiveIntensity = lv * 1.25 * twinkle;
      gb.mat.color.set(lv <= 0.05 ? "#1F2937" : gb.baseColor);
    });

    starTopMat.emissiveIntensity = lv * 1.65;
    treeLight.intensity = lv * 2.05;
    candleGlows.forEach((cm) => {
      cm.color.set(lv <= 0.05 ? "#334155" : "#FDE047");
    });
  }

  return { group, update, chairGuest, ornamentGroup };
}
