import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRecipeImage, MAX_IMAGE_URL_LENGTH, compressRecipeImage } from '../js/firebase/images.js';

test('accepts bounded JPEG data and bundled recipe paths', () => {
  assert.equal(isRecipeImage('data:image/jpeg;base64,/9j/2Q=='), true);
  assert.equal(isRecipeImage('/images/recipes/Adobo.jpg'), true);
  assert.equal(isRecipeImage('/images/recipes/Adobo.jpg', false), false);
  assert.equal(isRecipeImage('data:image/jpeg;base64,' + 'A'.repeat(MAX_IMAGE_URL_LENGTH - 25) + '=='), true);
});

test('rejects external, unsafe, invalid and oversized image references', () => {
  for (const value of [null, '', 'javascript:alert(1)', 'https://example.org/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,!!', '/images/recipes/../foo.jpg', 'data:image/jpeg;base64,' + 'A'.repeat(MAX_IMAGE_URL_LENGTH - 22)]) {
    assert.equal(isRecipeImage(value), false);
  }
});

test('rejects wrong file types and excessive input sizes before decoding', async () => {
  await assert.rejects(compressRecipeImage({ type: 'image/svg+xml', size: 20 }), /JPEG/);
  await assert.rejects(compressRecipeImage({ type: 'image/png', size: 5 * 1024 * 1024 + 1 }), /5 MB/);
  await assert.rejects(compressRecipeImage({ type: 'image/png', size: 0 }), /5 MB/);
});

test('enforces exact encoded byte budget and Base64 alignment', () => {
  const prefix = 'data:image/jpeg;base64,';
  assert.equal(isRecipeImage(prefix + 'A'.repeat(87384)), false);
  assert.equal(isRecipeImage(prefix + 'A'.repeat(87383) + '='), false);
  assert.equal(isRecipeImage(prefix + 'A'.repeat(87382) + '=='), true);
  for (const invalid of ['A', 'AAA', 'A===', 'AA=A', '']) assert.equal(isRecipeImage(prefix + invalid), false);
});
