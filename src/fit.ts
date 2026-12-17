import { lang } from './i18n';

/** Off-season fitness for winter sports: exercise library, phase plans and a small log (setting `fitLog`). */
export type FitGroup = 'kracht' | 'core' | 'balans' | 'explosief' | 'conditie' | 'mobiliteit';
export type FitPhase = 'basis' | 'opbouw' | 'laatste';

type Bi = { nl: string; en: string };
export type Exercise = { id: string; group: FitGroup; name: Bi; dose: Bi; how: Bi; why: Bi };

export const GROUPS: { id: FitGroup; emoji: string; name: Bi; intro: Bi }[] = [
  { id: 'kracht', emoji: '🦵', name: { nl: 'Beenkracht', en: 'Leg strength' }, intro: { nl: 'Quadriceps, billen en hamstrings dragen je hele dag in gebogen houding. Train ze ook excentrisch (langzaam zakken).', en: 'Quads, glutes and hamstrings carry you all day in a bent position. Train them eccentrically too (lower slowly).' } },
  { id: 'core', emoji: '🧱', name: { nl: 'Core', en: 'Core' }, intro: { nl: 'Een stabiele romp houdt je bovenlichaam rustig boven je ski’s of board en beschermt je rug.', en: 'A stable trunk keeps your upper body calm above skis or board and protects your back.' } },
  { id: 'balans', emoji: '⚖️', name: { nl: 'Balans', en: 'Balance' }, intro: { nl: 'Kleine correcties van enkel en heup voorkomen vallen. Dit train je het beste vaak en kort.', en: 'Small ankle and hip corrections prevent falls. Best trained often and briefly.' } },
  { id: 'explosief', emoji: '🦘', name: { nl: 'Explosiviteit', en: 'Power' }, intro: { nl: 'Snel kracht zetten en zacht landen. Pas toevoegen na enkele weken basiskracht.', en: 'Producing force fast and landing softly. Add only after a few weeks of base strength.' } },
  { id: 'conditie', emoji: '🫁', name: { nl: 'Conditie', en: 'Cardio' }, intro: { nl: 'Een duurbasis helpt op hoogte; intervallen lijken op skiën: korte inspanning, dan liftrust.', en: 'An endurance base helps at altitude; intervals resemble skiing: short effort, then lift rest.' } },
  { id: 'mobiliteit', emoji: '🧘', name: { nl: 'Mobiliteit', en: 'Mobility' }, intro: { nl: 'Beweeglijke heupen en enkels geven een betere houding in de schoen en minder kans op blessures.', en: 'Mobile hips and ankles give a better stance in the boot and lower injury risk.' } },
];

const E = (id: string, group: FitGroup, nl: [string, string, string, string], en: [string, string, string, string]): Exercise => ({
  id, group,
  name: { nl: nl[0], en: en[0] }, dose: { nl: nl[1], en: en[1] }, how: { nl: nl[2], en: en[2] }, why: { nl: nl[3], en: en[3] },
});

