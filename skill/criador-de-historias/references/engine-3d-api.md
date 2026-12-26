# Referência: API do Motor 3D Cúbico (`engine/3d-cubico/shared/`)

Todos os módulos abaixo são copiados automaticamente para `./projetos/<slug>/shared/` quando você cria um episódio com `--estilo 3d-cubico`.

## 1. Personagens (`rig/BlockyRig.js`)
```js
import { createBlockyCharacter } from "./rig/BlockyRig.js";
import { sharedPool } from "./core/ResourcePool.js";

const hero = createBlockyCharacter({
  name: "Leo",
  seed: 11,
  scale: 1.0,
  skinHex: "#F1C29B",
  hairHex: "#3B2314",
  hairAccentHex: "#24140B",
  hairStyle: "fringe", // "fringe" | "bob" | "curly" | "spiky" | "ponytail" | "highPonytail" | "long" | "bun"
  outfitType: "hoodie", // "hoodie" | "dress" | "blouse" | "beachDress"
  shirtHex: "#2563EB",
  pantsHex: "#1F2937",
  hasGlasses: false,
  hasEyelashes: false,
  hasHoopEarrings: false,
  hasBracelet: false,
  floralBlouse: false,
  grayTemples: false,
  lipstickHex: null,
  defaultBlush: 0,
}, sharedPool);

scene.add(hero.root);
hero.applyPose(pose);
```
Retorno útil: `{ root, body, torso, headPivot, applyPose, computeGazeAt, setDarknessEyesOnly, getRightFistWorldPosition }`.

## 2. Animações e Emoções (`rig/animations.js`)
```js
import { idle, applyEmotion, blendPoses, withGaze, EMOTIONS } from "./rig/animations.js";
```
Emoções disponíveis em `EMOTIONS`: `neutral`, `happy`, `fear`, `anger`, `inLove`, `shy`, `surprise`, `sharp`.
Uso típico dentro de `renderAt(t)`:
```js
const base = idle(t, { seed: 11 });
const emoPose = applyEmotion(base, "happy", 1.0, t);
hero.applyPose({ ...emoPose, mouthOpen: talkAmp });
```

## 3. Lip-Sync (`rig/lipsync.js`)
```js
import { sampleAmplitude } from "./rig/lipsync.js";
const amp = sampleAmplitude(t - clip.start, clip.envelope, 30); // [0..1]
```

## 4. Câmera (`camera/CinemaCamera.js`)
```js
import { CinemaCamera } from "./camera/CinemaCamera.js";
const cinema = new CinemaCamera(width, height);
// Configure cinema.camera.position / lookAt em renderAt(t)
```

## 5. Iluminação (`environment/LightingSystem.js`)
```js
import { LightingSystem } from "./environment/LightingSystem.js";
const lighting = new LightingSystem(scene);
lighting.applyPreset("morningGolden", "morningGolden", 0, renderer);
```
Presets: `morningGolden`, `middayClear`, `sunsetGold`, `apartmentNight` (e outros definidos em `TIME_PRESETS`).

## 6. Cenários Prontos (`environment/`)
- `VoxelApartmentSet.js` → `createVoxelApartmentGroup(pool)` → `.update({ visible, mode: "morning" | "night", juiceTilt, listBob })`
- `VoxelChristmasSet.js` → `createVoxelChristmasGroup(pool)` → `.update({ visible, t, treeLightsLevel, showTable, showOrnament, ornamentPop, chairGuestOffsetX })`
- `VoxelBeachSet.js` → `createVoxelBeachGroup(pool)`
- `LivingVoxelSet.js` → vila/exterior voxel
- `ParticleSystem.js` → partículas 3D determinísticas
