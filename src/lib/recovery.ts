const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_PREFIX = 'IUF';
const GROUP_COUNT = 4;
const GROUP_LEN = 4;

/**
 * Generates a high-entropy (80-bit) unambiguous one-time recovery code:
 * e.g. IUF-7K9P-M3QX-R8TW-N2VH
 */
export function generateRecoveryCode(): string {
  const totalChars = GROUP_COUNT * GROUP_LEN;
  const bytes = new Uint8Array(totalChars);
  crypto.getRandomValues(bytes);

  const groups: string[] = [];
  for (let g = 0; g < GROUP_COUNT; g++) {
    let chunk = '';
    for (let i = 0; i < GROUP_LEN; i++) {
      chunk += RECOVERY_ALPHABET[bytes[g * GROUP_LEN + i] % RECOVERY_ALPHABET.length];
    }
    groups.push(chunk);
  }
  return `${CODE_PREFIX}-${groups.join('-')}`;
}

/**
 * Normalizes user input so spaces, hyphens, or lowercase letters still match reliably.
 */
export function normalizeRecoveryCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned;
}

/**
 * Creates a safe masked hint (never exposes the full secret code in Firestore).
 */
export function maskRecoveryCode(code: string, noteLabel?: string): string {
  const normalized = normalizeRecoveryCode(code);
  const last4 = normalized.slice(-4) || 'XXXX';
  const trimmedNote = (noteLabel ?? '').trim().slice(0, 50);
  return trimmedNote ? `${trimmedNote} (••••-${last4})` : `কোড (••••-${last4})`;
}

/**
 * Computes lowercase SHA-256 hex digest (64 chars) of the normalized code.
 */
export async function hashRecoveryCode(rawCode: string): Promise<string> {
  const normalized = normalizeRecoveryCode(rawCode);
  if (normalized.length < 16) {
    throw new Error('INVALID_RECOVERY_CODE_LENGTH');
  }
  const encoded = new TextEncoder().encode(`ittehadul-ulama-recovery-v1:${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
