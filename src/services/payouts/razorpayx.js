import crypto from 'node:crypto';

/**
 * RazorpayX Payouts (UPI). Needs a RazorpayX current account (or RazorpayX Lite) + KYC.
 * Flow: create Contact -> create Fund Account (vpa) -> create Payout (mode UPI).
 * Final status arrives on webhook (payout.processed / payout.reversed / payout.failed).
 *
 * Keys: each brand's own (Settings → Payout account, Dogra bug L1), or the
 * server's env RAZORPAYX_KEY_ID, RAZORPAYX_KEY_SECRET, RAZORPAYX_ACCOUNT_NUMBER,
 * RAZORPAYX_WEBHOOK_SECRET. Verify fields against current RazorpayX docs before going live.
 */
const BASE = 'https://api.razorpay.com/v1';

const envCreds = () => ({
  keyId: process.env.RAZORPAYX_KEY_ID, keySecret: process.env.RAZORPAYX_KEY_SECRET,
  accountNumber: process.env.RAZORPAYX_ACCOUNT_NUMBER, webhookSecret: process.env.RAZORPAYX_WEBHOOK_SECRET || '',
});

async function call(creds, method, path, body) {
  const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...(body?.reference_id ? { 'X-Payout-Idempotency': body.reference_id } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.description || `RazorpayX ${res.status}`);
  return json;
}

/**
 * Balance of the payout account (GET /v1/banking_balances), in paise.
 * Also checks that the keys work. Throws with RazorpayX's message when they don't.
 */
export async function fetchBalance(creds = envCreds()) {
  const json = await call(creds, 'GET', '/banking_balances');
  const items = Array.isArray(json?.items) ? json.items : [];
  const acc = items.find((i) => String(i.account_number) === String(creds.accountNumber)) || null;
  return {
    found: !!acc,
    balancePaise: acc ? Number(acc.available_amount ?? acc.amount ?? 0) : null,
    accounts: items.map((i) => `••••${String(i.account_number).slice(-4)}`),
  };
}

export default {
  name: 'razorpayx',
  fetchBalance,
  async pay({ redemptionId, amountPaise, upiId, name, mobile, creds }) {
    const c = creds || envCreds();
    try {
      const contact = await call(c, 'POST', '/contacts', { name: name || 'Participant', contact: mobile, type: 'vendor', reference_id: `c-${mobile}` });
      const fa = await call(c, 'POST', '/fund_accounts', { contact_id: contact.id, account_type: 'vpa', vpa: { address: upiId } });
      const payout = await call(c, 'POST', '/payouts', {
        account_number: c.accountNumber,
        fund_account_id: fa.id, amount: amountPaise, currency: 'INR', mode: 'UPI',
        purpose: 'cashback', queue_if_low_balance: true, reference_id: redemptionId,
        narration: 'Loyalty reward',
      });
      const status = payout.status === 'processed' ? 'PAID' : ['failed', 'rejected', 'reversed', 'cancelled'].includes(payout.status) ? 'FAILED' : 'PROCESSING';
      return { status, providerRef: payout.id, failureReason: payout.failure_reason || undefined };
    } catch (e) {
      return { status: 'FAILED', failureReason: e.message };
    }
  },
  /** `secret`: the brand's webhook secret; falls back to RAZORPAYX_WEBHOOK_SECRET. */
  parseWebhook(req, secret) {
    const key = secret || process.env.RAZORPAYX_WEBHOOK_SECRET || '';
    if (!key) return null; // no secret set: never trust an unsigned status
    const sig = req.headers['x-razorpay-signature'];
    const expected = crypto.createHmac('sha256', key).update(req.rawBody || '').digest('hex');
    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const p = req.body?.payload?.payout?.entity;
    if (!p) return null;
    const map = { processed: 'PAID', reversed: 'FAILED', failed: 'FAILED', rejected: 'FAILED', cancelled: 'FAILED' };
    if (!map[p.status]) return null;
    return { redemptionId: p.reference_id, providerRef: p.id, status: map[p.status], failureReason: p.failure_reason };
  },
};
