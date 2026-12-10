export const SESSION_DAYS = 29;
export const BOOTSTRAP_SECONDS = 300;
export function sessionIdentity(claims) {
  const authTime = claims?.auth_time;
  if (!Number.isSafeInteger(authTime) || authTime <= 0) throw new Error('Invalid authentication time. Sign in again.');
  return { authTime, sid: `auth_${authTime}`, expiresAtMs: (authTime + SESSION_DAYS * 86400) * 1000 };
}
export function sessionMatches(local, uid, sid, data, hash, now = Date.now()) {
  return Boolean(local && local.uid === uid && local.sid === sid && data &&
    data.authTime === Number(sid.slice(5)) && data.revoked === false &&
    Number(data.expiresAt) > now && data.tokenHash === hash);
}
