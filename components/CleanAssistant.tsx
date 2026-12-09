import { StyleSheet, Text, View, TouchableOpacity, SafeAreaView } from "react-native";
import { AppModal } from '@/components/AppModal';
import { Ionicons } from "@expo/vector-icons";
import { CleanItem } from "@/context/AppContext";
import { useThemeColors } from "@/hooks/useThemeColors";
import { SUCCESS, FONT } from '@/constants/theme';

interface CleanAssistantProps {
  visible: boolean;
  item: CleanItem | null;
  progress: { current: number; total: number };
  onHaveIt: () => void;
  onNeedIt: () => void;
  onCancel: () => void;
}

export function CleanAssistant({
  visible,
  item,
  progress,
  onHaveIt,
  onNeedIt,
  onCancel,
}: CleanAssistantProps) {
  const { background, text, subText, card, border } = useThemeColors();
  const th = useThemeColors();

  if (!item) return null;

  const progressPercent = Math.round((progress.current / progress.total) * 100);

  // LOGIQUE VISUELLE INTELLIGENTE
  const isFood = !item.isExtra;
  const themeColor = isFood ? th.accentText : "#0B4A80"; // Orange pour la cuisine, Bleu pour la maison
  const iconName = isFood ? "restaurant-outline" : "home-outline";
  const questionText = isFood ? "Est-ce qu'il te reste…" : "As-tu encore du…";
  const locationText = isFood ? "dans tes placards ou ton frigo ?" : "en réserve ?";

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: background }]}>
        <View style={styles.container}>

          <View style={styles.header}>
            <View style={[styles.badgeContainer, { backgroundColor: themeColor + '15' }]}>
              <Ionicons name="scan-outline" size={16} color={themeColor} />
              <Text style={[styles.badgeText, { color: themeColor }]}>Inventaire en cours</Text>
            </View>

            <TouchableOpacity onPress={onCancel} style={styles.closeBtn} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
              <Ionicons name="close-circle" size={32} color={th.subText} />
            </TouchableOpacity>
          </View>

          <View style={styles.progressSection}>
            <View style={[styles.progressBarBg, { backgroundColor: border }]}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%`, backgroundColor: themeColor }]} />
            </View>
            <Text style={[styles.progressText, { color: subText }]}>
              Article {progress.current} sur {progress.total}
            </Text>
          </View>

          <View style={styles.body}>
            <View style={[styles.iconWrapper, { shadowColor: themeColor, backgroundColor: card }]}>
              <Ionicons name={iconName} size={60} color={themeColor} />
            </View>

            <Text style={[styles.question, { color: subText }]}>{questionText}</Text>
            <Text style={[styles.ingredient, { color: text }]}>{item.name}</Text>
            <Text style={[styles.question, { color: subText }]}>{locationText}</Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity 
              style={[styles.actionBtn, styles.btnHaveIt]} 
              onPress={onHaveIt}
              activeOpacity={0.7}
            >
              <Ionicons name="checkmark-circle-outline" size={24} color="#fff" />
              <Text style={styles.btnHaveItText}>Oui, j&apos;en ai déjà !</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionBtn, styles.btnNeedIt, { borderColor: themeColor }]} 
              onPress={onNeedIt}
              activeOpacity={0.7}
            >
              <Ionicons name="cart-outline" size={24} color={themeColor} />
              <Text style={[styles.btnNeedItText, { color: themeColor }]}>Non, il faut l&apos;acheter</Text>
            </TouchableOpacity>
          </View>

        </View>
      </SafeAreaView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 24,
    paddingTop: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
    marginTop: 10,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  badgeText: {
    fontSize: 14,
    fontFamily: FONT.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  closeBtn: {
    alignSelf: "center",
  },
  progressSection: {
    marginBottom: 40,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    fontFamily: FONT.semibold,
    textAlign: 'right',
  },
  body: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    marginTop: -40,
  },
  iconWrapper: {
    width: 100,
    height: 100,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    elevation: 4,
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  question: {
    fontSize: 20,
    textAlign: "center",
    fontFamily: FONT.medium,
  },
  ingredient: {
    fontSize: 36,
    fontFamily: FONT.display,
    textAlign: "center",
    marginVertical: 15,
    letterSpacing: -0.5,
  },
  actions: {
    gap: 16,
    paddingBottom: 24,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 20,
    gap: 10,
  },
  btnHaveIt: {
    backgroundColor: SUCCESS,
    elevation: 4,
    shadowColor: SUCCESS,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  btnHaveItText: {
    color: '#fff',
    fontSize: 18,
    fontFamily: FONT.bold,
  },
  btnNeedIt: {
    backgroundColor: '#fff',
    borderWidth: 2,
  },
  btnNeedItText: {
    fontSize: 18,
    fontFamily: FONT.bold,
  },
});