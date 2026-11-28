# Chang'an: research notes

`changan.json` is merged from four modules in `changan/`:

    cd backend && C=../fixtures/featured/changan && uv run python scripts/merge_plan.py \
      $C/early.json $C/tang.json $C/later.json $C/modern.json -o ../fixtures/featured/changan.json

Each module is written by a script in `changan/build/` (`uv run python ../fixtures/featured/changan/build/tang.py` from
`backend/`). The scripts read an index of OpenStreetMap features and Wikidata places in `build/.cache/` (gitignored;
re-fetch it with `../_lib/fetch_evidence.py changan 34.2600 108.9350 6000`, plus the neighbourhoods, walls and gates,
streets, railways, parks, water and land use from `build/fetch_extra.py`). Adachi's plan (download it into
`build/.cache/adachi-1910.png`) gives the ward names; it is a schematic plan and is not draped.

## Totals

51 landmarks, 241 districts (3 early, 113 Tang wards, markets and palace cities, 10 Ming-Qing, 115 modern), 33 streets,
116 walls (the outer, palace, imperial, Daming and Ming walls and the 108 ward walls), 2 bodies of water, 12 parks, 12 eras
from 202 BC to 2100, 15 population figures, 41 events.

## Method and evidence

- **The Tang grid.** The city is drawn as a grid in metres (`grid.py`) from the archaeological survey (Ma Dezhi 1963; the
  figures on Chinese Wikipedia's 唐長安城): the outer city 9,721 x 8,652 m, the Palace City 2,820 x 1,492 m, the Imperial
  City 2,820 x 1,843.6 m (the 220 m cross street counted within it), Zhuque Avenue 155 m, the wards 500-838 m north-south
  and 550-1,125 m east-west; ordinary streets 60 m, the gate avenues 108-120 m. The wards beside Zhuque Avenue are 558 m wide
  and the next 700 m, which puts the Hanguang Gate where it was found.
- **The fit.** `georef.py` fits the grid by least squares to the excavated Hanguang and Zhuque gates in the Ming south wall,
  the Daxingshan Temple (which filled Jingshan ward) and the two Wild Goose pagodas: scale 0.98, the grid 0.7° off north,
  residuals 19-135 m. Independent checks: the excavated south wall of the Palace City lies 29 m from the fitted line, the
  Danfeng Gate 43 m from the north wall, the Xuanwu Gate 19 m, and the Tang City Wall Heritage Park strips on the fitted
  west wall; the Xingqing Palace Park and the Qinglong monastery fall in their wards.
- **Wards.** Names and places after Adachi Kiroku's plan of 1910 and Xu Song; each ward walled (the ward walls are drawn) and
  dense in the north and centre, thin in the four southern rows, which Song Minqiu describes as fields. The richest wards
  are those of the east near the palaces and the East Market.
- **Monuments.** Xiong's Sui-Tang Chang'an and Heng Chye Kiang for the palaces, monasteries and the foreign temples. The
  Zhuangyan and Dazongchi wooden pagodas (about 97 m, from the texts) are conjectural in height and place within their
  wards; the Linde Hall is placed approximately.
- **After 904.** The town inside the old Imperial City; the Ming walls from the positions of their gates (13.8 km round,
  against the recorded 13.74 km); the Manchu city between North and East streets; the Prince of Qin's palace from its
  surviving wall fragment (its extent is approximate). Population figures before 1949 are conjectural.
- **Modern.** Today's blocks still follow the Tang wards, so the ward outlines are reused as modern districts, dated by when
  each part was built up; the Daming Palace shanty town (1950-2008) gives way to the park of 2010. OpenStreetMap's building
  footprints are partial in Xi'an, so generated blocks fill the rest after 1990. Population: censuses of 2010 and 2020 and
  the estimate for 2025; the master plan's cap of 15.6 million for 2035; beyond that, an extrapolation in line with the UN's
  projection of China's decline.

## Known gaps

- Han Chang'an lies outside the 6 km circle; it is told in the eras and events, not drawn.
- The Qujiang pond of the Tang is drawn from Adachi and the modern pool; its true outline is not known.
- The ward gates, cross streets and the mansions and offices inside the wards are left to the generator.
- The modern districts beyond the Tang walls are coarse bands.
