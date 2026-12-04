// Food items, modelled in two modules.
import type { ItemSet } from "./itemKit";
import { KITCHEN } from "./foodKitchen";
import { PRODUCE } from "./foodProduce";

export const ITEMS: ItemSet = { ...KITCHEN, ...PRODUCE };
