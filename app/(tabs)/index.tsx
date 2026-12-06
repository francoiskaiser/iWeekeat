import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useThemeColors } from '@/hooks/useThemeColors';
import { addDays, toDateKey } from "@/utils/date";
import { useRecipes } from "@/context/RecipesContext";
import { RecipeDetail } from "@/components/recipes/RecipeDetail";
import { DishPicker } from "@/components/DishPicker";
import type { Recipe } from "@/types";
import { BRAND, FONT, ON_BRAND } from '@/constants/theme';
import { DAYS } from '@/constants';

export default function HomeScreen() {
  const c = useThemeColors();
  const router = useRouter();
  const { data, syncing, syncError, syncNow } = useApp();
  const { displayName } = useAuth();

  const firstName = displayName;
  const initials = firstName.substring(0, 2).toUpperCase();

  // --- Date & repas du jour ---
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const dateLabel = today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateLabelCap = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  const todayMeals = useMemo(
    () => (data.weekPlan[todayKey] ?? [])
      .map((plan) => data.dishes.find((d) => d.id === plan.dishId))
      .filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [data.weekPlan, data.dishes, todayKey],
  );
  const todayDishes = todayMeals.map((d) => d.name);

  // Le plat du jour vient-il du catalogue ? Sa recette s'ouvre alors en un geste.
  const { getRecipe, ensureLoaded } = useRecipes();
  const tonightRecipeId = todayMeals.find((d) => d.recipeId)?.recipeId;
  useEffect(() => { if (tonightRecipeId) ensureLoaded(); }, [tonightRecipeId, ensureLoaded]);
  const tonightRecipe = tonightRecipeId ? getRecipe(tonightRecipeId) : undefined;
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  // Choix du repas de ce soir sans quitter l'accueil ; index = repas a remplacer.
  const [tonightPicker, setTonightPicker] = useState<{ index: number | null } | null>(null);

  const tonightCategory = todayMeals[0]
    ? data.categories.find((cat) => cat.id === todayMeals[0].categoryId)?.name
    : undefined;
  const tonightMeta = [
    tonightRecipe ? formatMinutes(tonightRecipe.minutes) : null,
    tonightRecipe ? `${tonightRecipe.servings} personne${tonightRecipe.servings > 1 ? 's' : ''}` : null,
    tonightCategory ?? null,
  ].filter(Boolean).join(' · ');

  // --- Les sept prochains jours, a partir d'aujourd'hui ---
  const nextDays = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    const key = toDateKey(date);
    const plan = (data.weekPlan[key] ?? [])[0];
    const dish = plan ? data.dishes.find((d) => d.id === plan.dishId) : undefined;
    const catName = plan ? data.categories.find((cat) => cat.id === plan.categoryId)?.name : undefined;
    return { key, date, letter: DAYS[(date.getDay() + 6) % 7].label.charAt(0), dish, catName };
  }), [today, data.weekPlan, data.dishes, data.categories]);
  const plannedCount = nextDays.filter((d) => d.dish).length;
  const firstEmpty = nextDays.find((d) => !d.dish);
  const firstEmptyLabel = firstEmpty
    ? (firstEmpty.key === todayKey ? "aujourd'hui" : DAYS[(firstEmpty.date.getDay() + 6) % 7].label.toLowerCase())
    : null;

  const shoppingCount = data.shoppingList.filter((i) => !i.checked).length;
  const shoppingChecked = data.shoppingList.filter((i) => i.checked).length;
  const dishCount = data.dishes.length;
  const favoriteCount = data.favoriteRecipeIds?.length ?? 0;
  const vegetal = c.forRecipeCategory('vegetarien');
  const classic = c.forRecipeCategory('classiques');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: c.background }]} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: c.accentText }]}>{dateLabelCap}</Text>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>Bonjour {firstName}</Text>
        </View>
        <TouchableOpacity
          style={[styles.profileBadge, { backgroundColor: c.activePill }]}
          onPress={() => router.push('/settings')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Paramètres, profil et foyer"
        >
          <Text style={[styles.profileInitials, { color: c.onActivePill }]}>{initials}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {syncError && (
          <TouchableOpacity style={[styles.syncBanner, { backgroundColor: c.dangerSoft }]} onPress={syncNow} activeOpacity={0.8} accessibilityRole="button" accessibilityHint="Réessayer la synchronisation">
            <Ionicons name="cloud-offline-outline" size={18} color={c.danger} />
            <Text style={[styles.syncBannerText, { color: c.danger }]}>{syncError}</Text>
            <Ionicons name={syncing ? 'sync' : 'refresh'} size={16} color={c.danger} />
          </TouchableOpacity>
        )}

        {/* CARTE "CE SOIR" : orange vif et texte brun, dans les deux modes */}
        <View style={styles.tonightCard}>
          <View style={styles.tonightBlob} />
          <Ionicons name={tonightRecipe ? 'restaurant' : 'calendar-outline'} size={56} color={ON_BRAND} style={styles.tonightIcon} />
          <View style={[styles.tonightChip, { backgroundColor: ON_BRAND }]}>
            <Text style={styles.tonightChipText}>CE SOIR</Text>
          </View>
          <Text style={styles.tonightMeal} numberOfLines={3}>{todayDishes.length ? todayDishes.join(" + ") : "Rien de prévu"}</Text>
          <Text style={styles.tonightMeta}>{todayDishes.length ? tonightMeta || 'Bon appétit !' : 'Choisis un plat pour ce soir.'}</Text>
          <View style={styles.tonightActions}>
            {tonightRecipe ? (
              <TouchableOpacity style={styles.tonightBtnSolid} onPress={() => setOpenRecipe(tonightRecipe)} accessibilityRole="button">
                <Text style={styles.tonightBtnSolidText}>Voir la recette</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.tonightBtnSolid} onPress={() => (todayDishes.length ? router.push('/shopping') : setTonightPicker({ index: null }))} accessibilityRole="button">
                <Text style={styles.tonightBtnSolidText}>{todayDishes.length ? 'Voir les courses' : 'Planifier'}</Text>
              </TouchableOpacity>
            )}
            {todayDishes.length > 0 && (
              <TouchableOpacity style={styles.tonightBtnGhost} onPress={() => setTonightPicker({ index: 0 })} accessibilityRole="button">
                <Text style={styles.tonightBtnGhostText}>Changer</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* LES 7 PROCHAINS JOURS */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Les 7 prochains jours</Text>
          <TouchableOpacity onPress={() => router.push('/planner')} accessibilityRole="link" style={styles.linkBtn}>
            <Text style={[styles.link, { color: c.accentText }]}>Tout voir</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.daysRow}>
          {nextDays.map((d) => {
            const look = d.dish ? c.forCategoryName(d.catName) : null;
            const isToday = d.key === todayKey;
            return (
              <TouchableOpacity
                key={d.key}
                onPress={() => router.push('/planner')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${DAYS[(d.date.getDay() + 6) % 7].label} ${d.date.getDate()} : ${d.dish ? d.dish.name : 'rien de prévu'}`}
                style={[
                  styles.dayTile,
                  look ? { backgroundColor: look.bg } : { borderWidth: 2, borderStyle: 'dashed', borderColor: c.dashed },
                  isToday && { borderWidth: 2, borderStyle: 'solid', borderColor: c.text },
                ]}
              >
                <Text style={[styles.dayLetter, { color: look ? look.fg : c.accentText }]}>{d.letter}</Text>
                <Text style={[styles.dayNum, { color: look ? look.fg : c.accentText }]}>{d.date.getDate()}</Text>
                <Ionicons name={(look ? look.icon : 'add') as any} size={17} color={look ? look.fg : c.accentText} />
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={[styles.daysCaption, { color: c.subText }]}>
          {plannedCount} repas sur 7{firstEmptyLabel ? ` — il manque ${firstEmptyLabel}.` : ' — tout est prévu.'}
        </Text>

        {/* RACCOURCIS */}
        <View style={styles.gridContainer}>
          <TouchableOpacity style={[styles.gridCard, { backgroundColor: vegetal.bg }]} onPress={() => router.push("/shopping")} activeOpacity={0.85} accessibilityRole="button">
            <Ionicons name="cart" size={28} color={vegetal.fg} />
            <Text style={[styles.gridTitle, { color: c.text }]}>Courses</Text>
            <Text style={[styles.gridDesc, { color: vegetal.fg }]}>
              {shoppingCount + shoppingChecked === 0 ? 'Pas encore de liste' : `${shoppingCount} à prendre · ${shoppingChecked} cochés`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.gridCard, { backgroundColor: classic.bg }]} onPress={() => router.push("/edit")} activeOpacity={0.85} accessibilityRole="button">
            <Ionicons name="book" size={28} color={classic.fg} />
            <Text style={[styles.gridTitle, { color: c.text }]}>Plats</Text>
            <Text style={[styles.gridDesc, { color: classic.fg }]}>
              {dishCount} plat{dishCount > 1 ? 's' : ''}{favoriteCount ? ` · ${favoriteCount} favori${favoriteCount > 1 ? 's' : ''}` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DishPicker
        visible={tonightPicker !== null}
        dateKey={todayKey}
        replaceIndex={tonightPicker?.index ?? null}
        dayLabel="Ce soir"
        onClose={() => setTonightPicker(null)}
      />

      <RecipeDetail
        recipe={openRecipe}
        onClose={() => setOpenRecipe(null)}
        // La modification d'une recette se fait depuis l'onglet Plats.
        onEdit={() => { setOpenRecipe(null); router.push('/edit'); }}
      />
    </SafeAreaView>
  );
}

function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 12 },
  eyebrow: { fontSize: 14, fontFamily: FONT.semibold },
  title: { fontSize: 32, fontFamily: FONT.display, letterSpacing: -0.5, marginTop: 2 },
  profileBadge: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  profileInitials: { fontFamily: FONT.bold, fontSize: 15 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 32 },
  syncBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  syncBannerText: { flex: 1, fontSize: 13, fontFamily: FONT.semibold },

  tonightCard: { backgroundColor: BRAND, borderRadius: 32, padding: 22, marginBottom: 22, overflow: 'hidden' },
  tonightBlob: { position: 'absolute', right: -36, top: -36, width: 170, height: 170, borderRadius: 85, backgroundColor: '#FF9A6C' },
  tonightIcon: { position: 'absolute', right: 22, top: 22 },
  tonightChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  tonightChipText: { color: '#FFF7F1', fontFamily: FONT.bold, fontSize: 12, letterSpacing: 0.6 },
  tonightMeal: { color: ON_BRAND, fontSize: 30, lineHeight: 33, fontFamily: FONT.display, letterSpacing: -0.5, marginTop: 14, maxWidth: '80%' },
  tonightMeta: { color: ON_BRAND, fontSize: 14, fontFamily: FONT.semibold, marginTop: 6 },
  tonightActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  tonightBtnSolid: { flex: 1, height: 48, borderRadius: 999, backgroundColor: ON_BRAND, alignItems: 'center', justifyContent: 'center' },
  tonightBtnSolidText: { color: '#FFF7F1', fontFamily: FONT.bold, fontSize: 15 },
  tonightBtnGhost: { height: 48, paddingHorizontal: 20, borderRadius: 999, borderWidth: 2, borderColor: ON_BRAND, alignItems: 'center', justifyContent: 'center' },
  tonightBtnGhostText: { color: ON_BRAND, fontFamily: FONT.bold, fontSize: 15 },

  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 20, fontFamily: FONT.displayBold },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontFamily: FONT.bold },
  daysRow: { flexDirection: 'row', gap: 6 },
  dayTile: { flex: 1, borderRadius: 16, paddingVertical: 8, alignItems: 'center', gap: 2 },
  dayLetter: { fontSize: 12, fontFamily: FONT.semibold },
  dayNum: { fontSize: 16, fontFamily: FONT.bold },
  daysCaption: { fontSize: 14, fontFamily: FONT.regular, marginTop: 10, marginBottom: 22 },

  gridContainer: { flexDirection: 'row', gap: 12 },
  gridCard: { flex: 1, borderRadius: 28, padding: 18, gap: 8 },
  gridTitle: { fontSize: 20, fontFamily: FONT.display },
  gridDesc: { fontSize: 13, fontFamily: FONT.semibold },
});
