import { getServerConfig } from "../config";
import { OutfitSwapError } from "../errors";

export interface QuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  windowMinutes: number;
  resetAt: number | null;
  dailyBudgetAvailable: boolean;
}

class QuotaTracker {
  private userTimestamps = new Map<string, number[]>();
  private dailySpendDay = "";
  private dailySpendUsd = 0;

  private currentUtcDay(now = Date.now()): string {
    return new Date(now).toISOString().slice(0, 10);
  }

  private ensureDay(now = Date.now()): void {
    const today = this.currentUtcDay(now);
    if (this.dailySpendDay !== today) {
      this.dailySpendDay = today;
      this.dailySpendUsd = 0;
    }
  }

  private pruneUser(userKey: string, now = Date.now()): number[] {
    const { windowMs } = getServerConfig().limits;
    const cutoff = now - windowMs;
    const existing = this.userTimestamps.get(userKey) || [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.userTimestamps.delete(userKey);
    } else {
      this.userTimestamps.set(userKey, active);
    }
    return active;
  }

  /**
   * Pre-flight allowance check. Does NOT increment usage so failed or blocked
   * generations never count against the user's limit or daily spend cap.
   */
  checkAllowance(
    userKey: string,
    estimatedCostUsd: number,
    now = Date.now()
  ): void {
    const { maxGenerationsPerWindow, dailySpendCapUsd } =
      getServerConfig().limits;
    const active = this.pruneUser(userKey, now);
    if (active.length >= maxGenerationsPerWindow) {
      throw new OutfitSwapError("LIMIT_REACHED");
    }

    this.ensureDay(now);
    if (
      estimatedCostUsd > 0 &&
      this.dailySpendUsd + estimatedCostUsd > dailySpendCapUsd + 1e-9
    ) {
      throw new OutfitSwapError("SPEND_CAP_REACHED");
    }
  }

  /**
   * Records a completed, moderation-approved generation.
   */
  recordSuccess(userKey: string, costUsd: number, now = Date.now()): void {
    const active = this.pruneUser(userKey, now);
    active.push(now);
    this.userTimestamps.set(userKey, active);

    this.ensureDay(now);
    if (costUsd > 0) {
      this.dailySpendUsd = Number((this.dailySpendUsd + costUsd).toFixed(6));
    }
  }

  getStatus(userKey: string, estimatedCostUsd = 0, now = Date.now()): QuotaStatus {
    const { maxGenerationsPerWindow, windowMs, dailySpendCapUsd } =
      getServerConfig().limits;
    const active = this.pruneUser(userKey, now);
    this.ensureDay(now);

    return {
      used: active.length,
      limit: maxGenerationsPerWindow,
      remaining: Math.max(0, maxGenerationsPerWindow - active.length),
      windowMinutes: Math.round(windowMs / 60000),
      resetAt: active.length > 0 ? active[0] + windowMs : null,
      dailyBudgetAvailable:
        estimatedCostUsd === 0 ||
        this.dailySpendUsd + estimatedCostUsd <= dailySpendCapUsd + 1e-9,
    };
  }

  getDailySpendUsd(now = Date.now()): number {
    this.ensureDay(now);
    return this.dailySpendUsd;
  }

  resetForTesting(): void {
    this.userTimestamps.clear();
    this.dailySpendDay = "";
    this.dailySpendUsd = 0;
  }
}

const globalForQuota = globalThis as unknown as {
  __outfitSwapQuotaTracker?: QuotaTracker;
};

export const quotaTracker =
  globalForQuota.__outfitSwapQuotaTracker || new QuotaTracker();

if (process.env.NODE_ENV !== "production") {
  globalForQuota.__outfitSwapQuotaTracker = quotaTracker;
}
