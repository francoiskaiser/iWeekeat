import { useMemo, useState, useRef } from "react";
import { Alert, ScrollView, Text, View, StyleSheet, TouchableOpacity, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';
import { NativePicker, NativePickerRef, PickerOption } from "@/components/NativePicker";
import { useApp } from "@/context/AppContext";
import { DayPlan, Dish } from "@/types";
import { useThemeColors } from '@/hooks/useThemeColors';
import { buildWeekMenuText, shareText } from "@/utils/share";
import { WeekDay, addDays, buildWeek, getMonday, getWeekdayIndex, startOfDay, toDateKey } from "@/utils/date";
import { FONT } from '@/constants/theme';
import { WeekTemplates, TemplateWeek } from "@/components/WeekTemplates";

/** Nombre de semaines a venir que l'on peut preparer, en plus de la semaine en cours. */
const WEEKS_AHEAD = 3;

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function weekLabel(offset: number, days: WeekDay[], extended: boolean): string {
  if (offset === 0) return extended ? 'Cette semaine et la suivante' : 'Cette semaine';
  if (offset === 1 && !extended) return 'Semaine prochaine';
  const first = days[0].date;
  const last = days[days.length - 1].date;
  return `Du ${first.getDate()} au ${last.getDate()} ${MONTHS[last.getMonth()]}`;
}

export default function PlannerScreen() {
  const c = useThemeColors();
  const { forCategoryName } = c;

  const { data, addDayPlan, removeDayPlan, clearDay, resetWeekPlan, randomizeWeek } = useApp();
  const [weekOffset, setWeekOffset] = useState(0);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  // Index du repas en cours de modification ; null = ajout d'un nouveau repas.
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [draftDishId, setDraftDishId] = useState("");
  const dishPickerRef = useRef<NativePickerRef>(null);

  const [confirmModal, setConfirmModal] = useState({
    visible: false, title: "", message: "", icon: "alert-circle-outline", confirmText: "Confirmer", danger: false, onConfirm: () => {},
  });
  const closeConfirmModal = () => setConfirmModal(prev => ({ ...prev, visible: false }));
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const todayStart = startOfDay(today);

  // Du vendredi au dimanche, la premiere vue couvre aussi la semaine suivante :
  // c'est le moment ou l'on prepare la semaine qui vient.
  const extended = getWeekdayIndex(today) >= 4;
  // Jours affiches ; pour la premiere vue, seuls les jours a venir.
  const week = useMemo(() => {
    const monday = getMonday(today);
    if (weekOffset === 0) {
      return extended ? [...buildWeek(monday), ...buildWeek(addDays(monday, 7))] : buildWeek(monday);
    }
    return buildWeek(addDays(monday, 7 * (weekOffset + (extended ? 1 : 0))));
  }, [today, weekOffset, extended]);
  const visibleDays = useMemo(
    () => week.filter((d) => d.date.getTime() >= todayStart.getTime()),
    [week, todayStart]
  );

  // Semaines proposees dans les semaines types : celle en cours (jours a venir
  // seulement) et la suivante.
  const templateWeeks = useMemo<TemplateWeek[]>(() => {
    const thisWeek = buildWeek(getMonday(today));
    const nextWeek = buildWeek(addDays(getMonday(today), 7));
    return [
      { label: 'Cette semaine', dateKeys: thisWeek.map((d) => d.dateKey), allowedDateKeys: thisWeek.filter((d) => d.date.getTime() >= todayStart.getTime()).map((d) => d.dateKey) },
      { label: 'Semaine prochaine', dateKeys: nextWeek.map((d) => d.dateKey), allowedDateKeys: nextWeek.map((d) => d.dateKey) },
    ];
  }, [today, todayStart]);

  const categoryOptions = useMemo(() => data.categories.map((cat) => ({ label: cat.name, value: cat.id })), [data.categories]);
  const draftDishes = useMemo(() => data.dishes.filter((d) => d.categoryId === draftCategoryId), [data.dishes, draftCategoryId]);
  const dishOptions = useMemo(() => draftDishes.map((d) => ({ label: d.name, value: d.id })), [draftDishes]);

  const plannedCount = useMemo(
    () => visibleDays.filter((d) => (data.weekPlan[d.dateKey] ?? []).length > 0).length,
    [visibleDays, data.weekPlan]
  );

  // Idees pour un jour vide : des plats du foyer absents de la semaine
  // affichee, toujours les memes pour un jour donne.
  const ideasFor = (dateKey: string): Dish[] => {
    const used = new Set(week.flatMap((d) => (data.weekPlan[d.dateKey] ?? []).map((p) => p.dishId)));
    const pool = data.dishes.filter((d) => !used.has(d.id));
    if (pool.length === 0) return [];
    let seed = 0;
    for (const ch of dateKey) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const first = pool[seed % pool.length];
    const second = pool.length > 1 ? pool[(seed + 1 + (seed % (pool.length - 1))) % pool.length] : undefined;
    return second && second.id !== first.id ? [first, second] : [first];
  };

  const closeEditor = () => {
    setExpandedDay(null); setEditingIndex(null);
    setDraftCategoryId(""); setDraftDishId("");
  };

  const changeWeek = (delta: number) => {
    closeEditor();
    setWeekOffset((o) => Math.min(WEEKS_AHEAD, Math.max(0, o + delta)));
  };

  /** Ouvre l'editeur pour ajouter un repas a ce jour. */
  const openDayForAdd = (dateKey: string) => {
    if (expandedDay === dateKey && editingIndex === null) { closeEditor(); return; }
    setExpandedDay(dateKey);
    setEditingIndex(null);
    setDraftCategoryId(""); setDraftDishId("");
  };

  /** Ouvre l'editeur sur un repas deja present, pour le remplacer. */
  const openDayForEdit = (dateKey: string, index: number) => {
    if (expandedDay === dateKey && editingIndex === index) { closeEditor(); return; }
    const existing = (data.weekPlan[dateKey] ?? [])[index];
    setExpandedDay(dateKey);
    setEditingIndex(index);
    setDraftCategoryId(existing?.categoryId ?? "");
    setDraftDishId(existing?.dishId ?? "");
  };

  const handleCategoryChange = (categoryId: string) => {
    setDraftCategoryId(categoryId); setDraftDishId("");
    setTimeout(() => { dishPickerRef.current?.open(); }, 150);
  };

  const validateDay = () => {
    if (!expandedDay || !draftCategoryId || !draftDishId) { Alert.alert("Sélection incomplète", "Choisis une catégorie et un plat."); return; }
    addDayPlan(expandedDay, { categoryId: draftCategoryId, dishId: draftDishId }, editingIndex ?? undefined);
    closeEditor();
  };

  const removeCurrentMeal = () => {
    if (!expandedDay) return;
    if (editingIndex !== null) removeDayPlan(expandedDay, editingIndex);
    else clearDay(expandedDay);
    closeEditor();
  };

  const handleShare = () => {
    if (plannedCount === 0) { Alert.alert("Semaine vide", "Planifie au moins un repas avant de partager le menu."); return; }
    shareText(buildWeekMenuText(week, data));
  };
  const handleRandomize = () => {
    if (data.dishes.length === 0) { Alert.alert("Pas de plats", "Ajoute d'abord quelques plats dans l'onglet Plats."); return; }
    setConfirmModal({ visible: true, title: "Menu au hasard", message: "Remplir les jours affichés avec des plats choisis au hasard ?", icon: "shuffle", confirmText: "Remplir", danger: false, onConfirm: () => { randomizeWeek(visibleDays.map((d) => d.dateKey)); closeConfirmModal(); } });
  };
  const handleReset = () => {
    setConfirmModal({ visible: true, title: "Vider la semaine", message: "Effacer les repas prévus sur les jours affichés ?", icon: "trash-outline", confirmText: "Tout effacer", danger: true, onConfirm: () => { resetWeekPlan(visibleDays.map((d) => d.dateKey)); closeConfirmModal(); } });
  };

  const mealInfo = (plan: DayPlan) => {
    const category = data.categories.find((cat) => cat.id === plan.categoryId);
    const dish = data.dishes.find((d) => d.id === plan.dishId);
    return { name: dish?.name ?? "Plat inconnu", catName: category?.name ?? '', look: forCategoryName(category?.name) };
  };

  // Barre d'equilibre : une couleur par jour, celle du premier repas.
  const balance = visibleDays.map((d) => {
    const first = (data.weekPlan[d.dateKey] ?? [])[0];
    if (!first) return null;
    return mealInfo(first).look.strong;
  });

  const renderDay = (day: WeekDay) => {
    const meals = data.weekPlan[day.dateKey] ?? [];
    const isToday = day.dateKey === todayKey;
    const isExpanded = expandedDay === day.dateKey;
    const dateColor = isToday ? c.accentText : c.text;
    const ideas = meals.length === 0 ? ideasFor(day.dateKey) : [];

    return (
      <View key={day.dateKey} style={styles.dayBlock}>
        <View style={styles.dayRow}>
          <View style={styles.dateCol} accessible accessibilityLabel={`${isToday ? "Aujourd'hui, " : ''}${day.label} ${day.date.getDate()}`}>
            <Text style={[styles.dateShort, { color: isToday ? c.accentText : c.subText }]}>{isToday ? 'Auj.' : day.short}</Text>
            <Text style={[styles.dateNum, { color: dateColor }]}>{day.date.getDate()}</Text>
          </View>

          {meals.length > 0 ? (
            <View style={styles.mealsCol}>
              {meals.map((plan, index) => {
                const info = mealInfo(plan);
                const editing = isExpanded && editingIndex === index;
                return (
                  <TouchableOpacity
                    key={`${day.dateKey}-${index}`}
                    activeOpacity={0.8}
                    onPress={() => openDayForEdit(day.dateKey, index)}
                    accessibilityRole="button"
                    accessibilityLabel={`${info.name}, ${info.catName}. Modifier`}
                    style={[styles.mealTile, { backgroundColor: info.look.bg }, editing && { borderColor: info.look.fg, borderWidth: 2 }]}
                  >
                    <Ionicons name={info.look.icon as any} size={22} color={info.look.fg} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.mealName, { color: c.text }]} numberOfLines={1}>{info.name}</Text>
                      {!!info.catName && <Text style={[styles.mealCat, { color: info.look.fg }]} numberOfLines={1}>{info.catName}</Text>}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={[styles.emptyBox, { borderColor: c.dashed }]}>
              <TouchableOpacity
                style={[styles.addMealBtn, { backgroundColor: c.primary }]}
                onPress={() => openDayForAdd(day.dateKey)}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Ionicons name="add" size={18} color={c.onPrimary} />
                <Text style={[styles.addMealText, { color: c.onPrimary }]}>Ajouter un repas</Text>
              </TouchableOpacity>
              {ideas.length > 0 && (
                <View style={styles.ideasRow}>
                  <Text style={[styles.ideasLabel, { color: c.subText }]}>Idées :</Text>
                  {ideas.map((dish) => {
                    const look = forCategoryName(data.categories.find((cat) => cat.id === dish.categoryId)?.name);
                    return (
                      <TouchableOpacity
                        key={dish.id}
                        style={[styles.ideaChip, { borderColor: look.strong, backgroundColor: c.card }]}
                        onPress={() => addDayPlan(day.dateKey, { categoryId: dish.categoryId, dishId: dish.id })}
                        accessibilityRole="button"
                        accessibilityLabel={`Prévoir ${dish.name} ce jour-là`}
                      >
                        <Text style={[styles.ideaText, { color: c.text }]} numberOfLines={1}>{dish.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {meals.length > 0 && (
            <TouchableOpacity
              style={[styles.moreBtn, { backgroundColor: c.accentSoft }]}
              onPress={() => openDayForAdd(day.dateKey)}
              accessibilityRole="button"
              accessibilityLabel={`Ajouter un autre repas le ${day.label.toLowerCase()}`}
            >
              <Ionicons name="add" size={20} color={c.accentText} />
            </TouchableOpacity>
          )}
        </View>

        {isExpanded && (
          <View style={[styles.editor, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[styles.editorTitle, { color: c.text }]}>
              {editingIndex !== null ? 'Changer ce repas' : `Repas du ${day.label.toLowerCase()} ${day.date.getDate()}`}
            </Text>
            <NativePicker label="Catégorie" selectedValue={draftCategoryId} onValueChange={handleCategoryChange} options={categoryOptions as PickerOption[]} placeholder="Choisir une catégorie" />
            <NativePicker ref={dishPickerRef} label="Plat" selectedValue={draftDishId} onValueChange={setDraftDishId} options={dishOptions as PickerOption[]} placeholder={draftCategoryId ? "Choisir un plat" : "Choisis d'abord une catégorie"} enabled={!!draftCategoryId && dishOptions.length > 0} />
            <View style={styles.editorActions}>
              <TouchableOpacity style={[styles.btnValidate, { backgroundColor: c.primary }]} onPress={validateDay} accessibilityRole="button">
                <Text style={[styles.btnValidateText, { color: c.onPrimary }]}>
                  {editingIndex !== null ? 'Remplacer' : 'Ajouter'}
                </Text>
              </TouchableOpacity>
              {meals.length > 0 && (
                <TouchableOpacity style={[styles.btnClear, { backgroundColor: c.dangerSoft }]} onPress={removeCurrentMeal} accessibilityRole="button" accessibilityLabel={editingIndex !== null ? 'Retirer ce repas' : 'Vider ce jour'}>
                  <Ionicons name="trash-outline" size={20} color={c.danger} />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.btnCancel, { borderColor: c.border }]} onPress={closeEditor} accessibilityRole="button" accessibilityLabel="Fermer">
                <Ionicons name="close" size={20} color={c.subText} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  const iconButton = (icon: any, label: string, onPress: () => void) => (
    <TouchableOpacity style={[styles.iconBtn, { backgroundColor: c.accentSoft }]} onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={c.accentText} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: c.background }]} edges={["top"]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.text }]}>Semainier</Text>
        <View style={styles.headerActions}>
          {iconButton('bookmark-outline', 'Semaines types', () => setTemplatesOpen(true))}
          {iconButton('shuffle', 'Menu au hasard', handleRandomize)}
          {iconButton('share-social-outline', 'Partager le menu', handleShare)}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContainer}>
        <View style={[styles.weekNav, { backgroundColor: c.card }]}>
          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => changeWeek(-1)}
            disabled={weekOffset === 0}
            accessibilityRole="button"
            accessibilityLabel="Semaine précédente"
            accessibilityState={{ disabled: weekOffset === 0 }}
          >
            <Ionicons name="chevron-back" size={22} color={weekOffset === 0 ? c.border : c.text} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.weekLabel, { color: c.text }]}>{weekLabel(weekOffset, week, extended)}</Text>
            <Text style={[styles.weekSub, { color: c.subText }]}>
              {plannedCount} repas prévu{plannedCount > 1 ? 's' : ''} sur {visibleDays.length} jour{visibleDays.length > 1 ? 's' : ''}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => changeWeek(1)}
            disabled={weekOffset === WEEKS_AHEAD}
            accessibilityRole="button"
            accessibilityLabel="Semaine suivante"
            accessibilityState={{ disabled: weekOffset === WEEKS_AHEAD }}
          >
            <Ionicons name="chevron-forward" size={22} color={weekOffset === WEEKS_AHEAD ? c.border : c.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.balance} accessible accessibilityLabel={`Équilibre de la semaine : ${plannedCount} jour(s) planifié(s)`}>
          {balance.map((color, i) => (
            <View key={i} style={[styles.balanceSeg, { backgroundColor: color ?? c.track }]} />
          ))}
        </View>

        {visibleDays.map((day, i) => (
          // Dans la vue de fin de semaine, un intertitre marque le debut de la suivante.
          i > 0 && getWeekdayIndex(day.date) === 0 ? (
            <View key={`sep-${day.dateKey}`}>
              <Text style={[styles.weekSeparator, { color: c.subText }]}>SEMAINE PROCHAINE</Text>
              {renderDay(day)}
            </View>
          ) : renderDay(day)
        ))}

        {plannedCount > 0 && (
          <TouchableOpacity style={[styles.resetButton, { borderColor: c.border }]} onPress={handleReset} accessibilityRole="button">
            <Ionicons name="refresh-outline" size={18} color={c.danger} />
            <Text style={[styles.resetButtonText, { color: c.danger }]}>Vider ces jours</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <WeekTemplates visible={templatesOpen} onClose={() => setTemplatesOpen(false)} weeks={templateWeeks} />

      <Modal visible={confirmModal.visible} transparent animationType="fade" onRequestClose={closeConfirmModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: c.card }]}>
            <View style={[styles.modalIcon, { backgroundColor: confirmModal.danger ? c.dangerSoft : c.accentSoft }]}>
              <Ionicons name={confirmModal.icon as any} size={34} color={confirmModal.danger ? c.danger : c.accentText} />
            </View>
            <Text style={[styles.modalTitle, { color: c.text }]}>{confirmModal.title}</Text>
            <Text style={[styles.modalMessage, { color: c.subText }]}>{confirmModal.message}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalCancelBtn, { borderColor: c.border }]} onPress={closeConfirmModal} activeOpacity={0.7}>
                <Text style={[styles.modalCancelText, { color: c.text }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirmBtn, { backgroundColor: confirmModal.danger ? c.danger : c.primary }]} onPress={confirmModal.onConfirm} activeOpacity={0.7}>
                <Text style={[styles.modalConfirmText, { color: confirmModal.danger ? c.card : c.onPrimary }]}>{confirmModal.confirmText}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 32, fontFamily: FONT.display, letterSpacing: -0.5 },
  iconBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scrollContainer: { paddingHorizontal: 20, paddingBottom: 32 },

  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 999, padding: 2, marginBottom: 12 },
  weekArrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  weekLabel: { fontSize: 15, fontFamily: FONT.bold },
  weekSub: { fontSize: 12, fontFamily: FONT.medium, marginTop: 1 },

  balance: { flexDirection: 'row', gap: 4, height: 10, marginBottom: 14 },
  balanceSeg: { flex: 1, borderRadius: 999 },

  dayBlock: { marginBottom: 8 },
  weekSeparator: { fontSize: 12, fontFamily: FONT.bold, letterSpacing: 0.8, marginTop: 12, marginBottom: 10, marginLeft: 4 },
  dayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dateCol: { width: 44, alignItems: 'center', paddingTop: 10 },
  dateShort: { fontSize: 12, fontFamily: FONT.semibold },
  dateNum: { fontSize: 20, fontFamily: FONT.display, lineHeight: 24 },
  mealsCol: { flex: 1, gap: 6 },
  mealTile: { minHeight: 58, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: 'transparent' },
  mealName: { fontSize: 15, fontFamily: FONT.bold },
  mealCat: { fontSize: 12, fontFamily: FONT.semibold, marginTop: 1 },
  moreBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 7 },

  emptyBox: { flex: 1, borderWidth: 2, borderStyle: 'dashed', borderRadius: 20, padding: 10, gap: 8 },
  addMealBtn: { height: 44, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  addMealText: { fontSize: 14, fontFamily: FONT.bold },
  ideasRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  ideasLabel: { fontSize: 12, fontFamily: FONT.semibold },
  ideaChip: { minHeight: 36, maxWidth: 200, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, justifyContent: 'center' },
  ideaText: { fontSize: 12, fontFamily: FONT.bold },

  editor: { marginTop: 8, marginLeft: 54, padding: 16, borderRadius: 20, borderWidth: 1 },
  editorTitle: { fontSize: 15, fontFamily: FONT.bold, marginBottom: 6 },
  editorActions: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 },
  btnValidate: { flex: 1, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  btnValidateText: { fontFamily: FONT.bold, fontSize: 15 },
  btnClear: { width: 48, height: 48, borderRadius: 999, justifyContent: 'center', alignItems: 'center' },
  btnCancel: { width: 48, height: 48, borderRadius: 999, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },

  resetButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: 48, marginTop: 10, gap: 8, borderRadius: 999, borderWidth: 1 },
  resetButtonText: { fontFamily: FONT.semibold, fontSize: 14 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(23, 17, 13, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { borderRadius: 28, padding: 24, width: '100%', maxWidth: 340, alignItems: 'center' },
  modalIcon: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 22, fontFamily: FONT.display, marginBottom: 8, textAlign: 'center' },
  modalMessage: { fontSize: 15, fontFamily: FONT.regular, textAlign: 'center', lineHeight: 22, marginBottom: 22 },
  modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
  modalCancelBtn: { flex: 1, height: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalCancelText: { fontSize: 15, fontFamily: FONT.bold },
  modalConfirmBtn: { flex: 1, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  modalConfirmText: { fontSize: 15, fontFamily: FONT.bold },
});
