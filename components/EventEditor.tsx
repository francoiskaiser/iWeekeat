import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View, KeyboardAvoidingView, Platform } from 'react-native';
import { AppModal } from '@/components/AppModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativePicker } from '@/components/NativePicker';
import { TimePicker } from '@/components/TimePicker';
import { useThemeColors } from '@/hooks/useThemeColors';
import { CalendarEvent, Recurrence } from '@/types';
import { parseDateKey } from '@/utils/calendar';
import { PRIMARY, DANGER, FONT } from '@/constants/theme';

const RECURRENCE_OPTIONS = [
  { label: 'Jamais', value: 'none' },
  { label: 'Chaque semaine', value: 'weekly' },
  { label: 'Chaque mois', value: 'monthly' },
  { label: 'Chaque année', value: 'yearly' },
];

const REMINDER_OPTIONS = [
  { label: 'Aucun rappel', value: '' },
  { label: "À l'heure de l'événement", value: '0' },
  { label: '15 minutes avant', value: '15' },
  { label: '1 heure avant', value: '60' },
  { label: 'La veille', value: '1440' },
];

interface Props {
  visible: boolean;
  dateKey: string;
  /** Evenement en cours de modification, ou null pour une creation. */
  event: CalendarEvent | null;
  members: Record<string, string>;
  memberColors: Record<string, string>;
  currentUid: string;
  onClose: () => void;
  onSave: (values: Omit<CalendarEvent, 'id'>) => void;
  onDelete: () => void;
  onDeleteOccurrence: () => void;
  onAddComment: (text: string) => void;
  onDeleteComment: (commentId: string) => void;
}

