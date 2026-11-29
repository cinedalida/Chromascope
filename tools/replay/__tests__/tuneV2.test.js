// Post-hoc v2 tuning rule (exploratory): selection logic on hand-made scores, and the R1-only guard on
// synthetic clips (NOT real data).
import { describe, expect, test } from "vitest";
import { qualifiesV2, selectV2, tuneV2 } from "../tune_v2.mjs";
import { syntheticClip } from "./synthetic.js";

const baseline = { meanJitterStill: 0.001, lagByScenario: { slowTurn: 12, fastTurn: 10, talking: 12 }, meanTrackErrMove: 0.01 };
const row = (over) => ({ minCutoff: 1, beta: 0, dCutoff: 1, meanJitterStill: 0.0008, lagByScenario: { slowTurn: 10, fastTurn: 8, talking: 11 }, meanTrackErrMove: 0.009, ...over });

describe("v2 selection rule", () => {
  test("a setting that is not worse than EMA anywhere qualifies", () => {
    expect(qualifiesV2(row(), baseline)).toBe(true);
    expect(qualifiesV2(row({ lagByScenario: { ...baseline.lagByScenario }, meanTrackErrMove: 0.01 }), baseline)).toBe(true);
  });

  test("a setting that wins on most scenarios but lags more on talking is rejected", () => {
    expect(qualifiesV2(row({ lagByScenario: { slowTurn: 5, fastTurn: 4, talking: 13 } }), baseline)).toBe(false);
  });

  test("a setting with higher tracking error is rejected", () => {
    expect(qualifiesV2(row({ meanTrackErrMove: 0.0101 }), baseline)).toBe(false);
  });

  test("a missing lag value never qualifies", () => {
    expect(qualifiesV2(row({ lagByScenario: { slowTurn: 10, fastTurn: null, talking: 11 } }), baseline)).toBe(false);
  });

  test("picks the lowest still jitter among qualifying settings, ties go to the earlier one", () => {
    const rows = [
      row({ minCutoff: 0.5, meanJitterStill: 0.0007 }),
      row({ minCutoff: 1, meanJitterStill: 0.0002, lagByScenario: { slowTurn: 1, fastTurn: 1, talking: 40 } }),
      row({ minCutoff: 2, meanJitterStill: 0.0006 }),
      row({ minCutoff: 4, meanJitterStill: 0.0006 }),
    ];
    const pick = selectV2(rows, baseline);
    expect(pick.best.minCutoff).toBe(2);
    expect(pick.nQualified).toBe(3);
  });

  test("reports none qualified", () => {
    const pick = selectV2([row({ meanTrackErrMove: 0.02 })], baseline);
    expect(pick.best).toBeNull();
    expect(pick.reason).toMatch(/no setting met/);
  });

  test("chooses nothing when no qualifying setting beats EMA's still jitter", () => {
    const pick = selectV2([row({ meanJitterStill: 0.001 }), row({ meanJitterStill: 0.002 })], baseline);
    expect(pick.best).toBeNull();
    expect(pick.nQualified).toBe(2);
    expect(pick.reason).toMatch(/lower still jitter/);
  });
});

describe("v2 tuning uses R1 clips only", () => {
  const scenarios = ["still", "slowTurn", "fastTurn", "talking"];
  const r1 = scenarios.map((scenario, i) => syntheticClip({ researcher: "R1", scenario, seed: 10 + i, frames: 45 }));
  const r2 = scenarios.map((scenario, i) => syntheticClip({ researcher: "R2", scenario, seed: 20 + i, frames: 45 }));

  test("R2 clips mixed into the folder are ignored, and the result lists only R1 clips", () => {
    const out = tuneV2([...r2, ...r1]);
    const used = [...out.r1Clips.still, ...out.r1Clips.movement];
    expect(used).toHaveLength(4);
    expect(used.every((id) => id.startsWith("R1-"))).toBe(true);
    expect(out.gridSize).toBeGreaterThanOrEqual(56);
  });

  test("refuses to run without every R1 movement scenario", () => {
    expect(() => tuneV2(r1.filter((c) => c.scenario !== "talking"))).toThrow(/missing: talking/);
  });
});
