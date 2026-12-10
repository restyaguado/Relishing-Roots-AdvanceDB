import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sha256Hex,randomToken} from '../js/firebase/hash.js';
test('SHA-256 known vector',async()=>assert.equal(await sha256Hex('abc'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'));
test('random token size and format',()=>{const a=randomToken(),b=randomToken();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);});
