/* Hifz learning model: FSRS-6 inference and study queue. No dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.window === root) root.HifzLearning = api;
}(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const DAY = 86400000;
  const RATING = Object.freeze({ again: 1, hard: 2, good: 3, easy: 4 });
  const RATING_NAME = Object.freeze(['', 'again', 'hard', 'good', 'easy']);
  const FSRS6_DEFAULT_PARAMETERS = Object.freeze([
    0.212, 1.2931, 2.3065, 8.2956,
    6.4133, 0.8334, 3.0194, 0.001,
    1.8722, 0.1666, 0.796, 1.4835,
    0.0614, 0.2629, 1.6483, 0.6014,
    1.8729, 0.5425, 0.0912, 0.0658,
    0.1542
  ]);

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

  function ratingValue(rating) {
    const value = typeof rating === 'string' ? RATING[rating.toLowerCase()] : Number(rating);
    if (!Number.isInteger(value) || value < 1 || value > 4) {
      throw new RangeError('Rating must be again, hard, good, easy, or an integer from 1 to 4');
    }
    return value;
  }

  function initialDifficulty(grade, w) {
    return clamp(w[4] - Math.exp(w[5] * (grade - 1)) + 1, 1, 10);
  }

  function initialMemoryState(rating, parameters) {
    const w = parameters || FSRS6_DEFAULT_PARAMETERS;
    const grade = ratingValue(rating);
    return {
      stability: clamp(w[grade - 1], 0.0001, 36500),
      difficulty: initialDifficulty(grade, w)
    };
  }

  function forgettingCurve(stability, elapsedDays, w) {
    const decay = -w[20];
    const factor = Math.pow(0.9, 1 / decay) - 1;
    const s = clamp(finite(stability, 0.0001), 0.0001, 36500);
    const t = Math.max(0, Math.round(finite(elapsedDays, 0)));
    return Math.pow(1 + factor * t / s, decay);
  }

  function nextMemoryState(previous, rating, elapsedDays, parameters) {
    const w = parameters || FSRS6_DEFAULT_PARAMETERS;
    const grade = ratingValue(rating);
    if (!previous || !(finite(previous.stability, 0) > 0)) {
      return initialMemoryState(grade, w);
    }

    const lastS = clamp(finite(previous.stability, 0.0001), 0.0001, 36500);
    const lastD = clamp(finite(previous.difficulty, 5), 1, 10);
    const days = Math.max(0, Math.round(finite(elapsedDays, 0)));
    const retrievability = forgettingCurve(lastS, days, w);
    let stability;

    if (days === 0) {
      const growth = Math.exp(w[17] * (grade - 3 + w[18])) * Math.pow(lastS, -w[19]);
      stability = lastS * (grade >= 2 ? Math.max(1, growth) : growth);
    } else if (grade === 1) {
      const failure = w[11] * Math.pow(lastD, -w[12]) *
        (Math.pow(lastS + 1, w[13]) - 1) *
        Math.exp((1 - retrievability) * w[14]);
      stability = Math.min(failure, lastS * Math.exp(-(w[17] + w[18])));
    } else {
      const hardPenalty = grade === 2 ? w[15] : 1;
      const easyBonus = grade === 4 ? w[16] : 1;
      stability = lastS * (1 + Math.exp(w[8]) * (11 - lastD) *
        Math.pow(lastS, -w[9]) *
        (Math.exp((1 - retrievability) * w[10]) - 1) *
        hardPenalty * easyBonus);
    }

    const deltaDifficulty = -w[6] * (grade - 3);
    const updatedDifficulty = lastD + ((10 - lastD) / 9) * deltaDifficulty;
    const difficulty = clamp(
      w[7] * initialDifficulty(4, w) + (1 - w[7]) * updatedDifficulty,
      1,
      10
    );

    return {
      stability: clamp(finite(stability, lastS), 0.0001, 36500),
      difficulty: difficulty
    };
  }

  function intervalForRetention(state, desiredRetention, parameters) {
    const w = parameters || FSRS6_DEFAULT_PARAMETERS;
    const decay = -w[20];
    const factor = Math.pow(0.9, 1 / decay) - 1;
    const stability = clamp(finite(state && state.stability, 0.0001), 0.0001, 36500);
    const retention = clamp(finite(desiredRetention, 0.9), 0.0001, 0.9999);
    const interval = stability / factor * (Math.pow(retention, 1 / decay) - 1);
    return clamp(finite(interval, 0), 0, 36500);
  }

  function numericDifficulty(card) {
    if (card && Number.isInteger(Number(card.difficulty))) {
      return clamp(Number(card.difficulty), 1, 5);
    }
    if (card && card.level === 'easy') return 1;
    if (card && card.level === 'hard') return 5;
    return 3;
  }

  function migrateLegacyState(legacy, card, at) {
    const source = legacy || {};
    const migrated = Object.assign({}, source);
    migrated.model = 'fsrs-6';
    migrated.misses = Math.max(0, finite(source.misses, 0));
    migrated.reps = Math.max(0, finite(source.reps, 0));
    migrated.interval = Math.max(0, finite(source.interval, 0));
    migrated.due = Number.isFinite(source.due) ? source.due : null;
    migrated.lastAt = finite(source.lastAt, finite(at, Date.now()));

    if (!(finite(source.stability, 0) > 0) || !Number.isFinite(source.difficulty)) {
      const baseStability = migrated.interval > 0
        ? migrated.interval
        : (migrated.reps > 0 ? 1 : FSRS6_DEFAULT_PARAMETERS[0]);
      migrated.stability = clamp(baseStability, 0.0001, 36500);
      migrated.difficulty = clamp(2 * numericDifficulty(card), 1, 10);
    }
    migrated.stability = clamp(finite(migrated.stability, 0.0001), 0.0001, 36500);
    migrated.difficulty = clamp(finite(migrated.difficulty, 5), 1, 10);
    return migrated;
  }

  function nextReview(previous, rating, at, options) {
    const opts = options || {};
    const grade = ratingValue(rating);
    const now = finite(at, Date.now());
    const hasMemory = previous && finite(previous.stability, 0) > 0;
    const elapsedDays = hasMemory
      ? Math.max(0, (now - finite(previous.lastAt, now - finite(previous.interval, 0) * DAY)) / DAY)
      : 0;
    const memory = hasMemory
      ? nextMemoryState(previous, grade, elapsedDays, opts.parameters)
      : initialMemoryState(grade, opts.parameters);
    const correct = grade > 1;
    const retention = clamp(finite(opts.desiredRetention, 0.9), 0.0001, 0.9999);
    const interval = correct
      ? Math.max(1, Math.round(intervalForRetention(memory, retention, opts.parameters)))
      : 0;

    return Object.assign({}, previous || {}, memory, {
      model: 'fsrs-6',
      misses: correct ? 0 : Math.max(0, finite(previous && previous.misses, 0)) + 1,
      reps: correct ? Math.max(0, finite(previous && previous.reps, 0)) + 1 : 0,
      interval: interval,
      due: correct ? now + interval * DAY : now,
      lastAt: now,
      lastRating: RATING_NAME[grade]
    });
  }

  function conceptOf(card) {
    return String((card && (card.conceptId || card.section)) || 'general');
  }

  function interleave(cards) {
    const remaining = cards.slice();
    const out = [];
    let previousConcept = null;
    let previousDifficulty = null;

    while (remaining.length) {
      let index = remaining.findIndex(card =>
        conceptOf(card) !== previousConcept &&
        (!previousDifficulty || numericDifficulty(card) !== previousDifficulty)
      );
      if (index < 0) index = remaining.findIndex(card => conceptOf(card) !== previousConcept);
      if (index < 0) index = 0;
      const card = remaining.splice(index, 1)[0];
      out.push(card);
      previousConcept = conceptOf(card);
      previousDifficulty = numericDifficulty(card);
    }
    return out;
  }

  function buildQueue(cards, options) {
    const opts = options || {};
    const now = finite(opts.now, Date.now());
    const source = Array.isArray(cards) ? cards : [];
    const due = [];
    const fresh = [];
    const other = [];

    source.forEach(card => {
      const dueAt = Number.isFinite(card.due) ? card.due : null;
      const isDue = dueAt !== null && dueAt <= now;
      const isNew = !isDue && !card.lastAt && !(finite(card.reps, 0) > 0);
      if (isDue) due.push(card);
      else if (isNew) fresh.push(card);
      else other.push(card);
    });

    due.sort((a, b) => a.due - b.due);
    const requestedNewLimit = Math.max(0, Math.floor(finite(opts.newLimit, 10)));
    const backlogThreshold = Math.max(1, Math.floor(finite(opts.backlogThreshold, 50)));
    const newLimit = due.length >= backlogThreshold ? 0 : requestedNewLimit;
    const mix = typeof opts.shuffle === 'function' ? opts.shuffle : (items) => items;

    return interleave(due)
      .concat(interleave(mix(other.slice())))
      .concat(interleave(mix(fresh.slice())).slice(0, newLimit));
  }

  return {
    DAY,
    RATING,
    RATING_NAME,
    FSRS6_DEFAULT_PARAMETERS,
    clamp,
    ratingValue,
    initialMemoryState,
    forgettingCurve,
    nextMemoryState,
    intervalForRetention,
    migrateLegacyState,
    nextReview,
    buildQueue
  };
}));
