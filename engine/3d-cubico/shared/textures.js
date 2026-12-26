import * as THREE from "../lib/three/three.module.js";
import { mulberry32, clamp } from "./prng.js";
import { sharedPool } from "./core/ResourcePool.js";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeRgb(rgb, delta) {
  return [
    clamp(Math.round(rgb[0] + delta), 0, 255),
    clamp(Math.round(rgb[1] + delta), 0, 255),
    clamp(Math.round(rgb[2] + delta), 0, 255),
  ];
}

function rgbCss(rgb, a = 1) {
  return a < 1
    ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`
    : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

export function createPixelTexture(size, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function makeFabricTexture(baseHex, seed = 11, stripeHex = null, pool = sharedPool) {
  const key = `fabric:${baseHex}:${seed}:${stripeHex || "none"}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(16, (ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          let delta = (rand() - 0.5) * 20;
          if ((x + y) % 2 === 0) delta += 5;
          if (y === 0 || y === 15) delta -= 10;
          let col = shadeRgb(base, delta);
          if (stripeHex && (y === 11 || y === 12)) {
            col = hexToRgb(stripeHex);
          }
          ctx.fillStyle = rgbCss(col);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  });
}

/**
 * Light cream floral blouse pixel texture.
 * Never green, never hoodie — soft coral, rose, warm gold blossoms & tiny sage leaves.
 */
export function makeFloralBlouseTexture(baseHex = "#FFF7ED", seed = 505, pool = sharedPool) {
  const key = `floral:${baseHex}:${seed}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    const petals = [
      hexToRgb("#FB7185"), // soft rose
      hexToRgb("#F43F5E"), // coral red
      hexToRgb("#FBBF24"), // warm gold
    ];
    const center = hexToRgb("#FEF08A");
    const leaf = hexToRgb("#86EFAC");

    return createPixelTexture(24, (ctx) => {
      for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 24; x++) {
          const delta = (rand() - 0.5) * 10 + ((x + y) % 2 === 0 ? 3 : -2);
          ctx.fillStyle = rgbCss(shadeRgb(base, delta));
          ctx.fillRect(x, y, 1, 1);
        }
      }
      const flowers = [
        [4, 4, 0],
        [15, 3, 2],
        [10, 10, 1],
        [20, 11, 0],
        [4, 16, 2],
        [14, 18, 0],
        [21, 21, 1],
      ];
      flowers.forEach(([fx, fy, cIdx]) => {
        const pc = rgbCss(petals[cIdx % petals.length]);
        const lf = rgbCss(leaf);
        const ct = rgbCss(center);
        ctx.fillStyle = pc;
        ctx.fillRect(fx - 1, fy, 1, 1);
        ctx.fillRect(fx + 1, fy, 1, 1);
        ctx.fillRect(fx, fy - 1, 1, 1);
        ctx.fillRect(fx, fy + 1, 1, 1);
        ctx.fillStyle = ct;
        ctx.fillRect(fx, fy, 1, 1);
        ctx.fillStyle = lf;
        ctx.fillRect(fx + 1, fy + 1, 1, 1);
        ctx.fillRect(fx - 1, fy + 1, 1, 1);
      });
    });
  });
}

export function makeHairTexture(baseHex, seed = 23, pool = sharedPool) {
  const key = `hair:${baseHex}:${seed}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(16, (ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const strand = (x % 3 === 0 ? 10 : -7) + (rand() - 0.5) * 18;
          ctx.fillStyle = rgbCss(shadeRgb(base, strand));
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  });
}

