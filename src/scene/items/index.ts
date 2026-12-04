// The inventory items by catalog category. Each category is its own module and its own chunk, loaded
// only where items are drawn in three dimensions (the wardrobe studio and the icon bake); the game shows
// the baked icons.
import type { ItemSet } from "./itemKit";

export const ITEM_CATEGORIES = ["weapons", "shields", "armor", "food", "drink", "tools", "clothing", "currency", "writing", "medicine", "culture", "cargo"] as const;
export type ItemCategoryName = (typeof ITEM_CATEGORIES)[number];

export const ITEM_CATEGORY_LOADERS: Record<ItemCategoryName, () => Promise<{ ITEMS: ItemSet }>> = {
  weapons: () => import("./weapons"),
  shields: () => import("./shields"),
  armor: () => import("./armor"),
  food: () => import("./food"),
  drink: () => import("./drink"),
  tools: () => import("./tools"),
  clothing: () => import("./clothing"),
  currency: () => import("./currency"),
  writing: () => import("./writing"),
  medicine: () => import("./medicine"),
  culture: () => import("./culture"),
  cargo: () => import("./cargo"),
};
