'use strict';

/**
 * Limitation de débit en mémoire (suffisante pour un déploiement mono-instance).
 * Pour un déploiement multi-instances, utiliser Redis (rate-limit-redis).
 */

const buckets = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60 * 1000).unref();

function rateLimit({ windowMs = 60 * 1000, max = 60, keyPrefix = 'global', message } = {}) {
  return function limiter(req, res, next) {
    const identity = req.user ? `user:${req.user.id}` : `ip:${req.ip}`;
    const key = `${keyPrefix}:${identity}`;
    const now = Date.now();
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: message || 'Trop de requêtes. Merci de patienter avant de réessayer.',
        retryAfter
      });
    }

    return next();
  };
}

module.exports = { rateLimit };
