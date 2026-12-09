import { config } from '../config.js';

/**
 * Bundle rules (Loopdesk, Nov 2026 — "06 Loyvexa Easy Guide, corrected").
 *
 * Every tool does only its own job:
 *   - Calls only through WayneRing, and only when WayneRing is in the client's package.
 *   - WhatsApp / SMS to customers goes out through Regulars (one client = one
 *     WhatsApp number, set up in Regulars Settings). Loyvexa only picks who
 *     gets what (segments, schemes, bot replies).
 *   - Overdue payments / reorders are Korvo's call: Loyvexa only shows them,
 *     and only when Korvo is linked.
 *
 * A brand made by the hub (hub_business_id set) follows these rules. The hub
 * sends the package's tools in the provision call (`tools`), kept in
 * settings.hub.tools. A brand made by hand (demo, old clients) keeps working
 * as before; a super admin can still set settings.packageTools on it.
 */
export const isHubBrand = (tenant) => !!tenant?.hub_business_id;

/** Tools in the client's package (upper-case, e.g. WAYNERING), or null when unknown. */
export function packageTools(tenant) {
  const s = tenant?.settings || {};
  const list = Array.isArray(s.packageTools) ? s.packageTools : Array.isArray(s.hub?.tools) ? s.hub.tools : null;
  return list ? list.map((t) => String(t).toUpperCase()) : null;
}

/** AI calls (console page, AI Manager win-back) only with WayneRing in the package. */
export function hasWayneRing(tenant) {
  const tools = packageTools(tenant);
  if (tools) return tools.includes('WAYNERING');
  return !isHubBrand(tenant); // hub brand without a tool list: no calls
}

/** Korvo tiles (orders, overdue, recovered) only when the brand is linked to Korvo. */
export const korvoLinked = (tenant) => !!tenant?.korvo?.companyCode;

/** Hub brands send WhatsApp through Regulars' number once REGULARS_API_URL + HUB_SECRET are set. */
export function waViaRegulars(tenant) {
  return isHubBrand(tenant) && !!config.regulars.apiUrl && config.hub.secret.length >= 32;
}

/**
 * Korvo can be connected only when it is in the client's package (or already
 * linked). Dogra bug L2 (Dec 2026): a photographer's console showed "Korvo
 * company code + Connect" and "Korvo (Royal) DMS" in the software list.
 * A brand made by hand (no hub) keeps the option, as before.
 */
export function hasKorvo(tenant) {
  if (korvoLinked(tenant)) return true;
  const tools = packageTools(tenant);
  if (tools) return tools.includes('KORVO');
  return !isHubBrand(tenant);
}

/** The client's industry from the hub (PHOTOGRAPHER, MANUFACTURER…), or null. */
export function sectorOf(tenant) {
  const s = tenant?.settings?.sector || tenant?.settings?.hub?.sector;
  return s ? String(s).toUpperCase() : null;
}

/**
 * CHANNEL  = a manufacturer's dealers / mechanics (product QR, Tally invoices, dealer orders).
 * REFERRAL = a local business's referral partners (a photographer's wedding planners,
 *            venues, decorators): points are given by hand per booking referred.
 * settings.programme overrides the guess from the sector.
 */
const REFERRAL_SECTORS = new Set(['PHOTOGRAPHER', 'SALON', 'GYM', 'CLINIC', 'RESTAURANT', 'HOME_SERVICES']);
export function programmeOf(tenant) {
  const p = String(tenant?.settings?.programme || '').toUpperCase();
  if (p === 'CHANNEL' || p === 'REFERRAL') return p;
  return REFERRAL_SECTORS.has(sectorOf(tenant)) ? 'REFERRAL' : 'CHANNEL';
}

/** Words the console uses (Dogra bug L6: no "dealer / mechanic" for a photographer). */
export function labelsFor(tenant) {
  if (programmeOf(tenant) === 'REFERRAL') {
    return {
      programme: 'Referral partner rewards',
      participants: 'Referral partners', participant: 'partner',
      addTitle: 'Add referral partners', addExample: 'Shubh Wedding Planners',
      appLink: 'Partner app link', appLinkHelp: 'Share this link on WhatsApp with your wedding planners, venues and other partners:',
      liability: 'Points not yet cashed out', purchases: null, defaultType: 'PARTNER',
      types: ['PARTNER', 'WEDDING_PLANNER', 'VENUE', 'DECORATOR', 'CUSTOMER', 'OTHER'],
      pointsReasons: ['Booking referred', 'Wedding booking referred', 'Pre-wedding booking referred', 'Bonus'],
    };
  }
  return {
    programme: 'Dealer and mechanic loyalty',
    participants: 'Participants', participant: 'participant',
    addTitle: 'Add dealers / mechanics', addExample: 'Gill Auto Store',
    appLink: 'Mechanic app link', appLinkHelp: 'Share this link on WhatsApp with your dealers and mechanics:',
    liability: 'Points outstanding (liability)', purchases: 'Dealer purchases (30 days)', defaultType: 'DEALER',
    types: ['DEALER', 'DISTRIBUTOR', 'RETAILER', 'MECHANIC', 'ELECTRICIAN', 'PLUMBER', 'CONTRACTOR', 'PAINTER', 'CARPENTER', 'OTHER'],
    pointsReasons: ['Scheme bonus', 'Correction', 'Goodwill'],
  };
}

/** What the console needs to show or hide pages. */
export function bundleInfo(tenant) {
  const programme = programmeOf(tenant);
  const channel = programme === 'CHANNEL';
  return {
    hubBrand: isHubBrand(tenant),
    tools: packageTools(tenant),
    calls: hasWayneRing(tenant),
    korvo: korvoLinked(tenant),
    korvoAvailable: hasKorvo(tenant),
    sector: sectorOf(tenant),
    programme,
    labels: labelsFor(tenant),
    // Dogra bug L5: Tally / DMS connectors, invoices and dealer orders are for a
    // manufacturer's channel only; AI calls only with WayneRing.
    pages: { connectors: channel, invoices: channel, orders: channel, calls: hasWayneRing(tenant) },
    whatsappViaRegulars: waViaRegulars(tenant),
    // Bundle client: the number is set up in Regulars, not on Loyvexa's WhatsApp page.
    whatsappSetupHere: !isHubBrand(tenant),
  };
}
