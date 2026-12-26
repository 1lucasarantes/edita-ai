import * as THREE from "../lib/three/three.module.js";
import { CinemaCamera } from "./camera/CinemaCamera.js";
import { LightingSystem } from "./environment/LightingSystem.js";
import { createVoxelApartmentGroup } from "./environment/VoxelApartmentSet.js";
import { createCast } from "./characters/cast.js";
import { idle, applyEmotion } from "./rig/animations.js";
import { sampleAmplitude } from "./rig/lipsync.js";
import { TIMELINE } from "./episode_timeline.js";

/**
 * Diretor 3D determinístico de exemplo.
 * Responde frame a frame a renderAt(t) sem requestAnimationFrame nem Math.random().
 */
export function createDirector(canvas) {
  const width = TIMELINE.width || 1080;
  const height = TIMELINE.height || 1920;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0F172A");

  const cinema = new CinemaCamera(width, height);
  const lighting = new LightingSystem(scene);
  const apartment = createVoxelApartmentGroup();
  apartment.group.visible = true;
  scene.add(apartment.group);

  const { leo, nina } = createCast();
  leo.root.position.set(-0.62, 0, 0.25);
  leo.root.rotation.y = 0.28;
  nina.root.position.set(0.65, 0, 0.22);
  nina.root.rotation.y = -0.32;
  scene.add(leo.root, nina.root);

  function speechFor(personagem, t) {
    for (const c of TIMELINE.clips || []) {
      if (c.personagem === personagem && !c.eh_pensamento && t >= c.start && t <= c.end) {
        return sampleAmplitude(t - c.start, c.envelope, TIMELINE.fps || 30);
      }
    }
    return 0;
  }

  function sceneAt(t) {
    for (const s of TIMELINE.scenes || []) {
      if (t >= s.start && t <= s.end) return s.id;
    }
    return "scene0_gancho";
  }

  function renderAt(t) {
    const sc = sceneAt(t);
    const leoTalk = speechFor("leo", t);
    const ninaTalk = speechFor("nina", t);

    lighting.applyPreset("morningGolden", "morningGolden", 0, renderer);
    apartment.update({ visible: true, mode: "morning", listBob: Math.sin(t * 2.2) * 0.5 });

    if (sc === "scene0_gancho") {
      cinema.camera.position.set(-0.15 + Math.sin(t * 0.6) * 0.12, 1.55, 4.15 - Math.min(0.6, t * 0.12));
      cinema.camera.lookAt(-0.10, 1.28, 0.20);
      leo.applyPose({ ...applyEmotion(idle(t, { seed: 11 }), "surprise", 1.0, t), mouthOpen: leoTalk });
      nina.applyPose({ ...applyEmotion(idle(t, { seed: 29 }), "neutral", 1.0, t), mouthOpen: 0 });
    } else if (sc === "scene1_dialogo") {
      cinema.camera.position.set(0.10 + Math.sin(t * 0.5) * 0.16, 1.52, 3.65);
      cinema.camera.lookAt(0.05, 1.28, 0.22);
      leo.applyPose({ ...applyEmotion(idle(t, { seed: 11 }), leoTalk > 0.1 ? "shy" : "neutral", 1.0, t), mouthOpen: leoTalk });
      nina.applyPose({ ...applyEmotion(idle(t, { seed: 29 }), ninaTalk > 0.1 ? "sharp" : "happy", 1.0, t), mouthOpen: ninaTalk });
    } else {
      cinema.camera.position.set(0.0, 1.62, 4.60);
      cinema.camera.lookAt(0.0, 1.22, 0.20);
      leo.applyPose(applyEmotion(idle(t, { seed: 11 }), "surprise", 1.0, t));
      nina.applyPose(applyEmotion(idle(t, { seed: 29 }), "happy", 1.0, t));
    }

    renderer.render(scene, cinema.camera);
  }

  return { renderAt, dispose: () => renderer.dispose() };
}
