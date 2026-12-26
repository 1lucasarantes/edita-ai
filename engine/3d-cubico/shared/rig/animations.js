import {
  clamp,
  lerp,
  easeOutExpo,
  easeOutBack,
  easeInOutCubic,
  easeOutQuad,
} from "../prng.js";
import { computeCharacterBlink } from "./BlockyRig.js";

export const EMOTIONS = {
  neutral: {
    browTilt: 0,
    browLift: 0,
    mouth: "neutral",
    blush: 0,
    heartEyes: 0,
    headRollBias: 0.04,
    headPitchBias: 0.0,
  },
  happy: {
    browTilt: -0.10,
    browLift: 0.025,
    mouth: "smile",
    blush: 0.12,
    heartEyes: 0,
    headRollBias: 0.07,
    headPitchBias: -0.04,
  },
  fear: {
    browTilt: -0.28,
    browLift: 0.04,
    mouth: "fear",
    blush: 0,
    heartEyes: 0,
    headRollBias: -0.09,
    headPitchBias: 0.08,
  },
  anger: {
    browTilt: 0.34,
    browLift: -0.015,
    mouth: "grit",
    blush: 0,
    heartEyes: 0,
    headRollBias: -0.05,
    headPitchBias: 0.09,
  },
  inLove: {
    browTilt: -0.14,
    browLift: 0.03,
    mouth: "smile",
    blush: 0.65,
    heartEyes: 1.0,
    headRollBias: 0.11,
    headPitchBias: -0.05,
  },
  shy: {
    browTilt: -0.22,
    browLift: 0.015,
    mouth: "awkward",
    blush: 0.82,
    heartEyes: 0,
    headRollBias: -0.10,
    headPitchBias: 0.10,
  },
  surprise: {
    browTilt: -0.22,
    browLift: 0.048,
    mouth: "surprisedO",
    blush: 0,
    heartEyes: 0,
    headRollBias: 0.06,
    headPitchBias: -0.08,
  },
  sharp: {
    browTilt: 0.22,
    browLift: -0.012,
    mouth: "smirk",
    blush: 0,
    heartEyes: 0,
    headRollBias: -0.07,
    headPitchBias: -0.03,
  },
  panic: {
    browTilt: -0.32,
    browLift: 0.052,
    mouth: "surprisedO",
    blush: 0,
    heartEyes: 0,
    headRollBias: -0.08,
    headPitchBias: -0.05,
  },
};

export function applyEmotion(pose, emotionName = "neutral", intensity = 1.0, t = 0) {
  const emo = EMOTIONS[emotionName] || EMOTIONS.neutral;
  const k = clamp(intensity, 0, 1);
  return {
    ...pose,
    browTilt: lerp(pose.browTilt ?? 0, emo.browTilt, k),
    browLift: lerp(pose.browLift ?? 0, emo.browLift, k),
    mouth: k > 0.35 ? emo.mouth : pose.mouth ?? "neutral",
    blush: Math.max(pose.blush ?? 0, emo.blush * k),
    heartEyes: Math.max(pose.heartEyes ?? 0, emo.heartEyes * k),
    headRoll: (pose.headRoll ?? 0) + emo.headRollBias * k,
    headPitch: (pose.headPitch ?? 0) + emo.headPitchBias * k,
    auraTime: pose.auraTime ?? t,
  };
}

export function withGaze(pose, rig, worldTarget, headWeight = 0.35, eyeWeight = 1.0) {
  if (!rig || !worldTarget) return pose;
  const gaze = rig.computeGazeAt(worldTarget, headWeight, eyeWeight);
  return {
    ...pose,
    headYaw: (pose.headYaw ?? 0) + gaze.headYaw,
    headPitch: (pose.headPitch ?? 0) + gaze.headPitch,
    eyeLookX: gaze.eyeLookX,
    eyeLookY: gaze.eyeLookY,
  };
}

