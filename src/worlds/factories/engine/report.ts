import type { ContractReport, Scenario } from "./types";

/** A finished contract earns a star for each goal it met: finished within par time, crew welfare
 * never below 80%, and little cargo spoiled or rejected. Every finished contract earns at least one.
 * Thresholds are simple on purpose, so the card can say exactly why. */
export interface ContractGoals {
  /** Game-clock seconds. */
  par: number;
  /** Lowest crew welfare allowed, in percent. */
  welfare: number;
  /** Most cargo that may be spoiled or rejected. */
  lost: number;
}

export const WELFARE_GOAL = 80;

/** Par for each contract, in game-clock seconds: about 1.4 times a steady player who follows each
 * contract's checklist straight away and waits out disruptions. The clock stops while paused. */
const PAR: Record<string, [number, number, number]> = {
  eic: [210, 450, 480],
  giza: [210, 360, 600],
  silk: [210, 360, 420],
  qin: [210, 360, 420],
};

export function contractGoals(s: Scenario, stage: number): ContractGoals {
  const i = Math.max(0, Math.min(2, stage - 1));
  const before = i ? s.targets[i - 1] : 0;
  const units = s.targets[i] - before;
  const par =
    PAR[s.templateId || s.id]?.[i] ?? Math.ceil((units * 12 + 120) / 30) * 30;
  return { par, welfare: WELFARE_GOAL, lost: Math.max(3, Math.ceil(units / 6)) };
}

export function scoreContract(
  s: Scenario,
  stage: number,
  r: { seconds: number; welfare: number; lost: number; resumed?: boolean }
): ContractReport {
  const report: ContractReport = {
    stage,
    seconds: Math.round(r.seconds),
    welfare: Math.floor(r.welfare),
    lost: Math.round(r.lost * 10) / 10,
    stars: 1,
    ...(r.resumed ? { resumed: true } : {}),
  };
  const met = goalsMet(s, report);
  report.stars = Math.max(
    1,
    [met.time, met.welfare, met.lost].filter(Boolean).length
  );
  return report;
}

/** Which goals a report met, for its card. */
export function goalsMet(s: Scenario, r: ContractReport) {
  const goals = contractGoals(s, r.stage);
  return {
    goals,
    time: !r.resumed && r.seconds <= goals.par,
    welfare: r.welfare >= goals.welfare,
    lost: r.lost <= goals.lost,
  };
}

/** Keep the better of two reports for a contract: more stars, then faster. */
export function better(
  a: ContractReport | undefined,
  b: ContractReport
): ContractReport {
  if (!a) return b;
  if (b.stars !== a.stars) return b.stars > a.stars ? b : a;
  return b.seconds < a.seconds ? b : a;
}

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
