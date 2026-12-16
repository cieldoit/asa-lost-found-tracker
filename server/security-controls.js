const crypto = require('crypto');
function limitRequests(scope, max, minutes) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, entry] of buckets) if (entry.until <= now) buckets.delete(key);
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = buckets.get(key);
    if (!entry) {
      if (buckets.size >= 10000) return res.status(429).json({ error: 'Please try again later.' });
      entry = { count: 0, until: now + minutes * 60000 }; buckets.set(key, entry);
    }
    if (++entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please try again later.', code: scope.toUpperCase() + '_LIMIT' });
    }
    next();
  };
}
function otpDigest(email, code) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required.');
  return crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(email).toLowerCase() + ':' + code).digest('hex');
}
function matchesOtp(email, code, digest) {
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) return false;
  return crypto.timingSafeEqual(Buffer.from(otpDigest(email, code), 'hex'), Buffer.from(digest, 'hex'));
}
module.exports = { limitRequests, otpDigest, matchesOtp };
