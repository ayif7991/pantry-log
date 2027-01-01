/**
 * The "pantry code" is what stands in for an account: a short random code
 * that identifies a shared Firestore document. Whoever enters the same code
 * on another device sees and edits the same pantry — no sign-in, but also
 * no real access control beyond "you have to know the code" (same model as
 * a shared Google Doc link). Fine for household inventory data.
 */

const STORAGE_KEY = 'pantry-log-sync-code-v1';
const CODE_LENGTH = 6;

// Excludes 0/O, 1/I/L, and 2/Z — characters that are easy to misread when
// read aloud or copied by hand from one device to another.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXY3456789';

export function generatePantryCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

/** Uppercases and strips whitespace/hyphens, so pasted or hand-typed codes still match. */
export function normalizePantryCode(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]/g, '');
}

export function isValidPantryCode(value: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(value);
}

export function getStoredPantryCode(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredPantryCode(code: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
}

/** The code this device already uses, or a freshly generated (and saved) one. */
export function getOrCreatePantryCode(): string {
  const existing = getStoredPantryCode();
  if (existing && isValidPantryCode(existing)) return existing;

  const code = generatePantryCode();
  setStoredPantryCode(code);
  return code;
}

/** The code carried by an invite link's "#join=CODE", or null if there isn't a valid one. */
export function codeFromInvite(hash: string): string | null {
  const match = hash.match(/^#join=([^&]+)$/);
  const code = match?.[1] ? normalizePantryCode(match[1]) : '';
  return isValidPantryCode(code) ? code : null;
}

/**
 * A link that opens the app already joined to this pantry. The code sits after
 * "#", which browsers don't send to the web server.
 */
export function inviteLink(code: string, base: string = location.origin + location.pathname): string {
  return `${base}#join=${code}`;
}

/**
 * After a switch to another pantry, point an invite address at the new code, so
 * a reload doesn't switch back. Addresses without an invite are left alone.
 */
export function updateInviteAddress(code: string): void {
  const invited = codeFromInvite(location.hash);
  if (invited && invited !== code) history.replaceState(history.state, '', `#join=${code}`);
}
