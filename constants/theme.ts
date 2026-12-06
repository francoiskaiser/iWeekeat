/**
 * Direction artistique « Tablier » : couleurs, polices et categories, en un
 * seul endroit, pour le mode clair et le mode sombre.
 *
 * Contrastes verifies avec la formule WCAG 2 (4,5:1 minimum pour un texte
 * courant). Le plus faible est le bouton plein du mode clair (blanc sur
 * PRIMARY, 4,7:1) ; tous les couples texte/fond de categorie depassent 6,5:1.
 *
 *  - BRAND, l'orange vif d'iWeekeat, sert de surface (carte « Ce soir ») avec
 *    un texte brun fonce (6,5:1), jamais avec du texte blanc (2,6:1).
 *  - PRIMARY porte les boutons pleins, avec du texte blanc, dans les deux
 *    modes : ils restent les memes d'un ecran a l'autre.
 */

export const BRAND = '#FF7A41';
export const PRIMARY = '#C84A12';
export const SUCCESS = '#257A3E';
export const DANGER = '#B42318';
/** Texte pose sur BRAND, dans les deux modes. */
export const ON_BRAND = '#2A1A12';

/** Polices chargees dans app/_layout.tsx. */
export const FONT = {
  display: 'BricolageGrotesque_800ExtraBold',
  displayBold: 'BricolageGrotesque_700Bold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export interface Palette {
  /** Fond de l'ecran. */
  background: string;
  /** Cartes, barre du bas, champs. */
  card: string;
  /** Texte principal. */
  text: string;
  /** Texte secondaire. */
  subText: string;
  /** Filets et bordures. */
  border: string;
  /** Separateurs fins dans une carte. */
  divider: string;
  /** Piste des barres de progression. */
  track: string;
  /** Fond des boutons pleins. */
  primary: string;
  /** Texte et icones poses sur un bouton plein. */
  onPrimary: string;
  /** Texte ou icone orange lisible sur le fond. */
  accentText: string;
  /** Fond doux des boutons-icones et des pastilles. */
  accentSoft: string;
  /** Pilule derriere l'onglet actif, fond de l'avatar. */
  activePill: string;
  /** Texte pose sur activePill. */
  onActivePill: string;
  /** Cases cochees, barre de progression des courses. */
  success: string;
  successText: string;
  danger: string;
  dangerSoft: string;
  placeholder: string;
  /** Texte d'un article deja coche. */
  done: string;
  /** Bordure pointillee d'un jour vide. */
  dashed: string;
}

const LIGHT: Palette = {
  background: '#FFF7F1',
  card: '#FFFFFF',
  text: '#2A1A12',
  subText: '#6E5A4E',
  border: '#F1E2D8',
  divider: '#F6ECE5',
  track: '#F1E2D8',
  primary: PRIMARY,
  onPrimary: '#FFFFFF',
  accentText: '#8F3008',
  accentSoft: '#FFE7D8',
  activePill: '#FFD9C2',
  onActivePill: '#5C1E05',
  success: SUCCESS,
  successText: '#1E6B37',
  danger: DANGER,
  dangerSoft: '#FDE7E4',
  placeholder: '#7E6A5E',
  done: '#7A685D',
  dashed: '#D9A88C',
};

const DARK: Palette = {
  background: '#17110D',
  card: '#241A14',
  text: '#FFF1E8',
  subText: '#CDB8AA',
  border: '#3A2A20',
  divider: '#30221A',
  track: '#3A2A20',
  primary: PRIMARY,
  onPrimary: '#FFFFFF',
  accentText: '#FFA477',
  accentSoft: '#33231A',
  activePill: '#5C2A10',
  onActivePill: '#FFD9C2',
  success: '#5CC27A',
  successText: '#8BE0A2',
  danger: '#FF8A80',
  dangerSoft: '#3D1A16',
  placeholder: '#A8968A',
  done: '#A8968A',
  dashed: '#7A5440',
};

export function palette(isDarkMode: boolean): Palette {
  return isDarkMode ? DARK : LIGHT;
}

/** Couleurs d'une categorie : fond de tuile, texte et icone, et teinte vive
 *  pour la barre d'equilibre du semainier. */
export interface CategoryColors {
  bg: string;
  fg: string;
  strong: string;
}

export type CategoryKey =
  | 'classiques' | 'pates' | 'viande' | 'poisson'
  | 'vegetarien' | 'soupes' | 'riz-cereales' | 'rapides';

const CATEGORY_LIGHT: Record<CategoryKey, CategoryColors> = {
  soupes: { bg: '#FFE2C7', fg: '#6B2C00', strong: '#F2A766' },
  pates: { bg: '#FFF0B3', fg: '#5C4700', strong: '#E9C43B' },
  classiques: { bg: '#EADCFF', fg: '#4A2386', strong: '#A37EE0' },
  vegetarien: { bg: '#D8F3DC', fg: '#1E5E2E', strong: '#5CB874' },
  poisson: { bg: '#D6ECFF', fg: '#0B4A80', strong: '#5AA2E0' },
  viande: { bg: '#FFD9D4', fg: '#8A1C12', strong: '#E8776A' },
  'riz-cereales': { bg: '#F3E8D2', fg: '#6A4A12', strong: '#C9A45E' },
  rapides: { bg: '#CFF1EE', fg: '#0E5B55', strong: '#4FB8AD' },
};

const CATEGORY_DARK: Record<CategoryKey, CategoryColors> = {
  soupes: { bg: '#4A2A12', fg: '#FFC08F', strong: '#F2A766' },
  pates: { bg: '#43380B', fg: '#F7D95C', strong: '#E9C43B' },
  classiques: { bg: '#35224F', fg: '#D2BBFF', strong: '#A37EE0' },
  vegetarien: { bg: '#173A22', fg: '#8BE0A2', strong: '#5CB874' },
  poisson: { bg: '#12344F', fg: '#8CCBFF', strong: '#5AA2E0' },
  viande: { bg: '#4A1C17', fg: '#FF9F94', strong: '#E8776A' },
  'riz-cereales': { bg: '#3B2F17', fg: '#E8C98A', strong: '#C9A45E' },
  rapides: { bg: '#10363A', fg: '#7FDDD3', strong: '#4FB8AD' },
};

export function categoryColors(key: CategoryKey, isDarkMode: boolean): CategoryColors {
  return (isDarkMode ? CATEGORY_DARK : CATEGORY_LIGHT)[key];
}
