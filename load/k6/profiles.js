/**
 * Arrival rates (iterations per second) per scenario. Each sign-up, sign-in and password reset
 * costs one bcrypt hash, so `journey` (four hashes) and `rejected` are what load the CPU;
 * `browse` loads HTTP and the database. `chat` adds files, vectors, streaming and media, with fake
 * AI providers.
 *
 * Stages are `[seconds, target rate]`.
 */
export const PROFILES = {
  /** Quick check that every endpoint answers as expected. */
  smoke: {
    accounts: 3,
    latencyThresholds: false,
    journey: { start: 1, stages: [[20, 1]], maxVUs: 20 },
    browse: { start: 5, stages: [[20, 5]], maxVUs: 20 },
    rejected: { start: 1, stages: [[20, 1]], maxVUs: 20 },
    chat: { start: 1, stages: [[20, 1]], maxVUs: 20 },
  },
  /** Everyday traffic with a peak; fails when latency or errors go over the thresholds. */
  load: {
    accounts: 20,
    latencyThresholds: true,
    journey: {
      start: 0.2,
      stages: [
        [60, 1],
        [180, 1],
        [30, 2],
        [60, 2],
        [30, 0.2],
      ],
      maxVUs: 100,
    },
    browse: {
      start: 5,
      stages: [
        [60, 40],
        [180, 40],
        [30, 80],
        [60, 80],
        [30, 5],
      ],
      maxVUs: 100,
    },
    rejected: {
      start: 0.2,
      stages: [
        [60, 1],
        [180, 1],
        [30, 2],
        [60, 2],
        [30, 0.2],
      ],
      maxVUs: 50,
    },
    chat: {
      start: 0.2,
      stages: [
        [60, 1],
        [180, 1],
        [30, 2],
        [60, 2],
        [30, 0.2],
      ],
      maxVUs: 50,
    },
  },
  /** Climbs past the capacity of one instance, then recovers. */
  stress: {
    accounts: 50,
    latencyThresholds: false,
    journey: {
      start: 1,
      stages: [
        [60, 2],
        [60, 4],
        [60, 6],
        [60, 8],
        [60, 1],
      ],
      maxVUs: 400,
    },
    browse: {
      start: 20,
      stages: [
        [60, 100],
        [60, 200],
        [60, 400],
        [60, 600],
        [60, 20],
      ],
      maxVUs: 400,
    },
    rejected: {
      start: 1,
      stages: [
        [60, 2],
        [60, 4],
        [60, 6],
        [60, 8],
        [60, 1],
      ],
      maxVUs: 200,
    },
    chat: {
      start: 1,
      stages: [
        [60, 2],
        [60, 4],
        [60, 6],
        [60, 8],
        [60, 1],
      ],
      maxVUs: 200,
    },
  },
  /** Moderate load for a long time: fills the dashboards and exposes leaks. */
  soak: {
    accounts: 20,
    latencyThresholds: true,
    journey: {
      start: 0.2,
      stages: [
        [60, 0.5],
        [1680, 0.5],
        [60, 0.2],
      ],
      maxVUs: 100,
    },
    browse: {
      start: 5,
      stages: [
        [60, 30],
        [1680, 30],
        [60, 5],
      ],
      maxVUs: 100,
    },
    rejected: {
      start: 0.2,
      stages: [
        [60, 0.5],
        [1680, 0.5],
        [60, 0.2],
      ],
      maxVUs: 50,
    },
    chat: {
      start: 0.2,
      stages: [
        [60, 0.5],
        [1680, 0.5],
        [60, 0.2],
      ],
      maxVUs: 50,
    },
  },
};
