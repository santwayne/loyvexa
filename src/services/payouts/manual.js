// Manual payouts (Dogra bug L1, Dec 2026): no payout gateway connected. Approving
// a redemption only marks it "pay by hand": the owner sends the money from their
// own UPI app, then presses "Mark paid" (with the UPI reference) in Redemptions,
// or "Mark failed", which puts the points back in the partner's balance.
export default {
  name: 'manual',
  async pay() {
    return { status: 'PROCESSING', manual: true };
  },
  parseWebhook() {
    return null;
  },
};