export const EXERCISES: Exercise[] = [
  E('squat', 'kracht', ['Squat of goblet squat', '3–4 × 8–12', 'Voeten op heupbreedte, knieën boven de voeten, zak tot de bovenbenen minstens horizontaal zijn. Houd een gewicht voor je borst als het te makkelijk wordt.', 'Basis voor alle skihoudingen.'], ['Squat or goblet squat', '3–4 × 8–12', 'Feet hip-width, knees over feet, lower until thighs are at least horizontal. Hold a weight at your chest once it gets easy.', 'The base of every skiing stance.']),
  E('splitsquat', 'kracht', ['Split squat of lunge', '3 × 8–10 per been', 'Grote stap, romp rechtop, achterste knie bijna tot de grond. Voorste knie blijft boven de voet.', 'Elk been apart, zoals je op de piste belast wordt.'], ['Split squat or lunge', '3 × 8–10 per leg', 'Long step, upright trunk, back knee nearly to the floor. Front knee stays over the foot.', 'Each leg separately, like the load on the slope.']),
  E('wallsit', 'kracht', ['Wall sit', '3 × 45–90 s', 'Rug tegen de muur, knieën rond 90–110°, gewicht op de hielen. Rust 60 s tussen de sets.', 'Statische uithouding van de quadriceps, zoals een lange afdaling.'], ['Wall sit', '3 × 45–90 s', 'Back against the wall, knees about 90–110°, weight on the heels. Rest 60 s between sets.', 'Static quad endurance, like a long descent.']),
  E('eccentric', 'kracht', ['Langzame squat (excentrisch)', '3 × 6–8, 4 s zakken', 'Zak in 4 seconden, kom in 1 seconde omhoog. Gebruik een lichter gewicht dan bij gewone squats.', 'Bergafwaarts rem je af met je spieren; dit voorkomt spierpijn op dag twee.'], ['Slow squat (eccentric)', '3 × 6–8, 4 s down', 'Lower in 4 seconds, rise in 1 second. Use less weight than for normal squats.', 'Downhill you brake with your muscles; this prevents day-two soreness.']),
  E('rdl', 'kracht', ['Roemeense deadlift of hip thrust', '3 × 8–12', 'Heupen naar achter, rug recht, gewicht langs de benen; of schouders op een bank en heupen optillen.', 'Sterke hamstrings en billen beschermen de knie.'], ['Romanian deadlift or hip thrust', '3 × 8–12', 'Hips back, straight back, weight along the legs; or shoulders on a bench and lift the hips.', 'Strong hamstrings and glutes protect the knee.']),
  E('band', 'kracht', ['Zijwaartse stappen met band', '3 × 12 stappen per kant', 'Weerstandsband om de knieën of enkels, halve squat, stap zijwaarts zonder de knieën naar binnen te laten vallen.', 'Heupabductoren houden je knie in lijn.'], ['Lateral band walks', '3 × 12 steps each way', 'Resistance band around knees or ankles, half squat, step sideways without letting the knees cave in.', 'Hip abductors keep your knee in line.']),
  E('plank', 'core', ['Plank en zijplank', '3 × 30–60 s', 'Lichaam in één lijn, billen niet omhoog of omlaag. Zijplank per kant.', 'Algemene rompstabiliteit.'], ['Plank and side plank', '3 × 30–60 s', 'Body in one line, hips neither up nor sagging. Side plank on each side.', 'General trunk stability.']),
  E('deadbug', 'core', ['Dead bug en bird dog', '3 × 10 per kant', 'Rug plat op de grond (dead bug) of op handen en knieën (bird dog), tegenovergestelde arm en been strekken, langzaam.', 'Leert je de romp stil te houden terwijl de benen bewegen.'], ['Dead bug and bird dog', '3 × 10 per side', 'Back flat on the floor (dead bug) or on hands and knees (bird dog), extend opposite arm and leg, slowly.', 'Teaches you to keep the trunk still while the legs move.']),
  E('pallof', 'core', ['Pallof press of russian twist', '3 × 10 per kant', 'Band op borsthoogte vastmaken, wegduwen en rechtuit houden zonder te draaien; of draaiing met gewicht.', 'Rotatiestabiliteit voor bochten.'], ['Pallof press or Russian twist', '3 × 10 per side', 'Anchor a band at chest height, press away and hold straight without rotating; or twist with a weight.', 'Rotational stability for turns.']),
  E('back', 'core', ['Superman of back extension', '3 × 12', 'Op je buik, tegelijk armen en benen een paar cm optillen, 2 s vasthouden.', 'Sterke onderrug voor lange dagen in voorovergebogen houding.'], ['Superman or back extension', '3 × 12', 'On your stomach, lift arms and legs a few cm together, hold 2 s.', 'A strong lower back for long days in a forward-bent stance.']),
  E('onelegstand', 'balans', ['Op één been staan', '3 × 30 s per been, daarna ogen dicht', 'Zachte knie, bekken waterpas. Moeilijker: op een kussen of balansbord.', 'Enkel- en heupcontrole.'], ['Single-leg stand', '3 × 30 s per leg, then eyes closed', 'Soft knee, level pelvis. Harder: on a cushion or balance board.', 'Ankle and hip control.']),
  E('slrdl', 'balans', ['Single-leg RDL', '3 × 8 per been', 'Op één been vooroverbuigen met het andere been naar achter, rug recht, zonder gewicht of met licht gewicht.', 'Balans plus hamstrings en billen.'], ['Single-leg RDL', '3 × 8 per leg', 'Hinge forward on one leg with the other leg back, straight back, bodyweight or light weight.', 'Balance plus hamstrings and glutes.']),
  E('board', 'balans', ['Balansbord of skateboard', '5 min', 'Sta op het bord met zachte knieën en schuif je gewicht licht heen en weer. Pak een stoel voor het geval dat.', 'Vooral voor snowboarders: zijwaarts staan met beide voeten vast.'], ['Balance board or skateboard', '5 min', 'Stand on the board with soft knees and shift your weight slightly side to side. Keep a chair nearby.', 'Especially for snowboarders: sideways stance with both feet fixed.']),
  E('skater', 'explosief', ['Skater jumps', '3 × 10 per kant', 'Spring zijwaarts van het ene been op het andere, land zacht op een gebogen knie en houd 1 s vast.', 'Zijdelingse stabiliteit en landen.'], ['Skater jumps', '3 × 10 per side', 'Bound sideways from one leg to the other, land softly on a bent knee and hold 1 s.', 'Lateral stability and landing.']),
  E('boxjump', 'explosief', ['Squat jump of box jump', '3 × 6–8', 'Spring explosief omhoog (of op een stabiele verhoging), land zacht en loop terug naar beneden.', 'Snelle krachtproductie; landen is de kern, niet hoogte.'], ['Squat jump or box jump', '3 × 6–8', 'Jump up explosively (or onto a stable box), land softly and step back down.', 'Fast force production; landing is the point, not height.']),
  E('rope', 'explosief', ['Touwtje springen', '5 × 1 min', 'Lichte sprongen op de voorvoet, knieën zacht.', 'Ritme, enkelkracht en conditie.'], ['Jump rope', '5 × 1 min', 'Light hops on the forefoot, soft knees.', 'Rhythm, ankle strength and fitness.']),
  E('endurance', 'conditie', ['Duurtraining', '30–60 min, rustig', 'Fietsen, hardlopen of zwemmen waarbij je nog kunt praten. Fietsen en traplopen zijn beter voor de skibenen dan alleen hardlopen.', 'Basis voor uithouding op 1.500–2.500 m.'], ['Endurance session', '30–60 min, easy', 'Cycling, running or swimming where you can still talk. Cycling and stairs suit ski legs better than running alone.', 'The base for stamina at 1,500–2,500 m.']),
  E('intervals', 'conditie', ['Intervallen', '6–8 × 1 min hard, 1–2 min rust', 'Fiets of loop 1 minuut hard, daarna rustig terugvallen. Eén keer per week is genoeg.', 'Lijkt op skiën: korte inspanning, dan rust op de lift.'], ['Intervals', '6–8 × 1 min hard, 1–2 min rest', 'Cycle or run 1 minute hard, then ease off. Once a week is enough.', 'Resembles skiing: short effort, then lift rest.']),
  E('hipflex', 'mobiliteit', ['Heupen en quadriceps rekken', '2 × 30 s per kant', 'Halve kniezit: achterste knie op de grond, bekken naar voren; voet van de achterste been naar je bil.', 'Vrijere heupen voor een diepere, stabielere houding.'], ['Hip flexor and quad stretch', '2 × 30 s per side', 'Half-kneeling: back knee down, pelvis forward; pull the back foot toward your glute.', 'Freer hips for a deeper, steadier stance.']),
  E('ankle', 'mobiliteit', ['Enkelmobiliteit', '2 × 10 per kant', 'Voet vlak op de grond, schuif de knie voorbij de tenen zonder dat de hiel loskomt.', 'Beperkte enkels geven een slechte houding in de skischoen.'], ['Ankle mobility', '2 × 10 per side', 'Foot flat on the floor, push the knee past the toes without the heel lifting.', 'Stiff ankles cause a poor stance in the boot.']),
  E('hamcalf', 'mobiliteit', ['Hamstrings en kuiten rekken', '2 × 30 s per been', 'Been gestrekt op een verhoging, rug recht, voorover tot je spanning voelt; voor de kuit tegen de muur leunen.', 'Minder spanning na lange dagen.'], ['Hamstring and calf stretch', '2 × 30 s per leg', 'Leg straight on a raised surface, back straight, lean forward until you feel tension; for the calf lean against a wall.', 'Less tightness after long days.']),
];

