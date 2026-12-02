import { randomBytes } from 'crypto';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SPECIAL = '@#$%&*!';
const ALL = `${UPPER}${LOWER}${DIGITS}${SPECIAL}`;

/**
 * Generates a readable 12-character strong password containing upper, lower, digit, and special chars.
 */
export function generateStrongPassword(length = 12): string {
  const bytes = randomBytes(length);
  const chars = [
    UPPER[bytes[0] % UPPER.length],
    LOWER[bytes[1] % LOWER.length],
    DIGITS[bytes[2] % DIGITS.length],
    SPECIAL[bytes[3] % SPECIAL.length],
  ];

  for (let i = 4; i < length; i += 1) {
    chars.push(ALL[bytes[i] % ALL.length]);
  }

  // Fisher-Yates deterministic shuffle via randomBytes
  const shuffleBytes = randomBytes(chars.length);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}
