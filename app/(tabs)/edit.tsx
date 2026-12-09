import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, View, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';
import { useApp } from "@/context/AppContext";
import { useRecipes } from "@/context/RecipesContext";
import { useThemeColors } from '@/hooks/useThemeColors';
import { RecipeCatalog } from "@/components/recipes/RecipeCatalog";
import { useBackClose } from "@/hooks/useBackClose";
import { RecipeDetail } from "@/components/recipes/RecipeDetail";
import { RecipeEditor } from "@/components/recipes/RecipeEditor";
import { guessRecipeCategory } from "@/utils/recipeCategories";
import type { RecipeDraft } from "@/utils/recipes";
import type { Recipe } from "@/types";
import { PRIMARY, DANGER, FONT } from '@/constants/theme';

type EditLevel = "categories" | "dishes" | "ingredients";

/** Delai entre la fermeture d'une fenetre et l'ouverture de la suivante. */
const MODAL_SWAP_DELAY = 400;
/** Volet affiche : le garde-manger du foyer ou le catalogue de recettes. */
type Pane = "mine" | "catalog";

interface EditorState {
  initial: RecipeDraft | null;
  editingId?: string;
}

export default function EditScreen() {
  const { accent } = useThemeColors();
  const th = useThemeColors();
  const {
    isDarkMode,
    background: bgColor,
    text: textColor,
    card: cardBgColor,
    subText: subTextColor,
    border: borderColor,
  } = useThemeColors();

  const searchBg = isDarkMode ? '#17110D' : '#FFF7F1';

  const { data, addCategory, updateCategory, deleteCategory, addDish, updateDish, deleteDish, addIngredient, updateIngredient, deleteIngredient } = useApp();

  const [level, setLevel] = useState<EditLevel>("categories");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedDishId, setSelectedDishId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const inputRef = useRef<TextInput>(null);

  const { getRecipe, ensureLoaded } = useRecipes();
  const [pane, setPane] = useState<Pane>("mine");
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const selectedCategory = data.categories.find((c) => c.id === selectedCategoryId);
  const selectedDish = data.dishes.find((d) => d.id === selectedDishId);
  const dishesInCategory = useMemo(() => data.dishes.filter((d) => d.categoryId === selectedCategoryId), [data.dishes, selectedCategoryId]);
  const ingredientsInDish = useMemo(() => data.ingredients.filter((i) => i.dishId === selectedDishId), [data.ingredients, selectedDishId]);

  const q = search.trim().toLowerCase();
  const shownCategories = useMemo(() => data.categories.filter((c) => c.name.toLowerCase().includes(q)), [data.categories, q]);
  const shownDishes = useMemo(() => dishesInCategory.filter((d) => d.name.toLowerCase().includes(q)), [dishesInCategory, q]);
  const shownIngredients = useMemo(() => ingredientsInDish.filter((i) => i.name.toLowerCase().includes(q)), [ingredientsInDish, q]);

  const resetInput = () => { setInputValue(""); setEditingId(null); };
  const focusInput = () => { inputRef.current?.focus(); };

  const handleSubmit = () => {
    const value = inputValue.trim();
    if (!value) return;
    if (level === "categories") { if (editingId) updateCategory(editingId, value); else addCategory(value); }
    else if (level === "dishes" && selectedCategoryId) { if (editingId) updateDish(editingId, value); else addDish(selectedCategoryId, value); }
    else if (level === "ingredients" && selectedDishId) { if (editingId) updateIngredient(editingId, value); else addIngredient(selectedDishId, value); }
    resetInput();
  };

  const startEdit = (id: string, name: string) => { setEditingId(id); setInputValue(name); focusInput(); };
  const goToCategories = () => { setLevel("categories"); setSelectedCategoryId(null); setSelectedDishId(null); resetInput(); setSearch(""); };
  const goToDishes = (categoryId: string) => { setLevel("dishes"); setSelectedCategoryId(categoryId); setSelectedDishId(null); resetInput(); setSearch(""); };
  const goToIngredients = (dishId: string) => { setLevel("ingredients"); setSelectedDishId(dishId); resetInput(); setSearch(""); };

  // Bouton retour d'Android : on remonte d'un niveau (ingredients → plats →
  // categories) au lieu de quitter l'ecran.
  useBackClose(level !== "categories", goToCategories);
  useBackClose(level === "ingredients", () => { if (selectedCategoryId) goToDishes(selectedCategoryId); else goToCategories(); });

  // Plat venu du catalogue : on retrouve sa recette (les recettes de la
  // communaute doivent avoir ete chargees au moins une fois).
  const linkedRecipe = selectedDish?.recipeId ? getRecipe(selectedDish.recipeId) : undefined;
  useEffect(() => { if (selectedDish?.recipeId) ensureLoaded(); }, [selectedDish?.recipeId, ensureLoaded]);

  // Partage d'un plat du foyer : le formulaire part de son nom et de ses ingredients.
  const shareSelectedDish = () => {
    if (!selectedDish) return;
    setEditor({
      initial: {
        title: selectedDish.name,
        category: guessRecipeCategory(selectedCategory?.name),
        servings: 4,
        minutes: 30,
        ingredients: ingredientsInDish.map((i) => ({ name: i.name })),
        steps: [],
      },
    });
  };

  const getTitle = () => level === "categories" ? "Mes plats" : level === "dishes" ? (selectedCategory?.name ?? "Plats") : (selectedDish?.name ?? "Ingrédients");
  const getPlaceholder = () => level === "categories" ? "Ex. : Pâtes, Riz, Soupes…" : level === "dishes" ? "Ex. : Carbonara, Bolognaise…" : "Ex. : Lardons, Crème, Riz…";
  const getSearchPlaceholder = () => level === "categories" ? "Rechercher une catégorie…" : level === "dishes" ? "Rechercher un plat…" : "Rechercher un ingrédient…";
  const getAddLabel = () => {
    if (editingId) return "Enregistrer";
    if (level === "categories") return "Nouvelle catégorie";
    if (level === "dishes") return "Nouveau plat";
    return "Nouvel ingrédient";
  };
  const levelIcon = level === "categories" ? "grid" : level === "dishes" ? "restaurant" : "leaf";

  const Breadcrumb = () => (
    <View style={styles.breadcrumb}>
      <TouchableOpacity onPress={goToCategories} style={styles.crumb}>
        <Ionicons name="grid" size={13} color={level === "categories" ? th.accentText : subTextColor} />
        <Text style={[styles.crumbText, { color: level === "categories" ? th.accentText : subTextColor }]}>Catégories</Text>
      </TouchableOpacity>
      {selectedCategoryId && (<>
        <Ionicons name="chevron-forward" size={13} color={th.subText} />
        <TouchableOpacity onPress={() => goToDishes(selectedCategoryId)} style={styles.crumb}>
          <Text style={[styles.crumbText, { color: level === "dishes" ? th.accentText : subTextColor }]}>{selectedCategory?.name ?? "Plats"}</Text>
        </TouchableOpacity>
      </>)}
      {selectedDishId && level === "ingredients" && (<>
        <Ionicons name="chevron-forward" size={13} color={th.subText} />
        <Text style={[styles.crumbText, { color: th.accentText }]}>{selectedDish?.name ?? "Ingr."}</Text>
      </>)}
    </View>
  );

  const RowCard = ({ icon, title, subtitle, onPress, onDelete, chevron, look }: any) => (
    <View style={[styles.rowCard, { backgroundColor: cardBgColor }]}>
      <TouchableOpacity style={styles.rowMain} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
        <View style={[styles.rowIcon, { backgroundColor: look ? look.bg : th.accentSoft }]}><Ionicons name={look ? look.icon : icon} size={20} color={look ? look.fg : accent} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, { color: textColor }]}>{title}</Text>
          <Text style={[styles.rowSub, { color: subTextColor }]}>{subtitle}</Text>
        </View>
        {chevron && <Ionicons name="chevron-forward" size={20} color={th.subText} />}
      </TouchableOpacity>
      <TouchableOpacity onPress={onDelete} style={[styles.deleteBtn, { backgroundColor: th.dangerSoft }]} accessibilityRole="button" accessibilityLabel={`Supprimer ${title}`}>
        <Ionicons name="trash-outline" size={18} color={th.danger} />
      </TouchableOpacity>
    </View>
  );

  const count = level === "categories" ? shownCategories.length : level === "dishes" ? shownDishes.length : shownIngredients.length;
  const countLabel = level === "categories" ? "catégorie(s)" : level === "dishes" ? "plat(s)" : "ingrédient(s)";

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgColor }]} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.welcomeText, { color: th.subText }]}>{pane === "mine" ? "Garde-manger" : "Communauté"}</Text>
          <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>{pane === "mine" ? getTitle() : "Recettes"}</Text>
        </View>
        <View style={[styles.profileBadge, { backgroundColor: cardBgColor }]}>
          <Ionicons name={(pane === "mine" ? levelIcon : "book") as any} size={22} color={accent} />
        </View>
      </View>

      <View style={[styles.segment, { backgroundColor: th.accentSoft }]}>
        {([["mine", "Mes plats", "list"], ["catalog", "Recettes", "book"]] as const).map(([id, label, icon]) => {
          const active = pane === id;
          return (
            <TouchableOpacity
              key={id}
              style={[styles.segmentBtn, active && { backgroundColor: cardBgColor }]}
              onPress={() => setPane(id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={(active ? icon : `${icon}-outline`) as any} size={16} color={active ? th.accentText : subTextColor} />
              <Text style={[styles.segmentText, { color: active ? textColor : subTextColor }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {pane === "catalog" ? (
        <RecipeCatalog onOpen={setDetail} onCreate={() => setEditor({ initial: null })} />
      ) : (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <Breadcrumb />

        {level === "ingredients" && selectedDish && (
          <View style={styles.recipeActions}>
            {selectedDish.recipeId ? (
              <TouchableOpacity
                style={[styles.recipeAction, { backgroundColor: cardBgColor, borderColor }]}
                onPress={() => linkedRecipe && setDetail(linkedRecipe)}
                disabled={!linkedRecipe}
              >
                <Ionicons name="book-outline" size={17} color={accent} />
                <Text style={[styles.recipeActionText, { color: textColor }]}>
                  {linkedRecipe ? "Voir la recette" : "Recette indisponible"}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.recipeAction, { backgroundColor: cardBgColor, borderColor }]} onPress={shareSelectedDish}>
                <Ionicons name="share-outline" size={17} color={accent} />
                <Text style={[styles.recipeActionText, { color: textColor }]}>Partager à la communauté</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Recherche */}
        <View style={[styles.searchBar, { backgroundColor: searchBg }]}>
          <Ionicons name="search" size={18} color={th.placeholder} />
          <TextInput style={[styles.searchInput, { color: textColor }]} placeholder={getSearchPlaceholder()} placeholderTextColor={th.placeholder} value={search} onChangeText={setSearch} />
          {search.length > 0 && <TouchableOpacity onPress={() => setSearch("")}><Ionicons name="close-circle" size={18} color={th.subText} /></TouchableOpacity>}
        </View>

        {/* Champ d'ajout / édition */}
        <View style={[styles.addRow, { backgroundColor: cardBgColor, borderColor: editingId ? th.accentText : borderColor }]}>
          <Ionicons name={editingId ? "pencil" : "add"} size={20} color={editingId ? th.accentText : th.placeholder} />
          <TextInput ref={inputRef} style={[styles.addInput, { color: textColor }]} placeholder={getPlaceholder()} placeholderTextColor={th.placeholder} value={inputValue} onChangeText={setInputValue} onSubmitEditing={handleSubmit} returnKeyType="done" />
        </View>
        <TouchableOpacity style={[styles.addBtn, !inputValue.trim() && styles.addBtnDisabled]} onPress={handleSubmit} disabled={!inputValue.trim()}>
          <Ionicons name={editingId ? "save-outline" : "add-circle"} size={20} color="#fff" />
          <Text style={styles.addBtnText}>{getAddLabel()}</Text>
        </TouchableOpacity>
        {editingId && (
          <TouchableOpacity style={styles.cancelBtn} onPress={resetInput}>
            <Text style={styles.cancelBtnText}>Annuler la modification</Text>
          </TouchableOpacity>
        )}

        {/* Compteur + retour */}
        <View style={styles.listHeader}>
          <Text style={[styles.listCount, { color: textColor }]}>{count} {countLabel}</Text>
          {level !== "categories" && (
            <TouchableOpacity onPress={() => { if (level === "ingredients" && selectedCategoryId) goToDishes(selectedCategoryId); else goToCategories(); }} style={styles.backLink}>
              <Ionicons name="arrow-back" size={15} color={subTextColor} />
              <Text style={[styles.backLinkText, { color: subTextColor }]}>Retour</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Listes */}
        {level === "categories" && (shownCategories.length === 0 ? (
          <EmptyState icon="folder-open-outline" text={q ? "Aucun résultat." : "Aucune catégorie."} color={subTextColor} />
        ) : shownCategories.map((cat) => {
          const dishes = data.dishes.filter((d) => d.categoryId === cat.id);
          const ingCount = data.ingredients.filter((i) => dishes.some((d) => d.id === i.dishId)).length;
          return <RowCard key={cat.id} icon="restaurant" title={cat.name} subtitle={`${dishes.length} plats · ${ingCount} ingrédients`} onPress={() => goToDishes(cat.id)} onDelete={() => deleteCategory(cat.id)} chevron look={th.forCategoryName(cat.name)} />;
        }))}

        {level === "dishes" && (shownDishes.length === 0 ? (
          <EmptyState icon="restaurant-outline" text={q ? "Aucun résultat." : "Aucun plat dans cette catégorie."} color={subTextColor} />
        ) : shownDishes.map((dish) => (
          <RowCard key={dish.id} icon="fast-food" title={dish.name} subtitle={`${data.ingredients.filter((i) => i.dishId === dish.id).length} ingrédient(s)`} onPress={() => goToIngredients(dish.id)} onDelete={() => deleteDish(dish.id)} chevron look={th.forCategoryName(selectedCategory?.name)} />
        )))}

        {level === "ingredients" && (shownIngredients.length === 0 ? (
          <EmptyState icon="nutrition-outline" text={q ? "Aucun résultat." : "Aucun ingrédient pour ce plat."} color={subTextColor} />
        ) : shownIngredients.map((ing) => (
          <RowCard key={ing.id} icon="leaf" title={ing.name} subtitle="Toucher pour modifier" onPress={() => startEdit(ing.id, ing.name)} onDelete={() => deleteIngredient(ing.id)} chevron={false} />
        )))}
      </ScrollView>
      </KeyboardAvoidingView>
      )}

      <RecipeDetail
        recipe={detail}
        onClose={() => setDetail(null)}
        onEdit={(recipe) => {
          setDetail(null);
          // iOS refuse d'ouvrir une fenetre pendant qu'une autre se ferme.
          setTimeout(() => setEditor({
            editingId: recipe.id,
            initial: {
              title: recipe.title, category: recipe.category, servings: recipe.servings,
              minutes: recipe.minutes, ingredients: recipe.ingredients, steps: recipe.steps,
            },
          }), MODAL_SWAP_DELAY);
        }}
      />
      <RecipeEditor
        visible={editor !== null}
        initial={editor?.initial ?? null}
        editingId={editor?.editingId}
        onClose={() => setEditor(null)}
        onSaved={(created) => {
          setEditor(null);
          // Une recette tout juste publiee s'ouvre pour que l'auteur la voie
          // telle que les autres la verront.
          if (created) { setPane("catalog"); setTimeout(() => setDetail(created), MODAL_SWAP_DELAY); }
        }}
      />
    </SafeAreaView>
  );
}

function EmptyState({ icon, text, color }: { icon: any; text: string; color: string }) {
  return (
    <View style={styles.emptyState}>
      <Ionicons name={icon} size={40} color={color} />
      <Text style={[styles.emptyText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 20 },
  welcomeText: { fontSize: 15, color: '#6E5A4E', fontFamily: FONT.semibold },
  title: { fontSize: 32, fontFamily: FONT.display, letterSpacing: -0.5, marginTop: 2 },
  profileBadge: { padding: 11, borderRadius: 15, elevation: 2, shadowColor: PRIMARY, shadowOpacity: 0.1, shadowRadius: 10 },
  scrollContainer: { paddingHorizontal: 20, paddingBottom: 120 },

  segment: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 16, borderRadius: 14, padding: 4 },
  segmentBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 999 },
  segmentText: { fontSize: 14, fontFamily: FONT.bold },

  recipeActions: { flexDirection: 'row', marginBottom: 14 },
  recipeAction: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  recipeActionText: { fontSize: 14, fontFamily: FONT.bold },

  breadcrumb: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 14, paddingHorizontal: 4 },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  crumbText: { fontSize: 12, fontFamily: FONT.bold },

  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 14, height: 46, marginBottom: 14 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: FONT.semibold },

  addRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, paddingHorizontal: 15, height: 52, borderWidth: 1, marginBottom: 10 },
  addInput: { flex: 1, fontSize: 16, fontFamily: FONT.regular },
  addBtn: { backgroundColor: PRIMARY, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: 48, borderRadius: 999, gap: 10 },
  addBtnDisabled: { opacity: 0.45 },
  addBtnText: { color: '#fff', fontSize: 16, fontFamily: FONT.bold },
  cancelBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  cancelBtnText: { color: DANGER, fontSize: 14, fontFamily: FONT.bold },

  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 12, paddingHorizontal: 4 },
  listCount: { fontSize: 15, fontFamily: FONT.bold },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backLinkText: { fontSize: 13, fontFamily: FONT.bold },

  rowCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, paddingRight: 12, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  rowIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16, fontFamily: FONT.bold },
  rowSub: { fontSize: 12, fontFamily: FONT.medium, marginTop: 2 },
  deleteBtn: { backgroundColor: '#FDE7E4', padding: 9, borderRadius: 999 },

  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  emptyText: { marginTop: 10, fontSize: 15, fontFamily: FONT.regular, textAlign: 'center' },
});
