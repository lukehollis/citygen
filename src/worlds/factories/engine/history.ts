import { withMeshFootprints } from "./art";
import { t } from "./i18n";
import type { Scenario } from "./types";

export interface HistoricalDetail {
  title: string;
  detail: string;
  source: number;
}

export interface HistoricalProfile {
  setting: string;
  architecture: string;
  transport: string;
  practice: HistoricalDetail[];
  interpretation: string;
  workshopNotes: Record<string, string>;
}

/** Evidence describes the period; these are deliberately not claimed to be surveyed reconstructions. */
export const historicalProfiles: Record<string, HistoricalProfile> = {
  eic: {
    setting: t(
      "A London riverside receiving yard serving the Company’s tea trade around 1770."
    ),
    architecture: t(
      "Brick warehouses, timber loading doors, hoists, tiled roofs and sailing cargo vessels. Compact inland blocks, narrow waterfront properties and enclosed courts draw on Rocque’s 1746 City and Tower map sheets. The receiving yard rotates and compresses that urban grain; it is not a traced EIC property plan."
    ),
    transport: t(
      "Tea arrived from China in shipping chests. The local routes represent porters and handcarts between the quay, repair shop, weighing room and auction stores."
    ),
    practice: [
      {
        title: t("A mapped urban setting"),
        detail: t(
          "Rocque’s 1746 plan shows wharves backed by compact streets, enclosed courts and deeper inland blocks. These relationships shape the surrounding district. The 1746 map is a comparator for the 1770 setting, not evidence that every property stayed unchanged."
        ),
        source: 2,
      },
      {
        title: t("Tea was traded, not grown here"),
        detail: t(
          "London was the receiving and selling end of a maritime trade with Asia. The tea crop and initial packing took place overseas."
        ),
        source: 0,
      },
      {
        title: t("Auction lots"),
        detail: t(
          "The Company held London tea auctions at East India House. Buyers inspected samples before bidding; sales were historically conducted by the candle."
        ),
        source: 1,
      },
    ],
    interpretation: t(
      "The chest-repair and reweighing cell is an illustrative port operation. It compresses the journey, grading and auction administration into a playable local chain; it is not the surveyed floor plan of an EIC warehouse."
    ),
    workshopNotes: {
      "tea-port": t(
        "Receives already packed tea from the overseas supply chain. “Tea” units represent the contents of inbound chests, not a London tea plantation."
      ),
      "chest-shop": t(
        "Makes replacement packing cases for damaged cargo. Historical tea was normally packed before shipping; this repair cell is an interpreted logistics stage."
      ),
      packing: t(
        "Weighs and consolidates tea into lots for the Company’s London sales. Sample inspection and lot accounting are represented by the cycle."
      ),
    },
  },
  giza: {
    setting: t(
      "Khufu’s construction landscape in the Fourth Dynasty, approximately 2550 BCE."
    ),
    architecture: t(
      "Khufu’s plateau, its enclosure court, a quarry to its south, royal cemetery cores and three small queens’ pyramids east and south of the mortuary-temple axis. A descending eastern causeway meets the landing. Boat-pit footprints mark the southern and eastern sides. The southern settlement has mudbrick household courts, gallery blocks, stores, low bakery walls and ceramic bedja molds. The later Khafre and Menkaure monuments are excluded."
    ),
    transport: t(
      "Stone sledges on land and boats on the eastern Nile waterways. The inland receiving courts accept grain and Tura stone hauled from the landing. Bipod masts, quarter steering oars and rope rigging follow Old Kingdom boat evidence; vessel dimensions and cargo capacity are interpreted."
    ),
    practice: [
      {
        title: t("Plateau and eastern harbor"),
        detail: t(
          "Digital Giza places Khufu’s causeway east of the pyramid. AERA’s landscape reconstruction and Nile-branch research place the delivery basins and waterways east of the plateau. The game preserves these relationships while compressing distances."
        ),
        source: 5,
      },
      {
        title: t("Boat-pit locations"),
        detail: t(
          "Digital Giza records two boat pits parallel to the southern pyramid face, two parallel to its eastern face and a fifth parallel to the causeway. Five low ground markers preserve these relationships; their depth and original covering are not reconstructed."
        ),
        source: 8,
      },
      {
        title: t("Bread in ceramic molds"),
        detail: t(
          "AERA excavated bakery hearths, mixing vats and depressions for bedja bread molds. Its experimental reconstruction tested baking with heated molds and charcoal."
        ),
        source: 0,
      },
      {
        title: t("River-borne stone"),
        detail: t(
          "Merer’s logbook records crews bringing fine limestone by boat from Tura to Khufu’s pyramid. The local quarry and Nile landing represent different supply streams."
        ),
        source: 2,
      },
      {
        title: t("Khufu-era sailing boats"),
        detail: t(
          "Yale’s Elkab survey records boat carvings beneath a Khufu cartouche with bipod masts. These inform the cargo boats’ mast and rigging; the model is an interpretation of a working vessel, not a copy of a royal funerary boat."
        ),
        source: 11,
      },
      {
        title: t("Smooth limestone casing"),
        detail: t(
          "Fine white limestone from Tura formed the polished outer casing. Finishing the game’s contracts replaces the symbolic construction courses with a smooth limestone silhouette."
        ),
        source: 3,
      },
    ],
    interpretation: t(
      "Monument relationships follow the archaeological plans, but this is a compressed playable landscape. The excavated southern settlement includes phases serving later pyramids: the household arrangement and gallery roofs are interpretations, not an exact Khufu settlement survey. Precinct walls show a plan relationship, not an attested original height. Boat-pit markers show locations rather than excavated depths or a proven construction sequence. Valley-temple foundations avoid inventing a complete lost elevation. Fields illustrate Nile agriculture rather than surveyed ancient plots. Rations, labour numbers and construction time are compressed."
    ),
    workshopNotes: {
      bakery: t(
        "Uses emmer grain and acacia fuel to heat ceramic bedja molds. Each bread unit stands for a crew ration; the exact ancient recipe is not asserted."
      ),
      brewery: t(
        "Represents a brewery supplying beer rations alongside bread. Grain and water are symbolic inputs; fermentation and ancient brewing schedules are compressed."
      ),
      masons: t(
        "Dresses local limestone with a stylised hand-tool work area. Finished units represent prepared blocks, not an attested standard block size."
      ),
      construction: t(
        "A delivery stands for a stone placement supported by provisions. The monument’s growth is symbolic; a single proven ramp system is not implied."
      ),
      "stone-landing": t(
        "An inland receiving court for fine Tura limestone brought by boat to the eastern landing and hauled onto the plateau. The transport journey is compressed; this station is not a dock in the dry production court."
      ),
      grain: t(
        "An inland receiving court for emmer and barley provisions arriving from the Nile supply network. Floodplain growing and river transport are represented in the surrounding landscape."
      ),
    },
  },
  silk: {
    setting: t(
      "An interpreted caravanserai on the Bukhara–Samarkand trade corridor around 1300."
    ),
    architecture: t(
      "Earthen and brick courtyards, a monumental pointed entrance and covered lodging cells. Rabati Malik’s published reconstruction informs paired southern utility courts, a northern residential hall with a domed colonnade and side gardens, and a covered reservoir south of the portal. The immediate landscape is a low steppe plain, not a ring of steep hills."
    ),
    transport: t(
      "Pack caravans and porters connect local yards. Goods changed hands along a network of routes; this does not depict one caravan travelling from China to Europe."
    ),
    practice: [
      {
        title: t("A plan with different kinds of space"),
        detail: t(
          "IICAS reproduces the Nemtseva and Briukhovetskaya reconstruction: southern service courts and a northern residential section. It also publishes a reservoir plan and section. Their relationships guide the game precinct; the precise room proportions, elevations and surrounding craft settlement are interpretations."
        ),
        source: 2,
      },
      {
        title: t("Secure accommodation"),
        detail: t(
          "Rabati Malik’s surviving portal and archaeological plan inform the enclosed entrance and storage courts. Caravanserais accommodated merchants, animals and goods."
        ),
        source: 1,
      },
      {
        title: t("An exchange network"),
        detail: t(
          "The Silk Roads linked settlements and trading centres along multiple routes. Textiles are one cargo among many; local weaving is an interpreted craft activity."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "The precinct uses archaeological plan relationships within a composite c.1300 caravan world. The covered reservoir is a reference to Rabati Malik’s multi-phase hydraulic landscape, not a precisely dated replica. Extra houses and provision plots represent a trading settlement; the later village recorded in the nineteenth century is not projected backward as a known medieval plan. Distances, animal capacity, water use and travel times are game scales."
    ),
    workshopNotes: {
      water: t(
        "A cistern and water-storage point provision travellers and animals. Supply interruptions create a reserve-management challenge."
      ),
      weaving: t(
        "An interpreted local textile workshop turning imported silk thread into woven bolts. The game does not claim that every caravanserai manufactured silk."
      ),
      packing: t(
        "Packages goods and provisions together for the next leg of a relayed trading journey."
      ),
    },
  },
  voc: {
    setting: t("An interpreted Amsterdam spice receiving yard around 1650."),
    architecture: t(
      "Blaeu’s 1649 plan informs narrow canal-facing properties, connecting waterways and inland courtyard blocks. The scene uses a rotated local district at game scale. Neither the later Oostenburg sea warehouse nor the Admiralty store built in 1656 is projected back to 1650."
    ),
    transport: t(
      "Sailing cargo vessels, handcarts and porters. Spices are received as traded cargo; no pepper plantation is placed in Amsterdam."
    ),
    practice: [
      {
        title: t("Mapped canal blocks"),
        detail: t(
          "Blaeu’s 1649 bird’s-eye plan shows dense canal frontage and enclosed urban blocks. Four small bridges connect the interpreted district; they are functional game routes rather than identified historical bridge replicas."
        ),
        source: 1,
      },
      {
        title: t("Spice cargo"),
        detail: t(
          "Rijksmuseum collections include pepper from the Witte Leeuw and representations of Company trade and warehousing."
        ),
        source: 0,
      },
      {
        title: t("Coercive trade"),
        detail: t(
          "VOC expansion relied on violence and exploitation of spice-producing regions. Colonial trade conditions are part of the setting."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "The grading and repacking loop is an interpretation. “Dry pepper” denotes a sale-ready graded lot; it does not imply Amsterdam routinely manufactured pepper from fresh berries. Canal widths, blocks, bridge forms and property footprints are compressed compositions, not a complete Amsterdam survey."
    ),
    workshopNotes: {
      drying: t(
        "Inspects, sorts and prepares received pepper for storage. The upstream cultivation and drying of pepper are outside this local yard."
      ),
      cooper: t(
        "A cooperage prepares reusable containers for cargo consolidation."
      ),
    },
  },
  qin: {
    setting: t(
      "An interpreted workshop serving Qin Shihuang’s mausoleum near Lishan, around 220 BCE."
    ),
    architecture: t(
      "The published archaeological site plan locates the mound within north–south inner and outer enclosures, the army pits to the east, the Wei landscape northward and Mount Lishan to the south. A low stream borders the interpreted workshop district. Rammed-earth craft courts, grey roofs and earthen enclosure works replace modern excavation pavilions."
    ),
    transport: t(
      "Human and cart haulage between craft stages. The production network is represented at a tiny fraction of the mausoleum complex’s scale."
    ),
    practice: [
      {
        title: t("A landscape larger than the workshop"),
        detail: t(
          "Quinn and colleagues publish a site and geological plan in figure 1. These directional relationships guide the background precinct, northern river and southern Lishan terrain; the inferred production yard remains separate from the army-pit footprint."
        ),
        source: 3,
      },
      {
        title: t("A craft production problem"),
        detail: t(
          "The UCL–mausoleum museum project studies material supplies and workshop organisation across clay, bronze, wood and other resources."
        ),
        source: 0,
      },
      {
        title: t("Colour over lacquer"),
        detail: t(
          "Research identifies lacquer and pigments on the figures. Finished warriors are coloured, rather than shown only as today’s unpainted terracotta remains."
        ),
        source: 2,
      },
    ],
    interpretation: t(
      "Forming, firing, lacquering and painting are represented with abstract input quantities. The game does not assert one centrally timed assembly line or provide recovered kiln schedules. The visible earthwork is a construction interpretation for c.220 BCE. Preserved modern mound height, excavated pits and modern museum buildings are not treated as the appearance of the construction site. Distances, wall heights and pit covering are compressed."
    ),
    workshopNotes: {
      forming: t(
        "Forms and assembles stylised clay figures. The craft stage represents skilled work rather than identical interchangeable completed soldiers."
      ),
      finishing: t(
        "Applies a lacquer ground and coloured finish before inspection. Maintenance affects the game’s inspection results, an interpreted quality mechanic."
      ),
    },
  },
  hanse: {
    setting: t(
      "An interpreted Lübeck trading yard within the Baltic merchant network around 1350."
    ),
    architecture: t(
      "Brick gabled merchant houses, rear-access courts and narrow alleys draw on Lübeck’s medieval urban structure. A Brick Gothic basilica with one scaffolded tower references St Mary’s immediately before its recorded 1351 completion. The 1478 Holstentor and later salt-storehouse group are omitted."
    ),
    transport: t(
      "The playable routes cover local merchant haulage. The maritime network bringing salt, fish and cloth to the port extends beyond this yard."
    ),
    practice: [
      {
        title: t("Streets, courts and a building in progress"),
        detail: t(
          "UNESCO describes two long routes along the Old Town crest, merchant quarters and small workshops reached through rear alleys. These guide the surrounding streets and smaller rear courts at compressed game scale."
        ),
        source: 2,
      },
      {
        title: t("A tower completion date"),
        detail: t(
          "St Mary’s parish records completion of the twin-tower building in 1351. The scaffolded backdrop treats c.1350 as a construction period; its scaffold is an interpretation."
        ),
        source: 3,
      },
      {
        title: t("A network of merchants"),
        detail: t(
          "The Hanse joined trading towns and merchants across northern Europe. The museum’s research frames trade through networks and their changing relationships."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "Salted herring, cloth and merchant lots are representative cargoes. This is a composite Baltic port, not a surveyed Lübeck reconstruction or a claim that all herring was landed and cured there. The medieval urban grain and church form are interpreted at game scale. Neither the surviving later residences nor the church’s modern reconstruction is copied as a complete 1350 city. Scaffold placement is an art interpretation."
    ),
    workshopNotes: {
      curing: t(
        "An interpreted salting and barreling operation. Fresh cargo deteriorates sooner than preserved goods, making reserve planning useful."
      ),
    },
  },
  canal: {
    setting: t(
      "An interpreted early Ming grain port on China’s Grand Canal around 1415."
    ),
    architecture: t(
      "The bank has timber granary ranges, grey ceramic roofs, towpaths and grain barges. A northern feeder channel illustrates the Wen-to-canal relationship at Nanwang, accompanied by stores and agricultural ground."
    ),
    transport: t(
      "Barges move on the canal; the local yard uses handcarts and porters after unloading. The four-slot limit models shared port traffic capacity, not an attested canal regulation."
    ),
    practice: [
      {
        title: t("A dated hydraulic comparator"),
        detail: t(
          "The Nanwang study distinguishes the early Ming feeder arrangement from a map combining later Ming and Qing waterways and sluices. The scene uses the feeder relationship, not every later gate or lake shown in that diagram."
        ),
        source: 1,
      },
      {
        title: t("Caoyun"),
        detail: t(
          "UNESCO describes the imperial system coordinating grain and strategic materials, taxation and traffic control across the waterway network."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "Lock clearance and drying are represented by tally and receiving stages at the bank. Water is a capacity token, not grain manufactured with water. Local cart routes are distinguished from the off-site barge journey. This grain port is a composite early Ming setting. Channel widths and store placement are compressed; the later map is not a survey of 1415. The numerical hydrology in the modern research is not reproduced by the game."
    ),
    workshopNotes: {
      locks: t(
        "A landing and tally station represents passage accounting and port clearance. The larger hydraulic network lies beyond this compact yard."
      ),
      drying: t(
        "An interpreted receiving floor checks and stores grain. The recipe labels successive states of the same cargo, not newly created grain."
      ),
    },
  },
  toyota: {
    setting: t(
      "A small production cell inspired by Toyota’s production-system development in the 1960s."
    ),
    architecture: t(
      "Broad northlight sawtooth halls, loading aprons, service roads, utility poles and fields draw on Toyota’s 1959 Motomachi and 1965 Kamigo aerial photographs. These replace an isolated production court with an industrial district at a rural edge."
    ),
    transport: t(
      "Shop-floor transfer lanes replenish the next process. A visible parts trolley stands for internal conveyance; completed cars appear at final assembly."
    ),
    practice: [
      {
        title: t("Factory and rural surroundings"),
        detail: t(
          "Toyota’s archive provides dated aerial photographs of Motomachi in 1959 and Kamigo in 1965. They show large shed roofs, smaller service buildings, roads and surrounding agricultural land; later plants are not used as evidence for the 1965 scene."
        ),
        source: 1,
      },
      {
        title: t("Pull replenishment"),
        detail: t(
          "Toyota’s timeline records Kanban, synchronised processes, set-quantity delivery and continuous flow through the 1950s and 1960s."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "The game compresses stamping, engine assembly and final assembly into three cells. Electrical units, cycle times and bills of material are game scales; this is not a particular Toyota plant. The two archive sites are visual and spatial comparators. Kamigo was an engine plant; the game’s combined vehicle chain does not claim to be its actual floor plan. Roof orientation, field plots and electrical routes are interpreted."
    ),
    workshopNotes: {
      assembly: t(
        "Requests only one input cycle plus the safety stock you select. Excess upstream production cannot force cargo into this cell."
      ),
      stamping: t(
        "A powered press cell supplies body-panel batches to final assembly."
      ),
    },
  },
  mint: {
    setting: t(
      "An interpreted Royal Mint production yard at Tower Hill around its 1810 opening."
    ),
    architecture: t(
      "A three-storey neoclassical administration frontage with sash windows, giant columns, a central pediment and a long roof balustrade follows the museum’s 1810 image. The museum’s 1804 proposal informs receipt and assay functions; brick storage ranges and local London streets complete the surrounding composition."
    ),
    transport: t(
      "Controlled transfers between receipt, rolling, blank preparation, striking and stores."
    ),
    practice: [
      {
        title: t("Plan and elevation are different evidence"),
        detail: t(
          "The museum’s 1804 drawing is a proposal for administration and assay offices. It supplies functional and architectural relationships, not a measured as-built full factory layout."
        ),
        source: 2,
      },
      {
        title: t("The 1810 frontage"),
        detail: t(
          "The Royal Mint Museum reproduces a contemporary view with giant columns, sash windows, a central pediment and roof balustrade. These guide the office façade; the image does not establish an entire production-yard plan."
        ),
        source: 3,
      },
      {
        title: t("Purpose-built production"),
        detail: t(
          "Tower Hill offered space for steam-powered machinery when the Mint moved there in 1810."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "Melting and rolling share one game cell. Blank preparation and inspection are compressed; alloy, denomination, tolerances and production rates are not recreated. The 1804 proposal is not a completed plant survey. Shops, streets, transfer lanes and compressed office dimensions are interpreted. The move began in 1810 and continued to 1812; the setting does not imply every operation moved simultaneously."
    ),
    workshopNotes: {
      rolling: t(
        "Combines melting and rolling into one playable cell. “Rolled strip” denotes material ready for blanks."
      ),
      striking: t(
        "Represents steam-powered striking and a simplified release inspection."
      ),
    },
  },
  venice: {
    setting: t(
      "An interpreted sixteenth-century Arsenal craft yard beside the Venetian lagoon."
    ),
    architecture: t(
      "Covered brick and timber shipbuilding slips line two enclosed basins, connected to the waterfront. De’ Barbari’s 1500 woodcut supplies the earlier Arsenal and Castello context. The 1460 land gate remains distinct from the later 1686 water-gate towers."
    ),
    transport: t(
      "Timber, rope and fittings move from stores to craft sheds; finished galleys are outfitted at the waterfront."
    ),
    practice: [
      {
        title: t("A shipyard, not a housing estate"),
        detail: t(
          "The National Gallery’s lower-right block of the 1500 woodcut shows covered construction slips, enclosing ranges, basin water and dense streets outside the Arsenal. These guide the scene’s working water and roof groups."
        ),
        source: 5,
      },
      {
        title: t("Linked crafts"),
        detail: t(
          "The Arsenal brought together shipwrights, carpenters, blacksmiths and rope makers. Timber reached the lagoon from mainland forests by river."
        ),
        source: 0,
      },
      {
        title: t("A gate for the date"),
        detail: t(
          "The 1460 land gate used a triumphal-arch composition and reused Veneto-Byzantine columns. The game interprets that earlier entrance, omitting the later twin towers and the commemorative decoration added after Lepanto."
        ),
        source: 1,
      },
      {
        title: t("Oars and lateen canvas"),
        detail: t(
          "The galley’s slender hull, rowing outrigger and triangular auxiliary sail distinguish it from the square-rigged cargo ships of the northern ports. Bench count and vessel dimensions are compressed for the game."
        ),
        source: 4,
      },
    ],
    interpretation: t(
      "The game compresses a vessel into symbolic hull and rigging units. A one-vessel-per-day normal production rate is not assumed. The yard is not a complete historical Arsenal plan. The 1500 print is an earlier comparator for 1560, not a surveyed plan of every later extension. Basin widths, links, shed counts and hull frames are compressed. The later Corderie and water-gate ornament are excluded."
    ),
    workshopNotes: {
      ropes: t(
        "A ropewalk twists fibre into rigging. Its long working run is shortened to fit the playable yard."
      ),
      outfitting: t(
        "Combines symbolic hull and rigging kits at the waterfront. These game quantities are not a naval construction specification."
      ),
    },
  },
  woolwich: {
    setting: t(
      "An interpreted Royal Arsenal logistics yard during its mid-nineteenth-century expansion."
    ),
    architecture: t(
      "A large three-sided Grand Store courtyard and a distinct high-nave brass foundry with side aisles, clerestory and tower draw on Survey of London. Brick workshops, service yards and London terraces sit beside the rotated Thames frontage."
    ),
    transport: t(
      "Local carts connect production, inspection and secure stores; river deliveries supply the site."
    ),
    practice: [
      {
        title: t("Dated site plans"),
        detail: t(
          "Survey of London figure 117 presents plans for 1814 and 1858 among other dates; its building drawings describe the Grand Store and Royal Brass Foundry. Their relationships guide the industrial context while bracketing the c.1850 setting."
        ),
        source: 1,
      },
      {
        title: t("Manufacture and stores"),
        detail: t(
          "The Royal Arsenal brought together workshops for manufacture, proof, inspection and storage of cannon and shot."
        ),
        source: 0,
      },
    ],
    interpretation: t(
      "The game uses symbolic metal and ordnance units. It models logistics and maintenance without reproducing historical weapon-making specifications or complete proof procedures. The compound is rotated and compressed for the playable court. The 1858 plan is later comparative evidence; features known only after 1850 are not automatically included. Store dimensions, tower details and production allocation are interpreted."
    ),
    workshopNotes: {
      inspection: t(
        "A simplified inspection-and-release stage after machining. The actual historical proof procedure is outside the model."
      ),
    },
  },
};

export function historicallyGrounded(s: Scenario): Scenario {
  const p = historicalProfiles[s.id];
  const replacements: Record<string, Record<string, string>> = {
    giza: {
      market: "egypt-workshop",
      warehouse: "egypt-store",
      well: "egypt-water",
      dock: "egypt-landing",
    },
    silk: {
      market: "silk-workshop",
      warehouse: "silk-store",
      well: "silk-cistern",
    },
    qin: {
      market: "qin-workshop",
      warehouse: "qin-store",
      granary: "qin-store",
      well: "period-well",
    },
    canal: {
      market: "qin-workshop",
      warehouse: "qin-store",
      granary: "qin-store",
      well: "period-well",
    },
    toyota: {
      warehouse: "industrial-store",
      market: "industrial-store",
      well: "industrial-rest",
    },
  };
  return withMeshFootprints({
    ...s,
    buildings: s.buildings
      .filter((b) => b.kind !== "power" || s.recipes.some((r) => r.energy > 0))
      .map((b) => ({
        ...b,
        asset:
          s.id === "giza" && b.id === "quarry"
            ? "egypt-quarry"
            : s.id === "giza" && b.id === "construction"
              ? "egypt-construction"
              : replacements[s.id]?.[b.asset] || b.asset,
        description: p.workshopNotes[b.id] || b.description,
        ...(b.kind === "welfare"
          ? {
              label:
                s.id === "giza"
                  ? t("Crew provision court")
                  : s.id === "silk"
                    ? t("Traveller rest court")
                    : t("Crew rest station"),
            }
          : {}),
      })),
  });
}

export function historyFor(s: Scenario): HistoricalProfile {
  return historicalProfiles[s.templateId || s.id];
}
