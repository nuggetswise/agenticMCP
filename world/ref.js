// Reference data for the one Ashby and Northfield world. Every value is fictional.
// GS1 identifiers use the GS1 example company prefix 0614141.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gs1Check } from './lib.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BUYER_FX = JSON.parse(readFileSync(join(HERE, 'data', 'buyer-orders.json'), 'utf8'));
/** Ship notices and receiving advice added on 17 November 2026 for the other suppliers' buyer orders that had neither
 *  (scripts/add-buyer-shipments.mjs). Kept apart from the fixture, which stops on 8 November. */
export const BUYER_SHIP = JSON.parse(readFileSync(join(HERE, 'data', 'buyer-shipments.json'), 'utf8'));
/** The carton count the generator writes on other suppliers' ship notices (TD1): quantity ÷ 24, rounded up, as the
 *  original generator did. It is not a pack record and nothing reads it as one: their items carry pack "Each" and no
 *  Case packaging level, and 356 of their 528 ship notices hold a quantity that is not a multiple of 24. */
export const BUYER_CASE_PACK = 24;

const gln = (n) => { const b = '0614141' + String(n).padStart(5, '0'); return b + gs1Check(b); };

/** The quarter: 13 Northfield weeks, Sunday to Saturday. */
export const QUARTER = { start: '2026-09-27', end: '2026-12-26', weeks: 13 };

export const parties = [
  { id: 'NORTHFIELD', name: 'Northfield Retailer', kind: 'Retailer', gln: '0614141000050', isa: 'NORTHFIELD' },
  { id: 'ASHBY', name: 'Ashby Supplier', kind: 'Supplier', gln: '0614141002085', isa: 'ASHBYSUP' },
  // P4 (round plan, 26 November 2026, EDI first): Northfield Marketplace trades with Ashby on its own interchange.
  // Ashby's Supplier ERP sends its stock reads to Trading Grid as an 846 (26 November 2026); Ashby's records only.
  { id: 'TRADINGGRID', name: 'Trading Grid', kind: 'Network', gln: gln(3960), isa: 'OTTRADINGGRID' },
  { id: 'MARKETPLACE', name: 'Northfield Marketplace', kind: 'Marketplace platform', gln: gln(3950), isa: 'NFMARKET' },
  { id: 'KINROSS', name: 'Kinross Logistics', kind: '3PL warehouse', gln: '0614141003006', isa: 'KINROSS' },
  { id: 'LAKELINE', name: 'Lakeline Freight', kind: 'Carrier', gln: gln(3900), isa: 'LAKELINE' },
  { id: 'KANMON', name: 'Kanmon', kind: 'Lender', gln: null, isa: null }, // P27: funds clean invoices by API; no EDI interchange // T1.15: interchange id so it exchanges 204, 214 and 210 with Ashby
  { id: 'BROOKLINE', name: 'Brookline Goods', kind: 'Supplier', gln: '0614141004003', isa: 'BROOKLINE' },
  { id: 'CEDARPINE', name: 'Cedar & Pine Home', kind: 'Supplier', gln: '0614141005000', isa: 'CEDARPINE' },
  // The other suppliers in Northfield's open-order view (Money in Motion). Index matches the order fixtures.
  ...BUYER_FX.sup.slice(1).map((s, i) => ({ id: `SUP${String(i + 1).padStart(2, '0')}`, name: s.n, kind: 'Supplier', gln: gln(6001 + i), isa: `SUP${String(i + 1).padStart(2, '0')}`, category: s.cat, terms: s.terms })),
];
export const buyerSupplierId = (s) => (s === 0 ? 'ASHBY' : `SUP${String(s).padStart(2, '0')}`);

/** One person per side. Every other role is a company or a system. */
export const people = [
  { id: 'priya', name: 'Priya Raman', party_id: 'ASHBY', role: 'Every Ashby role: orders, shipping, receivables, deductions, administration', email: 'priya@ashby.example' },
  { id: 'jordan', name: 'Jordan Ellis', party_id: 'NORTHFIELD', role: 'Every Northfield role: buying, compliance, receiving, payables, claims, supplier programme', email: 'jordan.ellis@northfield.example' },
];

