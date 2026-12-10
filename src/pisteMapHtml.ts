// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Leaflet page for the piste map: every piste, lift and hut of a ski area, your position and a route.
// The app talks to it with injected calls (setPos, setStart, setRoute, focus) and gets taps back
// as postMessage ({dest}, {start}). Pure function, tested in a browser.
import type { Theme } from './theme';
import type { OsmArea } from './pistes';
import { DIFF_WORD } from './pistes';
import { hoursLabel } from './closuresCore';
import { BASES_JS, DIFF_COLOR } from './mapHtml';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAsset';

const r5 = (l: [number, number][]) => l.map(([a, o]) => [Math.round(a * 1e5) / 1e5, Math.round(o * 1e5) / 1e5]);

export function buildPisteMapHtml(area: OsmArea, t: Theme): string {
  const data = JSON.stringify({
    pistes: area.pistes.map((p) => ({ n: p.name, d: p.diff, w: DIFF_WORD[p.diff] ?? '', l: p.lines.map(r5), a: p.areas.map(r5) })),
    lifts: area.lifts.map((l) => ({ n: l.name, l: l.lines.map(r5), ...(l.hours ? { h: hoursLabel(l.hours) } : {}) })),
    huts: (area.huts ?? []).map((h) => [h.lat, h.lon, h.name, h.kind]),
    diff: DIFF_COLOR(t),
    liftLine: t.dark ? '#C9D2DB' : '#333333',
    defaultBase: 'Pistekaart',
    ui: { bg: t.c.surface, text: t.c.text, muted: t.c.muted, accent: t.c.accent, border: t.c.divider, onAccent: t.dark ? '#06222E' : '#FFFFFF' },
  });
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style>
<script>${LEAFLET_JS}</script>
<style>
html,body,#m{margin:0;height:100%;background:${t.c.surface};font-family:sans-serif}
#off{position:absolute;top:40%;width:100%;text-align:center;color:${t.c.muted}}
.bar{position:absolute;z-index:1000;display:flex;gap:4px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:10px;padding:3px}
.bar button{border:0;background:transparent;color:${t.c.text};font-size:12px;font-weight:600;padding:8px 9px;border-radius:8px;min-height:32px}
.bar button.on{background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'}}
#bases{top:8px;left:8px;flex-wrap:nowrap;overflow-x:auto;max-width:calc(100% - 24px);scrollbar-width:none}
#bases button{white-space:nowrap;flex:none}
#me{bottom:30px;left:8px}
#me button{font-size:18px;padding:6px 10px}
.hs-light{mix-blend-mode:multiply;opacity:.45}
.hs-snow{mix-blend-mode:multiply;opacity:.6}
.lbl.lift{background:#1A1A1A;color:#fff;font-size:10px;padding:0 5px}
.hs-dark{mix-blend-mode:screen;opacity:.35}
.leaflet-control-attribution{font-size:9px;line-height:1.3;max-width:100%}
#legend{position:absolute;z-index:1000;bottom:30px;right:8px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:8px;padding:5px 7px;font-size:11px;color:${t.c.text};line-height:1.5}
#legend i{display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle}
.lbl{background:rgba(255,255,255,.85);border:0;box-shadow:none;padding:0 4px;font-size:11px;font-weight:700;color:#111;border-radius:4px}
.lbl:before{display:none}
.arr{font-size:14px;font-weight:900;line-height:14px;text-shadow:0 0 2px #fff,0 0 2px #fff}
.flag div{width:26px;height:26px;border-radius:13px;border:2px solid #fff;color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.pop b{font-size:14px}.pop button{display:block;width:100%;margin-top:6px;border:0;border-radius:8px;padding:9px 10px;font-size:13px;font-weight:700;background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'}}
.pop button.sec{background:#E8ECEF;color:#111}
.stop div{min-width:22px;height:22px;padding:0 3px;border-radius:11px;border:2px solid #fff;background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'};font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.4)}
</style></head>
<body><div id="m"></div><div id="off">Kaart kon niet laden.</div>
<div class="bar" id="bases"></div><div class="bar" id="me"><button id="meb">◎</button></div><div id="legend"></div>
<script>
var d=${data};
var store={get:function(k,v){try{return localStorage.getItem(k)||v}catch(e){return v}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
function post(o){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(o))}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
if(window.L){document.getElementById('off').remove();
var m=L.map('m',{zoomControl:false,preferCanvas:true,attributionControl:true});
m.attributionControl.setPrefix(false);
${BASES_JS}
// own 'Pistekaart' style: pale snow with relief shading (online); pistes and lifts drawn on top like a trail map
var b2={'Pistekaart':L.layerGroup([L.tileLayer(ESRI+'Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:16,className:'hs-snow',attribution:'Reliëf © Esri'})])};
Object.keys(bases).forEach(function(k){b2[k]=bases[k]});bases=b2;
var all=[];d.pistes.forEach(function(p){p.l.forEach(function(g){g.forEach(function(x){all.push(x)})})});d.lifts.forEach(function(l){l.l.forEach(function(g){g.forEach(function(x){all.push(x)})})});
var bounds=all.length?L.latLngBounds(all):null;
if(bounds&&inST([bounds.getCenter().lat,bounds.getCenter().lng])) bases['Luchtfoto']=stOrtho();
var base=store.get('pbase2',d.defaultBase); if(!bases[base]) base=d.defaultBase;
bases[base].addTo(m);
var pm=false;function setBase(){pm=base==='Pistekaart';m.getContainer().style.background=pm?'#EEF3F8':''}setBase();
var vec=L.layerGroup().addTo(m), labels=L.layerGroup(), arrows=L.layerGroup();
function popup(html){return '<div class="pop">'+html+'</div>'}
function bearing(a,b){var y=Math.sin((b[1]-a[1])*Math.PI/180)*Math.cos(b[0]*Math.PI/180),x=Math.cos(a[0]*Math.PI/180)*Math.sin(b[0]*Math.PI/180)-Math.sin(a[0]*Math.PI/180)*Math.cos(b[0]*Math.PI/180)*Math.cos((b[1]-a[1])*Math.PI/180);return Math.atan2(y,x)*180/Math.PI}
function len(g){var s=0;for(var i=1;i<g.length;i++)s+=m.distance(g[i-1],g[i]);return s}
function col(k){return pm&&(k==='advanced'||k==='expert')?'#1A1A1A':(d.diff[k]||d.diff.unknown)}
function draw(){
vec.clearLayers();labels.clearLayers();arrows.clearLayers();
d.pistes.forEach(function(p,i){
 var c=col(p.d), off=p.d==='freeride'||p.d==='extreme';
 var html=popup('<b>'+esc(p.n||'Piste zonder naam')+'</b>'+(p.w?'<br>'+esc(p.w):'')+(off?'<br>Buiten de piste, niet in routes':'<button onclick="post({dest:{t:\\'p\\',i:'+i+'}});m.closePopup()">Route naar begin van deze piste</button>'));
 p.a.forEach(function(g){L.polygon(g,{color:c,weight:1,opacity:.5,fillColor:c,fillOpacity:pm?.2:.12,bubblingMouseEvents:false}).bindPopup(html).addTo(vec)});
 var longest=null,ll=0;
 p.l.forEach(function(g){if(pm&&!off)L.polyline(g,{color:'#FFFFFF',weight:9,opacity:.95,interactive:false}).addTo(vec);L.polyline(g,{color:c,weight:pm?5:4,opacity:pm?1:.75,dashArray:off?'4 6':null,bubblingMouseEvents:false}).bindPopup(html).addTo(vec);
  var n=len(g); if(n>ll){ll=n;longest=g}
  // arrows in skiing direction on longer pieces
  if(!pm&&n>250&&g.length>1){var k=Math.floor(g.length/2),a=g[Math.max(0,k-1)],b=g[Math.min(g.length-1,k)];if(a[0]===b[0]&&a[1]===b[1]){a=g[0];b=g[g.length-1]}
   L.marker([(a[0]+b[0])/2,(a[1]+b[1])/2],{interactive:false,icon:L.divIcon({className:'',html:'<div class="arr" style="color:'+c+';transform:rotate('+(bearing(a,b)-90)+'deg)">➤</div>',iconSize:[14,14],iconAnchor:[7,7]})}).addTo(arrows)}
 });
 if(p.n&&longest){var mid=longest[Math.floor(longest.length/2)];L.tooltip({permanent:true,direction:'center',className:'lbl',interactive:false}).setLatLng(mid).setContent(esc(p.n)).addTo(labels)}
});
d.lifts.forEach(function(l,i){
 var html=popup('<b>'+esc(l.n)+'</b><br>Lift'+(l.h?'<br>Open: '+esc(l.h):'')+'<button onclick="post({dest:{t:\\'l\\',i:'+i+'}});m.closePopup()">Route naar deze lift</button>');
 l.l.forEach(function(g){L.polyline(g,{color:pm?'#1A1A1A':d.liftLine,weight:pm?2.5:3,opacity:.95,dashArray:pm?null:'2 5',bubblingMouseEvents:false}).bindPopup(html).addTo(vec);
  if(pm&&g.length>1){[g[0],g[g.length-1]].forEach(function(e){L.circleMarker(e,{radius:4,color:'#1A1A1A',weight:2,fillColor:'#FFFFFF',fillOpacity:1,interactive:false}).addTo(vec)})}
  if(g.length>1){var mid=g[Math.floor(g.length/2)];L.tooltip({permanent:true,direction:'center',className:pm?'lbl lift':'lbl',interactive:false}).setLatLng(mid).setContent((pm?'':'🚡 ')+esc(l.n)).addTo(labels)}});
});
d.huts.forEach(function(h,i){L.circleMarker([h[0],h[1]],{radius:7,color:'#FFFFFF',weight:2,fillColor:h[3]==='hut'?'#8B5A2B':'#E08A00',fillOpacity:1,bubblingMouseEvents:false})
 .bindPopup(popup('<b>'+esc(h[2])+'</b><br>'+(h[3]==='hut'?'Berghut':h[3]==='cafe'?'Café':h[3]==='bar'?'Bar':'Restaurant')+'<button onclick="post({dest:{t:\\'h\\',i:'+i+'}});m.closePopup()">Route hierheen</button>')).addTo(vec)});
}
draw();
m.attributionControl.addAttribution('Pistes © OpenStreetMap-bijdragers (ODbL)');
function zoomed(){var z=m.getZoom();if(z>=(pm?14:15)){labels.addTo(m);arrows.addTo(m)}else{m.removeLayer(labels);m.removeLayer(arrows)}}
m.on('zoomend',zoomed);
// tap on an empty spot: route to here, or plan from here
m.on('click',function(e){var a=+e.latlng.lat.toFixed(5),o=+e.latlng.lng.toFixed(5);
 L.popup().setLatLng(e.latlng).setContent(popup('<button onclick="post({dest:{t:\\'pt\\',a:'+a+',o:'+o+'}});m.closePopup()">Route hierheen</button><button class="sec" onclick="post({start:['+a+','+o+']});m.closePopup()">Start hier</button>')).openOn(m)});
function legend(){var lg=document.getElementById('legend');lg.style.background=pm?'rgba(255,255,255,.92)':d.ui.bg;lg.style.color=pm?'#111':d.ui.text;lg.innerHTML=[['novice','groen'],['easy','blauw'],['intermediate','rood'],['advanced','zwart']].map(function(x){return '<div><i style="background:'+col(x[0])+'"></i>'+x[1]+'</div>'}).join('')+'<div><i style="background:'+(pm?'#1A1A1A':d.liftLine)+';height:2px"></i>lift</div>'}
legend();
function buttons(){var b=document.getElementById('bases');b.innerHTML='';
 Object.keys(bases).forEach(function(k){var e=document.createElement('button');e.textContent=k;if(k===base)e.className='on';
  e.onclick=function(){m.removeLayer(bases[base]);base=k;bases[base].addTo(m);store.set('pbase2',k);setBase();draw();legend();zoomed();buttons()};b.appendChild(e)})}
buttons();
// --- your position, start point and route (called from the app) ---
var me=null,meAcc=null,follow=true,startMk=null,route=L.layerGroup().addTo(m),routeLegs=[],nav=false,hi=null,routePts=[];
function meTop(){if(me){meAcc.bringToFront();me.bringToFront()}}
window.setNav=function(on){nav=!!on;follow=true;if(nav&&me)m.setView(me.getLatLng(),Math.max(m.getZoom(),16))};
document.getElementById('meb').onclick=function(){follow=true;if(me)m.setView(me.getLatLng(),Math.max(m.getZoom(),15))};
m.on('dragstart',function(){follow=false});
window.setPos=function(a,o,acc){var ll=[a,o];
 if(!me){meAcc=L.circle(ll,{radius:acc||20,color:'#1A73E8',weight:1,fillOpacity:.12,interactive:false}).addTo(m);
  me=L.circleMarker(ll,{radius:10,color:'#FFFFFF',weight:3,fillColor:'#1A73E8',fillOpacity:1,interactive:false}).addTo(m);
  if(bounds&&bounds.pad(0.2).contains(ll)) m.setView(ll,15);}
 else{me.setLatLng(ll);meAcc.setLatLng(ll).setRadius(acc||20);if(follow&&nav)m.setView(ll,Math.max(m.getZoom(),15),{animate:true});else if(follow&&!m.getBounds().pad(-0.2).contains(ll))m.panTo(ll)}
 if(nav&&follow&&me&&!window._navz){window._navz=1;m.setView(ll,16)}
 me.bringToFront();};
window.setStart=function(ll){if(startMk){m.removeLayer(startMk);startMk=null}
 if(ll)startMk=L.marker(ll,{interactive:false,icon:L.divIcon({className:'flag',html:'<div style="background:#1E8E3E">▶</div>',iconSize:[26,26],iconAnchor:[13,13]})}).addTo(m)};
window.setRoute=function(r){route.clearLayers();routeLegs=[];hi=null;routePts=[];if(!r||!r.legs.length)return;
 var pts=[];r.legs.forEach(function(l){pts=pts.concat(l.p)});routePts=pts;
 L.polyline(pts,{color:'#FFFFFF',weight:11,opacity:.9,interactive:false}).addTo(route);
 r.legs.forEach(function(l){var c=l.k==='lift'?'#202124':l.k==='walk'?'#5F6368':l.k==='climb'?'#D93025':(d.diff[l.d]||d.diff.unknown);
  if(c==='#E6E6E6')c='#111111';
  routeLegs.push(L.polyline(l.p,{color:c,weight:6,opacity:1,dashArray:l.k==='lift'?'8 6':l.k==='walk'||l.k==='climb'?'2 7':null,interactive:false}).addTo(route))});
 var e=pts[pts.length-1];
 L.marker(e,{interactive:false,icon:L.divIcon({className:'flag',html:'<div style="background:#0A0A0A">🏁</div>',iconSize:[26,26],iconAnchor:[13,13]})}).addTo(route);
 // numbered stops (not the last one: that is the flag)
 (r.s||[]).forEach(function(x,i){if(i<r.s.length-1)L.marker([x[0],x[1]],{icon:L.divIcon({className:'stop',html:'<div>'+(i+1)+'</div>',iconSize:[22,22],iconAnchor:[11,11]})}).bindPopup(esc(x[2])).addTo(route)});
 meTop();
 if(!nav){follow=false; m.fitBounds(L.latLngBounds(pts),{padding:[40,40],maxZoom:16});}};
window.fitRoute=function(){if(routePts.length){follow=false;m.fitBounds(L.latLngBounds(routePts),{padding:[40,40],maxZoom:16})}};
window.hiLeg=function(i){if(hi){route.removeLayer(hi);hi=null}var l=routeLegs[i];if(!l)return;
 hi=L.polyline(l.getLatLngs(),{color:'#FFD600',weight:14,opacity:.55,interactive:false}).addTo(route);l.bringToFront();meTop()};
window.focusLeg=function(i){var l=routeLegs[i];if(l){follow=false;m.fitBounds(l.getBounds(),{padding:[60,60],maxZoom:17})}};
if(bounds) m.fitBounds(bounds,{padding:[20,20]}); else m.setView([46.57,11.75],12);
zoomed();
post({ready:1});
}</script></body></html>`;
}
