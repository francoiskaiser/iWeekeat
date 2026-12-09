import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, TouchableWithoutFeedback } from 'react-native';
import { AppModal } from '@/components/AppModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColors } from '@/hooks/useThemeColors';
import { SUCCESS, FONT } from '@/constants/theme';

export interface PickerOption {
  label: string;
  value: string;
}

interface NativePickerProps {
  label: string;
  selectedValue: string;
  onValueChange: (value: string) => void;
  options: PickerOption[];
  placeholder?: string;
  enabled?: boolean;
}

export interface NativePickerRef {
  open: () => void;
  close: () => void;
}

export const NativePicker = forwardRef<NativePickerRef, NativePickerProps>(({
  label,
  selectedValue,
  onValueChange,
  options,
  placeholder = "Sélectionner…",
  enabled = true,
}, ref) => {
  const [modalVisible, setModalVisible] = useState(false);
  const { isDarkMode, text, subText, card, border, successText } = useThemeColors();
  const th = useThemeColors();
  const sheetBg = card;
  const triggerBg = isDarkMode ? '#17110D' : '#fff';

  // Permet au composant parent (le Planificateur) de forcer l'ouverture du menu
  useImperativeHandle(ref, () => ({
    open: () => setModalVisible(true),
    close: () => setModalVisible(false)
  }));

  const selectedOption = options.find((o) => o.value === selectedValue);

  const handleSelect = (value: string) => {
    onValueChange(value);
    setModalVisible(false);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: text }]}>{label}</Text>

      {/* BOUTON DÉCLENCHEUR */}
      <TouchableOpacity
        style={[
          styles.triggerButton,
          { backgroundColor: triggerBg, borderColor: border },
          !enabled && { opacity: 0.6 },
        ]}
        onPress={() => enabled && setModalVisible(true)}
        activeOpacity={enabled ? 0.7 : 1}
      >
        <Text style={[styles.triggerText, { color: selectedOption ? text : '#7A685D' }]}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={enabled ? th.accentText : "#E6D3C6"} />
      </TouchableOpacity>

      {/* LE TIROIR BOTTOM SHEET */}
      <AppModal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          {/* Zone cliquable pour fermer le tiroir en cliquant dans le vide */}
          <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
            <View style={styles.modalBackdrop} />
          </TouchableWithoutFeedback>

          <View style={[styles.bottomSheet, { backgroundColor: sheetBg }]}>
            {/* Petite barre grise pour indiquer qu'on peut glisser/fermer */}
            <View style={[styles.dragIndicator, { backgroundColor: border }]} />

            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: text }]}>{label}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close-circle" size={28} color="#F1E2D8" />
              </TouchableOpacity>
            </View>

            {options.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={[styles.emptyText, { color: subText }]}>Aucune option disponible.</Text>
              </View>
            ) : (
              <FlatList
                data={options}
                keyExtractor={(item) => item.value}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContainer}
                renderItem={({ item }) => {
                  const isSelected = item.value === selectedValue;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.optionItem,
                        { borderBottomColor: border },
                        isSelected && styles.optionItemSelected,
                      ]}
                      onPress={() => handleSelect(item.value)}
                    >
                      <Text style={[styles.optionText, { color: text }, isSelected && styles.optionTextSelected]}>
                        {item.label}
                      </Text>
                      {isSelected && <Ionicons name="checkmark-circle" size={24} color={successText} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
            {/* Espace de sécurité pour les écrans sans bords (iPhone) */}
            <SafeAreaView edges={['bottom']} />
          </View>
        </View>
      </AppModal>
    </View>
  );
});

NativePicker.displayName = 'NativePicker';

const styles = StyleSheet.create({
  container: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    fontFamily: FONT.bold,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  triggerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 55,
  },
  triggerText: {
    fontSize: 16, fontFamily: FONT.regular,
    flex: 1,
  },
  // --- Bottom Sheet Styles ---
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(23, 17, 13, 0.5)', // Fond sombre transparent
  },
  bottomSheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    minHeight: '30%',
    maxHeight: '80%',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  dragIndicator: {
    width: 40,
    height: 5,
    borderRadius: 5,
    alignSelf: 'center',
    marginBottom: 15,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sheetTitle: {
    fontSize: 20,
    fontFamily: FONT.display,
  },
  closeButton: {
    padding: 4,
  },
  listContainer: {
    paddingBottom: 20,
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  optionItemSelected: {
    backgroundColor: '#257A3E10', // Fond vert très léger si sélectionné
    borderRadius: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 0,
    marginVertical: 4,
  },
  optionText: {
    fontSize: 17,
    fontFamily: FONT.medium,
  },
  optionTextSelected: {
    color: SUCCESS, // Vert Frais
    fontFamily: FONT.bold,
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16, fontFamily: FONT.regular,
  },
});