import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppProvider } from "@/context/AppContext";
import { useThemeColors } from "@/hooks/useThemeColors";
import { FONT } from '@/constants/theme';

// Config des onglets : nom de route -> icône + libellé
const TABS: Record<string, { icon: any; label: string }> = {
  index: { icon: "home", label: "Accueil" },
  calendar: { icon: "calendar", label: "Agenda" },
  planner: { icon: "restaurant", label: "Semainier" },
  edit: { icon: "book", label: "Plats" },
  shopping: { icon: "cart", label: "Courses" },
};

// Barre de navigation a la maniere d'Android : cinq onglets dont le nom reste
// toujours visible, et une pilule derriere l'icone de l'onglet actif.
function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();

  return (
    <View style={[styles.bar, { backgroundColor: c.card, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes
        .filter((route: any) => TABS[route.name])
        .map((route: any) => {
          const cfg = TABS[route.name];
          const routeIndex = state.routes.findIndex((r: any) => r.key === route.key);
          const isFocused = state.index === routeIndex;

          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={cfg.label}
              onPress={onPress}
              activeOpacity={0.8}
              style={styles.item}
            >
              <View style={[styles.pill, isFocused && { backgroundColor: c.activePill }]}>
                <Ionicons name={isFocused ? cfg.icon : `${cfg.icon}-outline`} size={22} color={isFocused ? c.onActivePill : c.subText} />
              </View>
              <Text style={[styles.label, { color: isFocused ? c.text : c.subText, fontFamily: isFocused ? FONT.bold : FONT.semibold }]}>{cfg.label}</Text>
            </TouchableOpacity>
          );
        })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <AppProvider>
      <Tabs backBehavior="history" screenOptions={{ headerShown: false }} tabBar={(props) => <CustomTabBar {...props} />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="calendar" />
        <Tabs.Screen name="planner" />
        <Tabs.Screen name="edit" />
        <Tabs.Screen name="shopping" />
      </Tabs>
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: 1, paddingTop: 10, paddingHorizontal: 4 },
  item: { flex: 1, alignItems: "center", gap: 4, minHeight: 52 },
  pill: { width: 56, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 12 },
});
