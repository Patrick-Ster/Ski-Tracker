// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useMemo } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Analysis } from '../analysis';
import { buildMapHtml } from '../mapHtml';
import { useTheme } from '../theme';

// Leaflet map. Map views (base layers): Topo, Satelliet, Licht, Donker; overlay: Pistes (OpenSnowMap).
// Track colouring: by kind (run/lift) or by speed. Choices are remembered inside the map page.
// Needs internet for the tiles; the profiles elsewhere work offline.
export default function TrackMap({ analysis, height = 300 }: { analysis: Analysis; height?: number }) {
  const t = useTheme();
  const html = useMemo(() => buildMapHtml(analysis, t), [analysis, t]);

  return (
    <View
      style={{
        height,
        overflow: 'hidden',
        borderRadius: t.radius,
        borderWidth: t.borderWidth,
        borderColor: t.c.border,
        backgroundColor: t.c.surface,
      }}
    >
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://skitracker.app/' }}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        domStorageEnabled
        nestedScrollEnabled
      />
    </View>
  );
}
