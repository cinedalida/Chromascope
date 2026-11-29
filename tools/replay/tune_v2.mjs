#!/usr/bin/env node
/**
 * POST-HOC v2 One Euro tuning on R1 clips ONLY (exploratory). This rule was written after the first
 * test result (results/summary.csv) and committed before it was run on any clip. The main result
 * (tune.mjs, tuned.json, conditions.json, results/*.csv, ONE_EURO_DEFAULTS) is not touched.
 *
 *   node tools/replay/tune_v2.mjs --clips data/recordings [--grid-out results/v2/tuning_grid.csv] [--tuned-out tools/replay/v2/tuned.json]
 *
 * Same grid, dCutoff and widening rule as tune.mjs. Stricter selection rule:
 *   a setting qualifies only if, on R1 clips,
 *     (1) for EACH movement scenario (slowTurn, fastTurn, talking) its median lag is not higher than
 *         EMA alpha 0.5's median lag on that scenario, and
 *     (2) its mean tracking error on the movement clips is not higher than EMA alpha 0.5's;
 *   among qualifying settings the lowest mean still jitter wins (ties: earlier in grid order), but only
 *   if that jitter is lower than EMA alpha 0.5's.
 * If no setting is chosen, the grid is not widened, no tuned file is written, and the reason is printed.
 */
import { pathToFileURL } from "node:url";
import { MOVEMENT_SCENARIOS, clipMetrics, loadClips, parseArgs, toCsv, writeText } from "./replayCore.js";
import { mean, median } from "./metrics.js";
import { BASELINE, BETAS, D_CUTOFF, MAX_WIDENINGS, MIN_CUTOFFS, assertTuningClips } from "./tune.mjs";

/** Mean still jitter, median lag per movement scenario, and mean movement tracking error. */
export function scoreV2(stillClips, moveClips, condition) {
  const jit = stillClips.map((c) => clipMetrics(c, condition).jitter).filter((v) => v !== null);
  const move = moveClips.map((c) => ({ scenario: c.scenario, ...clipMetrics(c, condition) }));
  const lagByScenario = {};
  for (const s of MOVEMENT_SCENARIOS) {
    lagByScenario[s] = median(move.filter((m) => m.scenario === s && m.lagMs !== null).map((m) => m.lagMs));
  }
  const trackErrs = move.map((m) => m.trackErr).filter((v) => v !== null);
  return { meanJitterStill: mean(jit), lagByScenario, meanTrackErrMove: mean(trackErrs) };
}

/** Rule (1) and (2): lag not higher than the baseline in every movement scenario, tracking error not higher. */
export function qualifiesV2(score, baseline) {
  for (const s of MOVEMENT_SCENARIOS) {
    const own = score.lagByScenario[s];
    const base = baseline.lagByScenario[s];
    if (own === null || base === null || own > base) return false;
  }
  if (score.meanTrackErrMove === null || baseline.meanTrackErrMove === null) return false;
  return score.meanTrackErrMove <= baseline.meanTrackErrMove;
}

/** Picks the v2 setting from rows in grid order; best is null when nothing may be chosen. */
export function selectV2(rows, baseline) {
  const qualified = rows.filter((r) => r.meanJitterStill !== null && qualifiesV2(r, baseline));
  if (!qualified.length) {
    return { best: null, nQualified: 0, reason: "no setting met the per-scenario lag and tracking-error limits" };
  }
  const best = qualified.reduce((a, r) => (r.meanJitterStill < a.meanJitterStill ? r : a));
  if (!(best.meanJitterStill < baseline.meanJitterStill)) {
    return { best: null, nQualified: qualified.length, reason: "no qualifying setting had lower still jitter than EMA alpha 0.5" };
  }
  return { best, nQualified: qualified.length, reason: "lowest mean still jitter among settings with per-scenario lag and tracking error not higher than EMA alpha 0.5" };
}

const key = (m, b) => `${m}|${b}`;

