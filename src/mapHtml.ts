// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Builds the Leaflet map page. Pure function (no React Native), so it can be tested in a browser.
import { htmlDict, LOCALE, t as trs } from './i18n';
import type { Analysis } from './analysis';
import type { Theme } from './theme';
import type { OsmArea, OsmHut, OsmLift, OsmPiste } from './pistes';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAsset';

export const DIFF_COLOR = (t: Theme): Record<string, string> => ({
  novice: t.c.pisteGreen,
  easy: t.c.pisteBlue,
  intermediate: t.c.pisteRed,
  advanced: t.dark ? '#E6E6E6' : '#111111',
  expert: t.dark ? '#E6E6E6' : '#111111',
  freeride: t.c.pisteOrange,
  extreme: t.c.pisteOrange,
  unknown: '#8A8A8A',
});

/** Pistes and lifts near the track, as compact arrays for the page. */
function vectorData(area: OsmArea | null | undefined, analysis: Analysis) {
  if (!area || analysis.points.length === 0) return null;
  let s = 90, w = 180, n = -90, e = -180;
  for (const p of analysis.points) {
    s = Math.min(s, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); e = Math.max(e, p.lon);
  }
  const pad = 0.012; // ~1 km around the track
  const near = (b: number[]) => b[0] <= n + pad && b[2] >= s - pad && b[1] <= e + pad && b[3] >= w - pad;
  const r5 = (l: [number, number][]) => l.map(([a, o]) => [Math.round(a * 1e5) / 1e5, Math.round(o * 1e5) / 1e5]);
  return {
    pistes: area.pistes.filter((p) => near(p.bbox)).map((p) => ({ n: p.name, d: p.diff, l: p.lines.map(r5), a: p.areas.map(r5) })),
    lifts: area.lifts.filter((l) => near(l.bbox)).map((l) => ({ n: l.name, l: l.lines.map(r5) })),
    huts: (area.huts ?? []).filter((h) => near([h.lat, h.lon, h.lat, h.lon])).map((h) => [h.lat, h.lon, h.name, h.kind]),
  };
}

/** For 'pistes verzamelen': every piste/lift of a region, with done or not. */
export type CollectData = { pistes: OsmPiste[]; lifts: OsmLift[]; huts?: OsmHut[]; done: Set<string>; liftsDone: Set<string> };

function collectVec(c: CollectData) {
  const r5 = (l: [number, number][]) => l.map(([a, o]) => [Math.round(a * 1e5) / 1e5, Math.round(o * 1e5) / 1e5]);
  return {
    pistes: c.pistes.map((p) => ({ n: p.name, d: p.diff, l: p.lines.map(r5), a: p.areas.map(r5), x: c.done.has(p.key) ? 1 : 0 })),
    lifts: c.lifts.map((l) => ({ n: l.name, l: l.lines.map(r5), x: c.liftsDone.has(l.key) ? 1 : 0 })),
    huts: (c.huts ?? []).map((h) => [h.lat, h.lon, h.name, h.kind]),
  };
}