export const locations = [
  { id: 'MKT-CUST', party_id: 'MARKETPLACE', name: 'Marketplace customer', gln: gln(3951), active: 1, note: 'Consumer address held by the marketplace' },
  { id: 'DC2', party_id: 'NORTHFIELD', name: 'Northfield DC 2', gln: '0614141002061', active: 1, note: 'Dock window 06:00 to 14:00' },
  { id: 'DC4', party_id: 'NORTHFIELD', name: 'Northfield DC 4', gln: '0614141002115', active: 1, note: 'Dock window 07:00 to 15:00' },
  { id: 'STORE114', party_id: 'NORTHFIELD', name: 'Northfield Store 114', gln: '0614141002078', active: 1, note: null },
  { id: 'DC1-OLD', party_id: 'NORTHFIELD', name: 'Northfield DC 1 (closed)', gln: '0614141001996', active: 0, note: 'Closed; no longer a valid ship-to' },
  { id: 'ASH-WH1', party_id: 'ASHBY', name: 'Ashby warehouse ASH-WH1', gln: '0614141002122', active: 1, note: 'Ashby’s own warehouse' },
  { id: 'KIN-GRV', party_id: 'KINROSS', name: 'Kinross Groveport', gln: '0614141003013', active: 1, note: '3PL warehouse; code EX-WH1 in programme setup' },
  { id: 'KIN-JOL', party_id: 'KINROSS', name: 'Kinross Joliet', gln: gln(3020), active: 1, note: '3PL warehouse' },
];
export const locByGln = Object.fromEntries(locations.map((l) => [l.gln, l]));
// One master per thing (T1.11): every store in Northfield's product activity and every supplier ship-from point is a
// location row, so documents reference a location rather than a bare number or GLN. Kept out of \`locations\` above,
// which the generator reads, so no existing document changes. Store 114 already exists as STORE114.
export const STORE_NUMBER = { STORE114: '114' };
export const moreLocations = [
  ...[...Array.from({ length: 24 }, (_, i) => 101 + i), ...Array.from({ length: 16 }, (_, i) => 201 + i)].filter((n) => n !== 114).map((n) => ({ id: `STORE${n}`, party_id: 'NORTHFIELD', name: `Northfield Store ${n}`, gln: gln(2200 + n), active: 1, note: null, store_number: String(n) })),
];
/** A ship-from point for each supplier that ships from its own GLN. Its id is the GLN, the value the ship notices carry. */
export const supplierShipPoints = (glns) => glns.map((g) => { const p = Object.values(PARTY_BY_GLN).find((x) => x.gln === g); return { id: g, party_id: p ? p.id : 'UNKNOWN', name: `${p ? p.name : g} shipping point`, gln: g, active: 1, note: 'Supplier ship-from on its ship notices', store_number: null }; });

export const items = [
  { sku: 'ASH-MUG-12', supplier_id: 'ASHBY', description: 'Stoneware mug 12 oz', gtin: '10614141000125', pack: 'Case of 12', case_price: 54.0, northfield_item: '448120', on_northfield_list: 1 },
  { sku: 'ASH-NAP-4', supplier_id: 'ASHBY', description: 'Linen napkin 4-pack', gtin: '10614141000132', pack: 'Case of 24', case_price: 38.4, northfield_item: '448121', on_northfield_list: 1 },
  { sku: 'ASH-HNY-340', supplier_id: 'ASHBY', description: 'Wildflower honey 340 g', gtin: '10614141000149', pack: 'Case of 12', case_price: 46.8, northfield_item: '448122', on_northfield_list: 1 },
  { sku: 'ASH-MUG-16', supplier_id: 'ASHBY', description: 'Stoneware mug 16 oz', gtin: '10614141000170', pack: 'Case of 12', case_price: 58.0, northfield_item: '448190', on_northfield_list: 0 },
  { sku: 'ASH-TRL-09', supplier_id: 'ASHBY', description: 'Trail runner', gtin: '10614141000163', pack: 'Pair', case_price: 38.0, northfield_item: '448130', on_northfield_list: 1 },
  // 1 December 2026 (alignment plan, item thread): the two Marketplace items P4 brings into Wholesale. Item references 00023
  // and 00024 under the GS1 example prefix. They run through the five chapters: Wholesale orders, store activity, Store 114's refill.
  { sku: 'ASH-BWL-4', supplier_id: 'ASHBY', description: 'Stoneware bowl set of 4', gtin: '10614141000231', pack: 'Case of 6', case_price: 72.0, northfield_item: '448150', on_northfield_list: 1 },
  { sku: 'ASH-TBC-1', supplier_id: 'ASHBY', description: 'Linen tablecloth', gtin: '10614141000248', pack: 'Case of 6', case_price: 64.8, northfield_item: '448151', on_northfield_list: 1 },
  { sku: 'AHP-8820', supplier_id: 'ASHBY', description: 'Pour-over coffee maker', gtin: '1061414100018' + gs1Check('1061414100018'), pack: 'Case of 6 required by Northfield', case_price: 72.0, northfield_item: 'NF-44721', on_northfield_list: 1 },
  // P25 (20 November 2026): the shirt Ashby publishes to Northfield in January 2027, after the quarter, so no other
  // prototype's moment sees it. Item references 00019 and 00020 under the GS1 example prefix; check digits computed.
  // The X large (614141000210) is not here: it sits only in Ashby's Supplier ERP item master (world/stages/item-accuracy.js).
  { sku: 'ASH-SHT-M', supplier_id: 'ASHBY', description: 'Shirt, Navy, Medium', gtin: '10614141000194', pack: 'Case of 12', case_price: 180.0, northfield_item: '448140', on_northfield_list: 1 },
  { sku: 'ASH-SHT-L', supplier_id: 'ASHBY', description: 'Shirt, Navy, Large', gtin: '10614141000200', pack: 'Case of 12', case_price: 180.0, northfield_item: '448141', on_northfield_list: 1 },
  { sku: 'BRK-TWL-2', supplier_id: 'BROOKLINE', description: 'Cotton towel 2-pack', gtin: '10614141004017', pack: 'Case of 12', case_price: 41.0, northfield_item: '451010', on_northfield_list: 1 },
  { sku: 'CDP-CND-8', supplier_id: 'CEDARPINE', description: 'Soy candle 8 oz', gtin: '10614141005014', pack: 'Case of 24', case_price: 62.4, northfield_item: '452020', on_northfield_list: 1 },
];
export const ITEM = Object.fromEntries(items.map((i) => [i.sku, i]));
/** Items set up after the start of the history period: version 1 and the first price start on the day Northfield
 *  accepted the item, not on HISTORY_START (P25's shirt, accepted from Ashby's catalogue of 11 January 2027). */