export const PHASES: { id: FitPhase; name: Bi; when: Bi; goal: Bi; week: { day: Bi; plan: Bi }[] }[] = [
  {
    id: 'basis', name: { nl: 'Basis', en: 'Base' }, when: { nl: '3–6 maanden voor de reis', en: '3–6 months before the trip' },
    goal: { nl: 'Algemene conditie en techniek van de basisoefeningen opbouwen.', en: 'Build general fitness and technique on the basic exercises.' },
    week: [
      { day: { nl: 'Maandag', en: 'Monday' }, plan: { nl: 'Beenkracht + core (30 min)', en: 'Leg strength + core (30 min)' } },
      { day: { nl: 'Woensdag', en: 'Wednesday' }, plan: { nl: 'Duurtraining (40 min) + balans (5 min)', en: 'Endurance (40 min) + balance (5 min)' } },
      { day: { nl: 'Vrijdag', en: 'Friday' }, plan: { nl: 'Beenkracht + mobiliteit (30 min)', en: 'Leg strength + mobility (30 min)' } },
    ],
  },
  {
    id: 'opbouw', name: { nl: 'Opbouw', en: 'Build-up' }, when: { nl: '8–12 weken voor de reis', en: '8–12 weeks before the trip' },
    goal: { nl: 'Meer volume en skispecifiek werk: excentrisch, explosief, intervallen.', en: 'More volume and ski-specific work: eccentric, power, intervals.' },
    week: [
      { day: { nl: 'Maandag', en: 'Monday' }, plan: { nl: 'Beenkracht (incl. excentrisch) + core', en: 'Leg strength (incl. eccentric) + core' } },
      { day: { nl: 'Dinsdag', en: 'Tuesday' }, plan: { nl: 'Rustige duurtraining (40 min)', en: 'Easy endurance (40 min)' } },
      { day: { nl: 'Woensdag', en: 'Wednesday' }, plan: { nl: 'Rust, balans of mobiliteit', en: 'Rest, balance or mobility' } },
      { day: { nl: 'Donderdag', en: 'Thursday' }, plan: { nl: 'Beenkracht met sprongen + core', en: 'Leg strength with jumps + core' } },
      { day: { nl: 'Zaterdag', en: 'Saturday' }, plan: { nl: 'Intervallen of lange fietstocht', en: 'Intervals or a long ride' } },
    ],
  },
  {
    id: 'laatste', name: { nl: 'Laatste weken', en: 'Final weeks' }, when: { nl: 'Laatste 2 weken voor de reis', en: 'Last 2 weeks before the trip' },
    goal: { nl: 'Onderhouden, niet meer opbouwen. Kom uitgerust aan.', en: 'Maintain, no more building. Arrive rested.' },
    week: [
      { day: { nl: 'Maandag', en: 'Monday' }, plan: { nl: 'Beenkracht licht (helft van het volume)', en: 'Light leg strength (half the volume)' } },
      { day: { nl: 'Woensdag', en: 'Wednesday' }, plan: { nl: 'Rustige duurtraining (30 min) + mobiliteit', en: 'Easy endurance (30 min) + mobility' } },
      { day: { nl: 'Vrijdag', en: 'Friday' }, plan: { nl: 'Balans en core (15 min), daarna rust', en: 'Balance and core (15 min), then rest' } },
    ],
  },
];

