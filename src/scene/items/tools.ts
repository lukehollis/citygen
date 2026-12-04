// Tools items, modelled in two modules.
import type { ItemSet } from "./itemKit";
import { FORGE } from "./toolsForge";
import { CRAFT } from "./toolsCraft";

export const ITEMS: ItemSet = { ...FORGE, ...CRAFT };