export const ITEM_SETUP = {
  'ASH-SHT-M': { valid_from: '2027-01-11', accepted_at: '2027-01-11T19:00:00.000Z' },
  'ASH-SHT-L': { valid_from: '2027-01-11', accepted_at: '2027-01-11T19:00:00.000Z' },
  // P4's two Marketplace items, accepted with the Wholesale approval at 14:50 ET on 27 September (item thread, 1 December 2026).
  'ASH-BWL-4': { valid_from: '2026-09-27', accepted_at: '2026-09-27T18:50:00.000Z' },
  'ASH-TBC-1': { valid_from: '2026-09-27', accepted_at: '2026-09-27T18:50:00.000Z' },
};
/** Units of the base item in one ordering unit, read from the item's pack text. */
export const unitsPerCase = (pack) => { const m = String(pack).match(/(\d+)/); return m ? Number(m[1]) : 1; };
export const ITEM_BY_NF = Object.fromEntries(items.map((i) => [i.northfield_item, i]));

// ---------- Northfield rule catalogue ----------
// basis: 'public' the requirement and its value appear in a public guide; 'adapted' the pattern is public and the
// value is set for this world; 'invented' no public source was found. Public sources were opened on 12 Nov 2026.
const SRC = {
  amazon: { title: 'Amazon North American Vendor Shipment Preparation and Transportation Manual, 2016 Q2', url: 'https://images-na.ssl-images-amazon.com/images/I/A1CGEzPx85L.pdf', kind: 'Retailer manual' },
  dxl: { title: 'DXL Group Branded and Footwear Vendor Manual, 28 March 2025', url: 'https://images.dxl.com/is/content/CasualMale/PDF/Branded_Vendor_manual_032825.pdf', kind: 'Retailer manual' },
  gordmans: { title: 'Specialty Retailers (Gordmans) Vendor Routing and Compliance Manual, effective 1 March 2018', url: 'https://mimage.opentext.com/alt_content/binary/businessnetwork/gordmans/Gordmans-Guide-2-14-18.pdf', kind: 'Retailer manual' },
  nfm: { title: 'Nebraska Furniture Mart Routing Guide 1.06, April 2024', url: 'https://www.nfm.com/on/demandware.static/-/Library-Sites-NFMSharedLibrary/default/dw5f10b09e/pdfs/vendor/Routing%20Guide.pdf', kind: 'Retailer manual' },
  dsg: { title: 'Summary of the Dick’s Sporting Goods Domestic Vendor Routing and Supply Chain Guide (February 2025)', url: 'https://getproductiv.com/dicks-sporting-goods-compliance', kind: 'Third-party summary' },
  walmart: { title: 'Summary of Walmart supplier compliance and OTIF rules', url: 'https://www.shipcalm.com/blog/walmart-vendor-compliance-guide/', kind: 'Third-party summary' },
  x12: { title: 'ASC X12 004010 data element 324, Purchase Order Number, AN 1/22', url: null, kind: 'Standard' },
  gs1: { title: 'GS1 General Specifications Change Notification 21-342: GTIN-12 and GTIN-13 data structure for retail point of sale', url: 'https://www.gs1.org/docs/barcodes/GSCN_21-342_RetailASP.pdf', kind: 'Standard' },
  gs1prefix: { title: 'GS1 Prefixes: a 12-digit GTIN has an implied leading zero', url: 'https://gs1.org/prefixes', kind: 'Standard' },
  dsw: { title: 'Designer Brands (DSW Canada) Vendor Chargeback Policy, 27 March 2023', url: 'https://images.dsw.ca/is/content/dswca/S2_0_Vendor_Chargeback_Policy_03272023', kind: 'Retailer manual' },
  ulta: { title: 'SPS Commerce: Compliance Tips for New Ulta Beauty Vendors', url: 'https://www.spscommerce.com/community/articles/compliance-tips-for-new-ulta-beauty-vendors', kind: 'Third-party summary' },
  carmack: { title: '49 U.S.C. 14706 (Carmack Amendment): minimum periods for filing claims and bringing suit', url: 'https://www.law.cornell.edu/uscode/text/49/14706', kind: 'Statute' },
};
const pub = (k, says) => ({ ...SRC[k], says });
const R = (id, topic, doc_type, statement, o = {}) => ({ id, owner: o.owner || 'Northfield', implements: null, params: o.params || null, rule_set: 'northfield-2026.2', topic, doc_type, statement, window_hours: o.window ?? null, limit_value: o.limit ?? null, charge_code: o.code ?? null, charge: o.charge ?? null, check: o.check ?? null, source: `Northfield supplier guide 2026.2, rule ${id}`, basis: o.basis || 'invented', public_sources: o.pub || [] });

