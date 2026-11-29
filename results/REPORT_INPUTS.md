# Report inputs: AR smoothing experiment (EMA vs One Euro)

Hand-off for the SE2 report. Facts only, copied from the committed files and runs on branch
`se2/ar-smoothing`. Researchers are R1, R2 and R3 only; names stay in the manuscript.
Build plan: `docs/AR_SMOOTHING_REFACTOR_PLAN.md`. Prepared 2026-11-30.

Three kinds of result are kept apart and must stay apart in the report:

| | What | Status |
|---|---|---|
| **A. Main result** | One Euro tuned with the planned rule vs EMA alpha 0.5, on the R2/R3 test clips | Confirmatory (rule fixed before recording) |
| **B. v2 result** | One Euro tuned with a stricter rule written after seeing A | **Post-hoc, exploratory** |
| **C. Phone check** | R3 phone clips, both tunings vs EMA | **Exploratory, descriptive only** |

---

## 1. Status

Done:
- Phases 1 to 9 of the plan, plus the post-hoc v2 tuning and the phone check (sections 7 to 9).
- 46 of 46 automated tests pass (section 4, `results/test_output.txt`).
- 24 laptop clips and 8 phone clips recorded, validated and replayed.

Still open:
- **TC-S1 to TC-S4** (manual, deployed app): not run. Steps in `tools/replay/MANUAL_TESTS.md`.
- **R3 laptop model**: the clips record the device as "LORENZ", which looks like a computer name, not a model.
- **One Euro settings in the app**: `ONE_EURO_DEFAULTS` holds the v1 (main) values. The app's default
  smoother is still EMA alpha 0.5. Whether `?smoother=oneeuro` should use the v2 values is undecided, and
  it changes what TC-S2 measures.

---

## 2. File tree (from `git ls-files`)

```
frontend/src/utils/smoothing/
  LandmarkSmoother.js          interface (JSDoc)
  EmaSmoother.js               EMA strategy (emaStep + EmaSmoother)
  OneEuroSmoother.js           One Euro strategy
  LowPassFilter.js             low-pass helper used by One Euro
  createSmoother.js            factory: "ema" | "oneeuro"
  smootherConfig.js            URL parameters, defaults, readout label
  index.js                     re-exports
  __tests__/
    fixtures.js                seeded 478-point landmark stream
    generateEmaGolden.mjs      writes the golden file from the pre-refactor EMA
    ema_alpha0.5_golden.json   golden output (TC-U1)
    emaGolden.js
    ema.golden.test.js
    emaSmoother.test.js
    smoothers.test.js          TC-U2 to TC-U7
    createSmoother.test.js     TC-U8
frontend/src/utils/landmarkSmoothing.js   kept as a one-line re-export of EmaSmoother
frontend/src/dev/
  landmarkRecorder.js          recorder logic (dev only)
  LandmarkRecorderPanel.jsx    "Record landmarks (dev)" panel (dev only)
tools/replay/
  package.json                 "type": "module"
  metrics.js                   jitter, lag, tracking error
  replayCore.js                clip loading and validation, replay, CSV
  replay.mjs                   all conditions x all clips -> results CSV
  tune.mjs                     planned One Euro tuning (R1 only)
  tune_v2.mjs                  post-hoc v2 tuning (R1 only)
  summarize.mjs                paired comparison on R2/R3 + Wilcoxon
  conditions.json              raw, EMA 0.2/0.3/0.5/0.7/0.9, One Euro (tuned.json)
  tuned.json                   v1 tuned values
  v2/conditions.json           EMA 0.5 and One Euro (v2/tuned.json)
  v2/tuned.json                v2 tuned values
  MANUAL_TESTS.md              TC-S1 to TC-S4
  __tests__/
    synthetic.js               synthetic clips for tests (not real data)
    metrics.test.js            TC-M1 + Wilcoxon checks
    replay.test.js             TC-I1
    tuneV2.test.js             v2 rule tests
```

