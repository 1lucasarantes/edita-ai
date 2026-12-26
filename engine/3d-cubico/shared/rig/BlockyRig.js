import * as THREE from "../../lib/three/three.module.js";
import { clamp, hashFloat } from "../prng.js";
import { sharedPool } from "../core/ResourcePool.js";
import {
  makeFabricTexture,
  makeFloralBlouseTexture,
  makeHairTexture,
  makeContactShadowTexture,
} from "../textures.js";

const BLACK_COLOR = new THREE.Color(0x000000);

function trackMat(list, mat) {
  mat.userData.origColor = mat.color.clone();
  mat.userData.origEmissive = mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000);
  list.push(mat);
  return mat;
}

/**
 * Deterministic per-character blinking every 2.0 to 4.0 seconds.
 */
export function computeCharacterBlink(t, seed = 10) {
  let cursor = (seed % 7) * 0.23;
  for (let idx = 0; idx < 240; idx++) {
    const interval = 2.0 + hashFloat(idx, seed + 71) * 2.0; // 2..4s
    const nextBlink = cursor + interval;
    if (t < nextBlink) {
      return 0;
    }
    const blinkDur = 0.14;
    if (t <= nextBlink + blinkDur) {
      const u = (t - nextBlink) / blinkDur;
      return Math.sin(u * Math.PI);
    }
    cursor = nextBlink + blinkDur;
  }
  return 0;
}

/**
 * Build a 3D voxel heart mesh for "inLove" eyes.
 */
