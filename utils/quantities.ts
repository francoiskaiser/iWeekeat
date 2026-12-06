/**
 * Quantites des ingredients : lecture du texte libre des recettes
 * (« 200 g », « 1,2 kg », « 2 gousses », « ½ botte »), addition quand les
 * unites se rejoignent, et affichage lisible dans la liste de courses.
 */

export interface Quantity {
  value: number;
  /** Unite de base : « g », « ml », une unite comptee (« gousse »), ou « » pour un nombre seul. */
  unit: string;
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

/** Unites comptees : forme du texte → forme au singulier. */
const COUNTED: Record<string, string> = {
  gousse: 'gousse', gousses: 'gousse',
  tranche: 'tranche', tranches: 'tranche',
  feuille: 'feuille', feuilles: 'feuille',
  'boîte': 'boîte', 'boîtes': 'boîte', boite: 'boîte', boites: 'boîte',
  botte: 'botte', bottes: 'botte',
  bouquet: 'bouquet', bouquets: 'bouquet',
  branche: 'branche', branches: 'branche',
  morceau: 'morceau', morceaux: 'morceau',
  'pincée': 'pincée', 'pincées': 'pincée',
  dose: 'dose', doses: 'dose',
  sachet: 'sachet', sachets: 'sachet',
  pot: 'pot', pots: 'pot',
  'c. à s.': 'c. à s.', 'c. à c.': 'c. à c.',
};

const PLURAL: Record<string, string> = {
  gousse: 'gousses', tranche: 'tranches', feuille: 'feuilles', 'boîte': 'boîtes', botte: 'bottes',
  bouquet: 'bouquets', branche: 'branches', morceau: 'morceaux', 'pincée': 'pincées', dose: 'doses',
  sachet: 'sachets', pot: 'pots',
};

export function parseQuantity(text: string | undefined): Quantity | null {
  if (!text) return null;
  const t = text.trim().toLowerCase();
  const m = t.match(/^(\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*(.*)$/);
  if (!m) return null;
  const value = FRACTIONS[m[1]] ?? Number(m[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  const rest = m[2].trim();
  switch (rest) {
    case '': return { value, unit: '' };
    case 'g': return { value, unit: 'g' };
    case 'kg': return { value: value * 1000, unit: 'g' };
    case 'ml': return { value, unit: 'ml' };
    case 'cl': return { value: value * 10, unit: 'ml' };
    case 'dl': return { value: value * 100, unit: 'ml' };
    case 'l': return { value: value * 1000, unit: 'ml' };
  }
  const counted = COUNTED[rest];
  return counted ? { value, unit: counted } : null;
}

function formatNumber(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (Math.abs(rounded - 0.5) < 0.001) return '½';
  return String(rounded).replace('.', ',');
}

export function formatQuantity(q: Quantity): string {
  if (q.unit === 'g') return q.value >= 1000 ? `${formatNumber(q.value / 1000)} kg` : `${formatNumber(q.value)} g`;
  if (q.unit === 'ml') {
    if (q.value >= 1000) return `${formatNumber(q.value / 1000)} l`;
    if (q.value % 10 === 0) return `${formatNumber(q.value / 10)} cl`;
    return `${formatNumber(q.value)} ml`;
  }
  if (q.unit === '') return formatNumber(q.value);
  const unit = q.value > 1 && PLURAL[q.unit] ? PLURAL[q.unit] : q.unit;
  return `${formatNumber(q.value)} ${unit}`;
}

/**
 * Additionne des quantites : « 200 g » + « 1 kg » → « 1,2 kg ». Des unites
 * qui ne se rejoignent pas restent cote a cote (« 2 + 1 boîte »), et un
 * texte illisible est repris tel quel. Les quantites absentes sont ignorees.
 */
export function sumQuantities(texts: (string | undefined)[]): string | undefined {
  const totals = new Map<string, number>();
  const raw: string[] = [];
  for (const text of texts) {
    if (!text || !text.trim()) continue;
    const q = parseQuantity(text);
    if (q) totals.set(q.unit, (totals.get(q.unit) ?? 0) + q.value);
    else if (!raw.includes(text.trim())) raw.push(text.trim());
  }
  const parts = [...totals.entries()].map(([unit, value]) => formatQuantity({ value, unit }));
  const all = [...parts, ...raw];
  return all.length ? all.join(' + ') : undefined;
}