// Ashby's own policies and agreements (owner Ashby, Ashby agreement). Suppliers publish no policies, so none is Public.
// Mirrored from the EDI Review Pack (registry/catalogue-pack.json), which is the source of truth for rule wording,
// owner, basis and sources. Thresholds the rule runs read sit in params. AP-4.1 holds none: every dispute needs Priya Raman's approval (17 November 2026).
const PACK = JSON.parse(readFileSync(new URL('../registry/catalogue-pack.json', import.meta.url), 'utf8'));
const ASHBY_PARAMS = { 'AP-6.1': { min_weekly_avg: 1 }, 'AP-6.2': { min_weeks_supply: 12, pct_of_median: 50, sell_through_target_low: 40, sell_through_target_high: 80, sell_through_weeks: 4 }, 'AP-6.3': { keep_weeks: 8 }, 'AP-6.4': { carton: 40, avg_weeks: 4 }, 'AM-1': { business_days: 2 }, 'AP-7.2': { hours: 24 }, 'AP-3.4': { hours_left: 2 } };
const ASHBY_RULES = PACK.rules.filter((r) => /^A[PM]-/.test(r.id)).map((r) => ({ id: r.id, owner: r.owner, implements: r.implements.length ? r.implements.join(',') : null, params: ASHBY_PARAMS[r.id] || null, rule_set: r.owner === 'Ashby' ? 'ashby-policy' : 'ashby-agreement', topic: 'policy', doc_type: null, statement: r.statement, window_hours: null, limit_value: null, charge_code: null, charge: null, check: null, source: r.source, basis: r.basis.split(',')[0].toLowerCase(), public_sources: r.links.map((l) => ({ title: l.title, url: l.url, kind: 'Published practice' })) }));

/** Who owns a rule, and which one wins (EDI Review Pack). */
export const PRECEDENCE = 'Industry standards bind both sides. On a Northfield order, Northfield’s rule governs; a signed vendor agreement overrides the guide where it speaks. Ashby’s policy applies where Northfield is silent, and may be stricter than Northfield but never looser. An Ashby agreement with Kinross or the marketplace binds Ashby, but is no defence against a Northfield charge (NF-10.1). Most Ashby rules exist to meet a Northfield rule; the Implements column names it.';

