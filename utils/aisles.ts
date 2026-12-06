/**
 * Rayons du magasin, dans l'ordre d'un parcours habituel, et rangement d'un
 * ingredient d'apres son nom. Les regles sont lues dans l'ordre : les plus
 * precises d'abord (« lait de coco » avant « lait », « tomate concassée »
 * avant « tomate »).
 */

export type AisleId =
  | 'fruits-legumes' | 'boulangerie' | 'boucherie' | 'frais'
  | 'epicerie' | 'surgeles' | 'boissons' | 'autres';

export interface Aisle {
  id: AisleId;
  label: string;
  /** Nom d'icone Ionicons. */
  icon: string;
}

export const AISLES: Aisle[] = [
  { id: 'fruits-legumes', label: 'Fruits et légumes', icon: 'leaf' },
  { id: 'boulangerie', label: 'Boulangerie', icon: 'pizza' },
  { id: 'boucherie', label: 'Boucherie et poissonnerie', icon: 'fish' },
  { id: 'frais', label: 'Frais et crèmerie', icon: 'snow' },
  { id: 'epicerie', label: 'Épicerie', icon: 'basket' },
  { id: 'surgeles', label: 'Surgelés', icon: 'cube' },
  { id: 'boissons', label: 'Boissons', icon: 'wine' },
  { id: 'autres', label: 'Autres', icon: 'ellipsis-horizontal' },
];

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').trim();
}

// [debut de mot(s), rayon]. Compare sans accents ni majuscules, au debut d'un mot.
const RULES: [string[], AisleId][] = [
  // Exceptions d'abord : mots qui commencent comme un autre (« laitue » / « lait »).
  [['laitue', 'salade'], 'fruits-legumes'],
  [['vinaigre', 'anchois', 'lait de coco', 'creme de coco', 'concentre de tomate', 'coulis de tomate', 'tomate concassee', 'tomates concassees',
    'tomate pelee', 'tomates pelees', 'sauce tomate', 'compote', 'thon au naturel', 'thon en boite', 'haricot rouge',
    'haricots rouges', 'haricot blanc', 'haricots blancs', 'pois chiche', 'piment en poudre', 'bouillon', 'fumet',
    'noix de muscade', 'pain d epices', 'pate a tartiner', 'pates', 'petites pates', 'mais', 'olive', 'cornichon',
    'herbes de provence', 'ail en poudre', 'oignon frit'], 'epicerie'],
  [['saumon fume', 'truite fumee', 'jambon', 'lardon', 'chorizo', 'bacon', 'salami', 'pate brisee', 'pate feuilletee',
    'pate a pizza', 'pate sablee', 'gnocchi', 'falafel', 'houmous', 'surimi', 'tofu'], 'frais'],
  [['petit pois', 'petits pois', 'surgele', 'glace', 'frites', 'epinards hache'], 'surgeles'],
  [['pain', 'baguette', 'brioche', 'bouchee feuilletee', 'croissant', 'tortilla', 'wrap'], 'boulangerie'],
  [['vin', 'biere', 'jus', 'eau ', 'soda', 'coca', 'cidre', 'champagne', 'limonade'], 'boissons'],
  // Rayons frais.
  [['boeuf', 'veau', 'porc', 'poulet', 'dinde', 'agneau', 'canard', 'lapin', 'steak', 'escalope', 'viande', 'hache',
    'saucisse', 'merguez', 'boudin', 'boulette', 'mini-boulette', 'cote de', 'filet mignon', 'roti', 'blanc de',
    'cuisse', 'cabillaud', 'colin', 'saumon', 'truite', 'poisson', 'moule', 'crevette', 'thon', 'dorade', 'bar ',
    'lieu', 'merlu', 'sole', 'calamar', 'gambas', 'noix de saint', 'epaule'], 'boucherie'],
  [['lait', 'creme', 'beurre', 'fromage', 'emmental', 'gruyere', 'comte', 'cheddar', 'feta', 'mozzarella', 'parmesan',
    'chevre', 'buche de chevre', 'mascarpone', 'ricotta', 'yaourt', 'oeuf', 'skyr', 'raclette', 'reblochon',
    'camembert', 'brie', 'herve', 'boursin'], 'frais'],
  [['ail', 'aubergine', 'avocat', 'basilic', 'brocoli', 'carotte', 'celeri', 'champignon', 'chicon', 'endive',
    'ciboulette', 'citron', 'concombre', 'coriandre', 'courgette', 'echalote', 'epinard', 'pousse', 'gingembre',
    'haricot vert', 'haricots verts', 'laitue', 'salade', 'mache', 'roquette', 'mangue', 'menthe', 'navet', 'oignon',
    'persil', 'poireau', 'pois gourmand', 'poivron', 'pomme de terre', 'pommes de terre', 'patate', 'potiron',
    'courge', 'butternut', 'tomate', 'thym', 'aneth', 'romarin', 'laurier', 'piment', 'pomme', 'poire', 'banane',
    'orange', 'fraise', 'framboise', 'raisin', 'kiwi', 'ananas', 'melon', 'chou', 'radis', 'betterave', 'fenouil',
    'asperge', 'legume', 'fruit', 'bouquet garni', 'citronnelle'], 'fruits-legumes'],
  // Epicerie : le reste des courses seches.
  [['spaghetti', 'tagliatelle', 'penne', 'linguine', 'macaroni', 'lasagne', 'fusilli', 'coquillette', 'nouille',
    'vermicelle', 'riz', 'semoule', 'boulgour', 'quinoa', 'lentille', 'farine', 'sucre', 'cassonade', 'sel', 'poivre',
    'huile', 'vinaigre', 'moutarde', 'mayonnaise', 'ketchup', 'sauce', 'pesto', 'miel', 'sirop', 'chapelure',
    'croutons', 'crouton', 'cumin', 'curry', 'paprika', 'safran', 'cannelle', 'ras el hanout', 'epice', 'levure',
    'chocolat', 'cafe', 'the ', 'noix', 'amande', 'noisette', 'pignon', 'graine', 'sesame', 'tahini', 'conserve',
    'cereales', 'biscuit', 'confiture', 'gelatine', 'fecule', 'maizena'], 'epicerie'],
];

const cache = new Map<string, AisleId>();

export function aisleFor(name: string): AisleId {
  const key = normalize(name);
  const hit = cache.get(key);
  if (hit) return hit;
  const padded = ` ${key.replace(/[^a-z0-9]+/g, ' ')} `;
  let found: AisleId = 'autres';
  for (const [stems, aisle] of RULES) {
    if (stems.some((stem) => padded.includes(` ${normalize(stem).replace(/[^a-z0-9]+/g, ' ').trim()}`))) {
      found = aisle;
      break;
    }
  }
  cache.set(key, found);
  return found;
}