Changed app files (not new): `frontend/src/components/ar-tryon/AROverlayCanvas.jsx`,
`frontend/src/components/ar-tryon/PerfStatsBadge.jsx`, `frontend/src/hooks/usePerfStats.js`,
`frontend/src/pages/ARTryOnPage.jsx`, `frontend/src/utils/landmarkSmoothing.js`. TC-I2 is in
`frontend/src/components/ar-tryon/__tests__/AROverlayCanvas.test.js`.

---

## 3. Commits (`git log main..se2/ar-smoothing`)

| Commit | Date | Phase | Message |
|---|---|---|---|
| `4ad33d2` | 2026-11-24 | 1 | test: add vitest and golden output for current EMA smoother |
| `714d7eb` | 2026-11-24 | 2 | refactor: move landmark smoothing behind LandmarkSmoother strategy interface |
| `0c70cc3` | 2026-11-24 | 3 | feat: add One Euro landmark smoother |
| `f4f7a7e` | 2026-11-24 | 4 | feat: select landmark smoother via URL parameters |
| `29e2364` | 2026-11-24 | 5 | feat: log FPS and smoothing time in AR performance readout |
| `1788a8f` | 2026-11-24 | 6 | feat: add dev-only raw landmark recorder |
| `72f88bb` | 2026-11-25 | 7 | feat: add replay harness, metrics, tuning, and summary scripts |
| `46271f9` | 2026-11-25 | 8 | test: add unit, metric, and integration tests for smoothing |
| `7cc4a03` | 2026-11-25 | 9 (part 1) | docs: add AR smoothing experiment README and code metrics |
| `ff7004a` | 2026-11-30 | 7 (tuning applied) | feat: set One Euro defaults from R1 tuning |
| `ef2cb01` | 2026-11-30 | 7 (results) | docs: add replay results for AR smoothing experiment |
| `32de5db` | 2026-11-30 | not in plan (B) | feat: add stricter post-hoc One Euro tuning rule (v2) |
| `d27b7e7` | 2026-11-30 | not in plan (B, C) | docs: add post-hoc v2 tuning and exploratory phone replay results |

Phase 9 part 2 (this file, the refreshed test output and the README update) is the next commit.
`32de5db` holds only the v2 rule and its tests: it was committed before the rule was run on any clip.

---

## 4. Automated tests (Vitest 5.1.1, `npm test` in `frontend/`)

Run at `d27b7e7`, 2026-11-30: **8 files, 46 tests, 46 passed, 0 failed.** Full output: `results/test_output.txt`.

| Test ID | Tests | Passed | What is checked |
|---|---|---|---|
| TC-U1 | 2 | 2 | `EmaSmoother` and `smoothLandmarks` (alpha 0.5) match the pre-refactor golden output exactly |
| TC-U1 support | 4 | 4 | golden file settings, first frame, fixture determinism and shape |
| TC-U2 | 2 | 2 | constant input gives constant output (EMA, One Euro) |
| TC-U3 | 2 | 2 | first frame passes through (EMA, One Euro) |
| TC-U4 | 2 | 2 | after `reset()` the next output equals the new raw frame (EMA, One Euro) |
| TC-U5 | 2 | 2 | 478 x 3 in, 478 x 3 out, no NaN, new array each frame (EMA, One Euro) |
| TC-U6 | 1 | 1 | One Euro with beta 0 equals a fixed low-pass filter at minCutoff |
| TC-U7 | 2 | 2 | uneven, repeated, negative and NaN timestamps give no NaN, Infinity or jumps (EMA, One Euro) |
| TC-U8 | 3 | 3 | factory: default EMA 0.5, `oneeuro` with params, unknown type falls back to EMA with one warning |
| TC-M1 | 7 | 7 | still clip jitter 0; delays of 0, 50 and 137 ms measured within 1 ms; lag in 2D; faceless frames split runs; tracking error 0 on linear motion |
| Wilcoxon checks | 3 | 3 | exact and tie-corrected p-values match `scipy.stats.wilcoxon`; under 8 pairs gives no p-value |
| TC-I1 | 5 | 5 | identical CSV on two runs; empty `msPerFrame` without `--timing`; CSV round-trip into the summary; tuning refuses non-R1 clips; malformed clip rejected |
| TC-I2 | 2 | 2 | overlay loop runs with EMA (incl. reset after a faceless frame) and with One Euro, no console errors |
| v2 rule tests (not in report Sec. 12) | 9 | 9 | per-scenario lag and tracking-error limits, tie-breaking, "none qualified", R1 only |
| TC-S1 to TC-S4 | - | **not run** | manual, on the deployed app |

