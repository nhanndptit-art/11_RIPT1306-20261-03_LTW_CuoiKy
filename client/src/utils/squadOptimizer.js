// File: frontend/src/utils/squadOptimizer.js

const SQUAD_STORAGE_KEY = 'cyber_boss_floor_squads_v1';
const MAX_CANDIDATE_POOL = 20;

const ELEMENT_ADVANTAGE = {
  THERMAL: 'KINETIC',
  KINETIC: 'VOLT',
  VOLT: 'CYBER',
  CYBER: 'SONIC',
  SONIC: 'THERMAL',
  PLASMA: 'AETHER',
  AETHER: 'PLASMA',
};

const matchesElement = (cardElement, requiredElement) =>
  Boolean(requiredElement) && (cardElement === 'NAN' || cardElement === requiredElement);

const getCardCombatStats = (card, boss) => {
  const starMult = 1 + ((Number(card.star_level) || 1) - 1) * 0.2;
  let elemMult = 1.0;

  if (card.element !== 'NAN' && boss.element !== 'NAN') {
    if (ELEMENT_ADVANTAGE[card.element] === boss.element) elemMult = 1.5;
    else if (ELEMENT_ADVANTAGE[boss.element] === card.element) elemMult = 0.75;
  }

  return {
    card,
    atk: Math.round((Number(card.base_atk) || 0) * starMult * elemMult),
    def: Math.round((Number(card.base_def) || 0) * starMult),
    isMechCounter: matchesElement(card.element, boss.mech_element),
  };
};

const evaluateCombo = (combo, boss) => {
  let rawAtk = 0;
  let totalDef = 0;
  let counterCount = 0;

  for (let i = 0; i < combo.length; i += 1) {
    rawAtk += combo[i].atk;
    totalDef += combo[i].def;
    if (combo[i].isMechCounter) counterCount += 1;
  }

  let projectedAtk = rawAtk;
  let reqDef = Number(boss.req_def) || 0;
  const reqAtk = Number(boss.req_atk) || 0;
  let mechStatus = 'OK';

  if (boss.mech_type === 'ELEMENT_SHIELD') {
    if (counterCount >= 1) {
      projectedAtk = Math.round(rawAtk * 1.15);
    } else {
      projectedAtk = Math.round(rawAtk * 0.6);
      mechStatus = 'FAILED';
    }
  } else if (boss.mech_type === 'DUAL_CORE_SHIELD') {
    if (counterCount >= 2) {
      projectedAtk = Math.round(rawAtk * 1.2);
    } else {
      projectedAtk = Math.round(rawAtk * 0.5);
      reqDef = Math.round(reqDef * 1.2);
      mechStatus = 'CRITICAL';
    }
  }

  const isAtkPassed = projectedAtk >= reqAtk;
  const isDefPassed = totalDef >= reqDef;

  return {
    projectedAtk,
    projectedDef: totalDef,
    reqAtk,
    reqDef,
    mechStatus,
    mechBroken: mechStatus === 'OK',
    isAtkPassed,
    isDefPassed,
    isVictory: isAtkPassed && isDefPassed,
  };
};

const isBetterEvaluation = (nextEval, bestEval) => {
  if (!bestEval) return true;
  if (nextEval.isVictory !== bestEval.isVictory) return nextEval.isVictory;

  if (nextEval.isVictory) {
    if (nextEval.mechBroken !== bestEval.mechBroken) return nextEval.mechBroken;
    const nextPower = nextEval.projectedAtk + nextEval.projectedDef;
    const bestPower = bestEval.projectedAtk + bestEval.projectedDef;
    if (nextPower !== bestPower) return nextPower > bestPower;
    return nextEval.projectedAtk > bestEval.projectedAtk;
  }

  const nextProgress =
    (nextEval.reqAtk > 0 ? Math.min(1, nextEval.projectedAtk / nextEval.reqAtk) : 1) +
    (nextEval.reqDef > 0 ? Math.min(1, nextEval.projectedDef / nextEval.reqDef) : 1);
  const bestProgress =
    (bestEval.reqAtk > 0 ? Math.min(1, bestEval.projectedAtk / bestEval.reqAtk) : 1) +
    (bestEval.reqDef > 0 ? Math.min(1, bestEval.projectedDef / bestEval.reqDef) : 1);

  if (Math.abs(nextProgress - bestProgress) > 1e-6) {
    return nextProgress > bestProgress;
  }

  if (nextEval.mechBroken !== bestEval.mechBroken) return nextEval.mechBroken;
  return (
    nextEval.projectedAtk + nextEval.projectedDef >
    bestEval.projectedAtk + bestEval.projectedDef
  );
};

