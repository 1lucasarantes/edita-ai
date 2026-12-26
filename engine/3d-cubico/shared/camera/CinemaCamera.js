import * as THREE from "../../lib/three/three.module.js";
import { clamp, lerp, easeInOutCubic, easeOutQuad } from "../prng.js";

/**
 * Cinema Camera with:
 * - Continuous subtle cinematic motion (never static > 3s)
 * - Push-in, pull-back, pan-follow, whip-pan, and deterministic impact shake
 * - Rule-of-thirds framing helpers (Close-Up, Medium, Wide, Over-The-Shoulder)
 * - Lightweight Depth-of-Field post-pass for close-ups (bypassed on wide shots)
 */
export class CinemaCamera {
  constructor(width = 1080, height = 1920) {
    this.width = width;
    this.height = height;
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);

    // Offscreen DoF render target + 9-tap Poisson bokeh quad
    const depthTex = new THREE.DepthTexture(width, height);
    depthTex.format = THREE.DepthFormat;
    depthTex.type = THREE.UnsignedIntType;

    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: true,
      depthTexture: depthTex,
    });

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.dofUniforms = {
      tColor: { value: this.renderTarget.texture },
      tDepth: { value: depthTex },
      uNear: { value: 0.1 },
      uFar: { value: 100.0 },
      uFocusDist: { value: 3.5 },
      uFocusRange: { value: 2.2 },
      uBlurStrength: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(width, height) },
    };

    const dofMat = new THREE.ShaderMaterial({
      uniforms: this.dofUniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform float uNear;
        uniform float uFar;
        uniform float uFocusDist;
        uniform float uFocusRange;
        uniform float uBlurStrength;
        uniform vec2 uResolution;
        varying vec2 vUv;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
        }

        void main() {
          vec4 center = texture2D(tColor, vUv);
          float rawDepth = texture2D(tDepth, vUv).x;
          float viewDist = linearizeDepth(rawDepth);

          float distFromFocus = abs(viewDist - uFocusDist);
          float coc = clamp((distFromFocus - uFocusRange * 0.4) / max(0.25, uFocusRange), 0.0, 1.0);
          float radius = coc * uBlurStrength * 10.0;
          float blurActive = step(0.35, radius);

          vec2 texel = 1.0 / uResolution;
          vec2 offsets[8];
          offsets[0] = vec2( 1.0,  0.0);
          offsets[1] = vec2(-1.0,  0.0);
          offsets[2] = vec2( 0.0,  1.0);
          offsets[3] = vec2( 0.0, -1.0);
          offsets[4] = vec2( 0.707,  0.707);
          offsets[5] = vec2(-0.707,  0.707);
          offsets[6] = vec2( 0.707, -0.707);
          offsets[7] = vec2(-0.707, -0.707);

          vec3 acc = center.rgb;
          float totalW = 1.0;
          for (int i = 0; i < 8; i++) {
            vec2 sampleUv = clamp(vUv + offsets[i] * texel * radius * blurActive, vec2(0.001), vec2(0.999));
            acc += texture2D(tColor, sampleUv).rgb * blurActive;
            totalW += blurActive;
          }
          gl_FragColor = vec4(acc / totalW, center.a);
        }
      `,
    });

    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dofMat);
    this.postScene.add(this.postQuad);
  }

  /**
   * Apply camera transform with deterministic drift + impact shake.
   */
  setPose({
    pos,
    look,
    fov = 42,
    roll = 0,
    t = 0,
    driftAmp = 0.035,
    shake = [0, 0, 0],
  }) {
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const driftX = Math.sin(t * 0.85) * driftAmp;
    const driftY = Math.cos(t * 0.65) * driftAmp * 0.6;

    this.camera.position.set(
      pos[0] + driftX + shake[0],
      pos[1] + driftY + shake[1],
      pos[2] + shake[2]
    );
    this.camera.lookAt(
      look[0] + driftX * 0.25 + shake[0] * 0.3,
      look[1] + driftY * 0.25 + shake[1] * 0.3,
      look[2]
    );
    if (roll !== 0) {
      this.camera.rotation.z += roll;
    }
  }

  /**
   * Deterministic decaying impact shake.
   */
  static impactShake(t, hitTime, intensity = 0.14, decay = 9.0) {
    const dt = t - hitTime;
    if (dt < 0 || dt > 0.65) return [0, 0, 0];
    const env = Math.exp(-dt * decay) * easeOutQuad(clamp(dt / 0.02, 0, 1));
    return [
      Math.sin(dt * 95.0) * intensity * env,
      Math.cos(dt * 112.0) * intensity * 0.75 * env,
      Math.sin(dt * 74.0) * intensity * 0.3 * env,
    ];
  }

  /**
   * Rule-of-thirds framing helpers.
   * `lookSide`: +1 if subject looks right (leaves lead room on right), -1 if looks left.
   */
  static frameWide(center, t, progress = 0) {
    const u = easeInOutCubic(clamp(progress, 0, 1));
    return {
      pos: [lerp(center[0] - 0.35, center[0] + 0.25, u), lerp(2.05, 1.85, u), lerp(7.6, 6.4, u)],
      look: [center[0], 1.25, center[2]],
      fov: 43,
    };
  }

  static frameMedium(subjectPos, lookSide = 1, progress = 0) {
    const u = easeInOutCubic(clamp(progress, 0, 1));
    const thirdsOffset = lookSide * 0.32;
    return {
      pos: [
        subjectPos[0] + thirdsOffset + lerp(-0.18, 0.15, u),
        1.48,
        subjectPos[2] + lerp(4.6, 3.85, u),
      ],
      look: [subjectPos[0] + thirdsOffset * 0.85, 1.22, subjectPos[2]],
      fov: 40,
    };
  }

  static frameCloseUp(subjectPos, lookSide = 1, progress = 0) {
    const u = easeInOutCubic(clamp(progress, 0, 1));
    const thirdsOffset = lookSide * 0.22;
    return {
      pos: [
        subjectPos[0] + thirdsOffset + lerp(0.12, -0.08, u),
        1.52,
        subjectPos[2] + lerp(2.85, 2.35, u),
      ],
      look: [subjectPos[0] + thirdsOffset * 0.75, 1.42, subjectPos[2]],
      fov: 38,
    };
  }

  static frameOverTheShoulder(shoulderPos, targetPos, side = -1, progress = 0) {
    const u = easeInOutCubic(clamp(progress, 0, 1));
    const camPos = [
      shoulderPos[0] + side * 0.85,
      1.62,
      shoulderPos[2] + lerp(1.75, 1.45, u),
    ];
    return {
      pos: camPos,
      look: [
        lerp(shoulderPos[0], targetPos[0], 0.68),
        1.38,
        lerp(shoulderPos[2], targetPos[2], 0.75),
      ],
      fov: 40,
    };
  }

  /**
   * Render scene with optional Depth-of-Field post-pass.
   */
  render(renderer, scene, dof = { enabled: false, focusDistance: 3.0, focusRange: 2.0, blurStrength: 0 }) {
    const strength = dof?.enabled ? clamp(dof.blurStrength ?? 0, 0, 1) : 0;
    if (strength <= 0.005) {
      renderer.setRenderTarget(null);
      renderer.render(scene, this.camera);
      return;
    }

    this.dofUniforms.uFocusDist.value = dof.focusDistance ?? 3.0;
    this.dofUniforms.uFocusRange.value = dof.focusRange ?? 2.0;
    this.dofUniforms.uBlurStrength.value = strength;

    renderer.setRenderTarget(this.renderTarget);
    renderer.clear();
    renderer.render(scene, this.camera);

    renderer.setRenderTarget(null);
    renderer.render(this.postScene, this.postCam);
  }

  dispose() {
    this.renderTarget.dispose();
    this.postQuad.geometry.dispose();
    this.postQuad.material.dispose();
  }
}