export function blendPoses(a, b, alpha) {
  const u = clamp(alpha, 0, 1);
  if (u <= 0) return a;
  if (u >= 1) return b;
  const numKeys = [
    "squashY", "jumpY", "bodyX", "bodyZ", "bodyYaw", "bodyPitch", "bodyRoll",
    "torsoPitch", "torsoYaw", "torsoRoll",
    "headPitch", "headYaw", "headRoll",
    "ponytailPitch", "ponytailRoll",
    "leftArmPitch", "leftArmYaw", "leftArmRoll", "leftElbowPitch",
    "rightArmPitch", "rightArmYaw", "rightArmRoll", "rightElbowPitch",
    "leftLegPitch", "leftLegRoll", "leftKneePitch",
    "rightLegPitch", "rightLegRoll", "rightKneePitch",
    "blink", "browTilt", "browLift", "eyeLookX", "eyeLookY",
    "blush", "sweat", "mouthOpen", "heartEyes",
    "fistGlow", "fistOutlineGlow",
  ];
  const out = { ...a };
  numKeys.forEach((k) => {
    out[k] = lerp(a[k] ?? 0, b[k] ?? 0, u);
  });
  out.mouth = u < 0.5 ? a.mouth : b.mouth;
  out.auraTime = b.auraTime ?? a.auraTime ?? 0;
  return out;
}

/**
 * 1. Idle with natural breathing, independent blink (2-4s), and subtle emotional head tilt.
 */
export function idle(t, { seed = 10, phaseOffset = 0, emotion = "neutral" } = {}) {
  const w = t * 2.4 + phaseOffset;
  const breath = Math.sin(w);
  const sway = Math.sin(w * 0.5);
  const blink = computeCharacterBlink(t, seed);

  const base = {
    squashY: 1.0 + breath * 0.018,
    torsoPitch: 0.025 * breath,
    torsoRoll: sway * 0.018,
    headPitch: -0.02 * breath + 0.03,
    headYaw: sway * 0.05,
    headRoll: 0.045 + sway * 0.02,
    ponytailPitch: 0.08 + breath * 0.04,
    leftArmPitch: 0.05 * Math.sin(w),
    rightArmPitch: -0.05 * Math.sin(w),
    leftArmRoll: 0.13,
    rightArmRoll: -0.13,
    leftElbowPitch: -0.16 - breath * 0.03,
    rightElbowPitch: -0.16 + breath * 0.03,
    leftLegPitch: 0,
    rightLegPitch: 0,
    leftKneePitch: 0.04,
    rightKneePitch: 0.04,
    blink,
    mouth: "neutral",
    mouthOpen: 0,
    browTilt: 0,
    browLift: 0,
    eyeLookX: 0,
    eyeLookY: 0,
    blush: 0,
    sweat: 0,
    heartEyes: 0,
    fistGlow: 0,
    auraTime: t,
  };
  return emotion === "neutral" ? base : applyEmotion(base, emotion, 1.0, t);
}

/**
 * 2. Walk with articulated knee bends, counter-swinging elbows, and subtle bounce.
 */
export function walk(t, { seed = 10, speed = 7.4, stride = 0.58 } = {}) {
  const w = t * speed;
  const swing = Math.sin(w);
  const bounce = Math.abs(Math.cos(w));
  const leftKnee = Math.max(0.05, -Math.cos(w) * 0.65);
  const rightKnee = Math.max(0.05, Math.cos(w) * 0.65);
  return {
    ...idle(t, { seed }),
    jumpY: bounce * 0.065,
    squashY: 1.0 - bounce * 0.045,
    torsoPitch: 0.11,
    torsoYaw: swing * 0.13,
    headPitch: -0.06,
    headRoll: 0.04 * Math.cos(w),
    ponytailPitch: 0.22 + bounce * 0.12,
    leftLegPitch: swing * stride,
    rightLegPitch: -swing * stride,
    leftKneePitch: leftKnee,
    rightKneePitch: rightKnee,
    leftArmPitch: -swing * stride * 0.8,
    rightArmPitch: swing * stride * 0.8,
    leftElbowPitch: -0.25 - Math.max(0, -swing) * 0.35,
    rightElbowPitch: -0.25 - Math.max(0, swing) * 0.35,
    leftArmRoll: 0.14,
    rightArmRoll: -0.14,
  };
}

