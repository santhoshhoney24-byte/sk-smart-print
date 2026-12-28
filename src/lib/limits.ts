const n = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

/** All abuse limits in one place. Override any of them with environment variables. */
export const LIMITS = {
  // Upload tokens (each file upload needs one)
  uploadTokensPerIpPerHour: n("LIMIT_UPLOADS_PER_IP_HOUR", 20),
  // Print requests
  requestsPerIpPerHour: n("LIMIT_REQUESTS_PER_IP_HOUR", 5),
  requestsPerIpPerDay: n("LIMIT_REQUESTS_PER_IP_DAY", 20),
  requestsPerPhonePerDay: n("LIMIT_REQUESTS_PER_PHONE_DAY", 10),
  bytesPerIpPerDay: n("LIMIT_MB_PER_IP_DAY", 100) * 1024 * 1024,
  // Whole-system caps, so a distributed flood can't fill storage or the DB
  requestsGlobalPerDay: n("LIMIT_REQUESTS_GLOBAL_DAY", 500),
  maxPendingRequests: n("LIMIT_MAX_PENDING", 300),
  // Admin login
  loginPerIpPer15Min: n("LIMIT_LOGIN_PER_IP_15MIN", 8),
  loginGlobalPer15Min: n("LIMIT_LOGIN_GLOBAL_15MIN", 60),
  // Public status endpoint
  statusPerIpPerMinute: 120,
  maxJsonBodyBytes: 20 * 1024,
};

export const HOUR = 3600;
export const DAY = 86400;
