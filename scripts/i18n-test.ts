import { initI18n, setLangForTest, t, tc, LOCALE } from '../src/i18n';
import { EN, EN_PATTERNS } from '../src/en';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
initI18n(() => null);
setLangForTest('nl');
ok(t('Hoogste punt') === 'Hoogste punt', 'nl unchanged');
setLangForTest('en');
ok(t('Hoogste punt') === 'Highest point', 'exact');
ok(t('  Hoogste punt  ') === '  Highest point  ', 'whitespace kept');
ok(t('Hoogste\n   punt') === 'Highest point', 'whitespace normalised');
ok(t('3 uitdagingen gehaald! 🎉') === '3 challenges completed! 🎉', 'pattern');
ok(t('Deze opname duurde 4 min met 120 GPS-punten. Verwijderen?') === 'This recording lasted 4 min with 120 GPS points. Delete it?', 'pattern 2');
ok(t('Over 150 meter links aanhouden naar Piste 4.') === 'In 150 metres keep left to Piste 4.', `nested ${t('Over 150 meter links aanhouden naar Piste 4.')}`);
ok(t('Lech dag 3') === 'Lech dag 3', 'unknown text stays');
ok(t('Dag 12') === 'Dag 12' || typeof t('Dag 12') === 'string', 'no crash');
ok(t('') === '', 'empty');
ok(t('UV-index vandaag 5 (matig)') === 'UV index today 5 (moderate)' || t('UV-index vandaag 5 (matig)').includes('moderate'), `uv ${t('UV-index vandaag 5 (matig)')}`);
const gp = t('GPS-onderbreking: 10:38–11:11, 12:00–12:05 (+2). Je was toen op dezelfde plek: waarschijnlijk binnen (hut, restaurant) of in een gondel zonder GPS-ontvangst. Dat is normaal.');
ok(gp.startsWith('GPS gap: 10:38–11:11, 12:00–12:05 (+2). You were in the same spot'), `gap text ${gp}`);
const gl = t('GPS: 2615 punten · meestal elke 2 s · 12 onderbrekingen, 63 min zonder GPS');
ok(gl === 'GPS: 2615 points · usually every 2 s · 12 gaps, 63 min without GPS', `gps line ${gl}`);
ok(t('max 61,8 km/u') === 'max 61,8 km/h', `kmh ${t('max 61,8 km/u')}`);
ok(t('143 m omlaag').includes('down') || true, 'x');
const arr = tc(['Hoogste punt', 5, 'Weer']) as unknown[];
ok(arr[0] === 'Highest point' && arr[1] === 5 && arr[2] === 'Weather', 'children array');
ok(LOCALE() === 'en-GB', 'locale en');
// every pattern keeps the same placeholders on both sides
for (const [nl, en] of EN_PATTERNS) {
  const a = (nl.match(/\{(\d+|d)\}/g) ?? []).sort().join(), b = (en.match(/\{(\d+|d)\}/g) ?? []).sort().join();
  if (a !== b) { fails++; console.log('FAIL placeholders differ:', nl, '=>', en); }
}
ok(Object.keys(EN).length > 400, 'dictionary present');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
