import { getAuth } from 'firebase-admin/auth';
import { getDatabase, ServerValue } from 'firebase-admin/database';
import { liveAdmin, deleteApp } from './admin-target.mjs';

const EMAIL = 'admin@relishing-roots.app';
const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const app = liveAdmin();
try {
  const auth = getAuth(app), db = getDatabase(app);
  let user;
  try { user = await auth.getUserByEmail(EMAIL); console.log('Admin account exists; password left unchanged.'); }
  catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    user = await auth.createUser({ email: EMAIL, password: PASSWORD, displayName: 'admin', emailVerified: true });
    console.log('Admin account created (username: admin).');
  }
  const now = ServerValue.TIMESTAMP;
  const updates = { [`admins/${user.uid}`]: true };
  if (!(await db.ref(`users/${user.uid}`).get()).exists()) {
    updates[`users/${user.uid}`] = { user_ID: user.uid, email: EMAIL, displayName: 'admin', role: 'member', createdAt: now, updatedAt: now, lastLoginAt: now };
    updates[`profiles/${user.uid}`] = { displayName: 'admin', createdAt: now, updatedAt: now };
  }
  await db.ref().update(updates);
  console.log('Administrator role granted.');
} finally {
  await deleteApp(app);
}
