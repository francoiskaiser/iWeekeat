import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, View, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';
import { CleanAssistant } from "@/components/CleanAssistant";
import { useApp, CleanItem, ExtendedShoppingItem } from "@/context/AppContext";
import { useThemeColors } from '@/hooks/useThemeColors';
import { buildShoppingListText, shareText } from "@/utils/share";
import { getUpcomingDateKeys } from "@/utils/date";
import { foodDetails } from "@/utils/shopping";
import { normalizeIngredientName } from "@/utils/helpers";
import { AISLES, AisleId, aisleFor } from "@/utils/aisles";
import { useRecipes } from "@/context/RecipesContext";
import type { RecipeCategory } from "@/types";
import { FONT } from '@/constants/theme';

export default function ShoppingScreen() {
  const c = useThemeColors();

  const { data, generateList, toggleShoppingItem, removeShoppingItem, addExtraItem, addOneOffItem, makeItemRecurring, deleteExtraByName, applyCleanResults, startCleanMode } = useApp();

  const [cleanVisible, setCleanVisible] = useState(false);
  const [cleanQueue, setCleanQueue] = useState<CleanItem[]>([]);
  const [cleanIndex, setCleanIndex] = useState(0);
  const [cleanRemaining, setCleanRemaining] = useState<CleanItem[]>([]);
  const [newExtraItem, setNewExtraItem] = useState("");
  const [quickItem, setQuickItem] = useState("");
  const [showReserve, setShowReserve] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const upcomingKeys = useMemo(() => getUpcomingDateKeys(data.weekPlan), [data.weekPlan]);
  const plannedCount = useMemo(
    () => upcomingKeys.filter((k) => (data.weekPlan[k] ?? []).length > 0).length,
    [upcomingKeys, data.weekPlan]
  );

  // Articles ranges par rayon : ceux du menu et ceux ajoutes a la volee.
  // Les habituels ont leur propre carte.
  const list = data.shoppingList as ExtendedShoppingItem[];
  const foodItems = list.filter((i) => !i.isExtra || i.oneOff);
  const foodTodo = foodItems.filter((i) => !i.checked);
  const foodDone = foodItems.filter((i) => i.checked);
  const activeExtraItems = list.filter((i) => i.isExtra && !i.oneOff && !i.checked);

  const doneCount = foodDone.length;
  const totalCount = foodItems.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const handleShare = () => {
    if (data.shoppingList.length === 0) { Alert.alert("Liste vide", "Génère ta liste de courses avant de la partager."); return; }
    shareText(buildShoppingListText(data, details));
  };

  const reserveItems = useMemo(() => {
    const recurring = data.recurringExtras || [];
    return recurring.filter((name) => !data.shoppingList.some((item) => item.name.toLowerCase() === name.toLowerCase() && !item.checked));
  }, [data.recurringExtras, data.shoppingList]);

  // Quantites et plats concernes ; les recettes de la communaute doivent etre
  // chargees pour retrouver les quantites des plats qui en viennent.
  const { getRecipe, ensureLoaded } = useRecipes();
  useEffect(() => { ensureLoaded(); }, [ensureLoaded]);
  const details = useMemo(() => foodDetails(data, getRecipe), [data, getRecipe]);

  // Articles a prendre, ranges par rayon dans l'ordre du magasin.
  const byAisle = useMemo(() => {
    const groups = new Map<AisleId, typeof foodTodo>();
    for (const item of foodTodo) {
      const aisle = aisleFor(item.name);
      groups.set(aisle, [...(groups.get(aisle) ?? []), item]);
    }
    return AISLES.filter((a) => groups.has(a.id)).map((a) => ({ aisle: a, items: groups.get(a.id)! }));
  }, [foodTodo]);

  const handleGenerate = () => {
    if (plannedCount === 0) { Alert.alert("Semaine vide", "Planifie au moins un repas dans l'onglet Semainier avant de générer la liste."); return; }
    generateList();
  };
  const handleAddExtra = () => { if (newExtraItem.trim() === "") return; addExtraItem(newExtraItem); setNewExtraItem(""); };
  const handleAddOneOff = () => { if (quickItem.trim() === "") return; addOneOffItem(quickItem); setQuickItem(""); };

  // Le mode Placards ne sert que s'il reste quelque chose a passer en revue.
  const reviewCount = useMemo(() => startCleanMode().length, [startCleanMode]);
  const startClean = () => {
    const items = startCleanMode();
    if (items.length === 0) { Alert.alert("Rien à passer en revue", "Tout ce qui reste est déjà dans le caddie."); return; }
    setCleanQueue(items); setCleanIndex(0); setCleanRemaining([]); setCleanVisible(true);
  };
  const finishClean = (remaining: CleanItem[]) => { applyCleanResults(cleanQueue, remaining); setCleanVisible(false); setCleanQueue([]); setCleanIndex(0); setCleanRemaining([]); };
  const advanceClean = (keep: boolean) => {
    const current = cleanQueue[cleanIndex]; const nextRemaining = keep ? [...cleanRemaining, current] : cleanRemaining; const nextIndex = cleanIndex + 1;
    if (nextIndex >= cleanQueue.length) finishClean(nextRemaining); else { setCleanRemaining(nextRemaining); setCleanIndex(nextIndex); }
  };
  const cancelClean = () => {
    setCleanVisible(false); setCleanQueue([]); setCleanIndex(0); setCleanRemaining([]);
  };

  const showCleanBtn = reviewCount > 0;

  const Checkbox = ({ checked }: { checked: boolean }) => (
    <View style={[styles.checkbox, { borderColor: checked ? c.success : c.dashed }, checked && { backgroundColor: c.success }]}>
      {checked && <Ionicons name="checkmark" size={16} color={c.card} />}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: c.background }]} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}>

        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>Courses</Text>
            <Text style={[styles.subtitle, { color: c.subText }]}>
              {totalCount > 0 ? `${doneCount} sur ${totalCount} dans le caddie` : 'Ta liste suit le semainier'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {showCleanBtn && (
              <TouchableOpacity style={[styles.placardsBtn, { backgroundColor: c.text }]} onPress={startClean} activeOpacity={0.85} accessibilityRole="button" accessibilityHint="Passe la liste en revue pour retirer ce que tu as déjà">
                <Ionicons name="file-tray-stacked-outline" size={18} color={c.background} />
                <Text style={[styles.placardsText, { color: c.background }]}>Placards</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.iconBtn, { backgroundColor: c.accentSoft }]} onPress={handleShare} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Partager la liste de courses">
              <Ionicons name="share-social-outline" size={20} color={c.accentText} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
        >
          {totalCount > 0 && (
            <View style={styles.progressRow}>
              <View style={[styles.progressTrack, { backgroundColor: c.track }]} accessible accessibilityLabel={`${pct} % de la liste dans le caddie`}>
                <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: c.success }]} />
              </View>
              {/* Une fois creee, la liste suit le semainier toute seule ; ce bouton
                  force une mise a jour. */}
              <TouchableOpacity style={styles.refreshBtn} onPress={handleGenerate} accessibilityRole="button" accessibilityLabel="Actualiser la liste d'après le semainier">
                <Ionicons name="refresh" size={18} color={c.accentText} />
                <Text style={[styles.refreshText, { color: c.accentText }]}>Actualiser</Text>
              </TouchableOpacity>
            </View>
          )}

          {!data.shoppingListGenerated && totalCount === 0 && (
            <View style={[styles.emptyCard, { backgroundColor: c.card }]}>
              <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
                <Ionicons name="cart-outline" size={28} color={c.accentText} />
              </View>
              <Text style={[styles.emptyTitle, { color: c.text }]}>Pas encore de liste</Text>
              <Text style={[styles.emptyText, { color: c.subText }]}>
                Crée-la à partir des repas prévus. Elle se mettra ensuite à jour toute seule quand le menu change.
              </Text>
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: c.primary }]} onPress={handleGenerate} accessibilityRole="button">
                <Ionicons name="sparkles" size={18} color={c.onPrimary} />
                <Text style={[styles.primaryBtnText, { color: c.onPrimary }]}>Générer la liste</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* AJOUT A LA VOLEE : un article pour cette fois, range dans son rayon */}
          <View style={styles.quickRow}>
            <TextInput
              style={[styles.addInput, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="Ajouter un article pour cette fois…"
              placeholderTextColor={c.placeholder}
              value={quickItem}
              onChangeText={setQuickItem}
              onSubmitEditing={handleAddOneOff}
              returnKeyType="done"
              accessibilityLabel="Ajouter un article pour cette fois"
              accessibilityHint="Il ne sera pas gardé dans les articles habituels"
            />
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: c.primary }, !quickItem.trim() && { opacity: 0.5 }]}
              onPress={handleAddOneOff}
              disabled={!quickItem.trim()}
              accessibilityRole="button"
              accessibilityLabel="Ajouter"
            >
              <Ionicons name="add" size={24} color={c.onPrimary} />
            </TouchableOpacity>
          </View>

          {/* CÔTÉ CUISINE, PAR RAYON */}
          {byAisle.map(({ aisle, items }) => {
            const look = AISLE_COLORS[aisle.id] ? c.forRecipeCategory(AISLE_COLORS[aisle.id]!) : { bg: c.accentSoft, fg: c.accentText };
            return (
              <View key={aisle.id} style={[styles.section, { backgroundColor: c.card }]}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: look.bg }]}>
                    <Ionicons name={aisle.icon as any} size={15} color={look.fg} />
                  </View>
                  <Text style={[styles.sectionTitle, { color: look.fg }]}>{aisle.label.toUpperCase()}</Text>
                  <Text style={[styles.sectionCount, { color: c.subText }]}>{items.length}</Text>
                </View>
                {items.map((item, index) => {
                  const detail = details.get(normalizeIngredientName(item.name));
                  const dishes = detail?.dishes ?? [];
                  return (
                    <View key={item.id} style={[styles.listItem, { borderTopColor: c.divider }, index === 0 && { borderTopWidth: 0 }]}>
                      <TouchableOpacity
                        style={styles.itemLeft}
                        onPress={() => toggleShoppingItem(item.id)}
                        activeOpacity={0.6}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: false }}
                        accessibilityLabel={`${item.name}${detail?.quantity ? `, ${detail.quantity}` : ''}`}
                      >
                        <Checkbox checked={false} />
                        <View style={styles.itemTextContent}>
                          <Text style={[styles.itemName, { color: c.text }]}>{item.name}</Text>
                          {item.oneOff ? (
                            <Text style={[styles.itemFor, { color: c.subText }]} numberOfLines={1}>Pour cette fois</Text>
                          ) : dishes.length > 0 && (
                            <Text style={[styles.itemFor, { color: c.subText }]} numberOfLines={1}>
                              {dishes.length > 2 ? `${dishes.length} plats` : dishes.join(' · ')}
                            </Text>
                          )}
                        </View>
                        {detail?.quantity && <Text style={[styles.itemQty, { color: c.subText }]}>{detail.quantity}</Text>}
                      </TouchableOpacity>
                      {item.oneOff && (
                        <>
                          <TouchableOpacity onPress={() => makeItemRecurring(item.id)} style={styles.deleteBtn} accessibilityRole="button" accessibilityLabel={`Garder ${item.name} dans les habituels`}>
                            <Ionicons name="repeat" size={20} color={c.accentText} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => removeShoppingItem(item.id)} style={styles.deleteBtn} accessibilityRole="button" accessibilityLabel={`Retirer ${item.name}`}>
                            <Ionicons name="close" size={20} color={c.subText} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })}

          {/* DÉJÀ PRIS (repliable) */}
          {foodDone.length > 0 && (
            <>
              <TouchableOpacity style={styles.doneHeader} onPress={() => setShowDone(!showDone)} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{ expanded: showDone }}>
                <Text style={[styles.doneHeaderText, { color: c.subText }]}>Déjà dans le caddie ({foodDone.length})</Text>
                <Ionicons name={showDone ? "chevron-up" : "chevron-down"} size={18} color={c.subText} />
              </TouchableOpacity>
              {showDone && (
                <View style={[styles.section, { backgroundColor: c.card }]}>
                  {foodDone.map((item, index) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.listItem, { borderTopColor: c.divider }, index === 0 && { borderTopWidth: 0 }]}
                      onPress={() => toggleShoppingItem(item.id)}
                      activeOpacity={0.6}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: true }}
                    >
                      <Checkbox checked />
                      <Text style={[styles.itemName, styles.itemNameChecked, { color: c.done }]}>{item.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}

          {/* HABITUELS */}
          <View style={[styles.section, { backgroundColor: c.card, marginTop: 14 }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: c.forRecipeCategory('classiques').bg }]}>
                <Ionicons name="home" size={15} color={c.forRecipeCategory('classiques').fg} />
              </View>
              <Text style={[styles.sectionTitle, { color: c.forRecipeCategory('classiques').fg }]}>HABITUELS</Text>
              <Text style={[styles.sectionCount, { color: c.subText }]}>{activeExtraItems.length} à acheter</Text>
            </View>

            <View style={styles.addRow}>
              <TextInput
                style={[styles.addInput, { backgroundColor: c.background, color: c.text, borderColor: c.border }]}
                placeholder="Ajouter un habituel…"
                placeholderTextColor={c.placeholder}
                value={newExtraItem}
                onChangeText={setNewExtraItem}
                onSubmitEditing={handleAddExtra}
                returnKeyType="done"
                accessibilityLabel="Ajouter un article habituel"
              />
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: c.primary }, !newExtraItem.trim() && { opacity: 0.5 }]}
                onPress={handleAddExtra}
                disabled={!newExtraItem.trim()}
                accessibilityRole="button"
                accessibilityLabel="Ajouter"
              >
                <Ionicons name="add" size={24} color={c.onPrimary} />
              </TouchableOpacity>
            </View>

            {activeExtraItems.map((item) => (
              <View key={item.id} style={[styles.listItem, { borderTopColor: c.divider }]}>
                <TouchableOpacity style={styles.itemLeft} onPress={() => toggleShoppingItem(item.id)} activeOpacity={0.6} accessibilityRole="checkbox" accessibilityState={{ checked: false }}>
                  <Checkbox checked={false} />
                  <Text style={[styles.itemName, { color: c.text }]}>{item.name}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeShoppingItem(item.id)} style={styles.deleteBtn} accessibilityRole="button" accessibilityLabel={`Retirer ${item.name}`}>
                  <Ionicons name="close" size={20} color={c.subText} />
                </TouchableOpacity>
              </View>
            ))}

            {reserveItems.length > 0 && (
              <View style={[styles.reserveContainer, { borderTopColor: c.divider }]}>
                <TouchableOpacity style={styles.reserveHeader} onPress={() => setShowReserve(!showReserve)} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{ expanded: showReserve }}>
                  <Text style={[styles.reserveHeaderText, { color: c.subText }]}>Habituels à racheter ({reserveItems.length})</Text>
                  <Ionicons name={showReserve ? "chevron-up" : "chevron-down"} size={18} color={c.subText} />
                </TouchableOpacity>
                {showReserve && reserveItems.map((name, idx) => (
                  <View key={idx} style={[styles.reserveItem, { borderTopColor: c.divider }]}>
                    <Text style={[styles.reserveItemName, { color: c.text }]}>{name}</Text>
                    <View style={styles.reserveActions}>
                      <TouchableOpacity style={[styles.reactivateBtn, { backgroundColor: c.accentSoft }]} onPress={() => addExtraItem(name)} accessibilityRole="button" accessibilityLabel={`Remettre ${name} dans la liste`}>
                        <Ionicons name="add" size={18} color={c.accentText} />
                        <Text style={[styles.reactivateBtnText, { color: c.accentText }]}>Besoin</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteExtraByName(name)} accessibilityRole="button" accessibilityLabel={`Oublier ${name}`}>
                        <Ionicons name="close" size={18} color={c.subText} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <CleanAssistant visible={cleanVisible} item={cleanQueue[cleanIndex] ?? null} progress={{ current: cleanIndex + 1, total: cleanQueue.length }} onHaveIt={() => advanceClean(false)} onNeedIt={() => advanceClean(true)} onCancel={cancelClean} />
    </SafeAreaView>
  );
}

/** Couleur de chaque rayon, prise dans la palette des categories. */
const AISLE_COLORS: Partial<Record<AisleId, RecipeCategory>> = {
  'fruits-legumes': 'vegetarien',
  boulangerie: 'riz-cereales',
  boucherie: 'viande',
  frais: 'poisson',
  epicerie: 'pates',
  surgeles: 'rapides',
  boissons: 'classiques',
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, gap: 10 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 32, fontFamily: FONT.display, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: FONT.semibold },
  placardsBtn: { height: 44, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  placardsText: { fontSize: 14, fontFamily: FONT.bold },
  iconBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scrollContainer: { paddingHorizontal: 20, paddingBottom: 120 },

  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  progressTrack: { flex: 1, height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  refreshBtn: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  refreshText: { fontSize: 13, fontFamily: FONT.bold },

  emptyCard: { borderRadius: 28, padding: 22, alignItems: 'center', marginBottom: 14 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontFamily: FONT.display, marginBottom: 6 },
  emptyText: { fontSize: 14, fontFamily: FONT.regular, lineHeight: 20, textAlign: 'center', marginBottom: 16 },
  primaryBtn: { height: 48, paddingHorizontal: 22, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 8 },
  primaryBtnText: { fontSize: 15, fontFamily: FONT.bold },

  section: { borderRadius: 24, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 4, marginBottom: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  sectionIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { flex: 1, fontSize: 13, fontFamily: FONT.bold, letterSpacing: 0.4 },
  sectionCount: { fontSize: 12, fontFamily: FONT.semibold },

  listItem: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingVertical: 6, borderTopWidth: 1 },
  itemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, minHeight: 44 },
  checkbox: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  itemTextContent: { flex: 1, justifyContent: 'center' },
  itemName: { fontSize: 15, fontFamily: FONT.semibold },
  itemFor: { fontSize: 12, fontFamily: FONT.regular, marginTop: 1 },
  itemNameChecked: { textDecorationLine: 'line-through' },
  itemQty: { fontSize: 14, fontFamily: FONT.bold, marginLeft: 8, maxWidth: 120, textAlign: 'right' },

  doneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, height: 48, marginTop: 4 },
  doneHeaderText: { fontSize: 14, fontFamily: FONT.semibold },

  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  addInput: { flex: 1, height: 48, borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT.regular },
  addBtn: { width: 48, height: 48, borderRadius: 999, justifyContent: 'center', alignItems: 'center' },
  deleteBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  reserveContainer: { borderTopWidth: 1 },
  reserveHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 48 },
  reserveHeaderText: { fontSize: 14, fontFamily: FONT.semibold },
  reserveItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, borderTopWidth: 1 },
  reserveItemName: { fontSize: 15, fontFamily: FONT.medium, flex: 1 },
  reserveActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reactivateBtn: { height: 36, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 999, gap: 4 },
  reactivateBtnText: { fontSize: 13, fontFamily: FONT.bold },
});
