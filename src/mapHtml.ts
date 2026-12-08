// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Builds the Leaflet map page. Pure function (no React Native), so it can be tested in a browser.
import type { Analysis } from './analysis';
import type { Theme } from './theme';

export function buildMapHtml(analysis: Analysis, t: Theme): string {
    const { points, segments, speed } = analysis;
    const step = Math.max(1, Math.floor(points.length / 3000)); // keep the page light
    const idx: number[] = [];
    for (let i = 0; i < points.length; i += step) idx.push(i);
    if (points.length && idx[idx.length - 1] !== points.length - 1) idx.push(points.length - 1);
    // compact track: [lat, lon, km/h, kind] with kind 0 other, 1 run, 2 lift
    const kindAt = new Array<number>(points.length).fill(0);
    segments.forEach((s) => {
      for (let i = s.start; i <= s.end; i++) kindAt[i] = s.kind === 'run' ? 1 : 2;
    });
    const track = idx.map((i) => [+points[i].lat.toFixed(6), +points[i].lon.toFixed(6), Math.round(speed[i] * 3.6), kindAt[i]]);
    const labels: { lat: number; lon: number; txt: string; kind: string }[] = [];
    let r = 0;
    let l = 0;
    segments.forEach((s) => {
      const n = s.kind === 'run' ? ++r : ++l;
      labels.push({ lat: points[s.start].lat, lon: points[s.start].lon, txt: `${s.kind === 'run' ? 'Afdaling' : 'Lift'} ${n}`, kind: s.kind });
    });
    const data = JSON.stringify({
      track,
      labels,
      run: t.c.run,
      lift: t.c.lift,
      other: t.c.other,
      defaultBase: t.darkMap ? 'Donker' : 'Topo',
      ui: { bg: t.c.surface, text: t.c.text, muted: t.c.muted, accent: t.c.accent, border: t.c.divider },
    });
    return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
html,body,#m{margin:0;height:100%;background:${t.c.surface};font-family:sans-serif}
#off{position:absolute;top:40%;width:100%;text-align:center;color:${t.c.muted}}
.bar{position:absolute;z-index:1000;display:flex;gap:4px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:10px;padding:3px}
.bar button{border:0;background:transparent;color:${t.c.text};font-size:12px;font-weight:600;padding:8px 9px;border-radius:8px;min-height:32px}
.bar button.on{background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'}}
#bases{top:8px;left:8px;flex-wrap:wrap;max-width:calc(100% - 24px)}
#modes{bottom:24px;left:8px}
#legend{position:absolute;z-index:1000;bottom:24px;right:8px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:8px;padding:5px 7px;font-size:11px;color:${t.c.text};line-height:1.5}
#legend i{display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle}
</style></head>
<body><div id="m"></div><div id="off">Kaart laden… (internet nodig)</div>
<div class="bar" id="bases"></div><div class="bar" id="modes"></div><div id="legend"></div>
<script>
var d=${data};
var store={get:function(k,v){try{return localStorage.getItem(k)||v}catch(e){return v}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
if(window.L){document.getElementById('off').remove();
var m=L.map('m',{zoomControl:false,preferCanvas:true,attributionControl:true});
var bases={
 'Topo':L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,subdomains:'abc',attribution:'© OpenStreetMap-bijdragers, © OpenTopoMap (CC-BY-SA)'}),
 'Satelliet':L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Beelden © Esri, Maxar, Earthstar Geographics'}),
 'Licht':L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:'abcd',attribution:'© OpenStreetMap-bijdragers © CARTO'}),
 'Donker':L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:'abcd',attribution:'© OpenStreetMap-bijdragers © CARTO'})
};
var pistes=L.tileLayer('https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenSnowMap.org'});
var base=store.get('base',d.defaultBase); if(!bases[base]) base=d.defaultBase;
var showPistes=store.get('pistes','1')==='1';
var mode=store.get('mode','soort');
bases[base].addTo(m); if(showPistes) pistes.addTo(m);
var trackLayer=L.layerGroup().addTo(m);

