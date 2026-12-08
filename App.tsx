// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { analyse, Analysis, clock, duration, km, kmh, meters } from './src/analysis';
import {
  deleteSession,
  getActiveSessionId,
  getPoints,
  getSession,
  listSessions,
  renameSession,
  Session,
} from './src/db';
import { isTracking, requestPermissions, resumeIfNeeded, startTracking, stopTracking } from './src/tracking';
import { shareGpx } from './src/gpx';
import TrackMap from './src/components/TrackMap';
import AltitudeProfile from './src/components/AltitudeProfile';

const dayLabel = (s: Session) =>
  s.name ||
  new Date(s.start).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export default function App() {
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    if (openId == null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenId(null);
      return true;
    });
    return () => sub.remove();
  }, [openId]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {openId == null ? <HomeScreen onOpen={setOpenId} /> : <DayScreen id={openId} onBack={() => setOpenId(null)} />}
    </View>
  );
}

// ---------------------------------------------------------------------------
function HomeScreen({ onOpen }: { onOpen: (id: number) => void }) {
  const [tracking, setTracking] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [live, setLive] = useState<Analysis | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const id = getActiveSessionId();
    setActiveId(id);
    setTracking(await isTracking());
    setSessions(listSessions().filter((s) => s.id !== id));
    setLive(id != null ? analyse(getPoints(id)) : null);
  }, []);

  useEffect(() => {
    resumeIfNeeded().finally(refresh);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (activeId == null) return;
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [activeId, refresh]);

  const start = async () => {
    setBusy(true);
    try {
      const perm = await requestPermissions();
      if (!perm.ok) {
        Alert.alert('Geen toestemming', perm.message ?? '', [
          { text: 'Annuleren' },
          { text: 'Instellingen', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      await startTracking();
      await refresh();
    } catch (e) {
      Alert.alert('Starten mislukt', String(e));
    } finally {
      setBusy(false);
    }
  };

  const stop = () =>
    Alert.alert('Dag afsluiten?', 'De opname stopt en de dag wordt opgeslagen.', [
      { text: 'Doorgaan met opnemen' },
      {
        text: 'Stoppen',
        style: 'destructive',
        onPress: async () => {
          const id = activeId;
          await stopTracking();
          await refresh();
          if (id != null) onOpen(id);
        },
      },
    ]);

  const last = live?.points[live.points.length - 1];
  const lastSpeed = live && live.speed.length ? live.speed[live.speed.length - 1] : 0;
  const stale = last ? Date.now() - last.t > 60000 : false;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.h1}>SkiTracker</Text>

      {activeId != null ? (
        <View style={[styles.card, styles.liveCard]}>
          <Text style={styles.liveTitle}>{tracking ? '● Opname loopt' : '⚠︎ Opname gepauzeerd'}</Text>
          {!tracking && (
            <Text style={styles.warn}>
              De locatieservice draait niet. Tik op Hervat. Gebeurt dit vaker, zet de batterijoptimalisatie uit
              (zie onderaan).
            </Text>
          )}
          {stale && tracking && (
            <Text style={styles.warn}>Al meer dan een minuut geen GPS-punt. Onder een dak of in een gondel is dat normaal.</Text>
          )}
          <View style={styles.bigRow}>
            <Big label="Nu" value={kmh(lastSpeed)} />
            <Big label="Hoogte" value={last?.alt != null ? meters(last.alt) : '–'} />
          </View>
          {live && <StatGrid a={live} />}
          <View style={styles.row}>
            {!tracking && <Button title="Hervat" onPress={start} disabled={busy} />}
            <Button title="Bekijk dag" onPress={() => onOpen(activeId)} kind="secondary" />
            <Button title="Stop" onPress={stop} kind="danger" />
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.p}>Start de opname bij de eerste lift. Je telefoon mag in je zak, het scherm mag uit.</Text>
          <Button title={busy ? 'Bezig…' : 'Start skidag'} onPress={start} disabled={busy} big />
        </View>
      )}

      <Text style={styles.h2}>Eerdere dagen</Text>
      {sessions.length === 0 && <Text style={styles.muted}>Nog geen dagen opgeslagen.</Text>}
      {sessions.map((s) => (
        <Pressable key={s.id} style={styles.listItem} onPress={() => onOpen(s.id)}>
          <Text style={styles.listTitle}>{dayLabel(s)}</Text>
          <Text style={styles.muted}>
            {clock(s.start)}
            {s.end ? `–${clock(s.end)}` : ''} · {s.points} punten
          </Text>
        </Pressable>
      ))}

      {Platform.OS === 'android' && (
        <View style={[styles.card, { marginTop: 24 }]}>
          <Text style={styles.h3}>Belangrijk op OnePlus</Text>
          <Text style={styles.p}>
            OxygenOS stopt apps op de achtergrond om batterij te sparen. Zet voor SkiTracker in de app-instellingen:
            {'\n'}• Batterij → Batterijgebruik: <Text style={styles.b}>Onbeperkt</Text> (of "Niet optimaliseren")
            {'\n'}• Locatie: <Text style={styles.b}>Altijd toestaan</Text> en "Nauwkeurige locatie" aan
            {'\n'}• Meldingen aan laten (de opnamemelding houdt de app in leven)
            {'\n'}• Vergrendel de app eventueel in het recente-apps-overzicht
          </Text>
          <Button title="Open app-instellingen" onPress={() => Linking.openSettings()} kind="secondary" />
        </View>
      )}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
function DayScreen({ id, onBack }: { id: number; onBack: () => void }) {
  const [session, setSession] = useState<Session | null>(() => getSession(id));
  const points = useMemo(() => getPoints(id), [id]);
  const a = useMemo(() => analyse(points), [points]);
  const [name, setName] = useState(session?.name ?? '');
  const [editing, setEditing] = useState(false);
  const [showMap, setShowMap] = useState(true);

  if (!session)
    return (
      <View style={styles.page}>
        <Button title="← Terug" onPress={onBack} kind="secondary" />
      </View>
    );

  const saveName = () => {
    renameSession(id, name);
    setSession(getSession(id));
    setEditing(false);
  };

  const remove = () =>
    Alert.alert('Dag verwijderen?', 'Dit kan niet ongedaan worden gemaakt.', [
      { text: 'Annuleren' },
      {
        text: 'Verwijderen',
        style: 'destructive',
        onPress: () => {
          deleteSession(id);
          onBack();
        },
      },
    ]);

  let runNo = 0;
  let liftNo = 0;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Pressable onPress={onBack}>
        <Text style={styles.back}>← Terug</Text>
      </Pressable>
      {editing ? (
        <View style={styles.row}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Naam, bv. Lech dag 3"
            style={styles.input}
            autoFocus
            onSubmitEditing={saveName}
          />
          <Button title="OK" onPress={saveName} />
        </View>
      ) : (
        <Pressable onPress={() => setEditing(true)}>
          <Text style={styles.h1}>{dayLabel(session)} ✎</Text>
        </Pressable>
      )}
      <Text style={styles.muted}>
        {clock(session.start)}
        {session.end ? `–${clock(session.end)}` : ' (loopt nog)'} · {a.points.length} bruikbare GPS-punten
      </Text>

      <View style={styles.card}>
        <StatGrid a={a} full />
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.h2}>Kaart</Text>
        <Pressable onPress={() => setShowMap((v) => !v)}>
          <Text style={styles.link}>{showMap ? 'verberg' : 'toon'}</Text>
        </Pressable>
      </View>
      {showMap && <TrackMap analysis={a} />}
      <Text style={styles.legend}>
        <Text style={{ color: '#d32f2f' }}>━ afdaling</Text>
        {'   '}
        <Text style={{ color: '#1565c0' }}>┅ lift</Text>
        {'   '}
        <Text style={{ color: '#9e9e9e' }}>━ overig</Text>
      </Text>

      <Text style={styles.h2}>Hoogteprofiel</Text>
      <View style={styles.card}>
        <AltitudeProfile analysis={a} />
      </View>

      <Text style={styles.h2}>Afdalingen en liften</Text>
      {a.segments.length === 0 && <Text style={styles.muted}>Nog geen afdalingen of liften herkend.</Text>}
      {a.segments.map((s) => {
        const isRun = s.kind === 'run';
        const n = isRun ? ++runNo : ++liftNo;
        return (
          <View key={`${s.kind}${s.start}`} style={[styles.segment, isRun ? styles.segRun : styles.segLift]}>
            <Text style={styles.segTitle}>
              {isRun ? `Afdaling ${n}` : `Lift ${n}`} · {clock(s.startTime)}
            </Text>
            <Text style={styles.segText}>
              {isRun
                ? `${meters(s.vertical)} omlaag · ${km(s.distance)} · ${duration(s.duration)}\nmax ${kmh(s.maxSpeed)} · gem ${kmh(s.avgSpeed)} · helling gem ${s.avgSlope.toFixed(0)}°`
                : `${meters(s.vertical)} omhoog · ${duration(s.duration)} · ${Math.round(s.bottomAlt)} → ${Math.round(s.topAlt)} m`}
            </Text>
          </View>
        );
      })}

      <View style={[styles.row, { marginTop: 24 }]}>
        <Button
          title="Exporteer GPX"
          kind="secondary"
          onPress={() => shareGpx(dayLabel(session), points).catch((e) => Alert.alert('Export mislukt', String(e)))}
        />
        {session.end != null && <Button title="Verwijder" kind="danger" onPress={remove} />}
      </View>
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
function StatGrid({ a, full = false }: { a: Analysis; full?: boolean }) {
  const s = a.stats;
  const items: [string, string][] = [
    ['Topsnelheid', kmh(s.maxSpeed)],
    ['Hoogtemeters ↓', meters(s.descent)],
    ['Afdalingen', String(s.runs)],
    ['Afstand skiën', km(s.skiDistance)],
    ['Tijd op de piste', duration(s.runTime)],
    ['Tijd in de lift', duration(s.liftTime)],
  ];
  if (full)
    items.push(
      ['Gem. snelheid', kmh(s.avgRunSpeed)],
      ['Liften', String(s.lifts)],
      ['Langste afdaling', km(s.longestRun)],
      ['Grootste drop', meters(s.biggestDrop)],
      ['Hoogste punt', s.maxAlt != null ? meters(s.maxAlt) : '–'],
      ['Laagste punt', s.minAlt != null ? meters(s.minAlt) : '–'],
      ['Totale afstand', km(s.totalDistance)],
      ['Totale duur', duration(s.totalTime)],
    );
  return (
    <View style={styles.grid}>
      {items.map(([label, value]) => (
        <View key={label} style={styles.cell}>
          <Text style={styles.cellValue}>{value}</Text>
          <Text style={styles.cellLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.big}>
      <Text style={styles.bigValue}>{value}</Text>
      <Text style={styles.cellLabel}>{label}</Text>
    </View>
  );
}

function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  big,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  big?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        kind === 'secondary' && styles.btnSecondary,
        kind === 'danger' && styles.btnDanger,
        big && styles.btnBig,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      <Text style={[styles.btnText, kind === 'secondary' && { color: '#1565c0' }, big && { fontSize: 20 }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#eef2f6', paddingTop: RNStatusBar.currentHeight ?? 24 },
  page: { padding: 16, paddingBottom: 48 },
  h1: { fontSize: 26, fontWeight: '700', color: '#102a43', marginBottom: 8, textTransform: 'capitalize' },
  h2: { fontSize: 18, fontWeight: '700', color: '#102a43', marginTop: 20, marginBottom: 8 },
  h3: { fontSize: 16, fontWeight: '700', color: '#102a43', marginBottom: 6 },
  p: { fontSize: 15, color: '#334e68', marginBottom: 12, lineHeight: 21 },
  b: { fontWeight: '700' },
  muted: { color: '#627d98', fontSize: 13 },
  warn: { color: '#b45309', marginBottom: 8 },
  link: { color: '#1565c0', fontSize: 15 },
  back: { color: '#1565c0', fontSize: 16, marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 8 },
  liveCard: { borderWidth: 2, borderColor: '#d32f2f' },
  liveTitle: { color: '#d32f2f', fontWeight: '700', fontSize: 16, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  bigRow: { flexDirection: 'row', marginBottom: 8 },
  big: { flex: 1 },
  bigValue: { fontSize: 32, fontWeight: '800', color: '#102a43' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '50%', paddingVertical: 8 },
  cellValue: { fontSize: 20, fontWeight: '700', color: '#102a43' },
  cellLabel: { fontSize: 12, color: '#627d98' },
  listItem: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8 },
  listTitle: { fontSize: 16, fontWeight: '600', color: '#102a43', textTransform: 'capitalize' },
  segment: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 6, borderLeftWidth: 5 },
  segRun: { borderLeftColor: '#d32f2f' },
  segLift: { borderLeftColor: '#1565c0' },
  segTitle: { fontWeight: '700', color: '#102a43', marginBottom: 2 },
  segText: { color: '#334e68', lineHeight: 20 },
  legend: { fontSize: 12, marginTop: 6 },
  input: { flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 10, fontSize: 16 },
  btn: { backgroundColor: '#1565c0', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10 },
  btnSecondary: { backgroundColor: '#e3edf9' },
  btnDanger: { backgroundColor: '#d32f2f' },
  btnBig: { paddingVertical: 18, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15, textAlign: 'center' },
});
