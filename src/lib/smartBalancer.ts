import type { BlueprintRow, QuestionType } from './types';

export interface SmartBalanceInput {
  rows: BlueprintRow[];
  targetMarks: number;
  availableByType: Record<string, number>;
  /** Optional row index that the user just edited (kept locked during this rebalance) */
  editedIndex?: number;
}

const DEFAULT_WEIGHT: Record<string, number> = {
  mcq: 0.16,
  fill: 0.12,
  tf: 0.10,
  match: 0.08,
  assertion: 0.06,
  short: 0.24,
  long: 0.22,
  numerical: 0.10,
  passage: 0.10,
  diagram: 0.08,
  code: 0.10,
};

/**
 * Effective marks contributed by a single blueprint row.
 * If "Attempt Any K of N" is set (attemptCount < count), only K questions count toward total marks.
 */
export function getBlueprintRowMarks(row: BlueprintRow): number {
  const count = Math.max(0, Number(row.count) || 0);
  const effective =
    row.attemptCount && row.attemptCount > 0 && row.attemptCount < count
      ? row.attemptCount
      : count;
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
 * Automatically adjusts UNLOCKED rows' question counts to reach `targetMarks`
 * as closely as possible without exceeding available questions in the Book Bank.
 */
export function autoBalanceBlueprint({
  rows,
  targetMarks,
  availableByType,
  editedIndex,
}: SmartBalanceInput): BlueprintRow[] {
  const safeTarget = Math.max(1, Number(targetMarks) || 20);
  const next: BlueprintRow[] = rows.map((r) => ({ ...r }));

  // Identify locked vs adjustable indices
  const lockedSet = new Set<number>();
  next.forEach((r, idx) => {
    const maxCap = getMaxPickableForRow(r, availableByType);
    if (r.locked || idx === editedIndex || maxCap <= 0 || r.marksEach <= 0) {
      lockedSet.add(idx);
    }
  });

  const adjustable = next
    .map((r, idx) => ({ r, idx }))
    .filter(({ idx }) => !lockedSet.has(idx));

  if (adjustable.length === 0) {
    return next;
  }

  // Sum marks already claimed by locked rows
  let lockedMarks = 0;
  next.forEach((r, idx) => {
    if (lockedSet.has(idx)) lockedMarks += getBlueprintRowMarks(r);
  });

  let remaining = Math.max(0, Number((safeTarget - lockedMarks).toFixed(2)));

  // Step 1: Initial proportional allocation across adjustable rows
  const totalWeight = adjustable.reduce(
    (s, { r }) => s + (DEFAULT_WEIGHT[r.type] || 0.1),
    0
  );

  adjustable.forEach(({ r, idx }) => {
    const maxCap = getMaxPickableForRow(r, availableByType);
    const w = (DEFAULT_WEIGHT[r.type] || 0.1) / (totalWeight || 1);
    const desiredMarks = remaining * w;
    const rawCount = Math.floor(desiredMarks / r.marksEach);
    const clamped = Math.max(0, Math.min(maxCap, rawCount));

    // Preserve extra choice buffer if user had "Attempt Any" enabled on this row
    const extraBuffer =
      r.attemptCount && r.attemptCount > 0 && r.count > r.attemptCount
        ? r.count - r.attemptCount
        : 0;

    if (extraBuffer > 0 && clamped > 0) {
      const pickWithChoice = Math.min(maxCap, clamped + extraBuffer);
      next[idx].count = pickWithChoice;
      next[idx].attemptCount = Math.min(clamped, pickWithChoice);
    } else {
      next[idx].count = clamped;
      next[idx].attemptCount = undefined;
    }
  });

  // Step 2: Greedy refinement to close any remaining gap (prefer larger marks first, then smaller)
  const calcGap = () =>
    Number((safeTarget - getBlueprintTotalMarks(next)).toFixed(2));

  // Add questions while under target
  const byMarksDesc = [...adjustable].sort(
    (a, b) => b.r.marksEach - a.r.marksEach
  );

  let guard = 0;
  while (calcGap() > 0.01 && guard < 200) {
    guard += 1;
    const gap = calcGap();
    // Find best adjustable row whose marksEach fits <= gap and has room
    let chosenIdx = -1;
    let bestScore = -Infinity;

    for (const { idx } of byMarksDesc) {
      const row = next[idx];
      const maxCap = getMaxPickableForRow(row, availableByType);
      if (row.count >= maxCap) continue;
      if (row.marksEach <= gap + 0.001) {
        // Favor rows that fit cleanly and haven't been over-stuffed
        const exactFitBonus = Math.abs(gap - row.marksEach) < 0.01 ? 100 : 0;
        const fillRatio = row.count / Math.max(1, maxCap);
        const score = exactFitBonus - fillRatio * 20 - row.count * 0.5;
        if (score > bestScore) {
          bestScore = score;
          chosenIdx = idx;
        }
      }
    }

    if (chosenIdx === -1) break;

    const row = next[chosenIdx];
    row.count += 1;
    if (row.attemptCount && row.attemptCount > 0) {
      row.attemptCount += 1;
    }
  }

  // Trim questions if over target
  const byMarksAsc = [...adjustable].sort(
    (a, b) => a.r.marksEach - b.r.marksEach
  );

  guard = 0;
  while (calcGap() < -0.01 && guard < 200) {
    guard += 1;
    const excess = Math.abs(calcGap());
    let chosenIdx = -1;
    let bestScore = -Infinity;

    for (const { idx } of byMarksAsc) {
      const row = next[idx];
      const eff =
        row.attemptCount && row.attemptCount > 0 ? row.attemptCount : row.count;
      if (eff <= 0) continue;
      const exactBonus = Math.abs(excess - row.marksEach) < 0.01 ? 100 : 0;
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
