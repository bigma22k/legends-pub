// EU 14 allergens, numbered as on the printed menu.
export const ALLERGENS: Record<number, string> = {
  1: "glutén",
  2: "rákfélék",
  3: "tojás",
  4: "hal",
  5: "földimogyoró",
  6: "szójabab",
  7: "tej (laktóz)",
  8: "diófélék",
  9: "zeller",
  10: "mustár",
  11: "szezámmag",
  12: "kén-dioxid",
  13: "csillagfürt",
  14: "puhatestűek",
};

export const ALLERGEN_IDS = Object.keys(ALLERGENS).map(Number);
