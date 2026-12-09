import { config } from '../../config.js';
import { decrypt } from '../../lib/crypto.js';
import mock from './mock.js';
import manual from './manual.js';
import razorpayx from './razorpayx.js';

/**
 * Payout provider contract:
 *   pay({ redemptionId, amountPaise, upiId, name, mobile, creds? }) ->
 *     { status: 'PAID' | 'PROCESSING' | 'FAILED', providerRef?, failureReason?, manual? }
 *   parseWebhook(req, secret?) -> { redemptionId?, providerRef, status, failureReason? } | null
 *
 * PROCESSING means the provider accepted it and will confirm via webhook —
 * or, for `manual`, that the owner pays by hand and marks it paid.
 */
const providers = { mock, manual, razorpayx };
export const PAYOUT_MODES = ['MANUAL', 'RAZORPAYX'];

export function getProvider(name = config.payoutProvider) {
  const p = providers[String(name).toLowerCase()];
  if (!p) throw new Error(`Unknown payout provider: ${name}`);
  return p;
}

/**
 * Which provider pays this brand's redemptions (Dogra bug L1):
 *   1. the brand's own payout account (Settings → Payout account), else
 *   2. the server-wide PAYOUT_PROVIDER when it is a real one, else
 *   3. `manual` on a production server (never the mock, which marks
 *      payouts paid without sending money), `mock` in development.
 */
export function payoutModeFor(tenant, env = process.env) {
  const own = String(tenant?.payout?.mode || '').toLowerCase();
  if (own && providers[own] && own !== 'mock') return own;
  if (config.payoutProvider && config.payoutProvider !== 'mock') return config.payoutProvider;
  return env.NODE_ENV === 'production' ? 'manual' : 'mock';
}

/** The brand's RazorpayX keys (decrypted), or null to use the server's env keys. */
export function razorpayxCreds(tenant) {
  const r = tenant?.payout?.razorpayx;
  if (!r?.keyId || !r?.keySecretEnc || !r?.accountNumber) return null;
  return {
    keyId: r.keyId,
    keySecret: decrypt(r.keySecretEnc),
    accountNumber: r.accountNumber,
    webhookSecret: r.webhookSecretEnc ? decrypt(r.webhookSecretEnc) : '',
  };
}

/** What the console shows about the payout source (no secrets). */
export function payoutView(tenant) {
  const mode = payoutModeFor(tenant);
  const r = tenant?.payout?.razorpayx;
  return {
    mode: mode.toUpperCase(),
    ownAccount: !!tenant?.payout?.mode,
    razorpayx: r?.keyId ? { keyId: r.keyId, account: r.accountNumber ? `••••${String(r.accountNumber).slice(-4)}` : null, webhook: !!r.webhookSecretEnc, connectedAt: r.connectedAt || null } : null,
    webhookUrl: `${config.publicBaseUrl}/api/webhooks/payouts/razorpayx`,
    testMode: mode === 'mock',
  };
}