function createVoxelHeartMesh(pool, mat) {
  const g = new THREE.Group();
  const px = 0.024;
  const box = pool.getBoxGeometry(px, px, 0.022);
  const coords = [
    [-1.5, 1], [-0.5, 1], [0.5, 1], [1.5, 1],
    [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
    [-1.5, -1], [-0.5, -1], [0.5, -1], [1.5, -1],
    [-0.5, -2], [0.5, -2],
    [0, -2.8],
  ];
  for (let i = 0; i < coords.length; i++) {
    const m = new THREE.Mesh(box, mat);
    m.position.set(coords[i][0] * px, coords[i][1] * px, 0);
    g.add(m);
  }
  return g;
}

/**
 * Upgraded articulated 3D blocky character with:
 * - Hip + Knee pivots on both legs
 * - Shoulder + Elbow pivots on both arms
 * - Neck + Torso + Living Face (blinking, lip sync, emotion mouths, heart eyes, gaze tracking)
 * - Shared geometry/texture pooling via ResourcePool
 */
export function createBlockyCharacter(config, pool = sharedPool) {
  const {
    name = "Character",
    seed = 10,
    skinHex = "#F1C29B",
    hairHex = "#5A3820",
    hairAccentHex = "#432815",
    hairStyle = "fringe", // "fringe" | "bob" | "curly" | "spiky" | "ponytail" | "highPonytail" | "long" | "bun"
    outfitType = "hoodie", // "hoodie" | "dress" | "blouse" | "beachDress"
    floralBlouse = false,
    grayTemples = false,
    hasGlasses = false,
    glassesHex = "#1E293B",
    hasHoopEarrings = false,
    hasBracelet = false,
    hasEyelashes = false,
    thinArchedBrows = false,
    lipstickHex = null,
    defaultBlush = 0,
    scale = 1.0,
    shirtHex = "#2E8B57",
    shirtPocketHex = "#226B42",
    shirtStripeHex = null,
    pantsHex = "#1F2430",
    shoeHex = "#374151",
    soleHex = "#E5E7EB",
    hasFistAura = false,
    auraHex = "#38BDF8",
  } = config;

  const trackedMats = [];

  const skinMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72, metalness: 0.02 })
  );
  const hairTex = makeHairTexture(hairHex, seed + 1, pool);
  const hairMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.85, metalness: 0.02 })
  );
  const hairAccentMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: hairAccentHex, roughness: 0.86, metalness: 0.02 })
  );
  const shirtTex = floralBlouse
    ? makeFloralBlouseTexture(shirtHex, seed + 2, pool)
    : makeFabricTexture(shirtHex, seed + 2, shirtStripeHex, pool);
  const shirtMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.82, metalness: 0.04 })
  );
  const pocketMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: shirtPocketHex, roughness: 0.84, metalness: 0.03 })
  );
  const stringMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: "#F1F5F9", roughness: 0.6, metalness: 0.05 })
  );
  const pantsTex = makeFabricTexture(pantsHex, seed + 3, null, pool);
  const pantsMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.88, metalness: 0.03 })
  );
  const shoeMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.78, metalness: 0.05 })
  );
  const soleMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: soleHex, roughness: 0.65, metalness: 0.04 })
  );
  const eyeWhiteMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.35 })
  );
  const pupilMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: "#141824", roughness: 0.25 })
  );
  const mouthDarkMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: "#2A1215", roughness: 0.6 })
  );
  const teethMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.4 })
  );
  const browMat = trackMat(
    trackedMats,
    new THREE.MeshStandardMaterial({ color: hairAccentHex, roughness: 0.85 })
  );
  const blushMat = new THREE.MeshBasicMaterial({
    color: "#FB7185",
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const heartMat = new THREE.MeshBasicMaterial({
    color: "#F43F5E",
    toneMapped: false,
  });

  // Root stands at floor y = 0
  const root = new THREE.Group();
  root.name = name;
  if (scale !== 1.0) {
    root.scale.setScalar(scale);
  }

  // Grounded contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(pool),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(pool.getPlaneGeometry(1.35, 1.35), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Pelvis / body container at hip height (0.78m)
  const HIP_HEIGHT = 0.78;
  const body = new THREE.Group();
  body.position.y = HIP_HEIGHT;
  root.add(body);

  // Articulated leg: hip pivot -> thigh -> knee pivot -> shin + shoe + sole
  function buildLeg(sideSign) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.175, 0, 0);

    const thigh = new THREE.Mesh(pool.getBoxGeometry(0.29, 0.34, 0.31), pantsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.34, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(pool.getBoxGeometry(0.28, 0.28, 0.30), pantsMat);
    shin.position.y = -0.14;
    shin.castShadow = true;
    shin.receiveShadow = true;
    kneePivot.add(shin);

    const shoe = new THREE.Mesh(
      pool.getBoxGeometry(0.31, outfitType === "beachDress" ? 0.055 : 0.12, 0.36),
      outfitType === "beachDress" ? skinMat : shoeMat
    );
    shoe.position.set(0, outfitType === "beachDress" ? -0.365 : -0.34, 0.025);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    if (outfitType === "beachDress") {
      // Delicate golden beach sandals (ankle strap + front strap + thin gold sole)
      const frontStrap = new THREE.Mesh(pool.getBoxGeometry(0.32, 0.036, 0.09), shoeMat);
      frontStrap.position.set(0, -0.345, 0.09);
      const ankleStrap = new THREE.Mesh(pool.getBoxGeometry(0.30, 0.034, 0.31), shoeMat);
      ankleStrap.position.set(0, -0.295, 0.0);
      kneePivot.add(frontStrap, ankleStrap);
    }

    const sole = new THREE.Mesh(
      pool.getBoxGeometry(0.32, outfitType === "beachDress" ? 0.032 : 0.045, 0.37),
      outfitType === "beachDress" ? shoeMat : soleMat
    );
    sole.position.set(0, -0.418, 0.025);
    kneePivot.add(sole);

    return { hipPivot, kneePivot };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg.hipPivot, rightLeg.hipPivot);

  // Torso group
  const torso = new THREE.Group();
  body.add(torso);

  const chestMesh = new THREE.Mesh(pool.getBoxGeometry(0.68, 0.82, 0.38), shirtMat);
  chestMesh.position.y = 0.41;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  if (outfitType === "beachDress") {
    // Off-the-shoulder red beach dress: bare skin upper chest/shoulders,
    // ruffled red bodice, gleaming gold waist sash, flared mini skirt over bare legs
    chestMesh.material = skinMat;

    const dressBodice = new THREE.Mesh(pool.getBoxGeometry(0.69, 0.56, 0.39), shirtMat);
    dressBodice.position.set(0, 0.28, 0);
    dressBodice.castShadow = true;
    torso.add(dressBodice);

    const necklineRuffle = new THREE.Mesh(pool.getBoxGeometry(0.75, 0.11, 0.43), shirtMat);
    necklineRuffle.position.set(0, 0.56, 0);
    necklineRuffle.castShadow = true;
    torso.add(necklineRuffle);

    // Bright golden waist sash + side knot ribbon (low metalness so gold stays vibrant without envMap!)
    const goldSashMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({
        color: shirtPocketHex,
        emissive: "#D97706",
        emissiveIntensity: 0.22,
        roughness: 0.36,
        metalness: 0.28,
      })
    );
    const sash = new THREE.Mesh(pool.getBoxGeometry(0.73, 0.095, 0.425), goldSashMat);
    sash.position.set(0, 0.16, 0);
    torso.add(sash);

    const knot = new THREE.Mesh(pool.getBoxGeometry(0.14, 0.14, 0.06), goldSashMat);
    knot.position.set(-0.22, 0.14, 0.22);
    const ribbonL = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.24, 0.04), goldSashMat);
    ribbonL.position.set(-0.26, 0.01, 0.23);
    ribbonL.rotation.z = 0.22;
    const ribbonR = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.20, 0.04), goldSashMat);
    ribbonR.position.set(-0.18, 0.02, 0.23);
    ribbonR.rotation.z = -0.18;
    torso.add(knot, ribbonL, ribbonR);

    // Flared red beach skirt (leaves bare legs clearly visible below!)
    const skirtUpper = new THREE.Mesh(pool.getBoxGeometry(0.76, 0.20, 0.45), shirtMat);
    skirtUpper.position.set(0, 0.03, 0);
    skirtUpper.castShadow = true;
    torso.add(skirtUpper);

    const skirtHem = new THREE.Mesh(pool.getBoxGeometry(0.84, 0.16, 0.50), shirtMat);
    skirtHem.position.set(0, -0.11, 0);
    skirtHem.castShadow = true;
    torso.add(skirtHem);

    // Thin gold necklace on collarbone
    const collarChain = new THREE.Mesh(pool.getBoxGeometry(0.32, 0.024, 0.04), goldSashMat);
    collarChain.position.set(0, 0.72, 0.20);
    torso.add(collarChain);
  } else if (outfitType === "dress") {
    // Flared light beach dress skirt over lower torso/hips
    const skirtUpper = new THREE.Mesh(pool.getBoxGeometry(0.74, 0.24, 0.44), shirtMat);
    skirtUpper.position.set(0, 0.04, 0);
    skirtUpper.castShadow = true;
    torso.add(skirtUpper);

    const skirtLower = new THREE.Mesh(pool.getBoxGeometry(0.82, 0.22, 0.50), pocketMat);
    skirtLower.position.set(0, -0.14, 0);
    skirtLower.castShadow = true;
    torso.add(skirtLower);

    const beltTrim = new THREE.Mesh(pool.getBoxGeometry(0.71, 0.07, 0.41), pocketMat);
    beltTrim.position.set(0, 0.17, 0);
    torso.add(beltTrim);
  } else if (outfitType === "blouse") {
    // Light collared blouse (no hoodie pocket, no hood, no cords — Mom's canonical silhouette)
    const hemTrim = new THREE.Mesh(pool.getBoxGeometry(0.71, 0.06, 0.41), pocketMat);
    hemTrim.position.set(0, 0.03, 0);
    torso.add(hemTrim);

    const collar = new THREE.Mesh(pool.getBoxGeometry(0.36, 0.08, 0.06), skinMat);
    collar.position.set(0, 0.785, 0.185);
    torso.add(collar);

    const necklaceMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({ color: "#F59E0B", roughness: 0.3, metalness: 0.75 })
    );
    const collarRim = new THREE.Mesh(pool.getBoxGeometry(0.42, 0.04, 0.05), pocketMat);
    collarRim.position.set(0, 0.79, 0.195);
    torso.add(collarRim);

    const pendant = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.065, 0.035), necklaceMat);
    pendant.position.set(0, 0.71, 0.205);
    torso.add(pendant);
  } else {
    const pocket = new THREE.Mesh(pool.getBoxGeometry(0.46, 0.23, 0.045), pocketMat);
    pocket.position.set(0, 0.16, 0.205);
    torso.add(pocket);

    const hoodBack = new THREE.Mesh(pool.getBoxGeometry(0.64, 0.16, 0.20), pocketMat);
    hoodBack.position.set(0, 0.80, -0.14);
    torso.add(hoodBack);

    for (const s of [-1, 1]) {
      const cord = new THREE.Mesh(pool.getBoxGeometry(0.036, 0.21, 0.03), stringMat);
      cord.position.set(s * 0.10, 0.65, 0.202);
      torso.add(cord);
    }
  }

  // Articulated arm: shoulder pivot -> upper sleeve -> elbow pivot -> forearm + cuff + hand
  function buildArm(sideSign) {
    const isBare = outfitType === "beachDress";
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.47, 0.74, 0);

    const upperSleeve = new THREE.Mesh(pool.getBoxGeometry(isBare ? 0.21 : 0.24, 0.27, isBare ? 0.22 : 0.25), isBare ? skinMat : shirtMat);
    upperSleeve.position.y = -0.135;
    upperSleeve.castShadow = true;
    shoulderPivot.add(upperSleeve);

    if (isBare) {
      // Off-the-shoulder dropped red ruffle band resting mid-upper-arm
      const offShoulderBand = new THREE.Mesh(pool.getBoxGeometry(0.24, 0.085, 0.25), shirtMat);
      offShoulderBand.position.y = -0.18;
      shoulderPivot.add(offShoulderBand);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.27, 0);
    shoulderPivot.add(elbowPivot);

    const forearmSleeve = new THREE.Mesh(
      pool.getBoxGeometry(isBare ? 0.20 : 0.23, outfitType === "blouse" ? 0.14 : 0.23, isBare ? 0.21 : 0.24),
      isBare ? skinMat : shirtMat
    );
    forearmSleeve.position.y = outfitType === "blouse" ? -0.07 : -0.115;
    forearmSleeve.castShadow = true;
    elbowPivot.add(forearmSleeve);

    if (outfitType === "blouse") {
      // Exposed wrist below 3/4 floral blouse sleeve
      const wristSkin = new THREE.Mesh(pool.getBoxGeometry(0.20, 0.12, 0.20), skinMat);
      wristSkin.position.y = -0.19;
      elbowPivot.add(wristSkin);
    }

    if (!isBare) {
      const cuff = new THREE.Mesh(pool.getBoxGeometry(0.25, 0.055, 0.26), pocketMat);
      cuff.position.y = outfitType === "blouse" ? -0.13 : -0.22;
      elbowPivot.add(cuff);
    } else if (hasBracelet && sideSign === 1) {
      const braceletMat = trackMat(
        trackedMats,
        new THREE.MeshStandardMaterial({
          color: "#FACC15",
          emissive: "#D97706",
          emissiveIntensity: 0.25,
          roughness: 0.34,
          metalness: 0.28,
        })
      );
      const bracelet = new THREE.Mesh(pool.getBoxGeometry(0.235, 0.052, 0.245), braceletMat);
      bracelet.position.y = -0.225;
      elbowPivot.add(bracelet);
    }

    const hand = new THREE.Mesh(pool.getBoxGeometry(isBare ? 0.20 : 0.22, 0.21, isBare ? 0.20 : 0.22), skinMat);
    hand.position.y = -0.345;
    hand.castShadow = true;
    elbowPivot.add(hand);

    return { pivot: shoulderPivot, elbowPivot, hand };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm.pivot, rightArm.pivot);

  // Optional glowing energy fist aura + outline attached to rightElbowPivot so it follows elbow bends
  let fistAuraGroup = null;
  let fistGlowShellMat = null;
  let fistOutlineGroup = null;
  let fistOutlineLineMat = null;
  let fistOutlineGlowMat = null;
  const fistShards = [];
  if (hasFistAura) {
    fistAuraGroup = new THREE.Group();
    fistAuraGroup.position.copy(rightArm.hand.position);
    fistAuraGroup.visible = false;
    rightArm.elbowPivot.add(fistAuraGroup);

    fistGlowShellMat = new THREE.MeshBasicMaterial({
      color: auraHex,
      transparent: true,
      opacity: 0,
      toneMapped: false,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(pool.getBoxGeometry(0.30, 0.29, 0.30), fistGlowShellMat);
    fistAuraGroup.add(shell);

    const outerGlowMat = new THREE.MeshBasicMaterial({
      color: "#BAE6FD",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      depthWrite: false,
    });
    const outerShell = new THREE.Mesh(pool.getBoxGeometry(0.38, 0.37, 0.38), outerGlowMat);
    fistAuraGroup.userData.outerGlowMat = outerGlowMat;
    fistAuraGroup.add(outerShell);

    for (let i = 0; i < 8; i++) {
      const shardMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? auraHex : "#E0F2FE",
        transparent: true,
        opacity: 0,
        toneMapped: false,
      });
      const shard = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.065, 0.065), shardMat);
      fistAuraGroup.add(shard);
      fistShards.push({ mesh: shard, mat: shardMat, idx: i });
    }

    const bandageMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.78, metalness: 0.02 })
    );
    const bandageTrimMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({ color: "#CBD5E1", roughness: 0.85, metalness: 0.02 })
    );
    const bandageGroup = new THREE.Group();
    bandageGroup.position.copy(rightArm.hand.position);
    bandageGroup.visible = false;
    const wrapMain = new THREE.Mesh(pool.getBoxGeometry(0.245, 0.14, 0.245), bandageMat);
    wrapMain.position.y = 0.02;
    const wrapStripe = new THREE.Mesh(pool.getBoxGeometry(0.252, 0.04, 0.252), bandageTrimMat);
    wrapStripe.position.y = -0.02;
    const wrapTail = new THREE.Mesh(pool.getBoxGeometry(0.05, 0.11, 0.04), bandageMat);
    wrapTail.position.set(0.11, 0.07, -0.09);
    wrapTail.rotation.z = -0.35;
    bandageGroup.add(wrapMain, wrapStripe, wrapTail);
    rightArm.elbowPivot.add(bandageGroup);
    rightArm.bandageGroup = bandageGroup;

    fistOutlineGroup = new THREE.Group();
    fistOutlineGroup.position.copy(rightArm.hand.position);
    fistOutlineGroup.visible = false;
    rightArm.elbowPivot.add(fistOutlineGroup);

    const coreMat = new THREE.MeshBasicMaterial({
      color: "#020A18",
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    const coreBox = new THREE.Mesh(pool.getBoxGeometry(0.23, 0.22, 0.23), coreMat);
    fistOutlineGroup.userData.coreMat = coreMat;
    fistOutlineGroup.add(coreBox);

    fistOutlineLineMat = new THREE.LineBasicMaterial({
      color: auraHex,
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    const edgesGeo = pool.trackDisposable(new THREE.EdgesGeometry(pool.getBoxGeometry(0.26, 0.25, 0.26)));
    const edgeLines = new THREE.LineSegments(edgesGeo, fistOutlineLineMat);
    fistOutlineGroup.add(edgeLines);

    fistOutlineGlowMat = new THREE.MeshBasicMaterial({
      color: "#7DD3FC",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      depthWrite: false,
    });
    const ex = 0.132, ey = 0.127, ez = 0.132, th = 0.022;
    const edgeBarSpecs = [
      [-ex, 0, -ez, th, 0.27, th], [ex, 0, -ez, th, 0.27, th],
      [-ex, 0, ez, th, 0.27, th], [ex, 0, ez, th, 0.27, th],
      [0, ey, -ez, 0.28, th, th], [0, ey, ez, 0.28, th, th],
      [0, -ey, -ez, 0.28, th, th], [0, -ey, ez, 0.28, th, th],
      [-ex, ey, 0, th, th, 0.28], [ex, ey, 0, th, th, 0.28],
      [-ex, -ey, 0, th, th, 0.28], [ex, -ey, 0, th, th, 0.28],
    ];
    edgeBarSpecs.forEach(([x, y, z, w, h, d]) => {
      const bar = new THREE.Mesh(pool.getBoxGeometry(w, h, d), fistOutlineGlowMat);
      bar.position.set(x, y, z);
      fistOutlineGroup.add(bar);
    });
  }

  // Head pivot at neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0);
  torso.add(headPivot);

  const headMesh = new THREE.Mesh(pool.getBoxGeometry(0.62, 0.62, 0.62), skinMat);
  headMesh.position.y = 0.31;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Hair cap + back + sideburns + style
  const hairTop = new THREE.Mesh(pool.getBoxGeometry(0.67, 0.16, 0.67), hairMat);
  hairTop.position.set(0, 0.59, -0.01);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(pool.getBoxGeometry(0.67, 0.44, 0.16), hairMat);
  hairBack.position.set(0, 0.37, -0.26);
  headPivot.add(hairBack);

  for (const s of [-1, 1]) {
    const sideburn = new THREE.Mesh(pool.getBoxGeometry(0.08, 0.24, 0.24), hairMat);
    sideburn.position.set(s * 0.31, 0.44, -0.04);
    headPivot.add(sideburn);
  }

  let ponytailPivot = null;
  if (hairStyle === "spiky") {
    const spikeOffsets = [
      [-0.18, 0.69, 0.08, 0.14, 0.14, 0.16],
      [0.0, 0.72, 0.11, 0.16, 0.18, 0.16],
      [0.18, 0.68, 0.06, 0.14, 0.14, 0.16],
      [-0.10, 0.67, -0.10, 0.16, 0.14, 0.16],
      [0.14, 0.67, -0.12, 0.16, 0.14, 0.16],
      [-0.20, 0.55, 0.27, 0.16, 0.10, 0.12],
      [0.18, 0.54, 0.27, 0.18, 0.10, 0.12],
    ];
    spikeOffsets.forEach(([x, y, z, w, h, d], idx) => {
      const m = new THREE.Mesh(pool.getBoxGeometry(w, h, d), idx % 2 === 0 ? hairMat : hairAccentMat);
      m.position.set(x, y, z);
      headPivot.add(m);
    });
  } else if (hairStyle === "curly") {
    const puffs = [
      [-0.20, 0.68, 0.14, 0.22, 0.14, 0.22],
      [0.02, 0.70, 0.12, 0.24, 0.16, 0.24],
      [0.21, 0.67, 0.10, 0.20, 0.14, 0.22],
      [-0.16, 0.68, -0.10, 0.24, 0.15, 0.24],
      [0.16, 0.67, -0.12, 0.24, 0.14, 0.24],
      [-0.22, 0.56, 0.28, 0.18, 0.11, 0.12],
      [0.04, 0.57, 0.28, 0.20, 0.10, 0.12],
      [0.24, 0.55, 0.27, 0.14, 0.11, 0.12],
    ];
    puffs.forEach(([x, y, z, w, h, d], idx) => {
      const m = new THREE.Mesh(pool.getBoxGeometry(w, h, d), idx % 2 === 0 ? hairMat : hairAccentMat);
      m.position.set(x, y, z);
      headPivot.add(m);
    });
  } else if (hairStyle === "bob") {
    const bobPieces = [
      [-0.31, 0.28, -0.02, 0.10, 0.44, 0.56, hairMat],
      [0.31, 0.28, -0.02, 0.10, 0.44, 0.56, hairMat],
      [0.0, 0.12, -0.27, 0.72, 0.20, 0.16, hairAccentMat],
      [-0.30, 0.10, 0.16, 0.11, 0.20, 0.22, hairAccentMat],
      [0.30, 0.10, 0.16, 0.11, 0.20, 0.22, hairAccentMat],
      [-0.14, 0.54, 0.29, 0.28, 0.12, 0.09, hairMat],
      [0.16, 0.55, 0.29, 0.24, 0.10, 0.09, hairAccentMat],
      [0.0, 0.67, 0.02, 0.52, 0.06, 0.50, hairAccentMat],
    ];
    bobPieces.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
  } else if (hairStyle === "ponytail") {
    // Signature parted bangs + side framing locks + articulated ponytail
    const ponytailPieces = [
      [-0.18, 0.54, 0.29, 0.22, 0.13, 0.09, hairMat],
      [0.18, 0.54, 0.29, 0.22, 0.13, 0.09, hairAccentMat],
      [0.0, 0.58, 0.28, 0.18, 0.08, 0.10, hairMat],
      [-0.31, 0.30, 0.12, 0.09, 0.36, 0.20, hairMat],
      [0.31, 0.30, 0.12, 0.09, 0.36, 0.20, hairMat],
      [0.0, 0.68, -0.02, 0.54, 0.07, 0.52, hairAccentMat],
    ];
    ponytailPieces.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
    ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, 0.44, -0.34);
    const band = new THREE.Mesh(pool.getBoxGeometry(0.18, 0.09, 0.10), pocketMat);
    band.position.set(0, 0, -0.03);
    const tailUpper = new THREE.Mesh(pool.getBoxGeometry(0.20, 0.28, 0.18), hairMat);
    tailUpper.position.set(0, -0.14, -0.09);
    tailUpper.rotation.x = 0.22;
    const tailLower = new THREE.Mesh(pool.getBoxGeometry(0.16, 0.22, 0.14), hairAccentMat);
    tailLower.position.set(0, -0.34, -0.14);
    tailLower.rotation.x = 0.15;
    ponytailPivot.add(band, tailUpper, tailLower);
    headPivot.add(ponytailPivot);
  } else if (hairStyle === "highPonytail") {
    // Feminine high ponytail hair:
    // sweeping side bangs + long framing locks past jaw + tall high ponytail w/ gold tie
    // cascading long behind/beside shoulder (reads clearly from front AND 3/4!)
    const goldTieMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({
        color: "#F59E0B",
        emissive: "#D97706",
        emissiveIntensity: 0.22,
        roughness: 0.36,
        metalness: 0.28,
      })
    );
    const highPonytailPieces = [
      // Sweeping side-parted bangs
      [-0.14, 0.53, 0.30, 0.32, 0.14, 0.10, hairMat],
      [-0.24, 0.44, 0.31, 0.14, 0.16, 0.08, hairAccentMat],
      [0.16, 0.56, 0.29, 0.28, 0.11, 0.10, hairMat],
      [0.26, 0.49, 0.29, 0.12, 0.12, 0.09, hairAccentMat],
      // Long framing side locks past jawline
      [-0.32, 0.26, 0.12, 0.095, 0.48, 0.24, hairMat],
      [0.32, 0.26, 0.12, 0.095, 0.48, 0.24, hairMat],
      [-0.32, -0.02, 0.10, 0.08, 0.24, 0.16, hairAccentMat],
      [0.32, -0.02, 0.10, 0.08, 0.24, 0.16, hairAccentMat],
      [0.0, 0.69, -0.02, 0.56, 0.08, 0.52, hairAccentMat],
    ];
    highPonytailPieces.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
    ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0.08, 0.71, -0.24);
    const goldBand = new THREE.Mesh(pool.getBoxGeometry(0.22, 0.10, 0.20), goldTieMat);
    goldBand.position.set(0, 0.02, 0);
    const puff = new THREE.Mesh(pool.getBoxGeometry(0.26, 0.24, 0.24), hairMat);
    puff.position.set(0.06, 0.14, -0.08);
    const tailMid = new THREE.Mesh(pool.getBoxGeometry(0.26, 0.46, 0.20), hairMat);
    tailMid.position.set(0.18, -0.10, -0.14);
    tailMid.rotation.z = -0.18;
    const tailLong = new THREE.Mesh(pool.getBoxGeometry(0.24, 0.48, 0.18), hairAccentMat);
    tailLong.position.set(0.29, -0.46, -0.12);
    tailLong.rotation.z = -0.12;
    const tailTip = new THREE.Mesh(pool.getBoxGeometry(0.18, 0.28, 0.14), hairMat);
    tailTip.position.set(0.32, -0.78, -0.08);
    ponytailPivot.add(goldBand, puff, tailMid, tailLong, tailTip);
    headPivot.add(ponytailPivot);
  } else if (hairStyle === "long") {
    // Long flowing voxel hair (crown + framing side locks + long back panels)
    const longPieces = [
      [-0.18, 0.54, 0.29, 0.22, 0.13, 0.09, hairMat],
      [0.18, 0.54, 0.29, 0.22, 0.13, 0.09, hairAccentMat],
      [0.0, 0.59, 0.28, 0.20, 0.08, 0.10, hairMat],
      [-0.32, 0.20, 0.04, 0.10, 0.62, 0.34, hairMat],
      [0.32, 0.20, 0.04, 0.10, 0.62, 0.34, hairMat],
      [-0.31, -0.12, -0.04, 0.10, 0.32, 0.26, hairAccentMat],
      [0.31, -0.12, -0.04, 0.10, 0.32, 0.26, hairAccentMat],
      [0.0, 0.02, -0.28, 0.68, 0.68, 0.16, hairMat],
      [0.0, -0.28, -0.27, 0.62, 0.28, 0.14, hairAccentMat],
    ];
    longPieces.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
  } else if (hairStyle === "bun") {
    // Pulled-back hair + neat fuller back bun + optional gray side temples
    const bunPieces = [
      [-0.17, 0.54, 0.28, 0.28, 0.11, 0.09, hairMat],
      [0.17, 0.54, 0.28, 0.28, 0.11, 0.09, hairAccentMat],
      [0.0, 0.46, -0.39, 0.30, 0.28, 0.22, hairMat],
      [0.0, 0.46, -0.49, 0.20, 0.18, 0.10, hairAccentMat],
    ];
    bunPieces.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
    if (grayTemples) {
      const grayMat = trackMat(
        trackedMats,
        new THREE.MeshStandardMaterial({ color: "#CBD5E1", roughness: 0.78, metalness: 0.05 })
      );
      for (const s of [-1, 1]) {
        const streakFront = new THREE.Mesh(pool.getBoxGeometry(0.05, 0.26, 0.16), grayMat);
        streakFront.position.set(s * 0.328, 0.39, 0.19);
        const streakSide = new THREE.Mesh(pool.getBoxGeometry(0.045, 0.18, 0.24), grayMat);
        streakSide.position.set(s * 0.332, 0.44, 0.02);
        const bunBand = new THREE.Mesh(pool.getBoxGeometry(0.32, 0.06, 0.08), grayMat);
        bunBand.position.set(0, 0.53, -0.34);
        headPivot.add(streakFront, streakSide, bunBand);
      }
    }
  } else {
    const bangs = [
      [-0.16, 0.55, 0.29, 0.24, 0.11, 0.10, hairMat],
      [0.08, 0.56, 0.29, 0.26, 0.10, 0.10, hairAccentMat],
      [0.24, 0.53, 0.27, 0.14, 0.12, 0.11, hairMat],
      [-0.25, 0.52, 0.26, 0.12, 0.12, 0.11, hairAccentMat],
      [-0.08, 0.68, 0.04, 0.24, 0.07, 0.24, hairAccentMat],
    ];
    bangs.forEach(([x, y, z, w, h, d, m]) => {
      const mesh = new THREE.Mesh(pool.getBoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      headPivot.add(mesh);
    });
  }

  // Eyes, pupils, eyelids, eyebrows, heart eyes, blush
  const eyes = [];
  const blackoutEyes = [];
  const brows = [];
  const blushes = [];
  const heartEyeGroups = [];

  for (const s of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(s * 0.145, 0.305, 0.314);
    headPivot.add(eyeGroup);

    const white = new THREE.Mesh(pool.getBoxGeometry(0.135, 0.115, 0.014), eyeWhiteMat);
    eyeGroup.add(white);

    const pupil = new THREE.Mesh(pool.getBoxGeometry(0.068, 0.086, 0.018), pupilMat);
    pupil.position.z = 0.005;
    eyeGroup.add(pupil);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.058, 0.012);
    const lidMesh = new THREE.Mesh(pool.getBoxGeometry(0.145, 0.12, 0.018), skinMat);
    lidMesh.position.y = -0.06;
    lidPivot.add(lidMesh);
    lidPivot.scale.y = 0.01;
    eyeGroup.add(lidPivot);

    const heartEye = createVoxelHeartMesh(pool, heartMat);
    heartEye.position.set(0, 0.005, 0.02);
    heartEye.visible = false;
    eyeGroup.add(heartEye);
    heartEyeGroups.push(heartEye);

    const glowWhiteMat = new THREE.MeshBasicMaterial({
      color: "#EEF8FF",
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    const glowWhite = new THREE.Mesh(pool.getPlaneGeometry(0.135, 0.105), glowWhiteMat);
    glowWhite.position.set(0, 0, 0.022);
    glowWhite.visible = false;
    eyeGroup.add(glowWhite);

    const glowPupilMat = new THREE.MeshBasicMaterial({
      color: "#09101D",
      transparent: true,
      opacity: 0,
    });
    const glowPupil = new THREE.Mesh(pool.getPlaneGeometry(0.052, 0.065), glowPupilMat);
    glowPupil.position.set(0, 0, 0.024);
    glowPupil.visible = false;
    eyeGroup.add(glowPupil);

    eyes.push({ white, pupil, lidPivot, side: s });
    blackoutEyes.push({ glowWhite, glowWhiteMat, glowPupil, glowPupilMat });

    if (hasEyelashes) {
      const lashTop = new THREE.Mesh(pool.getBoxGeometry(0.16, 0.024, 0.022), pupilMat);
      lashTop.position.set(0, 0.060, 0.015);
      const lashWing = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.026, 0.022), pupilMat);
      lashWing.position.set(s * 0.082, 0.072, 0.015);
      lashWing.rotation.z = s * 0.48;
      eyeGroup.add(lashTop, lashWing);
    }

    const brow = new THREE.Mesh(
      pool.getBoxGeometry(0.165, thinArchedBrows ? 0.024 : 0.044, 0.026),
      browMat
    );
    brow.position.set(s * 0.145, thinArchedBrows ? 0.422 : 0.415, 0.326);
    headPivot.add(brow);
    brows.push({ mesh: brow, side: s, baseY: thinArchedBrows ? 0.422 : 0.415 });

    const blush = new THREE.Mesh(pool.getPlaneGeometry(0.125, 0.058), blushMat);
    blush.position.set(s * 0.215, 0.205, 0.313);
    headPivot.add(blush);
    blushes.push(blush);
  }

  if (hasGlasses) {
    const isAccentFrame = glassesHex.toLowerCase() !== "#1e293b";
    const thick = isAccentFrame ? 0.036 : 0.024;
    const glassesMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({ color: glassesHex, roughness: 0.28, metalness: 0.15 })
    );
    const bridge = new THREE.Mesh(pool.getBoxGeometry(0.09, thick, 0.032), glassesMat);
    bridge.position.set(0, 0.315, 0.344);
    headPivot.add(bridge);
    for (const s of [-1, 1]) {
      const cx = s * 0.145;
      const topBar = new THREE.Mesh(pool.getBoxGeometry(0.195, thick, 0.034), glassesMat);
      topBar.position.set(cx, 0.378, 0.344);
      const botBar = new THREE.Mesh(pool.getBoxGeometry(0.195, thick, 0.034), glassesMat);
      botBar.position.set(cx, 0.232, 0.344);
      const outBar = new THREE.Mesh(pool.getBoxGeometry(thick, 0.175, 0.034), glassesMat);
      outBar.position.set(cx + s * 0.088, 0.305, 0.344);
      const inBar = new THREE.Mesh(pool.getBoxGeometry(thick, 0.175, 0.034), glassesMat);
      inBar.position.set(cx - s * 0.088, 0.305, 0.344);
      const temple = new THREE.Mesh(pool.getBoxGeometry(0.024, thick * 0.78, 0.28), glassesMat);
      temple.position.set(s * 0.326, 0.335, 0.20);
      headPivot.add(topBar, botBar, outBar, inBar, temple);
    }
  }

  if (hasHoopEarrings) {
    const goldMat = trackMat(
      trackedMats,
      new THREE.MeshStandardMaterial({
        color: "#FACC15",
        emissive: "#D97706",
        emissiveIntensity: 0.25,
        roughness: 0.32,
        metalness: 0.28,
      })
    );
    for (const s of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 8, 16), goldMat);
      hoop.position.set(s * 0.335, 0.175, 0.04);
      hoop.rotation.y = Math.PI / 2;
      headPivot.add(hoop);
    }
  }

  // Swappable 3D mouths + dynamic lip-sync talk mouth
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.12, 0.316);
  headPivot.add(mouthGroup);

  const mouthStates = {};
  const lipMat = lipstickHex
    ? trackMat(trackedMats, new THREE.MeshStandardMaterial({ color: lipstickHex, roughness: 0.42 }))
    : mouthDarkMat;
  let talkCavity = null;
  let talkTeeth = null;
  {
    const neutral = new THREE.Mesh(pool.getBoxGeometry(0.15, lipstickHex ? 0.040 : 0.032, 0.018), lipMat);
    mouthStates.neutral = neutral;

    const grit = new THREE.Group();
    grit.add(new THREE.Mesh(pool.getBoxGeometry(0.20, 0.062, 0.018), teethMat));
    grit.add(new THREE.Mesh(pool.getBoxGeometry(0.205, 0.014, 0.022), mouthDarkMat));
    mouthStates.grit = grit;

    const awkward = new THREE.Group();
    const awkBar = new THREE.Mesh(pool.getBoxGeometry(0.15, 0.032, 0.018), lipMat);
    awkBar.rotation.z = 0.16;
    awkward.add(awkBar);
    mouthStates.awkward = awkward;

    const gasp = new THREE.Mesh(pool.getBoxGeometry(0.11, 0.11, 0.02), mouthDarkMat);
    mouthStates.gasp = gasp;

    const surprisedO = new THREE.Group();
    const oOuter = new THREE.Mesh(pool.getBoxGeometry(0.12, 0.13, 0.018), mouthDarkMat);
    const oInner = new THREE.Mesh(pool.getBoxGeometry(0.055, 0.065, 0.022), skinMat);
    surprisedO.add(oOuter, oInner);
    mouthStates.surprisedO = surprisedO;

    const fear = new THREE.Group();
    const fearBox = new THREE.Mesh(pool.getBoxGeometry(0.19, 0.075, 0.018), mouthDarkMat);
    const fearTeeth = new THREE.Mesh(pool.getBoxGeometry(0.16, 0.02, 0.021), teethMat);
    fearTeeth.position.y = 0.025;
    fear.add(fearBox, fearTeeth);
    mouthStates.fear = fear;

    const smile = new THREE.Group();
    smile.add(new THREE.Mesh(pool.getBoxGeometry(0.18, 0.06, 0.018), teethMat));
    if (lipstickHex) {
      const lipRim = new THREE.Mesh(pool.getBoxGeometry(0.195, 0.075, 0.015), lipMat);
      lipRim.position.z = -0.002;
      smile.add(lipRim);
    }
    mouthStates.smile = smile;

    const smirk = new THREE.Group();
    const smirkBar = new THREE.Mesh(pool.getBoxGeometry(0.155, lipstickHex ? 0.038 : 0.030, 0.018), lipMat);
    smirkBar.rotation.z = -0.18;
    smirkBar.position.x = 0.025;
    smirk.add(smirkBar);
    mouthStates.smirk = smirk;

    const laugh = new THREE.Group();
    const lVoid = new THREE.Mesh(pool.getBoxGeometry(0.22, 0.13, 0.018), mouthDarkMat);
    const lTeeth = new THREE.Mesh(pool.getBoxGeometry(0.19, 0.038, 0.022), teethMat);
    lTeeth.position.y = 0.04;
    laugh.add(lVoid, lTeeth);
    mouthStates.laugh = laugh;

    const talk = new THREE.Group();
    talkCavity = new THREE.Mesh(pool.getBoxGeometry(0.17, 0.12, 0.018), mouthDarkMat);
    talkTeeth = new THREE.Mesh(pool.getBoxGeometry(0.145, 0.026, 0.022), teethMat);
    talkTeeth.position.y = 0.038;
    talk.add(talkCavity, talkTeeth);
    mouthStates.talk = talk;

    Object.entries(mouthStates).forEach(([k, obj]) => {
      obj.visible = k === "neutral";
      mouthGroup.add(obj);
    });
  }

  // Animated 3D sweat drop on left temple
  const sweatMat = new THREE.MeshBasicMaterial({
    color: "#38BDF8",
    transparent: true,
    opacity: 0,
    toneMapped: false,
  });
  const sweatDrop = new THREE.Group();
  const dropBody = new THREE.Mesh(pool.getBoxGeometry(0.065, 0.085, 0.035), sweatMat);
  const dropTip = new THREE.Mesh(pool.getBoxGeometry(0.035, 0.045, 0.035), sweatMat);
  dropTip.position.y = 0.055;
  sweatDrop.add(dropBody, dropTip);
  sweatDrop.position.set(-0.24, 0.44, 0.335);
  sweatDrop.visible = false;
  headPivot.add(sweatDrop);

  const _fistWorld = new THREE.Vector3();
  const _headWorld = new THREE.Vector3();
  const _invHeadQuat = new THREE.Quaternion();
  const _localDir = new THREE.Vector3();

  function applyPose(pose) {
    const squashY = pose.squashY ?? 1.0;
    const squashXZ = 1 / Math.sqrt(Math.max(0.6, squashY));
    const jumpY = pose.jumpY ?? 0;

    body.scale.set(squashXZ, squashY, squashXZ);
    body.position.set(pose.bodyX ?? 0, HIP_HEIGHT * squashY + jumpY, pose.bodyZ ?? 0);
    body.rotation.set(pose.bodyPitch ?? 0, pose.bodyYaw ?? 0, pose.bodyRoll ?? 0);

    contactShadow.scale.setScalar(clamp(1.0 - jumpY * 0.45, 0.55, 1.15));
    shadowMat.opacity = clamp(0.65 - jumpY * 0.35, 0.25, 0.7);

    torso.rotation.set(pose.torsoPitch ?? 0, pose.torsoYaw ?? 0, pose.torsoRoll ?? 0);
    headPivot.rotation.set(pose.headPitch ?? 0, pose.headYaw ?? 0, pose.headRoll ?? 0);

    if (ponytailPivot) {
      ponytailPivot.rotation.x = pose.ponytailPitch ?? 0.08;
      ponytailPivot.rotation.z = pose.ponytailRoll ?? 0;
    }

    leftArm.pivot.rotation.set(pose.leftArmPitch ?? 0, pose.leftArmYaw ?? 0, pose.leftArmRoll ?? 0.1);
    leftArm.elbowPivot.rotation.set(pose.leftElbowPitch ?? -0.14, 0, 0);

    rightArm.pivot.rotation.set(pose.rightArmPitch ?? 0, pose.rightArmYaw ?? 0, pose.rightArmRoll ?? -0.1);
    rightArm.elbowPivot.rotation.set(pose.rightElbowPitch ?? -0.14, 0, 0);

    leftLeg.hipPivot.rotation.set(pose.leftLegPitch ?? 0, 0, pose.leftLegRoll ?? 0);
    leftLeg.kneePivot.rotation.set(pose.leftKneePitch ?? 0.04, 0, 0);

    rightLeg.hipPivot.rotation.set(pose.rightLegPitch ?? 0, 0, pose.rightLegRoll ?? 0);
    rightLeg.kneePivot.rotation.set(pose.rightKneePitch ?? 0.04, 0, 0);

    const lookX = clamp(pose.eyeLookX ?? 0, -1, 1) * 0.028;
    const lookY = clamp(pose.eyeLookY ?? 0, -1, 1) * 0.018;
    const blink = clamp(pose.blink ?? 0, 0, 1);
    const heart = clamp(pose.heartEyes ?? 0, 0, 1);

    eyes.forEach((e, idx) => {
      const showHeart = heart > 0.15;
      e.white.visible = !showHeart;
      e.pupil.visible = !showHeart;
      e.lidPivot.visible = !showHeart;
      heartEyeGroups[idx].visible = showHeart;
      if (showHeart) {
        const pulse = 1.0 + 0.12 * Math.sin((pose.auraTime ?? 0) * 8.0 + idx);
        heartEyeGroups[idx].scale.setScalar(heart * pulse);
      } else {
        const winkAmt = idx === 1 ? clamp(pose.wink ?? 0, 0, 1) : 0;
        e.pupil.position.x = lookX;
        e.pupil.position.y = lookY;
        e.lidPivot.scale.y = Math.max(0.01, Math.max(blink, winkAmt));
      }
    });

    blackoutEyes.forEach((be) => {
      be.glowPupil.position.x = lookX;
      be.glowPupil.position.y = lookY;
    });

    const browTilt = pose.browTilt ?? 0;
    const browLift = pose.browLift ?? 0;
    brows.forEach((b) => {
      b.mesh.rotation.z = b.side * browTilt;
      b.mesh.position.y = (b.baseY ?? 0.415) + browLift;
    });

    blushMat.opacity = clamp(pose.blush ?? defaultBlush, 0, 0.85);

    const mouthOpen = clamp(pose.mouthOpen ?? 0, 0, 1);
    const useTalk = mouthOpen > 0.06;
    const mKey = useTalk
      ? "talk"
      : pose.mouth && mouthStates[pose.mouth]
      ? pose.mouth
      : "neutral";

    Object.entries(mouthStates).forEach(([k, obj]) => {
      obj.visible = k === mKey;
    });

    if (useTalk && talkCavity) {
      talkCavity.scale.y = 0.28 + mouthOpen * 0.85;
      talkCavity.scale.x = 0.85 + mouthOpen * 0.2;
      talkTeeth.visible = mouthOpen > 0.25;
      talkTeeth.position.y = 0.025 + mouthOpen * 0.02;
    }

    const sweat = clamp(pose.sweat ?? 0, 0, 1);
    if (sweat > 0.02) {
      sweatDrop.visible = true;
      sweatDrop.position.y = 0.45 - sweat * 0.16;
      sweatMat.opacity = Math.sin(sweat * Math.PI);
    } else {
      sweatDrop.visible = false;
      sweatMat.opacity = 0;
    }

    if (rightArm.bandageGroup) {
      rightArm.bandageGroup.visible = (pose.bandage ?? 0) > 0.1;
    }

    if (fistAuraGroup) {
      const glow = clamp(pose.fistGlow ?? 0, 0, 1);
      fistAuraGroup.visible = glow > 0.01;
      if (glow > 0.01) {
        const timePhase = pose.auraTime ?? 0;
        const activeHex = pose.fistAuraColor || auraHex;
        fistGlowShellMat.color.set(activeHex);
        fistGlowShellMat.opacity = 0.48 * glow;
        fistAuraGroup.userData.outerGlowMat.color.set(pose.fistAuraColor ? "#FEF08A" : "#BAE6FD");
        fistAuraGroup.userData.outerGlowMat.opacity =
          0.34 * glow * (0.85 + 0.15 * Math.sin(timePhase * 12));
        fistShards.forEach((s) => {
          s.mat.color.set(s.idx % 2 === 0 ? activeHex : pose.fistAuraColor ? "#FEF9C3" : "#E0F2FE");
          const angle = timePhase * 4.2 + (s.idx * Math.PI * 2) / fistShards.length;
          const r = 0.24 + 0.06 * Math.sin(timePhase * 7 + s.idx);
          s.mesh.position.set(
            Math.cos(angle) * r,
            Math.sin(timePhase * 5 + s.idx * 1.3) * 0.16,
            Math.sin(angle) * r
          );
          s.mesh.rotation.set(angle, angle * 0.7, 0);
          s.mesh.scale.setScalar(0.55 + 0.55 * glow);
          s.mat.opacity = 0.9 * glow;
        });
      }
    }
    if (fistOutlineGroup) {
      const outGlow = clamp(pose.fistOutlineGlow ?? 0, 0, 1);
      fistOutlineGroup.visible = outGlow > 0.01;
      if (outGlow > 0.01) {
        const pulse = 0.86 + 0.14 * Math.sin((pose.auraTime ?? 0) * 7.5);
        fistOutlineLineMat.opacity = outGlow;
        fistOutlineGlowMat.opacity = outGlow * 0.92 * pulse;
        fistOutlineGroup.userData.coreMat.opacity = outGlow * 0.85;
      }
    }
  }

  /**
   * Compute gaze offsets toward a world-space point of interest (speaker, prop, or camera).
   */
  function computeGazeAt(worldTarget, headWeight = 0.35, eyeWeight = 1.0) {
    root.updateWorldMatrix(true, false);
    headPivot.getWorldPosition(_headWorld);
    _localDir.copy(worldTarget).sub(_headWorld);
    // Transform into root's facing space
    _invHeadQuat.copy(root.quaternion).invert();
    _localDir.applyQuaternion(_invHeadQuat);
    const len = Math.max(0.01, _localDir.length());
    const yaw = Math.atan2(_localDir.x, Math.max(0.1, _localDir.z));
    const pitch = -Math.asin(clamp(_localDir.y / len, -0.9, 0.9));
    return {
      headYaw: clamp(yaw * headWeight, -0.45, 0.45),
      headPitch: clamp(pitch * headWeight, -0.30, 0.30),
      eyeLookX: clamp(yaw * 1.35 * eyeWeight, -1, 1),
      eyeLookY: clamp(-pitch * 1.35 * eyeWeight, -1, 1),
    };
  }

  function setDarknessEyesOnly(factor, blinkFactor = 0) {
    const f = clamp(factor, 0, 1);
    trackedMats.forEach((mat) => {
      mat.color.copy(mat.userData.origColor).lerp(BLACK_COLOR, f);
      if (mat.emissive) {
        mat.emissive.copy(mat.userData.origEmissive).lerp(BLACK_COLOR, f);
      }
    });
    shadowMat.opacity = 0.65 * (1 - f);
    blushMat.opacity = blushMat.opacity * (1 - f);

    const eyeOpacity = clamp(f * (1 - blinkFactor * 0.9), 0, 1);
    const show = f > 0.02 && blinkFactor < 0.85;
    blackoutEyes.forEach((be) => {
      be.glowWhite.visible = show;
      be.glowPupil.visible = show;
      be.glowWhiteMat.opacity = eyeOpacity;
      be.glowPupilMat.opacity = eyeOpacity;
    });
  }

  function getRightFistWorldPosition(outVec = _fistWorld) {
    rightArm.hand.updateWorldMatrix(true, false);
    return rightArm.hand.getWorldPosition(outVec);
  }

  return {
    root,
    body,
    torso,
    headPivot,
    leftArmPivot: leftArm.pivot,
    rightArmPivot: rightArm.pivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightElbowPivot: rightArm.elbowPivot,
    leftLegPivot: leftLeg.hipPivot,
    rightLegPivot: rightLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    applyPose,
    computeGazeAt,
    setDarknessEyesOnly,
    getRightFistWorldPosition,
  };
}
