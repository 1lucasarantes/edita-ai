import { createBlockyCharacter } from "../rig/BlockyRig.js";
import { sharedPool } from "../core/ResourcePool.js";

/**
 * Elenco genérico de exemplo (Leo & Nina) para o template 3D Cúbico.
 * Substitua cores, cabelos e acessórios pelos personagens da sua própria história.
 */
export function createCast(pool = sharedPool) {
  const leo = createBlockyCharacter(
    {
      name: "Leo",
      seed: 11,
      scale: 1.0,
      skinHex: "#F1C29B",
      hairHex: "#3B2314",
      hairAccentHex: "#24140B",
      hairStyle: "fringe",
      outfitType: "hoodie",
      shirtHex: "#2563EB",
      shirtPocketHex: "#1D4ED8",
      pantsHex: "#1F2937",
      shoeHex: "#334155",
      soleHex: "#F8FAFC",
    },
    pool
  );

  const nina = createBlockyCharacter(
    {
      name: "Nina",
      seed: 29,
      scale: 0.96,
      skinHex: "#E8B48A",
      hairHex: "#271710",
      hairAccentHex: "#140A06",
      hairStyle: "ponytail",
      outfitType: "blouse",
      shirtHex: "#DB2777",
      shirtPocketHex: "#BE185D",
      pantsHex: "#1E293B",
      hasEyelashes: true,
      lipstickHex: "#BE123C",
      defaultBlush: 0.22,
    },
    pool
  );

  return { leo, nina };
}