export function EventEditor({
  visible, dateKey, event, members, memberColors, currentUid,
  onClose, onSave, onDelete, onDeleteOccurrence, onAddComment, onDeleteComment,
}: Props) {
  const { isDarkMode, background, text, subText, card, border, accent } = useThemeColors();
  const th = useThemeColors();
  const inputBg = isDarkMode ? '#17110D' : '#fff';

  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [draftComment, setDraftComment] = useState('');
  const [assignedTo, setAssignedTo] = useState<string[]>([]);
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [reminder, setReminder] = useState('');
  const [error, setError] = useState<string | null>(null);

  // L'evenement est relu en continu depuis les donnees du foyer : sans cette
  // reference, le moindre commentaire recu reinitialiserait le formulaire et
  // effacerait une saisie en cours.
  const eventRef = useRef(event);
  eventRef.current = event;
  const eventId = event?.id ?? null;

  // Reinitialise le formulaire a l'ouverture, ou en changeant d'evenement.
  useEffect(() => {
    if (!visible) return;
    const event = eventRef.current;
    setTitle(event?.title ?? '');
    setAllDay(event ? event.allDay : true);
    setStart(event?.startTime ?? '');
    setEnd(event?.endTime ?? '');
    setLocation(event?.location ?? '');
    setNote(event?.note ?? '');
    setDraftComment('');
    setAssignedTo(event?.assignedTo ?? []);
    setRecurrence(event?.recurrence ?? 'none');
    setReminder(
      event?.reminderMinutes === null || event?.reminderMinutes === undefined
        ? ''
        : String(event.reminderMinutes),
    );
    setError(null);
  }, [visible, eventId]);

  const toggleMember = (uid: string) => {
    setAssignedTo((prev) => (prev.includes(uid) ? prev.filter((u) => u !== uid) : [...prev, uid]));
  };

  const dayLabel = parseDateKey(dateKey).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  const submit = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Donne un titre à l’événement.');
      return;
    }

    let startTime: string | undefined;
    let endTime: string | undefined;

    if (!allDay) {
      if (!start) {
        setError('Choisis une heure de début.');
        return;
      }
      startTime = start;

      if (end) {
        if (end <= start) {
          setError('L’heure de fin doit suivre celle de début.');
          return;
        }
        endTime = end;
      }
    }

    onSave({
      title: trimmedTitle,
      date: event?.date ?? dateKey,
      allDay,
      ...(startTime ? { startTime } : {}),
      ...(endTime ? { endTime } : {}),
      ...(location.trim() ? { location: location.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      assignedTo,
      recurrence,
      ...(event?.excludedDates ? { excludedDates: event.excludedDates } : {}),
      reminderMinutes: reminder === '' ? null : Number(reminder),
      createdBy: event?.createdBy ?? currentUid,
      // Le fil de discussion vit en dehors du formulaire : on le reconduit tel
      // quel pour ne pas l'effacer en enregistrant une modification.
      ...(event?.comments ? { comments: event.comments } : {}),
    });
  };

  const memberEntries = Object.entries(members);
  const isRecurring = (event?.recurrence ?? 'none') !== 'none';

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: background }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >

          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: accent }]}>{dayLabel}</Text>
              <Text style={[styles.title, { color: text }]}>
                {event ? 'Modifier' : 'Nouvel événement'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Ionicons name="close-circle" size={32} color={th.subText} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
          >

            <Text style={[styles.label, { color: text }]}>Titre</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: text }]}
              placeholder="Ex : Rendez-vous dentiste"
              placeholderTextColor={th.placeholder}
              value={title}
              onChangeText={setTitle}
            />

            <View style={[styles.switchRow, { backgroundColor: card, borderColor: border }]}>
              <Text style={[styles.switchLabel, { color: text }]}>Journée entière</Text>
              <Switch value={allDay} onValueChange={setAllDay} />
            </View>

            {!allDay && (
              <View style={styles.timeRow}>
                <View style={{ flex: 1 }}>
                  <TimePicker label="Début" value={start} onChange={setStart} placeholder="19:30" />
                </View>
                <View style={{ flex: 1 }}>
                  <TimePicker label="Fin" value={end} onChange={setEnd} placeholder="Optionnel" clearable />
                </View>
              </View>
            )}

            <Text style={[styles.label, { color: text }]}>Lieu (optionnel)</Text>
            <View style={[styles.inputRow, { backgroundColor: inputBg, borderColor: border }]}>
              <Ionicons name="location-outline" size={19} color={th.placeholder} />
              <TextInput
                style={[styles.inputRowText, { color: text }]}
                placeholder="Ex : Cabinet du Dr Martin, Nancy"
                placeholderTextColor={th.placeholder}
                value={location}
                onChangeText={setLocation}
              />
            </View>

            <Text style={[styles.label, { color: text }]}>Concerne</Text>
            <View style={styles.chips}>
              <TouchableOpacity
                style={[styles.chip, { borderColor: border, backgroundColor: card },
                  assignedTo.length === 0 && styles.chipActive]}
                onPress={() => setAssignedTo([])}
              >
                <Text style={[styles.chipText, { color: assignedTo.length === 0 ? '#fff' : subText }]}>
                  Tout le foyer
                </Text>
              </TouchableOpacity>
              {memberEntries.map(([uid, name]) => {
                const active = assignedTo.includes(uid);
                return (
                  <TouchableOpacity
                    key={uid}
                    style={[
                      styles.chip, styles.chipWithDot, { borderColor: border, backgroundColor: card },
                      active && { backgroundColor: memberColors[uid] ?? PRIMARY, borderColor: memberColors[uid] ?? PRIMARY },
                    ]}
                    onPress={() => toggleMember(uid)}
                  >
                    <View style={[styles.chipDot, { backgroundColor: active ? '#fff' : (memberColors[uid] ?? '#7A685D') }]} />
                    <Text style={[styles.chipText, { color: active ? '#fff' : subText }]}>
                      {uid === currentUid ? `${name} (moi)` : name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.pickerBlock}>
              <NativePicker
                label="Répéter"
                selectedValue={recurrence}
                onValueChange={(v) => setRecurrence(v as Recurrence)}
                options={RECURRENCE_OPTIONS}
              />
              <NativePicker
                label="Rappel"
                selectedValue={reminder}
                onValueChange={setReminder}
                options={REMINDER_OPTIONS}
                placeholder="Aucun rappel"
              />
            </View>

            <Text style={[styles.label, { color: text }]}>Note (optionnel)</Text>
            <TextInput
              style={[styles.input, styles.noteInput, { backgroundColor: inputBg, borderColor: border, color: text }]}
              placeholder="Adresse, précisions…"
              placeholderTextColor={th.placeholder}
              multiline
              value={note}
              onChangeText={setNote}
            />

            {error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={th.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <TouchableOpacity style={styles.saveBtn} onPress={submit}>
              <Ionicons name="checkmark" size={20} color="#fff" />
              <Text style={styles.saveBtnText}>Enregistrer</Text>
            </TouchableOpacity>

            {event && (
              <View style={styles.commentsBlock}>
                <Text style={[styles.label, { color: text }]}>Discussion</Text>

                {(event.comments ?? []).length === 0 ? (
                  <Text style={[styles.noComments, { color: subText }]}>
                    Aucun message. Utilise ce fil pour vous mettre d&apos;accord sur cet événement.
                  </Text>
                ) : (
                  (event.comments ?? []).map((comment) => {
                    const mine = comment.uid === currentUid;
                    const author = mine ? 'Moi' : (members[comment.uid] ?? 'Membre');
                    const color = memberColors[comment.uid] ?? '#7A685D';
                    return (
                      <View key={comment.id} style={[styles.comment, { backgroundColor: card, borderColor: border }]}>
                        <View style={[styles.commentBar, { backgroundColor: color }]} />
                        <View style={{ flex: 1 }}>
                          <View style={styles.commentHead}>
                            <Text style={[styles.commentAuthor, { color }]}>{author}</Text>
                            <Text style={[styles.commentDate, { color: subText }]}>
                              {new Date(comment.at).toLocaleDateString('fr-FR', {
                                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                              })}
                            </Text>
                          </View>
                          <Text style={[styles.commentText, { color: text }]}>{comment.text}</Text>
                        </View>
                        {mine && (
                          <TouchableOpacity
                            onPress={() => onDeleteComment(comment.id)}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          >
                            <Ionicons name="close" size={16} color={th.subText} />
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })
                )}

                <View style={[styles.inputRow, { backgroundColor: inputBg, borderColor: border }]}>
                  <TextInput
                    style={[styles.inputRowText, { color: text }]}
                    placeholder="Écrire un message…"
                    placeholderTextColor={th.placeholder}
                    value={draftComment}
                    onChangeText={setDraftComment}
                    onSubmitEditing={() => { onAddComment(draftComment); setDraftComment(''); }}
                    returnKeyType="send"
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, !draftComment.trim() && { opacity: 0.4 }]}
                    disabled={!draftComment.trim()}
                    onPress={() => { onAddComment(draftComment); setDraftComment(''); }}
                  >
                    <Ionicons name="send" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {event && (
              <>
                {isRecurring && (
                  <TouchableOpacity style={styles.deleteGhost} onPress={onDeleteOccurrence}>
                    <Ionicons name="calendar-clear-outline" size={18} color={th.danger} />
                    <Text style={styles.deleteGhostText}>Supprimer cette occurrence seulement</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.deleteGhost} onPress={onDelete}>
                  <Ionicons name="trash-outline" size={18} color={th.danger} />
                  <Text style={styles.deleteGhostText}>
                    {isRecurring ? 'Supprimer toute la série' : "Supprimer l'événement"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingTop: 14, paddingBottom: 8 },
  eyebrow: { fontSize: 13, color: PRIMARY, fontFamily: FONT.bold, textTransform: 'capitalize' },
  title: { fontSize: 24, fontFamily: FONT.display, letterSpacing: -0.5, marginTop: 2 },
  scroll: { paddingHorizontal: 22, paddingBottom: 220 },

  label: { fontSize: 13, fontFamily: FONT.bold, marginBottom: 7, marginTop: 16, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 15, height: 52, fontSize: 16, fontFamily: FONT.regular },
  timeRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  noteInput: { height: 90, paddingTop: 14, textAlignVertical: 'top' },

  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, marginTop: 18 },
  switchLabel: { fontSize: 15, fontFamily: FONT.bold },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, height: 52 },
  inputRowText: { flex: 1, fontSize: 16, fontFamily: FONT.regular },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
  chipWithDot: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chipDot: { width: 9, height: 9, borderRadius: 5 },

  commentsBlock: { marginTop: 6 },
  noComments: { fontSize: 13, fontFamily: FONT.regular, lineHeight: 19, marginBottom: 12, marginHorizontal: 4 },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 8 },
  commentBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  commentAuthor: { fontSize: 13, fontFamily: FONT.bold },
  commentDate: { fontSize: 11, fontFamily: FONT.semibold },
  commentText: { fontSize: 14, fontFamily: FONT.regular, lineHeight: 19 },
  sendBtn: { backgroundColor: PRIMARY, width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { fontSize: 14, fontFamily: FONT.bold },

  pickerBlock: { marginTop: 22 },

  errorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FDE7E4', borderColor: '#F6C9C3', borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 18 },
  errorText: { flex: 1, color: '#B42318', fontSize: 14, lineHeight: 19, fontFamily: FONT.semibold },

  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: PRIMARY, borderRadius: 999, paddingVertical: 16, marginTop: 26 },
  saveBtnText: { color: '#fff', fontSize: 16, fontFamily: FONT.bold },

  deleteGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: '#F6C9C3' },
  deleteGhostText: { color: DANGER, fontSize: 14, fontFamily: FONT.bold },
});
