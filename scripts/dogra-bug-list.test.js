// Dogra Photography bug list — Loyvexa (9 Dec 2026). No database needed.
//   node --test scripts/dogra-bug-list.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundleInfo, hasKorvo, programmeOf } from '../src/services/bundle.js';
import { payoutModeFor, payoutView, getProvider } from '../src/services/payouts/index.js';
import { PTYPES } from '../src/lib/ptypes.js';

const photographer = { hub_business_id: 'biz_dogra', settings: { hub: { tools: ['GMB', 'VIDEO', 'LOYVEXA', 'WAYNE_ADS'], sector: 'PHOTOGRAPHER' } } };
const manufacturer = { hub_business_id: 'biz_dap', settings: { hub: { tools: ['LOYVEXA', 'KORVO', 'WAYNERING'], sector: 'MANUFACTURER' } } };
const byHand = { hub_business_id: null, settings: {} };

test('L1: production never pays through the mock — manual unless a payout account is connected', () => {
  assert.equal(payoutModeFor(photographer, { NODE_ENV: 'production' }), 'manual');
  assert.equal(payoutModeFor(photographer, { NODE_ENV: 'development' }), 'mock');
  assert.equal(payoutModeFor({ ...photographer, payout: { mode: 'RAZORPAYX' } }, { NODE_ENV: 'production' }), 'razorpayx');
  assert.equal(payoutModeFor({ ...photographer, payout: { mode: 'MANUAL' } }, { NODE_ENV: 'development' }), 'manual');
  assert.equal(payoutModeFor({ payout: { mode: 'mock' } }, { NODE_ENV: 'production' }), 'manual', 'a brand cannot pick the mock');
});

test('L1: manual provider leaves the payout for the owner to mark paid', async () => {
  const out = await getProvider('manual').pay({ redemptionId: 'r1', amountPaise: 50000, upiId: 'a@upi' });
  assert.equal(out.status, 'PROCESSING');
  assert.equal(out.manual, true);
  assert.equal(getProvider('manual').parseWebhook({ body: { redemptionId: 'r1', status: 'FAILED' } }), null, 'no webhook can settle a manual payout');
});

test('L1: the console view never carries payout secrets', () => {
  const v = payoutView({ payout: { mode: 'RAZORPAYX', razorpayx: { keyId: 'rzp_live_abc', keySecretEnc: 'v1:xx', accountNumber: '2323230012345678', webhookSecretEnc: 'v1:yy' } } });
  assert.equal(v.mode, 'RAZORPAYX');
  assert.equal(v.razorpayx.account, '••••5678');
  assert.ok(!JSON.stringify(v).includes('v1:'));
});

test('L1: RazorpayX webhook without a secret is never trusted', () => {
  delete process.env.RAZORPAYX_WEBHOOK_SECRET;
  const evt = getProvider('razorpayx').parseWebhook({ headers: { 'x-razorpay-signature': 'x' }, rawBody: '{}', body: { payload: { payout: { entity: { status: 'reversed', reference_id: 'r1' } } } } });
  assert.equal(evt, null);
});

test('L2 + L5: a photographer gets no Korvo, connectors, invoices, orders or calls', () => {
  assert.equal(hasKorvo(photographer), false);
  const b = bundleInfo(photographer);
  assert.equal(b.korvoAvailable, false);
  assert.deepEqual(b.pages, { connectors: false, invoices: false, orders: false, calls: false });
  assert.equal(b.programme, 'REFERRAL');
  // A manufacturer with Korvo + WayneRing keeps everything; a brand made by hand too.
  assert.deepEqual(bundleInfo(manufacturer).pages, { connectors: true, invoices: true, orders: true, calls: true });
  assert.equal(hasKorvo(manufacturer), true);
  assert.equal(hasKorvo(byHand), true);
  assert.equal(programmeOf(byHand), 'CHANNEL');
});

test('L6: referral-partner words and types for a photographer', () => {
  const l = bundleInfo(photographer).labels;
  assert.equal(l.participants, 'Referral partners');
  assert.ok(l.types.includes('WEDDING_PLANNER') && l.types.includes('VENUE'));
  assert.ok(!l.types.includes('MECHANIC'));
  assert.equal(l.purchases, null);
  assert.ok(PTYPES.includes('WEDDING_PLANNER'));
  assert.equal(bundleInfo(manufacturer).labels.addTitle, 'Add dealers / mechanics');
  const sql = readFileSync(new URL('../src/db/migrations/010_dogra_bug_list.sql', import.meta.url), 'utf8');
  for (const t of PTYPES) assert.ok(sql.includes(`'${t}'`), `migration allows ${t}`);
});

test('bug 4: the Switch tool menu can be limited to the package', () => {
  const js = readFileSync(new URL('../public/admin/loopdesk-header.js', import.meta.url), 'utf8');
  assert.match(js, /setTools: function \(tools\)/);
  const admin = readFileSync(new URL('../public/admin/admin.js', import.meta.url), 'utf8');
  assert.match(admin, /LoopdeskHeader\.setTools\(bundle\.tools\)/);
});
