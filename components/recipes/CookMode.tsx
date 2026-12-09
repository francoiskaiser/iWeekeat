import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { AppModal } from '@/components/AppModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { useThemeColors } from '@/hooks/useThemeColors';
import { FONT } from '@/constants/theme';
import { findDurations, formatClock, formatDuration } from '@/utils/timers';
import type { Recipe } from '@/types';

interface Timer {
  id: number;
  label: string;
  step: number;
  /** Fin prevue (ms) ; null quand le minuteur est en pause. */
  endsAt: number | null;
  /** Secondes restantes au moment de la pause. */
  remaining: number;
  done: boolean;
}

interface Props {
  recipe: Recipe | null;
  onClose: () => void;
}

/** Garde l'ecran allume tant que le mode cuisine est affiche. */
function KeepAwake() {
  useKeepAwake('iweekeat-cook-mode', { suppressDeactivateWarnings: true });
  return null;
}

/**
 * Mode cuisine : une etape par ecran en grand texte, l'ecran qui reste
 * allume, les ingredients a portee de main et des minuteurs lances en
 * touchant une duree reperee dans l'etape.
 */
export function CookMode({ recipe, onClose }: Props) {
  const c = useThemeColors();
  const [step, setStep] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(Date.now());
  const nextId = useRef(1);

  // Chaque recette ouverte repart de la premiere etape.
  useEffect(() => {
    setStep(0); setShowIngredients(false); setChecked(new Set()); setTimers([]);
  }, [recipe?.id]);

  // Une seconde de tic-tac tant qu'un minuteur tourne.
  const running = timers.some((t) => t.endsAt !== null && !t.done);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  // Minuteur ecoule : il passe en « termine » et le telephone vibre.
  useEffect(() => {
    const finished = timers.filter((t) => t.endsAt !== null && !t.done && t.endsAt <= now);
    if (finished.length === 0) return;
    setTimers((prev) => prev.map((t) => (finished.some((f) => f.id === t.id) ? { ...t, done: true, endsAt: null, remaining: 0 } : t)));
    try { Vibration.vibrate(Platform.OS === 'web' ? [400, 200, 400, 200, 400] : [0, 400, 200, 400, 200, 400]); } catch { /* pas de vibreur */ }
  }, [now, timers]);

  const durations = useMemo(() => findDurations(recipe?.steps[step] ?? ''), [recipe, step]);

  if (!recipe) return null;
  const steps = recipe.steps;

  const isLast = step >= steps.length - 1;
  const remainingOf = (t: Timer) => (t.endsAt !== null ? (t.endsAt - now) / 1000 : t.remaining);

  const startTimer = (seconds: number) => {
    const id = nextId.current++;
    setTimers((prev) => [...prev, { id, label: `Étape ${step + 1} · ${formatDuration(seconds)}`, step, endsAt: Date.now() + seconds * 1000, remaining: seconds, done: false }]);
    setNow(Date.now());
  };
  const togglePause = (id: number) => setTimers((prev) => prev.map((t) => {
    if (t.id !== id || t.done) return t;
    return t.endsAt !== null
      ? { ...t, remaining: Math.max(0, (t.endsAt - Date.now()) / 1000), endsAt: null }
      : { ...t, endsAt: Date.now() + t.remaining * 1000 };
  }));
  const removeTimer = (id: number) => setTimers((prev) => prev.filter((t) => t.id !== id));

  const toggleIngredient = (i: number) => setChecked((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });

  return (
    <AppModal visible animationType="slide" onRequestClose={onClose}>
      <KeepAwake />
      <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]}>
        <View style={styles.topBar}>
          <TouchableOpacity style={[styles.roundBtn, { backgroundColor: c.accentSoft }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Quitter le mode cuisine">
            <Ionicons name="close" size={24} color={c.accentText} />
          </TouchableOpacity>
          <Text style={[styles.recipeTitle, { color: c.text }]} numberOfLines={1}>{recipe.title}</Text>
          <TouchableOpacity
            style={[styles.ingBtn, { backgroundColor: showIngredients ? c.text : c.accentSoft }]}
            onPress={() => setShowIngredients((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showIngredients }}
          >
            <Ionicons name="list" size={18} color={showIngredients ? c.background : c.accentText} />
            <Text style={[styles.ingBtnText, { color: showIngredients ? c.background : c.accentText }]}>Ingrédients</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progress} accessible accessibilityLabel={`Étape ${step + 1} sur ${steps.length}`}>
          {steps.map((_, i) => (
            <View key={i} style={[styles.progressSeg, { backgroundColor: i <= step ? c.primary : c.track }]} />
          ))}
        </View>

        {timers.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timersRow} style={{ flexGrow: 0 }}>
            {timers.map((t) => {
              const left = remainingOf(t);
              return (
                <View key={t.id} style={[styles.timer, { backgroundColor: t.done ? c.primary : c.card, borderColor: t.done ? c.primary : c.border }]}>
                  <TouchableOpacity onPress={() => togglePause(t.id)} disabled={t.done} style={styles.timerMain} accessibilityRole="button" accessibilityLabel={t.done ? `${t.label} terminé` : `${t.label}, ${formatClock(left)} restantes. ${t.endsAt === null ? 'Reprendre' : 'Mettre en pause'}`}>
                    <Ionicons name={t.done ? 'alarm' : t.endsAt === null ? 'play' : 'pause'} size={18} color={t.done ? c.onPrimary : c.accentText} />
                    <View>
                      <Text style={[styles.timerClock, { color: t.done ? c.onPrimary : c.text }]}>{t.done ? 'Terminé !' : formatClock(left)}</Text>
                      <Text style={[styles.timerLabel, { color: t.done ? c.onPrimary : c.subText }]}>{t.label}</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removeTimer(t.id)} style={styles.timerClose} accessibilityRole="button" accessibilityLabel="Supprimer ce minuteur">
                    <Ionicons name="close" size={18} color={t.done ? c.onPrimary : c.subText} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        )}

        {showIngredients ? (
          <ScrollView contentContainerStyle={styles.body}>
            <Text style={[styles.stepEyebrow, { color: c.accentText }]}>INGRÉDIENTS · {recipe.servings} PERS.</Text>
            <View style={[styles.ingCard, { backgroundColor: c.card }]}>
              {recipe.ingredients.map((ing, i) => {
                const done = checked.has(i);
                return (
                  <TouchableOpacity
                    key={`${ing.name}-${i}`}
                    style={[styles.ingRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.divider }]}
                    onPress={() => toggleIngredient(i)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                  >
                    <View style={[styles.check, { borderColor: done ? c.success : c.dashed }, done && { backgroundColor: c.success }]}>
                      {done && <Ionicons name="checkmark" size={16} color={c.card} />}
                    </View>
                    <Text style={[styles.ingName, { color: done ? c.done : c.text }, done && styles.struck]}>{ing.name}</Text>
                    {ing.quantity ? <Text style={[styles.ingQty, { color: c.subText }]}>{ing.quantity}</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.hint, { color: c.subText }]}>Coche ce qui est prêt sur le plan de travail.</Text>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.body}>
            <Text style={[styles.stepEyebrow, { color: c.accentText }]}>ÉTAPE {step + 1} SUR {steps.length}</Text>
            <Text style={[styles.stepText, { color: c.text }]} accessibilityRole="text">{steps[step]}</Text>
            {durations.length > 0 && (
              <View style={styles.durations}>
                {durations.map((d) => (
                  <TouchableOpacity
                    key={d.seconds}
                    style={[styles.durationBtn, { backgroundColor: c.accentSoft }]}
                    onPress={() => startTimer(d.seconds)}
                    accessibilityRole="button"
                    accessibilityLabel={`Lancer un minuteur de ${formatDuration(d.seconds)}`}
                  >
                    <Ionicons name="timer-outline" size={20} color={c.accentText} />
                    <Text style={[styles.durationText, { color: c.accentText }]}>Minuteur {formatDuration(d.seconds)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        )}

        <View style={[styles.footer, { borderTopColor: c.border }]}>
          <TouchableOpacity
            style={[styles.navBtn, styles.prevBtn, { borderColor: c.border, opacity: step === 0 ? 0.4 : 1 }]}
            onPress={() => { setShowIngredients(false); setStep((s) => Math.max(0, s - 1)); }}
            disabled={step === 0}
            accessibilityRole="button"
            accessibilityLabel="Étape précédente"
          >
            <Ionicons name="arrow-back" size={24} color={c.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navBtn, styles.nextBtn, { backgroundColor: c.primary }]}
            onPress={() => { setShowIngredients(false); if (isLast) onClose(); else setStep((s) => s + 1); }}
            accessibilityRole="button"
          >
            <Text style={[styles.nextText, { color: c.onPrimary }]}>{isLast ? 'Bon appétit !' : 'Étape suivante'}</Text>
            {!isLast && <Ionicons name="arrow-forward" size={22} color={c.onPrimary} />}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  roundBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  recipeTitle: { flex: 1, fontSize: 17, fontFamily: FONT.displayBold },
  ingBtn: { height: 48, paddingHorizontal: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  ingBtnText: { fontSize: 14, fontFamily: FONT.bold },

  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: 20, marginTop: 16 },
  progressSeg: { flex: 1, height: 6, borderRadius: 999 },

  timersRow: { gap: 8, paddingHorizontal: 20, paddingTop: 14 },
  timer: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1.5, paddingLeft: 12 },
  timerMain: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  timerClock: { fontSize: 18, fontFamily: FONT.bold },
  timerLabel: { fontSize: 11, fontFamily: FONT.semibold },
  timerClose: { width: 44, height: 52, alignItems: 'center', justifyContent: 'center' },

  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32 },
  stepEyebrow: { fontSize: 13, fontFamily: FONT.bold, letterSpacing: 1, marginBottom: 14 },
  stepText: { fontSize: 26, lineHeight: 37, fontFamily: FONT.medium },
  durations: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 28 },
  durationBtn: { height: 52, paddingHorizontal: 18, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 8 },
  durationText: { fontSize: 16, fontFamily: FONT.bold },

  ingCard: { borderRadius: 24, paddingHorizontal: 16 },
  ingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ingName: { flex: 1, fontSize: 18, fontFamily: FONT.semibold },
  ingQty: { fontSize: 16, fontFamily: FONT.medium },
  struck: { textDecorationLine: 'line-through' },
  hint: { fontSize: 13, fontFamily: FONT.regular, marginTop: 12, textAlign: 'center' },

  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1 },
  navBtn: { height: 60, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  prevBtn: { width: 60, borderWidth: 1.5 },
  nextBtn: { flex: 1, flexDirection: 'row', gap: 8 },
  nextText: { fontSize: 17, fontFamily: FONT.bold },
});
