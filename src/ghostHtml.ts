// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Two runs over the same piste played at the same time ("ghost"): where you gained or lost time.
// Pure function returning a Leaflet page; the app shows it in a WebView.
import { htmlDict, t as trs } from './i18n';
import type { Theme } from './theme';
import { BASES_JS } from './mapHtml';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAsset';

export type GhostRun = { label: string; pts: [number, number, number][] }; // lat, lon, seconds since start

/** Down-sample to at most ~400 points so the page stays light. */
export function ghostRun(label: string, pts: { t: number; lat: number; lon: number }[]): GhostRun {
  const step = Math.max(1, Math.ceil(pts.length / 400));
  const t0 = pts[0]?.t ?? 0;
  const out: [number, number, number][] = [];
  for (let i = 0; i < pts.length; i += step) out.push([Math.round(pts[i].lat * 1e6) / 1e6, Math.round(pts[i].lon * 1e6) / 1e6, (pts[i].t - t0) / 1000]);
  const last = pts[pts.length - 1];
  if (last && out[out.length - 1]?.[2] !== (last.t - t0) / 1000) out.push([last.lat, last.lon, (last.t - t0) / 1000]);
  return { label, pts: out };
}

export function buildGhostHtml(me: GhostRun, ghost: GhostRun, t: Theme): string {
  const data = JSON.stringify({ me, ghost, me_c: t.c.accent, gh_c: '#FF8A3D', base: t.darkMap ? 'Donker' : 'Terrein' });
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style>
<script>
var TRD=${JSON.stringify(htmlDict())};function tr(s){return TRD.hasOwnProperty(s)?TRD[s]:s}
${LEAFLET_JS}</script>
<style>
html,body,#m{margin:0;height:100%;background:${t.c.surface};font-family:sans-serif}
#hud{position:absolute;z-index:1000;left:8px;right:8px;bottom:22px;background:${t.c.surface};border:1px solid ${t.c.divider};border-radius:12px;padding:8px 10px;color:${t.c.text};font-size:13px}
#hud b{font-size:16px}
#row{display:flex;gap:8px;align-items:center;margin-top:6px}
#row button{border:0;border-radius:8px;padding:8px 12px;font-weight:700;background:${t.c.accent};color:${t.dark ? '#06222E' : '#FFFFFF'}}
#row button.s{background:transparent;color:${t.c.text};border:1px solid ${t.c.divider}}
input[type=range]{flex:1}
.dot{width:14px;height:14px;border-radius:7px;border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.6)}
.leaflet-control-attribution{font-size:9px}
</style></head><body><div id="m"></div>
<div id="hud"><div><span style="color:${t.c.accent}">●</span> <span id="l1"></span> &nbsp; <span style="color:#FF8A3D">●</span> <span id="l2"></span></div>
<div><b id="gap">–</b> <span id="tm"></span></div>
<div id="row"><button id="play">▶</button><button class="s" id="sp">4×</button><input id="sl" type="range" min="0" max="1000" value="0"></div></div>
<script>
var D=${data};
var map=L.map('m',{zoomControl:false,attributionControl:true});
${BASES_JS}
(bases[D.base]||bases['Terrein']).addTo(map);
function line(r,c,dash){return L.polyline(r.pts.map(function(p){return [p[0],p[1]]}),{color:c,weight:5,opacity:.85,dashArray:dash})}
var l2=line(D.ghost,D.gh_c,'8 8').addTo(map),l1=line(D.me,D.me_c).addTo(map);
map.fitBounds(l1.getBounds().extend(l2.getBounds()),{padding:[30,30]});
function icon(c){return L.divIcon({className:'',html:'<div class="dot" style="background:'+c+'"></div>',iconSize:[18,18],iconAnchor:[9,9]})}
var m2=L.marker([0,0],{icon:icon(D.gh_c)}).addTo(map),m1=L.marker([0,0],{icon:icon(D.me_c)}).addTo(map);
document.getElementById('l1').textContent=D.me.label;document.getElementById('l2').textContent=D.ghost.label;
// distance along each run, so "how far" can be compared even when the GPS points differ
function prep(r){var c=[0];for(var i=1;i<r.pts.length;i++){var a=r.pts[i-1],b=r.pts[i];var k=Math.cos(a[0]*Math.PI/180);c.push(c[i-1]+Math.hypot((b[0]-a[0])*111320,(b[1]-a[1])*111320*k))}r.cum=c;r.T=r.pts[r.pts.length-1][2];r.L=c[c.length-1];}
prep(D.me);prep(D.ghost);
function at(r,t){var p=r.pts;if(t<=0)return {ll:[p[0][0],p[0][1]],d:0};for(var i=1;i<p.length;i++)if(p[i][2]>=t){var f=(t-p[i-1][2])/((p[i][2]-p[i-1][2])||1);return {ll:[p[i-1][0]+(p[i][0]-p[i-1][0])*f,p[i-1][1]+(p[i][1]-p[i-1][1])*f],d:r.cum[i-1]+(r.cum[i]-r.cum[i-1])*f}}var l=p[p.length-1];return {ll:[l[0],l[1]],d:r.L}}
function timeAtFrac(r,fr){var d=fr*r.L,c=r.cum,p=r.pts;for(var i=1;i<c.length;i++)if(c[i]>=d){var f=(d-c[i-1])/((c[i]-c[i-1])||1);return p[i-1][2]+(p[i][2]-p[i-1][2])*f}return r.T}
var T=Math.max(D.me.T,D.ghost.T),t=0,speed=4,playing=false,last=0;
function fmt(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
function draw(){var a=at(D.me,t),b=at(D.ghost,t);m1.setLatLng(a.ll);m2.setLatLng(b.ll);
 var fr=Math.min(1,a.d/(D.me.L||1));var gt=timeAtFrac(D.ghost,fr);var mt=Math.min(t,D.me.T);
 var g=gt-mt;var txt=t<1?tr('Start'):(Math.abs(g)<0.5?tr('Gelijk'):(g>0?'+'+g.toFixed(1).replace('.',tr(','))+tr(' s voor'):''+(-g).toFixed(1).replace('.',tr(','))+tr(' s achter')));
 if(t>=D.me.T){var fin=D.ghost.T-D.me.T;txt='Finish: '+(fin>=0?fin.toFixed(1).replace('.',tr(','))+' s sneller':(-fin).toFixed(1).replace('.',tr(','))+' s langzamer')}
 document.getElementById('gap').textContent=txt;document.getElementById('tm').textContent=' · '+fmt(t)+' / '+fmt(T);
 document.getElementById('sl').value=Math.round(t/T*1000)}
function loop(ts){if(!playing)return;if(last)t=Math.min(T,t+(ts-last)/1000*speed);last=ts;draw();if(t>=T){playing=false;document.getElementById('play').textContent='↺';return}requestAnimationFrame(loop)}
document.getElementById('play').onclick=function(){if(t>=T)t=0;playing=!playing;last=0;this.textContent=playing?'❚❚':'▶';if(playing)requestAnimationFrame(loop)};
document.getElementById('sp').onclick=function(){speed=speed===4?10:speed===10?1:4;this.textContent=speed+'×'};
document.getElementById('sl').oninput=function(){t=this.value/1000*T;draw()};
draw();
</script></body></html>`;
}