---

## 5. Recordings

Recorded with the dev recorder: 3 s countdown, then 10 s. Times are UTC from each clip's `recordedAt`.
Clips are git-ignored (`data/recordings/`), never committed.

**Laptop clips (main data set), 24 clips, all in `data/recordings/`:**

| Researcher | Role | Device (as recorded) | Recorded (UTC) | Video | Frames per clip | Frame rate |
|---|---|---|---|---|---|---|
| R1 | tuning only | LENOVO 83SC | 2026-11-29 | 640x480 | 521 to 666 | 52.2 to 66.6 FPS |
| R2 | test only | Acer Predator PH315-55 | 2026-11-26 | 640x480 | 714 to 746 | 71.5 to 74.6 FPS |
| R3 | test only | LORENZ (model not known) | 2026-11-29 | 640x480 | 977 to 1071 | 97.8 to 107.1 FPS |

- Every clip: 4 scenarios (still, slowTurn, fastTurn, talking) x 2 lighting (bright, dim); each passes
  `validateClip`; 9.99 to 10.00 s long; no frame is an exact copy of the one before it.
- Frames with no face: 0 in 23 clips. **R2-fastTurn-dim: 68 of 746 frames (9.1%), one run of 38 frames.**
  Kept (section 10, item 12).

**Phone clips (exploratory), 8 clips, in `data/recordings/exploratory-phone-checks/`:** R3 only,
Samsung a55 5g (as recorded), 2026-11-29, 480x640 (portrait), 9.92 to 9.99 s, 132 to 158 frames per clip,
**13.3 to 15.9 FPS**, 0 frames with no face. The subfolder keeps them out of the main replay.

---

## 6. Tuning (R1 clips only: 2 still, 6 movement)

Grid: minCutoff {0.05, 0.1, 0.25, 0.5, 1, 2, 4} Hz; beta {0, 0.1, 0.3, 1, 3, 10, 30, 100} normalized
units per second; dCutoff 1 Hz. Widening: minCutoff x0.5 or x2, beta x3, at most 3 rounds.

| | v1 (planned rule, `tools/replay/tuned.json`) | v2 (post-hoc rule, `tools/replay/v2/tuned.json`) |
|---|---|---|
| Rule | lowest still jitter among settings with median movement lag <= EMA 0.5 | lag <= EMA 0.5 in **each** movement scenario and tracking error <= EMA 0.5, then lowest still jitter, only if below EMA 0.5 |
| Chosen | **minCutoff 0.00625 Hz, beta 30, dCutoff 1** | **minCutoff 0.0125 Hz, beta 300, dCutoff 1** |
| Settings tried / qualified | 80 / 20 | 100 / 23 |
| Widenings | minCutoff 0.025, 0.0125, 0.00625 (3 rounds) | round 1: minCutoff 8, beta 300; round 2: minCutoff 0.025, beta 900; round 3: minCutoff 0.0125 |
| Grid edge | minCutoff still on the low edge after the maximum widenings | minCutoff still on the low edge; beta 300 is inside (900 tried) |
| How flat at the edge | beta 30: still jitter 0.0002636 at 0.05 Hz vs 0.0002621 at 0.00625 Hz (0.6%), lag 9.5 ms at both | beta 300: still jitter 0.0003327 at 0.0125 Hz vs 0.0003329 at 0.1 Hz (0.06%), same lags |
| R1 still jitter | 0.000262 (EMA 0.5: 0.000358) | 0.000333 (EMA 0.5: 0.000358) |
| R1 movement lag | median 9.5 ms (EMA 0.5: 12 ms) | slowTurn 0.5 / fastTurn 0.5 / talking 7 ms (EMA 0.5: 13.5 / 11 / 13 ms) |
| R1 movement tracking error | not part of the rule | 0.0110 (EMA 0.5: 0.0124) |
| Used in the app | yes: `ONE_EURO_DEFAULTS` in `smootherConfig.js` | no |

