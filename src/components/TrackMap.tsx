// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Analysis } from '../analysis';

// Leaflet map with OpenTopoMap (contour lines) + OpenSnowMap piste overlay. Needs internet for the tiles;
// the altitude profile below the map works offline.
export default function TrackMap({ analysis, height = 320 }: { analysis: Analysis; height?: number }) {
  const html = useMemo(() => {
    const { points, segments } = analysis;
    const step = Math.max(1, Math.floor(points.length / 3000)); // keep the page light
    const thin = (from: number, to: number) => {
      const out: [number, number][] = [];
      for (let i = from; i <= to; i += step) out.push([+points[i].lat.toFixed(6), +points[i].lon.toFixed(6)]);
      out.push([+points[to].lat.toFixed(6), +points[to].lon.toFixed(6)]);
      return out;
    };
    const all = points.length ? thin(0, points.length - 1) : [];
    const segs = segments.map((s, i) => ({
      kind: s.kind,
      n: segments.slice(0, i + 1).filter((x) => x.kind === s.kind).length,
      line: thin(s.start, s.end),
    }));
    const data = JSON.stringify({ all, segs });
    return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#e8eef3;font-family:sans-serif}
#off{position:absolute;top:40%;width:100%;text-align:center;color:#555}</style></head>
<body><div id="m"></div><div id="off">Kaart laden… (internet nodig)</div><script>
var d=${data};
if(window.L){document.getElementById('off').remove();
var m=L.map('m',{zoomControl:false});
L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,subdomains:'abc',attribution:'© OpenStreetMap-bijdragers, © OpenTopoMap (CC-BY-SA)'}).addTo(m);
L.tileLayer('https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© OpenSnowMap.org'}).addTo(m);
if(d.all.length>1){
L.polyline(d.all,{color:'#777',weight:2,opacity:.6}).addTo(m);
d.segs.forEach(function(s){
 L.polyline(s.line,{color:s.kind==='run'?'#d32f2f':'#1565c0',weight:s.kind==='run'?4:3,dashArray:s.kind==='lift'?'6 6':null})
  .bindPopup((s.kind==='run'?'Afdaling ':'Lift ')+s.n).addTo(m);});
m.fitBounds(L.polyline(d.all).getBounds(),{padding:[20,20]});
}else{m.setView(d.all[0]||[47.0,11.0],d.all.length?15:6);}
}</script></body></html>`;
  }, [analysis]);

  return (
    <View style={[styles.wrap, { height }]}>
      <WebView originWhitelist={['*']} source={{ html, baseUrl: 'https://skitracker.app/' }} style={styles.web} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#e8eef3' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
