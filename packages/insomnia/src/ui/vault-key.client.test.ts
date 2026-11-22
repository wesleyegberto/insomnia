import type { UserSession } from 'insomnia-data';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@getinsomnia/srp-js', () => ({ generateAES256Key: vi.fn(), getRandomHex: vi.fn() }));

import { base64encode } from '~/common/utils/vault';

import { validateVaultKey } from './vault-key.client';

const session = { id: '', accountId: '' } as UserSession;

describe('validateVaultKey (offline)', () => {
  it('accepts a base64-encoded AES JSON Web Key', async () => {
    const vaultKey = base64encode(JSON.stringify({ kty: 'oct', k: 'c2VjcmV0', alg: 'A256GCM', ext: true }));

    await expect(validateVaultKey(session, vaultKey, 'salt')).resolves.toBe(vaultKey);
  });

  it('rejects a JSON Web Key that is not a symmetric key', async () => {
    const vaultKey = base64encode(JSON.stringify({ kty: 'RSA', n: 'abc', e: 'AQAB' }));

    await expect(validateVaultKey(session, vaultKey, 'salt')).resolves.toBe(false);
  });

  it('rejects a value that is not base64-encoded JSON', async () => {
    await expect(validateVaultKey(session, 'not-a-vault-key', 'salt')).resolves.toBe(false);
  });

  it('rejects base64 that does not decode to an object', async () => {
    await expect(validateVaultKey(session, base64encode('"just a string"'), 'salt')).resolves.toBe(false);
  });
});
