import type { BankQuestion, BlueprintRow, QuestionType } from './types';

export type AutoBalanceMode = 'full-smart' | 'auto-marks' | 'auto-counts';
export type PaperVibe = 'balanced' | 'junior' | 'senior' | 'compact';

export interface SmartBalanceInput {
  rows: BlueprintRow[];
  targetMarks: number;
  availableByType: Record<string, number>;
  /** Optional row index that the user just edited (kept untouched during this rebalance) */
  editedIndex?: number;
  mode?: AutoBalanceMode;
  vibe?: PaperVibe;
  wholeMarksOnly?: boolean;
}

const VIBE_WEIGHTS: Record<PaperVibe, Record<string, number>> = {
  balanced: {
    mcq: 0.16,
    fill: 0.12,
    tf: 0.10,
    match: 0.08,
    assertion: 0.07,
    short: 0.27,
    long: 0.24,
    passage: 0.12,
    diagram: 0.10,
    code: 0.12,
  },
  junior: {
    mcq: 0.24,
    fill: 0.20,
    tf: 0.18,
    match: 0.14,
    assertion: 0.06,
    short: 0.18,
    long: 0.08,
    passage: 0.08,
    diagram: 0.10,
    code: 0.06,
  },
  senior: {
    mcq: 0.12,
    fill: 0.08,
    tf: 0.06,
    match: 0.05,
    assertion: 0.10,
    short: 0.30,
    long: 0.32,
    passage: 0.14,
    diagram: 0.10,
    code: 0.16,
  },
  compact: {
    mcq: 0.15,
    fill: 0.12,
    tf: 0.10,
    match: 0.08,
    assertion: 0.08,
    short: 0.28,
    long: 0.26,
    passage: 0.12,
    diagram: 0.10,
    code: 0.12,
  },
};

function getTypeTier(type: string): 0 | 1 | 2 {
  if (type === 'long') return 2;
  if (
    type === 'short' ||
    type === 'passage' ||
    type === 'diagram' ||
    type === 'code'
  ) {
    return 1;
  }
  return 0; // mcq, fill, tf, match, assertion, etc.
}

function getPreferredMarkBounds(
  type: string,
  wholeMarksOnly: boolean
): { min: number; ideal: number; softMax: number; hardMax: number } {
  const tier = getTypeTier(type);
  if (tier === 2) {
    return { min: 3, ideal: 5, softMax: 6, hardMax: 10 };
  }
  if (tier === 1) {
    return { min: wholeMarksOnly ? 2 : 1.5, ideal: 3, softMax: 5, hardMax: 8 };
  }
  return { min: wholeMarksOnly ? 1 : 0.5, ideal: 1, softMax: 2, hardMax: 4 };
}

function getSoftCountCap(
  type: string,
  vibe: PaperVibe,
  targetMarks: number
): number {
  const tier = getTypeTier(type);
  const scale = targetMarks >= 70 ? 1.25 : targetMarks <= 30 ? 0.75 : 1;

  if (tier === 2) {
    const base = vibe === 'senior' ? 5 : vibe === 'junior' ? 2 : vibe === 'compact' ? 3 : 4;
    return Math.max(1, Math.round(base * scale));
  }
  if (tier === 1) {
    const base = vibe === 'senior' ? 10 : vibe === 'compact' ? 6 : 8;
    return Math.max(2, Math.round(base * scale));
  }
  // Objective (MCQ, Fill, T/F, Match)
  const base = vibe === 'junior' ? 8 : vibe === 'senior' ? 5 : vibe === 'compact' ? 5 : 6;
  return Math.max(3, Math.round(base * scale));
}

export function getEffectiveRowCount(row: BlueprintRow): number {
  const count = Math.max(0, Number(row.count) || 0);
  return row.attemptCount && row.attemptCount > 0 && row.attemptCount < count
    ? row.attemptCount
    : count;
}

export function getBlueprintRowMarks(row: BlueprintRow): number {
  const effective = getEffectiveRowCount(row);
  return Number((effective * (Number(row.marksEach) || 0)).toFixed(2));
}

export function getBlueprintTotalMarks(rows: BlueprintRow[]): number {
  return Number(
    rows.reduce((sum, r) => sum + getBlueprintRowMarks(r), 0).toFixed(2)
  );
}

export function getMaxPickableForRow(
  row: BlueprintRow,
  availableByType: Record<string, number>
): number {
  const avail = Math.max(0, availableByType[row.type] || 0);
  return row.addOrChoices ? Math.floor(avail / 2) : avail;
}

