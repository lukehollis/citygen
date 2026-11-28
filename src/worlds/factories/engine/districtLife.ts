import type { Scenario } from "./types";

export interface ResidentWalk {
  from: [number, number];
  to: [number, number];
  era: string;
  phase: number;
  pose?: string;
  rotation?: number;
  floor?: number;
}

/** Background inhabitants use clear work and access spaces. Their routines are
 * original scene dressing, separate from simulated labour and historical evidence. */
export function districtLife(s: Scenario): ResidentWalk[] {
  const id = s.templateId || s.id;
  const walk = (
    from: [number, number],
    to: [number, number],
    phase = 0,
    floor = 0
  ): ResidentWalk => ({ from, to, era: "worker", phase, floor });
  const idle = (
    x: number,
    z: number,
    rotation = 0,
    floor = 0,
    era = "worker"
  ): ResidentWalk => ({
    from: [x, z],
    to: [x, z],
    era,
    phase: 0,
    pose: "Idle",
    rotation,
    floor,
  });
  const repeat = (routes: ResidentWalk[]) =>
    routes.flatMap((route, i) =>
      route.pose
        ? [route]
        : [
            route,
            { ...route, phase: route.phase + 1.9 + i * 0.2 },
            {
              ...route,
              from: route.to,
              to: route.from,
              phase: route.phase + 3.1 + i * 0.3,
            },
          ]
    );

  switch (id) {
    case "eic":
      return repeat([
        walk([100, -149], [100, 128], 0.2),
        walk([156, -143], [156, 126], 1.1),
        idle(102, -70, 1.2, 0, "clerk"),
      ]);
    case "voc":
      return repeat(
        [103, 125, 163, 185, 212].map((x, i) =>
          walk([x, -145], [x, 113], i * 0.31)
        )
      );
    case "hanse":
      return repeat([
        walk([100, -152], [100, 137], 0.1),
        walk([148, -144], [148, 132], 1.2),
        walk([-28, -202], [-28, -183], 0.4),
      ]);
    case "silk":
      return repeat([
        walk([-40, -144], [-40, -135], 0.2, 0.15),
        walk([40, -144], [40, -135], 1.1, 0.15),
        idle(-7, -170, 0.4, 0.2),
      ]);
    case "qin":
      return repeat([
        walk([132, -184], [132, -163], 0.2, 0.11),
        walk([120, -180], [120, -165], 1.1, 0.11),
        idle(136, -181, 2.5, 0.11),
      ]);
    case "canal":
      return repeat([
        walk([-3, -128], [2, -128], 0.2, 0.15),
        walk([-3, -194], [2, -194], 1.1, 0.15),
        idle(5.4, -126, 0.5, 0.15, "clerk"),
        idle(128.5, -116, 2, 0.15),
      ]);
    case "toyota":
      return repeat([
        walk([96.5, -211], [96.5, 127], 0.2),
        idle(104, -128, 1.6),
        idle(148, -132, -1.2),
      ]);
    case "mint":
      return repeat([
        walk([0, -155], [0, -111], 0.3),
        walk([-15, -26], [15, -26], 1.1),
      ]);
    case "venice":
      return repeat([
        walk([4, -185], [4, -177], 0.2, 0.3),
        walk([-4, -96], [-4, -104], 1.2, 0.3),
        walk([115, -194], [115, -186], 0.4, 0.3),
        idle(44, -161, 1.2),
      ]);
    case "woolwich":
      return repeat([
        walk([-54, -171], [-30, -171], 0.3, 0.16),
        walk([87, -211], [87, -98], 1.1),
        idle(116, -200, Math.PI),
      ]);
    default:
      return [];
  }
}
