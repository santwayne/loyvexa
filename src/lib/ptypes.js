/**
 * Participant types. The last five are for referral-partner programmes run by
 * local businesses (Dogra Photography, Dec 2026: wedding planners, venues and
 * decorators who send bookings), next to a manufacturer's dealers / mechanics.
 * Keep in sync with the CHECK in migration 010.
 */
export const CHANNEL_TYPES = ['DEALER', 'DISTRIBUTOR', 'RETAILER', 'MECHANIC', 'ELECTRICIAN', 'PLUMBER', 'CONTRACTOR', 'PAINTER', 'CARPENTER'];
export const REFERRAL_TYPES = ['PARTNER', 'WEDDING_PLANNER', 'VENUE', 'DECORATOR', 'CUSTOMER'];
export const PTYPES = [...CHANNEL_TYPES, ...REFERRAL_TYPES, 'OTHER'];
