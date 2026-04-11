export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitInfo {
  count: number;
  resetTime: number;
}

class InMemoryRateLimiter {
  private ipRequests: Map<string, RateLimitInfo>;
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.ipRequests = new Map();
    this.config = config;

    this.startCleanupInterval();
  }

  private startCleanupInterval() {
    setInterval(() => {
      this.cleanup();
    }, this.config.windowMs);
  }

  private cleanup() {
    const now = Date.now();
    Array.from(this.ipRequests.entries()).forEach(([ip, info]) => {
      if (now > info.resetTime) {
        this.ipRequests.delete(ip);
      }
    });
  }

  check(ip: string): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now();
    const existing = this.ipRequests.get(ip);

    if (!existing || now > existing.resetTime) {
      const resetTime = now + this.config.windowMs;
      this.ipRequests.set(ip, {
        count: 1,
        resetTime,
      });
      return {
        allowed: true,
        remaining: this.config.maxRequests - 1,
        resetTime,
      };
    }

    if (existing.count >= this.config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: existing.resetTime,
      };
    }

    existing.count += 1;
    this.ipRequests.set(ip, existing);

    return {
      allowed: true,
      remaining: this.config.maxRequests - existing.count,
      resetTime: existing.resetTime,
    };
  }

  reset(ip: string): void {
    this.ipRequests.delete(ip);
  }
}

const defaultConfig: RateLimitConfig = {
  maxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 10,
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 60 * 1000,
};

export const rateLimiter = new InMemoryRateLimiter(defaultConfig);

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }

  return '127.0.0.1';
}
