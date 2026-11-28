import { definition } from "./catalog";
import { discoveryRecords } from "./discoveries";
import { goods } from "./guide";
import { lowerName, t } from "./i18n";
import type { GameState, Scenario, Source } from "./types";

/** Moments in a featured world's story, each set off by something the player's yard does. */
export type BeatTrigger =
  | "first-delivery"
  | "contract-1"
  | "disruption"
  | "milestone"
  | "contract-2"
  | "upgrade"
  | "rest"
  | "contract-3";

export interface Beat {
  id: BeatTrigger;
  title: string;
  vignette: string;
  evidence: string;
  cite: { source: number } | { discovery: string } | { notes: true };
  crew?: string;
}

export interface Chronicle {
  milestone: number;
  beats: Beat[];
}

const worlds: Record<string, Beat[]> = {
  eic: [
    {
      id: "first-delivery",
      title: t("The first chest goes out"),
      vignette: t(
        "Imagine a porter heaving your first packed chest onto a handcart, bound for the sale. The tea inside was grown and first packed half a world away; this yard only checks it, weighs it and sends it on."
      ),
      evidence: t(
        "London was the receiving and selling end of the Company’s sea trade with Asia. The tea itself was grown, and first packed, overseas."
      ),
      cite: { source: 0 },
      crew: "packing",
    },
    {
      id: "contract-1",
      title: t("Lots for the sale"),
      vignette: t(
        "Imagine a clerk chalking a number on each of twelve chests. Every chest is a lot, and before the sale, buyers will open samples and judge the tea for themselves."
      ),
      evidence: t(
        "The Company sold its tea in lots at auctions in London, at East India House. Buyers inspected samples before they bid."
      ),
      cite: { source: 1 },
      crew: "packing",
    },
    {
      id: "disruption",
      title: t("A ship comes in late"),
      vignette: t(
        "Imagine the quay foreman staring downriver for a sail that should have arrived days ago. Until it docks, the only tea to pack is the tea you stored."
      ),
      evidence: t(
        "Tea crossed the oceans in wooden chests lined with tin or lead, which helped protect the leaves on the long voyage."
      ),
      cite: { discovery: "eic-chest" },
      crew: "tea-port",
    },
    {
      id: "milestone",
      title: t("A crowded riverside"),
      vignette: t(
        "Imagine carts jammed in a narrow lane behind the wharves while porters shout for room. Every court near the river seems to hold somebody’s cargo."
      ),
      evidence: t(
        "Rocque’s 1746 map of London shows Thames wharves backed by compact streets, enclosed courts and deeper inland blocks."
      ),
      cite: { source: 2 },
      crew: "store",
    },
    {
      id: "contract-2",
      title: t("Sold by the candle"),
      vignette: t(
        "Imagine the sale room at East India House, packed with buyers. A candle is lit, and the bidding races against the flame."
      ),
      evidence: t(
        "London tea sales at East India House were conducted by the candle. The warehouse and the sale room were separate parts of the trade."
      ),
      cite: { source: 1 },
      crew: "store",
    },
    {
      id: "upgrade",
      title: t("Mending the cases"),
      vignette: t(
        "Imagine the case shop with a second workbench and twice the hammering, mending split chests and nailing up new ones."
      ),
      evidence: t(
        "Tea was normally packed in chests before it was shipped. A London shop repairing and replacing damaged cases is this game’s interpreted stage, not a recorded Company workshop."
      ),
      cite: { discovery: "eic-chest" },
      crew: "chest-shop",
    },
    {
      id: "contract-3",
      title: t("What the trade rested on"),
      vignette: t(
        "Imagine the yard after the season’s last sale: chests, scales, carts and tired porters. What you can’t see from London is the colonial power behind the trade, or the opium that helped pay for the tea."
      ),
      evidence: t(
        "The Company’s commercial system depended on colonial domination. To fund the tea trade it illegally exported opium grown in India to China, which led to war."
      ),
      cite: { source: 0 },
    },
  ],
  giza: [
    {
      id: "first-delivery",
      title: t("The first stones arrive"),
      vignette: t(
        "Imagine a sledge grinding up to the pyramid with your first dressed blocks, a team leaning into the ropes. Behind them, the bakers are already heating the next batch of bread molds."
      ),
      evidence: t(
        "Excavations at Giza reveal a large settlement that served pyramid construction, including bakeries. Bread and beer were staples in the rations for royal labour projects."
      ),
      cite: { source: 0 },
      crew: "construction",
    },
    {
      id: "contract-1",
      title: t("Bread baked in pots"),
      vignette: t(
        "Imagine the bakery court at dawn: smoke in the air and rows of heavy clay pots heating in the embers. Dough goes in, a second hot pot goes on top, and the crews get their bread."
      ),
      evidence: t(
        "AERA excavated bakeries with hearths, mixing vats and pits for bedja bread molds. Tomb scenes show molds being heated, and modern experiments have tested how the bread was baked."
      ),
      cite: { source: 0 },
      crew: "bakery",
    },
    {
      id: "disruption",
      title: t("Waiting on the river"),
      vignette: t(
        "Imagine the grain boats overdue and a storekeeper counting what is left in the jars. A crew that can’t eat can’t haul stone, so every ration in store matters."
      ),
      evidence: t(
        "Research on ancient Nile branches places the delivery basins and waterways that served Khufu’s builders east of the plateau."
      ),
      cite: { source: 10 },
      crew: "grain",
    },
    {
      id: "milestone",
      title: t("A logbook of stone"),
      vignette: t(
        "Imagine a boat crew unloading fine white limestone at the harbour while someone keeps a day-by-day record of every trip."
      ),
      evidence: t(
        "Merer’s logbook, on papyri found at Wadi el-Jarf, records crews bringing fine limestone by boat from Tura to Khufu’s pyramid."
      ),
      cite: { source: 2 },
      crew: "stone-landing",
    },
    {
      id: "contract-2",
      title: t("Masts on two legs"),
      vignette: t(
        "Imagine the harbour busy with cargo boats, each mast standing on two legs like a giant letter A."
      ),
      evidence: t(
        "Rock carvings beneath a cartouche of Khufu at Elkab show boats with bipod (two-legged) masts. The game’s cargo boats follow them; their size and loads are interpreted."
      ),
      cite: { source: 11 },
      crew: "stone-landing",
    },
    {
      id: "upgrade",
      title: t("Another team of masons"),
      vignette: t(
        "Imagine the dressing yard ringing with tools as a second team sets to work, squaring rough blocks from the quarry next door."
      ),
      evidence: t(
        "Plans of Giza show a quarry just south of Khufu’s pyramid, while fine limestone came by boat from Tura. The game keeps them as two supply streams."
      ),
      cite: { source: 4 },
      crew: "masons",
    },
    {
      id: "rest",
      title: t("Bread, beer and shade"),
      vignette: t(
        "Imagine a crew coming off a long shift to bread, beer and shade in the settlement’s courts, swapping stories before they sleep."
      ),
      evidence: t(
        "South of the plateau, archaeologists excavated a settlement with gallery buildings, stores and bakeries; parts of it served later pyramids. How many people worked on Khufu’s pyramid, and how, is still debated."
      ),
      cite: { source: 1 },
      crew: "brewery",
    },
    {
      id: "contract-3",
      title: t("Wrapped in white stone"),
      vignette: t(
        "Imagine the finished pyramid as its builders meant it to be seen: wrapped in smooth, polished white limestone that blazed in the sun."
      ),
      evidence: t(
        "Fine white limestone from Tura formed the Great Pyramid’s polished outer casing. National Museums Scotland holds a surviving casing stone."
      ),
      cite: { source: 3 },
      crew: "construction",
    },
  ],
  silk: [
    {
      id: "first-delivery",
      title: t("A bale for the road"),
      vignette: t(
        "Imagine a merchant tugging the ropes tight on your first bale before it is loaded onto a camel. It will change hands many times before anyone wears the silk."
      ),
      evidence: t(
        "The Silk Roads were a network of routes linking settlements and trading centres. Goods were relayed and traded along the way, not carried end to end by one caravan."
      ),
      cite: { source: 0 },
      crew: "packing",
    },
    {
      id: "contract-1",
      title: t("Not only silk"),
      vignette: t(
        "Imagine the courtyard on a busy evening: bales of cloth, sacks of spice, crates of pottery and traders bargaining in several languages."
      ),
      evidence: t(
        "The Silk Roads network carried textiles, ceramics, spices and many other goods. Silk was one cargo among many."
      ),
      cite: { source: 0 },
      crew: "spice-import",
    },
    {
      id: "disruption",
      title: t("When the well runs low"),
      vignette: t(
        "Imagine the well-keeper measuring out water jar by jar while thirsty camels wait in the yard. No caravan sets off on the next leg without water."
      ),
      evidence: t(
        "In arid regions, water management helped sustain trading settlements and travel. A heritage assessment of Rabati Malik publishes a plan of its covered reservoir."
      ),
      cite: { source: 2 },
      crew: "water",
    },
    {
      id: "milestone",
      title: t("A pattern travels"),
      vignette: t(
        "Imagine a weaver copying a pattern she saw on cloth from far to the east, then adding a twist of her own."
      ),
      evidence: t(
        "Surviving medieval Central Asian and Chinese textiles show techniques and patterns exchanged across political boundaries. Many makers and traders in between took part in the textile trade."
      ),
      cite: { discovery: "silk-textiles" },
      crew: "weaving",
    },
    {
      id: "contract-2",
      title: t("Behind strong walls"),
      vignette: t(
        "Imagine the great gate closing at dusk, the caravan’s goods locked in the storerooms while merchants and animals settle in for the night."
      ),
      evidence: t(
        "Rabati Malik’s surviving monumental portal and its archaeological plan are evidence of an enclosed caravanserai. Caravanserais sheltered merchants, their animals and their goods."
      ),
      cite: { source: 1 },
      crew: "store",
    },
    {
      id: "rest",
      title: t("Rest for travellers"),
      vignette: t(
        "Imagine travellers washing off the dust of the road and eating together in a shaded court, trading news from the last city and the next."
      ),
      evidence: t(
        "Caravanserais were places of rest as well as trade. A published reconstruction of Rabati Malik separates its service courts from a residential section."
      ),
      cite: { source: 2 },
      crew: "water",
    },
    {
      id: "contract-3",
      title: t("Many hands, many roads"),
      vignette: t(
        "Imagine your bales weeks from now, unpacked in a market you will never see and traded for goods you have never heard of."
      ),
      evidence: t(
        "The Silk Roads linked settlements and trading centres along many routes. Their cities and caravanserais were places of rest, trade and exchange."
      ),
      cite: { source: 0 },
      crew: "packing",
    },
  ],
  qin: [
    {
      id: "first-delivery",
      title: t("The first figure stands"),
      vignette: t(
        "Imagine your first finished figure, its paint still bright, carried carefully out of the inspection court. It is one of many being made for the First Emperor’s tomb."
      ),
      evidence: t(
        "The Terracotta Army is part of the mausoleum of the First Qin Emperor, near Mount Lishan."
      ),
      cite: { source: 1 },
      crew: "finishing",
    },
    {
      id: "contract-1",
      title: t("Shaped by hand"),
      vignette: t(
        "Imagine a potter smoothing wet clay over a figure’s shoulders, then bending close to work on the face."
      ),
      evidence: t(
        "Archaeologists study how the army’s workshops were organised, and the methods behind its clay figures and bronze equipment."
      ),
      cite: { source: 0 },
      crew: "forming",
    },
    {
      id: "disruption",
      title: t("Cold kilns"),
      vignette: t(
        "Imagine the kiln crew sitting beside cold kilns, listening for the next carts of fuel. There is time, at least, to check every worn tool."
      ),
      evidence: t(
        "The UCL and mausoleum museum research project studies how materials such as clay, bronze and wood were supplied to the workshops."
      ),
      cite: { source: 0 },
      crew: "kilns",
    },
    {
      id: "milestone",
      title: t("Bright weapons, an old puzzle"),
      vignette: t(
        "Imagine a craftsman coating the wooden parts of a weapon with glossy lacquer. More than two thousand years later, scientists would puzzle over how well those weapons survived."
      ),
      evidence: t(
        "Research links chromium traces on the army’s bronze weapons to decorative lacquer, not to a deliberate ancient anti-rust coating."
      ),
      cite: { discovery: "qin-pigments" },
      crew: "finishing",
    },
    {
      id: "contract-2",
      title: t("Colour, not grey"),
      vignette: t(
        "Imagine a painter brushing lacquer onto a fired figure, then bright colours over it. The grey warriors in today’s photos once looked very different."
      ),
      evidence: t(
        "Research has identified lacquer and pigments on the figures. Finished warriors were coloured, not the bare terracotta seen today."
      ),
      cite: { source: 2 },
      crew: "pigment",
    },
    {
      id: "upgrade",
      title: t("Small teams, many batches"),
      vignette: t(
        "Imagine several small teams working side by side, each finishing its own batch of parts before passing them on."
      ),
      evidence: t(
        "Studies of the army’s bronze crossbow triggers found groups that fit small workshop cells making and assembling batches, rather than one modern-style assembly line."
      ),
      cite: { discovery: "qin-triggers" },
      crew: "forming",
    },
    {
      id: "rest",
      title: t("Not there by choice"),
      vignette: t(
        "Imagine the end of a long day in the workshop courts. Not everyone who worked on the First Emperor’s tomb was there by choice."
      ),
      evidence: t(
        "The imperial project involved coercive labour. This game’s rest station is a teaching mechanic, not a picture of how those workers were treated, and the game never rewards coercion."
      ),
      cite: { notes: true },
      crew: "forming",
    },
    {
      id: "contract-3",
      title: t("A burial landscape"),
      vignette: t(
        "Imagine climbing the slopes of Mount Lishan and looking north: the great earthen mound inside its enclosures, the army’s pits to the east and the river plain beyond."
      ),
      evidence: t(
        "A published site plan places the burial mound inside inner and outer enclosures, with the army pits to the east, the Wei river landscape to the north and Mount Lishan to the south."
      ),
      cite: { source: 3 },
    },
  ],
};