/**
 * Mode 1: AUTO MARKS — keeps question counts fixed and solves for clean,
 * realistic marks per section (respecting Objective <= Short <= Long).
 */
export function solveMarksForFixedCounts(
  rows: BlueprintRow[],
  targetMarks: number,
  lockedIndices: Set<number>,
  wholeMarksOnly = true
): BlueprintRow[] {
  const safeTarget = Math.max(1, Number(targetMarks) || 20);
  const step = wholeMarksOnly ? 1 : 0.5;
  const next: BlueprintRow[] = rows.map((r) => ({ ...r }));

  const adjustable = next
    .map((r, idx) => ({ r, idx, eff: getEffectiveRowCount(r) }))
    .filter(({ idx, eff }) => !lockedIndices.has(idx) && eff > 0);

  if (adjustable.length === 0) return next;

  // Initialize adjustable rows to clean tier-appropriate base marks
  adjustable.forEach(({ idx, r }) => {
    const bounds = getPreferredMarkBounds(r.type, wholeMarksOnly);
    next[idx].marksEach = wholeMarksOnly
      ? Math.max(bounds.min, Math.round(bounds.ideal))
      : bounds.ideal;
  });

  const calcGap = () =>
    Number((safeTarget - getBlueprintTotalMarks(next)).toFixed(2));

  const violatesHierarchy = (idx: number, candidateMark: number): boolean => {
    const tier = getTypeTier(next[idx].type);
    for (const { idx: otherIdx } of adjustable) {
      if (otherIdx === idx) continue;
      const otherTier = getTypeTier(next[otherIdx].type);
      if (otherTier < tier && candidateMark < next[otherIdx].marksEach) return true;
      if (otherTier > tier && candidateMark > next[otherIdx].marksEach) return true;
    }
    return false;
  };

  // Iterative coordinate ascent/descent toward targetMarks
  for (let pass = 0; pass < 120; pass++) {
    const gap = calcGap();
    if (Math.abs(gap) < 0.01) break;

    const needMore = gap > 0;
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (const { idx, eff } of adjustable) {
      const row = next[idx];
      const bounds = getPreferredMarkBounds(row.type, wholeMarksOnly);
      const deltaMark = needMore ? step : -step;
      const candMark = Number((row.marksEach + deltaMark).toFixed(2));

      if (candMark < bounds.min || candMark > bounds.hardMax) continue;

      const deltaTotal = Number((eff * deltaMark).toFixed(2));
      const newGap = Number((gap - deltaTotal).toFixed(2));

      // Don't worsen absolute error
      if (Math.abs(newGap) >= Math.abs(gap) - 0.001) continue;

      const tier = getTypeTier(row.type);
      const hierPenalty = violatesHierarchy(idx, candMark) ? 45 : 0;
      const softOverPenalty = candMark > bounds.softMax ? (candMark - bounds.softMax) * 18 : 0;
      const exactBonus = Math.abs(newGap) < 0.01 ? 150 : 0;
      // Prefer boosting Short/Long before inflating Objective marks above 1-2m
      const tierPref = needMore ? tier * 10 : (2 - tier) * 8;
      // Prefer whole numbers even when half-marks are allowed
      const halfPenalty = !Number.isInteger(candMark) ? 6 : 0;

      const score =
        exactBonus +
        (Math.abs(gap) - Math.abs(newGap)) * 6 +
        tierPref -
        hierPenalty -
        softOverPenalty -
        halfPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }

    if (bestIdx === -1) break;
    next[bestIdx].marksEach = Number(
      (next[bestIdx].marksEach + (needMore ? step : -step)).toFixed(2)
    );
  }

  // Pairwise swap polish (increase one row by step, decrease another by step) to hit exact target
  if (Math.abs(calcGap()) > 0.01 && adjustable.length >= 2) {
    const gap = calcGap();
    let bestPair: { up: number; down: number; err: number } | null = null;

    for (const a of adjustable) {
      const bA = getPreferredMarkBounds(next[a.idx].type, wholeMarksOnly);
      const upMark = Number((next[a.idx].marksEach + step).toFixed(2));
      if (upMark > bA.hardMax) continue;

      for (const b of adjustable) {
        if (a.idx === b.idx) continue;
        const bB = getPreferredMarkBounds(next[b.idx].type, wholeMarksOnly);
        const downMark = Number((next[b.idx].marksEach - step).toFixed(2));
        if (downMark < bB.min) continue;

        const netDelta = Number(((a.eff - b.eff) * step).toFixed(2));
        const newErr = Math.abs(Number((gap - netDelta).toFixed(2)));
        if (newErr < Math.abs(gap) - 0.001) {
          if (!bestPair || newErr < bestPair.err) {
            bestPair = { up: a.idx, down: b.idx, err: newErr };
          }
        }
      }
    }

    if (bestPair) {
      next[bestPair.up].marksEach = Number((next[bestPair.up].marksEach + step).toFixed(2));
      next[bestPair.down].marksEach = Number((next[bestPair.down].marksEach - step).toFixed(2));
    }
  }

  return next;
}

