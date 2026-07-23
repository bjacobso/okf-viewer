import { AuthRequestError } from "./service.js";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class AuthRateLimiter {
  readonly #limit: number;
  readonly #windowMs: number;
  readonly #entries = new Map<string, RateLimitEntry>();

  constructor(limit = 60, windowMs = 60_000) {
    this.#limit = limit;
    this.#windowMs = windowMs;
  }

  check(key: string, now = Date.now()): void {
    const existing = this.#entries.get(key);
    if (!existing || existing.resetAt <= now) {
      this.#entries.set(key, { count: 1, resetAt: now + this.#windowMs });
      this.#prune(now);
      return;
    }
    existing.count += 1;
    if (existing.count > this.#limit) {
      throw new AuthRequestError(429, "Too many authentication requests; try again shortly");
    }
  }

  #prune(now: number): void {
    if (this.#entries.size < 1_000) {
      return;
    }
    for (const [key, entry] of this.#entries) {
      if (entry.resetAt <= now) {
        this.#entries.delete(key);
      }
    }
  }
}