/** The Chronicle of a featured world. Withheld worlds and custom yards have none. */
export function chronicleFor(s: Scenario): Chronicle | null {
  const beats = s.startEmpty ? undefined : worlds[s.id];
  if (!beats) return null;
  return { milestone: Math.round((s.targets[0] + s.targets[1]) / 2), beats };
}

/** Whether a beat's moment has happened, read from the game state. */
export function beatReached(
  g: GameState,
  s: Scenario,
  c: Chronicle,
  id: BeatTrigger
): boolean {
  switch (id) {
    case "first-delivery":
      return (g.sold[s.goal] || 0) > 0;
    case "contract-1":
      return g.stage >= 1;
    case "contract-2":
      return g.stage >= 2;
    case "contract-3":
      return g.stage >= 3;
    case "disruption":
      return g.eventIndex >= 2 || (g.eventIndex >= 1 && g.tick >= g.eventUntil);
    case "milestone":
      return (g.sold[s.goal] || 0) >= c.milestone;
    case "upgrade":
      return g.nodes.some((n) => n.level > 1);
    case "rest":
      return g.nodes.some((n) => definition(s, n).kind === "welfare");
  }
}

/** Add the beats the yard has just reached to its Chronicle, and return them to show. */
export function recordBeats(g: GameState, s: Scenario): Beat[] {
  const c = chronicleFor(s);
  if (!c) return [];
  const quiet = g.beats === undefined;
  const earned = (g.beats ??= []);
  const fresh = c.beats.filter(
    (b) => !earned.includes(b.id) && beatReached(g, s, c, b.id)
  );
  earned.push(...fresh.map((b) => b.id));
  return quiet ? [] : fresh;
}

export function beatHint(s: Scenario, c: Chronicle, id: BeatTrigger): string {
  const goal = goods(s);
  const rest =
    s.buildings.find((b) => b.kind === "welfare")?.label ?? t("rest station");
  return {
    "first-delivery": t("Make your first delivery"),
    "contract-1": t("Fulfil contract {number}", { number: 1 }),
    disruption: t("Get through your first disruption"),
    milestone: t("Deliver {count} {goods}", { count: c.milestone, goods: goal }),
    "contract-2": t("Fulfil contract {number}", { number: 2 }),
    upgrade: t("Upgrade a building"),
    rest: t("Build a {building}", { building: lowerName(rest) }),
    "contract-3": t("Fulfil contract {number}", { number: 3 }),
  }[id];
}

export function beatSource(s: Scenario, beat: Beat): Source | null {
  if ("source" in beat.cite) return s.sources[beat.cite.source] ?? null;
  if ("discovery" in beat.cite) {
    const id = beat.cite.discovery;
    return discoveryRecords.find((d) => d.id === id)?.source ?? null;
  }
  return null;
}