function speedColorSafe(v){return v<15?'#3B6FB6':v<30?'#55A868':v<45?'#E1C340':v<60?'#F08A24':'#C8102E'}
function draw(){
 trackLayer.clearLayers();
 var tr=d.track; if(tr.length<2) return;
 if(mode==='snelheid'){
  for(var i=1;i<tr.length;i++){
   L.polyline([[tr[i-1][0],tr[i-1][1]],[tr[i][0],tr[i][1]]],{color:tr[i][3]===2?d.other:speedColorSafe(tr[i][2]),weight:tr[i][3]===1?5:3,opacity:.95,dashArray:tr[i][3]===2?'5 6':null}).addTo(trackLayer);
  }
 }else{
  var groups=[],cur=null,kind=-1;
  for(var j=0;j<tr.length;j++){
   if(tr[j][3]!==kind){ if(cur) cur.pts.push([tr[j][0],tr[j][1]]); kind=tr[j][3]; cur={kind:kind,pts:[]}; groups.push(cur); }
   cur.pts.push([tr[j][0],tr[j][1]]);
  }
  groups.forEach(function(g){
   var c=g.kind===1?d.run:g.kind===2?d.lift:d.other;
   L.polyline(g.pts,{color:c,weight:g.kind===1?5:g.kind===2?3:2,opacity:g.kind===0?.7:1,dashArray:g.kind===2?'6 6':null}).addTo(trackLayer);
  });
 }
 d.labels.forEach(function(lb){ if(lb.kind==='run') L.circleMarker([lb.lat,lb.lon],{radius:4,color:'#fff',weight:1.5,fillColor:mode==='snelheid'?'#222':d.run,fillOpacity:1}).bindPopup(lb.txt).addTo(trackLayer); });
 legend();
}
function legend(){
 var el=document.getElementById('legend');
 if(mode==='snelheid'){
  el.innerHTML=[['<15','#3B6FB6'],['15–30','#55A868'],['30–45','#E1C340'],['45–60','#F08A24'],['60+','#C8102E']].map(function(x){return '<div><i style="background:'+x[1]+'"></i>'+x[0]+' km/u</div>'}).join('');
 }else{
  el.innerHTML='<div><i style="background:'+d.run+'"></i>afdaling</div><div><i style="background:'+d.lift+'"></i>lift</div><div><i style="background:'+d.other+'"></i>overig</div>';
 }
}
function buttons(){
 var b=document.getElementById('bases'); b.innerHTML='';
 Object.keys(bases).forEach(function(k){var e=document.createElement('button');e.textContent=k;if(k===base)e.className='on';
  e.onclick=function(){m.removeLayer(bases[base]);base=k;bases[base].addTo(m);bases[base].bringToBack();store.set('base',k);buttons()};b.appendChild(e)});
 var p=document.createElement('button');p.textContent='Pistes';if(showPistes)p.className='on';
 p.onclick=function(){showPistes=!showPistes;if(showPistes)pistes.addTo(m);else m.removeLayer(pistes);store.set('pistes',showPistes?'1':'0');buttons()};b.appendChild(p);
 var md=document.getElementById('modes'); md.innerHTML='';
 [['soort','Soort'],['snelheid','Snelheid']].forEach(function(x){var e=document.createElement('button');e.textContent=x[1];if(x[0]===mode)e.className='on';
  e.onclick=function(){mode=x[0];store.set('mode',mode);draw();buttons()};md.appendChild(e)});
}
buttons(); draw();
if(d.track.length>1){m.fitBounds(L.latLngBounds(d.track.map(function(p){return [p[0],p[1]]})),{padding:[40,40]});}
else{m.setView(d.track[0]?[d.track[0][0],d.track[0][1]]:[47.0,11.0],d.track.length?15:6);}
}</script></body></html>`;
}