/**
 * 3. Run with deeper forward lean, higher knee lift, and tighter elbow pump.
 */
export function run(t, { seed = 10, speed = 13.0 } = {}) {
  const w = t * speed;
  const swing = Math.sin(w);
  const bounce = Math.abs(Math.cos(w));
  return {
    ...idle(t, { seed }),
    jumpY: bounce * 0.11,
    squashY: 1.0 - bounce * 0.07,
    torsoPitch: 0.24,
    torsoYaw: swing * 0.18,
    headPitch: -0.14,
    headRoll: 0.05 * Math.cos(w),
    ponytailPitch: 0.42 + bounce * 0.18,
    leftLegPitch: swing * 0.92,
    rightLegPitch: -swing * 0.92,
    leftKneePitch: Math.max(0.12, -Math.cos(w) * 1.05),
    rightKneePitch: Math.max(0.12, Math.cos(w) * 1.05),
    leftArmPitch: -swing * 0.95,
    rightArmPitch: swing * 0.95,
    leftElbowPitch: -1.15,
    rightElbowPitch: -1.15,
    leftArmRoll: 0.16,
    rightArmRoll: -0.16,
  };
}

/**
 * 4. Jump with anticipation crouch (0..0.22), stretch launch (0.22..0.68), and landing squash + overshoot (0.68..1.0).
 */
export function jump(phase, { seed = 10, height = 0.85 } = {}) {
  const p = clamp(phase, 0, 1);
  const blink = computeCharacterBlink(p * 2.5, seed);
  let squashY = 1.0;
  let jumpY = 0;
  let knee = 0.05;
  let armPitch = -0.15;
  let elbowPitch = -0.25;
  let torsoPitch = 0.04;

  if (p < 0.22) {
    const u = easeInOutCubic(p / 0.22);
    squashY = lerp(1.0, 0.80, u);
    knee = lerp(0.05, 0.85, u);
    armPitch = lerp(0.0, 0.48, u);
    torsoPitch = lerp(0.04, 0.24, u);
  } else if (p < 0.68) {
    const u = (p - 0.22) / 0.46;
    const arc = Math.sin(u * Math.PI);
    jumpY = arc * height;
    squashY = u < 0.25 ? lerp(0.82, 1.15, u / 0.25) : lerp(1.15, 0.96, (u - 0.25) / 0.75);
    knee = lerp(0.1, 0.65, arc);
    armPitch = lerp(-2.1, -1.6, u);
    elbowPitch = -0.35;
    torsoPitch = lerp(-0.12, 0.08, u);
  } else {
    const u = (p - 0.68) / 0.32;
    const land = Math.sin(clamp(u / 0.5, 0, 1) * Math.PI);
    squashY = u < 0.5 ? lerp(0.95, 0.78, land) : lerp(0.78, 1.0, easeOutBack((u - 0.5) / 0.5, 1.4));
    knee = u < 0.5 ? lerp(0.1, 0.75, land) : lerp(0.75, 0.04, (u - 0.5) / 0.5);
    armPitch = lerp(-1.2, 0.05, easeOutQuad(u));
    torsoPitch = lerp(0.18, 0.02, u);
  }

  return {
    ...idle(p, { seed }),
    squashY,
    jumpY,
    torsoPitch,
    headPitch: -torsoPitch * 0.5,
    leftArmPitch: armPitch,
    rightArmPitch: armPitch,
    leftElbowPitch: elbowPitch,
    rightElbowPitch: elbowPitch,
    leftLegPitch: -knee * 0.5,
    rightLegPitch: -knee * 0.5,
    leftKneePitch: knee,
    rightKneePitch: knee,
    blink,
    mouth: p > 0.22 && p < 0.7 ? "smile" : "neutral",
  };
}

/**
 * 5. Punch with crouch anticipation, elbow pull-back, explosive extension + stretch, hitstop, and overshoot recoil.
 */
