import * as THREE from "../../lib/three/three.module.js";
import { clamp, lerp } from "../prng.js";

export const TIME_PRESETS = {
  morningGolden: {
    skyTop: "#2563EB",
    skyHorizon: "#FDE68A",
    fogColor: "#FCD34D",
    fogNear: 16,
    fogFar: 46,
    keyColor: "#FFE8C4",
    keyIntensity: 1.75,
    keyPos: [6.0, 9.5, 7.0],
    fillSky: "#BAE6FD",
    fillGround: "#4A5A46",
    fillIntensity: 1.25,
    rimColor: "#FDE047",
    rimIntensity: 0.85,
    rimPos: [-5.5, 5.0, -7.5],
    exposure: 1.00,
    isNight: 0.0,
  },
  middayClear: {
    skyTop: "#0284C7",
    skyHorizon: "#BAE6FD",
    fogColor: "#BAE6FD",
    fogNear: 18,
    fogFar: 50,
    keyColor: "#FFF9E8",
    keyIntensity: 1.85,
    keyPos: [2.5, 10.5, 8.2],
    fillSky: "#BAE6FD",
    fillGround: "#3F5A45",
    fillIntensity: 1.22,
    rimColor: "#E0F2FE",
    rimIntensity: 0.72,
    rimPos: [-4.5, 6.0, -8.0],
    exposure: 1.00,
    isNight: 0.0,
  },
  sunsetGold: {
    skyTop: "#4C1D95",
    skyHorizon: "#FB923C",
    fogColor: "#FDBA74",
    fogNear: 14,
    fogFar: 42,
    keyColor: "#FDBA74",
    keyIntensity: 1.80,
    keyPos: [-6.5, 5.2, 5.8],
    fillSky: "#C4B5FD",
    fillGround: "#3B1D38",
    fillIntensity: 0.98,
    rimColor: "#F472B6",
    rimIntensity: 1.25,
    rimPos: [5.5, 4.5, -7.0],
    exposure: 1.02,
    isNight: 0.35,
  },
  apartmentNight: {
    skyTop: "#0B1633",
    skyHorizon: "#1E3A6E",
    fogColor: "#142444",
    fogNear: 14,
    fogFar: 38,
    keyColor: "#FFE1B5",
    keyIntensity: 1.85,
    keyPos: [3.2, 6.8, 6.2],
    fillSky: "#93C5FD",
    fillGround: "#272228",
    fillIntensity: 1.05,
    rimColor: "#38BDF8",
    rimIntensity: 1.20,
    rimPos: [-4.2, 4.5, -6.5],
    exposure: 1.08,
    isNight: 1.0,
  },
  breakfastMorning: {
    skyTop: "#38BDF8",
    skyHorizon: "#FEF3C7",
    fogColor: "#FDE68A",
    fogNear: 16,
    fogFar: 46,
    keyColor: "#FFF3D6",
    keyIntensity: 1.75,
    keyPos: [-4.2, 7.5, 6.8],
    fillSky: "#BAE6FD",
    fillGround: "#6B5642",
    fillIntensity: 1.05,
    rimColor: "#FDE047",
    rimIntensity: 0.85,
    rimPos: [5.0, 4.8, -6.0],
    exposure: 1.02,
    isNight: 0.0,
  },
  nightBlue: {
    skyTop: "#050D24",
    skyHorizon: "#1E3A6E",
    fogColor: "#0F2347",
    fogNear: 14,
    fogFar: 38,
    keyColor: "#FDE68A",
    keyIntensity: 1.95,
    keyPos: [-2.5, 8.0, 6.5],
    fillSky: "#93C5FD",
    fillGround: "#1E293B",
    fillIntensity: 1.15,
    rimColor: "#38BDF8",
    rimIntensity: 1.35,
    rimPos: [4.5, 5.0, -7.5],
    exposure: 1.12,
    isNight: 1.0,
  },
  christmasWarm: {
    skyTop: "#0B1228",
    skyHorizon: "#2D1E36",
    fogColor: "#241926",
    fogNear: 15,
    fogFar: 40,
    keyColor: "#FFE4B8",
    keyIntensity: 1.52,
    keyPos: [3.4, 7.0, 6.5],
    fillSky: "#FDE68A",
    fillGround: "#3B2219",
    fillIntensity: 0.92,
    rimColor: "#FCA5A5",
    rimIntensity: 0.88,
    rimPos: [-4.4, 4.8, -6.2],
    exposure: 0.98,
    isNight: 0.85,
  },
  christmasBlackout: {
    skyTop: "#040814",
    skyHorizon: "#0F172A",
    fogColor: "#0A1120",
    fogNear: 12,
    fogFar: 32,
    keyColor: "#93C5FD",
    keyIntensity: 0.38,
    keyPos: [-2.2, 6.2, 4.8],
    fillSky: "#3B82F6",
    fillGround: "#1E293B",
    fillIntensity: 0.34,
    rimColor: "#60A5FA",
    rimIntensity: 0.95,
    rimPos: [3.8, 4.2, -5.8],
    exposure: 0.90,
    isNight: 1.0,
  },
};

