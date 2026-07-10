// In-memory sliding-window rate limiter for public endpoints. Correct for
// this deployment shape (single Node process — same assumption as the
// scheduler); swap the Map for Redis/SQLite when the app goes multi-process.

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const SWEEP_EVERY = 500; // sweep expired entries every N checks

const g = globalThis as unknown as {
  __beaconRate?: Map<string, number[]>;
  __beaconRateOps?: number;
};

function store(): Map<string, number[]> {
  if (!g.__beaconRate) g.__beaconRate = new Map();
  return g.__beaconRate;
}

/** Returns true if the caller identified by `key` is within limits. */
export function allowRequest(key: string): boolean {
  const now = Date.now();
  const map = store();

  g.__beaconRateOps = (g.__beaconRateOps ?? 0) + 1;
  if (g.__beaconRateOps % SWEEP_EVERY === 0) {
    for (const [k, times] of map) {
      if (times.every((t) => now - t >= WINDOW_MS)) map.delete(k);
    }
  }

  const recent = (map.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    map.set(key, recent);
    return false;
  }
  recent.push(now);
  map.set(key, recent);
  return true;
}
