import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Share, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, ThemeMode } from '@/context/ThemeContext';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useAuth } from '@/context/AuthContext';
import { useRecipes } from '@/context/RecipesContext';
import { CommunityRules } from '@/components/recipes/CommunityRules';
import { FONT } from '@/constants/theme';

const THEME_CHOICES: { mode: ThemeMode; label: string; icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline' }[] = [
  { mode: 'auto', label: 'Auto', icon: 'phone-portrait-outline' },
  { mode: 'light', label: 'Clair', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Sombre', icon: 'moon-outline' },
];

export default function SettingsScreen() {
  const { accent } = useThemeColors();
  const { mode, setMode } = useTheme();
  const { isDarkMode, text: textColor, subText, background, card, border, activePill, onActivePill, primary, onPrimary, danger, dangerSoft } = useThemeColors();
  const { displayName, user, groupId, groupName, members, signOut, leaveGroup } = useAuth();
  const router = useRouter();

  const memberNames = Object.entries(members);

  const { blockedAuthors, unblock, ensureLoaded } = useRecipes();
  const [showRules, setShowRules] = useState(false);
  // Les auteurs bloques sont lus avec le reste du catalogue.
  useEffect(() => { ensureLoaded(); }, [ensureLoaded]);

  const confirmUnblock = (uid: string, name: string) => {
    Alert.alert(`Débloquer ${name} ?`, 'Ses recettes apparaîtront de nouveau dans le catalogue.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Débloquer', onPress: () => { unblock(uid).catch((e) => Alert.alert('Erreur', (e as Error).message)); } },
    ]);
  };

  const shareCode = () => {
    if (!groupId) return;
    Share.share({
      message: `Rejoins notre foyer sur iWeekeat avec le code ${groupId} !`,
    }).catch(() => { /* partage annule */ });
  };

  const confirmLeave = () => {
    Alert.alert(
      'Quitter le foyer',
      "Les plats, le semainier, les courses et l'agenda appartiennent au foyer : ils y resteront. Tu pourras ensuite en créer un ou en rejoindre un autre.",
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Quitter', style: 'destructive', onPress: () => { leaveGroup(); } },
      ],
    );
  };

  const confirmSignOut = () => {
    Alert.alert('Se déconnecter', 'Tes données resteront disponibles après reconnexion.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => { signOut(); } },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: card, borderColor: border }]}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Ionicons name="chevron-back" size={22} color={textColor} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: textColor }]}>Paramètres</Text>
        </View>

        <Text style={[styles.sectionLabel, { color: subText }]}>MON FOYER</Text>
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          <Text style={[styles.groupName, { color: textColor }]}>{groupName ?? 'Mon foyer'}</Text>
          <Text style={[styles.groupMeta, { color: subText }]}>
            {memberNames.length
              ? memberNames.map(([uid, name]) => (uid === user?.uid ? `${name} (toi)` : name)).join(' · ')
              : 'Chargement…'}
          </Text>

          <Text style={[styles.codeLabel, { color: subText }]}>Code de partage</Text>
          <View style={[styles.codeBox, { borderColor: border }]}>
            <Text style={[styles.codeText, { color: accent }]}>{groupId}</Text>
          </View>
          <Text style={[styles.codeHelp, { color: subText }]}>
            Transmets ce code à un proche pour qu&apos;il rejoigne le foyer et partage
            tes plats, ton semainier et tes courses.
          </Text>

          <TouchableOpacity style={[styles.shareBtn, { backgroundColor: primary }]} onPress={shareCode}>
            <Ionicons name="share-social-outline" size={18} color={onPrimary} />
            <Text style={[styles.shareBtnText, { color: onPrimary }]}>Partager le code</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.actionRow, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/group?change=1')}
          activeOpacity={0.7}
        >
          <Ionicons name="swap-horizontal" size={20} color={accent} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.actionTitle, { color: textColor }]}>Changer de foyer</Text>
            <Text style={[styles.actionSub, { color: subText }]}>
              Rejoindre celui d&apos;un proche avec son code, ou en créer un nouveau
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={subText} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.leaveBtn, { borderColor: dangerSoft }]} onPress={confirmLeave}>
          <Ionicons name="exit-outline" size={18} color={danger} />
          <Text style={[styles.leaveText, { color: danger }]}>Quitter ce foyer</Text>
        </TouchableOpacity>

        <Text style={[styles.sectionLabel, { color: subText }]}>COMMUNAUTÉ</Text>
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          <TouchableOpacity style={styles.row} onPress={() => setShowRules(true)}>
            <Text style={[styles.rowLabel, { color: textColor }]}>Charte de partage des recettes</Text>
            <Ionicons name="chevron-forward" size={18} color={subText} />
          </TouchableOpacity>
          <Text style={[styles.codeLabel, { color: subText }]}>Auteurs bloqués</Text>
          {blockedAuthors.length === 0 ? (
            <Text style={[styles.groupMeta, { color: subText }]}>Aucun auteur bloqué.</Text>
          ) : blockedAuthors.map((a) => (
            <View key={a.uid} style={[styles.row, { marginTop: 8 }]}>
              <Text style={[styles.rowLabel, { color: textColor }]}>{a.name}</Text>
              <TouchableOpacity onPress={() => confirmUnblock(a.uid, a.name)}>
                <Text style={[styles.unblockText, { color: accent }]}>Débloquer</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <Text style={[styles.sectionLabel, { color: subText }]}>AFFICHAGE</Text>
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          <Text style={[styles.rowLabel, { color: textColor }]}>Thème</Text>
          <View style={[styles.segment, { backgroundColor: background }]} accessibilityRole="radiogroup">
            {THEME_CHOICES.map((choice) => {
              const selected = mode === choice.mode;
              return (
                <TouchableOpacity
                  key={choice.mode}
                  style={[styles.segmentItem, selected && { backgroundColor: activePill }]}
                  onPress={() => setMode(choice.mode)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Ionicons name={choice.icon} size={18} color={selected ? onActivePill : subText} />
                  <Text style={[styles.segmentText, { color: selected ? onActivePill : subText }]}>{choice.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={[styles.groupMeta, { color: subText, marginTop: 8 }]}>
            {mode === 'auto' ? `Suit le réglage du téléphone (${isDarkMode ? 'sombre' : 'clair'} en ce moment).` : 'Gardé sur cet appareil.'}
          </Text>
        </View>

        <Text style={[styles.sectionLabel, { color: subText }]}>COMPTE</Text>
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          <Text style={[styles.rowLabel, { color: textColor }]}>{displayName}</Text>
          <Text style={[styles.groupMeta, { color: subText }]}>{user?.email}</Text>
          <TouchableOpacity style={[styles.signOutBtn, { borderColor: dangerSoft }]} onPress={confirmSignOut}>
            <Ionicons name="log-out-outline" size={18} color={danger} />
            <Text style={[styles.signOutText, { color: danger }]}>Se déconnecter</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <CommunityRules visible={showRules} onClose={() => setShowRules(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginBottom: 24 },
  backBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontFamily: FONT.display, letterSpacing: -0.5 },

  sectionLabel: { fontSize: 12, fontFamily: FONT.bold, letterSpacing: 0.8, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 24, padding: 18, marginBottom: 24, borderWidth: 1 },

  groupName: { fontSize: 18, fontFamily: FONT.bold },
  groupMeta: { fontSize: 13, fontFamily: FONT.regular, marginTop: 2 },

  codeLabel: { fontSize: 12, fontFamily: FONT.bold, marginTop: 18, marginBottom: 6 },
  codeBox: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  codeText: { fontSize: 28, fontFamily: FONT.display, letterSpacing: 6 },
  codeHelp: { fontSize: 13, fontFamily: FONT.regular, lineHeight: 19, marginTop: 10 },

  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, height: 48, marginTop: 14 },
  shareBtnText: { fontFamily: FONT.bold, fontSize: 15 },

  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, padding: 16, marginTop: -12, marginBottom: 10 },
  actionTitle: { fontSize: 15, fontFamily: FONT.bold },
  actionSub: { fontSize: 12, fontFamily: FONT.regular, lineHeight: 17, marginTop: 2 },
  leaveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, height: 48, marginBottom: 24, borderWidth: 1.5 },
  leaveText: { fontFamily: FONT.bold, fontSize: 14 },

  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { fontSize: 16, fontFamily: FONT.semibold },
  unblockText: { fontFamily: FONT.bold, fontSize: 14 },

  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, height: 48, marginTop: 16, borderWidth: 1.5 },
  signOutText: { fontFamily: FONT.bold, fontSize: 15 },

  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, marginTop: 10, gap: 4 },
  segmentItem: { flex: 1, height: 44, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segmentText: { fontSize: 14, fontFamily: FONT.semibold },
});
