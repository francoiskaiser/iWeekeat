import type { Category, RecipeCategory } from "@/types";
import { CATEGORY_IDS, categoryIcon, categoryLabel } from "@/constants/recipes";

export { categoryLabel };

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

// Noms qu'un foyer a pu donner a ses categories, pour chaque categorie du
// catalogue. Compare sans accents ni majuscules.
const ALIASES: Record<RecipeCategory, string[]> = {
  classiques: ["classiques", "classique", "plats classiques", "traditionnel", "belge"],
  pates: ["pates", "pate"],
  viande: ["viande", "viandes"],
  poisson: ["poisson", "poissons", "poisson et fruits de mer"],
  vegetarien: ["vegetarien", "vegetarienne", "vege", "veggie"],
  soupes: ["soupes", "soupe", "potage", "potages"],
  "riz-cereales": ["riz et cereales", "riz", "cereales"],
  rapides: ["plats rapides", "rapide", "rapides", "express"],
};

/** Categorie du foyer correspondant a une categorie du catalogue, si elle existe. */
export function findPantryCategory(categories: Category[], recipeCategory: RecipeCategory): Category | undefined {
  const names = ALIASES[recipeCategory];
  return categories.find((c) => names.includes(normalize(c.name)));
}

/** Categorie du catalogue dont le nom correspond a celui d'une categorie du foyer. */
export function matchRecipeCategory(pantryCategoryName: string | undefined): RecipeCategory | undefined {
  const name = normalize(pantryCategoryName ?? "");
  for (const [id, names] of Object.entries(ALIASES) as [RecipeCategory, string[]][]) {
    if (names.includes(name)) return id;
  }
  return undefined;
}

/** Devine la categorie du catalogue d'apres le nom d'une categorie du foyer. */
export function guessRecipeCategory(pantryCategoryName: string | undefined): RecipeCategory {
  return matchRecipeCategory(pantryCategoryName) ?? "classiques";
}

/**
 * Couleur et icone d'une categorie du foyer. Une categorie connue prend celles
 * du catalogue ; une autre (« Desserts », « Apero »…) recoit toujours la meme
 * couleur, tiree de son nom, et une icone generique.
 */
export function categoryLook(pantryCategoryName: string | undefined): { key: RecipeCategory; icon: string } {
  const known = matchRecipeCategory(pantryCategoryName);
  if (known) return { key: known, icon: categoryIcon(known) };
  const name = normalize(pantryCategoryName ?? "");
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return { key: CATEGORY_IDS[hash % CATEGORY_IDS.length], icon: "restaurant" };
}