Full grids: `results/tuning_grid.csv` (v1), `results/v2/tuning_grid.csv` (v2).

---

## 7. Result A: main (planned) comparison

One Euro v1 minus EMA alpha 0.5, per R2/R3 test clip. Lower is better for every metric, so a negative
difference means One Euro was better. Source: `results/summary.csv`.

| Metric | Pairs | Mean diff | Median diff | One Euro better | Ties | Wilcoxon p | Method |
|---|---|---|---|---|---|---|---|
| Jitter (still) | 4 | -0.0000663 | -0.0000637 | 4 of 4 | 0 | not run | too few paired clips (4 < 8) |
| Lag (ms) | 12 | 11.8 | 10.5 | 2 of 12 | 0 | 0.00532 | normal approximation (tie + continuity corrected) |
| Tracking error | 12 | 0.00934 | 0.00929 | 0 of 12 | 0 | 0.000488 | exact |

All conditions on the test clips (`results/tradeoff.csv`, for the jitter-vs-lag figure):

| Condition | Params | Mean still jitter | Median lag (ms) | Mean tracking error | Clips |
|---|---|---|---|---|---|
| raw | - | 0.000672 | 0 | 0.00696 | 16 |
| ema0.2 | alpha 0.2 | 0.00062 | 45 | 0.0318 | 16 |
| ema0.3 | alpha 0.3 | 0.000639 | 24.5 | 0.0187 | 16 |
| ema0.5 | alpha 0.5 | 0.000656 | 9 | 0.00815 | 16 |
| ema0.7 | alpha 0.7 | 0.000664 | 3 | 0.00496 | 16 |
| ema0.9 | alpha 0.9 | 0.00067 | 1 | 0.00618 | 16 |
| oneeuro (v1) | 0.00625, 30, 1 | 0.000589 | 20 | 0.0175 | 16 |

Per-clip lag (EMA 0.5 / One Euro v1, ms, from `results/results.csv`): talking 11/36, 11/28 (R2) and
8/19, 8/29 (R3); slowTurn 11/30, 12/36 (R2) and 7/15, 8/12 (R3); fastTurn 11/21, 10/14 (R2) and 6/5, 6/5 (R3).
On R1 (tuning) clips One Euro v1 had lower lag on the turns but 33 and 40 ms on talking (EMA 12 and 14);
the median over all six R1 movement clips hid this.

---

## 8. Result B: post-hoc v2 comparison (exploratory)

Written after Result A was known; tuned on R1 only; committed (`32de5db`) before it was run on any clip.
It does not replace Result A. Confirming it would need new test clips. Source: `results/v2/summary.csv`.

| Metric | Pairs | Mean diff | Median diff | One Euro better | Ties | Wilcoxon p | Method |
|---|---|---|---|---|---|---|---|
| Jitter (still) | 4 | -0.00000935 | -0.00000296 | 3 of 4 | 0 | not run | too few paired clips (4 < 8) |
| Lag (ms) | 12 | -5.92 | -6 | 12 of 12 | 0 | 0.00243 | normal approximation (tie + continuity corrected) |
| Tracking error | 12 | -0.000876 | -0.000683 | 11 of 12 | 0 | 0.00488 | exact |

Test-clip averages (`results/v2/tradeoff.csv`): EMA 0.5 jitter 0.000656, lag 9 ms, tracking error 0.00815;
One Euro v2 jitter 0.000646, lag 2.5 ms, tracking error 0.00727.

---

## 9. Result C: phone check (exploratory, descriptive only)

