import type { AppData, Recipe, ShoppingItem } from "@/types";
import { sumQuantities } from "./quantities";
import { generateShoppingList, normalizeIngredientName } from "./helpers";
import { getUpcomingDateKeys } from "./date";

/** Donnees du foyer utiles a la liste de courses. */
type ShoppingData = AppData;

export const isExtraItem = (item: ShoppingItem) => Boolean((item as ShoppingItem & { isExtra?: boolean }).isExtra);

/**
 * Recalcule la partie "cuisine" de la liste d'apres les repas a venir, sans
 * perdre ce que le foyer a deja fait : un article deja coche le reste, les
 * ajouts manuels ("Cote maison") sont gardes tels quels, et ce qui a ete
 * signale comme deja au placard n'est pas rajoute.
 */
export function syncFoodItems<T extends ShoppingData>(prev: T): T {
  const generated = generateShoppingList(prev, getUpcomingDateKeys(prev.weekPlan));
  const generatedKeys = new Set(generated.map((i) => normalizeIngredientName(i.name)));
  // Un ingredient qui n'est plus au menu sort de la memoire "deja au placard" :
  // s'il revient la semaine suivante, il reapparaitra dans la liste.
  const dismissed = (prev.dismissedFood ?? []).filter((k) => generatedKeys.has(k));
  const dismissedSet = new Set(dismissed);

  const previous = new Map(
    prev.shoppingList.filter((i) => !isExtraItem(i)).map((i) => [normalizeIngredientName(i.name), i]),
  );
  const food: ShoppingItem[] = generated
    .filter((i) => !dismissedSet.has(normalizeIngredientName(i.name)))
    .map((i) => {
      const old = previous.get(normalizeIngredientName(i.name));
      return { id: old?.id ?? i.id, name: i.name, checked: old?.checked ?? false, isExtra: false } as ShoppingItem;
    });
  const extras = prev.shoppingList.filter(isExtraItem);

  return { ...prev, shoppingList: [...food, ...extras], dismissedFood: dismissed, shoppingListGenerated: true };
}

/** Apres un changement de menu ou de plat : la liste suit, si elle existe deja. */
export function keepListInSync<T extends ShoppingData>(next: T): T {
  return next.shoppingListGenerated ? syncFoodItems(next) : next;
}

/** Quantite totale et plats concernes, pour un article de la liste. */
export interface FoodDetail {
  quantity?: string;
  dishes: string[];
}

/**
 * Pour chaque ingredient des repas a venir (cle : nom normalise), la quantite
 * totale et les plats qui l'utilisent. Un plat prevu deux fois compte deux
 * fois. La quantite vient de l'ingredient du foyer, sinon de la recette du
 * catalogue dont le plat est issu.
 */
export function foodDetails(
  data: AppData,
  getRecipe: (id: string) => Recipe | undefined,
  reference: Date = new Date(),
): Map<string, FoodDetail> {
  const quantities = new Map<string, (string | undefined)[]>();
  const dishes = new Map<string, string[]>();
  for (const key of getUpcomingDateKeys(data.weekPlan, reference)) {
    for (const plan of data.weekPlan[key] ?? []) {
      const dish = data.dishes.find((d) => d.id === plan.dishId);
      if (!dish) continue;
      const recipe = dish.recipeId ? getRecipe(dish.recipeId) : undefined;
      for (const ing of data.ingredients.filter((i) => i.dishId === dish.id)) {
        const name = normalizeIngredientName(ing.name);
        const fromRecipe = recipe?.ingredients.find((r) => normalizeIngredientName(r.name) === name)?.quantity;
        const list = quantities.get(name) ?? [];
        list.push(ing.quantity ?? fromRecipe);
        quantities.set(name, list);
        const names = dishes.get(name) ?? [];
        if (!names.includes(dish.name)) names.push(dish.name);
        dishes.set(name, names);
      }
    }
  }
  const out = new Map<string, FoodDetail>();
  for (const [name, list] of quantities) out.set(name, { quantity: sumQuantities(list), dishes: dishes.get(name) ?? [] });
  return out;
}