export function punch(phase, { hand = "right", power = 1.0, seed = 10, t = 0 } = {}) {
  const p = clamp(phase, 0, 1);
  const s = hand === "left" ? -1 : 1;

  let punchExtend = 0;
  let elbowBend = -0.45;
  let torsoTwist = 0;
  let squash = 1.0;
  let stepFwd = 0;
  let kneeBend = 0.06;

  if (p < 0.34) {
    // Anticipation: crouch + pull elbow back
    const u = easeInOutCubic(p / 0.34);
    punchExtend = lerp(0, -0.58 * power, u);
    elbowBend = lerp(-0.35, -1.35, u);
    torsoTwist = lerp(0, -0.52 * power, u);
    squash = lerp(1.0, 0.87, u);
    stepFwd = lerp(0, -0.18, u);
    kneeBend = lerp(0.06, 0.45, u);
  } else if (p < 0.52) {
    // Explosive extension + stretch
    const u = easeOutExpo((p - 0.34) / 0.18);
    punchExtend = lerp(-0.58 * power, 1.12 * power, u);
    elbowBend = lerp(-1.35, -0.04, u);
    torsoTwist = lerp(-0.52 * power, 0.56 * power, u);
    squash = lerp(0.87, 1.10, u);
    stepFwd = lerp(-0.18, 0.34, u);
    kneeBend = lerp(0.45, 0.12, u);
  } else if (p < 0.68) {
    // Hitstop vibration
    const shake = Math.sin((p - 0.52) * 80) * 0.04 * power;
    punchExtend = 1.12 * power + shake;
    elbowBend = -0.04;
    torsoTwist = 0.56 * power;
    squash = 0.94;
    stepFwd = 0.34;
    kneeBend = 0.22;
  } else {
    // Overshoot recoil & settle
    const u = easeOutBack((p - 0.68) / 0.32, 1.2);
    punchExtend = lerp(1.12 * power, 0, clamp(u, 0, 1.15));
    elbowBend = lerp(-0.04, -0.22, clamp(u, 0, 1));
    torsoTwist = lerp(0.56 * power, 0, clamp(u, 0, 1));
    squash = lerp(0.94, 1.0, clamp(u, 0, 1));
    stepFwd = lerp(0.34, 0.05, clamp(u, 0, 1));
    kneeBend = lerp(0.22, 0.06, clamp(u, 0, 1));
  }

  const activeArmPitch = -0.35 - punchExtend * 1.25;
  const offArmPitch = -0.75 + punchExtend * 0.35;

  return {
    ...idle(t || p, { seed }),
    squashY: squash,
    bodyZ: stepFwd * 0.35,
    torsoPitch: 0.18 * clamp(punchExtend, -0.4, 1.1),
    torsoYaw: s * -torsoTwist,
    headPitch: -0.08,
    headYaw: s * torsoTwist * 0.55,
    headRoll: -0.06 * s,
    rightArmPitch: hand === "right" ? activeArmPitch : offArmPitch,
    leftArmPitch: hand === "left" ? activeArmPitch : offArmPitch,
    rightElbowPitch: hand === "right" ? elbowBend : -0.95,
    leftElbowPitch: hand === "left" ? elbowBend : -0.95,
    rightArmRoll: hand === "right" ? -0.08 : -0.25,
    leftArmRoll: hand === "left" ? 0.08 : 0.25,
    leftLegPitch: -0.26 * s * clamp(punchExtend, 0, 1),
    rightLegPitch: 0.26 * s * clamp(punchExtend, 0, 1),
    leftKneePitch: kneeBend,
    rightKneePitch: kneeBend,
    browTilt: 0.32,
    browLift: -0.015,
    mouth: p >= 0.30 && p <= 0.72 ? "grit" : "neutral",
    fistGlow: p >= 0.28 && p <= 0.74 ? 0.95 : 0.3,
    auraTime: t || p,
  };
}

/**
 * 6. Point at camera with elastic overshoot.
 */
