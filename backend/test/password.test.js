import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  isValidNewPassword,
  verifyPassword,
} from '../utils/password.js';

test('password hashing remains compatible with existing SHA-256 records', () => {
  const legacyHash = '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8';

  assert.equal(hashPassword('password'), legacyHash);
  assert.equal(verifyPassword('password', legacyHash), true);
  assert.equal(verifyPassword('incorrect', legacyHash), false);
  assert.equal(verifyPassword('password', 'not-a-valid-hash'), false);
});

test('new passwords must be between 12 and 128 characters', () => {
  assert.equal(isValidNewPassword('12345678901'), false);
  assert.equal(isValidNewPassword('123456789012'), true);
  assert.equal(isValidNewPassword('a'.repeat(128)), true);
  assert.equal(isValidNewPassword('a'.repeat(129)), false);
  assert.equal(isValidNewPassword(null), false);
});
