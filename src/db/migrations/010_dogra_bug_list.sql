-- Dogra Photography bug list (9 Dec 2026)

-- L1: each brand's own payout account (mode MANUAL | RAZORPAYX, encrypted keys).
-- Empty = the server default (PAYOUT_PROVIDER), or MANUAL on a production server
-- where none is set, so no payout is ever marked paid by the mock provider.
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS payout jsonb NOT NULL DEFAULT '{}'::jsonb;

-- L1: who marked a manual UPI payout paid / failed, and the UPI reference (UTR) they typed.
ALTER TABLE redemptions ADD COLUMN IF NOT EXISTS settled_by uuid;
ALTER TABLE redemptions ADD COLUMN IF NOT EXISTS manual_ref text;

-- L6: referral-partner types for local businesses (photographer's wedding planners, venues…).
ALTER TABLE participants DROP CONSTRAINT IF EXISTS participants_type_check;
ALTER TABLE participants ADD CONSTRAINT participants_type_check CHECK (type IN (
  'DEALER','DISTRIBUTOR','RETAILER','MECHANIC','ELECTRICIAN','PLUMBER','CONTRACTOR','PAINTER','CARPENTER',
  'PARTNER','WEDDING_PLANNER','VENUE','DECORATOR','CUSTOMER','OTHER'));