/**
 * Mode 2: AUTO COUNTS — keeps marks fixed and chooses realistic school counts
 * using soft caps (never dumps 15 of everything unless strictly necessary).
 */
function solveCountsForFixedMarks(
  rows: BlueprintRow[],
  targetMarks: number,
  availableByType: Record<string, number>,
  lockedIndices: Set<number>,
  vibe: PaperVibe,
  respectSoftCaps = true
): BlueprintRow[] {
  const safeTarget = Math.max(1, Number(targetMarks) || 20);
  const next: BlueprintRow[] = rows.map((r) => ({ ...r }));
  const weights = VIBE_WEIGHTS[vibe] || VIBE_WEIGHTS.balanced;

  const adjustable = next
    .map((r, idx) => ({ r, idx }))
    .filter(({ idx }) => !lockedIndices.has(idx));

  if (adjustable.length === 0) return next;

  let lockedMarks = 0;
  next.forEach((r, idx) => {
    if (lockedIndices.has(idx)) lockedMarks += getBlueprintRowMarks(r);
  });

  const remaining = Math.max(0, Number((safeTarget - lockedMarks).toFixed(2)));
  const totalWeight = adjustable.reduce(
    (s, { r }) => s + (weights[r.type] || 0.1),
    0
  );

  const getCap = (row: BlueprintRow, strictSoft: boolean) => {
    const hardCap = getMaxPickableForRow(row, availableByType);
    if (!strictSoft) return hardCap;
    return Math.min(hardCap, getSoftCountCap(row.type, vibe, safeTarget));
  };

  // Initial proportional allocation within soft caps
  adjustable.forEach(({ r, idx }) => {
    const cap = getCap(r, respectSoftCaps);
    const w = (weights[r.type] || 0.1) / (totalWeight || 1);
    const desiredMarks = remaining * w;
    const rawCount = Math.floor(desiredMarks / Math.max(0.5, r.marksEach));
    const clamped = Math.max(0, Math.min(cap, rawCount));

    const extraBuffer =
      r.attemptCount && r.attemptCount > 0 && r.count > r.attemptCount
        ? r.count - r.attemptCount
        : 0;

    if (extraBuffer > 0 && clamped > 0) {
      const hardCap = getMaxPickableForRow(r, availableByType);
      const pickWithChoice = Math.min(hardCap, clamped + extraBuffer);
      next[idx].count = pickWithChoice;
      next[idx].attemptCount = Math.min(clamped, pickWithChoice);
    } else {
      next[idx].count = clamped;
      next[idx].attemptCount = undefined;
    }
  });

  const calcGap = () =>
    Number((safeTarget - getBlueprintTotalMarks(next)).toFixed(2));

  // Two-pass fill: Pass 1 honors soft caps, Pass 2 relaxes to hard caps only if still under target
  for (const strictSoft of respectSoftCaps ? [true, false] : [false]) {
    let guard = 0;
    while (calcGap() > 0.01 && guard < 180) {
      guard += 1;
      const gap = calcGap();
      let chosenIdx = -1;
      let bestScore = -Infinity;

      for (const { idx } of adjustable) {
        const row = next[idx];
        const cap = getCap(row, strictSoft);
        if (row.count >= cap) continue;
        if (row.marksEach <= gap + 0.001) {
          const exactBonus = Math.abs(gap - row.marksEach) < 0.01 ? 120 : 0;
          const niceCountBonus = [5, 6, 8, 10].includes(row.count + 1) ? 12 : 0;
          const fillRatio = row.count / Math.max(1, cap);
          const score =
            exactBonus + niceCountBonus + row.marksEach * 4 - fillRatio * 25 - row.count * 0.6;
          if (score > bestScore) {
            bestScore = score;
            chosenIdx = idx;
          }
        }
      }

      if (chosenIdx === -1) break;
      const row = next[chosenIdx];
      row.count += 1;
      if (row.attemptCount && row.attemptCount > 0) row.attemptCount += 1;
    }
  }

  // Trim if over target
  let guard = 0;
  while (calcGap() < -0.01 && guard < 180) {
    guard += 1;
    const excess = Math.abs(calcGap());
    let chosenIdx = -1;
    let bestScore = -Infinity;

    for (const { idx } of adjustable) {
      const row = next[idx];
      const eff = getEffectiveRowCount(row);
      if (eff <= 0) continue;
      const exactBonus = Math.abs(excess - row.marksEach) < 0.01 ? 120 : 0;
      const score = exactBonus + eff * 2;
      if (score > bestScore) {
        bestScore = score;
        chosenIdx = idx;
      }
    }

    if (chosenIdx === -1) break;
    const row = next[chosenIdx];
    row.count = Math.max(0, row.count - 1);
    if (row.attemptCount && row.attemptCount > 0) {
      row.attemptCount = Math.max(0, row.attemptCount - 1);
      if (row.attemptCount >= row.count) row.attemptCount = undefined;
    }
  }

  return next;
}

