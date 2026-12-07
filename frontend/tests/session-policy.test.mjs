import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionIdentity, sessionMatches } from '../js/firebase/session-policy.js';
const time = 1700000000;
const identity = sessionIdentity({ auth_time: time });
const local = { uid: 'alice', sid: identity.sid, secret: 'local-only' };
const session = { authTime: time, revoked: false, expiresAt: identity.expiresAtMs, tokenHash: 'hash' };
const match = (value = session, record = local, hash = 'hash', now = time * 1000) => sessionMatches(record, 'alice', identity.sid, value, hash, now);
test('session ID remains stable across token refresh and changes on fresh sign-in', () => {
  assert.equal(identity.sid, `auth_${time}`);
  assert.deepEqual(sessionIdentity({ auth_time: time, iat: time + 3600 }), identity);
  assert.notEqual(sessionIdentity({ auth_time: time + 1 }).sid, identity.sid);
  assert.equal(identity.expiresAtMs, (time + 29 * 86400) * 1000);
});
test('malformed authentication timestamps fail closed', () => {
  for (const auth_time of [null, undefined, 0, -1, 1.1, '1700000000', Infinity]) assert.throws(() => sessionIdentity({ auth_time }));
});
test('valid session requires matching UID, login, hash and expiry', () => {
  assert.equal(match(), true);
  assert.equal(match(null), false);
  assert.equal(match({ ...session, revoked: true }), false);
  assert.equal(match({ ...session, authTime: time + 1 }), false);
  assert.equal(match(session, { ...local, uid: 'bob' }), false);
  assert.equal(match(session, { ...local, sid: 'auth_123' }), false);
  assert.equal(match(session, local, 'different'), false);
  assert.equal(match(session, local, 'hash', identity.expiresAtMs), false);
});
