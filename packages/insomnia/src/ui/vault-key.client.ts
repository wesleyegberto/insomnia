import * as srp from '@getinsomnia/srp-js';
import type { UserSession } from 'insomnia-data';
import { services } from 'insomnia-data';

import { base64decode, base64encode, saveVaultKeyIfNecessary } from '~/common/utils/vault';

const { generateAES256Key, getRandomHex } = srp;

// Offline-only: there is no account, so local vault keys are stored under a fixed identifier.
export const OFFLINE_VAULT_ACCOUNT_ID = 'offline';

export const saveVaultKey = async (accountId: string, vaultKey: string) => {
  // save encrypted vault key and vault salt to session
  const encryptedVaultKey = await window.main.secretStorage.encryptString(vaultKey);
  await services.userSession.update({ vaultKey: encryptedVaultKey });

  await saveVaultKeyIfNecessary(accountId || OFFLINE_VAULT_ACCOUNT_ID, vaultKey);
};

/**
 * Generates a new vault key locally. The key never leaves this machine: there is no server-side
 * verifier in offline mode, so `create` and `reset` behave the same.
 */
export const createVaultKey = async (_type: 'create' | 'reset' = 'create') => {
  const userSession = await services.userSession.get();
  const { accountId } = userSession;

  const vaultSalt = await getRandomHex();
  const newVaultKey = await generateAES256Key();
  const base64encodedVaultKey = base64encode(JSON.stringify(newVaultKey));

  try {
    // save encrypted vault key and vault salt to session
    await services.userSession.update({ vaultSalt: vaultSalt });
    await saveVaultKey(accountId, base64encodedVaultKey);
    return {
      key: base64encodedVaultKey,
    };
  } catch (error) {
    return { error: error.toString() };
  }
};

/**
 * Offline validation: without a server to run the SRP handshake against, a vault key is accepted
 * when it decodes to an AES JSON Web Key.
 */
export const validateVaultKey = async (_session: UserSession, vaultKey: string, _vaultSalt: string) => {
  const decoded = base64decode(vaultKey, true) as Partial<JsonWebKey> | string;
  if (typeof decoded === 'object' && decoded !== null && decoded.kty === 'oct' && typeof decoded.k === 'string') {
    return vaultKey;
  }
  return false;
};