/** Base layers (shared with the piste map). Needs Leaflet loaded. */
export const BASES_JS = String.raw`// Esri grey canvas (no API key; CARTO basemaps now require one): base + labels, native tiles up to z16.
// Grey canvas with Esri relief shading blended in, so mountains show (multiply on light, screen on dark).
var ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/';
function canvas(k){var u=ESRI+'Canvas/World_'+k+'_Gray_';var o={maxZoom:19,maxNativeZoom:16,attribution:tr('© Esri, HERE, Garmin, USGS, © OpenStreetMap-bijdragers')};
 var hs=L.tileLayer(ESRI+'Elevation/World_Hillshade'+(k==='Dark'?'_Dark':'')+'/MapServer/tile/{z}/{y}/{x}',L.extend({zIndex:1,className:k==='Dark'?'hs-dark':'hs-light'},o));
 return L.layerGroup([L.tileLayer(u+'Base/MapServer/tile/{z}/{y}/{x}',L.extend({zIndex:0},o)),hs,L.tileLayer(u+'Reference/MapServer/tile/{z}/{y}/{x}',L.extend({zIndex:2},o))])}
// South Tyrol (Provincia Autonoma di Bolzano): 2023 aerial photos, ~20 cm, CC BY 4.0, WMS in Web Mercator.
var ST=[46.20,10.36,47.11,12.50];
function inST(a){return !!a&&a[0]>ST[0]&&a[0]<ST[2]&&a[1]>ST[1]&&a[1]<ST[3]}
function stOrtho(){return L.tileLayer.wms('https://geoservices.buergernetz.bz.it/mapproxy/p_bz-Orthoimagery/wms',{layers:'Aerial-2023-RGB',format:'image/jpeg',version:'1.3.0',maxZoom:20,tileSize:512,zoomOffset:-1,attribution:'Luchtfoto © Autonome Provinz Bozen – Südtirol (CC BY 4.0)'})}
var bases={
 'Topo':L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,subdomains:'abc',attribution:tr('© OpenStreetMap-bijdragers, © OpenTopoMap (CC-BY-SA)')}),
 'Terrein':L.tileLayer(ESRI+'World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,attribution:tr('© Esri, HERE, Garmin, USGS, © OpenStreetMap-bijdragers')}),
 'Satelliet':L.tileLayer(ESRI+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,attribution:tr('Beelden © Esri, Maxar, Earthstar Geographics')}),
 'Licht':canvas('Light'),
 'Donker':canvas('Dark')
};
`;