R3 only, one phone (Samsung a55 5g), 8 clips, about 14 FPS, dev build over USB with the recorder on.
Under 8 pairs for every metric, so no Wilcoxon. Sources: `results/phone/` and `results/phone/v2/`.

| Condition | Mean still jitter | Median lag (ms) | Mean tracking error |
|---|---|---|---|
| raw | 0.00444 | 0 | 0.0324 |
| ema0.2 | 0.00254 | 207.5 | 0.164 |
| ema0.3 | 0.00296 | 133.5 | 0.109 |
| ema0.5 | 0.00351 | 61.5 | 0.0513 |
| ema0.7 | 0.00389 | 25.5 | 0.0297 |
| ema0.9 | 0.00423 | 6 | 0.0302 |
| oneeuro v1 (0.00625, 30, 1) | 0.00272 | 25.5 | 0.0373 |
| oneeuro v2 (0.0125, 300, 1) | 0.00362 | 3.5 | 0.0324 |

Paired with EMA 0.5: v1 better on jitter 2 of 2, lag 6 of 6 (median -41 ms), tracking error 5 of 6;
v2 better on jitter 0 of 2, lag 6 of 6 (median -60.5 ms), tracking error 6 of 6.
EMA 0.5 lag per phone clip: 50 to 67 ms (laptop test clips: 6 to 12 ms).

---

## 10. Deviations from the plan

| # | Date | Deviation | Why |
|---|---|---|---|
| 1 | 2026-11-24 | Both smoothers reset on a frame with no face (behavior change from the original EMA) | Plan FR5; removes the slide-in. Covered by TC-I2 |
| 2 | 2026-11-24 | beta 0 or more is accepted in the URL | beta 0 is a valid One Euro setting (TC-U6) |
| 3 | 2026-11-24 | The readout's `Smoother:` line is visible to participants | Screenshots must show which mode ran |
| 4 | 2026-11-24 | `frontend/src/utils/landmarkSmoothing.js` kept as a re-export, not removed | Existing imports keep working; TC-U1 confirms an exact match |
| 5 | 2026-11-25 | `tools/replay/package.json` and `replayCore.js` added | ESM for Node; shared code for replay, tuning and tests |
| 6 | 2026-11-25 | beta grid multiplied by 1000 | The smoother works on normalized coordinates, the plan's grid was in pixels |
| 7 | 2026-11-25 | Node replay time written only with `--timing` | Without it two runs give byte-identical CSVs (TC-I1, NFR4) |
| 8 | 2026-11-25 | Lag measured in 2D per landmark, before any recording | With separate axes the barely moving axis scored 0 ms and halved the reported lag |
| 9 | 2026-11-25 | README section numbered 16 instead of 9; Phase 9 split into two commits | The README already had 15 sections; the report inputs needed the results first |
| 10 | 2026-11-29 | Laptop only, 8 clips per researcher (24 total), no phones in the main data | The phone could not be connected to the dev server (Chrome USB port forwarding stayed unauthorized) |
| 11 | 2026-11-29 | Makeup during recording not standardized | Landmarks come from the camera image, not the drawn overlay |
| 12 | 2026-11-30 | Re-record rule: "more than 20% (more than 60 frames)" disagreed for R2-fastTurn-dim (68 frames, 9.1%); clip kept | The 60 assumed 30 FPS x 10 s; the laptops ran at 52 to 107 FPS, so the 20% share was applied |
| 13 | 2026-11-30 | Clips arrived in R1/R2/R3 subfolders and were moved into `data/recordings/` | `loadClips` reads one folder, not subfolders |
| 14 | 2026-11-30 | Frame rates 52 to 107 FPS instead of about 30 | Laptop webcams and browsers. Lag and warm-up are in ms and comparisons are paired per clip, but absolute jitter (per frame pair) and EMA's time constant differ between laptops |
| 15 | 2026-11-30 | v1 minCutoff still on the grid edge after the maximum 3 widenings | Reported as the rule requires; the grid is flat there (section 6) |
| 16 | 2026-11-30 | Post-hoc v2 tuning rule and comparison added (Result B) | Result A showed the planned rule hid the talking lag; exploratory only |
| 17 | 2026-11-30 | Phone clips from R3 added as an exploratory check (Result C) | The phone connection later worked for R3; kept out of the main data |

