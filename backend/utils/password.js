import crypto from 'node:crypto';

export const hashPassword = (password) =>
  crypto.createHash('sha256').update(password).digest('hex');

export const verifyPassword = (password, passwordHash) => {
  if (typeof passwordHash !== 'string' || !/^[a-f\d]{64}$/i.test(passwordHash)) {
    return false;
  }

  const candidate = Buffer.from(hashPassword(password), 'hex');
  const stored = Buffer.from(passwordHash, 'hex');
  return crypto.timingSafeEqual(candidate, stored);
};

export const isValidNewPassword = (password) =>
  typeof password === 'string' && password.length >= 12 && password.length <= 128;
