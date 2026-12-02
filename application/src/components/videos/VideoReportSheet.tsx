import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../hooks/useTheme';

const reasons = [
  ['SPAM', 'Spam'],
  ['INAPPROPRIATE', 'Inappropriate content'],
  ['MISLEADING', 'Misleading'],
  ['COPYRIGHT', 'Copyright concern'],
  ['OTHER', 'Other'],
] as const;

export function VideoReportSheet({ visible, onClose, onSelect }: {
  visible: boolean;
  onClose: () => void;
  onSelect: (reason: string) => void;
}) {
  const { theme } = useTheme();
  return <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.foreground }]}>Report this video</Text>
        <Text style={[styles.copy, { color: theme.muted }]}>Choose a reason. An admin will review your report.</Text>
        {reasons.map(([value, label]) => <Pressable key={value} onPress={() => onSelect(value)} style={[styles.option, { borderColor: theme.border }]}>
          <Text style={{ color: theme.foreground }}>{label}</Text>
        </Pressable>)}
        <Pressable onPress={onClose} style={styles.cancel}><Text style={{ color: theme.primary, fontWeight: '700' }}>Cancel</Text></Pressable>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, padding: 22, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  copy: { fontSize: 14, marginBottom: 5 },
  option: { borderWidth: 1, borderRadius: 12, padding: 14 },
  cancel: { alignItems: 'center', padding: 12 },
});