Implementation choices that follow the plan (not deviations): the smoothers return a new output array
every frame, because the renderer and `landmarksRef` keep references to it (plan: reuse it only if they
do not); the recorder receives raw frames through an optional `rawFrameRef` prop on `AROverlayCanvas`.

---

## 11. Code metrics (ESLint `complexity` rule, threshold 0; cloc; tests excluded)

Files: `AROverlayCanvas.jsx`, `landmarkSmoothing.js` and `frontend/src/utils/smoothing/*` (no tests).
Sources: `results/code_metrics_before.txt`, `results/code_metrics_after.txt`.

| Snapshot | Functions | Total complexity | Mean | Max | Lines of code |
|---|---|---|---|---|---|
| Before (`4ad33d2`) | 18 | 74 | 4.11 | 26 | 213 |
| After refactor only (`714d7eb`) | 23 | 84 | 3.65 | 26 | 245 |
| After all phases (`46271f9`) | 39 | 132 | 3.38 | 29 | 396 |

The mean fell because the new code is small functions. The per-frame `tick` function in
`AROverlayCanvas.jsx` stayed at 26 after the refactor and is 29 after all phases.

---

## 12. Timing

**In-app smoothing time (the NFR1 number, limit 2 ms per frame): not measured yet** (TC-S1, TC-S2).

Node replay time per frame (`msPerFrame`, `--timing`), for reference only, not NFR1:

| File | EMA 0.5 median / max (ms) | One Euro median / max (ms) |
|---|---|---|
| `results/results.csv` (v1, 24 clips) | 0.026 / 0.709 | 0.077 / 0.126 |
| `results/v2/results.csv` (v2, 24 clips) | 0.010 / 0.975 | 0.014 / 0.107 |
| `results/phone/results.csv` (v1, 8 clips) | 0.080 / 0.917 | 0.147 / 1.737 |
| `results/phone/v2/results.csv` (v2, 8 clips) | 0.113 / 0.616 | 0.233 / 0.962 |

The highest single value in any file is 2.688 ms (EMA 0.2, `results/results.csv`), one clip; the next
highest is 1.737 ms.

---

## 13. Result files

| Path | Content |
|---|---|
| `results/tuning_grid.csv` | v1 tuning grid on R1 (80 settings) |
| `results/results.csv` | main replay: 24 clips x 7 conditions, with Node timing |
| `results/summary.csv` | Result A: per-clip and overall One Euro v1 vs EMA 0.5 on R2/R3 |
| `results/tradeoff.csv` | Result A: per-condition averages on R2/R3 |
| `results/v2/tuning_grid.csv` | v2 tuning grid on R1 (100 settings, with per-scenario lag) |
| `results/v2/results.csv` | v2 replay: 24 clips x 2 conditions |
| `results/v2/summary.csv` | Result B: One Euro v2 vs EMA 0.5 on R2/R3 |
| `results/v2/tradeoff.csv` | Result B: averages on R2/R3 |
| `results/phone/results.csv` | phone replay: 8 clips x 7 conditions (v1) |
| `results/phone/summary.csv` | Result C: One Euro v1 vs EMA 0.5 |
| `results/phone/tradeoff.csv` | Result C: per-condition averages |
| `results/phone/v2/results.csv` | phone replay: 8 clips x 2 conditions (v2) |
| `results/phone/v2/summary.csv` | Result C: One Euro v2 vs EMA 0.5 |
| `results/phone/v2/tradeoff.csv` | Result C: v2 averages |
| `tools/replay/tuned.json` | v1 values, widenings, edge flag |
| `tools/replay/v2/tuned.json` | v2 values, widenings, edge flag, R1 baseline per scenario |
| `results/test_output.txt` | Vitest output, 46 tests |
| `results/code_metrics_before.txt`, `results/code_metrics_after.txt` | complexity and line counts |
