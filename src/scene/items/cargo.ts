// Cargo items, modelled in two modules.
import type { ItemSet } from "./itemKit";
import { MATERIALS } from "./cargoMaterials";
import { GOODS } from "./cargoGoods";

export const ITEMS: ItemSet = { ...MATERIALS, ...GOODS };