export function tuneV2(allClips) {
  const r1 = allClips.filter((c) => c.researcher === "R1");
  assertTuningClips(r1);
  const still = r1.filter((c) => c.scenario === "still");
  const move = r1.filter((c) => MOVEMENT_SCENARIOS.includes(c.scenario));
  const missing = MOVEMENT_SCENARIOS.filter((s) => !move.some((c) => c.scenario === s));
  if (!still.length || missing.length) {
    throw new Error(`Need R1 still clips and every movement scenario (found ${still.length} still; missing: ${missing.join(", ") || "none"}).`);
  }

  const baseline = scoreV2(still, move, BASELINE);
  const minCutoffs = [...MIN_CUTOFFS];
  const betas = [...BETAS];
  const results = new Map();
  const widenings = [];

  const evaluateGrid = () => {
    for (const m of minCutoffs) {
      for (const b of betas) {
        if (results.has(key(m, b))) continue;
        const condition = { name: "oneeuro", type: "oneeuro", params: { minCutoff: m, beta: b, dCutoff: D_CUTOFF } };
        const s = scoreV2(still, move, condition);
        results.set(key(m, b), { minCutoff: m, beta: b, dCutoff: D_CUTOFF, ...s, qualifies: qualifiesV2(s, baseline) });
      }
    }
  };
  const ordered = () => minCutoffs.flatMap((m) => betas.map((b) => results.get(key(m, b))));

  evaluateGrid();
  let pick = selectV2(ordered(), baseline);
  for (let round = 0; pick.best && round < MAX_WIDENINGS; round++) {
    const { best } = pick;
    const steps = [];
    const lo = Math.min(...minCutoffs);
    const hi = Math.max(...minCutoffs);
    const bHi = Math.max(...betas);
    if (best.minCutoff === lo) steps.push(["minCutoff", lo / 2, () => minCutoffs.unshift(lo / 2)]);
    if (best.minCutoff === hi) steps.push(["minCutoff", hi * 2, () => minCutoffs.push(hi * 2)]);
    if (best.beta === bHi && bHi > 0) steps.push(["beta", bHi * 3, () => betas.push(bHi * 3)]);
    if (!steps.length) break;
    for (const [param, value, apply] of steps) {
      apply();
      widenings.push({ round: round + 1, param, added: value });
    }
    evaluateGrid();
    pick = selectV2(ordered(), baseline);
  }

  const { best } = pick;
  const r1Clips = { still: still.map((c) => c.clipId), movement: move.map((c) => c.clipId) };
  const edge = [];
  if (best && (best.minCutoff === Math.min(...minCutoffs) || best.minCutoff === Math.max(...minCutoffs))) edge.push("minCutoff");
  if (best && best.beta === Math.max(...betas) && best.beta > 0) edge.push("beta");

  const grid = [...results.values()]
    .sort((a, b) => a.minCutoff - b.minCutoff || a.beta - b.beta)
    .map((r) => ({ ...r, lagSlowTurn: r.lagByScenario.slowTurn, lagFastTurn: r.lagByScenario.fastTurn, lagTalking: r.lagByScenario.talking }));

  return {
    chosen: best !== null,
    reason: pick.reason,
    tuned: best && {
      minCutoff: best.minCutoff,
      beta: best.beta,
      dCutoff: D_CUTOFF,
      units: { minCutoff: "Hz", beta: "normalized units per second (plan grid x 1000)", dCutoff: "Hz" },
      rule: "v2 post-hoc (exploratory)",
      selection: pick.reason,
      nQualified: pick.nQualified,
      meanJitterStill: best.meanJitterStill,
      lagByScenario: best.lagByScenario,
      meanTrackErrMove: best.meanTrackErrMove,
      baselineEma05: baseline,
      widenings,
      stillOnGridEdge: edge,
      gridSize: results.size,
      r1Clips,
    },
    r1Clips,
    baseline,
    nQualified: pick.nQualified,
    gridSize: results.size,
    grid,
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2), {
    clips: "data/recordings",
    "grid-out": "results/v2/tuning_grid.csv",
    "tuned-out": "tools/replay/v2/tuned.json",
  });
  const out = tuneV2(loadClips(args.clips));
  const cols = ["minCutoff", "beta", "dCutoff", "meanJitterStill", "lagSlowTurn", "lagFastTurn", "lagTalking", "meanTrackErrMove", "qualifies"];
  writeText(args["grid-out"], toCsv(cols, out.grid));
  const b = out.baseline;
  console.log(`Tried ${out.gridSize} settings on R1 clips. ${out.nQualified} met the v2 limits.`);
  console.log(`EMA 0.5 on R1: still jitter ${b.meanJitterStill}, lag slowTurn ${b.lagByScenario.slowTurn} / fastTurn ${b.lagByScenario.fastTurn} / talking ${b.lagByScenario.talking} ms, movement trackErr ${b.meanTrackErrMove}.`);
  if (!out.chosen) {
    console.log(`No v2 setting chosen: ${out.reason}. Wrote ${args["grid-out"]} only.`);
    return;
  }
  const t = out.tuned;
  writeText(args["tuned-out"], JSON.stringify(t, null, 2) + "\n");
  console.log(`Chosen: minCutoff ${t.minCutoff} Hz, beta ${t.beta}, dCutoff ${t.dCutoff} (${t.selection}).`);
  console.log(`  still jitter ${t.meanJitterStill}, lag slowTurn ${t.lagByScenario.slowTurn} / fastTurn ${t.lagByScenario.fastTurn} / talking ${t.lagByScenario.talking} ms, movement trackErr ${t.meanTrackErrMove}.`);
  if (t.widenings.length) console.log(`Grid widened: ${t.widenings.map((w) => `${w.param} +${w.added}`).join(", ")}.`);
  if (t.stillOnGridEdge.length) console.log(`Best value still on the grid edge for: ${t.stillOnGridEdge.join(", ")}.`);
  console.log(`Wrote ${args["tuned-out"]} and ${args["grid-out"]}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