export function pointAtCamera(t, localT = 0, { seed = 10, hand = "right" } = {}) {
  const raise = easeOutBack(clamp(localT / 0.38, 0, 1), 1.45);
  const pulse = Math.sin(t * 4.5) * 0.03;
  const isRight = hand === "right";
  const base = idle(t, { seed, emotion: "happy" });
  return {
    ...base,
    torsoPitch: 0.06,
    torsoYaw: isRight ? -0.14 * raise : 0.14 * raise,
    headPitch: 0.02,
    headRoll: 0.07,
    rightArmPitch: isRight ? lerp(-0.2, -1.38, raise) + pulse : -0.25,
    rightElbowPitch: isRight ? lerp(-0.4, -0.08, raise) : -0.35,
    rightArmYaw: isRight ? -0.08 : 0,
    leftArmPitch: !isRight ? lerp(-0.2, -1.38, raise) + pulse : -0.25,
    leftElbowPitch: !isRight ? lerp(-0.4, -0.08, raise) : -0.35,
  };
}

/**
 * 7. Shrug shoulders ("não sei").
 */
export function shrug(phase, t = 0, { seed = 10 } = {}) {
  const p = clamp(phase, 0, 1);
  const lift = Math.sin(clamp(p / 0.85, 0, 1) * Math.PI);
  const base = idle(t || p, { seed });
  return {
    ...base,
    squashY: 1.0 - 0.04 * lift,
    headRoll: 0.16 * lift,
    headPitch: -0.06 * lift,
    leftArmPitch: -0.35 * lift,
    rightArmPitch: -0.35 * lift,
    leftArmRoll: 0.42 * lift + 0.12,
    rightArmRoll: -0.42 * lift - 0.12,
    leftElbowPitch: -0.95 * lift - 0.15,
    rightElbowPitch: -0.95 * lift - 0.15,
    browLift: 0.03 * lift,
    browTilt: -0.18 * lift,
    mouth: "awkward",
  };
}

/**
 * 8. Hug with bent elbows wrapping around partner.
 */
export function hug(t, { side = 1, seed = 10, emotion = "happy" } = {}) {
  const breath = Math.sin(t * 3.2 + seed);
  const base = idle(t, { seed, emotion });
  return {
    ...base,
    squashY: 0.98 + breath * 0.015,
    torsoPitch: 0.10,
    torsoYaw: side * 0.18,
    headPitch: 0.06,
    headRoll: -side * 0.10,
    headYaw: -side * 0.12,
    leftArmPitch: -1.18,
    rightArmPitch: -1.18,
    leftArmYaw: -0.42,
    rightArmYaw: 0.42,
    leftArmRoll: 0.15,
    rightArmRoll: -0.15,
    leftElbowPitch: -0.78,
    rightElbowPitch: -0.78,
  };
}

/**
 * 9. Hold hands (either standing or walking side-by-side).
 */
export function holdHands(t, { side = 1, walking = false, seed = 10 } = {}) {
  const base = walking ? walk(t, { seed, speed: 6.4, stride: 0.46 }) : idle(t, { seed, emotion: "happy" });
  const sway = Math.sin(t * 3.2) * 0.06;
  const reachPitch = -0.32 + sway;
  if (side > 0) {
    // Partner is to my right (+X): extend right arm
    return {
      ...base,
      rightArmPitch: reachPitch,
      rightArmRoll: -0.42,
      rightElbowPitch: -0.22,
      headRoll: 0.07,
    };
  }
  return {
    ...base,
    leftArmPitch: reachPitch,
    leftArmRoll: 0.42,
    leftElbowPitch: -0.22,
    headRoll: -0.07,
  };
}

/**
 * 10. Fall backwards with anticipation, airborne tumble, and ground squash bounce.
 */