export const rules = [
  R('NF-1.1', 'orders', '850,860', 'The current PO revision is the commitment; a change counts only on an order change'),
  R('NF-1.4', 'acknowledgment', '855', 'Send the order acknowledgment within 24 hours of the purchase order; a missing or late acknowledgment is charged', { window: 24, charge: '$100 per order', basis: 'adapted', pub: [pub('ulta', 'PO acknowledgment (EDI 855) received within 2 business days of the 850; a supplier below 98% compliance is charged $100 per PO at the first tier')] }),
  R('NF-1.7', 'acknowledgment', '855', 'The order acknowledgment carries the transaction totals segment (CTT) with the number of lines; the X12 standard leaves it optional'),
  R('NF-1.5', 'acceptance', '997', 'Northfield returns a technical acknowledgment (997) to an acknowledgment or change response and sends no business acceptance; a quantity change is accepted only on a matching order change'),
  R('NF-1.8', 'application advice', '824', "Application advice (824) error codes in TED01, one per error: QTY quantity above accepted, TTL totals segment missing, IID item not on the item list, LOC ship-to not recognized, CTN carton count differs from cartons listed, TOT total differs from the lines, UOM quantity not in cases, DTE ship date after delivery date, PRC price beyond tolerance of the order price, STO ship-to differs from the current order, PCK units per case differ from the item setup. X12 leaves TED01 codes to each guide; these are this world's own"),
  R('NF-1.6', 'orders', '860,865', 'Change requests go to the buyer, who issues the order change; answer an order change within 24 hours of the latest change', { window: 24 }),
  R('NF-2.1', 'fulfilment', '856', 'No backorders: a short line is cancelled and the shipped quantity reported', { code: 'OT01', charge: '3% of cost of goods, quarterly; months under $1,000 waived', basis: 'public', pub: [pub('walmart', 'In-full misses are charged about 3% of the cost of goods on the affected portion')] }),
  R('NF-2.2', 'fulfilment', '856', 'One PO ships from one location'),
  R('NF-3.2', 'routing', null, 'Collect freight: routing request by 11:00 DC local time, two business days before the ready date', { code: 'RT01', charge: '$150', basis: 'adapted', pub: [pub('dsg', 'Collect shipments are routed at least 2 business days before the ship date'), pub('dxl', 'Routing requested at least 2 full business days before ready-to-ship; less notice is charged incremental freight, minimum $100'), pub('gordmans', 'Routing requests at least 2 days before the cancel date, by 1:00 p.m. Central')] }),
  R('NF-3.3', 'routing', null, 'Northfield returns routing instructions with the carrier and pickup window'),
  R('NF-3.4', 'routing', null, 'Collect readiness is measured at the assigned pickup'),
  R('NF-4.1', 'labels', '856', 'GS1-128 label on every carton; an SSCC is not reused within 18 months', { code: 'LB01', charge: '$150 plus $1 per carton', check: 'sscc_reuse', basis: 'adapted', pub: [pub('amazon', 'An SSCC is not reused for at least 12 months (3.3.2.1.4)'), pub('walmart', 'Label failures: $200 administration fee plus $1 per affected unit')] }),
  R('NF-4.2', 'ship notice', '856', 'Send the ship notice within 1 hour of departure; a corrected ship notice must be received before the shipment reaches the DC; a missing or late ship notice is charged', { window: 1, check: 'asn_timing', charge: '$7.50 per carton, $50 minimum per order', basis: 'public', pub: [pub('dsw', 'Failure to send an electronic ASN, a late ASN or an unusable ASN (856): $7.50 per carton shipped, minimum charge $50 per purchase order'), pub('dsg', 'EDI 856 and 810 within 1 hour of the shipment leaving the facility'), pub('amazon', 'ASN within 30 minutes of the trailer leaving, or 6 hours before the appointment (5.2)'), pub('gordmans', 'A usable ASN no later than release to the carrier, and received before the shipment arrives (p. 12)'), pub('dxl', 'An 856 not received before the shipment reaches the DC is chargeable')] }),
  R('NF-4.3', 'labels', '856', 'SSCC on every carton, reported in the ship notice hierarchy', { check: 'sscc_present', basis: 'public', pub: [pub('amazon', 'Each carton carries a unique SSCC, reported at carton level in the 856 MAN segment (3.3.2.1)'), pub('dsg', 'UCC-128 (SSCC-18) label on every carton shipping to a DC')] }),
  R('NF-4.5', 'ship notice', '856', 'The ship notice matches the shipment carton for carton', { code: 'AS02', charge: '$150 plus $1 per carton', basis: 'adapted', pub: [pub('dxl', 'ASN non-compliance charged $100 per PO plus $1 per carton')] }),
  R('NF-4.7', 'ship notice', '856', 'Ship-to matches the current PO', { code: 'AS03', charge: '$150' }),
  R('NF-4.8', 'ship notice', '856', 'Line numbers match the current PO', { code: 'AS04', charge: '$150' }),
  R('NF-4.9', 'item', '856', 'Units per case match Northfield’s item setup', { charge: '$150 per ship notice' }),
  R('NF-4.10', 'reference', '856,810', 'The PO reference (ship notice PRF01, invoice BIG04) is the Northfield PO number, at most 22 characters', { owner: 'Industry standard', limit: '22 characters', check: 'po_reference', basis: 'public', pub: [pub('x12', 'Element 324 is at most 22 characters, so a longer value fails syntax and is rejected on the 997')] }),
  R('NF-4.11', 'item', '856,810', 'Every item is on Northfield’s item list for the supplier; a substitute needs the buyer’s approval first', { check: 'item_on_list', basis: 'adapted', pub: [pub('dxl', 'Suppliers are 100% UPC marked and give the retailer access to their UPC catalogue; the retailer prefers to receive UPCs from the supplier (pp. 1 to 2)')] }),
  // P25 (20 November 2026): the item check before a ship notice is released, and the item accuracy charge.
  R('NF-4.16', 'item', '856', 'Every ship notice line carries a UPC that the supplier’s catalogue records hold for Northfield, and that UPC is the order line’s item; a ship notice with item errors is charged', { code: 'IA01', charge: '$100 per order plus $1 per carton', check: 'item_in_catalogue', basis: 'adapted', pub: [pub('dxl', 'A ship notice that is incorrect is charged $100 per purchase order plus $1 per carton (p. 3); the ship notice SKU and quantity are what the retailer receives against and verifies the invoice with (p. 2)')] }),
  // P26 (20 November 2026): lot and best-before date on every food carton. The requirement follows grocery retailers'
  // published ship notice guides; the charge is invented.
  R('NF-4.17', 'ship notice', '856', 'Every food carton on a ship notice carries a lot and a best-before date; a ship notice with cartons that carry neither is charged', { code: 'LT01', charge: '$150 per ship notice plus $5 per carton without a lot', check: 'lot_and_date_on_food_cartons' }),
  // P21 (24 November 2026): guide 2026.3 adds the trip ID on every ship notice from Monday 30 November. Invented for
  // Northfield, modelled on a published retailer trip ID notice (world/stages/guide-change.js).
  { ...R('NF-4.18', 'ship notice', '856', 'Every ship notice carries the trip ID in its header from 30 November 2026; a ship notice without it is charged', { code: 'TI01', charge: '$150 per ship notice' }), rule_set: 'northfield-2026.3', source: 'Northfield supplier guide 2026.3, rule NF-4.18' },
  R('GS1-1', 'item', '832,856', 'Every item number has the length and check digit GS1 sets: 12 digits for a UPC, 14 for a case GTIN, the last digit a check digit', { owner: 'Industry standard', check: 'gtin_length_and_check_digit', basis: 'public', pub: [pub('gs1', 'A GTIN-12 is a U.P.C. Company Prefix, an item reference and a check digit, 12 digits in all'), pub('gs1prefix', 'A 12-digit GTIN carries an implied leading zero, so it is 12 digits, not 13')] }),
  R('GS1-2', 'item', '832,856', 'Every item number carries the GS1 company prefix of the company that assigned it', { owner: 'Industry standard', check: 'gtin_company_prefix', basis: 'public', pub: [pub('gs1', 'A GTIN-12 begins with the U.P.C. Company Prefix of the company that issued it')] }),
  R('NF-4.12', 'location', '856', 'The ship-to GLN is an active Northfield location', { check: 'ship_to_active' }),
  R('NF-4.13', 'ship notice', '856', 'The carton count in the ship notice equals the cartons listed under it', { check: 'carton_count' }),
  R('NF-4.14', 'item', '856', 'Quantities are in cases (CA)', { limit: 'CA', check: 'uom_cases' }),
  R('NF-4.15', 'ship notice', '856', 'The ship date is on or before the delivery date', { check: 'ship_before_delivery' }),
  R('NF-5.1', 'receiving', null, 'Full truckloads are shipper load and count, sealed at origin'),
  R('NF-5.2', 'receiving', '861', 'Northfield records the seal number and its condition at arrival'),
  R('NF-5.3', 'receiving', '861', 'On a sealed trailer the receiving count stands unless the supplier proves the carton was loaded with a load scan or a load tally by SSCC; the delivery receipt proves the seal, not the count'),
  R('NF-5.5', 'receiving', '861', 'A receipt changes only through a revised receiving advice; waiving a deduction alone does not change it'),
  R('NF-7.1', 'deductions', '820', 'Deductions are taken on the remittance with a reason code and deduction reference; detail sits in the deduction case'),
  R('NF-7.3', 'deductions', '820', 'Dispute once per deduction, within 60 days of the remittance date, in the deduction case', { window: 60 * 24, params: { days: 60 }, basis: 'adapted', pub: [pub('gordmans', 'Disputes older than 6 months are not reviewed (p. 8)'), pub('walmart', 'Disputes are filed within 15 to 30 days of the deduction')] }),
  R('NF-7.4', 'deductions', null, 'Shortage evidence: bill of lading with seal, proof of delivery, and a load scan or load tally by SSCC'),
  R('NF-7.5', 'deductions', null, 'A dispute without the required evidence is not reviewed', { code: 'ID01', charge: '$150', params: { charge: 150 } }),
  R('NF-7.6', 'deductions', '820', 'A waived deduction is repaid on a later remittance, referencing the original deduction'),
  R('NF-7.8', 'invoice', '810', 'The invoice bills the shipped quantity at the accepted PO price; an invoice that bills more is held', { code: 'IV01', charge: '$100', check: 'invoice_quantity', basis: 'public', pub: [pub('dxl', 'An 810 transmitted with errors is charged $100 per invoice')] }),
  R('NF-7.9', 'invoice', '810', 'Send the invoice within 2 days of shipment; a missing or late invoice is charged', { window: 48, charge: '$100 per invoice', basis: 'adapted', pub: [pub('dxl', 'An 810 transmitted with errors is charged $100 per invoice'), pub('gordmans', '810 within 24 hours of pickup (p. 10)'), pub('dsg', 'EDI 810 within 1 hour of the shipment leaving')] }),
  R('NF-7.10', 'invoice', '810', 'The invoice total equals the sum of its line amounts', { check: 'invoice_total' }),
  R('NF-8.2', 'scorecard', null, 'In full: cases received against cases ordered per PO line, on the PO revision current at shipment; a cancelled remainder counts as not received'),
  R('NF-8.4', 'scorecard', null, 'Targets: prepaid on time 90%, collect ready 98%, in full 95%', { params: { on_time: 0.9, collect_ready: 0.98, in_full: 0.95 }, basis: 'public', pub: [pub('walmart', 'Prepaid suppliers: 90% on time, 95% in full, 98% collect ready')] }),
  R('NF-8.6', 'scorecard', null, 'Measured monthly on a rolling 13-week scorecard; OT01 and OT02 are billed quarterly'),
  R('NF-7.2', 'deductions', null, "Northfield sends no debit memos; supplier corrections travel as a credit memo or corrected invoice"),
  R('NF-7.7', 'deductions', null, "Northfield’s claims reviewer decides each charge in the case; settlement and write-off are the supplier’s own authorities"),
  R('NF-8.1', 'scorecard', null, "On time. Prepaid: DC arrival inside the must-arrive-by window. Collect: freight ready by the assigned pickup"),
  R('NF-8.3', 'scorecard', null, "Counting unit: cases. Score is compliant cases over all cases in the period, counted per order item: a short order item earns credit for the cases received, a late order item earns none, and cases above the order are not counted"),
  R('NF-8.5', 'scorecard', null, "Exclusions: Northfield’s routed carrier late on collect freight; DC refusal or closure; a PO changed after the routing request"),
  R('NF-9.1', 'scorecard', null, "Scorecard published monthly as a file, with definition version, period and counting unit"),
  R('NF-9.3', 'scorecard', null, "The supplier’s plan states the cause, actions with owners and timing, baseline, definition, comparison population, minimum observations and required evidence. Northfield accepts it and keeps it with the scorecard"),
  R('NF-9.4', 'scorecard', null, "Minimum observations: 30 baseline failing PO lines and an equal comparison period on the same DC set"),
  R('NF-10.1', 'claims', null, "Northfield charges the supplier for shortage and compliance, whoever handled the freight"),
  R('NF-10.3', 'claims', null, "The claimant shows good condition at origin, loss or damage at delivery, and the amount"),
  R('NF-3.6', 'routing', null, 'A collect shipment not ready at the assigned pickup is charged RT01', { code: 'RT01', charge: '$150' }),
  R('NF-9.2', 'scorecard', null, 'Below a target two months running: agree a corrective action plan within 30 days'),
  R('NF-10.2', 'claims', null, 'On prepaid freight the supplier files loss or damage claims with its carrier: at least 9 months to file and 2 years to sue', { owner: 'US law', basis: 'public', pub: [pub('carmack', 'A carrier may not set less than 9 months to file a claim or 2 years to bring suit')] }),
  R('SH01', 'charges', '861,820', 'Shortage: invoice cost of each short carton plus $50', { code: 'SH01', charge: 'Carton cost plus $50' }),
  { id: 'KX-945', owner: 'Ashby agreement', implements: null, params: { hours: 48 }, rule_set: 'kinross', topic: 'warehouse', doc_type: '945', statement: "Kinross returns the warehouse shipping advice (945) within 48 hours of Ashby’s warehouse shipping order (940). Agreement between Ashby and its warehouse, Kinross", window_hours: 48, limit_value: null, charge_code: null, charge: null, check: null, source: 'Ashby warehouse agreement with Kinross. Searched; no standard 945 turnaround is published. SPS Commerce, 3PL selection checklist, Sep 2026 (get a written service level; no standard turnaround)', basis: 'invented', public_sources: [] },
  { id: 'KN-1', owner: 'Ashby agreement', implements: null, params: { advance: 1, fee_pct_per_30_days: 1.5, prorated: 'daily', repaid_from: 'Northfield payment' }, rule_set: 'kanmon', topic: 'financing', doc_type: '810', statement: "Kanmon advances 100% of an Ashby invoice to Northfield that is clean: Northfield's receiving advice covers every order item in full, no application advice rejects it and it is not held. The fee is 1.5% per 30 days, prorated by day until Northfield's payment, and the advance and fee are repaid from that payment when it arrives. Agreement between Ashby and Kanmon", window_hours: null, limit_value: null, charge_code: null, charge: '1.5% per 30 days, prorated', check: null, source: 'Ashby invoice financing agreement with Kanmon. Terms set for this world; Kanmon publishes a 2% to 4.5% fee for a 30-day advance repaid by bank debit (SPS Commerce Invoice Financing, powered by Kanmon)', basis: 'invented', public_sources: [] },
  R('NF-7.11', 'invoice', '810', "Invoice line prices within 0.5% of the acknowledged order price are paid without review; beyond that the line is held", { limit: '0.5%', params: { tolerance: 0.005 } }),
  // Adapted 20 November 2026 for Northfield's January chargeback batch (world/stages/compliance.js): the patterns are in
  // public retailer manuals; the charges are set for this world. In force all quarter.
  R('NF-6.1', 'ticketing', null, 'Every selling unit carries a scannable price ticket showing the retail on the order; a carton received without one is re-ticketed at the DC', { code: 'TK01', charge: '$100 per PO plus $1 per carton re-ticketed', basis: 'adapted', pub: [pub('gordmans', 'Merchandise without a scannable UPC is charged non-compliant expense; ticket retail matches the PO retail (pp. 21 to 22)'), pub('dxl', 'Missing price tickets and hang tags are inspection failures (p. 5)')] }),
  R('NF-6.2', 'packing', null, 'A carton holds one PO and one case pack, weighs at most 60 lb and is at most 25.5 in high; a carton outside this is reworked at the DC', { code: 'PK01', charge: '$100 per PO plus $1 per carton reworked', basis: 'adapted', pub: [pub('gordmans', 'Cartons at most 60 lb and 25.5 in high; one PO and one case pack per carton (p. 6)'), pub('dxl', 'Carton non-compliance results in a rework charge (p. 7)')] }),
  R('NF-6.3', 'pallets', null, 'Full loads ship on 40 x 48 in four-way pallets, stretch-wrapped', { code: 'PL01', charge: '$100 per load', basis: 'adapted', pub: [pub('gordmans', 'Loads on 40 x 48 four-way pallets, shrink-wrapped (p. 37)'), pub('dxl', 'Pallet violations are charged back, minimum $100 (p. 31)')] }),
  // P2 (round plan, 26 November 2026): Northfield's Drop-ship requirements, basis invented (no public source opened).
  R('NF-12.1', 'drop-ship setup', null, 'A Drop-ship supplier names its fulfilment origins, returns contact, return-to-vendor address, ship methods, carrier account and who prints labels before approval'),
  R('NF-12.2', 'drop-ship acknowledgment', '855', 'Acknowledge a Drop-ship order within 24 hours', { window: 24 }),
  R('NF-12.3', 'drop-ship ship notice', '856', 'Every Drop-ship ship notice carries the parcel tracking number'),
  R('NF-12.4', 'drop-ship inventory', '846', 'Send inventory advice for Drop-ship items daily'),
  R('NF-12.5', 'drop-ship order status', '870', 'Report a supplier cancellation on an order status with a reason code'),
  R('NF-12.6', 'drop-ship shipment', '856', 'Confirm a Drop-ship shipment within 2 business days of the order'),
  R('NF-11.1', 'rules', null, "A draft rule is published to suppliers only after it is replayed against the quarter's exchanged documents"),
  ...ASHBY_RULES,
];
export const RULE = Object.fromEntries(rules.map((r) => [r.id, r]));

