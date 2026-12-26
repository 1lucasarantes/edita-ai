import * as THREE from "../../lib/three/three.module.js";
import { sharedPool } from "../core/ResourcePool.js";
import {
  makeWoodPlankTexture,
  makeVoxelCobbleTexture,
} from "../textures.js";

/**
 * Reusable cozy voxel apartment interior group for Part 2 openings:
 * - VERDADE mode: night window with moon glow, warm lamp accent
 * - CONTRATO mode: morning sunlit window, breakfast table, orange juice glass,
 *   and Mom's baby-names paper list prop.
 * Toggled cleanly on/off so the exterior VoxelBeachSet remains pristine.
 */
export function createVoxelApartmentGroup(pool = sharedPool) {
  const group = new THREE.Group();
  group.visible = false;

  // Warm hardwood floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: makeWoodPlankTexture("#7C5333", 801, 6, 4, pool),
    roughness: 0.85,
  });
  const floor = new THREE.Mesh(pool.getBoxGeometry(10.0, 0.24, 8.0), floorMat);
  floor.position.set(0, -0.10, 0.8);
  floor.receiveShadow = true;
  group.add(floor);

  // Soft plaster back & side walls (distinct tones for night vs morning)
  const wallMat = new THREE.MeshStandardMaterial({
    color: "#3B374B",
    roughness: 0.92,
  });
  const backWall = new THREE.Mesh(pool.getBoxGeometry(10.0, 5.2, 0.3), wallMat);
  backWall.position.set(0, 2.5, -2.4);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(pool.getBoxGeometry(0.3, 5.2, 8.0), wallMat);
  leftWall.position.set(-4.6, 2.5, 1.4);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(pool.getBoxGeometry(0.3, 5.2, 8.0), wallMat);
  rightWall.position.set(4.6, 2.5, 1.4);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Window frame on back wall
  const frameMat = new THREE.MeshStandardMaterial({
    color: "#F1F5F9",
    roughness: 0.65,
  });
  const winPaneMat = new THREE.MeshBasicMaterial({
    color: "#1E3A8A",
    toneMapped: false,
  });
  const winPane = new THREE.Mesh(pool.getBoxGeometry(2.8, 1.9, 0.08), winPaneMat);
  winPane.position.set(0.0, 2.35, -2.24);
  group.add(winPane);

  const frameTop = new THREE.Mesh(pool.getBoxGeometry(3.1, 0.16, 0.16), frameMat);
  frameTop.position.set(0, 3.32, -2.22);
  const frameBot = new THREE.Mesh(pool.getBoxGeometry(3.1, 0.16, 0.16), frameMat);
  frameBot.position.set(0, 1.38, -2.22);
  const frameL = new THREE.Mesh(pool.getBoxGeometry(0.16, 2.1, 0.16), frameMat);
  frameL.position.set(-1.46, 2.35, -2.22);
  const frameR = new THREE.Mesh(pool.getBoxGeometry(0.16, 2.1, 0.16), frameMat);
  frameR.position.set(1.46, 2.35, -2.22);
  const frameMidV = new THREE.Mesh(pool.getBoxGeometry(0.10, 1.95, 0.12), frameMat);
  frameMidV.position.set(0, 2.35, -2.21);
  group.add(frameTop, frameBot, frameL, frameR, frameMidV);

  // Night floor lamp (left corner)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.35, 0, -1.25);
  const lampPole = new THREE.Mesh(
    pool.getBoxGeometry(0.10, 1.9, 0.10),
    new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.5 })
  );
  lampPole.position.y = 0.95;
  const lampShade = new THREE.Mesh(
    pool.getBoxGeometry(0.58, 0.44, 0.58),
    new THREE.MeshStandardMaterial({
      color: "#FDE68A",
      emissive: "#F59E0B",
      emissiveIntensity: 0.55,
      roughness: 0.7,
    })
  );
  lampShade.position.y = 2.02;
  lampGroup.add(lampPole, lampShade);
  const lampLight = new THREE.PointLight("#FCD34D", 1.6, 6.5);
  lampLight.position.set(0, 2.0, 0.4);
  lampGroup.add(lampLight);
  group.add(lampGroup);

  // Subtle wall painting / tile accent
  const artFrame = new THREE.Mesh(
    pool.getBoxGeometry(1.1, 0.85, 0.08),
    new THREE.MeshStandardMaterial({
      map: makeVoxelCobbleTexture("#E2E8F0", 802, 2, 2, pool),
      roughness: 0.8,
    })
  );
  artFrame.position.set(-2.45, 2.4, -2.22);
  group.add(artFrame);

  // Cozy rug on floor
  const rug = new THREE.Mesh(
    pool.getBoxGeometry(3.6, 0.04, 2.6),
    new THREE.MeshStandardMaterial({ color: "#7F1D1D", roughness: 0.95 })
  );
  rug.position.set(0, 0.03, 0.8);
  rug.receiveShadow = true;
  group.add(rug);

  // Breakfast Table (visible in CONTRATO mode)
  const breakfastGroup = new THREE.Group();
  const tableTop = new THREE.Mesh(
    pool.getBoxGeometry(2.6, 0.14, 1.15),
    new THREE.MeshStandardMaterial({
      map: makeWoodPlankTexture("#D6A77A", 803, 3, 2, pool),
      roughness: 0.65,
    })
  );
  tableTop.position.set(0, 0.88, 1.05);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  breakfastGroup.add(tableTop);

  const legMat = new THREE.MeshStandardMaterial({ color: "#8B5E3C", roughness: 0.8 });
  [
    [-1.12, 0.44, 0.62],
    [1.12, 0.44, 0.62],
    [-1.12, 0.44, 1.48],
    [1.12, 0.44, 1.48],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(pool.getBoxGeometry(0.14, 0.88, 0.14), legMat);
    leg.position.set(lx, ly, lz);
    breakfastGroup.add(leg);
  });

  // Plates & coffee mug
  const plateMat = new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.4 });
  [-0.78, 0.0, 0.78].forEach((px) => {
    const plate = new THREE.Mesh(pool.getBoxGeometry(0.38, 0.05, 0.38), plateMat);
    plate.position.set(px, 0.98, 1.05);
    breakfastGroup.add(plate);
  });

  // Croissant / bread
  const breadMat = new THREE.MeshStandardMaterial({ color: "#D97706", roughness: 0.85 });
  const bread = new THREE.Mesh(pool.getBoxGeometry(0.24, 0.11, 0.18), breadMat);
  bread.position.set(0.0, 1.05, 1.05);
  breakfastGroup.add(bread);

  // Orange juice glass on the table
  const juiceGlass = new THREE.Group();
  const glassOuter = new THREE.Mesh(
    pool.getBoxGeometry(0.14, 0.24, 0.14),
    new THREE.MeshStandardMaterial({ color: "#E0F2FE", transparent: true, opacity: 0.45, roughness: 0.15 })
  );
  const juiceFill = new THREE.Mesh(
    pool.getBoxGeometry(0.11, 0.17, 0.11),
    new THREE.MeshStandardMaterial({ color: "#F97316", roughness: 0.35 })
  );
  juiceFill.position.y = -0.02;
  juiceGlass.add(glassOuter, juiceFill);
  juiceGlass.position.set(-0.48, 1.08, 1.24);
  breakfastGroup.add(juiceGlass);

  // Baby names paper list held in front of Mom
  const listPaper = new THREE.Group();
  const paperSheet = new THREE.Mesh(
    pool.getBoxGeometry(0.46, 0.56, 0.03),
    new THREE.MeshStandardMaterial({ color: "#FEFCE8", roughness: 0.85 })
  );
  listPaper.add(paperSheet);
  const lineMat = new THREE.MeshBasicMaterial({ color: "#1E293B" });
  for (let i = 0; i < 4; i++) {
    const ln = new THREE.Mesh(pool.getBoxGeometry(0.32, 0.035, 0.04), lineMat);
    ln.position.set(0, 0.14 - i * 0.10, 0.01);
    listPaper.add(ln);
  }
  const titleBar = new THREE.Mesh(
    pool.getBoxGeometry(0.36, 0.055, 0.04),
    new THREE.MeshBasicMaterial({ color: "#E11D48" })
  );
  titleBar.position.set(0, 0.22, 0.01);
  listPaper.add(titleBar);
  listPaper.position.set(0.0, 1.38, 0.86);
  listPaper.rotation.x = -0.18;
  listPaper.rotation.z = 0.06;
  breakfastGroup.add(listPaper);

  group.add(breakfastGroup);

  function update({ visible = false, mode = "night", juiceTilt = 0, listBob = 0 } = {}) {
    group.visible = visible;
    if (!visible) return;

    if (mode === "morning") {
      wallMat.color.set("#FEF3C7");
      winPaneMat.color.set("#7DD3FC");
      rug.material.color.set("#0F766E");
      lampGroup.visible = false;
      lampLight.intensity = 0;
      breakfastGroup.visible = true;
      juiceGlass.rotation.z = juiceTilt;
      listPaper.position.y = 1.40 + listBob * 0.06;
      listPaper.rotation.z = 0.06 + listBob * 0.08;
    } else {
      wallMat.color.set("#2E2C42");
      winPaneMat.color.set("#1E3A8A");
      rug.material.color.set("#4C1D38");
      lampGroup.visible = true;
      lampLight.intensity = 1.4;
      breakfastGroup.visible = false;
    }
  }

  return { group, update };
}
