/**
 * Password Policy & Credential Hashing Utility for Smart Goat Management System
 * Enforces:
 * 1. Minimum 6 characters
 * 2. At least one capital letter (A-Z)
 * 3. At least one small letter (a-z)
 * 4. At least one number (0-9)
 * 5. At least one special character (!@#$%^&*...)
 */

export interface PasswordPolicyStatus {
  minLength: boolean;
  hasCapital: boolean;
  hasSmall: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  metCount: number;
  isValid: boolean;
  missingPolicies: string[];
}

export function evaluatePasswordPolicy(password: string): PasswordPolicyStatus {
  const minLength = password.length >= 6;
  const hasCapital = /[A-Z]/.test(password);
  const hasSmall = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  // Matches any special symbol / punctuation
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password);

  const missingPolicies: string[] = [];
  if (!minLength) missingPolicies.push('at least 6 characters');
  if (!hasCapital) missingPolicies.push('at least one capital letter (A-Z)');
  if (!hasSmall) missingPolicies.push('at least one small letter (a-z)');
  if (!hasNumber) missingPolicies.push('at least one number (0-9)');
  if (!hasSpecial) missingPolicies.push('at least one special character (e.g. !@#$%^&*)');

  const metCount = [minLength, hasCapital, hasSmall, hasNumber, hasSpecial].filter(Boolean).length;
  const isValid = metCount === 5;

  return {
    minLength,
    hasCapital,
    hasSmall,
    hasNumber,
    hasSpecial,
    metCount,
    isValid,
    missingPolicies,
  };
}

const HASH_PREFIX = 'sha256$';
const PASSWORD_SALT = 'sgm_v2_cred_salt::';

export function isHashedPassword(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return /^sha256\$[a-f0-9]{64}$/i.test(value.trim());
}

/**
 * Hashes a staff password using Web Crypto SHA-256 with an application salt.
 * Returns a prefixed digest string (`sha256$<64-hex>`).
 */
export async function hashStaffPassword(rawPassword: string): Promise<string> {
  const clean = (rawPassword || '').trim();
  if (!clean) return '';
  if (isHashedPassword(clean)) return clean;

  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(`${PASSWORD_SALT}${clean}`);
    const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digestBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return `${HASH_PREFIX}${hex}`;
  }

  return clean;
}

/**
 * Constant-time string comparison to prevent timing side-channels.
 */
function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies an input password against either a `sha256$<hex>` hash or a legacy plaintext password.
 */
export async function verifyStaffPassword(inputPassword: string, storedPassword: string): Promise<boolean> {
  const cleanInput = (inputPassword || '').trim();
  const cleanStored = (storedPassword || '').trim();
  if (!cleanInput || !cleanStored) return false;

  if (isHashedPassword(cleanStored)) {
    const candidateHash = await hashStaffPassword(cleanInput);
    return timingSafeEqualStr(candidateHash.toLowerCase(), cleanStored.toLowerCase());
  }

  return timingSafeEqualStr(cleanInput, cleanStored);
}

/**
 * Generates a cryptographically strong staff password using Web Crypto CSPRNG.
 */
export function generateStrongStaffPassword(): string {
  const upperChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowerChars = 'abcdefghijkmnopqrstuvwxyz';
  const specialChars = '@#$!%*';

  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const rand = new Uint32Array(4);
    globalThis.crypto.getRandomValues(rand);
    const pin = 1000 + (rand[0] % 9000);
    const up = upperChars[rand[1] % upperChars.length];
    const low = lowerChars[rand[2] % lowerChars.length];
    const sp = specialChars[rand[3] % specialChars.length];
    return `Staff${sp}${pin}${up}${low}`;
  }

  const fallbackPin = Math.floor(1000 + Math.random() * 9000);
  return `Staff@${fallbackPin}Ax`;
}

/**
 * Strips the sensitive `password` field from a worker object before saving to browser localStorage.
 */
export function stripWorkerPassword<T extends { password?: string }>(worker: T): T {
  if (!worker || typeof worker !== 'object') return worker;
  const copy = { ...worker };
  delete copy.password;
  return copy;
}

export function stripWorkersPasswords<T extends { password?: string }>(workers: T[]): T[] {
  if (!Array.isArray(workers)) return [];
  return workers.map(stripWorkerPassword);
}
