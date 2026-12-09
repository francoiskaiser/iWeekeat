import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AppModal } from '@/components/AppModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/context/AppContext';
import { useRecipes } from '@/context/RecipesContext';
import { useThemeColors } from '@/hooks/useThemeColors';
import { RECIPE_CATEGORIES, categoryIcon } from '@/constants/recipes';
import { FONT } from '@/constants/theme';
import { toDateKey } from '@/utils/date';
import type { Dish, Recipe, RecipeCategory } from '@/types';

/** Nombre de plats recents proposes en haut de la feuille. */
const RECENT_COUNT = 8;

interface Props {
  visible: boolean;
  /** Jour vise ("YYYY-MM-DD"). */
  dateKey: string | null;
  /** Libelle du jour, ex. « lundi 7 ». */
  dayLabel: string;
  /** Repas a remplacer ; absent pour un ajout. */
  replaceIndex?: number | null;
  onClose: () => void;
}

type Tab = 'mine' | 'catalog';

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/**
 * Feuille de choix d'un repas : recherche, plats recents, favoris, plats du
 * foyer par categorie et catalogue. Un toucher sur un plat le prevoit.
 */
export function DishPicker({ visible, dateKey, dayLabel, replaceIndex, onClose }: Props) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data, addDayPlan, planRecipe, removeDayPlan } = useApp();
  const { recipes, ensureLoaded } = useRecipes();

  const [tab, setTab] = useState<Tab>('mine');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [recipeCategory, setRecipeCategory] = useState<RecipeCategory | null>(null);

  // Chaque ouverture repart d'une feuille propre.
  useEffect(() => {
    if (!visible) return;
    setQuery(''); setCategoryId(null); setRecipeCategory(null);
    setTab(data.dishes.length === 0 ? 'catalog' : 'mine');
    ensureLoaded();
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const replacing = replaceIndex !== null && replaceIndex !== undefined;
  const currentDishId = dateKey && replacing ? data.weekPlan[dateKey]?.[replaceIndex]?.dishId : undefined;
  const q = normalize(query);

  const categoryName = (id: string) => data.categories.find((cat) => cat.id === id)?.name;

  // Les plats prevus le plus recemment, du plus proche au plus ancien.
  const recents = useMemo(() => {
    const todayKey = toDateKey(new Date());
    const seen = new Set<string>();
    const out: Dish[] = [];
    for (const key of Object.keys(data.weekPlan).filter((k) => k < todayKey).sort().reverse()) {
      for (const plan of data.weekPlan[key] ?? []) {
        if (seen.has(plan.dishId)) continue;
        seen.add(plan.dishId);
        const dish = data.dishes.find((d) => d.id === plan.dishId);
        if (dish) out.push(dish);
      }
      if (out.length >= RECENT_COUNT) break;
    }
    return out.slice(0, RECENT_COUNT);
  }, [data.weekPlan, data.dishes]);

  const favoriteIds = useMemo(() => new Set(data.favoriteRecipeIds ?? []), [data.favoriteRecipeIds]);
  const favoriteDishes = useMemo(
    () => data.dishes.filter((d) => d.recipeId && favoriteIds.has(d.recipeId)),
    [data.dishes, favoriteIds],
  );

  const myDishes = useMemo(() => data.dishes
    .filter((d) => !categoryId || d.categoryId === categoryId)
    .filter((d) => !q || normalize(d.name).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  [data.dishes, categoryId, q]);

  const inPantry = useMemo(() => new Set(data.dishes.map((d) => d.recipeId).filter(Boolean)), [data.dishes]);
  const catalog = useMemo(() => recipes
    .filter((r) => !r.hidden)
    .filter((r) => !recipeCategory || r.category === recipeCategory)
    .filter((r) => !q || normalize(r.title).includes(q))
    .sort((a, b) => Number(favoriteIds.has(b.id)) - Number(favoriteIds.has(a.id)) || a.title.localeCompare(b.title, 'fr')),
  [recipes, recipeCategory, q, favoriteIds]);

  const pickDish = (dish: Dish) => {
    if (!dateKey) return;
    addDayPlan(dateKey, { categoryId: dish.categoryId, dishId: dish.id }, replacing ? replaceIndex : undefined);
    onClose();
  };

  const pickRecipe = (recipe: Recipe) => {
    if (!dateKey) return;
    planRecipe(dateKey, recipe, replacing ? replaceIndex : undefined);
    onClose();
  };

  const removeMeal = () => {
    if (!dateKey || !replacing) return;
    removeDayPlan(dateKey, replaceIndex);
    onClose();
  };

  const dishRow = (dish: Dish, index: number) => {
    const look = c.forCategoryName(categoryName(dish.categoryId));
    const ingredientCount = data.ingredients.filter((i) => i.dishId === dish.id).length;
    const current = dish.id === currentDishId;
    return (
      <TouchableOpacity
        key={dish.id}
        style={[styles.row, { borderTopColor: c.divider }, index === 0 && { borderTopWidth: 0 }]}
        onPress={() => pickDish(dish)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Prévoir ${dish.name}`}
      >
        <View style={[styles.rowIcon, { backgroundColor: look.bg }]}>
          <Ionicons name={look.icon as any} size={20} color={look.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{dish.name}</Text>
          <Text style={[styles.rowSub, { color: c.subText }]} numberOfLines={1}>
            {categoryName(dish.categoryId) ?? 'Sans catégorie'} · {ingredientCount} ingrédient{ingredientCount > 1 ? 's' : ''}
          </Text>
        </View>
        {current
          ? <Text style={[styles.currentTag, { color: c.accentText }]}>Actuel</Text>
          : <Ionicons name="add-circle" size={26} color={c.accentText} />}
      </TouchableOpacity>
    );
  };

  const chip = (key: string, label: string, active: boolean, onPress: () => void, colors?: { bg: string; fg: string }) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      style={[
        styles.chip,
        { borderColor: c.border, backgroundColor: c.card },
        colors && { backgroundColor: colors.bg, borderColor: colors.bg },
        active && { backgroundColor: c.text, borderColor: c.text },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, { color: active ? c.background : colors ? colors.fg : c.text }]}>{label}</Text>
    </TouchableOpacity>
  );

  const showShortcuts = tab === 'mine' && !q && !categoryId;

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
      <View style={[styles.sheet, { backgroundColor: c.background, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />

        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.eyebrow, { color: c.accentText }]}>{replacing ? 'Changer le repas' : 'Ajouter un repas'}</Text>
            <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{dayLabel}</Text>
          </View>
          <TouchableOpacity style={[styles.closeBtn, { backgroundColor: c.accentSoft }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer">
            <Ionicons name="close" size={22} color={c.accentText} />
          </TouchableOpacity>
        </View>

        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
          <Ionicons name="search" size={18} color={c.placeholder} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            placeholder={tab === 'mine' ? 'Chercher dans mes plats…' : 'Chercher une recette…'}
            placeholderTextColor={c.placeholder}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            accessibilityLabel="Rechercher"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Effacer la recherche" style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color={c.subText} />
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.segment, { backgroundColor: c.accentSoft }]} accessibilityRole="tablist">
          {([['mine', 'Mes plats'], ['catalog', 'Catalogue']] as const).map(([id, label]) => {
            const active = tab === id;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.segmentBtn, active && { backgroundColor: c.card }]}
                onPress={() => setTab(id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.segmentText, { color: active ? c.text : c.subText }]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {tab === 'mine' && (
            <>
              {showShortcuts && recents.length > 0 && (
                <>
                  <Text style={[styles.sectionLabel, { color: c.subText }]}>RÉCEMMENT</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
                    {recents.map((dish) => {
                      const look = c.forCategoryName(categoryName(dish.categoryId));
                      return (
                        <TouchableOpacity
                          key={dish.id}
                          style={[styles.recentTile, { backgroundColor: look.bg }]}
                          onPress={() => pickDish(dish)}
                          accessibilityRole="button"
                          accessibilityLabel={`Prévoir ${dish.name}`}
                        >
                          <Ionicons name={look.icon as any} size={20} color={look.fg} />
                          <Text style={[styles.recentText, { color: c.text }]} numberOfLines={2}>{dish.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              {showShortcuts && favoriteDishes.length > 0 && (
                <>
                  <Text style={[styles.sectionLabel, { color: c.subText }]}>FAVORIS</Text>
                  <View style={[styles.card, { backgroundColor: c.card }]}>{favoriteDishes.map(dishRow)}</View>
                </>
              )}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {chip('all', 'Tous', categoryId === null, () => setCategoryId(null))}
                {data.categories.map((cat) => chip(
                  cat.id, cat.name, categoryId === cat.id,
                  () => setCategoryId(categoryId === cat.id ? null : cat.id),
                  c.forCategoryName(cat.name),
                ))}
              </ScrollView>

              {myDishes.length > 0 ? (
                <View style={[styles.card, { backgroundColor: c.card }]}>{myDishes.map(dishRow)}</View>
              ) : (
                <View style={styles.empty}>
                  <Text style={[styles.emptyText, { color: c.subText }]}>
                    {data.dishes.length === 0 ? 'Tu n’as pas encore de plats.' : 'Aucun plat ne correspond.'}
                  </Text>
                  <TouchableOpacity onPress={() => setTab('catalog')} accessibilityRole="button" style={styles.linkBtn}>
                    <Text style={[styles.link, { color: c.accentText }]}>Chercher dans le catalogue</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}

          {tab === 'catalog' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {chip('all', 'Toutes', recipeCategory === null, () => setRecipeCategory(null))}
                {RECIPE_CATEGORIES.map((cat) => chip(
                  cat.id, cat.label, recipeCategory === cat.id,
                  () => setRecipeCategory(recipeCategory === cat.id ? null : cat.id),
                  c.forRecipeCategory(cat.id),
                ))}
              </ScrollView>
              {catalog.length > 0 ? (
                <View style={[styles.card, { backgroundColor: c.card }]}>
                  {catalog.map((recipe, index) => {
                    const look = c.forRecipeCategory(recipe.category);
                    return (
                      <TouchableOpacity
                        key={recipe.id}
                        style={[styles.row, { borderTopColor: c.divider }, index === 0 && { borderTopWidth: 0 }]}
                        onPress={() => pickRecipe(recipe)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={`Prévoir ${recipe.title}`}
                      >
                        <View style={[styles.rowIcon, { backgroundColor: look.bg }]}>
                          <Ionicons name={categoryIcon(recipe.category) as any} size={20} color={look.fg} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>{recipe.title}</Text>
                          <Text style={[styles.rowSub, { color: c.subText }]} numberOfLines={1}>
                            {recipe.minutes} min{inPantry.has(recipe.id) ? ' · dans tes plats' : ''}
                          </Text>
                        </View>
                        {favoriteIds.has(recipe.id) && <Ionicons name="heart" size={16} color={c.danger} style={{ marginRight: 4 }} accessibilityLabel="Favori" />}
                        <Ionicons name="add-circle" size={26} color={c.accentText} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.empty}>
                  <Text style={[styles.emptyText, { color: c.subText }]}>Aucune recette ne correspond.</Text>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {replacing && (
          <TouchableOpacity style={[styles.removeBtn, { borderColor: c.dangerSoft }]} onPress={removeMeal} accessibilityRole="button">
            <Ionicons name="trash-outline" size={18} color={c.danger} />
            <Text style={[styles.removeText, { color: c.danger }]}>Retirer ce repas</Text>
          </TouchableOpacity>
        )}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23, 17, 13, 0.5)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  eyebrow: { fontSize: 13, fontFamily: FONT.semibold },
  title: { fontSize: 24, fontFamily: FONT.display, letterSpacing: -0.3 },
  closeBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },

  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 999, borderWidth: 1.5, paddingLeft: 16, paddingRight: 4 },
  searchInput: { flex: 1, fontSize: 15, fontFamily: FONT.regular, height: '100%' },
  clearBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },

  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, marginTop: 10, marginBottom: 4 },
  segmentBtn: { flex: 1, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 14, fontFamily: FONT.bold },

  body: { paddingBottom: 16 },
  sectionLabel: { fontSize: 12, fontFamily: FONT.bold, letterSpacing: 0.8, marginTop: 14, marginBottom: 8, marginLeft: 4 },
  recentRow: { gap: 8, paddingRight: 8 },
  recentTile: { width: 112, minHeight: 84, borderRadius: 20, padding: 12, gap: 6 },
  recentText: { fontSize: 13, fontFamily: FONT.bold, lineHeight: 17 },

  chipsRow: { gap: 8, paddingVertical: 12, paddingRight: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontFamily: FONT.bold },

  card: { borderRadius: 24, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: 1 },
  rowIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontFamily: FONT.bold },
  rowSub: { fontSize: 12, fontFamily: FONT.regular, marginTop: 1 },
  currentTag: { fontSize: 12, fontFamily: FONT.bold },

  empty: { alignItems: 'center', paddingVertical: 24, gap: 4 },
  emptyText: { fontSize: 14, fontFamily: FONT.regular, textAlign: 'center' },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontFamily: FONT.bold },

  removeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 999, borderWidth: 1.5, marginTop: 8 },
  removeText: { fontSize: 15, fontFamily: FONT.bold },
});