/** Application advice (824) error codes Northfield uses, each tied to one rule. */
// basis 'invented': the code and its wording are this world's own (rule NF-1.8); X12 leaves TED01 codes to each guide.
export const TED = {
  TTL: { rule: 'NF-1.7', cause: 'Transaction totals segment missing', basis: 'invented' },
  IID: { rule: 'NF-4.11', cause: 'Item not on Northfield item list', basis: 'invented' },
  LOC: { rule: 'NF-4.12', cause: 'Ship-to location not recognized', basis: 'invented' },
  CTN: { rule: 'NF-4.13', cause: 'Carton count does not match cartons listed', basis: 'invented' },
  TOT: { rule: 'NF-7.10', cause: 'Invoice total does not match line amounts', basis: 'invented' },
  UOM: { rule: 'NF-4.14', cause: 'Quantity not in cases', basis: 'invented' },
  DTE: { rule: 'NF-4.15', cause: 'Ship date after delivery date', basis: 'invented' },
  QTY: { rule: 'NF-7.8', cause: 'Invoice quantity above accepted quantity', basis: 'invented' },
  PRC: { rule: 'NF-7.11', cause: 'Line price beyond tolerance of the order price', basis: 'invented' },
  STO: { rule: 'NF-4.7', cause: 'Ship-to differs from the current PO', basis: 'invented' },
  PCK: { rule: 'NF-4.9', cause: 'Units per case differ from Northfield item setup', basis: 'invented' },
};
/** 997 syntax error codes (AK3 segment, AK4 element) and how they read. */
export const SYNTAX = {
  'AK3:3': 'Missing required segment', 'AK4:8': 'Invalid date format', 'AK4:5': 'Element longer than allowed', 'AK5:4': 'Segment count does not match',
};

