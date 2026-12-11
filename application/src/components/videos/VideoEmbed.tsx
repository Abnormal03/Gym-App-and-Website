import { createElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

type Props = {
  uri: string;
  referer?: string;
  onError?: () => void;
};

export function VideoEmbed({ uri, referer, onError }: Props) {
  if (Platform.OS === 'web') {
    return createElement('iframe', {
      title: 'YouTube video player',
      src: uri,
      allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      allowFullScreen: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      onError,
      style: { width: '100%', height: '100%', border: 0, display: 'block', backgroundColor: '#10151d' },
    });
  }

  return (
    <WebView
      source={{ uri, ...(referer ? { headers: { Referer: referer } } : {}) }}
      style={styles.webView}
      allowsFullscreenVideo
      mediaPlaybackRequiresUserAction
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      onError={onError}
    />
  );
}

const styles = StyleSheet.create({ webView: { flex: 1, backgroundColor: '#10151d' } });