/**
 * Mode 3: FULL SMART — designs both realistic teacher counts AND clean marks together.
 * Tests multiple teacher-friendly count profiles (compact, clean 5s, standard, generous)
 * and picks the one that hits exact Target Marks with the cleanest paper feel.
 */
function solveFullSmart(
  rows: BlueprintRow[],
  targetMarks: number,
  availableByType: Record<string, number>,
  lockedIndices: Set<number>,
  vibe: PaperVibe,
  wholeMarksOnly: boolean
): BlueprintRow[] {
  const safeTarget = Math.max(1, Number(targetMarks) || 20);
  const profiles: Array<{ objTarget: number; shortTarget: number; longTarget: number }> =
    vibe === 'compact'
      ? [
          { objTarget: 5, shortTarget: 5, longTarget: 2 },
          { objTarget: 4, shortTarget: 6, longTarget: 3 },
          { objTarget: 5, shortTarget: 8, longTarget: 3 },
        ]
      : vibe === 'junior'
      ? [
          { objTarget: 5, shortTarget: 5, longTarget: 2 },
          { objTarget: 6, shortTarget: 6, longTarget: 2 },
          { objTarget: 8, shortTarget: 8, longTarget: 2 },
          { objTarget: 10, shortTarget: 8, longTarget: 2 },
        ]
      : vibe === 'senior'
      ? [
          { objTarget: 5, shortTarget: 8, longTarget: 4 },
          { objTarget: 5, shortTarget: 10, longTarget: 4 },
          { objTarget: 6, shortTarget: 10, longTarget: 5 },
          { objTarget: 4, shortTarget: 6, longTarget: 3 },
        ]
      : [
          { objTarget: 5, shortTarget: 8, longTarget: 3 },
          { objTarget: 5, shortTarget: 10, longTarget: 4 },
          { objTarget: 6, shortTarget: 8, longTarget: 3 },
          { objTarget: 5, shortTarget: 6, longTarget: 3 },
          { objTarget: 8, shortTarget: 10, longTarget: 4 },
        ];

  let bestCandidate: BlueprintRow[] | null = null;
  let bestScore = -Infinity;

  const evaluate = (cand: BlueprintRow[]) => {
    const total = getBlueprintTotalMarks(cand);
    const err = Math.abs(safeTarget - total);
    const totalQs = cand.reduce((s, r) => s + r.count, 0);

    let penalty = err * 200;
    // Penalize overly stuffed papers (> 38 Qs) or overly tiny papers (< 8 Qs for 50m+)
    if (totalQs > 38) penalty += (totalQs - 38) * 8;
    if (safeTarget >= 50 && totalQs < 12) penalty += (12 - totalQs) * 6;

    cand.forEach((r) => {
      if (r.count <= 0) return;
      const bounds = getPreferredMarkBounds(r.type, wholeMarksOnly);
      if (r.marksEach > bounds.softMax) {
        penalty += (r.marksEach - bounds.softMax) * 20;
      }
      if (!Number.isInteger(r.marksEach)) penalty += 15;
      if ([5, 6, 8, 10].includes(r.count)) penalty -= 4; // reward clean round counts
    });

    const score = 1000 - penalty;
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = cand;
    }
  };

  // Candidate family A: Clean teacher count profiles + Smart Mark Solver
  for (const prof of profiles) {
    const seeded: BlueprintRow[] = rows.map((r, idx) => {
      if (lockedIndices.has(idx)) return { ...r };
      const cap = getMaxPickableForRow(r, availableByType);
      if (cap <= 0) return { ...r, count: 0 };
      const tier = getTypeTier(r.type);
      const wanted =
        tier === 2 ? prof.longTarget : tier === 1 ? prof.shortTarget : prof.objTarget;
      const count = Math.min(cap, wanted);
      const extraBuffer =
        r.attemptCount && r.attemptCount > 0 && r.count > r.attemptCount
          ? r.count - r.attemptCount
          : 0;
      const nextAttempt =
        extraBuffer > 0 && count > extraBuffer ? count - extraBuffer : undefined;
      return { ...r, count, attemptCount: nextAttempt };
    });

    const marksSolved = solveMarksForFixedCounts(
      seeded,
      safeTarget,
      lockedIndices,
      wholeMarksOnly
    );
    evaluate(marksSolved);

    // Also try a micro-count polish on top of marksSolved if still slightly off
    if (Math.abs(getBlueprintTotalMarks(marksSolved) - safeTarget) > 0.01) {
      const refined = solveCountsForFixedMarks(
        marksSolved,
        safeTarget,
        availableByType,
        lockedIndices,
        vibe,
        true
      );
      evaluate(refined);
    }
  }

  // Candidate family B: Start from realistic counts for current marks, then polish marks
  const countsFirst = solveCountsForFixedMarks(
    rows,
    safeTarget,
    availableByType,
    lockedIndices,
    vibe,
    true
  );
  evaluate(countsFirst);
  evaluate(
    solveMarksForFixedCounts(countsFirst, safeTarget, lockedIndices, wholeMarksOnly)
  );

  return bestCandidate || countsFirst;
}