export const bi = (b: Bi): string => (lang() === 'en' ? b.en : b.nl);

// ---- log ----
export type FitEntry = { d: string; ids: string[] };

export function ymd(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseLog(raw: string | null): FitEntry[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((e) => e && typeof e.d === 'string' && Array.isArray(e.ids)).map((e) => ({ d: e.d, ids: e.ids.filter((x: unknown) => typeof x === 'string') }));
  } catch {
    return [];
  }
}

/** Toggle an exercise for a date; entries without exercises are dropped. */
export function toggled(log: FitEntry[], id: string, date: string): FitEntry[] {
  const cur = log.find((e) => e.d === date);
  if (!cur) return [...log, { d: date, ids: [id] }].sort((a, b) => a.d.localeCompare(b.d));
  const ids = cur.ids.includes(id) ? cur.ids.filter((x) => x !== id) : [...cur.ids, id];
  return log.map((e) => (e.d === date ? { d: date, ids } : e)).filter((e) => e.ids.length > 0);
}

/** Monday (local) of the week containing ms. */
export function weekStart(ms: number): number {
  const d = new Date(ms);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** Training days per week for the last n weeks (oldest first) and the current streak of weeks with at least `min` days. */
export function weekStats(log: FitEntry[], now: number, n = 8, min = 2): { weeks: { start: number; days: number }[]; streak: number } {
  const cur = weekStart(now);
  const weeks: { start: number; days: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(cur);
    d.setDate(d.getDate() - 7 * i);
    const start = d.getTime();
    const from = ymd(start);
    const e = new Date(start);
    e.setDate(e.getDate() + 7);
    const to = ymd(e.getTime());
    weeks.push({ start, days: log.filter((x) => x.d >= from && x.d < to).length });
  }
  let streak = 0;
  let i = weeks.length - 1;
  if (weeks[i].days < min) i--; // current week may still be in progress
  for (; i >= 0 && weeks[i].days >= min; i--) streak++;
  return { weeks, streak };
}
