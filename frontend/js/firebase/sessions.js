import { ref, get, set, update, onValue, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { auth, db } from './app.js';
import { sha256Hex, randomToken } from './hash.js';
import { sessionIdentity, sessionMatches } from './session-policy.js';
import { AppError } from './errors.js';

const STORAGE_KEY = 'rr.session.rtdb.v1';

const readLocal = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
};
const writeLocal = (value) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { throw new AppError('Browser storage is unavailable. Enable site storage and sign in again.'); }
};
export const clearLocalSession = () => {
  try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('rr.session'); } catch { }
};

export function getCurrentSessionId() {
  const local = readLocal();
  return local && auth.currentUser && local.uid === auth.currentUser.uid ? local.sid : null;
}

const sessionRef = (uid, sid) => ref(db, `sessions/${uid}/${sid}`);

function deviceLabel() {
  const ua = navigator.userAgent || '';
  const browser =
    /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' :
    /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os =
    /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' :
    /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS';
  return `${browser} on ${os}`;
}

export async function ensureSession(user) {
  const {authTime,sid,expiresAtMs}=sessionIdentity((await user.getIdTokenResult()).claims);
  const target=sessionRef(user.uid,sid);
  let local=readLocal();
  if(local?.uid!==user.uid || local.sid!==sid) { local={uid:user.uid,sid,secret:randomToken(32)}; writeLocal(local); }
  const hash=await sha256Hex(local.secret);
  const existing=await get(target);
  if(existing.exists()) {
    if(!sessionMatches(local,user.uid,sid,existing.val(),hash)) return null;
    await update(target,{lastSeenAt:serverTimestamp()}); return sid;
  }
  const result=await runTransaction(target, old=>old===null ? {authTime,tokenHash:hash,device:deviceLabel(),createdAt:serverTimestamp(),lastSeenAt:serverTimestamp(),expiresAt:expiresAtMs,revoked:false} : undefined,{applyLocally:false});
  return result.committed && sessionMatches(local,user.uid,sid,result.snapshot.val(),hash) ? sid : null;
}
export function watchSession(uid,sid,onInvalid,onError) {
  let timer, stopped=false;
  const invalidate=()=>{if(!stopped)onInvalid();};
  const schedule=expiry=>{clearTimeout(timer);const left=expiry-Date.now();if(left<=0)invalidate();else timer=setTimeout(()=>schedule(expiry),Math.min(left,2147483647));};
  const stop=onValue(sessionRef(uid,sid),s=>{const d=s.val();if(!d||d.revoked||d.authTime!==Number(sid.slice(5)))invalidate();else schedule(d.expiresAt);},e=>{if(/permission.denied/i.test(e.code||e.message))invalidate();else onError?.(e);});
  return ()=>{stopped=true;clearTimeout(timer);stop();};
}
export async function endCurrentSession() {
  const user=auth.currentUser;let timer;
  try { if(user) {const {sid}=sessionIdentity((await user.getIdTokenResult()).claims);await Promise.race([update(sessionRef(user.uid,sid),{revoked:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new AppError('Signed out locally. Server session revocation could not be confirmed.')),5000);})]);} }
  finally {clearTimeout(timer);clearLocalSession();}
}
export function watchSessions(uid,onData,onError) {
  return onValue(ref(db,`sessions/${uid}`),s=>{const rows=[];s.forEach(child=>{const d=child.val();if(child.key===`auth_${d.authTime}`&&!d.revoked&&d.expiresAt>Date.now()) rows.push({id:child.key,authTime:d.authTime,device:d.device,revoked:d.revoked,expiresAtMs:d.expiresAt,createdAtMs:d.createdAt,lastSeenAtMs:d.lastSeenAt});});onData(rows.sort((a,b)=>b.lastSeenAtMs-a.lastSeenAtMs));},onError);
}
export const revokeSession=(uid,sid)=>update(sessionRef(uid,sid),{revoked:true});
