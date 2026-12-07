import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readProjectConfig,configSource} from '../scripts/project-config.mjs';
const fixture = `FIREBASE_API_KEY=AIzaExampleKey\nFIREBASE_AUTH_DOMAIN=fresh-example.firebaseapp.com\nFIREBASE_DATABASE_URL=https://fresh-example-default-rtdb.asia-southeast1.firebasedatabase.app/\nFIREBASE_PROJECT_ID=fresh-example\nFIREBASE_MESSAGING_SENDER_ID=123456789\nFIREBASE_APP_ID=1:123456789:web:abc123\nFIREBASE_USE_EMULATORS=false\n`;
function withEnv(body,fn){const dir=mkdtempSync(join(tmpdir(),'rr-env-'));try{const file=join(dir,'.env');writeFileSync(file,body);return fn(file);}finally{rmSync(dir,{recursive:true,force:true});}}
test('fresh env generates only whitelisted public configuration',()=>withEnv(fixture+'PRIVATE_KEY=never-publish-this\n',p=>{const c=readProjectConfig(p);assert.equal(c.firebaseConfig.projectId,'fresh-example');assert.equal(c.firebaseConfig.databaseURL,'https://fresh-example-default-rtdb.asia-southeast1.firebasedatabase.app');assert(!configSource(c).includes('never-publish-this'));}));
test('reject blank or mismatched Firebase configuration',()=>{for(const body of ['',fixture.replace('fresh-example.firebaseapp.com','other-project.firebaseapp.com'),fixture.replace('fresh-example-default-rtdb','other-project-default-rtdb'),fixture.replace('1:123456789:web','1:999:web')])withEnv(body,p=>assert.throws(()=>readProjectConfig(p)));});
test('reject URLs with credentials, paths or queries',()=>{for(const url of ['https://a:b@fresh-example.firebaseio.com','https://fresh-example.firebaseio.com/private','https://fresh-example.firebaseio.com/?x=1'])withEnv(fixture.replace(/FIREBASE_DATABASE_URL=.*/,`FIREBASE_DATABASE_URL=${url}`),p=>assert.throws(()=>readProjectConfig(p)));});