/**
 * Three-point cinematic lighting rig + gradient sky dome + depth fog.
 */
export class LightingSystem {
  constructor(scene) {
    this.scene = scene;

    this.fog = new THREE.Fog("#BAE6FD", 18, 50);
    scene.fog = this.fog;

    // Gradient sky dome (never flat single color)
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color("#0284C7") },
      uHorizonColor: { value: new THREE.Color("#BAE6FD") },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(54, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          varying vec3 vPos;
          void main() {
            float h = clamp(normalize(vPos).y * 1.4, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.62));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    scene.add(this.skyDome);

    // 1. Key light (warm, casts shadows)
    this.keyLight = new THREE.DirectionalLight("#FFFBEB", 2.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 32;
    this.keyLight.shadow.camera.left = -9;
    this.keyLight.shadow.camera.right = 9;
    this.keyLight.shadow.camera.top = 9;
    this.keyLight.shadow.camera.bottom = -6;
    this.keyLight.shadow.bias = -0.0005;
    scene.add(this.keyLight);

    // 2. Weak cool fill light (hemisphere)
    this.fillLight = new THREE.HemisphereLight("#7DD3FC", "#2E4F38", 1.1);
    scene.add(this.fillLight);

    // 3. Rim / backlight (separates character silhouettes from background)
    this.rimLight = new THREE.DirectionalLight("#38BDF8", 1.0);
    scene.add(this.rimLight);

    this._cA = new THREE.Color();
    this._cB = new THREE.Color();
  }

  _lerpColor(target, hexA, hexB, alpha) {
    this._cA.set(hexA);
    this._cB.set(hexB);
    target.copy(this._cA).lerp(this._cB, alpha);
  }

  applyPreset(presetA, presetB = presetA, alpha = 0, renderer = null) {
    const u = clamp(alpha, 0, 1);
    const a = typeof presetA === "string" ? TIME_PRESETS[presetA] : presetA;
    const b = typeof presetB === "string" ? TIME_PRESETS[presetB] : presetB;

    this._lerpColor(this.skyUniforms.uTopColor.value, a.skyTop, b.skyTop, u);
    this._lerpColor(this.skyUniforms.uHorizonColor.value, a.skyHorizon, b.skyHorizon, u);
    this._lerpColor(this.fog.color, a.fogColor, b.fogColor, u);
    this.fog.near = lerp(a.fogNear, b.fogNear, u);
    this.fog.far = lerp(a.fogFar, b.fogFar, u);

    this._lerpColor(this.keyLight.color, a.keyColor, b.keyColor, u);
    this.keyLight.intensity = lerp(a.keyIntensity, b.keyIntensity, u);
    this.keyLight.position.set(
      lerp(a.keyPos[0], b.keyPos[0], u),
      lerp(a.keyPos[1], b.keyPos[1], u),
      lerp(a.keyPos[2], b.keyPos[2], u)
    );

    this._lerpColor(this.fillLight.color, a.fillSky, b.fillSky, u);
    this._lerpColor(this.fillLight.groundColor, a.fillGround, b.fillGround, u);
    this.fillLight.intensity = lerp(a.fillIntensity, b.fillIntensity, u);

    this._lerpColor(this.rimLight.color, a.rimColor, b.rimColor, u);
    this.rimLight.intensity = lerp(a.rimIntensity, b.rimIntensity, u);
    this.rimLight.position.set(
      lerp(a.rimPos[0], b.rimPos[0], u),
      lerp(a.rimPos[1], b.rimPos[1], u),
      lerp(a.rimPos[2], b.rimPos[2], u)
    );

    if (renderer) {
      renderer.toneMappingExposure = lerp(a.exposure, b.exposure, u);
    }

    return lerp(a.isNight, b.isNight, u);
  }

  dispose() {
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
  }
}