export function makeWoodPlankTexture(baseHex = "#8C5A34", seed = 37, repeatX = 1, repeatY = 1, pool = sharedPool) {
  const key = `wood:${baseHex}:${seed}:${repeatX}:${repeatY}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(
      32,
      (ctx) => {
        for (let y = 0; y < 32; y++) {
          const seamY = y % 8 === 0;
          for (let x = 0; x < 32; x++) {
            const offset = Math.floor(y / 8) % 2 === 0 ? 0 : 16;
            const seamX = (x + offset) % 32 === 0;
            let delta = (rand() - 0.5) * 16 + Math.sin(x * 0.45 + y * 0.1) * 7;
            if (seamY || seamX) delta -= 34;
            ctx.fillStyle = rgbCss(shadeRgb(base, delta));
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      repeatX,
      repeatY
    );
  });
}

export function makeStoneWallTexture(baseHex = "#4C4642", seed = 43, repeatX = 1, repeatY = 1, pool = sharedPool) {
  const key = `stone:${baseHex}:${seed}:${repeatX}:${repeatY}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(
      32,
      (ctx) => {
        for (let y = 0; y < 32; y++) {
          const row = Math.floor(y / 8);
          const mortarY = y % 8 === 0;
          for (let x = 0; x < 32; x++) {
            const off = row % 2 === 0 ? 0 : 8;
            const mortarX = (x + off) % 16 === 0;
            let delta = (rand() - 0.5) * 20;
            if (mortarY || mortarX) delta -= 28;
            ctx.fillStyle = rgbCss(shadeRgb(base, delta));
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      repeatX,
      repeatY
    );
  });
}

export function makeBarkTexture(crackStage = 0, seed = 59, pool = sharedPool) {
  const key = `bark:${crackStage}:${seed}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb("#6E4B32");
    const rand = mulberry32(seed);
    return createPixelTexture(32, (ctx) => {
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const ridge = x % 4 === 0 ? -16 : x % 4 === 2 ? 12 : 0;
          const grain = (rand() - 0.5) * 14;
          ctx.fillStyle = rgbCss(shadeRgb(base, ridge + grain));
          ctx.fillRect(x, y, 1, 1);
        }
      }
      if (crackStage >= 1) {
        ctx.fillStyle = "#D8AD7C";
        [[14, 15], [17, 15], [13, 16], [18, 16], [14, 18], [17, 17], [15, 14]].forEach(
          ([cx, cy]) => ctx.fillRect(cx, cy, 1, 1)
        );
        ctx.fillStyle = "#0D0704";
        [
          [15, 15], [16, 15], [14, 16], [15, 16], [16, 16], [17, 16],
          [14, 17], [15, 17], [16, 17], [13, 17], [18, 15], [16, 18],
        ].forEach(([cx, cy]) => ctx.fillRect(cx, cy, 1, 1));
      }
    });
  });
}

export function makeLeafTexture(baseHex = "#245E36", seed = 71, pool = sharedPool) {
  const key = `leaf:${baseHex}:${seed}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(16, (ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d = (rand() - 0.5) * 36 + ((x + y) % 3 === 0 ? 8 : -5);
          ctx.fillStyle = rgbCss(shadeRgb(base, d));
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  });
}

export function makeGrassTopTexture(baseHex = "#295C32", seed = 83, repeatX = 8, repeatY = 8, pool = sharedPool) {
  const key = `grass:${baseHex}:${seed}:${repeatX}:${repeatY}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(
      16,
      (ctx) => {
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const d = (rand() - 0.5) * 30 + (rand() > 0.85 ? 12 : 0);
            ctx.fillStyle = rgbCss(shadeRgb(base, d));
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      repeatX,
      repeatY
    );
  });
}

export function makeVoxelCobbleTexture(baseHex = "#64748B", seed = 97, repeatX = 4, repeatY = 4, pool = sharedPool) {
  const key = `cobble:${baseHex}:${seed}:${repeatX}:${repeatY}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(
      32,
      (ctx) => {
        const blockShades = [];
        for (let by = 0; by < 4; by++) {
          blockShades[by] = [];
          for (let bx = 0; bx < 4; bx++) {
            blockShades[by][bx] = (rand() - 0.5) * 28;
          }
        }
        for (let y = 0; y < 32; y++) {
          const by = Math.floor(y / 8);
          const seamY = y % 8 === 0;
          for (let x = 0; x < 32; x++) {
            const off = by % 2 === 0 ? 0 : 4;
            const bx = Math.floor(((x + off) % 32) / 8);
            const seamX = (x + off) % 8 === 0;
            let delta = blockShades[by][bx] + (rand() - 0.5) * 10;
            if (seamX || seamY) delta -= 26;
            ctx.fillStyle = rgbCss(shadeRgb(base, delta));
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      repeatX,
      repeatY
    );
  });
}

export function makeVoxelWaterTexture(baseHex = "#0EA5E9", seed = 109, repeatX = 2, repeatY = 2, pool = sharedPool) {
  const key = `water:${baseHex}:${seed}:${repeatX}:${repeatY}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(baseHex);
    const rand = mulberry32(seed);
    return createPixelTexture(
      16,
      (ctx) => {
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const wave = Math.sin((x + y * 0.5) * 0.8) * 14;
            const foam = rand() > 0.9 ? 28 : 0;
            const d = wave + foam + (rand() - 0.5) * 12;
            ctx.fillStyle = rgbCss(shadeRgb(base, d));
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      repeatX,
      repeatY
    );
  });
}

export function makeVoxelBannerTexture(primaryHex = "#F59E0B", accentHex = "#FEF3C7", seed = 127, pool = sharedPool) {
  const key = `banner:${primaryHex}:${accentHex}:${seed}`;
  return pool.cacheTexture(key, () => {
    const base = hexToRgb(primaryHex);
    const acc = hexToRgb(accentHex);
    const rand = mulberry32(seed);
    return createPixelTexture(16, (ctx) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const isStripe = x === 7 || x === 8 || y === 2 || y === 13;
          const col = isStripe ? acc : base;
          const d = (rand() - 0.5) * 16;
          ctx.fillStyle = rgbCss(shadeRgb(col, d));
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });
  });
}

export function makeContactShadowTexture(pool = sharedPool) {
  return pool.cacheTexture("contact-shadow", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(0,0,0,0.68)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.32)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  });
}