export function buildMapHtml(
  analysis: Analysis,
  t: Theme,
  area?: OsmArea | null,
  opts: { replay?: boolean; collect?: CollectData; photos?: [number, number][] } = {},
): string {
    const { points, segments, speed } = analysis;
    const step = Math.max(1, Math.floor(points.length / 3000)); // keep the page light
    const idx: number[] = [];
    for (let i = 0; i < points.length; i += step) idx.push(i);
    if (points.length && idx[idx.length - 1] !== points.length - 1) idx.push(points.length - 1);
    // compact track: [lat, lon, km/h, kind, seconds since start] with kind 0 other, 1 run, 2 lift
    const kindAt = new Array<number>(points.length).fill(0);
    segments.forEach((s) => {
      for (let i = s.start; i <= s.end; i++) kindAt[i] = s.kind === 'run' ? 1 : 2;
    });
    const t0 = points.length ? points[0].t : 0;
    const track = idx.map((i) => [+points[i].lat.toFixed(6), +points[i].lon.toFixed(6), Math.round(speed[i] * 3.6), kindAt[i], Math.round((points[i].t - t0) / 1000)]);
    const labels: { lat: number; lon: number; txt: string; kind: string }[] = [];
    let r = 0;
    let l = 0;
    segments.forEach((s) => {
      const n = s.kind === 'run' ? ++r : ++l;
      labels.push({ lat: points[s.start].lat, lon: points[s.start].lon, txt: `${trs(s.kind === 'run' ? 'Afdaling' : 'Lift')} ${n}`, kind: s.kind });
    });
    // fastest run, in positions of the (thinned) track, for a glow on the map
    let fast: [number, number] | null = null;
    const fs = segments.filter((x) => x.kind === 'run').sort((x, y) => y.maxSpeed - x.maxSpeed)[0];
    if (fs) {
      const a = idx.findIndex((i) => i >= fs.start);
      let b = -1;
      idx.forEach((i, k) => {
        if (i <= fs.end) b = k;
      });
      if (a >= 0 && b > a) fast = [a, b];
    }
    const data = JSON.stringify({
      track,
      fast,
      labels,
      run: t.c.run,
      lift: t.c.lift,
      other: t.c.other,
      defaultBase: t.darkMap ? 'Donker' : 'Topo',
      vec: opts.collect ? collectVec(opts.collect) : vectorData(area, analysis),
      collect: !!opts.collect,
      photos: opts.photos ?? [],
      replay: !!opts.replay,
      t0,
      diff: DIFF_COLOR(t),
      liftLine: t.dark ? '#C9D2DB' : '#333333',
      speedColors: t.c.speed,
      ui: { bg: t.c.surface, text: t.c.text, muted: t.c.muted, accent: t.c.accent, border: t.c.divider },
    });
    return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style>
<script>
var TRD=${JSON.stringify(htmlDict())};function tr(s){return TRD.hasOwnProperty(s)?TRD[s]:s}${LEAFLET_JS}</script>
<style>
html,body,#m{margin:0;height:100%;background:${t.c.surface};font-family:sans-serif}
#off{position:absolute;top:40%;width:100%;text-align:center;color:${t.c.muted}}
.bar{position:absolute;z-index:1000;display:flex;gap:4px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:10px;padding:3px}
.bar button{border:0;background:transparent;color:${t.c.text};font-size:12px;font-weight:600;padding:8px 9px;border-radius:8px;min-height:32px}
.bar button.on{background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'}}
#bases{top:8px;left:8px;flex-wrap:wrap;max-width:calc(100% - 24px)}
.hs-light{mix-blend-mode:multiply;opacity:.45}
.hs-dark{mix-blend-mode:screen;opacity:.35}
#modes{bottom:30px;left:8px}
.flag div{width:24px;height:24px;border-radius:12px;border:2px solid #fff;color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.cam div{width:30px;height:30px;border-radius:15px;background:#fff;border:2px solid ${t.c.accent};display:flex;align-items:center;justify-content:center;font-size:15px;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.leaflet-control-attribution{font-size:9px;line-height:1.3;max-width:100%}
.plbl div{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font:700 11px sans-serif;padding:1px 6px;border-radius:6px;box-shadow:0 1px 2px rgba(0,0,0,.35)}
.plbl .p{background:rgba(255,255,255,.93);color:#111;border-left:5px solid #888}
.plbl .l{background:#1A1A1A;color:#fff}
#legend{position:absolute;z-index:1000;bottom:30px;right:8px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:8px;padding:5px 7px;font-size:11px;color:${t.c.text};line-height:1.5}
#legend .big{font-size:15px;font-weight:700}
#legend i{display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle}
</style></head>
<body><div id="m"></div><div id="off">${trs('Kaart kon niet laden.')}</div>
<div class="bar" id="bases"></div><div class="bar" id="modes"></div><div id="legend"></div>
<script>
var d=${data};
var store={get:function(k,v){try{return localStorage.getItem(k)||v}catch(e){return v}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
if(window.L){document.getElementById('off').remove();
var m=L.map('m',{zoomControl:false,preferCanvas:true,attributionControl:true});
m.attributionControl.setPrefix(false);
${BASES_JS}
// names on pistes and lifts: placed greedily so they never overlap (lifts first, then long pistes)
var labelItems=[],plabels=L.layerGroup();
function layoutLabels(){
 plabels.clearLayers();
 if(!showPistes||m.getZoom()<13)return;
 var sz=m.getSize(),placed=[];
 labelItems.forEach(function(it){var q=m.latLngToContainerPoint(it.ll);
  if(q.x<0||q.y<0||q.x>sz.x||q.y>sz.y)return;
  var w=it.t.length*6.6+16,h=18;
  for(var i=0;i<placed.length;i++){var o=placed[i];if(Math.abs(q.x-o.x)<(w+o.w)/2+2&&Math.abs(q.y-o.y)<h+2)return}
  placed.push({x:q.x,y:q.y,w:w});
  L.marker(it.ll,{interactive:false,keyboard:false,icon:L.divIcon({className:'plbl',html:'<div class="'+it.k+'"'+(it.c?' style="border-left-color:'+it.c+'"':'')+'>'+it.t.replace(/[&<>"]/g,'')+'</div>',iconSize:[0,0]})}).addTo(plabels);
 });
}
// Pistes: own vector layer from cached OpenStreetMap data (works offline); without data nothing is drawn.
var pistes;
if(d.vec&&(d.vec.pistes.length||d.vec.lifts.length)){
 pistes=L.layerGroup();
 // collect mode: done pistes bold in their colour, the rest thin and faint
 d.vec.pistes.forEach(function(p){var c=d.diff[p.d]||d.diff.unknown;var nm=(p.n||tr('Piste zonder naam'))+(d.collect?(p.x?tr(' ✓ gereden'):tr(' · nog niet gereden')):'');
  var on=!d.collect||p.x;
  p.a.forEach(function(g){L.polygon(g,{color:c,weight:1,opacity:on?.5:.25,fillColor:c,fillOpacity:on?.12:.05,interactive:false}).addTo(pistes)});
  p.l.forEach(function(g){if(!d.collect)L.polyline(g,{color:'#FFFFFF',weight:7,opacity:.55,interactive:false}).addTo(pistes);L.polyline(g,{color:c,weight:d.collect?(p.x?6:2.5):4,opacity:d.collect?(p.x?.95:.45):.85,dashArray:d.collect&&!p.x?'3 6':(p.d==='freeride'||p.d==='extreme')?'4 6':null}).bindPopup(nm).addTo(pistes)});
 });
 d.vec.lifts.forEach(function(l){l.l.forEach(function(g){L.polyline(g,{color:d.liftLine,weight:d.collect&&l.x?3:2.5,opacity:d.collect&&!l.x?.4:.95,dashArray:'2 5'}).bindPopup(l.n+(d.collect?(l.x?' ✓':' · nog niet genomen'):'')).addTo(pistes)})});
 // huts and mountain restaurants
 (d.vec.huts||[]).forEach(function(h){L.circleMarker([h[0],h[1]],{radius:6,color:'#FFFFFF',weight:2,fillColor:h[3]==='hut'?'#8B5A2B':'#E08A00',fillOpacity:1}).bindPopup((h[3]==='hut'?tr('Berghut'):h[3]==='cafe'?'Café':h[3]==='bar'?'Bar':'Restaurant')+': '+h[2]).addTo(pistes)});
 m.attributionControl.addAttribution(tr('Pistes © OpenStreetMap-bijdragers (ODbL)'));
 // label anchors: lifts first, then pistes by length
 var ln=function(g){var a=0;for(var i=1;i<g.length;i++)a+=m.distance(g[i-1],g[i]);return a};
 d.vec.lifts.forEach(function(l){var g=l.l.slice().sort(function(a,b){return ln(b)-ln(a)})[0];if(g&&l.n)labelItems.push({ll:g[Math.floor(g.length/2)],t:l.n,k:'l',w:1e6+ln(g)})});
 d.vec.pistes.forEach(function(p){var g=p.l.slice().sort(function(a,b){return ln(b)-ln(a)})[0];if(g&&p.n)labelItems.push({ll:g[Math.floor(g.length/2)],t:p.n,k:'p',c:d.diff[p.d]||d.diff.unknown,w:ln(g)})});
 labelItems.sort(function(a,b){return b.w-a.w});
}else{
 pistes=L.layerGroup(); // no piste data for this area yet: nothing to draw (no third-party piste tiles)
}
if(inST(d.track[Math.floor(d.track.length/2)])) bases['Luchtfoto']=stOrtho();
var base=store.get('base',d.defaultBase); if(!bases[base]) base=d.defaultBase;
var showPistes=d.collect||store.get('pistes','1')==='1';
var mode=store.get('mode','soort');
bases[base].addTo(m); if(showPistes) pistes.addTo(m);
plabels.addTo(m);m.on('zoomend moveend',layoutLabels);
var trackLayer=L.layerGroup().addTo(m);
// photos of the day: a camera pin; tapping asks the app to show the photo
var photoLayer=L.layerGroup().addTo(m);
var camIcon=L.divIcon({className:'cam',html:'<div>📷</div>',iconSize:[30,30],iconAnchor:[15,15]});
d.photos.forEach(function(p,i){L.marker([p[0],p[1]],{icon:camIcon,zIndexOffset:500}).on('click',function(){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({photo:i}))}).addTo(photoLayer)});

function speedColorSafe(v){var c=d.speedColors;return v<15?c[0]:v<30?c[1]:v<45?c[2]:v<60?c[3]:c[4]}
// draw(n): only the first n track points (used by the opening animation); draw(): everything
function draw(n){
 trackLayer.clearLayers();
 var tr=d.track; if(tr.length<2){ legend(); return; }
 var full=!n; n=n||tr.length;
 if(full&&d.fast){ L.polyline(tr.slice(d.fast[0],d.fast[1]+1).map(function(p){return [p[0],p[1]]}),{color:d.ui.accent,weight:16,opacity:.28,lineCap:'round',interactive:false}).addTo(trackLayer); }
 if(mode==='snelheid'){
  for(var i=1;i<n;i++){
   L.polyline([[tr[i-1][0],tr[i-1][1]],[tr[i][0],tr[i][1]]],{color:tr[i][3]===2?d.other:speedColorSafe(tr[i][2]),weight:tr[i][3]===1?5:3,opacity:.95,dashArray:tr[i][3]===2?'5 6':null}).addTo(trackLayer);
  }
 }else{
  var groups=[],cur=null,kind=-1;
  for(var j=0;j<n;j++){
   if(tr[j][3]!==kind){ if(cur) cur.pts.push([tr[j][0],tr[j][1]]); kind=tr[j][3]; cur={kind:kind,pts:[]}; groups.push(cur); }
   cur.pts.push([tr[j][0],tr[j][1]]);
  }
  groups.forEach(function(g){
   var c=g.kind===1?d.run:g.kind===2?d.lift:d.other;
   L.polyline(g.pts,{color:c,weight:g.kind===1?5:g.kind===2?3:2,opacity:g.kind===0?.7:1,dashArray:g.kind===2?'6 6':null}).addTo(trackLayer);
  });
 }
 if(full){
  L.marker([tr[0][0],tr[0][1]],{icon:L.divIcon({className:'flag',html:'<div style="background:#1E8E3E">▶</div>',iconSize:[24,24],iconAnchor:[12,12]}),interactive:false}).addTo(trackLayer);
  var e=tr[tr.length-1];
  L.marker([e[0],e[1]],{icon:L.divIcon({className:'flag',html:'<div style="background:#0A0A0A">🏁</div>',iconSize:[24,24],iconAnchor:[12,12]}),interactive:false}).addTo(trackLayer);
 }
 if(full) d.labels.forEach(function(lb){ if(lb.kind==='run') L.circleMarker([lb.lat,lb.lon],{radius:4,color:'#fff',weight:1.5,fillColor:mode==='snelheid'?'#222':d.run,fillOpacity:1}).bindPopup(lb.txt).addTo(trackLayer); });
 legend();
}
function legend(){
 var el=document.getElementById('legend');
 if(d.collect){el.innerHTML='<div><i style="background:'+d.ui.text+';height:6px"></i>'+tr('gereden')+'</div><div><i style="background:'+d.ui.muted+';opacity:.5;height:2px"></i>'+tr('nog niet')+'</div>';return;}
 if(mode==='snelheid'){
  el.innerHTML=[['<15',d.speedColors[0]],['15–30',d.speedColors[1]],['30–45',d.speedColors[2]],['45–60',d.speedColors[3]],['60+',d.speedColors[4]]].map(function(x){return '<div><i style="background:'+x[1]+'"></i>'+x[0]+' km/u</div>'}).join('');
 }else{
  el.innerHTML='<div><i style="background:'+d.run+'"></i>'+tr('afdaling')+'</div><div><i style="background:'+d.lift+'"></i>'+tr('lift')+'</div><div><i style="background:'+d.other+'"></i>'+tr('overig')+'</div>';
 }
}
function buttons(){
 var b=document.getElementById('bases'); b.innerHTML='';
 Object.keys(bases).forEach(function(k){var e=document.createElement('button');e.textContent=tr(k);if(k===base)e.className='on';
  e.onclick=function(){m.removeLayer(bases[base]);base=k;bases[base].addTo(m);if(bases[base].bringToBack)bases[base].bringToBack();store.set('base',k);buttons()};b.appendChild(e)});
 if(d.collect) return;
 var p=document.createElement('button');p.textContent=tr('Pistes');if(showPistes)p.className='on';
 p.onclick=function(){showPistes=!showPistes;if(showPistes){pistes.addTo(m);draw();}else m.removeLayer(pistes);store.set('pistes',showPistes?'1':'0');layoutLabels();buttons()};b.appendChild(p);
 var md=document.getElementById('modes'); md.innerHTML='';
 function btn(txt,on,fn){var e=document.createElement('button');e.textContent=txt;if(on)e.className='on';e.onclick=fn;md.appendChild(e);}
 if(rp){
  btn(rp.playing?tr('Pauze'):tr('Afspelen'),false,function(){ if(!rp.playing && rp.tt>=d.track[d.track.length-1][4]){rp.tt=0;rp.i=0;} rp.playing=!rp.playing; buttons(); });
  btn(rp.speed+'×',true,function(){ rp.speed=rp.speed===60?300:rp.speed===300?1000:60; buttons(); });
  btn(tr('Sluit'),false,stopReplay);
  return;
 }
 [['soort','Soort'],['snelheid','Snelheid']].forEach(function(x){btn(tr(x[1]),x[0]===mode,function(){mode=x[0];store.set('mode',mode);draw();buttons()})});
 if(d.replay && d.track.length>1) btn(tr('▶ Afspelen'),false,startReplay);
}
// --- replay: a dot follows the day, with clock and speed; breaks of 5+ minutes are skipped ---
var rp=null;
function clockAt(sec){return new Date(d.t0+sec*1000).toLocaleTimeString('${LOCALE()}',{hour:'2-digit',minute:'2-digit'})}
function startReplay(){
 var tr=d.track; if(tr.length<2) return;
 rp={tt:0,speed:300,playing:true,last:null,i:0};
 rp.dot=L.circleMarker([tr[0][0],tr[0][1]],{radius:8,color:'#FFFFFF',weight:3,fillColor:d.ui.accent,fillOpacity:1}).addTo(m);
 m.setView([tr[0][0],tr[0][1]],Math.max(m.getZoom(),14));
 buttons(); rp.raf=requestAnimationFrame(step);
}
function stopReplay(){ if(!rp) return; cancelAnimationFrame(rp.raf); m.removeLayer(rp.dot); rp=null; buttons(); legend(); }
function step(ts){
 if(!rp) return;
 var tr=d.track, end=tr[tr.length-1][4];
 if(rp.playing){ if(rp.last!=null) rp.tt+=(ts-rp.last)/1000*rp.speed; rp.last=ts; } else rp.last=null;
 while(rp.i<tr.length-2 && tr[rp.i+1][4]<=rp.tt) rp.i++;
 if(rp.i<tr.length-1 && tr[rp.i+1][4]-tr[rp.i][4]>300 && rp.tt>tr[rp.i][4]+5) rp.tt=tr[rp.i+1][4];
 if(rp.tt>=end){ rp.tt=end; rp.i=tr.length-2; if(rp.playing){rp.playing=false; buttons();} }
 var a=tr[rp.i], b=tr[Math.min(rp.i+1,tr.length-1)], span=Math.max(1,b[4]-a[4]), f=Math.min(1,Math.max(0,(rp.tt-a[4])/span));
 var ll=L.latLng(a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f);
 rp.dot.setLatLng(ll);
 if(!m.getBounds().pad(-0.15).contains(ll)) m.panTo(ll,{animate:false});
 var kind=a[3]===1?'afdaling':a[3]===2?'lift':'';
 document.getElementById('legend').innerHTML='<div class="big">'+clockAt(rp.tt)+'</div><div>'+Math.round(a[2])+' '+tr('km/u')+(kind?' · '+kind:'')+'</div>';
 rp.raf=requestAnimationFrame(step);
}
// opening animation: the track draws itself in ~1.4 s (kind view only; the speed view has too many pieces)
function animate(){
 var tr=d.track;
 if(d.collect||tr.length<20||mode!=='soort'||store.get('anim','1')!=='1'){draw();return;}
 var s0=null,dur=1400;
 function f(ts){ if(s0==null)s0=ts; var k=Math.min(1,(ts-s0)/dur), e=1-Math.pow(1-k,3);
  if(k<1){ draw(Math.max(2,Math.floor(e*tr.length))); requestAnimationFrame(f); } else draw(); }
 requestAnimationFrame(f);
}
buttons(); animate();
if(d.collect&&d.vec&&d.vec.pistes.length){var bb=[];d.vec.pistes.forEach(function(p){p.l.forEach(function(g){g.forEach(function(x){bb.push(x)})})});m.fitBounds(L.latLngBounds(bb),{padding:[20,20]});}
else if(d.track.length>1){m.fitBounds(L.latLngBounds(d.track.map(function(p){return [p[0],p[1]]})),{padding:[40,40]});}
else{m.setView(d.track[0]?[d.track[0][0],d.track[0][1]]:[47.0,11.0],d.track.length?15:6);}
}</script></body></html>`;
}
