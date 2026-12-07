import { initializeApp, applicationDefault, deleteApp } from 'firebase-admin/app';
import {readProjectConfig,verifyTarget} from './project-config.mjs';
const config=readProjectConfig();
verifyTarget(config);
if(config.useEmulators)throw Error('Disable emulator mode for administrator operations.');
export const {projectId,databaseURL}=config.firebaseConfig;
export function liveAdmin(){if(process.env.FIREBASE_DATABASE_EMULATOR_HOST||process.env.FIRESTORE_EMULATOR_HOST||process.env.FIREBASE_AUTH_EMULATOR_HOST)throw Error('Clear emulator environment variables for this administrator operation.');if(process.env.GCLOUD_PROJECT&&process.env.GCLOUD_PROJECT!==projectId)throw Error('Unexpected GCLOUD_PROJECT.');return initializeApp({projectId,databaseURL,credential:applicationDefault()});}
export {deleteApp};
export function confirm(args){return args.includes(`--project=${projectId}`)&&args.includes('--confirm');}