export function fallBack(phase, { seed = 10 } = {}) {
  const p = clamp(phase, 0, 1);
  let bodyPitch = 0;
  let jumpY = 0;
  let squashY = 1.0;

  if (p < 0.18) {
    const u = p / 0.18;
    squashY = lerp(1.0, 0.88, u);
    bodyPitch = lerp(0, 0.14, u);
  } else if (p < 0.65) {
    const u = easeInOutCubic((p - 0.18) / 0.47);
    bodyPitch = lerp(0.14, -Math.PI * 0.48, u);
    jumpY = Math.sin(u * Math.PI) * 0.35 - u * 0.45;
    squashY = lerp(1.05, 0.92, u);
  } else {
    const u = (p - 0.65) / 0.35;
    const bounce = Math.abs(Math.sin(u * Math.PI * 1.5)) * (1 - u);
    bodyPitch = -Math.PI * 0.48 + bounce * 0.16;
    jumpY = -0.45 + bounce * 0.14;
    squashY = 0.86 + bounce * 0.14;
  }

  return {
    ...idle(p, { seed, emotion: "surprise" }),
    squashY,
    jumpY,
    bodyPitch,
    leftArmPitch: -1.4,
    rightArmPitch: -1.4,
    leftArmRoll: 0.55,
    rightArmRoll: -0.55,
    leftElbowPitch: -0.4,
    rightElbowPitch: -0.4,
    leftLegPitch: -0.45,
    rightLegPitch: -0.25,
    leftKneePitch: 0.5,
    rightKneePitch: 0.35,
  };
}

/**
 * 11. Tremble with fear.
 */
export function trembleFear(t, { seed = 10, intensity = 1.0 } = {}) {
  const k = clamp(intensity, 0, 1);
  const jitterX = Math.sin(t * 48.0 + seed) * 0.025 * k;
  const jitterR = Math.cos(t * 42.0 + seed * 2) * 0.045 * k;
  const base = idle(t, { seed, emotion: "fear" });
  return {
    ...base,
    bodyX: jitterX,
    squashY: 0.92 + Math.sin(t * 36.0) * 0.015 * k,
    torsoPitch: 0.12,
    headPitch: 0.06,
    headRoll: -0.08 + jitterR,
    leftArmPitch: -0.65,
    rightArmPitch: -0.65,
    leftArmRoll: -0.18,
    rightArmRoll: 0.18,
    leftElbowPitch: -1.15,
    rightElbowPitch: -1.15,
    leftKneePitch: 0.28,
    rightKneePitch: 0.28,
    sweat: (t * 0.85) % 1,
  };
}

/**
 * 12. Look at camera with emotion + optional live lip sync mouthOpen.
 */
export function lookAtCamera(
  t,
  { yaw = 0, pitch = 0, seed = 10, emotion = "neutral", mouthOpen = 0 } = {}
) {
  const base = idle(t, { seed, emotion });
  return {
    ...base,
    headYaw: yaw,
    headPitch: pitch,
    eyeLookX: clamp(yaw * 0.6, -1, 1),
    eyeLookY: 0.08,
    mouthOpen,
  };
}

export function embarrassed(t, localT = t, seed = 10) {
  const base = idle(t, { seed, emotion: "shy" });
  const fidget = Math.sin(t * 9.0) * 0.03;
  return {
    ...base,
    squashY: 0.94,
    torsoPitch: 0.14,
    torsoYaw: 0.08,
    leftArmPitch: -0.35 + fidget,
    rightArmPitch: -0.45 - fidget,
    leftArmRoll: -0.22,
    rightArmRoll: 0.22,
    leftElbowPitch: -0.65,
    rightElbowPitch: -0.65,
    eyeLookX: 0.55,
    eyeLookY: -0.2,
    sweat: (localT * 0.72) % 1,
  };
}

/**
 * Teasing heart-hands / raised playful gesture.
 */
export function heartHands(t, { seed = 10 } = {}) {
  const bob = Math.sin(t * 5.2 + seed);
  const base = idle(t, { seed, emotion: "happy" });
  return {
    ...base,
    squashY: 0.98 + Math.abs(bob) * 0.03,
    headRoll: 0.08 * Math.sin(t * 2.6 + seed),
    leftArmPitch: -2.15 + bob * 0.05,
    rightArmPitch: -2.15 + bob * 0.05,
    leftArmRoll: -0.25,
    rightArmRoll: 0.25,
    leftElbowPitch: -1.15,
    rightElbowPitch: -1.15,
    mouth: "laugh",
  };
}

