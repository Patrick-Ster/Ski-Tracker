// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useMemo } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Analysis } from '../analysis';
import { buildMapHtml, CollectData } from '../mapHtml';
import { useTheme } from '../theme';
import type { OsmArea } from '../pistes';

// Leaflet map. Map views (base layers): Topo, Satelliet, Licht, Donker; overlay: Pistes (own vector layer).
// Track colouring: by kind (run/lift) or by speed. Choices are remembered inside the map page.
// Leaflet is bundled and the piste layer comes from cached OSM data, so the map and pistes work
// offline; background tiles come from the network, or from the WebView cache when seen before.
export default function TrackMap({
  analysis,
  area,
  height = 300,
  replay = false,
  collect,
  photos,
  onPhoto,
}: {
  analysis: Analysis;
  area?: OsmArea | null;
  height?: number;
  replay?: boolean;
  collect?: CollectData;
  photos?: [number, number][];
  onPhoto?: (index: number) => void;
}) {
  const t = useTheme();
  const html = useMemo(() => buildMapHtml(analysis, t, area, { replay, collect, photos }), [analysis, t, area, replay, collect, photos]);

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
        source={{ html, baseUrl: 'https://github.com/Patrick-Ster/Ski-Tracker/' }}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        domStorageEnabled
        cacheEnabled
        cacheMode="LOAD_CACHE_ELSE_NETWORK"
        nestedScrollEnabled
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data) as { photo?: number };
            if (m.photo != null) onPhoto?.(m.photo);
          } catch {
            // ignore
          }
        }}
      />
    </View>
  );
}