/**
 * Main entry point for Auto Paper Builder balancing.
 */
export function autoBalanceBlueprint({
  rows,
  targetMarks,
  availableByType,
  editedIndex,
  mode = 'full-smart',
  vibe = 'balanced',
  wholeMarksOnly = true,
}: SmartBalanceInput): BlueprintRow[] {
  const lockedSet = new Set<number>();
  rows.forEach((r, idx) => {
    const maxCap = getMaxPickableForRow(r, availableByType);
    if (r.locked || idx === editedIndex || maxCap <= 0) {
      lockedSet.add(idx);
    }
  });

  if (mode === 'auto-marks') {
    return solveMarksForFixedCounts(rows, targetMarks, lockedSet, wholeMarksOnly);
  }
  if (mode === 'auto-counts') {
    return solveCountsForFixedMarks(
      rows,
      targetMarks,
      availableByType,
      lockedSet,
      vibe,
      true
    );
  }
  return solveFullSmart(
    rows,
    targetMarks,
    availableByType,
    lockedSet,
    vibe,
    wholeMarksOnly
  );
}

/**
 * Manual Mode Engine 1: Keep all hand-picked questions & their marks,
 * and smartly auto-pick remaining questions from the chapters to hit targetMarks.
 */
export function autoFillManualRemaining(params: {
  pool: BankQuestion[];
  pickedIds: string[];
  marksByBankId: Record<string, number>;
  targetMarks: number;
  vibe?: PaperVibe;
  wholeMarksOnly?: boolean;
}): {
  pickedIds: string[];
  marksByBankId: Record<string, number>;
  addedCount: number;
  finalMarks: number;
} {
  const {
    pool,
    pickedIds,
    marksByBankId,
    targetMarks,
    vibe = 'balanced',
    wholeMarksOnly = true,
  } = params;

  const pickedSet = new Set(pickedIds);
  const nextMarks: Record<string, number> = { ...marksByBankId };
  const byId = new Map(pool.map((b) => [b.id, b]));

  const currentMarks = pickedIds.reduce((sum, id) => {
    const ov = nextMarks[id];
    if (typeof ov === 'number') return sum + ov;
    const item = byId.get(id);
    return sum + (Number(item?.question.marks) || 1);
  }, 0);

  const remaining = Number((targetMarks - currentMarks).toFixed(2));
  if (remaining <= 0.01) {
    return {
      pickedIds,
      marksByBankId: nextMarks,
      addedCount: 0,
      finalMarks: Number(currentMarks.toFixed(2)),
    };
  }

  // Group unpicked items by QuestionType
  const unpickedByType = new Map<QuestionType, BankQuestion[]>();
  pool.forEach((item) => {
    if (pickedSet.has(item.id)) return;
    const t = item.question.type;
    const arr = unpickedByType.get(t) || [];
    arr.push(item);
    unpickedByType.set(t, arr);
  });

  if (unpickedByType.size === 0) {
    return {
      pickedIds,
      marksByBankId: nextMarks,
      addedCount: 0,
      finalMarks: Number(currentMarks.toFixed(2)),
    };
  }

  // Build virtual BlueprintRows for the remaining marks
  const availMap: Record<string, number> = {};
  const virtualRows: BlueprintRow[] = [];
  unpickedByType.forEach((items, type) => {
    availMap[type] = items.length;
    const bounds = getPreferredMarkBounds(type, wholeMarksOnly);
    virtualRows.push({
      id: `manual-fill-${type}`,
      type,
      label: type,
      count: 0,
      marksEach: bounds.ideal,
    });
  });

  const solvedRows = autoBalanceBlueprint({
    rows: virtualRows,
    targetMarks: remaining,
    availableByType: availMap,
    mode: 'full-smart',
    vibe,
    wholeMarksOnly,
  });

  const addedIds: string[] = [];
  solvedRows.forEach((row) => {
    if (row.count <= 0) return;
    const candidates = unpickedByType.get(row.type) || [];
    // Round-robin across chapters for fair coverage
    const byChapter = new Map<string, BankQuestion[]>();
    candidates.forEach((c) => {
      const ch = c.chapter || 'General';
      const list = byChapter.get(ch) || [];
      list.push(c);
      byChapter.set(ch, list);
    });
    const queues = Array.from(byChapter.values()).map((q) =>
      [...q].sort(() => Math.random() - 0.5)
    );

    let taken = 0;
    let progress = true;
    while (taken < row.count && progress) {
      progress = false;
      for (const q of queues) {
        if (taken >= row.count) break;
        const nextItem = q.shift();
        if (nextItem && !pickedSet.has(nextItem.id)) {
          pickedSet.add(nextItem.id);
          addedIds.push(nextItem.id);
          nextMarks[nextItem.id] = row.marksEach;
          taken += 1;
          progress = true;
        }
      }
    }
  });

  const finalIds = [...pickedIds, ...addedIds];
  const finalMarks = Number(
    finalIds
      .reduce((sum, id) => {
        const ov = nextMarks[id];
        if (typeof ov === 'number') return sum + ov;
        const item = byId.get(id);
        return sum + (Number(item?.question.marks) || 1);
      }, 0)
      .toFixed(2)
  );

  return {
    pickedIds: finalIds,
    marksByBankId: nextMarks,
    addedCount: addedIds.length,
    finalMarks,
  };
}