/**
 * Holding smartphone at night (Scene 3).
 */
export function holdPhone(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "neutral" });
  const tap = Math.sin(t * 8.0) * 0.04;
  return {
    ...base,
    headPitch: 0.24,
    headRoll: 0.03,
    leftArmPitch: -0.82,
    rightArmPitch: -0.88 + tap,
    leftArmRoll: -0.24,
    rightArmRoll: 0.24,
    leftElbowPitch: -0.95,
    rightElbowPitch: -0.95,
    eyeLookY: -0.45,
    mouth: "smile",
  };
}

/**
 * Signing contract while trembling nervously (Scene 4).
 */
export function signTremble(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "fear" });
  const jitter = Math.sin(t * 42.0) * 0.05;
  return {
    ...base,
    bodyX: Math.sin(t * 38.0) * 0.015,
    headPitch: 0.16,
    headRoll: -0.09 + jitter * 0.4,
    rightArmPitch: -0.95 + jitter,
    rightElbowPitch: -0.85,
    leftArmPitch: -0.45,
    leftElbowPitch: -0.75,
    sweat: (t * 0.9) % 1,
  };
}

/**
 * Arms crossed with optional conspiratorial wink (Mãe in VERDADE opening).
 * Uses shoulder yaw + gentle forward pitch so forearms fold cleanly across the chest.
 */
export function armsCrossed(t, { seed = 10, wink = 0, smile = false } = {}) {
  const base = idle(t, { seed, emotion: smile ? "happy" : "neutral" });
  const breathe = Math.sin(t * 2.4 + seed) * 0.015;
  return {
    ...base,
    headYaw: 0.04 * Math.sin(t * 1.4),
    headPitch: -0.04,
    headRoll: smile ? 0.08 : 0.0,
    leftArmPitch: -0.55 + breathe,
    rightArmPitch: -0.55 - breathe,
    leftArmYaw: 1.18,
    rightArmYaw: -1.18,
    leftArmRoll: 0.22,
    rightArmRoll: -0.22,
    leftElbowPitch: -1.32,
    rightElbowPitch: -1.32,
    browTilt: smile ? -0.14 : -0.08,
    browLift: smile ? 0.025 : -0.005,
    mouth: smile ? "smile" : "flat",
    wink: wink,
  };
}

/**
 * Choking / coughing comedically on a drink.
 */
export function chokeJuice(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "fear" });
  const cough = Math.abs(Math.sin(t * 14.0));
  return {
    ...base,
    bodyY: -0.04 * cough,
    squashY: 0.92 + (1 - cough) * 0.06,
    torsoPitch: 0.24 + cough * 0.14,
    headPitch: 0.18 + cough * 0.22,
    leftArmPitch: -1.15,
    leftArmRoll: 0.22,
    leftElbowPitch: -1.25,
    rightArmPitch: -1.35 + cough * 0.16,
    rightArmRoll: -0.25,
    rightElbowPitch: -1.15,
    browTilt: 0.22,
    browLift: 0.03,
    sweat: (t * 1.4) % 1,
    mouth: "surprise",
  };
}

/**
 * Smug, provocative confidence stance:
 * right hand firmly on hip (verified inward yaw sign), chin raised, looking down slightly.
 */
export function smugProvoke(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "neutral" });
  const sway = Math.sin(t * 1.9 + seed) * 0.02;
  return {
    ...base,
    torsoYaw: -0.08 + sway,
    headRoll: -0.08,
    headPitch: -0.14, // chin raised confidently
    eyeLookY: -0.35,  // looking down slightly
    leftArmPitch: -0.06,
    leftArmYaw: 0.45,
    leftArmRoll: -0.36, // left hand resting on hip
    leftElbowPitch: -1.18,
    rightArmPitch: -0.05,
    rightArmYaw: -0.55,
    rightArmRoll: 0.36, // right hand resting on hip
    rightElbowPitch: -1.22,
    browTilt: -0.16,
    browLift: 0.028,
    mouth: "smirk",
  };
}