export const docNames = {
  850: 'Purchase order', 855: 'Order acknowledgment', 856: 'Ship notice', 810: 'Invoice', 860: 'Order change',
  865: 'Change acknowledgment', 861: 'Receiving advice', 824: 'Application advice', 997: 'Technical acknowledgment',
  820: 'Remittance advice', 940: 'Warehouse shipping order', 945: 'Warehouse shipping advice', 852: 'Product activity',
};
export const partyByIsa = Object.fromEntries(parties.filter((p) => p.isa).map((p) => [p.isa, p]));
export const PARTY = Object.fromEntries(parties.map((p) => [p.id, p]));
const PARTY_BY_GLN = Object.fromEntries(parties.filter((p) => p.gln).map((p) => [p.gln, p]));

// ---------- Dated values (T1.11) ----------
// A rule, price or item attribute is read as of the date of the document it judges, as ERPNext reads an Item Price
// between Valid From and Valid Upto and SAP reads a condition record between DATAB and DATBI. valid_to is exclusive;
// null means open.
export const HISTORY_START = '2026-03-01';
export const ruleSets = [
  { id: 'northfield-2026.1', owner: 'Northfield', published_at: '2026-02-16', valid_from: HISTORY_START, valid_to: '2026-08-01', note: 'Northfield supplier guide 2026.1. Superseded by 2026.2.' },
  { id: 'northfield-2026.2', owner: 'Northfield', published_at: '2026-07-15', valid_from: '2026-08-01', valid_to: null, note: 'Northfield supplier guide 2026.2, in force for the quarter.' },
  { id: 'northfield-2026.3', owner: 'Northfield', published_at: '2026-11-20', valid_from: '2026-11-30T05:00:00.000Z', valid_to: null, note: 'Northfield supplier guide 2026.3: adds the trip ID on every ship notice (NF-4.18) from 30 November 2026.' },
  { id: 'ashby-policy', owner: 'Ashby', published_at: '2026-02-20', valid_from: HISTORY_START, valid_to: null, note: 'Ashby’s own policies.' },
  { id: 'ashby-agreement', owner: 'Ashby agreement', published_at: '2026-02-20', valid_from: HISTORY_START, valid_to: null, note: 'Agreements Ashby has signed.' },
  { id: 'kinross', owner: 'Ashby agreement', published_at: '2026-02-20', valid_from: HISTORY_START, valid_to: null, note: 'Ashby’s warehouse agreement with Kinross.' },
  { id: 'kanmon', owner: 'Ashby agreement', published_at: '2026-11-02', valid_from: '2026-11-02', valid_to: null, note: 'Ashby’s invoice financing agreement with Kanmon (P27).' },
];
/** Rules that read differently in an earlier rule set. Wording and basis are mirrored in registry/catalogue-pack.json (rule_sets). */
export const earlierVersions = PACK.rule_sets?.flatMap((rs) => rs.changes.map((c) => ({ rule_id: c.id, rule_set: rs.id, statement: c.statement, params: c.params || null, limit_value: c.limit ?? null }))) || [];
