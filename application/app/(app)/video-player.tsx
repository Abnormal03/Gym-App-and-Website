import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/hooks/useTheme';
import { ScreenHeader } from '../../src/components/common/ScreenHeader';
import { VideoReportSheet } from '../../src/components/videos/VideoReportSheet';
import { providerService } from '../../src/services/provider.service';
import { conversationService } from '../../src/services/conversation.service';
import { youtubeEmbedUrl } from '../../src/utils/youtube';
import { BASE_URL } from '../../src/services/localBaseUrl';

export default function VideoPlayerScreen() {
  const params = useLocalSearchParams<{ url?: string; title?: string; note?: string; sender?: string; providerId?: string; threadId?: string; messageId?: string; reportTarget?: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const [reportOpen, setReportOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const url = typeof params.url === 'string' ? params.url : '';
  const embed = youtubeEmbedUrl(url);
  const youtubeReferer = (() => { try { return `${new URL(BASE_URL).origin}/`; } catch { return undefined; } })();
  const isChatVideo = params.reportTarget === 'CHAT';

  const replyInChat = () => {
    if (params.threadId) router.replace(`/chats/${encodeURIComponent(params.threadId)}`);
    else router.back();
  };

  const submitReport = async (reason: string) => {
    setReportOpen(false);
    try {
      if (isChatVideo && params.threadId && params.messageId) {
        await conversationService.reportVideo(params.threadId, params.messageId, reason);
      } else if (params.providerId) {
        await providerService.reportIntroVideo(Number(params.providerId), reason);
      }
      Alert.alert('Report sent', 'An admin will review this video.');
    } catch (failure) {
      Alert.alert('Unable to report video', failure instanceof Error ? failure.message : 'Please try again.');
    }
  };

  return <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
    <ScreenHeader title="Video" subtitle={isChatVideo ? 'Shared in chat' : 'Provider intro'} />
    <View style={styles.playerFrame}>
      {embed ? <WebView
        style={styles.webview}
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction
        javaScriptEnabled
        onError={() => setUnavailable(true)}
        onHttpError={(event) => { if (event.nativeEvent.statusCode >= 400) setUnavailable(true); }}
        domStorageEnabled
        setSupportMultipleWindows={false}
        source={{ uri: embed, ...(youtubeReferer ? { headers: { Referer: youtubeReferer } } : {}) }}
      /> : <View style={styles.broken}><Ionicons name="videocam-off-outline" size={38} color="#98a2b3" /><Text style={styles.brokenText}>This video is unavailable</Text></View>}
    </View>
    <View style={styles.content}>
      <Text style={[styles.title, { color: theme.foreground }]}>{params.title || 'YouTube video'}</Text>
      <Text style={[styles.subtitle, { color: theme.muted }]}>{isChatVideo ? `Shared by ${params.sender || 'your provider'}` : 'Provider intro video'}</Text>
      {params.note ? <View style={[styles.note, { backgroundColor: theme.card, borderColor: theme.border }]}><Text style={[styles.noteLabel, { color: theme.muted }]}>NOTE</Text><Text style={{ color: theme.foreground }}>{params.note}</Text></View> : null}
      {unavailable ? <Text style={[styles.unavailable, { color: theme.muted }]}>This video may have been removed or restricted. Try the original YouTube link.</Text> : null}
      <Pressable onPress={() => void Linking.openURL(url).catch(() => Alert.alert('Unable to open link'))} style={[styles.action, { borderColor: theme.border, backgroundColor: theme.card }]}>
        <Ionicons name="link-outline" size={20} color={theme.foreground} /><Text style={[styles.actionText, { color: theme.foreground }]}>Open original link</Text>
      </Pressable>
      <Pressable onPress={() => setReportOpen(true)} style={styles.report}><Text style={{ color: theme.error, fontWeight: '600' }}>Report video</Text></Pressable>
    </View>
    {isChatVideo ? <View style={[styles.footer, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Pressable onPress={replyInChat} style={[styles.reply, { backgroundColor: theme.primary }]}><Text style={styles.replyText}>Reply in chat</Text></Pressable>
    </View> : null}
    <VideoReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} onSelect={(reason) => void submitReport(reason)} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  playerFrame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#10151d' },
  webview: { flex: 1, backgroundColor: '#10151d' },
  broken: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  brokenText: { color: '#d0d5dd', fontSize: 15 },
  content: { flex: 1, padding: 20, gap: 12 },
  title: { fontSize: 21, fontWeight: '700' },
  subtitle: { fontSize: 15 },
  note: { borderWidth: 1, borderRadius: 14, padding: 15, gap: 6, marginTop: 8 },
  noteLabel: { fontSize: 12, fontWeight: '700' },
  unavailable: { fontSize: 14 },
  action: { minHeight: 54, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8 },
  actionText: { fontSize: 16, fontWeight: '600' },
  report: { alignItems: 'center', padding: 12 },
  footer: { borderTopWidth: 1, padding: 16 },
  reply: { minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  replyText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