const buildCandidatePool = (enriched) => {
  if (enriched.length <= MAX_CANDIDATE_POOL) return enriched;

  const pickedMap = new Map();
  const addTop = (list, limit) => {
    for (let i = 0; i < list.length && i < limit; i += 1) {
      if (pickedMap.size >= MAX_CANDIDATE_POOL) break;
      pickedMap.set(list[i].card.id, list[i]);
    }
  };

  const mechCounters = enriched
    .filter((item) => item.isMechCounter)
    .sort((a, b) => b.atk + b.def - (a.atk + a.def));
  const byAtk = [...enriched].sort((a, b) => b.atk - a.atk);
  const byDef = [...enriched].sort((a, b) => b.def - a.def);
  const byTotal = [...enriched].sort((a, b) => b.atk + b.def - (a.atk + a.def));

  addTop(mechCounters, 6);
  addTop(byAtk, 7);
  addTop(byDef, 7);
  addTop(byTotal, 6);

  return Array.from(pickedMap.values());
};

export const findBestSquad = (ownedCards, boss) => {
  if (!boss || !Array.isArray(ownedCards) || ownedCards.length === 0) {
    return null;
  }

  const enriched = ownedCards.map((card) => getCardCombatStats(card, boss));
  const pool = buildCandidatePool(enriched);
  const targetSize = Math.min(4, pool.length);

  let bestCombo = null;
  let bestEval = null;
  const current = [];

  const search = (startIndex) => {
    if (current.length === targetSize) {
      const evaluation = evaluateCombo(current, boss);
      if (isBetterEvaluation(evaluation, bestEval)) {
        bestEval = evaluation;
        bestCombo = [...current];
      }
      return;
    }

    const needed = targetSize - current.length;
    for (let i = startIndex; i <= pool.length - needed; i += 1) {
      current.push(pool[i]);
      search(i + 1);
      current.pop();
    }
  };

  search(0);

  if (!bestCombo || !bestEval) return null;

  // Sắp xếp hiển thị: ưu tiên thẻ phá khiên đứng trước, sau đó giảm dần tổng chỉ số
  const ordered = [...bestCombo].sort((a, b) => {
    if (a.isMechCounter !== b.isMechCounter) return a.isMechCounter ? -1 : 1;
    return b.atk + b.def - (a.atk + a.def);
  });

  const squadSlots = [null, null, null, null];
  ordered.forEach((item, index) => {
    squadSlots[index] = item.card.id;
  });

  return {
    squadSlots,
    selectedCount: ordered.length,
    evaluation: bestEval,
  };
};

const getFloorKey = (userId, floorNumber) => `${userId}_${floorNumber}`;

const readSavedSquadMap = () => {
  try {
    const raw = localStorage.getItem(SQUAD_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const loadSavedSquad = (userId, floorNumber) => {
  if (!userId || !floorNumber) return [null, null, null, null];
  const map = readSavedSquadMap();
  const saved = map[getFloorKey(userId, floorNumber)];

  if (!Array.isArray(saved)) return [null, null, null, null];

  return [0, 1, 2, 3].map((index) => {
    const val = saved[index];
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  });
};

export const saveFloorSquad = (userId, floorNumber, slots) => {
  if (!userId || !floorNumber || !Array.isArray(slots)) return;

  try {
    const map = readSavedSquadMap();
    const key = getFloorKey(userId, floorNumber);
    const normalized = [0, 1, 2, 3].map((index) =>
      typeof slots[index] === 'number' && Number.isFinite(slots[index]) ? slots[index] : null
    );

    if (normalized.every((id) => id === null)) {
      delete map[key];
    } else {
      map[key] = normalized;
    }

    localStorage.setItem(SQUAD_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
};