/**
 * Sharp, cold stance (arms down/slightly folded, icy glare).
 */
export function coldOffDuty(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "neutral" });
  return {
    ...base,
    torsoYaw: 0.12,
    headPitch: -0.02,
    headRoll: -0.04,
    leftArmPitch: -0.12,
    rightArmPitch: -0.12,
    leftArmRoll: -0.08,
    rightArmRoll: 0.08,
    leftElbowPitch: -0.22,
    rightElbowPitch: -0.22,
    browTilt: -0.20,
    browLift: -0.015,
    mouth: "flat",
  };
}

/**
 * Stunned/blushing with hand near chest (beating heart close-up).
 */
export function beatingHeartPose(t, { seed = 10 } = {}) {
  const base = idle(t, { seed, emotion: "shy" });
  const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.6)), 6);
  return {
    ...base,
    squashY: 0.96 + beat * 0.04,
    torsoPitch: 0.05,
    leftArmPitch: -0.92,
    leftArmRoll: 0.28,
    leftElbowPitch: -1.32,
    rightArmPitch: -0.25,
    rightElbowPitch: -0.45,
    browLift: 0.035,
    blush: 0.72,
    sweat: (t * 0.65) % 1,
  };
}

/**
 * Mom judging stance: hands on hips / waist, skeptical head tilt.
 */
export function handOnHip(t, { seed = 10, smile = false } = {}) {
  const base = idle(t, { seed, emotion: smile ? "happy" : "neutral" });
  const breathe = Math.sin(t * 2.3 + seed) * 0.015;
  return {
    ...base,
    headPitch: -0.04,
    headRoll: -0.07,
    leftArmPitch: -0.05 + breathe,
    rightArmPitch: -0.05 - breathe,
    leftArmYaw: 0.55,
    rightArmYaw: -0.55,
    leftArmRoll: -0.36,
    rightArmRoll: 0.36,
    leftElbowPitch: -1.22,
    rightElbowPitch: -1.22,
    browTilt: smile ? -0.12 : -0.20,
    browLift: smile ? 0.02 : -0.01,
    mouth: smile ? "smile" : "flat",
  };
}

/**
 * Gesturing frantically while speaking fast.
 */
export function franticConfess(t, { seed = 10, active = true } = {}) {
  const base = idle(t, { seed, emotion: "shy" });
  if (!active) {
    // Frozen stiff during the 1s comic silence!
    return {
      ...base,
      squashY: 0.96,
      torsoPitch: 0.08,
      leftArmPitch: -0.55,
      rightArmPitch: -0.55,
      leftArmRoll: -0.18,
      rightArmRoll: 0.18,
      leftElbowPitch: -0.95,
      rightElbowPitch: -0.95,
      browLift: 0.04,
      sweat: (t * 1.1) % 1,
      mouth: "awkward",
    };
  }
  const wave = Math.sin(t * 16.0);
  const wave2 = Math.cos(t * 14.0);
  return {
    ...base,
    squashY: 0.95 + Math.abs(wave) * 0.04,
    torsoPitch: 0.10 + Math.abs(wave2) * 0.05,
    headYaw: wave * 0.12,
    headPitch: -0.04 + wave2 * 0.05,
    leftArmPitch: -1.15 + wave * 0.42,
    rightArmPitch: -1.15 - wave2 * 0.42,
    leftArmRoll: -0.32 + wave * 0.18,
    rightArmRoll: 0.32 - wave2 * 0.18,
    leftElbowPitch: -0.85 + wave2 * 0.35,
    rightElbowPitch: -0.85 - wave * 0.35,
    browTilt: 0.22,
    browLift: 0.035,
    blush: 0.55,
    sweat: (t * 1.3) % 1,
    mouthOpen: 0.25 + Math.abs(Math.sin(t * 22.0)) * 0.65,
  };
}