/**
 * Manual Mode Engine 2: Keep exact hand-picked questions, and cleanly balance
 * their marks (grouped by QuestionType) to hit targetMarks.
 */
export function balanceManualMarks(params: {
  pickedItems: BankQuestion[];
  marksByBankId: Record<string, number>;
  targetMarks: number;
  wholeMarksOnly?: boolean;
}): {
  marksByBankId: Record<string, number>;
  finalMarks: number;
} {
  const { pickedItems, marksByBankId, targetMarks, wholeMarksOnly = true } = params;
  const nextMarks: Record<string, number> = { ...marksByBankId };

  if (pickedItems.length === 0) {
    return { marksByBankId: nextMarks, finalMarks: 0 };
  }

  const byType = new Map<QuestionType, BankQuestion[]>();
  pickedItems.forEach((item) => {
    const list = byType.get(item.question.type) || [];
    list.push(item);
    byType.set(item.question.type, list);
  });

  const virtualRows: BlueprintRow[] = [];
  byType.forEach((items, type) => {
    const bounds = getPreferredMarkBounds(type, wholeMarksOnly);
    virtualRows.push({
      id: `manual-bal-${type}`,
      type,
      label: type,
      count: items.length,
      marksEach: bounds.ideal,
    });
  });

  const solved = solveMarksForFixedCounts(
    virtualRows,
    targetMarks,
    new Set<number>(),
    wholeMarksOnly
  );

  solved.forEach((row) => {
    const items = byType.get(row.type) || [];
    items.forEach((it) => {
      nextMarks[it.id] = row.marksEach;
    });
  });

  const finalMarks = Number(
    pickedItems
      .reduce((sum, it) => sum + (nextMarks[it.id] ?? (Number(it.question.marks) || 1)), 0)
      .toFixed(2)
  );

  return { marksByBankId: nextMarks, finalMarks };
}
