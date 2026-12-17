// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { t as tx, tc, LOCALE, langSetting, setLang, LangSetting } from './src/i18n';
import { patchAlert } from './src/i18nNative';
patchAlert();
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  ActivityIndicator,
  Alert,
  Image,
  Animated,
  AppState,
  BackHandler,
  Easing,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Switch,
  StatusBar as RNStatusBar,
  StyleProp,
  Text,
  TextInput,
  TextStyle,
  useWindowDimensions,
  Vibration,
  View,
  ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { useFonts } from 'expo-font';
import Svg, { Path } from 'react-native-svg';
import { analyse, Analysis, clock, DayPart, dayParts, Segment, duration, kcal, km, sliceAnalysis, speedProfile } from './src/analysis';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as Application from 'expo-application';
import { aiMapDataUrl, AI_PROMPT, DEFAULT_ADJUST, exportAiBase, getAiMap, importAiDrawing, removeAiMap, setAiAdjust, type AiMap } from './src/aiMap';
import { adjustedBounds, type Adjust } from './src/aiMapCore';
import { classifyGaps, gpsHealth } from './src/gpsHealth';
import { Diag, diagText, issueUrl } from './src/diagnose';
import { batteryAllowed, batteryAsked, openBatteryList, requestUnrestricted } from './src/battery';
import ShareCard, { CARD_W, cardHeight, ShareVariant, SharePiste } from './src/components/ShareCard';
import { dayWeather, DayWeather, Tomorrow, tomorrowWeather } from './src/weather';
import { groupTrips, mergeAnalyses, Trip, tripRange } from './src/trips';
import { liftFacts, liftHistory } from './src/liftInfo';
import { bi, EXERCISES, FitGroup, FitPhase, GROUPS, PHASES, weekStats, ymd } from './src/fit';
import { clearPlan, finishSession, loadLog, loadPlan, savePlan, toggleExercise } from './src/fitStore';
import { doneIds, nextSession, PlannedSession, planWeeks, tripDate, weekIndex, WEEK_CHOICES } from './src/fitPlan';
import ExerciseFigure from './src/components/ExerciseFigure';
import { countBySport, otherSport, sportOf, SPORT_EMOJI, SPORT_NAME } from './src/sport';
import { buildRegions, DiffCount, liftWaits, nearbyTodo, NearbyTodo, Region, regionName, regionStats, RegionStats } from './src/collect';
import { bulletinsFor } from './src/avalanche';
import {
  deleteSession,
  wipeAll,
  mergeSessions,
  sameDayOthers,
  getActiveSessionId,
  getPoints,
  getPointsSince,
  getSession,
  getSetting,
  listSessions,
  renameSession,
  setSessionSport,
  Session,
  setSetting,
} from './src/db';
import { gpsModeNow, hasBarometer, isTracking, requestPermissions, resumeIfNeeded, startTracking, stopTracking } from './src/tracking';
import { knownRegions, stationList, syncGeofences } from './src/autostart';
import * as Notifications from 'expo-notifications';
import { GPS_MODE_WORD } from './src/gpsMode';
import { shareGpx } from './src/gpx';
import { exportBackup, importTrackFile, lastBackupTime, restoreBackup } from './src/backup';
import { clearNavStep, setupNotifications, SettingKey, settingOn, showNavStep } from './src/notify';
import {
  allAreas,
  areaFor,
  backfillPistes,
  cachedArea,
  deleteArea,
  doneCounts,
  liftRides,
  pisteDays,
  topPistesBetween,
  seasonCounts,
  refreshHuts,
  refreshLiftInfo,
  liftRideRows,
  downloadAround,
  osmError,
  overlappingArea,
  findPlace,
  pisteHistory,
  PisteRun,
  PISTE_VERSION,
  saveMatches,
  StoredArea,
  storedAreas,
  topPistes,
} from './src/osm';
import { Difficulty, DIFF_WORD, findBreaks, LIFT_WORD, matchDay, OsmArea, OsmLift, OsmStation, pisteLabel, PisteShare, SegMatch, skiBbox } from './src/pistes';
import { DayPhoto, placePhotos } from './src/photos';
import { buildStory, StoryItem } from './src/story';
import { computeMedals, regionTier, Medal, newMedals } from './src/medals';
import { favouriteHut, pickCollage, seasonOver, seasonRange } from './src/recap';
import { Challenge, challengesFor, newlyComplete } from './src/challenges';
import { DayNote, getNote, saveNote, SNOW, summarizeNotes } from './src/notes';
import { buildGhostHtml, ghostRun } from './src/ghostHtml';
import { WebView } from 'react-native-webview';
import { closedForRoute, hoursLabel, manualClosed, openAt, toggleManualClosed } from './src/closures';
import { buildGraph, Graph, Leg, mergeAreas, nodesNear, RouteLevel } from './src/route';
import PisteMap, { MapPick } from './src/components/PisteMap';
import * as Speech from 'expo-speech';
import { announcements, buildManeuvers, Maneuver, nextManeuver } from './src/guidance';
import { follow as followRoute, NavInfo, NavState, newTourId, planTour, stopsLeft, Tour, TourLeg, TourPlan, TourStop, trackOf } from './src/tour';
import { addDayPhotos, pickPhotos, removeAllFiles, removeDayPhotos, storedPhotos } from './src/photoLibrary';
import { LOCATION_DISCLOSURE, PRIVACY_URL } from './src/legal';
import { allSummaries, DaySummary, getSummary, invalidateSummary, newRecordsFor, records, RecordItem, seasonOf, seasonTotals } from './src/season';
import TrackMap from './src/components/TrackMap';
import AltitudeProfile from './src/components/AltitudeProfile';
import SpeedProfile from './src/components/SpeedProfile';
import SpeedTimeline from './src/components/SpeedTimeline';
import { FONTS } from './src/fonts';
import { DEFAULT_THEME, label, sunMode, Theme, ThemeContext, ThemeId, THEMES, Tone, toneColor, toneTint, useTheme } from './src/theme';
import { isNight } from './src/sun';

type SeasonTab = 'cijfers' | 'gebieden' | 'medailles';
type Route =
  | { name: 'home' }
  | { name: 'day'; id: number; part: number; dir?: 1 | -1; rev?: number }
  | { name: 'run'; id: number; seg: number; part: number }
  | { name: 'settings' }
  | { name: 'season'; tab?: SeasonTab }
  | { name: 'live' }
  | { name: 'collect'; key: string }
  | { name: 'trip'; key: string }
  | { name: 'recap'; season: string }
  | { name: 'pistemap' }
  | { name: 'nav' }
  | { name: 'fit' };

const nl1 = (n: number) => n.toLocaleString(LOCALE(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kmhNum = (ms: number) => nl1(ms * 3.6);
const int = (n: number) => Math.round(n).toLocaleString(LOCALE());
const hm = (sec: number) => `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}`;
const hms = (sec: number) =>
  `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const haptic = {
  select: () => Haptics.selectionAsync().catch(() => {}),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};
// run screens are keyed per day, not per run, so stepping between runs doesn't replay the transition
const routeKey = (r: Route) =>
  r.name === 'day' || r.name === 'run' ? `${r.name}-${r.id}` : r.name === 'collect' || r.name === 'trip' ? `${r.name}-${r.key}` : r.name;

/** Fade + short slide when a screen appears. */
function ScreenIn({ children, back }: { children: ReactNode; back?: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v,
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [back ? -24 : 24, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Horizontal swipe (≥ 80 px, mostly sideways) with a light tick; vertical scrolling is left alone. */
function useSwipe(onLeft: () => unknown, onRight: () => unknown) {
  const cb = useRef({ onLeft, onRight });
  cb.current = { onLeft, onRight };
  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < 80 || Math.abs(g.dy) > 60) return;
          haptic.select();
          if (g.dx < 0) cb.current.onLeft();
          else cb.current.onRight();
        },
      }),
    [],
  );
}

/** Grey placeholder shapes that pulse while a screen computes (instead of a spinner). */
function Skeleton() {
  const t = useTheme();
  const v = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.9, duration: 650, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  const block = (h: number, w: number | `${number}%` = '100%', r = t.radius - 2) => (
    <Animated.View style={{ height: h, width: w, borderRadius: r, backgroundColor: t.c.divider, opacity: v }} />
  );
  return (
    <View style={{ flex: 1, padding: 20, gap: 16 }} accessibilityLabel="Laden">
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {block(48, 48, 12)}
        <View style={{ flex: 1, gap: 8 }}>
          {block(22, '70%', 6)}
          {block(12, '45%', 6)}
        </View>
      </View>
      {block(44)}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {block(70, '32%')}
        {block(70, '32%')}
        {block(70, '32%')}
      </View>
      {block(140)}
      {block(140)}
      {block(16, '60%', 6)}
      {block(16, '80%', 6)}
    </View>
  );
}

/** Shows skeleton shapes for two frames so the transition starts before a heavy screen computes. */
function Deferred({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // two frames: the skeleton and the first transition frame are painted before the analysis blocks JS
    let f2 = 0;
    const f1 = requestAnimationFrame(() => {
      f2 = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(f1);
      cancelAnimationFrame(f2);
    };
  }, []);
  if (ready) return <>{children}</>;
  return <Skeleton />;
}

/** Number that counts up to its value when it changes (not while live). */
function CountUp({ value, format, animate, ...rest }: { value: number; format: (n: number) => string; animate: boolean } & Omit<Parameters<typeof T>[0], 'children'>) {
  const [shown, setShown] = useState(animate ? 0 : value);
  const anim = useRef(new Animated.Value(animate ? 0 : value)).current;
  useEffect(() => {
    if (!animate) {
      anim.stopAnimation();
      anim.setValue(value);
      setShown(value);
      return;
    }
    const id = anim.addListener(({ value: x }) => setShown(x));
    Animated.timing(anim, { toValue: value, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [value, animate, anim]);
  return <T {...rest}>{format(shown)}</T>;
}

// Analyses of finished days, so going back and forth between day and run doesn't recompute.
const dayCache = new Map<string, { points: ReturnType<typeof getPoints>; full: Analysis }>();

const weightKg = () => {
  const v = Number(getSetting('weight'));
  return v >= 30 && v <= 200 ? v : 75;
};
const dayLabel = (s: Session) =>
  s.name || new Date(s.start).toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'long' });

export default function App() {
  return (
    <SafeAreaProvider>
      <AppRoot />
    </SafeAreaProvider>
  );
}

function AppRoot() {
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts(FONTS);
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const saved = getSetting('theme') as ThemeId | null;
    return saved && THEMES[saved] ? saved : DEFAULT_THEME;
  });
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [intro, setIntro] = useState(() => {
    if (getSetting('onboarded')) return false;
    if (listSessions().length) {
      setSetting('onboarded', '1'); // existing user: no intro
      return false;
    }
    return true;
  });
  const [langTick, setLangTick] = useState(0); // bumped when the language changes: redraws everything
  const [styleTick, setStyleTick] = useState(0); // bumped when sun mode / auto dark change
  const [night, setNight] = useState(false);
  useEffect(() => {
    // Auto dark: after sunset at your last position (from the latest recording, else the phone).
    const check = async () => {
      if (!settingOn('autoDark', false)) return setNight(false);
      const last = listSessions()[0];
      const pts = last ? getPointsSince(last.id, (last.end ?? Date.now()) - 600000) : [];
      let pos = pts.length ? pts[pts.length - 1] : null;
      if (!pos) {
        const p = await Location.getLastKnownPositionAsync().catch(() => null);
        if (p) pos = { lat: p.coords.latitude, lon: p.coords.longitude } as (typeof pts)[number];
      }
      setNight(pos ? isNight(Date.now(), pos.lat, pos.lon) : new Date().getHours() >= 17 || new Date().getHours() < 7);
    };
    check();
    const iv = setInterval(check, 5 * 60000);
    return () => clearInterval(iv);
  }, [styleTick]);
  const theme = useMemo(() => {
    const base = night ? THEMES.gletsjer : THEMES[themeId];
    return settingOn('sunMode', false) ? sunMode(base) : base;
  }, [themeId, night, styleTick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setupNotifications().catch(() => {});
    // name pistes of earlier days in the background (needs internet once per ski area)
    // then (re)register the auto-start geofences for the known ski areas
    const tm = setTimeout(
      () =>
        backfillPistes()
          .catch(() => 0)
          .then(() => refreshHuts())
          .catch(() => 0)
          .then(() => refreshLiftInfo())
          .catch(() => 0)
          .then(() => {
            resetRegions();
            const won = checkChallenges();
            if (won.length) {
              haptic.success();
              Alert.alert(won.length === 1 ? 'Uitdaging gehaald! 🎉' : `${won.length} uitdagingen gehaald! 🎉`, won.map((c) => `${c.emoji} ${c.title}`).join('\n'));
            }
            // first run with medals: count what you already had as seen, so only new ones pop up
            if (getSetting('medalsSeen') == null) {
              try {
                markMedalsSeen(medalsNow());
              } catch {
                // ignore
              }
            }
            return syncGeofences();
          })
          .catch(() => {}),
      4000,
    );
    return () => clearTimeout(tm);
  }, []);

  const chooseTheme = (id: ThemeId) => {
    setSetting('theme', id);
    setThemeId(id);
  };

  useEffect(() => {
    if (route.name === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute(
        route.name === 'run'
          ? { name: 'day', id: route.id, part: route.part }
          : route.name === 'collect' || route.name === 'recap'
            ? { name: 'season', tab: route.name === 'collect' ? 'gebieden' : 'cijfers' }
            : route.name === 'nav'
              ? { name: 'pistemap' }
              : { name: 'home' },
      );
      return true;
    });
    return () => sub.remove();
  }, [route]);

  if (!fontsLoaded)
    return (
      <View style={{ flex: 1, backgroundColor: theme.c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.c.accent} />
      </View>
    );

  const home = () => setRoute({ name: 'home' });
  if (intro)
    return (
      <ThemeContext.Provider value={theme}>
        <View key={langTick} style={{ flex: 1, backgroundColor: theme.c.bg, paddingTop: insets.top || (RNStatusBar.currentHeight ?? 24), paddingBottom: insets.bottom }}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          <Intro
            onDone={() => {
              setSetting('onboarded', '1');
              setIntro(false);
            }}
          />
        </View>
      </ThemeContext.Provider>
    );
  return (
    <ThemeContext.Provider value={theme}>
      <View key={langTick} style={{ flex: 1, backgroundColor: theme.c.bg, paddingTop: insets.top || (RNStatusBar.currentHeight ?? 24), paddingBottom: insets.bottom }}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <ScreenIn key={routeKey(route)} back={route.name === 'home' || (route.name === 'day' && route.dir === -1)}>
        {route.name === 'home' && (
          <HomeScreen
            onOpen={(id) => setRoute({ name: 'day', id, part: -1 })}
            onSettings={() => setRoute({ name: 'settings' })}
            onSeason={(tab) => setRoute({ name: 'season', tab })}
            onLive={() => setRoute({ name: 'live' })}
            onTrip={(key) => setRoute({ name: 'trip', key })}
            onMap={() => setRoute({ name: 'pistemap' })}
            onNav={() => setRoute({ name: 'nav' })}
            onFit={() => setRoute({ name: 'fit' })}
          />
        )}
        {route.name === 'fit' && <FitScreen onBack={home} />}
        {route.name === 'live' && <LiveScreen onBack={home} onMap={() => setRoute({ name: 'pistemap' })} onNav={() => setRoute({ name: 'nav' })} />}
        {route.name === 'pistemap' && (
          <Deferred>
            <PisteMapScreen onBack={home} onNav={() => setRoute({ name: 'nav' })} />
          </Deferred>
        )}
        {route.name === 'nav' && (
          <Deferred>
            <NavScreen onBack={() => setRoute({ name: 'pistemap' })} />
          </Deferred>
        )}
        {route.name === 'day' && (
          <Deferred>
          <DayScreen
            key={`${route.id}:${route.rev ?? 0}`}
            id={route.id}
            initialPart={route.part}
            onBack={home}
            onOpenRun={(seg, part) => setRoute({ name: 'run', id: route.id, seg, part })}
            onDay={(id, dir) => setRoute({ name: 'day', id, part: -1, dir, rev: Date.now() })}
          />
          </Deferred>
        )}
        {route.name === 'run' && (
          <Deferred>
          <RunScreen
            key={`${route.id}-${route.seg}`}
            id={route.id}
            segIndex={route.seg}
            onBack={() => setRoute({ name: 'day', id: route.id, part: route.part })}
            onGo={(seg) => setRoute({ ...route, seg })}
          />
          </Deferred>
        )}
        {route.name === 'settings' && (
          <SettingsScreen onBack={home} current={themeId} onChoose={chooseTheme} onStyle={() => setStyleTick((x) => x + 1)} onLang={() => setLangTick((x) => x + 1)} />
        )}
        {route.name === 'season' && (
          <SeasonScreen
            initialTab={route.tab ?? 'cijfers'}
            onBack={home}
            onOpen={(id) => setRoute({ name: 'day', id, part: -1 })}
            onCollect={(key) => setRoute({ name: 'collect', key })}
            onTrip={(key) => setRoute({ name: 'trip', key })}
            onRecap={(season) => setRoute({ name: 'recap', season })}
          />
        )}
        {route.name === 'recap' && (
          <Deferred>
            <RecapScreen season={route.season} onBack={() => setRoute({ name: 'season' })} onOpen={(id) => setRoute({ name: 'day', id, part: -1 })} />
          </Deferred>
        )}
        {route.name === 'collect' && (
          <Deferred>
            <CollectScreen regionKey={route.key} onBack={() => setRoute({ name: 'season', tab: 'gebieden' })} />
          </Deferred>
        )}
        {route.name === 'trip' && (
          <Deferred>
            <TripScreen tripKey={route.key} onBack={home} onOpen={(id) => setRoute({ name: 'day', id, part: -1 })} />
          </Deferred>
        )}
        </ScreenIn>
      </View>
    </ThemeContext.Provider>
  );
}

function collectDiag(): Diag {
  const c = (Platform.constants ?? {}) as { Release?: string; Brand?: string; Model?: string; Manufacturer?: string };
  let gps = '';
  try {
    const last = listSessions().find((x) => x.points > 20);
    if (last) {
      const gh = gpsHealth(getPointsSince(last.id, 0), Date.now(), false);
      gps = `${gh.n} punten, mediaan ${Math.round(gh.medianSec)} s, ${gh.gapCount} onderbrekingen (${Math.round(gh.gapSec / 60)} min)`;
    }
  } catch {
    // ignore
  }
  return {
    version: `${Application.nativeApplicationVersion ?? '?'} (${Application.nativeBuildVersion ?? '?'})`,
    android: `${c.Release ?? '?'} (SDK ${Platform.Version})`,
    device: `${c.Manufacturer ?? c.Brand ?? '?'} ${c.Model ?? ''}`.trim(),
    battery: batteryAllowed() ? 'onbeperkt (gevraagd en toegestaan)' : batteryAsked() ? 'gevraagd, niet toegestaan' : 'niet ingesteld',
    gps,
    lang: getSetting('lang') ?? 'auto',
  };
}

/** Two buttons: open a prefilled GitHub issue, or share the diagnosis text (no locations, no personal data). */
function ReportProblem() {
  const t = useTheme();
  return (
    <View>
      <T size={14} style={{ lineHeight: 21 }}>
        Werkt iets niet, of mis je iets? Meld het. In je melding komen alleen appversie, Android-versie, toestelmodel en de batterij- en GPS-status; nooit je locaties of dagen.
      </T>
      <View style={{ marginTop: 12 }}>
        <Btn title="Meld op GitHub" onPress={() => Linking.openURL(issueUrl(collectDiag()))} />
      </View>
      <View style={{ marginTop: 8 }}>
        <Btn title="Deel diagnose" kind="secondary" onPress={() => Share.share({ message: `SkiTracker diagnose\n${diagText(collectDiag())}` })} />
      </View>
      <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
        Een GitHub-account is nodig om op GitHub te melden. Zonder account: deel de diagnose.
      </T>
    </View>
  );
}

const INTRO_PAGES: { emoji: string; title: string; body: string }[] = [
  {
    emoji: '⛷️',
    title: 'Je skidag, vanzelf bijgehouden',
    body: 'Tik op Start bij de eerste lift en stop de telefoon weg. Afdalingen, liften, wachttijden en pistenamen worden vanzelf herkend. Alles blijft op je telefoon; er is geen account.',
  },
  {
    emoji: '📍',
    title: 'Locatie op de achtergrond',
    body: 'Met het scherm uit of de app op de achtergrond moet SkiTracker je locatie blijven volgen, anders mist je dag stukken. Kies straks in het Android-scherm "Altijd toestaan". De locatie gaat nooit naar een server van ons.',
  },
  {
    emoji: '🔋',
    title: 'Batterij op Onbeperkt',
    body: 'Sommige telefoons (Samsung, Xiaomi, OnePlus) zetten apps stil om batterij te sparen. Zet SkiTracker op Onbeperkt, dan stopt de opname niet midden op de piste.',
  },
];

function Intro({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const [i, setI] = useState(0);
  const pg = INTRO_PAGES[i];
  const last = i === INTRO_PAGES.length - 1;
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg, padding: 24, justifyContent: 'center' }}>
      <T style={{ fontSize: 64, textAlign: 'center' }}>{pg.emoji}</T>
      <T kind="heading" size={24} style={{ textAlign: 'center', marginTop: 16 }}>
        {pg.title}
      </T>
      <T size={16} color={t.c.muted} style={{ textAlign: 'center', marginTop: 12, lineHeight: 24 }}>
        {pg.body}
      </T>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 24 }}>
        {INTRO_PAGES.map((_, k) => (
          <View key={k} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k === i ? t.c.accent : t.c.border }} />
        ))}
      </View>
      <View style={{ marginTop: 28, gap: 8 }}>
        {last && <Btn title="Batterij instellen" kind="secondary" onPress={() => requestUnrestricted().then((r) => r === 'error' && openBatteryList())} />}
        <Btn title={last ? 'Aan de slag' : 'Volgende'} onPress={() => (last ? onDone() : setI(i + 1))} />
        {!last && <Btn title="Overslaan" kind="secondary" onPress={onDone} />}
      </View>
    </View>
  );
}

// --- building blocks --------------------------------------------------------
function T({
  children,
  style,
  kind = 'body',
  color,
  size = 15,
  numberOfLines,
  adjustsFontSizeToFit,
  allowFontScaling,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  kind?: 'body' | 'medium' | 'semibold' | 'heading' | 'display';
  color?: string;
  size?: number;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  allowFontScaling?: boolean;
}) {
  const t = useTheme();
  return (
    <Text
      allowFontScaling={allowFontScaling}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={adjustsFontSizeToFit ? 0.6 : undefined}
      style={[{ fontFamily: t.f[kind], fontSize: Math.round(size * (t.scale ?? 1)), color: color ?? t.c.text }, style]}
    >
      {tc(children)}
    </Text>
  );
}

/** Text for dark overlays and captured cards: theme font, never scaled by the system font size. */
function Sx({ k = 'body', style, children, numberOfLines }: { k?: 'body' | 'medium' | 'semibold' | 'heading' | 'display'; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  const t = useTheme();
  return (
    <Text allowFontScaling={false} numberOfLines={numberOfLines} style={[{ fontFamily: t.f[k] }, style]}>
      {tc(children)}
    </Text>
  );
}

/** One look for every text field. */
function inputStyle(t: Theme, extra?: ViewStyle): TextStyle {
  return { height: 48, borderRadius: t.radius, borderWidth: 1, borderColor: t.c.divider, backgroundColor: t.c.surface, paddingHorizontal: 12, color: t.c.text, fontFamily: t.f.body, fontSize: 15, ...(extra as TextStyle) };
}

function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.c.surface,
          borderRadius: t.radius,
          borderWidth: t.borderWidth > 1 ? 0 : t.borderWidth,
          borderColor: t.c.border,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

function Btn({
  title,
  onPress,
  kind = 'primary',
  disabled,
  height = 52,
  flex,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  height?: number;
  flex?: boolean;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.c.primary : kind === 'danger' ? t.c.rec : t.c.secondary;
  const fg = kind === 'primary' ? t.c.onPrimary : kind === 'danger' ? '#FFFFFF' : t.c.onSecondary;
  const outlined = kind === 'secondary' && t.borderWidth > 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          minHeight: height, // grows when a long title (or large text in sun mode) needs a second line
          paddingVertical: 8,
          borderRadius: t.radius,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          borderWidth: outlined ? (t.borderWidth > 1 ? 3 : 1) : 0,
          borderColor: t.c.border,
          opacity: pressed || disabled ? 0.6 : 1,
        },
        flex && { flex: 1 },
      ]}
    >
      <T kind="semibold" size={16} color={fg} numberOfLines={2} adjustsFontSizeToFit style={{ textAlign: 'center' }}>
        {title}
      </T>
    </Pressable>
  );
}

/** Stop button that only fires when held, so it cannot be hit by accident in a pocket or with gloves. */
function HoldButton({ title, hint, onHold, height = 68 }: { title: string; hint: string; onHold: () => void; height?: number }) {
  const t = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const [showHint, setShowHint] = useState(false);
  const HOLD_MS = 1200;
  const filled = t.id === 'pistebord';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      delayLongPress={HOLD_MS}
      onPressIn={() => {
        setShowHint(false);
        Animated.timing(progress, { toValue: 1, duration: HOLD_MS, useNativeDriver: false }).start();
      }}
      onPressOut={() => {
        progress.stopAnimation();
        Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
      }}
      onPress={() => setShowHint(true)}
      onLongPress={() => {
        haptic.success();
        onHold();
      }}
      style={{
        flex: 1,
        height,
        borderRadius: t.radius + 4,
        borderWidth: filled ? 0 : 2,
        borderColor: t.c.rec,
        backgroundColor: filled ? t.c.rec : t.c.recSoftBg,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          backgroundColor: filled ? 'rgba(0,0,0,0.35)' : t.c.rec,
          opacity: filled ? 1 : 0.35,
          width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
      <T kind="semibold" size={18} color={filled ? '#FFFFFF' : t.c.recSoftText}>
        {title}
      </T>
      <T size={12} color={filled ? '#FFFFFF' : t.c.recSoftText}>
        {showHint ? 'Houd de knop ingedrukt' : hint}
      </T>
    </Pressable>
  );
}

function Stat({ value, unit, caption, compact = false, color, big = false }: { value: string; unit?: string; caption: string; compact?: boolean; color?: string; big?: boolean }) {
  const t = useTheme();
  const size = big ? 34 : compact ? 20 : 24;
  return (
    <View>
      <T kind="display" size={size} numberOfLines={1} adjustsFontSizeToFit color={color}>
        {value}
        {unit ? <T size={big ? 16 : compact ? 11 : 14} color={t.c.muted} kind="medium">{` ${unit}`}</T> : null}
      </T>
      <T size={12} kind={t.upper ? 'medium' : 'body'} color={t.c.muted}>
        {label(t, caption)}
      </T>
    </View>
  );
}

type StatItem = [string, string | undefined, string];

/**
 * Grid of stats: cards (Gletsjer/Topokaart) or a ruled table (Pistebord). With a tone the section gets its own
 * accent colour, and `hero` puts the first item on its own full-width row, larger and tinted.
 */
function StatGrid({ items, columns = 2, tone, hero = false }: { items: StatItem[]; columns?: number; tone?: Tone; hero?: boolean }) {
  const t = useTheme();
  const compact = columns >= 3;
  const ruled = t.id === 'pistebord';
  const accent = tone ? toneColor(t, tone) : undefined;
  const head = hero ? items[0] : null;
  const rest = hero ? items.slice(1) : items;
  const rows: StatItem[][] = [];
  for (let i = 0; i < rest.length; i += columns) rows.push(rest.slice(i, i + columns));
  if (ruled)
    return (
      <View style={{ borderTopWidth: 3, borderColor: accent ?? t.c.text }}>
        {head && (
          <View style={{ paddingVertical: 12, borderBottomWidth: rows.length ? 1 : 0, borderColor: t.c.divider }}>
            <Stat value={head[0]} unit={head[1]} caption={head[2]} big color={accent} />
          </View>
        )}
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', borderBottomWidth: r < rows.length - 1 ? 1 : 0, borderColor: t.c.divider }}>
            {row.map(([v, u, c], i) => (
              <View key={c} style={{ flex: 1, paddingVertical: 12, paddingLeft: i ? (compact ? 10 : 14) : 0, borderLeftWidth: i ? 1 : 0, borderColor: t.c.divider }}>
                <Stat value={v} unit={u} caption={c} compact={compact} />
              </View>
            ))}
            {row.length < columns && Array.from({ length: columns - row.length }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
    );
  return (
    <View style={{ gap: 8 }}>
      {head && tone && (
        <Card style={{ backgroundColor: toneTint(t, tone), borderColor: accent, paddingVertical: 12, paddingHorizontal: 16 }}>
          <Stat value={head[0]} unit={head[1]} caption={head[2]} big color={accent} />
        </Card>
      )}
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map(([v, u, c]) => (
            <Card key={c} style={[{ flex: 1, paddingVertical: 12, paddingHorizontal: compact ? 10 : 14 }, accent ? { borderTopWidth: 2, borderTopColor: accent } : null]}>
              <Stat value={v} unit={u} caption={c} compact={compact} />
            </Card>
          ))}
          {row.length < columns && Array.from({ length: columns - row.length }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

function IconButton({ onPress, label: a11y, children }: { onPress: () => void; label: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx(a11y)}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: t.dark ? t.c.surface : t.c.surface,
        borderWidth: t.borderWidth,
        borderColor: t.c.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}

const BackIcon = ({ color }: { color: string }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M15 18l-6-6 6-6" />
  </Svg>
);

const ChevronIcon = ({ color }: { color: string }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M9 18l6-6-6-6" />
  </Svg>
);

const MoreIcon = ({ color }: { color: string }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d="M5 12h.01M12 12h.01M19 12h.01" stroke={color} strokeWidth={3.2} strokeLinecap="round" />
  </Svg>
);

/** Segmented tabs; sticks to the top of a ScrollView via stickyHeaderIndices. */
function TabBar<K extends string>({ tabs, value, onChange }: { tabs: [K, string][]; value: K; onChange: (k: K) => void }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.c.bg, paddingVertical: 8, marginHorizontal: -20, paddingHorizontal: 20 }}>
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: t.c.surface,
          borderRadius: t.radius,
          borderWidth: t.borderWidth ? 1 : 0,
          borderColor: t.c.divider,
          padding: 3,
        }}
      >
        {tabs.map(([k, txt]) => {
          const on = k === value;
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) haptic.select();
                onChange(k);
              }}
              style={{
                flexGrow: Math.max(1, txt.length / 7),
                flexBasis: 0,
                minHeight: 40,
                paddingHorizontal: 2,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: t.radius - 3,
                backgroundColor: on ? t.c.primary : 'transparent',
              }}
            >
              <T kind="semibold" size={12} color={on ? t.c.onPrimary : t.c.muted} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={{ fontSize: 12 }}>
                {txt}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type MenuItem = { label: string; onPress: () => void; danger?: boolean; disabled?: boolean };
/** Bottom sheet with actions. */
function ActionMenu({ visible, onClose, items }: { visible: boolean; onClose: () => void; items: MenuItem[] }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable
          onPress={() => {}}
          style={{ backgroundColor: t.c.surface, borderTopLeftRadius: t.radius + 6, borderTopRightRadius: t.radius + 6, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 }}
        >
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.c.divider, marginBottom: 8 }} />
          {items.map((it, i) => (
            <Pressable
              key={it.label}
              disabled={it.disabled}
              onPress={() => {
                onClose();
                setTimeout(it.onPress, 150);
              }}
              style={({ pressed }) => ({
                minHeight: 52,
                justifyContent: 'center',
                borderTopWidth: i ? 1 : 0,
                borderColor: t.c.divider,
                opacity: it.disabled ? 0.4 : pressed ? 0.6 : 1,
              })}
            >
              <T kind="semibold" size={16} color={it.danger ? t.c.rec : t.c.text}>
                {it.label}
              </T>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const MapIcon = ({ color }: { color: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z" />
    <Path d="M8 2v16M16 6v16" />
  </Svg>
);

const GearIcon = ({ color }: { color: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
    <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
);

/** Contour-line decoration for Topokaart. */
function Contours() {
  const t = useTheme();
  if (!t.contours) return null;
  return (
    <Svg width={390} height={420} viewBox="0 0 390 420" fill="none" style={{ position: 'absolute', left: -20, top: 40 }} pointerEvents="none">
      <Path d="M195 120 C236 120 256 152 252 188 C248 226 218 248 186 246 C152 244 132 218 134 186 C136 150 160 120 195 120 Z" stroke={t.c.contour} strokeWidth={1.2} />
      <Path d="M195 80 C260 78 300 130 290 190 C282 250 230 290 180 286 C120 282 88 240 92 180 C96 120 140 82 195 80 Z" stroke={t.c.contour} strokeWidth={1.2} />
      <Path d="M195 40 C290 36 340 110 332 196 C324 280 250 330 176 326 C96 322 48 262 52 176 C56 98 116 44 195 40 Z" stroke={t.c.contour} strokeWidth={1.2} />
      <Path d="M195 2 C318 -2 380 96 372 200 C364 304 270 370 170 366 C70 362 8 288 12 176 C16 76 92 6 195 2 Z" stroke={t.c.contour} strokeWidth={1.2} />
    </Svg>
  );
}

function SectionTitle({ children, tone }: { children: string; tone?: Tone }) {
  const t = useTheme();
  const text = (
    <T kind="semibold" size={t.upper ? 13 : 16} style={{ letterSpacing: t.upper ? 1 : 0 }}>
      {label(t, children)}
    </T>
  );
  if (!tone) return <View style={{ marginTop: 18, marginBottom: 8 }}>{text}</View>;
  return (
    <View style={{ marginTop: 22, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 4, height: t.upper ? 14 : 18, borderRadius: 2, backgroundColor: toneColor(t, tone) }} />
      {text}
    </View>
  );
}

// --- Home: dashboard ------------------------------------------------------------
const isToday = (t: number) => new Date(t).toDateString() === new Date().toDateString();

function HomeScreen({
  onOpen,
  onSettings,
  onSeason,
  onLive,
  onTrip,
  onMap,
  onNav,
  onFit,
}: {
  onFit: () => void;
  onOpen: (id: number) => void;
  onSettings: () => void;
  onSeason: (tab?: SeasonTab) => void;
  onLive: () => void;
  onTrip: (key: string) => void;
  onMap: () => void;
  onNav: () => void;
}) {
  const t = useTheme();
  const [tracking, setTracking] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [shownId, setShownId] = useState<number | null>(null); // session on the dashboard
  const [picked, setPicked] = useState<number | null>(null); // day chosen in the strip (null = today / latest)
  const pickedRef = useRef<number | null>(null);
  const [data, setData] = useState<Analysis | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(async () => {
    const id = getActiveSessionId();
    const all = listSessions();
    // Dashboard: the day picked in the strip, else the running session, else the most recent day.
    const pick = pickedRef.current != null && all.some((x) => x.id === pickedRef.current) ? pickedRef.current : null;
    const shown = pick ?? id ?? all[0]?.id ?? null;
    setActiveId(id);
    setShownId(shown);
    setTracking(await isTracking());
    setSessions(all);
    setData(shown != null ? analyse(getPoints(shown)) : null);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    resumeIfNeeded().finally(refresh);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const pick = (id: number | null) => {
    pickedRef.current = id;
    setPicked(id);
    refresh();
  };

  useEffect(() => {
    if (activeId == null || shownId !== activeId) return;
    const dataTimer = setInterval(refresh, 5000);
    const clockTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(dataTimer);
      clearInterval(clockTimer);
    };
  }, [activeId, shownId, refresh]);

  // tapped the morning notification ("Tik hier om de opname te starten")
  const startRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    const handle = (r: Notifications.NotificationResponse | null) => {
      const action = r?.notification.request.content.data?.action;
      if (!r || (action !== 'start' && action !== 'open')) return;
      const id = r.notification.request.identifier + ':' + r.actionIdentifier;
      if (getSetting('handledResponse') === id) return; // the last response is returned on every launch
      setSetting('handledResponse', id);
      if (action === 'open') {
        const day = Number(r.notification.request.content.data?.id);
        if (day && getSession(day)) onOpen(day);
        return;
      }
      if (getActiveSessionId() == null) startRef.current();
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  const start = async () => {
    setBusy(true);
    try {
      // Google Play: show what the location is for BEFORE the system permission question
      if (getSetting('locDisclosure') !== '1') {
        const yes = await new Promise<boolean>((resolve) =>
          Alert.alert(LOCATION_DISCLOSURE.title, LOCATION_DISCLOSURE.body, [
            { text: LOCATION_DISCLOSURE.decline, style: 'cancel', onPress: () => resolve(false) },
            { text: LOCATION_DISCLOSURE.accept, onPress: () => resolve(true) },
          ], { cancelable: false }),
        );
        if (!yes) return;
        setSetting('locDisclosure', '1');
      }
      const perm = await requestPermissions();
      if (!perm.ok) {
        Alert.alert('Geen toestemming', perm.message ?? '', [
          { text: 'Annuleren' },
          { text: 'Instellingen', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      await startTracking();
      haptic.tap();
      // first recording: ask Android once to leave the app alone in the background (system dialog)
      if (!batteryAsked()) requestUnrestricted().catch(() => undefined);
      pickedRef.current = null;
      setPicked(null);
      await refresh();
    } catch (e) {
      Alert.alert('Starten mislukt', String(e));
    } finally {
      setBusy(false);
    }
  };

  startRef.current = start;
  const stop = async () => {
    const id = activeId;
    await stopTracking();
    await refresh();
    if (id == null) return;
    const ended = getSession(id);
    const pts = getPoints(id);
    const mins = ended?.end != null ? (ended.end - ended.start) / 60000 : 0;
    if (mins < 3 || pts.length < 20) {
      Alert.alert('Korte opname', `Deze opname duurde ${Math.max(0, Math.round(mins))} min met ${pts.length} GPS-punten. Verwijderen?`, [
        { text: 'Bewaren' },
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: () => {
            deleteSession(id);
            invalidateSummary(id);
            refresh();
          },
        },
      ]);
      return;
    }
    invalidateSummary(id);
    try {
      const all = medalsNow();
      const nw = newMedals(all, seenMedals());
      markMedalsSeen(all);
      if (nw.length) setTimeout(() => setCelebrate(nw), 400);
    } catch {
      // medals are a bonus
    }
    // name today's pistes now, then see whether a challenge got completed
    backfillPistes()
      .catch(() => 0)
      .then(() => {
        resetRegions();
        const won = checkChallenges();
        if (won.length) {
          haptic.success();
          setTimeout(() => Alert.alert(won.length === 1 ? 'Uitdaging gehaald! 🎉' : `${won.length} uitdagingen gehaald! 🎉`, won.map((c) => `${c.emoji} ${c.title}`).join('\n')), 1500);
        }
      });
    const fresh = newRecordsFor(id);
    if (fresh.length) haptic.success();
    if (fresh.length)
      Alert.alert(
        fresh.length === 1 ? 'Nieuw record!' : `${fresh.length} nieuwe records!`,
        fresh.map((r) => `${r.label}: ${fmtRecord(r)}`).join('\n'),
      );
  };

  const recording = activeId != null;
  const live = recording && shownId === activeId; // the dashboard shows the running day
  const shown = shownId != null ? getSession(shownId) : null;
  const st = data?.stats;
  const last = data?.points[data.points.length - 1];
  const fresh = live && last ? now - last.t < 30000 : false;
  const currentSpeed = fresh && data ? data.speed[data.speed.length - 1] : 0;
  const stale = live && last ? now - last.t > 60000 : false;
  const segs = data?.segments ?? [];
  const lastSeg = segs[segs.length - 1];
  const nPoints = data?.points.length ?? 0;
  const current = !live
    ? null
    : lastSeg && lastSeg.end >= nPoints - 10
      ? `${lastSeg.kind === 'run' ? 'Afdaling' : 'Lift'} ${segs.filter((s) => s.kind === lastSeg.kind).length}`
      : currentSpeed < 1.5
        ? 'Stilstand'
        : 'Onderweg';
  const elapsed = live && shown ? (now - shown.start) / 1000 : st?.totalTime ?? 0;
  const title = live
    ? 'Vandaag'
    : shown
      ? shown.name ||
        (isToday(shown.start) ? 'Vandaag' : new Date(shown.start).toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'long' }))
      : 'Nog geen skidag';
  const unsavedBackup = useMemo(() => {
    const lb = lastBackupTime();
    return sessions.filter((x) => x.end != null && (lb == null || x.end > lb)).length;
  }, [sessions]);
  const dash = (n: number | null | undefined, f: (x: number) => string) => (n == null || !data ? '–' : f(n));
  const [pulling, setPulling] = useState(false);
  const [celebrate, setCelebrate] = useState<Medal[]>([]);
  const pull = async () => {
    setPulling(true);
    await resumeIfNeeded().catch(() => {});
    await refresh();
    setPulling(false);
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} colors={[t.c.accent]} progressBackgroundColor={t.c.surface} />}
    >
      <Contours />
      <MedalCelebration medals={celebrate} onClose={() => setCelebrate([])} />
      {/* header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T kind="heading" size={22} numberOfLines={1} adjustsFontSizeToFit color={t.id === 'topokaart' ? t.c.accent : t.c.text} style={{ letterSpacing: t.upper ? -0.5 : 0.5, flex: 1 }}>
          {t.id === 'gletsjer' ? 'Ski Tracker' : 'SKI TRACKER'}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton onPress={onMap} label="Pistekaart en routeplanner">
          <MapIcon color={t.c.text} />
        </IconButton>
        <IconButton onPress={onSettings} label={unsavedBackup >= 2 ? 'Instellingen, back-up aanbevolen' : 'Instellingen'}>
          <GearIcon color={t.c.text} />
          {unsavedBackup >= 2 && (
            <View style={{ position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: t.c.rec, borderWidth: 2, borderColor: t.c.bg }} />
          )}
        </IconButton>
        </View>
      </View>

      {activeId != null && <GpsBanner />}

      {/* day strip: today and earlier days, then season & records */}
      <DayStrip sessions={sessions} shownId={shownId} activeId={activeId} onPick={(id) => pick(id)} onSeason={onSeason} onTrip={onTrip} />

      {/* status + start */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T kind="heading" size={20} numberOfLines={2}>
            {label(t, title)}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
            {live && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tracking ? t.c.rec : t.c.muted }} />}
            <T size={14} color={live ? t.c.recSoftText : t.c.muted} kind={live ? 'semibold' : 'body'}>
              {live
                ? `${tracking ? 'Opname' : 'Gepauzeerd'} ${hms(elapsed)}${last?.acc != null ? ` · GPS ±${Math.round(last.acc)} m` : ''}`
                : shown
                  ? `${clock(shown.start)}–${shown.end ? clock(shown.end) : ''} · ${duration(elapsed)}${sportOf(shown) === 'snowboard' ? ` · ${SPORT_EMOJI.snowboard}` : ''}`
                  : 'Start bij de eerste lift'}
            </T>
          </View>
        </View>
        {!recording && (
          <Pressable
            accessibilityRole="button"
            onPress={start}
            disabled={busy}
            style={({ pressed }) => ({
              height: 48,
              paddingHorizontal: 18,
              borderRadius: t.radius,
              backgroundColor: t.c.rec,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              opacity: pressed || busy ? 0.6 : 1,
            })}
          >
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' }} />
            <T kind="semibold" size={16} color="#FFFFFF">
              {label(t, busy ? 'Bezig…' : 'Start')}
            </T>
          </Pressable>
        )}
      </View>

      {live && !tracking && (
        <Card style={{ borderWidth: 2, borderColor: t.c.rec, marginTop: 12 }}>
          <T size={14} style={{ marginBottom: 12 }}>
            De opname is gestopt door het systeem. Tik op Hervat. Gebeurt dit vaker, zet de batterijoptimalisatie uit (Instellingen).
          </T>
          <Btn title="Hervat" onPress={start} disabled={busy} />
        </Card>
      )}
      {stale && tracking && (
        <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
          Al even geen GPS-punt. In een gondel of binnen is dat normaal.
        </T>
      )}
      {live && tracking && settingOn('gpsSaver', false) && (
        <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
          {`Accubesparing: GPS ${GPS_MODE_WORD[gpsModeNow()]}`}
        </T>
      )}

      {/* big number */}
      <View
        style={{
          marginTop: 16,
          backgroundColor: t.c.hero,
          borderRadius: t.radius,
          paddingVertical: t.id === 'pistebord' ? 14 : 2,
          paddingHorizontal: t.id === 'pistebord' ? 18 : 0,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <T kind="semibold" size={12} color={t.c.heroMuted} style={{ letterSpacing: 1.2 }}>
            {live ? 'SNELHEID NU' : 'TOPSNELHEID'}
          </T>
          {data || live ? (
            <CountUp
              kind="display"
              size={96}
              color={t.c.onHero}
              style={{ lineHeight: 100, letterSpacing: t.id === 'gletsjer' ? -3 : -2 }}
              value={live ? currentSpeed : st?.maxSpeed ?? 0}
              format={kmhNum}
              animate={!live}
            />
          ) : (
            <T kind="display" size={96} color={t.c.heroMuted} style={{ lineHeight: 100 }}>
              –
            </T>
          )}
          <T size={16} color={t.c.heroMuted}>
            km/u
          </T>
        </View>
        {live && current && (
          <View style={{ alignItems: 'flex-end', paddingBottom: 4 }}>
            <T size={12} color={t.c.heroMuted}>
              Nu
            </T>
            <T kind="semibold" size={16} color={t.c.onHero}>
              {current}
            </T>
          </View>
        )}
      </View>

      {live && (
        <View style={{ marginTop: 12 }}>
          <Btn title="Groot scherm (handschoenen)" kind="secondary" onPress={onLive} />
          <View style={{ marginTop: 8, gap: 8 }}>
            {shownId != null && <Btn title="Details van deze dag" kind="secondary" onPress={() => onOpen(shownId)} />}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn title="Pistekaart en route" kind="secondary" flex onPress={onMap} />
              {!!getSetting('hotel') && <Btn title="Naar mijn hotel" kind="secondary" flex onPress={() => hotelTour() && onNav()} />}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn title="🏅 Medailles" kind="secondary" flex onPress={() => onSeason('medailles')} />
              <Btn title="💪 Fit blijven" kind="secondary" flex onPress={onFit} />
            </View>
          </View>
        </View>
      )}

      {sessions.length === 0 && !recording && (
        <Card style={{ marginTop: 16, gap: 8 }}>
          <T kind="heading" size={18}>
            Welkom
          </T>
          <T size={14}>
            Tik op Start bij de eerste lift en stop de telefoon weg. Afdalingen, liften, wachttijden en pistenamen worden vanzelf
            herkend; dat werkt ook zonder internet.
          </T>
          <T size={14} color={t.c.muted}>
            Tip: zet de batterij van SkiTracker op Onbeperkt, dan stopt Android de opname niet. Je vindt dit onder Instellingen → Opnemen.
          </T>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Btn title="Instellingen" kind="secondary" onPress={onSettings} />
            </View>
          </View>
        </Card>
      )}

      {!live && (
        <View style={{ marginTop: 12, gap: 8 }}>
          {shownId != null && data && <Btn title="Details van deze dag" kind="secondary" onPress={() => onOpen(shownId)} />}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn title="Pistekaart en route" kind="secondary" flex onPress={onMap} />
            {!!getSetting('hotel') && <Btn title="Naar mijn hotel" kind="secondary" flex onPress={() => hotelTour() && onNav()} />}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn title="🏅 Medailles" kind="secondary" flex onPress={() => onSeason('medailles')} />
            <Btn title="💪 Fit blijven" kind="secondary" flex onPress={onFit} />
          </View>
        </View>
      )}

      {live && last && <HomeNearby lat={last.lat} lon={last.lon} />}
      {!live && data && shown && Date.now() - shown.start < 3 * 86400000 && <TomorrowCard day={data} />}

      {(data || recording) && <>
      {/* groups */}
      <SectionTitle tone="speed">Snelheid</SectionTitle>
      <StatGrid
        tone="speed"
        hero
        columns={live ? 2 : 1}
        items={[
          [dash(st?.maxSpeed, kmhNum), 'km/u', 'Maximaal'],
          [dash(st?.avgRunSpeed, kmhNum), 'km/u', 'Gem. op piste'],
          ...(live ? [[kmhNum(currentSpeed), 'km/u', 'Nu'] as StatItem] : []),
        ]}
      />

      <SectionTitle tone="distance">Afstand</SectionTitle>
      <StatGrid
        tone="distance"
        hero
        columns={2}
        items={[
          [dash(st?.skiDistance, (m) => nl1(m / 1000)), 'km', 'Skiën'],
          [dash(st?.liftDistance, (m) => nl1(m / 1000)), 'km', 'Met de lift'],
          [dash(st?.totalDistance, (m) => nl1(m / 1000)), 'km', 'Totaal'],
        ]}
      />

      <SectionTitle tone="height">Hoogte</SectionTitle>
      <StatGrid
        tone="height"
        hero
        columns={live ? 3 : 2}
        items={[
          [dash(st?.descent, int), 'm', 'Omlaag'],
          [dash(st?.ascentByLift, int), 'm', 'Omhoog (lift)'],
          [dash(st?.biggestDrop, int), 'm', 'Grootste drop'],
          ...(live ? [[last?.alt != null ? int(last.alt) : '–', 'm', 'Huidig'] as StatItem] : []),
          [dash(st?.minAlt, int), 'm', 'Laagste'],
          [dash(st?.maxAlt, int), 'm', 'Hoogste'],
        ]}
      />

      <SectionTitle tone="runs">Afdalingen</SectionTitle>
      <StatGrid
        tone="runs"
        hero
        columns={2}
        items={[
          [data ? String(st?.runs ?? 0) : '–', undefined, 'Afdalingen'],
          [data ? String(st?.lifts ?? 0) : '–', undefined, 'Liften'],
          [dash(st?.longestRun, (m) => nl1(m / 1000)), 'km', 'Langste'],
        ]}
      />

      <SectionTitle tone="time">Tijd</SectionTitle>
      <StatGrid
        tone="time"
        hero
        columns={3}
        items={[
          [dash(st?.totalTime, hm), 'u', 'Totaal'],
          [dash(st?.runTime, hm), 'u', 'Op de piste'],
          [dash(st?.liftTime, hm), 'u', 'In de lift'],
          [dash(st?.liftWait, (x) => String(Math.round(x / 60))), 'min', 'Wachten (lift)'],
          [dash(st?.avgLiftWait, (x) => nl1(x / 60)), 'min', 'Gem. wachttijd'],
          [dash(st?.maxLiftWait, (x) => nl1(x / 60)), 'min', 'Langste rij'],
        ]}
      />
      {st && st.totalTime > 0 && (
        <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
          {`≈ ${int(kcal(st, weightKg()))} kcal verbrand (schatting voor ${weightKg()} kg)`}
        </T>
      )}

      {live && data && data.points.length > 1 && (
        <>
          <SectionTitle tone="height">Hoogteprofiel</SectionTitle>
          <Card style={{ paddingHorizontal: 8 }}>
            <AltitudeProfile analysis={data} height={130} />
          </Card>
          <SectionTitle tone="speed">Snelheidsprofiel</SectionTitle>
          <Card style={{ paddingHorizontal: 8 }}>
            <SpeedTimeline analysis={data} height={130} />
          </Card>
        </>
      )}
      </>}

      {/* actions */}
      <View style={{ marginTop: 20, gap: 12 }}>
        {live && (
          <View style={{ flexDirection: 'row' }}>
            <HoldButton title="Stoppen" hint="Houd vast om de dag af te sluiten" onHold={stop} />
          </View>
        )}
      </View>
    </ScrollView>
  );
}

/** Warns while recording when the phone throttles or stops the GPS in the background (shows as few points or a silent gap). */
function GpsBanner() {
  const t = useTheme();
  const [h, setH] = useState<ReturnType<typeof gpsHealth> | null>(null);
  useEffect(() => {
    const load = () => {
      const id = getActiveSessionId();
      setH(id == null ? null : gpsHealth(getPointsSince(id, Date.now() - 20 * 60000), Date.now(), true));
    };
    load();
    const d = setInterval(load, 10000);
    return () => clearInterval(d);
  }, []);
  if (!h || h.level === 'ok') return null;
  const min = Math.max(1, Math.round((h.ageSec ?? 0) / 60));
  return (
    <Card style={{ marginTop: 12, borderWidth: 1, borderColor: t.c.rec, gap: 6 }}>
      <T kind="semibold" size={14} color={t.c.rec}>
        {h.level === 'stale' ? `Al ${min} min geen GPS-punten` : `Weinig GPS-punten (om de ${Math.round(h.recentMedianSec ?? 0)} s)`}
      </T>
      <T size={12} color={t.c.muted}>
        De telefoon beperkt SkiTracker op de achtergrond, daardoor missen afdalingen en hoogtemeters. Zet de batterij van SkiTracker op Onbeperkt en haal de app uit de slaapstand-lijsten (zie Instellingen → Hulp en info).
      </T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Btn title="Sta altijd op achtergrond toe" onPress={() => requestUnrestricted().then((r) => r === 'error' && openBatteryList())} flex />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="Batterijlijst" kind="secondary" onPress={openBatteryList} flex />
        <Btn title="App-instellingen" kind="secondary" onPress={() => Linking.openSettings()} flex />
      </View>
    </Card>
  );
}

// --- Live (big numbers, screen stays on) ------------------------------------------
function LiveScreen({ onBack, onMap, onNav }: { onBack: () => void; onMap: () => void; onNav: () => void }) {
  useKeepAwake();
  const t = useTheme();
  const [now, setNow] = useState(Date.now());
  const [a, setA] = useState<Analysis | null>(null);
  const id = getActiveSessionId();
  useEffect(() => {
    const load = () => {
      const cur = getActiveSessionId();
      setA(cur != null ? analyse(getPoints(cur)) : null);
    };
    load();
    const d = setInterval(load, 3000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(d);
      clearInterval(c);
    };
  }, []);
  const last = a?.points[a.points.length - 1];
  const fresh = last ? now - last.t < 30000 : false;
  const speed = fresh && a ? a.speed[a.speed.length - 1] : 0;
  const st = a?.stats;
  const sess = id != null ? getSession(id) : null;
  const Big = ({ v, u, c }: { v: string; u: string; c: string }) => (
    <View style={{ flex: 1, paddingVertical: 12 }}>
      <T size={14} color={t.c.muted} kind="semibold">
        {c}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <T kind="display" size={54} style={{ lineHeight: 60 }} numberOfLines={1} adjustsFontSizeToFit>
          {v}
        </T>
        <T size={16} color={t.c.muted}>
          {u}
        </T>
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1, padding: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: id != null ? t.c.rec : t.c.muted }} />
          <T kind="semibold" size={18}>
            {sess ? hms((now - sess.start) / 1000) : 'Geen opname'}
          </T>
        </View>
        <T kind="semibold" size={18} color={t.c.muted}>
          {clock(now)}
        </T>
      </View>
      {id != null && <GpsBanner />}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <T size={16} color={t.c.muted} kind="semibold">
          km/u
        </T>
        <T kind="display" size={180} style={{ lineHeight: 190, letterSpacing: -4 }} numberOfLines={1} adjustsFontSizeToFit>
          {Math.round(speed * 3.6)}
        </T>
        <T size={16} color={t.c.muted}>
          {`max ${st ? kmhNum(st.maxSpeed) : '–'} km/u`}
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderColor: t.c.divider }}>
        <Big v={last?.alt != null ? int(last.alt) : '–'} u="m" c="Hoogte" />
        <Big v={st ? int(st.descent) : '–'} u="m" c="Omlaag" />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderColor: t.c.divider }}>
        <Big v={st ? String(st.runs) : '–'} u="" c="Afdalingen" />
        <Big v={st ? nl1(st.skiDistance / 1000) : '–'} u="km" c="Skiën" />
      </View>
      <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
        <Btn title="Terug" kind="secondary" onPress={onBack} flex />
        <Btn title="Pistekaart" kind="secondary" onPress={onMap} flex />
        {!!getSetting('hotel') && <Btn title="Naar hotel" kind="secondary" onPress={() => hotelTour() && onNav()} flex />}
      </View>
      <T size={12} color={t.c.muted} style={{ textAlign: 'center', marginTop: 8 }}>
        Het scherm blijft aan zolang dit scherm open is.
      </T>
    </View>
  );
}

// --- Day -------------------------------------------------------------------------
/** Points and analysis of a day; finished days come from dayCache. */
function loadDay(id: number) {
  {
    const sess = getSession(id);
    const key = sess?.end != null ? `${id}:${sess.end}:${sess.name ?? ''}` : null;
    const hit = key ? dayCache.get(key) : undefined;
    if (hit) return hit;
    const pts = getPoints(id);
    const res = { points: pts, full: analyse(pts) };
    if (key) {
      for (const k of dayCache.keys()) if (k.startsWith(`${id}:`)) dayCache.delete(k);
      if (dayCache.size > 6) dayCache.delete(dayCache.keys().next().value!);
      dayCache.set(key, res);
    }
    return res;
  }
}

function useDayAnalysis(id: number) {
  const { points, full } = useMemo(() => loadDay(id), [id]);
  const parts = useMemo(() => dayParts(full), [full]);
  // Day-wide numbering, so "Afdaling 7" keeps its number in every view.
  const numbers = useMemo(() => {
    const m = new Map<number, number>();
    let r = 0;
    let l = 0;
    for (const s of full.segments) m.set(s.startTime, s.kind === 'run' ? ++r : ++l);
    return m;
  }, [full]);
  return { points, full, parts, numbers };
}

/** Piste/lift names for a day, from cached OpenStreetMap data or downloaded once.
 *  A day partly outside the stored areas uses what overlaps, and downloads the rest. */
function usePisteMatch(id: number, full: Analysis, finished: boolean) {
  const [tick, setTick] = useState(0);
  const [fetchStatus, setFetchStatus] = useState<string | null>(null);
  const local = useMemo(() => {
    const b = skiBbox(full);
    if (!b) return { area: null as OsmArea | null, covered: true, none: true };
    const c = cachedArea(b);
    if (c) return { area: c, covered: true, none: false };
    return { area: overlappingArea(b), covered: false, none: false };
  }, [full, tick]);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (local.covered) return;
    setFetchStatus('loading');
    areaFor(full, true)
      .then((r) => {
        if (!mounted.current) return;
        setFetchStatus(r.status);
        if (r.area) setTick((n) => n + 1);
      })
      .catch(() => mounted.current && setFetchStatus('offline'));
  }, [full, local.covered]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = local.none ? 'none' : local.covered ? 'cached' : fetchStatus === 'ok' || fetchStatus == null ? 'loading' : fetchStatus;
  const matches = useMemo(() => (local.area ? matchDay(full, local.area) : null), [local.area, full]);
  useEffect(() => {
    if (finished && local.covered && matches && getSetting(`pisteDone:${id}`) !== String(PISTE_VERSION)) saveMatches(id, full, matches);
  }, [finished, matches, id, full, local.covered]);
  return { area: local.area, status, matches };
}

/** One line under the runs/map when piste names are (partly) missing. */
function pisteHint(status: string, hasArea: boolean): string | null {
  if (status === 'cached' || status === 'none') return null;
  if (status === 'loading') return hasArea ? 'Rest van de pistes laden uit OpenStreetMap…' : 'Pistenamen laden uit OpenStreetMap…';
  if (status === 'too-big') return 'Gebied te groot om pistenamen te laden.';
  const err = osmError();
  return `Pistenamen konden niet geladen worden${err ? ` (${err})` : ''}. Volgt vanzelf zodra het lukt.`;
}

/** Piste colour dot (green/blue/red/black, orange for freeride). */
const diffColor = (t: Theme, diff: Difficulty | string | null) =>
  diff === 'novice' ? t.c.pisteGreen
  : diff === 'easy' ? t.c.pisteBlue
  : diff === 'intermediate' ? t.c.pisteRed
  : diff === 'advanced' || diff === 'expert' ? t.c.pisteBlack
  : diff === 'freeride' || diff === 'extreme' ? t.c.pisteOrange
  : t.c.other;

function DiffDot({ diff, size = 12 }: { diff: Difficulty | string | null; size?: number }) {
  const t = useTheme();
  const c = diffColor(t, diff);
  const black = diff === 'advanced' || diff === 'expert';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c,
        borderWidth: black ? 1.5 : 0,
        borderColor: t.c.pisteBlackBorder,
      }}
    />
  );
}

function PisteLine({ p, parts, size = 13 }: { p: PisteShare; parts?: PisteShare[]; size?: number }) {
  const t = useTheme();
  const text = parts && parts.length > 1 ? parts.map(pisteLabel).join(' → ') : pisteLabel(p);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <DiffDot diff={p.diff} size={size - 3} />
      <T size={size} color={t.c.text} numberOfLines={2} style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

function PartChips({ parts, selected, onSelect }: { parts: DayPart[]; selected: number; onSelect: (i: number) => void }) {
  const t = useTheme();
  if (parts.length === 0) return null;
  const items = [{ name: 'Hele dag', sub: '' }, ...parts.map((p) => ({ name: p.name, sub: `${clock(p.startTime)}–${clock(p.endTime)}` }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} style={{ marginBottom: 12 }}>
      {items.map((it, i) => {
        const on = selected === i - 1;
        return (
          <Pressable
            key={it.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(i - 1)}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: 16,
              borderRadius: t.upper ? 8 : 999,
              backgroundColor: on ? t.c.primary : t.c.surface,
              borderWidth: on ? 0 : Math.max(1, t.borderWidth === 2 ? 2 : t.borderWidth),
              borderColor: on ? t.c.primary : t.borderWidth ? t.c.border : t.c.divider,
            }}
          >
            <T kind="semibold" size={14} color={on ? t.c.onPrimary : t.c.text}>
              {label(t, it.name)}
            </T>
            {it.sub ? (
              <T size={12} color={on ? t.c.onPrimary : t.c.muted}>
                {it.sub}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function useWeather(id: number, full: Analysis, live: boolean) {
  const [state, setState] = useState<{ w: DayWeather | null; status: 'loading' | 'ok' | 'offline' }>(() => {
    const c = getSetting(`weather:${id}`);
    const w = c ? (JSON.parse(c) as DayWeather) : null;
    return w && w.v === 2 ? { w, status: 'ok' } : { w: null, status: 'loading' };
  });
  useEffect(() => {
    let alive = true;
    dayWeather(id, full, live, { get: (k) => getSetting(k), set: (k, v) => setSetting(k, v) })
      .then((w) => alive && setState({ w, status: w ? 'ok' : 'offline' }))
      .catch(() => alive && setState((x) => ({ ...x, status: x.w ? 'ok' : 'offline' })));
    return () => {
      alive = false;
    };
  }, [id, full, live]);
  return state;
}

function WeatherCard({ w, status }: { w: DayWeather | null; status: string; first?: boolean }) {
  const t = useTheme();
  const deg = (x: number) => `${Math.round(x)}°`;
  return (
    <>
      <SectionTitle>Weer</SectionTitle>
      {!w ? (
        <T size={14} color={t.c.muted}>
          {status === 'loading' ? 'Weer laden…' : 'Geen weer beschikbaar voor deze dag. Het weer wordt opgeslagen terwijl je opneemt met internet.'}
        </T>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <T kind="semibold" size={16}>
              {w.sky}
            </T>
            {!w.final && (
              <T size={12} color={t.c.muted}>
                {`bijgewerkt ${clock(w.fetched)}`}
              </T>
            )}
          </View>
          {(
            [
              [`Boven (${int(w.topAlt)} m)`, `${deg(w.tempTop.min)} … ${deg(w.tempTop.max)} C`],
              [`Dal (${int(w.bottomAlt)} m)`, `${deg(w.tempBottom.min)} … ${deg(w.tempBottom.max)} C`],
              ['Wind boven', `${Math.round(w.windTop)} km/u${w.gustTop != null ? `, stoten ${Math.round(w.gustTop)}` : ''}`],
              ...(w.freshSnow48h != null || w.snowDuring >= 0.5
                ? [['Sneeuw (geschat)', [w.freshSnow48h != null ? `${nl1(w.freshSnow48h)} cm in 48 u ervoor` : null, w.snowDuring >= 0.5 ? `${nl1(w.snowDuring)} cm tijdens` : null].filter(Boolean).join(' · ')]]
                : []),
              ...(w.freezingLevel != null ? [['Nulgradengrens', `${int(Math.round(w.freezingLevel / 50) * 50)} m`]] : []),
            ] as [string, string][]
          ).map(([k, v], i) => (
            <View key={k} style={{ flexDirection: 'row', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider, marginTop: i ? 0 : 6 }}>
              <T size={14} color={t.c.muted} style={{ flex: 1 }}>
                {k}
              </T>
              <T kind="semibold" size={14}>
                {v}
              </T>
            </View>
          ))}
          <T size={12} color={t.c.muted} style={{ marginTop: 4 }}>
            Voorspelling van MET Norway (CC BY 4.0), omgerekend naar de hoogte van je hoogste en laagste punt. Sneeuw en nulgradengrens zijn schattingen.
          </T>
        </Card>
      )}
    </>
  );
}

function AvalancheLinks({ lat, lon }: { lat: number; lon: number }) {
  const t = useTheme();
  const list = bulletinsFor(lat, lon);
  return (
    <>
      <SectionTitle>Lawinebulletin</SectionTitle>
      <Card>
        <T size={14} color={t.c.muted} style={{ marginBottom: 8 }}>
          Officieel bulletin van vandaag. Lees het vóór je naast de piste gaat.
        </T>
        {list.map((b, i) => (
          <Pressable
            key={b.url + b.name}
            onPress={() => Linking.openURL(b.url)}
            accessibilityRole="link"
            style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider, opacity: pressed ? 0.6 : 1, flexDirection: 'row', alignItems: 'center' })}
          >
            <T kind="semibold" size={16} color={t.c.accent} style={{ flex: 1 }}>
              {b.name}
            </T>
            <ChevronIcon color={t.c.muted} />
          </Pressable>
        ))}
      </Card>
    </>
  );
}

/** The pistes of a day for the share picture: how often each was skied and the top speed on it. */
function sharePistes(a: Analysis, matches: { get(k: number): SegMatch | undefined } | null | undefined): SharePiste[] {
  const m = new Map<string, SharePiste>();
  for (const sg of a.segments) {
    if (sg.kind !== 'run') continue;
    const p = matches?.get(sg.startTime)?.primary;
    if (!p || !p.name) continue;
    const kmh = sg.maxSpeed * 3.6;
    const cur = m.get(p.key);
    if (cur) {
      cur.n++;
      cur.top = Math.max(cur.top, kmh);
    } else m.set(p.key, { name: p.name, diff: p.diff, n: 1, top: kmh });
  }
  return [...m.values()].sort((x, y) => y.n - x.n || y.top - x.top);
}

function ShareModal({ visible, onClose, analysis, title, subtitle, pistes }: { visible: boolean; onClose: () => void; analysis: Analysis; title: string; subtitle: string; pistes?: SharePiste[] }) {
  const t = useTheme();
  const { width: winW, height: winH } = useWindowDimensions();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<any>(null);
  const [busy, setBusy] = useState(false);
  const [variant, setVariant] = useState<ShareVariant>('kaart');
  const [photos, setPhotos] = useState<string[] | null>(null);
  const [pi, setPi] = useState(0);
  const pickPhoto = async () => {
    setVariant('foto');
    if (photos && photos.length) return;
    const res = await pickPhotos(10).catch(() => []);
    setPhotos(res.map((p) => p.uri));
  };
  const list = photos ?? [];
  const share = async () => {
    setBusy(true);
    try {
      const h = cardHeight(variant);
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: Math.round((1080 * h) / CARD_W), result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Deel je skidag' });
    } catch (e) {
      Alert.alert('Delen mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const chip = (k: ShareVariant, txt: string, onPress: () => void) => (
    <Pressable
      key={k}
      onPress={onPress}
      style={{ paddingHorizontal: 16, minHeight: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: variant === k ? '#FFFFFF' : 'rgba(255,255,255,0.15)' }}
    >
      <Sx k="semibold" style={{ color: variant === k ? '#000' : '#FFF', fontSize: 14 }}>{txt}</Sx>
    </Pressable>
  );
  // the card keeps its own size (it is captured at 1080 px wide); on screen it is scaled to fit between chips and buttons
  const cardH = cardHeight(variant);
  const scale = Math.max(0.5, Math.min(1, (winW - 32) / CARD_W, (winH - 250) / cardH));
  const rowW = Math.min(CARD_W, winW - 32);
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.88)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {chip('kaart', 'Kaart', () => setVariant('kaart'))}
          {chip('story', 'Story 9:16', () => setVariant('story'))}
          {chip('foto', 'Met foto', pickPhoto)}
        </View>
        <View style={{ width: CARD_W * scale, height: cardH * scale }}>
          <View style={{ position: 'absolute', width: CARD_W, height: cardH, left: (CARD_W * scale - CARD_W) / 2, top: (cardH * scale - cardH) / 2, transform: [{ scale }] }}>
            <ShareCard
              ref={ref}
              analysis={analysis}
              title={title}
              subtitle={subtitle}
              kcal={kcal(analysis.stats, weightKg())}
              variant={variant}
              photoUri={list.length ? list[pi % list.length] : null}
              pistes={pistes}
            />
          </View>
        </View>
        {variant === 'foto' && (
          <Text style={{ color: '#DDD', marginTop: 8, fontSize: 12, textAlign: 'center' }}>
            {tx(list.length === 0 ? "Je hebt geen foto gekozen. Tik op 'Foto kiezen'." : `Foto ${(pi % list.length) + 1} van ${list.length}`)}
          </Text>
        )}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, width: rowW }}>
          <Btn title="Sluiten" kind="secondary" flex onPress={onClose} />
          {variant === 'foto' && list.length > 1 && <Btn title="Andere foto" kind="secondary" flex onPress={() => setPi((x) => x + 1)} />}
          {variant === 'foto' && list.length <= 1 && <Btn title="Foto kiezen" kind="secondary" flex onPress={() => { setPhotos(null); pickPhoto(); }} />}
          <Btn title={busy ? 'Bezig…' : 'Delen'} flex onPress={share} disabled={busy || (variant === 'foto' && !list.length)} />
        </View>
        <T size={12} color="#D0D0D0" style={{ marginTop: 8 }}>
          {t.name}-stijl · wissel van stijl in Instellingen
        </T>
      </View>
    </Modal>
  );
}

function DayScreen({
  id,
  initialPart,
  onBack,
  onOpenRun,
  onDay,
}: {
  id: number;
  initialPart: number;
  onBack: () => void;
  onOpenRun: (segIndex: number, part: number) => void;
  onDay: (id: number, dir: 1 | -1) => void;
}) {
  const t = useTheme();
  // swipe left = next (newer) day, right = previous (older) day
  const order = useMemo(() => listSessions().map((x) => x.id).reverse(), []);
  const at = order.indexOf(id);
  const swipe = useSwipe(
    () => at >= 0 && at < order.length - 1 && onDay(order[at + 1], 1),
    () => at > 0 && onDay(order[at - 1], -1),
  );
  const [session, setSession] = useState<Session | null>(() => getSession(id));
  const { points, full, parts, numbers } = useDayAnalysis(id);
  const [part, setPart] = useState(initialPart < parts.length ? initialPart : -1);
  const a = useMemo(() => (part >= 0 && parts[part] ? sliceAnalysis(full, parts[part].from, parts[part].to) : full), [full, parts, part]);
  const [name, setName] = useState(session?.name ?? '');
  const [editing, setEditing] = useState(false);
  const [showLifts, setShowLifts] = useState(false);
  const [liftSel, setLiftSel] = useState<OsmLift | null>(null);
  const { area, status: pisteStatus, matches } = usePisteMatch(id, full, session?.end != null);
  const weather = useWeather(id, full, session?.end == null);
  const [sharing, setSharing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState<'overzicht' | 'verhaal' | 'afdalingen' | 'kaart' | 'weer'>('overzicht');
  const breaks = useMemo(() => findBreaks(a, area?.huts ?? []), [a, area]);
  const gaps = useMemo(() => classifyGaps(points), [points]);
  const gh = useMemo(() => gpsHealth(points, Date.now(), false), [points]);
  const pisteColor = useCallback(
    (sg: { startTime: number }) => {
      const d = matches?.get(sg.startTime)?.primary?.diff;
      return d ? diffColor(t, d) : undefined;
    },
    [matches, t],
  );
  const profileMarkers = useMemo(() => breaks.filter((b) => b.lunch).map((b) => ({ t: (b.start + b.end) / 2, label: '🍽️' })), [breaks]);
  const photos = useDayPhotos(id, full, tab === 'kaart' || tab === 'verhaal');
  const perPiste = useMemo(() => {
    const g = new Map<string, { p: PisteShare; n: number; top: number; avg: number; vert: number; waits: number[] }>();
    if (!matches) return { runs: [], lifts: [] };
    for (const sg of a.segments) {
      const p = matches.get(sg.startTime)?.primary;
      if (!p) continue;
      const k = `${sg.kind}:${p.key}`;
      const x = g.get(k) ?? { p, n: 0, top: 0, avg: 0, vert: 0, waits: [] };
      x.n++;
      x.top = Math.max(x.top, sg.maxSpeed);
      x.avg = Math.max(x.avg, sg.avgSpeed);
      x.vert += sg.vertical;
      if (sg.wait != null) x.waits.push(sg.wait);
      g.set(k, x);
    }
    const all = [...g.entries()].sort((x, y) => y[1].n - x[1].n || y[1].vert - x[1].vert);
    return { runs: all.filter(([k]) => k.startsWith('run:')).map(([, v]) => v), lifts: all.filter(([k]) => k.startsWith('lift:')).map(([, v]) => v) };
  }, [matches, a]);

  if (!session)
    return (
      <View style={{ padding: 20 }}>
        <Btn title="Terug" onPress={onBack} kind="secondary" />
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
          removeDayPhotos(id);
          deleteSession(id);
          onBack();
        },
      },
    ]);

  const s = a.stats;
  const fastest = s.maxSpeed;
  const list = a.segments
    .map((seg) => ({ seg, n: numbers.get(seg.startTime) ?? 0, fullIndex: full.segments.findIndex((f) => f.startTime === seg.startTime) }))
    .filter((x) => showLifts || x.seg.kind === 'run');

  const tiles: [string, string][] = [
    [int(s.descent), 'm omlaag'],
    [kmhNum(s.maxSpeed), 'km/u top'],
    [String(s.runs), 'afdalingen'],
  ];

  return (
    <View style={{ flex: 1 }} {...swipe.panHandlers}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} stickyHeaderIndices={[2]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <IconButton onPress={onBack} label="Terug">
          <BackIcon color={t.c.text} />
        </IconButton>
        <View style={{ flex: 1 }}>
          {editing ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={tx("Naam, bv. Lech dag 3")}
                placeholderTextColor={t.c.muted}
                style={{ flex: 1, backgroundColor: t.c.surface, color: t.c.text, borderRadius: 10, paddingHorizontal: 12, fontFamily: t.f.body, fontSize: 16, borderWidth: 1, borderColor: t.c.divider }}
                autoFocus
                onSubmitEditing={saveName}
              />
              <Btn title="OK" onPress={saveName} height={44} />
            </View>
          ) : (
            <Pressable onPress={() => setEditing(true)} accessibilityHint="Tik om de naam te wijzigen">
              <T kind="heading" size={22} style={{ textTransform: t.upper ? 'uppercase' : 'capitalize' }} numberOfLines={1} adjustsFontSizeToFit>
                {dayLabel(session)}
              </T>
            </Pressable>
          )}
          <T size={14} color={t.c.muted}>
            {clock(session.start)}
            {session.end ? `–${clock(session.end)}` : ' · loopt nog'} · {duration(full.stats.totalTime)}
            {sportOf(session) === 'snowboard' ? ` · ${SPORT_EMOJI.snowboard} ${SPORT_NAME.snowboard}` : ''}
          </T>
        </View>
        {a.points.length >= 2 && (
          <IconButton onPress={() => setSharing(true)} label="Delen">
            <T size={20}>📤</T>
          </IconButton>
        )}
        <IconButton onPress={() => setMenu(true)} label="Meer acties">
          <MoreIcon color={t.c.text} />
        </IconButton>
      </View>

      <View>
        <PartChips parts={parts} selected={part} onSelect={setPart} />
      </View>
      <TabBar
        tabs={[
          ['overzicht', 'Overzicht'],
          ['verhaal', 'Verhaal'],
          ['afdalingen', 'Afdalingen'],
          ['kaart', 'Kaart'],
          ['weer', 'Weer'],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'overzicht' && (
        <View>
      {gh.n > 20 && (
        <T size={12} color={t.c.muted} style={{ marginBottom: 8 }}>
          {`GPS: ${gh.n} punten · meestal elke ${Math.round(gh.medianSec)} s${gh.gapCount ? ` · ${gh.gapCount} onderbrekingen, ${Math.round(gh.gapSec / 60)} min zonder GPS` : ' · geen onderbrekingen'}`}
        </T>
      )}
      {gaps.length > 0 && (
        <T size={12} color={t.c.muted} style={{ marginBottom: 8 }}>
          {`GPS-onderbreking: ${gaps
            .slice(0, 3)
            .map((g) => `${clock(g.from)}–${clock(g.to)}`)
            .join(', ')}${gaps.length > 3 ? ` (+${gaps.length - 3})` : ''}. ${
            gaps.every((g) => g.kind === 'indoors')
              ? 'Je was toen op dezelfde plek: waarschijnlijk binnen (hut, restaurant) of in een gondel zonder GPS-ontvangst. Dat is normaal.'
              : gaps.some((g) => g.kind === 'indoors')
                ? 'Een deel daarvan op dezelfde plek (waarschijnlijk binnen zonder GPS-ontvangst). Bij de rest was je onderweg: een lange tunnel, of de telefoon zette de app stil (batterijbeheer).'
                : 'Je was na afloop op een andere plek: een lange tunnel of gondel, of de telefoon zette de app stil (batterijbeheer).'
          }`}
        </T>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tiles.map(([v, c], i) => (
          <View
            key={c}
            style={{
              flex: 1,
              backgroundColor: t.id === 'pistebord' ? t.c.text : t.c.surface,
              borderRadius: t.radius - 2,
              borderWidth: t.borderWidth === 1 ? 1 : 0,
              borderColor: t.c.border,
              padding: 12,
            }}
          >
            <T kind="display" size={24} color={t.id === 'pistebord' ? '#FFFFFF' : i === 0 ? t.c.accent : t.c.text}>
              {v}
            </T>
            <T size={12} color={t.id === 'pistebord' ? '#D9D9D9' : t.c.muted}>
              {label(t, c)}
            </T>
          </View>
        ))}
      </View>

      {breaks.length > 0 && <BreaksCard breaks={breaks} />}

      <SectionTitle tone="height">Hoogteprofiel</SectionTitle>
      <Card style={{ paddingHorizontal: 8 }}>
        <AltitudeProfile analysis={a} colorFor={pisteColor} markers={profileMarkers} />
      </Card>

      <SectionTitle tone="speed">Snelheidsprofiel</SectionTitle>
      <Card style={{ paddingHorizontal: 8 }}>
        <SpeedTimeline analysis={a} />
      </Card>

      <SectionTitle tone="distance">Afstand</SectionTitle>
      <StatGrid
        tone="distance"
        columns={3}
        items={[
          [nl1(s.skiDistance / 1000), 'km', 'Skiën'],
          [nl1(s.liftDistance / 1000), 'km', 'Met de lift'],
          [nl1(s.totalDistance / 1000), 'km', 'Totaal'],
        ]}
      />

      <SectionTitle tone="height">Hoogte</SectionTitle>
      <StatGrid
        tone="height"
        items={[
          [int(s.ascentByLift), 'm', 'Omhoog (lift)'],
          [int(s.biggestDrop), 'm', 'Grootste drop'],
          [s.maxAlt != null ? int(s.maxAlt) : '–', 'm', 'Hoogste punt'],
          [s.minAlt != null ? int(s.minAlt) : '–', 'm', 'Laagste punt'],
        ]}
      />

      <SectionTitle tone="runs">Afdalingen en liften</SectionTitle>
      <StatGrid
        tone="runs"
        items={[
          [kmhNum(s.avgRunSpeed), 'km/u', 'Gem. snelheid'],
          [km(s.longestRun), undefined, 'Langste afdaling'],
          [String(s.lifts), undefined, 'Liften'],
          [String(s.lifts ? Math.round(s.ascentByLift / s.lifts) : 0), 'm', 'Gem. per lift'],
        ]}
      />

      <SectionTitle tone="time">Tijd</SectionTitle>
      <StatGrid
        tone="time"
        items={[
          [duration(s.runTime), undefined, 'Op de piste'],
          [duration(s.liftTime), undefined, 'In de lift'],
          [duration(s.liftWait), undefined, 'Wachten bij liften'],
          [duration(s.avgLiftWait), undefined, 'Gem. wachttijd'],
        ]}
      />
      <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
        {`≈ ${int(kcal(s, weightKg()))} kcal verbrand (schatting voor ${weightKg()} kg)`}
      </T>

      <SectionTitle>Jouw notitie</SectionTitle>
      <NoteCard id={id} />
        </View>
      )}
      {tab === 'verhaal' && (
        <DayStory
          a={a}
          pisteFor={(sg) => {
            const p = matches?.get(sg.startTime)?.primary;
            return p ? { name: p.name, diff: p.diff } : null;
          }}
          breaks={breaks}
          photos={photos}
          onOpenRun={(i) => onOpenRun(full.segments.findIndex((f) => f.startTime === a.segments[i].startTime), part)}
        />
      )}
      {tab === 'afdalingen' && (
        <View>
      {pisteHint(pisteStatus, !!area) && (
        <T size={12} color={t.c.muted} style={{ marginTop: 12 }}>
          {pisteHint(pisteStatus, !!area)}
        </T>
      )}
      {perPiste.runs.length > 0 && (
        <>
          <SectionTitle>Per piste</SectionTitle>
          <Card>
            {perPiste.runs.map((x, i) => (
              <View key={x.p.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
                <View style={{ flex: 1 }}>
                  <PisteLine p={x.p} size={16} />
                  <T size={12} color={t.c.muted} style={{ marginLeft: 18 }}>
                    {`${x.n}× · ${int(x.vert)} m · beste gem. ${kmhNum(x.avg)} km/u`}
                  </T>
                </View>
                <T kind="display" size={18}>
                  {kmhNum(x.top)}
                </T>
              </View>
            ))}
          </Card>
        </>
      )}

      {perPiste.lifts.length > 0 && (
        <>
          <SectionTitle>Per lift</SectionTitle>
          <Card>
            {perPiste.lifts.map((x, i) => {
              const lo = area?.lifts.find((l) => l.key === x.p.key) ?? null;
              return (
              <Pressable key={x.p.key} disabled={!lo} onPress={() => lo && setLiftSel(lo)} accessibilityRole={lo ? 'button' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
                <View style={{ flex: 1 }}>
                  <T kind="semibold" size={16} numberOfLines={2}>
                    {x.p.name}
                  </T>
                  {x.waits.length > 0 && (
                    <T size={12} color={t.c.muted}>
                      {`gem. ${duration(x.waits.reduce((q, w) => q + w, 0) / x.waits.length)} wachten`}
                    </T>
                  )}
                </View>
                <T kind="semibold" size={16}>
                  {`${x.n}×`}
                </T>
                {!!lo && <ChevronIcon color={t.c.muted} />}
              </Pressable>
              );
            })}
          </Card>
        </>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <SectionTitle>{showLifts ? 'Afdalingen en liften' : 'Afdalingen'}</SectionTitle>
        <Pressable onPress={() => setShowLifts((v) => !v)} hitSlop={12}>
          <T kind="semibold" size={14} color={t.c.accent}>
            {showLifts ? 'Verberg liften' : 'Toon liften'}
          </T>
        </Pressable>
      </View>
      {list.length === 0 && <T color={t.c.muted}>Nog geen afdalingen herkend.</T>}
      <View style={t.id === 'pistebord' ? { borderTopWidth: 3, borderColor: t.c.text } : { gap: 8 }}>
        {list.map(({ seg, n, fullIndex }) => {
          const isRun = seg.kind === 'run';
          const row = (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: t.id === 'pistebord' ? 34 : 10,
                  height: t.id === 'pistebord' ? 34 : 32,
                  borderRadius: t.id === 'pistebord' ? 17 : 4,
                  backgroundColor: isRun ? t.c.run : t.c.lift,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {t.id === 'pistebord' && (
                  <T kind="display" size={14} color="#FFFFFF">
                    {String(n)}
                  </T>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <T kind="semibold" size={16}>
                  {`${isRun ? 'Afdaling' : 'Lift'} ${n} · ${clock(seg.startTime)}`}
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
                  {(isRun
                    ? [`${int(seg.vertical)} m`, km(seg.distance), duration(seg.duration), `${seg.avgSlope.toFixed(0)}°`]
                    : [`${int(seg.vertical)} m omhoog`, duration(seg.duration), ...(seg.wait != null ? [`${duration(seg.wait)} wachten`] : [])]
                  ).map((x, i) => (
                    <T key={i} size={12} color={t.c.muted}>
                      {x}
                    </T>
                  ))}
                </View>
                {(() => {
                  const mt = matches?.get(seg.startTime);
                  if (!mt?.primary) return null;
                  return isRun ? (
                    <PisteLine p={mt.primary} parts={mt.parts} size={12} />
                  ) : (
                    <T size={12} color={t.c.text} numberOfLines={2}>
                      {mt.primary.name}
                    </T>
                  );
                })()}
              </View>
              {isRun && (
                <View style={{ width: 64, alignItems: 'flex-end' }}>
                  <T kind="display" size={18} color={seg.maxSpeed === fastest ? t.c.accent : t.c.text}>
                    {kmhNum(seg.maxSpeed)}
                  </T>
                  <View style={{ width: 64, height: 4, borderRadius: 2, backgroundColor: t.c.divider, marginTop: 3 }}>
                    <View
                      style={{
                        width: `${Math.max(6, (seg.maxSpeed / Math.max(0.1, fastest)) * 100)}%`,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: seg.maxSpeed === fastest ? t.c.accent : t.c.run,
                      }}
                    />
                  </View>
                </View>
              )}
              {(isRun || (!isRun && matches?.get(seg.startTime)?.primary?.key && area?.lifts.some((l) => l.key === matches.get(seg.startTime)?.primary?.key))) && <ChevronIcon color={t.c.muted} />}
            </View>
          );
          const liftKey = !isRun ? matches?.get(seg.startTime)?.primary?.key : undefined;
          const liftObj = liftKey ? area?.lifts.find((l) => l.key === liftKey) ?? null : null;
          const open = isRun ? () => onOpenRun(fullIndex, part) : liftObj ? () => setLiftSel(liftObj) : undefined;
          return (
            <Pressable
              key={`${seg.kind}${seg.startTime}`}
              onPress={open}
              disabled={!open}
              accessibilityRole={open ? 'button' : undefined}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              {t.id === 'pistebord' ? (
                <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: t.c.divider }}>{row}</View>
              ) : (
                <Card style={{ paddingVertical: 12 }}>{row}</Card>
              )}
            </Pressable>
          );
        })}
      </View>

        </View>
      )}
      {tab === 'kaart' && (
        <View style={{ marginTop: 12 }}>
      <TrackMap analysis={a} area={area} height={460} replay photos={photos.pins} onPhoto={(i) => photos.open(i)} />
      <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
        Kies boven een kaartweergave, onder Soort of Snelheid, of speel je dag af. Oranje/bruine bolletjes zijn restaurants en berghutten.
      </T>
      <PhotoStrip state={photos} numbers={numbers} segments={full.segments} />
      {pisteHint(pisteStatus, !!area) && (
        <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
          {pisteHint(pisteStatus, !!area)}
        </T>
      )}

        </View>
      )}
      {tab === 'weer' && <View>
      <WeatherCard w={weather.w} status={weather.status} first />
      {isToday(session.start) && full.points.length > 0 && (
        <AvalancheLinks lat={full.points[full.points.length - 1].lat} lon={full.points[full.points.length - 1].lon} />
      )}

      </View>}
      <LiftSheet lift={liftSel} stations={area?.stations ?? []} onClose={() => setLiftSel(null)} />
      <ShareModal
        visible={sharing}
        onClose={() => setSharing(false)}
        analysis={a}
        pistes={sharePistes(a, matches)}
        title={dayLabel(session) + (part >= 0 && parts[part] ? ` · ${parts[part].name}` : '')}
        subtitle={`${new Date(session.start).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'long', year: 'numeric' })}${weather.w ? ` · ${tx(weather.w.sky)}, ${Math.round(weather.w.tempTop.avg)} °C ${tx("boven")}` : ''}`}
      />
      <ActionMenu
        visible={menu}
        onClose={() => setMenu(false)}
        items={[
          { label: 'Deel als afbeelding', onPress: () => setSharing(true), disabled: a.points.length < 2 },
          { label: 'Exporteer GPX', onPress: () => shareGpx(dayLabel(session), points).catch((e) => Alert.alert('Export mislukt', String(e))) },
          { label: 'Naam wijzigen', onPress: () => setEditing(true) },
          {
            label: sportOf(session) === 'ski' ? 'Markeer als snowboarddag' : 'Markeer als skidag',
            onPress: () => {
              setSessionSport(id, otherSport(sportOf(session)));
              setSession(getSession(id));
              invalidateSummary(id);
            },
          },
          ...(sameDayOthers(id).length > 0
            ? [
                {
                  label: `Samenvoegen met ${sameDayOthers(id).length === 1 ? 'de andere opname' : `de ${sameDayOthers(id).length} andere opnames`} van deze dag`,
                  onPress: () =>
                    Alert.alert('Samenvoegen?', 'Alle opnames van deze dag worden één dag. Dit kan niet ongedaan worden.', [
                      { text: 'Annuleren', style: 'cancel' },
                      {
                        text: 'Samenvoegen',
                        onPress: () => {
                          const keep = mergeSessions([id, ...sameDayOthers(id).map((x) => x.id)]);
                          onDay(keep, 1);
                        },
                      },
                    ]),
                },
              ]
            : []),
          ...(session.end != null ? [{ label: 'Dag verwijderen', onPress: remove, danger: true }] : []),
        ]}
      />
    </ScrollView>
    </View>
  );
}

// --- One run --------------------------------------------------------------------
function RunScreen({ id, segIndex, onBack, onGo }: { id: number; segIndex: number; onBack: () => void; onGo: (segIndex: number) => void }) {
  const t = useTheme();
  const { full, numbers } = useDayAnalysis(id);
  const seg = full.segments[segIndex];
  const runIdx = full.segments.map((s, i) => (s.kind === 'run' ? i : -1)).filter((i) => i >= 0);
  const pos = runIdx.indexOf(segIndex);
  const swipe = useSwipe(
    () => pos >= 0 && pos < runIdx.length - 1 && onGo(runIdx[pos + 1]),
    () => pos > 0 && onGo(runIdx[pos - 1]),
  );

  const view = useMemo(() => (seg ? sliceAnalysis(full, seg.start, seg.end) : null), [full, seg]);
  const profile = useMemo(() => (seg ? speedProfile(full, seg) : []), [full, seg]);
  const finished = useMemo(() => getSession(id)?.end != null, [id]);
  const { area, matches } = usePisteMatch(id, full, finished);
  const match = seg ? matches?.get(seg.startTime) : undefined;
  const pm = match?.primary ?? null;
  const history = useMemo(() => {
    if (!pm || !seg) return [];
    const h = pisteHistory(pm.key);
    if (!h.some((r) => r.start_t === seg.startTime))
      h.push({ session_id: id, start_t: seg.startTime, duration: seg.duration, distance: seg.distance, vertical: seg.vertical, max_speed: seg.maxSpeed, avg_speed: seg.avgSpeed, wait: null });
    return h.sort((x, y) => x.start_t - y.start_t);
  }, [pm, seg, id]);

  if (!seg || !view)
    return (
      <View style={{ padding: 20 }}>
        <Btn title="Terug" onPress={onBack} kind="secondary" />
      </View>
    );

  const runs = full.segments.filter((s) => s.kind === 'run');
  const rank = (key: 'maxSpeed' | 'vertical' | 'distance' | 'avgSpeed') => 1 + runs.filter((r) => r[key] > seg[key]).length;
  const avg = (key: 'maxSpeed' | 'vertical' | 'avgSpeed') => runs.reduce((n, r) => n + r[key], 0) / Math.max(1, runs.length);
  const n = numbers.get(seg.startTime) ?? pos + 1;
  const rankText = (r: number) => (r === 1 ? 'beste van de dag' : `${r}e van ${runs.length}`);

  return (
    <View style={{ flex: 1 }} {...swipe.panHandlers}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <IconButton onPress={onBack} label="Terug naar de dag">
          <BackIcon color={t.c.text} />
        </IconButton>
        <View style={{ flex: 1 }}>
          <T kind="heading" size={24}>
            {label(t, `Afdaling ${n}`)}
          </T>
          <T size={14} color={t.c.muted}>
            {clock(seg.startTime)}–{clock(seg.endTime)} · {int(seg.topAlt)} → {int(seg.bottomAlt)} m
          </T>
          {pm && <PisteLine p={pm} parts={match?.parts} size={14} />}
        </View>
      </View>

      <View
        style={{
          backgroundColor: t.id === 'pistebord' ? t.c.hero : t.c.surface,
          borderRadius: t.radius,
          borderWidth: t.borderWidth === 1 ? 1 : 0,
          borderColor: t.c.border,
          padding: 16,
          flexDirection: 'row',
          gap: 16,
        }}
      >
        <View style={{ flex: 1 }}>
          <T kind="display" size={44} color={t.id === 'pistebord' ? t.c.onHero : t.c.accent}>
            {kmhNum(seg.maxSpeed)}
          </T>
          <T size={12} color={t.id === 'pistebord' ? t.c.heroMuted : t.c.muted}>
            {label(t, `km/u top · ${rankText(rank('maxSpeed'))}`)}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T kind="display" size={44} color={t.id === 'pistebord' ? t.c.onHero : t.c.text}>
            {int(seg.vertical)}
          </T>
          <T size={12} color={t.id === 'pistebord' ? t.c.heroMuted : t.c.muted}>
            {label(t, `m omlaag · ${rankText(rank('vertical'))}`)}
          </T>
        </View>
      </View>

      <SectionTitle>Snelheid over de afdaling</SectionTitle>
      <Card style={{ paddingHorizontal: 8 }}>
        <SpeedProfile data={profile} />
        <T size={12} color={t.c.muted} style={{ paddingHorizontal: 8 }}>
          km/u tegen afgelegde afstand · stip = topsnelheid
        </T>
      </Card>

      <SectionTitle>Kaart</SectionTitle>
      <TrackMap analysis={view} area={area} height={240} />

      <SectionTitle>Cijfers</SectionTitle>
      <StatGrid
        items={[
          [km(seg.distance), undefined, 'Afstand'],
          [duration(seg.duration), undefined, 'Duur'],
          [kmhNum(seg.avgSpeed), 'km/u', 'Gem. snelheid'],
          [seg.avgSlope.toFixed(0), '°', 'Gem. helling'],
        ]}
      />

      <SectionTitle>Vergeleken met je dag</SectionTitle>
      <Card>
        {(
          [
            ['Topsnelheid', kmhNum(seg.maxSpeed), kmhNum(avg('maxSpeed')), 'km/u'],
            ['Gem. snelheid', kmhNum(seg.avgSpeed), kmhNum(avg('avgSpeed')), 'km/u'],
            ['Hoogtemeters', int(seg.vertical), int(avg('vertical')), 'm'],
          ] as const
        ).map(([k, v, d, u], i) => (
          <View key={k} style={{ flexDirection: 'row', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
            <T size={14} style={{ flex: 1 }}>
              {k}
            </T>
            <T kind="semibold" size={14} style={{ width: 90, textAlign: 'right' }}>{`${v} ${u}`}</T>
            <T size={14} color={t.c.muted} style={{ width: 100, textAlign: 'right' }}>{`gem. ${d}`}</T>
          </View>
        ))}
      </Card>

      {pm && history.length >= 2 && <PisteHistory name={pisteLabel(pm)} history={history} current={seg.startTime} mine={full.points.slice(seg.start, seg.end + 1)} />}

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
        <Btn title="Vorige" kind="secondary" flex disabled={pos <= 0} onPress={() => onGo(runIdx[pos - 1])} />
        <Btn title="Volgende" kind="secondary" flex disabled={pos < 0 || pos >= runIdx.length - 1} onPress={() => onGo(runIdx[pos + 1])} />
      </View>
    </ScrollView>
    </View>
  );
}

// --- Season & records -----------------------------------------------------------
/** All runs on the same piste (all days), compared on average and top speed. */
function PisteHistory({ name, history, current, mine }: { name: string; history: PisteRun[]; current: number; mine: { t: number; lat: number; lon: number }[] }) {
  const t = useTheme();
  const [ghost, setGhost] = useState<string | null>(null);
  const openGhost = (r: PisteRun) => {
    try {
      const { full: other } = loadDay(r.session_id);
      const sg = other.segments
        .filter((x) => x.kind === 'run')
        .reduce<Segment | null>((m, x) => (Math.abs(x.startTime - r.start_t) < Math.abs((m?.startTime ?? Infinity) - r.start_t) ? x : m), null);
      if (!sg || Math.abs(sg.startTime - r.start_t) > 180000) return Alert.alert('Niet gevonden', 'Die afdaling kon niet meer worden teruggevonden.');
      const when = (ms: number) => `${new Date(ms).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' })} ${clock(ms)}`;
      setGhost(buildGhostHtml(ghostRun(`deze (${when(current)})`, mine), ghostRun(when(r.start_t), other.points.slice(sg.start, sg.end + 1)), t));
    } catch (e) {
      Alert.alert('Vergelijken mislukt', e instanceof Error ? e.message : String(e));
    }
  };
  const byAvg = [...history].sort((x, y) => y.avg_speed - x.avg_speed);
  const rank = byAvg.findIndex((r) => r.start_t === current) + 1;
  const bestAvg = byAvg[0];
  const bestTop = Math.max(...history.map((r) => r.max_speed));
  const days = new Set(history.map((r) => new Date(r.start_t).toDateString())).size;
  const shown = [...history].reverse().slice(0, 12);
  return (
    <>
      <SectionTitle>Op deze piste</SectionTitle>
      <Card>
        <T kind="semibold" size={16}>
          {name}
        </T>
        <T size={14} color={t.c.muted} style={{ marginBottom: 8 }}>
          {`${history.length}× gereden op ${days} ${days === 1 ? 'dag' : 'dagen'} · deze afdaling ${rank === 1 ? (history.length > 1 ? 'is je piste-record 🏆' : 'is je snelste') : `is ${rank}e van ${history.length}`} (gem. snelheid)`}
        </T>
        <View style={{ flexDirection: 'row', paddingVertical: 4 }}>
          <T size={12} color={t.c.muted} style={{ flex: 1 }}>
            {label(t, 'Wanneer')}
          </T>
          <T size={12} color={t.c.muted} style={{ width: 60, textAlign: 'right' }}>
            {label(t, 'Duur')}
          </T>
          <T size={12} color={t.c.muted} style={{ width: 60, textAlign: 'right' }}>
            {label(t, 'Gem.')}
          </T>
          <T size={12} color={t.c.muted} style={{ width: 60, textAlign: 'right' }}>
            {label(t, 'Top')}
          </T>
        </View>
        {shown.map((r) => {
          const me = r.start_t === current;
          const col = me ? t.c.accent : t.c.text;
          const kind = me ? 'semibold' : 'body';
          return (
            <Pressable key={r.start_t} disabled={me} onPress={() => openGhost(r)} style={({ pressed }) => ({ flexDirection: 'row', paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider, opacity: pressed ? 0.6 : 1 })}>
              <T kind={kind} size={14} color={col} style={{ flex: 1 }} numberOfLines={1}>
                {`${new Date(r.start_t).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' })} ${clock(r.start_t)}${me ? ' · deze' : ''}${r === bestAvg && history.length > 1 ? ' 🏆' : ''}`}
              </T>
              <T kind={kind} size={14} color={col} style={{ width: 60, textAlign: 'right' }}>
                {duration(r.duration)}
              </T>
              <T kind={r === bestAvg ? 'semibold' : kind} size={14} color={r === bestAvg ? t.c.accent : col} style={{ width: 60, textAlign: 'right' }}>
                {kmhNum(r.avg_speed)}
              </T>
              <T kind={r.max_speed === bestTop ? 'semibold' : kind} size={14} color={r.max_speed === bestTop ? t.c.accent : col} style={{ width: 60, textAlign: 'right' }}>
                {kmhNum(r.max_speed)}
              </T>
              <T size={14} color={t.c.muted} style={{ width: 24, textAlign: 'right' }}>
                {me ? '' : '👻'}
              </T>
            </Pressable>
          );
        })}
        <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
          km/u. Vergelijk vooral de gemiddelde snelheid: niet elke afdaling begint of eindigt op hetzelfde punt. Tik op een andere afdaling (👻) om ze tegelijk af te spelen op de kaart.
        </T>
      </Card>
      <Modal visible={!!ghost} animationType="slide" onRequestClose={() => setGhost(null)}>
        <View style={{ flex: 1, backgroundColor: t.c.bg }}>
          <View style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconButton onPress={() => setGhost(null)} label="Sluiten">
              <BackIcon color={t.c.text} />
            </IconButton>
            <T kind="semibold" size={18} style={{ flex: 1 }} numberOfLines={2}>
              {`Ghost · ${name}`}
            </T>
          </View>
          {ghost && <WebView source={{ html: ghost }} originWhitelist={['*']} style={{ flex: 1 }} />}
        </View>
      </Modal>
    </>
  );
}

const fmtRecord = (r: RecordItem) =>
  r.unit === 'km/u' || r.unit === 'km' ? `${nl1(r.value)} ${r.unit}` : `${int(r.value)}${r.unit ? ` ${r.unit}` : ''}`;
const shortDate = (t: number) => new Date(t).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short', year: 'numeric' });

/** Stars, snow, who you skied with and a few words for one day (saved as you type). */
function NoteCard({ id }: { id: number }) {
  const t = useTheme();
  const [n, setN] = useState<DayNote>(() => getNote(id));
  const update = (p: Partial<DayNote>) =>
    setN((cur) => {
      const next = { ...cur, ...p };
      saveNote(id, next);
      return next;
    });
  const input = inputStyle(t, { height: undefined, paddingVertical: 12 });
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[1, 2, 3, 4, 5].map((k) => (
          <Pressable key={k} onPress={() => (haptic.select(), update({ stars: n.stars === k ? 0 : k }))} hitSlop={6}>
            <T size={30} color={k <= n.stars ? t.c.star : t.c.muted}>
              {k <= n.stars ? '★' : '☆'}
            </T>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SNOW.map((w) => (
          <Chip key={w} on={n.snow.includes(w)} title={w} onPress={() => update({ snow: n.snow.includes(w) ? n.snow.filter((x) => x !== w) : [...n.snow, w] })} />
        ))}
      </View>
      <TextInput value={n.who} onChangeText={(v) => update({ who: v })} placeholder={tx("Met wie? (bv. Sanne, Tom)")} placeholderTextColor={t.c.muted} style={input} />
      <TextInput
        value={n.text}
        onChangeText={(v) => update({ text: v })}
        placeholder={tx("Notitie: hoe was het?")}
        placeholderTextColor={t.c.muted}
        multiline
        style={[input, { minHeight: 70, textAlignVertical: 'top' }]}
      />
    </Card>
  );
}

function Chip({ on, title, onPress }: { on: boolean; title: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => ({
        paddingHorizontal: 16,
        minHeight: 38,
        borderRadius: 19,
        justifyContent: 'center',
        backgroundColor: on ? t.c.primary : t.c.surface,
        borderWidth: on ? 0 : 1,
        borderColor: t.c.divider,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <T kind="semibold" size={14} color={on ? t.c.onPrimary : t.c.text} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </T>
    </Pressable>
  );
}

const LEVELS: [RouteLevel, string][] = [
  ['easy', 'Tot blauw'],
  ['intermediate', 'Tot rood'],
  ['advanced', 'Ook zwart'],
];
const LIFT_ICON: Record<string, string> = { chair_lift: '🚡', drag_lift: '⛷', 't-bar': '⛷', 'j-bar': '⛷', platter: '⛷', rope_tow: '⛷', magic_carpet: '⛷' };
const minText = (s: number) => (s < 90 ? '1 min' : `${Math.round(s / 60)} min`);

const loadTours = (): Tour[] => {
  try {
    return JSON.parse(getSetting('tours') ?? '[]') as Tour[];
  } catch {
    return [];
  }
};
const saveTours = (x: Tour[]) => setSetting('tours', JSON.stringify(x));
/** Where each stop is reached on the planned route (end of its last leg). */
function stopPoints(legs: TourLeg[], stops: TourStop[]): { lat: number; lon: number; label: string }[] {
  const out: { lat: number; lon: number; label: string }[] = [];
  stops.forEach((s, i) => {
    const mine = legs.filter((l) => l.stop === i);
    const last = mine[mine.length - 1]?.pts.slice(-1)[0];
    if (last) out.push({ lat: last[0], lon: last[1], label: s.label });
    else if (s.target.kind === 'point') out.push({ lat: s.target.lat, lon: s.target.lon, label: s.label });
  });
  return out;
}
const legIcon = (l: Leg) => (l.kind === 'lift' ? LIFT_ICON[l.liftType ?? ''] ?? '🚠' : l.kind === 'climb' ? '⬆️' : '🚶');
const legTitle = (l: Leg) =>
  l.kind === 'lift'
    ? `Neem ${l.name}${l.down ? " naar beneden" : ""}`
    : l.kind === 'piste'
      ? `Skiën: ${l.name || 'verbindingspiste'}`
      : l.kind === 'climb'
        ? `Omhoog lopen${l.name ? ` langs ${l.name}` : ''}`
        : 'Lopen / oversteken';
const legSub = (l: Leg) => `${l.kind === 'piste' && l.diff && DIFF_WORD[l.diff] ? `${DIFF_WORD[l.diff]} · ` : ''}${distText(l.dist)} · ${minText(l.time)}`;

function LegRow({ l, i, onPress }: { l: Leg; i: number; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderColor: t.c.divider, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 24, alignItems: 'center' }}>{l.kind === 'piste' ? <DiffDot diff={l.diff} size={14} /> : <T size={16}>{legIcon(l)}</T>}</View>
      <View style={{ flex: 1 }}>
        <T kind="semibold" size={14} numberOfLines={2}>
          {legTitle(l)}
        </T>
        <T size={12} color={t.c.muted}>
          {legSub(l)}
        </T>
      </View>
      <T size={12} color={t.c.muted}>
        {i + 1}
      </T>
    </Pressable>
  );
}

/** Piste map of a whole ski area with route planning from where you are. */
/** Mark lifts and pistes as closed for today; routes (and the hotel navigation) then go around them. */
/** Export a base picture for an image model, import the drawing and nudge it into place. */
function AiMapCard({ regionKey, name, area, meta, adj, onAdj, onChange }: { regionKey: string; name: string; area: OsmArea; meta: AiMap | null; adj: Adjust; onAdj: (a: Adjust) => void; onChange: () => void }) {
  const t = useTheme();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const step = (k: keyof Adjust, d: number, lo: number, hi: number) => onAdj({ ...adj, [k]: Math.min(hi, Math.max(lo, Math.round((adj[k] + d) * 100) / 100)) });
  const Row = ({ label, k, d, lo, hi, fmt }: { label: string; k: keyof Adjust; d: number; lo: number; hi: number; fmt: (v: number) => string }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
      <T size={14} style={{ width: 96 }}>{label}</T>
      <Btn title="−" kind="secondary" onPress={() => step(k, -d, lo, hi)} />
      <T kind="semibold" size={14} style={{ minWidth: 56, textAlign: 'center' }}>{fmt(adj[k])}</T>
      <Btn title="+" kind="secondary" onPress={() => step(k, d, lo, hi)} />
    </View>
  );
  return (
    <Card style={{ marginTop: 12 }}>
      <T kind="semibold" size={16}>🎨 Getekende kaart (AI)</T>
      <T size={12} color={t.c.muted} style={{ marginTop: 4 }}>
        Exporteer een kale kaart van dit gebied, laat er in een beeldmodel (bijvoorbeeld FLUX in ComfyUI) een getekende kaart van maken en importeer het resultaat. De pistes, liften en je positie blijven er bovenop staan.
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <Btn title={busy === 'export' ? 'Bezig…' : '1. Exporteer basis'} kind="secondary" disabled={!!busy}
          onPress={() => run('export', async () => { const r = await exportAiBase(regionKey, name, area); Alert.alert('Klaar', `Afbeelding van ${r.w}×${r.h} px gedeeld${r.relief ? ', plus een reliëfafbeelding' : ' (reliëf niet beschikbaar: download eerst de hoogtes in Instellingen → Pistes offline)'}.`); })} />
        <Btn title="2. Prompt delen" kind="secondary" onPress={() => Share.share({ message: AI_PROMPT })} />
        <Btn title={busy === 'import' ? 'Bezig…' : '3. Importeer tekening'} kind="secondary" disabled={!!busy}
          onPress={() => run('import', async () => { if ((await importAiDrawing(regionKey, area)) === 'ok') onChange(); })} />
      </View>
      {meta && (
        <>
          <View style={{ height: 1, backgroundColor: t.c.divider, marginVertical: 12 }} />
          <T kind="semibold" size={14}>Uitlijnen</T>
          <T size={12} color={t.c.muted}>Zet de doorzichtigheid lager en schuif tot de tekening op de pistes past.</T>
          <Row label="Doorzichtig" k="op" d={0.1} lo={0.1} hi={1} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Row label="Links/rechts" k="dx" d={0.5} lo={-30} hi={30} fmt={(v) => `${v}%`} />
          <Row label="Omhoog/omlaag" k="dy" d={0.5} lo={-30} hi={30} fmt={(v) => `${v}%`} />
          <Row label="Grootte" k="sc" d={0.01} lo={0.7} hi={1.4} fmt={(v) => `${Math.round(v * 100)}%`} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Btn title="Herstel" kind="secondary" onPress={() => onAdj(DEFAULT_ADJUST)} flex />
            <Btn title="Verwijder tekening" kind="secondary" onPress={() => { removeAiMap(regionKey); onChange(); }} flex />
          </View>
        </>
      )}
    </Card>
  );
}

function ClosuresModal({ visible, area, onClose, onChange }: { visible: boolean; area: OsmArea; onClose: () => void; onChange: () => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [rev, setRev] = useState(0);
  const closed = useMemo(() => manualClosed(), [rev, visible]);
  const now = new Date();
  const match = (n: string) => !q.trim() || n.toLowerCase().includes(q.trim().toLowerCase());
  const lifts = area.lifts.filter((l) => match(l.name)).sort((a, b) => a.name.localeCompare(b.name));
  const seen = new Set<string>();
  const pistes = area.pistes
    .filter((p) => p.name && p.lines.length && match(p.name) && (seen.has(p.key) ? false : !!seen.add(p.key)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const flip = (key: string) => {
    toggleManualClosed(key);
    setRev((x) => x + 1);
    onChange();
    haptic.tap();
  };
  const Row = ({ k, name, sub }: { k: string; name: string; sub?: string }) => (
    <Pressable onPress={() => flip(k)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T size={16} kind="medium" color={closed.has(k) ? t.c.muted : t.c.text} style={closed.has(k) ? { textDecorationLine: 'line-through' } : undefined}>
          {name}
        </T>
        {!!sub && <T size={12} color={t.c.muted}>{sub}</T>}
      </View>
      <T size={12} color={closed.has(k) ? t.c.rec : t.c.muted}>{closed.has(k) ? 'Dicht' : 'Open'}</T>
      <Switch value={closed.has(k)} onValueChange={() => flip(k)} trackColor={{ true: t.c.rec, false: t.c.divider }} />
    </Pressable>
  );
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.c.bg, padding: 20, paddingTop: 44 }}>
        <T kind="heading" size={20}>Open of dicht vandaag</T>
        <T size={14} color={t.c.muted} style={{ marginTop: 4 }}>
          Zet een lift of piste op dicht en de routeplanner en de navigatie naar je hotel gaan eromheen. Dit geldt alleen vandaag; morgen staat alles weer open.
        </T>
        <TextInput value={q} onChangeText={setQ} placeholder={tx("Zoek een lift of piste")} placeholderTextColor={t.c.muted} style={inputStyle(t, { marginTop: 12 })} />
        <ScrollView style={{ flex: 1, marginTop: 8 }} keyboardShouldPersistTaps="handled">
          <SectionTitle>Liften</SectionTitle>
          {lifts.length === 0 && <T size={14} color={t.c.muted}>Geen liften gevonden.</T>}
          {lifts.slice(0, 120).map((l) => {
            const open = openAt(l.hours, now);
            const sub = l.hours ? `Open: ${hoursLabel(l.hours)}${open === false ? ' · nu buiten openingstijden' : ''}` : undefined;
            return <Row key={l.key} k={l.key} name={l.name} sub={sub} />;
          })}
          <SectionTitle>Pistes</SectionTitle>
          {pistes.length === 0 && <T size={14} color={t.c.muted}>Geen pistes gevonden.</T>}
          {pistes.slice(0, q.trim() ? 200 : 60).map((p) => (
            <Row key={p.key} k={p.key} name={p.name} sub={DIFF_WORD[p.diff]} />
          ))}
          {!q.trim() && pistes.length > 60 && <T size={12} color={t.c.muted}>Zoek op naam om de andere pistes te zien.</T>}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {closed.size > 0 && (
            <Btn
              title="Alles weer open"
              kind="secondary"
              flex
              onPress={() => {
                for (const k of [...closed]) toggleManualClosed(k);
                setRev((x) => x + 1);
                onChange();
              }}
            />
          )}
          <Btn title="Klaar" flex onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/** What the sign at the station shows (from OpenStreetMap) plus your own rides on this lift. */
function LiftSheet({ lift, stations, onClose }: { lift: OsmLift | null; stations: OsmStation[]; onClose: () => void }) {
  const t = useTheme();
  const facts = useMemo(() => (lift ? liftFacts(lift, stations) : null), [lift, stations]);
  const hist = useMemo(() => (lift ? liftHistory(liftRideRows(lift.key)) : null), [lift]);
  if (!lift || !facts || !hist) return null;
  const i = facts.info;
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const open = openAt(lift.hours, new Date());
  const km1 = (m: number) => (m >= 1000 ? `${nl1(m / 1000)} km` : `${int(m)} m`);
  const rows: [string, string][] = [];
  rows.push(['Lengte', km1(facts.lengthM)]);
  if (facts.vertical != null) {
    rows.push(['Hoogteverschil', `${int(facts.vertical)} m`]);
    if (facts.bottom.ele != null && facts.top.ele != null) rows.push(['Van – tot', `${int(facts.bottom.ele)} – ${int(facts.top.ele)} m`]);
    if (facts.slopePct != null) rows.push(['Gemiddelde helling', `${facts.slopePct}%`]);
  }
  if (i.cap) rows.push(['Capaciteit', `${int(i.cap)} personen per uur`]);
  if (i.seats) rows.push([lift.type === 'gondola' || lift.type === 'cable_car' ? 'Per cabine' : 'Per stoel of sleper', `${i.seats} ${i.seats === 1 ? 'persoon' : 'personen'}`]);
  if (i.dur) rows.push(['Ritduur (volgens OpenStreetMap)', `${nl1(i.dur)} min`]);
  if (facts.speedMs != null) rows.push(['Snelheid', `${nl1(facts.speedMs)} m/s`]);
  if (i.since) rows.push(['In gebruik sinds', i.since.slice(0, 4)]);
  const extras = [i.detach ? 'Snelle lift (koppelbaar)' : '', i.bubble ? 'Met kap' : '', i.heated ? 'Verwarmde stoelen' : ''].filter(Boolean);
  if (extras.length) rows.push(['Extra', extras.join(' · ')]);
  if (i.op) rows.push(['Exploitant', i.op]);
  const mine: [string, string][] = [];
  if (hist.rides > 0) {
    mine.push(['Ritten', `${hist.rides} op ${hist.days} ${hist.days === 1 ? 'dag' : 'dagen'}`]);
    if (hist.avgRide != null) mine.push(['Gemiddelde ritduur', duration(hist.avgRide)]);
    if (hist.avgWait != null) mine.push(['Gemiddelde wachttijd', duration(hist.avgWait)]);
    if (hist.maxWait != null && hist.maxWait > 0) mine.push(['Langste rij', duration(hist.maxWait)]);
    if (hist.earliest != null && hist.latest != null) mine.push(['Jouw ritten op de dag', `${hhmm(hist.earliest)} – ${hhmm(hist.latest)}`]);
    if (hist.bestHour != null) mine.push(['Rustigste uur', `${hist.bestHour}:00`]);
    if (hist.worstHour != null) mine.push(['Drukste uur', `${hist.worstHour}:00`]);
    if (hist.vertical > 0) mine.push(['Omhoog gebracht', `${int(hist.vertical)} m`]);
    if (hist.first != null) mine.push(['Eerste keer', shortDate(hist.first)]);
  }
  const Rw = ({ k, v }: { k: string; v: string }) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: t.c.divider }}>
      <T size={14} color={t.c.muted} style={{ flexShrink: 1 }}>{k}</T>
      <T size={14} kind="semibold" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
    </View>
  );
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.c.bg, paddingTop: 44 }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 32 }}>
          <T kind="heading" size={22}>{lift.name}</T>
          <T size={14} color={t.c.muted} style={{ marginTop: 2 }}>{LIFT_WORD[lift.type] ?? 'Lift'}</T>
          <Card style={{ marginTop: 14, gap: 2 }}>
            <T kind="semibold" size={15} color={open === false ? t.c.rec : t.c.text}>
              {lift.hours ? `Open: ${hoursLabel(lift.hours)}` : 'Openingstijden staan niet in OpenStreetMap'}
            </T>
            {lift.hours && open !== null && <T size={13} color={open ? t.c.accent : t.c.rec}>{open ? 'Nu open' : 'Nu gesloten'}</T>}
            {!lift.hours && hist.earliest != null && hist.latest != null && (
              <T size={13} color={t.c.muted}>{`Jij nam hem tussen ${hhmm(hist.earliest)} en ${hhmm(hist.latest)}`}</T>
            )}
          </Card>
          <SectionTitle>Gegevens van de lift</SectionTitle>
          {rows.map(([k, v]) => <Rw key={k} k={k} v={v} />)}
          {!i.cap && !i.dur && !i.since && <T size={12} color={t.c.muted} style={{ marginTop: 6 }}>Capaciteit, ritduur en bouwjaar ontbreken voor deze lift in OpenStreetMap.</T>}
          <SectionTitle>Jouw ritten</SectionTitle>
          {mine.length === 0 ? <T size={14} color={t.c.muted}>Je hebt deze lift nog niet gebruikt.</T> : mine.map(([k, v]) => <Rw key={k} k={k} v={v} />)}
          <T size={11} color={t.c.muted} style={{ marginTop: 14 }}>
            Gegevens: © OpenStreetMap-bijdragers (ODbL). Lengte en hoogte zijn berekend uit de lijn en de stationshoogtes op de kaart.
          </T>
        </ScrollView>
        <View style={{ padding: 20, paddingTop: 0 }}>
          <Btn title="Sluiten" kind="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function PisteMapScreen({ onBack, onNav }: { onBack: () => void; onNav: () => void }) {
  const t = useTheme();
  const { height: winH } = useWindowDimensions();
  const regs = useMemo(() => regions(), []);
  const runs = useMemo(() => doneCounts('run'), []);
  const [regionKey, setRegionKey] = useState<string | null>(null);
  const [pos, setPos] = useState<{ lat: number; lon: number; acc: number } | null>(null);
  const [start, setStart] = useState<[number, number] | null>(null);
  const [stops, setStops] = useState<TourStop[]>([]);
  const [multi, setMulti] = useState(false);
  const [startLabel, setStartLabel] = useState('gekozen punt');
  const [tourId, setTourId] = useState<string | null>(null);
  const [tourName, setTourName] = useState('');
  const [saving, setSaving] = useState(false);
  const [tours, setTours] = useState<Tour[]>(loadTours);
  const hotel = useMemo(() => {
    try {
      const h = getSetting('hotel');
      return h ? (JSON.parse(h) as { lat: number; lon: number }) : null;
    } catch {
      return null;
    }
  }, []);
  const [level, setLevel] = useState<RouteLevel>(() => (getSetting('routeLevel') as RouteLevel) || 'intermediate');
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState<{ i: number; n: number } | null>(null);
  const [from, setFrom] = useState<{ lat: number; lon: number } | null>(null);
  const [busy, setBusy] = useState(false);

  // where you are: last known first, then live updates while this screen is open
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let gone = false;
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return;
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last && !gone) setPos({ lat: last.coords.latitude, lon: last.coords.longitude, acc: last.coords.accuracy ?? 50 });
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 3000 }, (l) =>
        setPos({ lat: l.coords.latitude, lon: l.coords.longitude, acc: l.coords.accuracy ?? 50 }),
      );
      if (gone) sub.remove();
    })().catch(() => {});
    return () => {
      gone = true;
      sub?.remove();
    };
  }, []);

  // which ski area: the one you are in, else the one of your last day, else the first
  useEffect(() => {
    if (regionKey || !regs.length) return;
    if (pos) {
      const r = regionAt(pos);
      if (r) return setRegionKey(r.key);
    }
    const tm = setTimeout(() => {
      if (regionKey) return;
      const lastDay = listSessions().find((x) => x.points > 10);
      const p = lastDay ? getPoints(lastDay.id)[0] : undefined;
      setRegionKey((p && regionAt(p)?.key) || regs[0].key);
    }, pos ? 0 : 1500);
    return () => clearTimeout(tm);
  }, [pos, regionKey, regs]);

  const region = regs.find((r) => r.key === regionKey) ?? null;
  const area = useMemo(() => {
    if (!region) return null;
    const ids = new Set(region.areaIds);
    return mergeAreas(allAreas().filter((a) => ids.has(a.id)).map((a) => a.area));
  }, [region]);
  const [closedRev, setClosedRev] = useState(0);
  const [liftSel, setLiftSel] = useState<OsmLift | null>(null);
  const [closuresOpen, setClosuresOpen] = useState(false);
  const closedNow = useMemo(() => manualClosed(), [closedRev]);
  const graph = useMemo(() => (area ? buildGraph(area, closedNow) : null), [area, closedNow]);

  // plan from: the chosen start, else your position (re-planned when you moved 60+ m)
  useEffect(() => {
    if (start) return setFrom({ lat: start[0], lon: start[1] });
    if (!pos) return setFrom(null);
    setFrom((f) => (f && Math.hypot((f.lat - pos.lat) * 111320, (f.lon - pos.lon) * 75000) < 60 ? f : { lat: pos.lat, lon: pos.lon }));
  }, [pos, start]);
  const inArea = useMemo(() => !!(graph && from && nodesNear(graph, from, 3000).length), [graph, from]);
  const plan = useMemo<TourPlan | null>(() => (graph && from && stops.length && inArea ? planTour(graph, from, stops, level) : null), [graph, from, stops, level, inArea]);
  const mapRoute = useMemo(() => (plan ? { legs: plan.legs, stops: stopPoints(plan.legs, stops) } : null), [plan, stops]);
  const addStop = (st: TourStop) => {
    setFocus(null);
    setStops((cur) => (multi ? [...cur, st] : [st]));
  };
  const current = (): Tour => ({
    id: tourId ?? newTourId(),
    name: tourName.trim() || stops.map((x) => x.label).join(' → '),
    region: regionKey,
    level,
    start: start ? { lat: start[0], lon: start[1], label: startLabel } : null,
    stops,
    created: Date.now(),
  });
  const saveTour = () => {
    const tour = current();
    const next = [tour, ...loadTours().filter((x) => x.id !== tour.id)];
    saveTours(next);
    setTours(next);
    setTourId(tour.id);
    setTourName(tour.name);
    setSaving(false);
    haptic.success();
  };
  const openTour = (tour: Tour) => {
    if (tour.region && tour.region !== regionKey && regs.some((r) => r.key === tour.region)) setRegionKey(tour.region);
    setStops(tour.stops);
    setMulti(tour.stops.length > 1);
    setLevel(tour.level);
    setStart(tour.start ? [tour.start.lat, tour.start.lon] : null);
    setStartLabel(tour.start?.label ?? 'gekozen punt');
    setTourId(tour.id);
    setTourName(tour.name);
    setFocus(null);
  };
  const navigate = (tour: Tour) => {
    setSetting('tourActive', JSON.stringify(tour));
    onNav();
  };
  const removeTour = (tour: Tour) =>
    Alert.alert('Tocht verwijderen?', tour.name, [
      { text: 'Annuleer', style: 'cancel' },
      {
        text: 'Verwijder',
        style: 'destructive',
        onPress: () => {
          const next = loadTours().filter((x) => x.id !== tour.id);
          saveTours(next);
          setTours(next);
          if (tourId === tour.id) setTourId(null);
        },
      },
    ]);

  const pick = (p: MapPick) => {
    if (!area) return;
    setFocus(null);
    if (p.t === 'p') {
      const x = area.pistes[p.i];
      if (x) addStop({ target: { kind: 'piste', key: x.key }, label: x.name || 'piste zonder naam' });
    } else if (p.t === 'l') {
      const x = area.lifts[p.i];
      if (x) addStop({ target: { kind: 'lift', key: x.key }, label: x.name });
    } else if (p.t === 'h') {
      const x = (area.huts ?? [])[p.i];
      if (x) addStop({ target: { kind: 'point', lat: x.lat, lon: x.lon, r: 150 }, label: x.name });
    } else if (p.t === 'pt') addStop({ target: { kind: 'point', lat: p.a, lon: p.o }, label: 'punt op de kaart' });
  };
  const chooseLevel = (l: RouteLevel) => {
    setLevel(l);
    setSetting('routeLevel', l);
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!area || q.length < 2) return [];
    const out: { label: string; sub: string; diff: Difficulty | null; go: MapPick }[] = [];
    const seen = new Set<string>();
    area.pistes.forEach((p, i) => {
      if (p.name && p.name.toLowerCase().includes(q) && !seen.has(p.key)) {
        seen.add(p.key);
        out.push({ label: p.name, sub: `piste ${DIFF_WORD[p.diff] ?? ''}`, diff: p.diff, go: { t: 'p', i } });
      }
    });
    area.lifts.forEach((l, i) => l.name.toLowerCase().includes(q) && out.push({ label: l.name, sub: 'lift', diff: null, go: { t: 'l', i } }));
    (area.huts ?? []).forEach((h, i) => h.name.toLowerCase().includes(q) && out.push({ label: h.name, sub: h.kind === 'hut' ? 'berghut' : 'restaurant', diff: null, go: { t: 'h', i } }));
    return out.slice(0, 8);
  }, [area, query]);

  // AI-drawn picture of this area, shown under the pistes
  const [aiRev, setAiRev] = useState(0);
  const aiMeta = useMemo(() => (regionKey ? getAiMap(regionKey) : null), [regionKey, aiRev]); // eslint-disable-line react-hooks/exhaustive-deps
  const [aiAdj, setAiAdj] = useState<Adjust>(DEFAULT_ADJUST);
  const [aiUrl, setAiUrl] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    setAiAdj(aiMeta?.adj ?? DEFAULT_ADJUST);
    setAiUrl(null);
    if (regionKey && aiMeta) aiMapDataUrl(regionKey).then((u) => !off && setAiUrl(u)).catch(() => undefined);
    return () => {
      off = true;
    };
  }, [aiMeta, regionKey]);
  const aiOverlay = useMemo(
    () => (aiUrl && aiMeta ? { url: aiUrl, bounds: adjustedBounds(aiMeta.frame.bounds, aiAdj), op: aiAdj.op } : null),
    [aiUrl, aiMeta, aiAdj],
  );

  const downloadHere = async () => {
    const at = pos ?? (region ? { lat: region.lat, lon: region.lon } : null);
    if (!at) return Alert.alert('Geen positie', 'Zet je locatie aan, of download een gebied via Instellingen → Pistes offline.');
    setBusy(true);
    try {
      const a = await downloadAround(at.lat, at.lon, 7, region?.name ?? null);
      resetRegions();
      haptic.success();
      Alert.alert('Klaar', `${a.pistes} pistes en ${a.lifts} liften opgeslagen. Open de pistekaart opnieuw.`);
      onBack();
    } catch (e) {
      Alert.alert('Downloaden mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!regs.length)
    return (
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <ScreenHeader title="Pistekaart" onBack={onBack} />
        <T kind="heading" size={18} style={{ marginTop: 20 }}>
          Nog geen pistes opgeslagen
        </T>
        <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
          De pistekaart gebruikt de pistes en liften uit OpenStreetMap. Tijdens een opname downloadt de app ze vanzelf rond je positie; je kunt het ook hier doen. Daarna werkt de kaart ook offline.
        </T>
        <View style={{ marginTop: 12 }}>
          <Btn title={busy ? 'Bezig met downloaden…' : 'Download pistes rond mijn positie'} onPress={downloadHere} disabled={busy} />
        </View>
        {!!osmError() && (
          <T size={12} color={t.c.muted} style={{ marginTop: 12 }}>
            {`Laatste poging mislukt: ${osmError()}`}
          </T>
        )}
      </ScrollView>
    );

  const mapH = Math.round(winH * 0.56);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="Pistekaart" onBack={onBack} />
      {regs.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }} contentContainerStyle={{ gap: 8 }}>
          {regs.map((r) => (
            <Chip key={r.key} on={r.key === regionKey} title={regionName(r, runs)} onPress={() => { setRegionKey(r.key); setStops([]); setStart(null); }} />
          ))}
        </ScrollView>
      )}
      <View style={{ marginTop: 12 }}>
        {area ? (
          <PisteMap
            area={area}
            height={mapH}
            pos={pos}
            start={start}
            route={mapRoute}
            focus={focus}
            onDest={pick}
            onLift={(i) => setLiftSel(area.lifts[i] ?? null)}
            overlay={aiOverlay}
            onStart={(ll) => {
              setStart(ll);
              setStartLabel('gekozen punt');
            }}
          />
        ) : (
          <View style={{ height: mapH, borderRadius: t.radius, backgroundColor: t.c.surface, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={t.c.accent} />
          </View>
        )}
      </View>

      {/* how hard may it be */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {LEVELS.map(([k, txt]) => (
          <Chip key={k} on={level === k} title={txt} onPress={() => chooseLevel(k)} />
        ))}
      </View>

      {area && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setClosuresOpen(true)}
          style={({ pressed }) => ({ marginTop: 12, minHeight: 48, borderRadius: t.radius, borderWidth: 1, borderColor: closedNow.size ? t.c.rec : t.c.divider, backgroundColor: t.c.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, opacity: pressed ? 0.7 : 1 })}
        >
          <T size={18}>🚧</T>
          <View style={{ flex: 1 }}>
            <T kind="semibold" size={16}>
              Open of dicht vandaag
            </T>
            <T size={12} color={closedNow.size ? t.c.rec : t.c.muted}>
              {closedNow.size ? `${closedNow.size} dicht gemeld, routes gaan eromheen` : 'Meld een lift of piste als dicht'}
            </T>
          </View>
          <T size={20} color={t.c.muted}>
            ›
          </T>
        </Pressable>
      )}

      {/* where to */}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={tx("Zoek een piste, lift of hut…")}
        placeholderTextColor={t.c.muted}
        style={inputStyle(t, { marginTop: 12 })}
      />
      {results.length > 0 && (
        <Card>
          {results.map((x, i) => (
            <Pressable
              key={`${x.label}-${i}`}
              onPress={() => {
                pick(x.go);
                setQuery('');
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}
            >
              {x.diff ? <DiffDot diff={x.diff} /> : <T size={14}>{x.sub === 'lift' ? '🚡' : '🍽️'}</T>}
              <T kind="semibold" size={14} style={{ flex: 1 }} numberOfLines={2}>
                {x.label}
              </T>
              <T size={12} color={t.c.muted}>
                {x.sub}
              </T>
            </Pressable>
          ))}
        </Card>
      )}

      {/* route / tour */}
      <View style={{ marginTop: 12 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T kind="semibold" size={16}>
                Tocht met meerdere stops
              </T>
              <T size={12} color={t.c.muted}>
                {multi ? 'Elke keuze op de kaart of in het zoekveld wordt de volgende stop.' : 'Uit: een nieuwe keuze vervangt de bestemming.'}
              </T>
            </View>
            <Switch value={multi} onValueChange={setMulti} trackColor={{ true: t.c.accent, false: t.c.divider }} />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <Chip on={!start} title="Vanaf mijn positie" onPress={() => setStart(null)} />
            {hotel && (
              <Chip
                on={!!start && startLabel === 'hotel'}
                title="Vanaf hotel"
                onPress={() => {
                  setStart([hotel.lat, hotel.lon]);
                  setStartLabel('hotel');
                }}
              />
            )}
            {start && startLabel === 'gekozen punt' && <Chip on title="Vanaf gekozen punt" onPress={() => {}} />}
          </View>

          {stops.length === 0 && (
            <T size={14} color={t.c.muted} style={{ marginTop: 12 }}>
              Tik op een piste, lift of hut op de kaart (of ergens anders) en kies „Route”, of zoek hierboven. Zet „Tocht met meerdere stops” aan om een hele dag vooraf uit te stippelen; met „Start hier” op de kaart of „Vanaf hotel” plan je vanaf een andere plek.
            </T>
          )}
          {stops.map((x, i) => (
            <View key={`${x.label}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider, marginTop: i ? 0 : 10 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: i === stops.length - 1 ? '#0A0A0A' : t.c.accent, alignItems: 'center', justifyContent: 'center' }}>
                <T kind="semibold" size={12} color="#FFFFFF">
                  {i === stops.length - 1 ? '🏁' : String(i + 1)}
                </T>
              </View>
              <T kind="semibold" size={16} style={{ flex: 1 }} numberOfLines={2}>
                {x.label}
              </T>
              <Pressable onPress={() => setStops((cur) => cur.filter((_, k) => k !== i))} hitSlop={10} accessibilityLabel={`Verwijder ${x.label}`}>
                <T size={16} color={t.c.muted}>
                  ✕
                </T>
              </Pressable>
            </View>
          ))}

          {stops.length > 0 && !from && (
            <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
              Wachten op je positie… Of tik op de kaart en kies „Start hier”.
            </T>
          )}
          {stops.length > 0 && from && !inArea && (
            <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
              Je bent niet in dit skigebied. Kies „Vanaf hotel”, of tik op de kaart en kies „Start hier”.
            </T>
          )}
          {plan && plan.failedAt != null && (
            <T size={14} color={t.c.rec} style={{ marginTop: 8 }}>
              {`Geen route naar stop ${plan.failedAt + 1} (${stops[plan.failedAt]?.label}). ${plan.why ?? ''}${level !== 'advanced' ? ` Probeer ook een hogere moeilijkheid.` : ''}`}
            </T>
          )}
          {plan && plan.failedAt == null && plan.legs.length === 0 && (
            <T size={14} style={{ marginTop: 8 }}>
              Je bent er al. 🎉
            </T>
          )}
          {plan && plan.legs.length > 0 && (
            <>
              <T kind="display" size={22} color={t.c.accent} style={{ marginTop: 12 }}>
                {`≈ ${hm(plan.time)} u`}
              </T>
              <T size={12} color={t.c.muted}>
                {`${distText(plan.dist)} · ${plan.lifts} ${plan.lifts === 1 ? 'lift' : 'liften'} · inclusief ~2 min wachten per lift, zonder pauzes`}
              </T>
              {plan.climb > 0 && (
                <T size={12} color={t.c.rec} style={{ marginTop: 4 }}>
                  {`Let op: ${distText(plan.climb)} omhoog lopen. Er is geen andere weg gevonden, of een piste staat verkeerd om in OpenStreetMap.`}
                </T>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn title="▶ Navigeer" onPress={() => navigate(current())} flex />
                <Btn title={tourId ? 'Bewaard ✓' : 'Bewaar'} kind="secondary" onPress={() => setSaving(true)} flex />
              </View>
              {plan.legs.map((l, i) => (
                <View key={i}>
                  {i > 0 && plan.legs[i - 1].stop !== l.stop && (
                    <T kind="semibold" size={12} color={t.c.accent} style={{ paddingVertical: 8 }}>
                      {`✓ Stop ${plan.legs[i - 1].stop + 1}: ${stops[plan.legs[i - 1].stop]?.label ?? ''}`}
                    </T>
                  )}
                  <LegRow l={l} i={i} onPress={() => setFocus({ i, n: Date.now() })} />
                </View>
              ))}
              <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
                Tik op een stap om in te zoomen. Tijden zijn een schatting. Controleer ter plekke de borden en of liften open zijn.
              </T>
            </>
          )}
          {stops.length > 0 && (
            <Pressable
              onPress={() => {
                setStops([]);
                setTourId(null);
                setTourName('');
                setFocus(null);
              }}
              style={{ marginTop: 12 }}
            >
              <T size={14} color={t.c.accent} kind="semibold">
                Wis route
              </T>
            </Pressable>
          )}
        </Card>
      </View>

      {tours.length > 0 && (
        <>
          <SectionTitle>Mijn tochten</SectionTitle>
          {tours.map((tour) => (
            <View key={tour.id} style={{ marginBottom: 8 }}>
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Pressable onPress={() => navigate(tour)} style={{ flex: 1 }} accessibilityHint="Start navigatie">
                    <T kind="semibold" size={16} numberOfLines={2}>
                      {tour.name}
                    </T>
                    <T size={12} color={t.c.muted}>
                      {`${tour.stops.length} ${tour.stops.length === 1 ? 'stop' : 'stops'} · ${LEVELS.find((x) => x[0] === tour.level)?.[1].toLowerCase()}${tour.start ? ` · vanaf ${tour.start.label}` : ''}${tour.region && tour.region !== regionKey ? ' · ander gebied' : ''}`}
                    </T>
                  </Pressable>
                  <Btn title="Bewerk" kind="secondary" onPress={() => openTour(tour)} height={38} />
                  <Btn title="▶" onPress={() => navigate(tour)} height={38} />
                  <Pressable onPress={() => removeTour(tour)} hitSlop={10} accessibilityLabel={`Verwijder ${tour.name}`}>
                    <T size={16} color={t.c.muted}>
                      ✕
                    </T>
                  </Pressable>
                </View>
              </Card>
            </View>
          ))}
        </>
      )}

      {area && regionKey && (
        <AiMapCard
          regionKey={regionKey}
          name={region ? regionName(region, runs) : 'skigebied'}
          area={area}
          meta={aiMeta}
          adj={aiAdj}
          onAdj={(a) => {
            setAiAdj(a);
            setAiAdjust(regionKey, a);
          }}
          onChange={() => setAiRev((x) => x + 1)}
        />
      )}
      {area && <LiftSheet lift={liftSel} stations={area.stations ?? []} onClose={() => setLiftSel(null)} />}
      {area && <ClosuresModal visible={closuresOpen} area={area} onClose={() => setClosuresOpen(false)} onChange={() => setClosedRev((x) => x + 1)} />}

      <Modal visible={saving} transparent animationType="fade" onRequestClose={() => setSaving(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: t.c.surface, borderRadius: t.radius + 4, padding: 18 }}>
            <T kind="heading" size={18}>
              Tocht bewaren
            </T>
            <TextInput
              value={tourName}
              onChangeText={setTourName}
              placeholder={stops.map((x) => x.label).join(' → ')}
              placeholderTextColor={t.c.muted}
              autoFocus
              style={inputStyle(t, { marginTop: 12 })}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <Btn title="Annuleer" kind="secondary" onPress={() => setSaving(false)} flex />
              <Btn title="Bewaar" onPress={saveTour} flex />
            </View>
          </View>
        </View>
      </Modal>

      {region && !region.full && (
        <View style={{ marginTop: 12 }}>
          <T size={12} color={t.c.muted}>
            Dit gebied komt alleen uit je eigen skidagen en is misschien niet compleet. Download het hele gebied voor complete routes.
          </T>
          <View style={{ marginTop: 8 }}>
            <Btn title={busy ? 'Bezig met downloaden…' : 'Download het hele gebied (10 km)'} kind="secondary" onPress={downloadHere} disabled={busy} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

/** Area and route graph of a ski region (for the piste map and navigation). */
function regionGraph(r: Region, live = false): { area: OsmArea; graph: Graph } {
  const ids = new Set(r.areaIds);
  const area = mergeAreas(allAreas().filter((a) => ids.has(a.id)).map((a) => a.area));
  return { area, graph: buildGraph(area, closedForRoute(area, live)) };
}

/** Big turn arrow (or lift/flag) for the navigation banner. */
function ManeuverIcon({ m, color }: { m: Maneuver; color: string }) {
  if (m.kind === 'lift') return <T size={38}>🚡</T>;
  if (m.kind === 'arrive' || m.kind === 'stop') return <T size={38}>🏁</T>;
  if (m.kind === 'start') return <T size={38}>⛷️</T>;
  const a = Math.max(-150, Math.min(150, m.turn === 'straight' || m.turn == null ? 0 : m.angle));
  return (
    <Svg width={48} height={48} viewBox="0 0 48 48">
      <Path
        d="M24 44 V22"
        stroke={color}
        strokeWidth={7}
        strokeLinecap="round"
        fill="none"
      />
      <Path transform={`rotate(${a} 24 22)`} d="M24 22 V8 M14 16 L24 5 L34 16" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Following a planned tour: the step you are on in big letters, the next one, and the map following you. */
/** Vibration patterns for navigation cues (ms: wait, on, off, on, …). */
const BUZZ = {
  pre: [0, 600],
  now: [0, 250, 150, 250, 150, 250],
  off: [0, 800, 300, 800],
  arrive: [0, 200, 100, 200, 100, 700],
} satisfies Record<string, number[]>;
const cueKind = (ms: Maneuver[], txt: string): 'pre' | 'now' | 'arrive' => {
  const m = ms.find((x) => x.now === txt);
  return !m ? 'pre' : m.kind === 'arrive' ? 'arrive' : 'now';
};

function NavScreen({ onBack }: { onBack: () => void }) {
  useKeepAwake();
  const t = useTheme();
  const tour = useMemo<Tour | null>(() => {
    try {
      return JSON.parse(getSetting('tourActive') ?? 'null') as Tour | null;
    } catch {
      return null;
    }
  }, []);
  const rg = useMemo(() => {
    if (!tour) return null;
    const regs = regions();
    const r = regs.find((x) => x.key === tour.region) ?? (tour.start ? regionAt(tour.start) : null) ?? regs[0];
    return r ? regionGraph(r, true) : null;
  }, [tour]);
  const [pos, setPos] = useState<{ lat: number; lon: number; acc: number } | null>(null);
  const [waited, setWaited] = useState(false);
  const [plan, setPlan] = useState<{ p: TourPlan; stops: TourStop[]; offset: number } | null>(null);
  const [info, setInfo] = useState<NavInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fitTick, setFitTick] = useState(0);
  const [showSteps, setShowSteps] = useState(false);
  const [voice, setVoice] = useState(() => getSetting('navVoice') !== '0');
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const said = useRef(new Set<string>());
  const lastReplanSpoken = useRef(false);
  const offSaid = useRef(false);
  const [buzz, setBuzz] = useState(() => getSetting('navBuzz') !== '0');
  const buzzRef = useRef(buzz);
  buzzRef.current = buzz;
  const [pocket, setPocket] = useState(false);
  const say = useCallback((text: string, kind: 'pre' | 'now' | 'off' | 'arrive' | 'info' = 'info') => {
    if (voiceRef.current) Speech.speak(tx(text), { language: LOCALE(), rate: 1.0 });
    // vibration, for a phone on silent in your pocket: 1 long = soon, 3 short = now, 2 long = off the route
    if (buzzRef.current && kind !== 'info') Vibration.vibrate(BUZZ[kind]);
  }, []);
  useEffect(
    () => () => {
      Speech.stop();
      Vibration.cancel();
      clearNavStep();
    },
    [],
  );
  const [mapH, setMapH] = useState(0);
  const navRef = useRef<NavState>({ along: 0, offSince: null });
  const lastLeg = useRef(0);
  const lastStepKey = useRef('');
  const lastStop = useRef(0);
  const lastReplan = useRef(0);
  const doneRef = useRef(false);
  const track = useMemo(() => (plan ? trackOf(plan.p.legs) : null), [plan]);
  const maneuvers = useMemo<Maneuver[]>(
    () => (plan && track ? buildManeuvers(plan.p.legs as TourLeg[], track, rg?.graph, plan.stops.map((x) => x.label)) : []),
    [plan, track, rg],
  );

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let gone = false;
    const tm = setTimeout(() => setWaited(true), 4000);
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 }, (l) =>
        setPos({ lat: l.coords.latitude, lon: l.coords.longitude, acc: l.coords.accuracy ?? 50 }),
      );
      if (gone) sub.remove();
    })().catch(() => {});
    return () => {
      gone = true;
      clearTimeout(tm);
      sub?.remove();
    };
  }, []);

  const replan = useCallback(
    (from: { lat: number; lon: number }, stops: TourStop[], offset: number) => {
      if (!rg || !tour) return;
      const p = planTour(rg.graph, from, stops, tour.level);
      navRef.current = { along: 0, offSince: null };
      lastLeg.current = 0;
      lastStop.current = 0;
      lastReplan.current = Date.now();
      doneRef.current = false;
      said.current = new Set();
      offSaid.current = false;
      setInfo(null);
      setPlan({ p, stops, offset });
    },
    [rg, tour],
  );

  // first plan: from where you are (if you are in the area), else from the tour's start
  useEffect(() => {
    if (plan || !rg || !tour) return;
    const here = pos && nodesNear(rg.graph, pos, 3000).length ? pos : null;
    if (here) return replan(here, tour.stops, 0);
    if (waited || pos) {
      const from = tour.start ?? pos;
      if (from) replan(from, tour.stops, 0);
    }
  }, [plan, rg, tour, pos, waited, replan]);

  // a new plan: say the first step (and "new route" after re-planning)
  useEffect(() => {
    if (!plan || !maneuvers.length) return;
    if (plan.offset > 0 || lastReplanSpoken.current) say('Nieuwe route berekend.');
    lastReplanSpoken.current = true;
    for (const txt of announcements(maneuvers, navRef.current.along, said.current)) say(txt, cueKind(maneuvers, txt));
  }, [maneuvers]); // eslint-disable-line react-hooks/exhaustive-deps

  // follow
  useEffect(() => {
    if (!pos || !plan || !track || !plan.p.legs.length) return;
    const now = Date.now();
    const x = followRoute(track, plan.p.legs, navRef.current, { ...pos, t: now });
    navRef.current = x.state;
    setInfo(x);
    if (!x.off) {
      offSaid.current = false;
      for (const txt of announcements(maneuvers, x.state.along, said.current)) say(txt, cueKind(maneuvers, txt));
    } else if (x.offFor > 10 && !offSaid.current) {
      offSaid.current = true;
      say('Je wijkt af van de route.', 'off');
    }
    // next step on the lock screen (updated per step and per 50 m)
    const nx = nextManeuver(maneuvers, x.state.along);
    const stepKey = nx ? `${nx.i}:${Math.round(nx.d / 50)}` : 'done';
    if (stepKey !== lastStepKey.current) {
      lastStepKey.current = stepKey;
      if (x.done || !nx) showNavStep('Bestemming bereikt', plan.stops[plan.stops.length - 1]?.label ?? '');
      else showNavStep(`${nx.d < 40 ? 'Nu' : `Over ${Math.max(50, Math.round(nx.d / 50) * 50)} m`}: ${nx.m.title}`, nx.m.hint || `nog ${distText(x.left)}`);
    }
    if (x.leg !== lastLeg.current) {
      lastLeg.current = x.leg;
      haptic.tap();
    }
    const stop = (plan.p.legs[x.leg] as TourLeg | undefined)?.stop ?? 0;
    if (stop > lastStop.current) {
      const name = plan.stops[lastStop.current]?.label;
      lastStop.current = stop;
      haptic.success();
      setToast(`✓ ${name} bereikt`);
      setTimeout(() => setToast(null), 6000);
    }
    if (x.done && !doneRef.current) {
      doneRef.current = true;
      haptic.success();
    }
    // off the route for a while: plan again from here to the stops still to go
    if (x.off && x.offFor > 25 && now - lastReplan.current > 30000 && rg && nodesNear(rg.graph, pos, 3000).length) {
      const cur = (plan.p.legs[x.leg] as TourLeg | undefined)?.stop ?? 0;
      replan(pos, stopsLeft(plan.p.legs as TourLeg[], x.leg, plan.stops), plan.offset + cur);
    }
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const mapRoute = useMemo(() => (plan ? { legs: plan.p.legs, stops: stopPoints(plan.p.legs as TourLeg[], plan.stops) } : null), [plan]);

  if (!tour || !rg)
    return (
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <ScreenHeader title="Navigatie" onBack={onBack} />
        <T color={t.c.muted} style={{ marginTop: 16 }}>
          Geen tocht of geen pistes van dit gebied. Plan een tocht op de pistekaart.
        </T>
      </ScrollView>
    );

  const legs = plan?.p.legs ?? [];
  const li = info?.leg ?? 0;
  const cur = legs[li];
  const next = legs[li + 1];
  const done = !!plan && (legs.length === 0 || !!info?.done);
  const nm = nextManeuver(maneuvers, info?.state.along ?? 0);
  const fg = t.c.onPrimary;
  return (
    <View style={{ flex: 1 }}>
      {/* instruction */}
      <View style={{ backgroundColor: done ? t.c.good : t.c.primary, padding: 16, paddingTop: 12 }}>
        {!plan && (
          <T kind="heading" size={20} color={fg}>
            {pos || waited ? 'Route berekenen…' : 'Wachten op GPS…'}
          </T>
        )}
        {plan && plan.p.failedAt != null && legs.length === 0 && (
          <T kind="heading" size={18} color={fg}>
            {`Geen route naar ${plan.stops[plan.p.failedAt]?.label}. ${plan.p.why ?? 'Kies een hogere moeilijkheid op de pistekaart.'}`}
          </T>
        )}
        {done && legs.length > 0 && (
          <T kind="heading" size={24} color="#FFFFFF">
            {`🏁 Je bent er! ${plan?.stops[plan.stops.length - 1]?.label ?? ''}`}
          </T>
        )}
        {plan && !done && nm && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ width: 64, alignItems: 'center' }}>
                <ManeuverIcon m={nm.m} color={fg} />
                <T kind="display" size={20} color={fg} style={{ marginTop: 2 }}>
                  {nm.d < 30 ? 'nu' : distText(nm.d)}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T kind="heading" size={24} color={fg} numberOfLines={2} adjustsFontSizeToFit>
                  {nm.m.title}
                </T>
                <T kind="semibold" size={16} color={fg} numberOfLines={2}>
                  {nm.m.hint}
                </T>
              </View>
            </View>
            {cur && (
              <T size={14} color={fg} style={{ marginTop: 8, opacity: 0.85 }} numberOfLines={2}>
                {`Nu: ${legTitle(cur)} · nog ${distText(info?.legLeft ?? cur.dist)}`}
              </T>
            )}
          </>
        )}
      </View>
      {info?.off && !done && (
        <View style={{ backgroundColor: t.c.rec, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T kind="semibold" size={14} color="#FFFFFF" style={{ flex: 1 }}>
            {`Je bent ~${distText(info.offBy)} van de route${info.offFor > 25 ? '' : '. Nieuwe route als je niet terugkomt.'}`}
          </T>
          <Btn
            title="Nieuwe route"
            kind="secondary"
            height={34}
            onPress={() => {
              if (pos && plan) {
                const c = (legs[li] as TourLeg | undefined)?.stop ?? 0;
                replan(pos, stopsLeft(legs as TourLeg[], li, plan.stops), plan.offset + c);
              }
            }}
          />
        </View>
      )}
      {toast && (
        <View style={{ backgroundColor: t.c.good, paddingHorizontal: 16, paddingVertical: 8 }}>
          <T kind="semibold" size={16} color="#FFFFFF">
            {toast}
          </T>
        </View>
      )}

      {/* map */}
      <View style={{ flex: 1, padding: 8 }} onLayout={(e) => setMapH(Math.round(e.nativeEvent.layout.height) - 16)}>
        {mapH > 0 && <PisteMap area={rg.area} height={mapH} pos={pos} start={null} route={mapRoute} focus={null} nav hiLeg={done ? -1 : li} fitTick={fitTick} />}
      </View>

      {/* progress */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 }}>
        {plan && legs.length > 0 && (
          <T size={14} color={t.c.muted} style={{ marginBottom: 8 }}>
            {done
              ? `${distText(plan.p.dist)} · ${plan.p.lifts} liften`
              : `Stap ${li + 1} van ${legs.length} · nog ${distText(info?.left ?? plan.p.dist)} · aankomst ≈ ${clock(Date.now() + (info?.timeLeft ?? plan.p.time) * 1000)}`}
          </T>
        )}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn title="Overzicht" kind="secondary" onPress={() => setFitTick((x) => x + 1)} flex />
          <Btn title="Stappen" kind="secondary" onPress={() => setShowSteps(true)} flex />
          <Btn
            title={voice ? '🔊' : '🔇'}
            kind="secondary"
            onPress={() => {
              const v = !voice;
              setVoice(v);
              setSetting('navVoice', v ? '1' : '0');
              if (!v) Speech.stop();
              else Speech.speak(tx('Gesproken aanwijzingen aan.'), { language: LOCALE() });
            }}
          />
          <Btn
            title={buzz ? '📳' : '📴'}
            kind="secondary"
            onPress={() => {
              const v = !buzz;
              setBuzz(v);
              setSetting('navBuzz', v ? '1' : '0');
              if (v) Vibration.vibrate(BUZZ.pre);
            }}
          />
          <Btn title="Zak" kind="secondary" onPress={() => setPocket(true)} />
          <Btn title={done ? 'Klaar' : 'Stop'} kind={done ? 'primary' : 'danger'} onPress={onBack} flex />
        </View>
      </View>
      {pocket && (
        <Pressable
          onLongPress={() => setPocket(false)}
          delayLongPress={1500}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 30 }}
        >
          <Text style={{ color: '#3A3A3A', fontSize: 15, textAlign: 'center' }}>
            {'Zakmodus: navigatie loopt door en trilt bij elke aanwijzing.\n1 lang = straks · 3 kort = nu · 2 lang = afgeweken\n\nHoud 1,5 s vast om terug te gaan.'.split('\n').map(tx).join('\n')}
          </Text>
        </Pressable>
      )}

      <Modal visible={showSteps} transparent animationType="slide" onRequestClose={() => setShowSteps(false)}>
        <Pressable onPress={() => setShowSteps(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: t.c.bg, maxHeight: '75%', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16 }}>
            <T kind="heading" size={18}>
              {tour.name}
            </T>
            <ScrollView style={{ marginTop: 8 }}>
              {legs.map((l, i) => (
                <View key={i} style={{ opacity: i < li ? 0.45 : 1, backgroundColor: i === li ? t.c.surface : 'transparent', borderRadius: 8 }}>
                  {i > 0 && (legs[i - 1] as TourLeg).stop !== (l as TourLeg).stop && (
                    <T kind="semibold" size={12} color={t.c.accent} style={{ paddingVertical: 8 }}>
                      {`✓ Stop ${plan!.offset + (legs[i - 1] as TourLeg).stop + 1}: ${plan!.stops[(legs[i - 1] as TourLeg).stop]?.label ?? ''}`}
                    </T>
                  )}
                  <LegRow l={l} i={i} onPress={() => setShowSteps(false)} />
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Season recap: totals, best day, favourites, medals and a photo collage to share. */
function RecapScreen({ season, onBack, onOpen }: { season: string; onBack: () => void; onOpen: (id: number) => void }) {
  const t = useTheme();
  const [from, to] = seasonRange(season);
  const days = useMemo(() => allSummaries().filter((d) => d.start >= from && d.start < to).sort((a, b) => a.start - b.start), [from, to]);
  const tot = useMemo(() => seasonTotals(days)[0], [days]);
  const best = useMemo(() => days.reduce<DaySummary | null>((m, d) => (!m || d.stats.descent > m.stats.descent ? d : m), null), [days]);
  const pistes = useMemo(() => topPistesBetween(from, to, 3), [from, to]);
  const counts = useMemo(() => seasonCounts(from, to), [from, to]);
  const notes = useMemo(() => summarizeNotes(days.map((d) => ({ id: d.id, note: getNote(d.id) }))), [days]);
  const peak = useMemo(() => {
    const max = (f: (d: DaySummary) => number) => days.reduce<DaySummary | null>((m, d) => (!m || f(d) > f(m) ? d : m), null);
    return {
      speed: max((d) => d.stats.maxSpeed),
      longest: max((d) => d.stats.longestRun),
      drop: max((d) => d.stats.biggestDrop),
      lifts: days.reduce((n, d) => n + d.stats.lifts, 0),
      liftUp: days.reduce((n, d) => n + d.stats.ascentByLift, 0),
    };
  }, [days]);
  const medals = useMemo(() => {
    try {
      return medalsNow().filter((m) => m.earned && m.earned.t >= from && m.earned.t < to);
    } catch {
      return [];
    }
  }, [from, to]);
  const trips = useMemo(() => currentTrips().filter((tr) => tr.days.some((d) => d.start >= from && d.start < to)), [from, to]);
  const [hut, setHut] = useState<ReturnType<typeof favouriteHut> | 'busy'>('busy');
  const [photos, setPhotos] = useState<string[] | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<any>(null);
  const [sharing, setSharing] = useState(false);

  // favourite hut: breaks of every day, one day per tick so the screen stays smooth
  useEffect(() => {
    let stop = false;
    const all: { start: number; end: number; hut: { name: string } | null }[] = [];
    let i = 0;
    const step = () => {
      if (stop) return;
      if (i >= days.length) return setHut(favouriteHut(all));
      try {
        const { full } = loadDay(days[i].id);
        const p = full.points[0];
        const region = p ? regionAt(p) : null;
        all.push(...findBreaks(full, region?.huts ?? []));
      } catch {
        // skip a broken day
      }
      i++;
      setTimeout(step, 0);
    };
    setTimeout(step, 50);
    return () => {
      stop = true;
    };
  }, [days]);

  // photos you added to your ski days; otherwise you pick some for the collage yourself
  useEffect(() => {
    const perDay = days.map((d) => storedPhotos(d.id).map((x) => ({ uri: x.uri, t: x.t }))).filter((x) => x.length);
    if (perDay.length) setPhotos(pickCollage(perDay, 12).map((x) => x.uri));
  }, [days]);
  const choosePhotos = async () => {
    const res = await pickPhotos(12).catch(() => []);
    if (res.length) setPhotos(res.map((x) => x.uri));
  };

  const share = async () => {
    setSharing(true);
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Deel je seizoen' });
    } catch (e) {
      Alert.alert('Delen mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setSharing(false);
    }
  };

  if (!tot) return <ScreenHeader title={`Seizoen ${season}`} onBack={onBack} />;
  const list = Array.isArray(photos) ? photos : [];
  const W = 360;
  const cell = (W - 24 - 8) / 3;
  const cols = list.length >= 9 ? 3 : list.length >= 4 ? 2 : list.length;
  const cellW = cols ? (W - 24 - 4 * (cols - 1)) / cols : cell;
  const hutName = hut && hut !== 'busy' ? hut.name : null;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <ScreenHeader title={`Seizoen ${season}`} onBack={onBack} />

      {/* the shareable card */}
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <View ref={ref} collapsable={false} style={{ width: W, backgroundColor: '#0B1117', borderRadius: 18, padding: 12, overflow: 'hidden' }}>
          <Sx k="semibold" style={{ color: '#7FD3F7', fontSize: 11, letterSpacing: 2 }}>SKI TRACKER · SEIZOEN</Sx>
          <Sx k="display" style={{ color: '#FFFFFF', fontSize: 34, marginTop: 2 }}>{season}</Sx>
          <View style={{ flexDirection: 'row', marginTop: 8, marginBottom: 12 }}>
            {(
              [
                [String(tot.days), 'skidagen'],
                [int(tot.descent), 'hoogtemeters'],
                [nl1(tot.skiDistance / 1000), 'km geskied'],
                [kmhNum(tot.maxSpeed), 'km/u top'],
              ] as const
            ).map(([v, l]) => (
              <View key={l} style={{ flex: 1 }}>
                <Sx k="display" style={{ color: '#FFFFFF', fontSize: 19 }} numberOfLines={1}>
                  {v}
                </Sx>
                <Sx k="medium" style={{ color: '#9FB3C2', fontSize: 11 }}>{l}</Sx>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', marginBottom: 12 }}>
            {(
              [
                [String(tot.runs), 'afdalingen'],
                [String(counts.pistes), 'pistes'],
                [String(peak.lifts), 'liftritten'],
                [hm(tot.runTime), 'u op de piste'],
              ] as const
            ).map(([v, l]) => (
              <View key={l} style={{ flex: 1 }}>
                <Sx k="display" style={{ color: '#FFFFFF', fontSize: 19 }} numberOfLines={1}>
                  {v}
                </Sx>
                <Sx k="medium" style={{ color: '#9FB3C2', fontSize: 11 }}>{l}</Sx>
              </View>
            ))}
          </View>
          {list.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {list.slice(0, cols === 3 ? Math.min(12, Math.floor(list.length / 3) * 3) : cols === 2 ? Math.min(8, Math.floor(list.length / 2) * 2) : list.length).map((u, i) => (
                <Image key={u + i} source={{ uri: u }} style={{ width: cellW, height: cellW, borderRadius: 6, backgroundColor: '#1B2630' }} resizeMode="cover" />
              ))}
            </View>
          )}
          <View style={{ marginTop: 12, gap: 2 }}>
            {pistes[0] && <Sx style={{ color: '#DDE7EE', fontSize: 12 }}>{`⭐ Favoriete piste: ${pistes[0].name} (${pistes[0].n}×)`}</Sx>}
            {hutName && <Sx style={{ color: '#DDE7EE', fontSize: 12 }}>{`🍽️ Favoriete hut: ${hutName}`}</Sx>}
            {best && <Sx style={{ color: '#DDE7EE', fontSize: 12 }}>{`🏆 Beste dag: ${shortDate(best.start)} · ${int(best.stats.descent)} m`}</Sx>}
            {medals.length > 0 && <Sx style={{ color: '#DDE7EE', fontSize: 12 }}>{`${medals.map((m) => m.emoji).join(' ')}`}</Sx>}
          </View>
        </View>
      </View>

      <View style={{ marginTop: 12 }}>
        <Btn title={photos?.length ? "Andere foto's voor de collage" : "Foto's kiezen voor de collage"} kind="secondary" onPress={choosePhotos} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Btn title={sharing ? 'Bezig…' : 'Deel seizoensoverzicht'} onPress={share} disabled={sharing} />
      </View>

      <SectionTitle>Je seizoen in cijfers</SectionTitle>
      <Card>
        {(
          [
            ['Skidagen', String(tot.days), null],
            ['Afdalingen', String(tot.runs), null],
            ['Verschillende pistes', String(counts.pistes), ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme']
              .filter((k) => counts.byDiff[k])
              .map((k) => `${counts.byDiff[k]} ${DIFF_WORD[k as Difficulty] ?? k}`)
              .join(' · ') || null],
            ['Liftritten', `${peak.lifts}`, `${counts.lifts} verschillende liften`],
            ['Hoogtemeters omlaag', `${int(tot.descent)} m`, `${int(peak.liftUp)} m omhoog met de lift`],
            ['Afstand geskied', `${nl1(tot.skiDistance / 1000)} km`, `${nl1(tot.totalDistance / 1000)} km in totaal`],
            ['Hoogste snelheid', `${kmhNum(tot.maxSpeed)} km/u`, peak.speed ? shortDate(peak.speed.start) : null],
            ['Langste afdaling', peak.longest ? `${nl1(peak.longest.stats.longestRun / 1000)} km` : '–', peak.longest ? shortDate(peak.longest.start) : null],
            ['Grootste drop', peak.drop ? `${int(peak.drop.stats.biggestDrop)} m` : '–', peak.drop ? shortDate(peak.drop.start) : null],
            ['Op de piste', `${hm(tot.runTime)} u`, `${Math.round(tot.liftWait / 60)} min in de rij`],
          ] as [string, string, string | null][]
        ).map(([label, value, sub], i) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
            <View style={{ flex: 1 }}>
              <T size={14}>{label}</T>
              {sub && (
                <T size={12} color={t.c.muted}>
                  {sub}
                </T>
              )}
            </View>
            <T kind="display" size={18}>
              {value}
            </T>
          </View>
        ))}
      </Card>

      {notes.rated + notes.snow.length + notes.buddies.length > 0 && (
        <>
          <SectionTitle>Jouw notities</SectionTitle>
          <Card>
            {notes.rated > 0 && (
              <View style={{ paddingVertical: 8 }}>
                <T size={12} color={t.c.muted}>{`Gemiddeld (${notes.rated} ${notes.rated === 1 ? 'dag' : 'dagen'} beoordeeld)`}</T>
                <T kind="semibold" size={16}>{`${'★'.repeat(Math.round(notes.avg))}${'☆'.repeat(5 - Math.round(notes.avg))} ${nl1(notes.avg)}`}</T>
              </View>
            )}
            {notes.best && (
              <Pressable onPress={() => onOpen(notes.best!.id)} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
                <T size={12} color={t.c.muted}>Mooiste dag volgens jou</T>
                <T kind="semibold" size={16}>{`${shortDate(getSession(notes.best.id)?.start ?? 0)} · ${'★'.repeat(notes.best.stars)}`}</T>
              </Pressable>
            )}
            {notes.snow.length > 0 && (
              <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
                <T size={12} color={t.c.muted}>Sneeuw</T>
                <T kind="semibold" size={16}>{notes.snow.map(([w, k]) => `${w} ${k}×`).join(' · ')}</T>
              </View>
            )}
            {notes.buddies.length > 0 && (
              <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
                <T size={12} color={t.c.muted}>Vaakst mee</T>
                <T kind="semibold" size={16}>{notes.buddies.slice(0, 4).map(([w, k]) => `${w} ${k}×`).join(' · ')}</T>
              </View>
            )}
          </Card>
        </>
      )}

      <SectionTitle>Hoogtepunten</SectionTitle>
      <Card>
        {best && (
          <Pressable onPress={() => onOpen(best.id)} style={{ paddingVertical: 8 }}>
            <T size={12} color={t.c.muted}>Beste dag</T>
            <T kind="semibold" size={16}>{`${shortDate(best.start)} · ${int(best.stats.descent)} m · ${best.stats.runs} afdalingen`}</T>
          </Pressable>
        )}
        <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
          <T size={12} color={t.c.muted}>Favoriete hut</T>
          <T kind="semibold" size={16}>
            {hut === 'busy' ? 'Even rekenen…' : hut ? `${hut.name} · ${hut.visits}× · ${Math.round(hut.minutes)} min` : 'Geen hut herkend'}
          </T>
        </View>
        <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
          <T size={12} color={t.c.muted}>Vaakst gereden</T>
          {pistes.length === 0 && <T kind="semibold" size={16}>Nog geen pistes herkend</T>}
          {pistes.map((p) => (
            <View key={p.piste_key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <DiffDot diff={p.diff as Difficulty | null} />
              <T kind="semibold" size={16} style={{ flex: 1 }} numberOfLines={2}>
                {p.name}
              </T>
              <T size={14} color={t.c.muted}>{`${p.n}×`}</T>
            </View>
          ))}
        </View>
        <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
          <T size={12} color={t.c.muted}>Totaal</T>
          <T kind="semibold" size={16}>{`${tot.runs} afdalingen · ${hm(tot.runTime)} u op de piste · ${Math.round(tot.liftWait / 60)} min in de rij`}</T>
        </View>
        {trips.length > 0 && (
          <View style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: t.c.divider }}>
            <T size={12} color={t.c.muted}>Vakanties</T>
            {trips.map((tr) => (
              <T key={tr.key} kind="semibold" size={16}>{`${tripTitle(tr)} · ${int(tr.stats.descent)} m`}</T>
            ))}
          </View>
        )}
      </Card>

      {medals.length > 0 && (
        <>
          <SectionTitle>{`Medailles dit seizoen (${medals.length})`}</SectionTitle>
          <MedalGrid medals={medals} onOpen={onOpen} />
        </>
      )}
    </ScrollView>
  );
}

type FitTab = 'schema' | 'oefeningen' | 'logboek';
const SESSION_LOG = /^sess:/;

function FitScreen({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<FitTab>('schema');
  const [log, setLog] = useState(() => loadLog());
  const [plan, setPlan] = useState(() => loadPlan());
  const [pick, setPick] = useState(12);
  const [look, setLook] = useState<'ski' | 'stick'>(() => (getSetting('fitLook') === 'stick' ? 'stick' : 'ski'));
  const [open, setOpen] = useState<string | null>(null);
  const [viewWeek, setViewWeek] = useState<number | null>(null);
  const [run, setRun] = useState<{ s: PlannedSession; i: number } | null>(null);
  const today = ymd(Date.now());
  const doneToday = new Set(log.find((e) => e.d === today)?.ids ?? []);
  const stats = useMemo(() => weekStats(log, Date.now()), [log]);
  const thisWeek = stats.weeks[stats.weeks.length - 1]?.days ?? 0;
  const done = useMemo(() => doneIds(log), [log]);
  const weeks = useMemo(() => (plan ? planWeeks(plan) : []), [plan]);
  const next = plan ? nextSession(plan, Date.now(), done) : null;
  const curWeek = plan ? weekIndex(plan, Date.now()) : 0;
  const shownWeek = weeks[viewWeek ?? curWeek];
  const totalSessions = weeks.reduce((n, w) => n + w.sessions.length, 0);
  const doneSessions = weeks.reduce((n, w) => n + w.sessions.filter((x) => done.has(x.id)).length, 0);
  const fig = Math.min(width - 40, 320);
  const dayText = (ms: number) => new Date(ms).toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'short' });
  const mark = (id: string) => {
    haptic.select();
    setLog(toggleExercise(id, today));
  };

  if (run) {
    const ex = EXERCISES.find((e) => e.id === run.s.ex[run.i]);
    const last = run.i === run.s.ex.length - 1;
    return (
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconButton onPress={() => setRun(null)} label="Terug">
            <BackIcon color={t.c.text} />
          </IconButton>
          <T kind="heading" size={20} numberOfLines={2} style={{ flex: 1 }}>
            {bi(run.s.title)}
          </T>
        </View>
        <T color={t.c.muted} style={{ marginTop: 12 }}>
          {`Oefening ${run.i + 1} van ${run.s.ex.length}`}
        </T>
        {ex && (
          <View style={{ marginTop: 8 }}>
            <ExerciseFigure id={ex.id} width={fig} look={look} />
            <T kind="heading" size={22} style={{ marginTop: 8 }}>
              {bi(ex.name)}
            </T>
            <T kind="semibold" color={t.c.accent} style={{ marginTop: 2 }}>
              {bi(ex.dose)}
            </T>
            <T style={{ marginTop: 10 }}>{bi(ex.how)}</T>
            <T color={t.c.muted} size={13} style={{ marginTop: 6 }}>
              {bi(ex.why)}
            </T>
            <T color={t.c.muted} size={13} style={{ marginTop: 10 }}>
              Rust ongeveer 60 seconden tussen de sets. Stop bij pijn in een gewricht.
            </T>
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          {run.i > 0 && <Btn title="Vorige" kind="secondary" flex onPress={() => setRun({ ...run, i: run.i - 1 })} />}
          {!last && <Btn title="Volgende" flex onPress={() => setRun({ ...run, i: run.i + 1 })} />}
          {last && (
            <Btn
              title="Training afronden"
              flex
              onPress={() => {
                haptic.success();
                setLog(finishSession(run.s.id, run.s.ex));
                setRun(null);
              }}
            />
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton onPress={onBack} label="Terug">
          <BackIcon color={t.c.text} />
        </IconButton>
        <T kind="heading" size={24}>
          {label(t, 'Fit blijven')}
        </T>
      </View>
      <T color={t.c.muted} style={{ marginTop: 6 }}>
        Oefeningen om buiten het seizoen op niveau te blijven voor skiën en snowboarden. Bij klachten of twijfel: overleg met een fysiotherapeut of sportarts.
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        <T color={t.c.muted} size={13}>
          Figuur:
        </T>
        {([['ski', 'Skikleding'], ['stick', 'Stokman']] as const).map(([k, name]) => (
          <Chip
            key={k}
            on={look === k}
            title={name}
            onPress={() => {
              setSetting('fitLook', k);
              setLook(k);
            }}
          />
        ))}
      </View>
      <View style={{ marginTop: 8 }}>
        <TabBar
          tabs={[
            ['schema', 'Schema'],
            ['oefeningen', 'Oefeningen'],
            ['logboek', 'Logboek'],
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'schema' && !plan && (
        <View>
          <SectionTitle>Hoeveel weken heb je nog tot je reis?</SectionTitle>
          <T color={t.c.muted} style={{ marginBottom: 10 }}>
            Het schema loopt van vandaag tot je vertrek en bouwt op: eerst basis, dan opbouw, de laatste twee weken onderhoud. Bij elke training zie je een animatie van de oefening.
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {WEEK_CHOICES.map((n) => (
              <Chip key={n} on={pick === n} title={`${n} weken`} onPress={() => setPick(n)} />
            ))}
          </View>
          <View style={{ marginTop: 16 }}>
            <Btn
              title="Maak mijn schema"
              onPress={() => {
                const p = { start: Date.now(), weeks: pick };
                savePlan(p);
                setPlan(p);
                setViewWeek(null);
              }}
            />
          </View>
        </View>
      )}

      {tab === 'schema' && plan && (
        <View>
          <Card style={{ marginTop: 8 }}>
            <T kind="semibold">{`Week ${curWeek + 1} van ${plan.weeks} · ${bi(PHASES.find((p) => p.id === weeks[curWeek]?.phase)?.name ?? { nl: '', en: '' })}`}</T>
            <T color={t.c.muted} size={13} style={{ marginTop: 2 }}>
              {`Vertrek rond ${new Date(tripDate(plan)).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'long' })} · ${doneSessions} van ${totalSessions} trainingen gedaan`}
            </T>
            {weeks[curWeek] && (
              <T color={t.c.muted} size={13} style={{ marginTop: 6 }}>
                {bi(weeks[curWeek].note)}
              </T>
            )}
          </Card>

          {next ? (
            <Card style={{ marginTop: 12 }}>
              <T size={12} color={t.c.muted}>
                {next.today ? 'Vandaag' : 'Volgende training'}
              </T>
              <T kind="heading" size={20} style={{ marginTop: 2 }}>
                {bi(next.session.title)}
              </T>
              <T color={t.c.muted} size={13} style={{ marginTop: 2 }}>
                {`${next.today ? '' : dayText(next.session.date) + ' · '}${next.session.min} min · ${next.session.ex.length} oefeningen`}
              </T>
              <View style={{ marginTop: 12 }}>
                <Btn title="Start training" onPress={() => setRun({ s: next.session, i: 0 })} />
              </View>
            </Card>
          ) : (
            <Card style={{ marginTop: 12 }}>
              <T>Het schema is afgelopen. Veel plezier op de piste!</T>
            </Card>
          )}

          <SectionTitle>{shownWeek ? `Week ${shownWeek.w + 1}` : 'Schema'}</SectionTitle>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <Btn title="‹ Vorige week" kind="secondary" height={40} flex onPress={() => setViewWeek(Math.max(0, (viewWeek ?? curWeek) - 1))} />
            <Btn title="Volgende week ›" kind="secondary" height={40} flex onPress={() => setViewWeek(Math.min(plan.weeks - 1, (viewWeek ?? curWeek) + 1))} />
          </View>
          {shownWeek?.sessions.length === 0 && <T color={t.c.muted}>Geen trainingen meer in deze week.</T>}
          {shownWeek?.sessions.map((s) => {
            const d = done.has(s.id);
            return (
              <Pressable key={s.id} accessibilityRole="button" onPress={() => setRun({ s, i: 0 })}>
                <Card style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <T size={20} color={d ? t.c.accent : t.c.muted}>
                    {d ? '✓' : '○'}
                  </T>
                  <View style={{ flex: 1 }}>
                    <T kind="semibold">{bi(s.title)}</T>
                    <T color={t.c.muted} size={13}>
                      {`${dayText(s.date)} · ${s.min} min`}
                    </T>
                  </View>
                </Card>
              </Pressable>
            );
          })}
          <T color={t.c.muted} size={13} style={{ marginTop: 8 }}>
            Bouw rustig op: pijn in het gewricht is een stopsignaal, spierpijn is normaal. Mis je een training, sla hem dan over en ga door met de volgende.
          </T>
          <View style={{ marginTop: 16 }}>
            <Btn
              title="Schema opnieuw instellen"
              kind="secondary"
              onPress={() =>
                Alert.alert(tx('Schema wissen?'), tx('Je logboek blijft bewaard.'), [
                  { text: tx('Annuleren'), style: 'cancel' },
                  {
                    text: tx('Wissen'),
                    style: 'destructive',
                    onPress: () => {
                      clearPlan();
                      setPlan(null);
                    },
                  },
                ])
              }
            />
          </View>
        </View>
      )}

      {tab === 'oefeningen' &&
        GROUPS.map((g) => (
          <View key={g.id}>
            <SectionTitle>{`${g.emoji} ${bi(g.name)}`}</SectionTitle>
            <T color={t.c.muted} size={13} style={{ marginBottom: 8 }}>
              {bi(g.intro)}
            </T>
            {EXERCISES.filter((e) => e.group === g.id).map((e) => {
              const on = open === e.id;
              const done1 = doneToday.has(e.id);
              return (
                <Card key={e.id} style={{ marginBottom: 8 }}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : e.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <T kind="semibold">{bi(e.name)}</T>
                      <T color={t.c.muted} size={13}>
                        {bi(e.dose)}
                      </T>
                    </View>
                    <T color={t.c.muted}>{on ? '▲' : '▼'}</T>
                  </Pressable>
                  {on && (
                    <View style={{ marginTop: 10, gap: 8 }}>
                      <ExerciseFigure id={e.id} width={Math.min(width - 72, 280)} look={look} />
                      <T>{bi(e.how)}</T>
                      <T color={t.c.muted} size={13}>
                        {bi(e.why)}
                      </T>
                      <Btn title={done1 ? '✓ Vandaag gedaan' : 'Vandaag gedaan'} kind={done1 ? 'secondary' : 'primary'} height={44} onPress={() => mark(e.id)} />
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
        ))}

      {tab === 'logboek' && (
        <View>
          <SectionTitle>Deze week</SectionTitle>
          <Card>
            <T kind="heading" size={28}>
              {thisWeek === 1 ? '1 trainingsdag' : `${thisWeek} trainingsdagen`}
            </T>
            <T color={t.c.muted} style={{ marginTop: 4 }}>
              {stats.streak > 0 ? (stats.streak === 1 ? '1 week op rij met minstens 2 trainingsdagen' : `${stats.streak} weken op rij met minstens 2 trainingsdagen`) : 'Streef naar minstens 2 trainingsdagen per week.'}
            </T>
          </Card>
          <SectionTitle>Laatste 8 weken</SectionTitle>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 6 }}>
              {stats.weeks.map((w) => (
                <View key={w.start} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                  <T size={11} color={t.c.muted}>
                    {String(w.days)}
                  </T>
                  <View style={{ width: '100%', height: Math.max(3, (w.days / Math.max(3, ...stats.weeks.map((x) => x.days))) * 60), borderRadius: 4, backgroundColor: w.days >= 2 ? t.c.primary : t.c.divider }} />
                </View>
              ))}
            </View>
          </Card>
          <SectionTitle>Recent</SectionTitle>
          {log.length === 0 && <T color={t.c.muted}>Nog niets gelogd. Rond een training af of tik bij een oefening op "Vandaag gedaan".</T>}
          {[...log].reverse().slice(0, 14).map((e) => (
            <View key={e.d} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.c.divider }}>
              <T kind="semibold">{new Date(`${e.d}T12:00:00`).toLocaleDateString(LOCALE(), { weekday: 'short', day: 'numeric', month: 'short' })}</T>
              <T color={t.c.muted} size={13}>
                {e.ids.filter((id) => !SESSION_LOG.test(id)).map((id) => bi(EXERCISES.find((x) => x.id === id)?.name ?? { nl: id, en: id })).join(' · ')}
              </T>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function SeasonScreen({
  initialTab,
  onBack,
  onOpen,
  onCollect,
  onTrip,
  onRecap,
}: {
  initialTab: SeasonTab;
  onBack: () => void;
  onOpen: (id: number) => void;
  onCollect: (key: string) => void;
  onTrip: (key: string) => void;
  onRecap: (season: string) => void;
}) {
  const t = useTheme();
  const [tab, setTab] = useState<SeasonTab>(initialTab);
  const days = useMemo(() => allSummaries(), []);
  const medals = useMemo(() => {
    try {
      return medalsNow();
    } catch {
      return [];
    }
  }, []);
  const trips = useMemo(() => currentTrips(), []);
  const regionsList = useMemo(() => collectionRegions(), []);
  const waits = useMemo(() => liftWaits(liftRides()).slice(0, 12), []);
  const totals = useMemo(() => seasonTotals(days), [days]);
  const recs = useMemo(() => records(days), [days]);
  const current = totals.find((x) => x.season === seasonOf(Date.now())) ?? totals[0];
  const favourites = useMemo(() => topPistes(8), []);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton onPress={onBack} label="Terug">
          <BackIcon color={t.c.text} />
        </IconButton>
        <T kind="heading" size={24}>
          {label(t, 'Seizoen en records')}
        </T>
      </View>

      {days.length === 0 && (
        <T color={t.c.muted} style={{ marginTop: 16 }}>
          Nog geen afgesloten skidagen. Na je eerste dag verschijnen hier je totalen en records.
        </T>
      )}

      <View style={{ marginTop: 8 }}>
        <TabBar
          tabs={[
            ['cijfers', 'Cijfers'],
            ['gebieden', 'Gebieden'],
            ['medailles', 'Medailles'],
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'cijfers' && current && (
        <>
          <SectionTitle>{`Seizoen ${current.season}`}</SectionTitle>
          <StatGrid
            columns={3}
            items={[
              [String(current.days), undefined, 'Skidagen'],
              [String(current.runs), undefined, 'Afdalingen'],
              [int(current.descent), 'm', 'Hoogtemeters'],
              [nl1(current.skiDistance / 1000), 'km', 'Geskied'],
              [hm(current.runTime), 'u', 'Op de piste'],
              [kmhNum(current.maxSpeed), 'km/u', 'Topsnelheid'],
              [int(current.descent / Math.max(1, current.days)), 'm', 'Gem. per dag'],
              [String(Math.round(current.liftWait / 60)), 'min', 'In de rij'],
              [nl1(current.totalDistance / 1000), 'km', 'Totaal'],
            ]}
          />
          <T size={14} color={t.c.muted} style={{ marginTop: 8 }}>
            {`≈ ${int(current.metHours * weightKg())} kcal verbrand dit seizoen (schatting)`}
          </T>
          {(() => {
            const c = countBySport(listSessions().filter((x) => x.end != null && seasonOf(x.start) === current.season));
            return c.snowboard > 0 ? (
              <T size={14} color={t.c.muted} style={{ marginTop: 4 }}>
                {`${SPORT_EMOJI.ski} ${c.ski} ${c.ski === 1 ? 'skidag' : 'skidagen'} · ${SPORT_EMOJI.snowboard} ${c.snowboard} ${c.snowboard === 1 ? 'snowboarddag' : 'snowboarddagen'}`}
              </T>
            ) : null;
          })()}
        </>
      )}

      {tab === 'cijfers' && current && (() => {
        const last = Math.max(...days.filter((d) => seasonOf(d.start) === current.season).map((d) => d.end ?? d.start));
        const over = seasonOver(last);
        return (
          <Pressable onPress={() => onRecap(current.season)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, marginTop: 16 })}>
            <View
              style={{
                borderRadius: t.radius,
                padding: 16,
                backgroundColor: over ? t.c.primary : t.c.surface,
                borderWidth: over ? 0 : Math.max(1, t.borderWidth),
                borderColor: t.c.divider,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <T size={30}>{over ? '🎉' : '🖼️'}</T>
              <View style={{ flex: 1 }}>
                <T kind="heading" size={18} color={over ? t.c.onPrimary : t.c.text}>
                  {over ? 'Je seizoen zit erop!' : 'Seizoensoverzicht'}
                </T>
                <T size={12} color={over ? t.c.onPrimary : t.c.muted}>
                  Samenvatting met fotocollage om te delen
                </T>
              </View>
              <ChevronIcon color={over ? t.c.onPrimary : t.c.muted} />
            </View>
          </Pressable>
        );
      })()}

      {tab === 'medailles' && medals.length === 0 && <T color={t.c.muted}>Nog geen medailles. Na je eerste skidag verschijnen ze hier.</T>}
      {tab === 'medailles' && medals.length > 0 && days.length > 0 && (
        <>
          <SectionTitle>{`Medailles · ${medals.filter((m) => m.earned).length}/${medals.length}`}</SectionTitle>
          <MedalGrid medals={medals} onOpen={onOpen} />
        </>
      )}

      {tab === 'gebieden' && trips.length === 0 && regionsList.length === 0 && (
        <T color={t.c.muted}>Nog geen gebieden. Na je eerste skidag met internet verschijnen hier je skigebieden, vakanties en je voortgang per piste.</T>
      )}
      {tab === 'gebieden' && trips.length > 0 && <SectionTitle>Vakanties</SectionTitle>}
      {(tab === 'gebieden' ? trips : []).map((tr) => (
        <Pressable key={tr.key} onPress={() => onTrip(tr.key)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, marginBottom: 8 })}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T kind="semibold" size={16}>
                  {tripTitle(tr)}
                </T>
                <T size={12} color={t.c.muted}>
                  {`${tr.days.length} ${tr.days.length === 1 ? 'skidag' : 'skidagen'} · ${tr.stats.runs} afdalingen · ${nl1(tr.stats.skiDistance / 1000)} km`}
                </T>
              </View>
              <T kind="display" size={18} color={t.c.accent}>
                {`${int(tr.stats.descent)} m`}
              </T>
              <ChevronIcon color={t.c.muted} />
            </View>
          </Card>
        </Pressable>
      ))}

      {tab === 'gebieden' && regionsList.length > 0 && <SectionTitle>Pistes en uitdagingen per gebied</SectionTitle>}
      {(tab === 'gebieden' ? regionsList : []).map((r) => (
        <Pressable key={r.region.key} onPress={() => onCollect(r.region.key)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, marginBottom: 8 })}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T kind="semibold" size={16} numberOfLines={2}>
                  {`${regionTier(r.stats.done, r.stats.total).emoji ?? ''} ${r.name}`.trim()}
                </T>
                <T size={12} color={t.c.muted}>
                  {`${r.stats.done} van ${r.stats.total} pistes · ${r.stats.liftsDone} van ${r.stats.lifts} liften`}
                </T>
                <ProgressBar value={r.stats.pct / 100} />
              </View>
              <T kind="display" size={20} color={t.c.accent}>
                {`${r.stats.pct}%`}
              </T>
              <ChevronIcon color={t.c.muted} />
            </View>
          </Card>
        </Pressable>
      ))}

      {tab === 'gebieden' && waits.length > 0 && (
        <>
          <SectionTitle>Wachttijd per lift</SectionTitle>
          <Card>
            {waits.map((w, i) => {
              const max = Math.max(...w.byHour.map((h) => h.avg), 60);
              return (
                <View key={w.key} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <T kind="semibold" size={14} style={{ flex: 1 }} numberOfLines={2}>
                      {w.name}
                    </T>
                    <T size={12} color={t.c.muted}>{`${w.n}× · gem. ${nl1(w.avg / 60)} min`}</T>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 34, marginTop: 4 }}>
                    {[8, 9, 10, 11, 12, 13, 14, 15, 16].map((h) => {
                      const x = w.byHour.find((b) => b.hour === h);
                      return (
                        <View key={h} style={{ flex: 1, alignItems: 'center' }}>
                          <View style={{ width: '80%', height: x ? Math.max(3, (x.avg / max) * 22) : 2, borderRadius: 2, backgroundColor: x ? (x.avg > 300 ? t.c.rec : t.c.accent) : t.c.divider }} />
                          <T size={12} color={t.c.muted}>
                            {h}
                          </T>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </Card>
          <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
            Gemiddelde wachttijd per uur waarin je instapte; rood is meer dan 5 min.
          </T>
        </>
      )}

      {tab === 'cijfers' && recs.length > 0 && <SectionTitle>Persoonlijke records</SectionTitle>}
      <View style={t.id === 'pistebord' ? { borderTopWidth: 3, borderColor: t.c.text } : { gap: 8 }}>
        {(tab === 'cijfers' ? recs : []).map((r) => {
          const row = (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T kind="semibold" size={16}>
                  {r.label}
                </T>
                <T size={12} color={t.c.muted}>
                  {shortDate(r.dayStart)}
                </T>
              </View>
              <T kind="display" size={20} color={t.c.accent}>
                {fmtRecord(r)}
              </T>
              <ChevronIcon color={t.c.muted} />
            </View>
          );
          return (
            <Pressable key={r.key} onPress={() => onOpen(r.dayId)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              {t.id === 'pistebord' ? (
                <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: t.c.divider }}>{row}</View>
              ) : (
                <Card>{row}</Card>
              )}
            </Pressable>
          );
        })}
      </View>

      {tab === 'cijfers' && favourites.length > 0 && (
        <>
          <SectionTitle>Meest gereden pistes</SectionTitle>
          <Card>
            {favourites.map((f, i) => (
              <View key={f.piste_key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
                <View style={{ flex: 1 }}>
                  <PisteLine p={{ key: f.piste_key, name: f.name, diff: f.diff as Difficulty | null, share: 1 }} size={16} />
                  <T size={12} color={t.c.muted} style={{ marginLeft: 18 }}>
                    {`${f.n}× · ${int(f.vertical)} m`}
                  </T>
                </View>
                <T kind="display" size={18}>
                  {kmhNum(f.best)}
                </T>
              </View>
            ))}
          </Card>
        </>
      )}

      {tab === 'cijfers' && totals.length > 1 && (
        <>
          <SectionTitle>Eerdere seizoenen</SectionTitle>
          {totals
            .filter((x) => x !== current)
            .map((x) => (
              <Card key={x.season} style={{ marginBottom: 8 }}>
                <T kind="semibold" size={16}>{`Seizoen ${x.season}`}</T>
                <T size={14} color={t.c.muted}>
                  {`${x.days} dagen · ${x.runs} afdalingen · ${int(x.descent)} m · ${nl1(x.skiDistance / 1000)} km · top ${kmhNum(x.maxSpeed)} km/u`}
                </T>
              </Card>
            ))}
        </>
      )}
    </ScrollView>
  );
}

/** Horizontal strip on the home screen: today/earlier days (swipe), then season & records. */
function DayStrip({
  sessions,
  shownId,
  activeId,
  onPick,
  onSeason,
  onTrip,
}: {
  sessions: Session[];
  shownId: number | null;
  activeId: number | null;
  onPick: (id: number) => void;
  onSeason: (tab?: SeasonTab) => void;
  onTrip: (key: string) => void;
}) {
  const t = useTheme();
  const { subs, empty } = useMemo(() => {
    const m = new Map<number, string>();
    const e = new Set<number>(); // finished days without a single run (false starts), left out of the strip
    for (const x of sessions) {
      if (x.end == null) continue; // the running day changes all the time
      try {
        const st = getSummary(x).stats;
        m.set(x.id, `${int(st.descent)} m · ${st.runs}×`);
        if (st.runs === 0) e.add(x.id);
      } catch {
        // leave empty
      }
    }
    return { subs: m, empty: e };
  }, [sessions]);
  // latest holiday with 2+ days (shown as a chip before "Seizoen", at the end of the strip)
  const trip = useMemo(() => {
    const tr = currentTrips()[0];
    return tr && tr.days.length >= 2 ? tr : null;
  }, [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  if (sessions.length === 0) return null;
  const chip = (on: boolean) => ({
    minHeight: 52,
    minWidth: 92,
    justifyContent: 'center' as const,
    paddingHorizontal: 16,
    borderRadius: t.upper ? 10 : 14,
    backgroundColor: on ? t.c.primary : t.c.surface,
    borderWidth: on ? 0 : Math.max(1, t.borderWidth),
    borderColor: on ? t.c.primary : t.borderWidth ? t.c.border : t.c.divider,
  });
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  const name = (x: Session) =>
    isToday(x.start)
      ? 'Vandaag'
      : new Date(x.start).toDateString() === yesterday
        ? 'Gisteren'
        : new Date(x.start).toLocaleDateString(LOCALE(), { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
      {sessions.filter((x) => !empty.has(x.id) || x.id === shownId || x.id === activeId).map((x) => {
        const on = x.id === shownId;
        const running = x.id === activeId;
        return (
          <Pressable key={x.id} onPress={() => onPick(x.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={({ pressed }) => [chip(on), { opacity: pressed ? 0.7 : 1 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {running && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.rec }} />}
              <T kind="semibold" size={14} color={on ? t.c.onPrimary : t.c.text} style={{ textTransform: t.upper ? 'uppercase' : 'none' }}>
                {sportOf(x) === 'snowboard' ? `${SPORT_EMOJI.snowboard} ` : ''}
                {name(x)}
              </T>
            </View>
            <T size={12} color={on ? t.c.onPrimary : t.c.muted} numberOfLines={1}>
              {running ? 'loopt nu' : subs.get(x.id) ?? (x.name || clock(x.start))}
            </T>
          </Pressable>
        );
      })}
      {trip && (
        <Pressable onPress={() => onTrip(trip.key)} accessibilityRole="button" style={({ pressed }) => [chip(false), { borderColor: t.c.accent, opacity: pressed ? 0.7 : 1 }]}>
          <T kind="semibold" size={14} color={t.c.accent} style={{ textTransform: t.upper ? 'uppercase' : 'none' }}>
            Vakantie
          </T>
          <T size={12} color={t.c.muted}>
            {`${trip.days.length} dagen · ${int(trip.stats.descent)} m`}
          </T>
        </Pressable>
      )}
      <Pressable onPress={() => onSeason()} accessibilityRole="button" style={({ pressed }) => [chip(false), { borderColor: t.c.accent, opacity: pressed ? 0.7 : 1 }]}>
        <T kind="semibold" size={14} color={t.c.accent} style={{ textTransform: t.upper ? 'uppercase' : 'none' }}>
          Seizoen
        </T>
        <T size={12} color={t.c.muted}>
          totalen en records
        </T>
      </Pressable>
    </ScrollView>
  );
}

function SettingSwitch({
  title,
  sub,
  keyName,
  def,
  onChange,
}: {
  title: string;
  sub: string;
  keyName: SettingKey;
  def: boolean;
  onChange?: (on: boolean) => void;
}) {
  const t = useTheme();
  const [on, setOn] = useState(() => settingOn(keyName, def));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <View style={{ flex: 1 }}>
        <T kind="semibold" size={16}>
          {title}
        </T>
        <T size={12} color={t.c.muted}>
          {sub}
        </T>
      </View>
      <Switch
        value={on}
        onValueChange={(v) => {
          setSetting(keyName, v ? '1' : '0');
          setOn(v);
          onChange?.(v);
        }}
        trackColor={{ true: t.c.accent, false: t.c.divider }}
        thumbColor={t.dark ? '#F2F6FA' : '#FFFFFF'}
        accessibilityLabel={title}
      />
    </View>
  );
}

function WeightSetting() {
  const t = useTheme();
  const [v, setV] = useState(() => String(weightKg()));
  const save = () => {
    const n = Math.round(Number(v.replace(',', '.')));
    if (n >= 30 && n <= 200) setSetting('weight', String(n));
    setV(String(weightKg()));
  };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T kind="semibold" size={16}>
            Gewicht
          </T>
          <T size={12} color={t.c.muted}>
            Alleen voor de calorie-schatting (MET-waarden). Blijft op je telefoon.
          </T>
        </View>
        <TextInput
          value={v}
          onChangeText={setV}
          onEndEditing={save}
          onSubmitEditing={save}
          keyboardType="numeric"
          maxLength={3}
          accessibilityLabel="Gewicht in kilo"
          style={{ width: 64, textAlign: 'right', backgroundColor: t.c.surface, color: t.c.text, borderRadius: 10, paddingHorizontal: 12, fontFamily: t.f.semibold, fontSize: 16, borderWidth: 1, borderColor: t.c.divider }}
        />
        <T size={14}>kg</T>
      </View>
    </Card>
  );
}

/** Auto-start, battery saver and barometer status. */
function RecordingSection() {
  const t = useTheme();
  const [areas] = useState(() => knownRegions().length);
  const [stations] = useState(() => {
    try {
      return stationList().length;
    } catch {
      return 0;
    }
  });
  const [geo, setGeo] = useState<string>('');
  const [baro, setBaro] = useState<boolean | null>(null);
  useEffect(() => {
    hasBarometer().then(setBaro);
    syncGeofences().then(setGeo).catch(() => setGeo('error'));
  }, []);
  const geoText =
    geo === 'no-permission'
      ? 'Nodig: locatietoestemming "Altijd toestaan" (Android-instellingen → Apps → SkiTracker → Locatie).'
      : geo === 'no-areas' || areas === 0
        ? 'Werkt vanaf je tweede dag in een gebied: na je eerste dag (met internet) kent de app het skigebied.'
        : geo === 'on'
          ? `Actief voor ${areas} ${areas === 1 ? 'skigebied' : 'skigebieden'} en ${stations} liftstations (start zodra je bij een dalstation komt of met de lift vertrekt).`
          : '';
  return (
    <Card>
      {!batteryAllowed() && (
        <View style={{ paddingBottom: 12, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: t.c.divider }}>
          <T kind="semibold" size={16}>
            Betrouwbaar opnemen
          </T>
          <T size={12} color={t.c.muted} style={{ marginBottom: 8 }}>
            Staat de batterij van SkiTracker op Onbeperkt? Dan kun je dit overslaan. Anders kan je telefoon de opname midden op de piste stoppen.
          </T>
          <Btn title="Sta altijd op achtergrond toe" height={44} onPress={() => requestUnrestricted().then((r) => r === 'error' && openBatteryList())} />
        </View>
      )}
      <SettingSwitch
        title="Automatisch starten"
        sub="Start de opname zelf tussen 7:00 en 16:00 als je bij een dalstation van een lift komt, of aankomt in een skigebied waar je eerder skiede (één keer per dag). Je krijgt een melding."
        keyName="autoStart"
        def
        onChange={() => syncGeofences().then(setGeo).catch(() => setGeo('error'))}
      />
      {geoText ? (
        <T size={12} color={geo === 'no-permission' ? t.c.rec : t.c.muted} style={{ marginBottom: 8 }}>
          {geoText}
        </T>
      ) : null}
      {geo === 'no-permission' && (
        <View style={{ marginBottom: 8 }}>
          <Btn title="Open Android-instellingen" kind="secondary" height={44} onPress={() => Linking.openSettings()} />
        </View>
      )}
      <View style={{ height: 1, backgroundColor: t.c.divider }} />
      <HotelSetting />
      <View style={{ height: 1, backgroundColor: t.c.divider }} />
      <SettingSwitch
        title="Accubesparing (test)"
        sub="GPS elke 5 s in de lift en elke 10 s bij stilstand, elke 2 s zodra je skiet. Zet zichzelf uit als Android de GPS niet actief houdt."
        keyName="gpsSaver"
        def={false}
      />
      <View style={{ height: 1, backgroundColor: t.c.divider }} />
      <View style={{ paddingVertical: 8 }}>
        <T kind="semibold" size={16}>
          Hoogte
        </T>
        <T size={12} color={t.c.muted}>
          {baro == null
            ? 'Barometer controleren…'
            : baro
              ? 'Barometer gevonden: hoogteverschillen komen uit de luchtdruk, de hoogte zelf uit GPS (boven zeeniveau).'
              : 'Geen barometer in deze telefoon: hoogte uit GPS, omgerekend naar meters boven zeeniveau.'}
        </T>
      </View>
    </Card>
  );
}

// --- Breaks / lunch on the day screen --------------------------------------------------
function BreaksCard({ breaks }: { breaks: ReturnType<typeof findBreaks> }) {
  const t = useTheme();
  return (
    <>
      <SectionTitle>Pauzes</SectionTitle>
      <Card>
        {breaks.map((b, i) => (
          <View key={b.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
            <T size={18}>{b.lunch ? '🍽️' : b.hut ? '☕' : '⏸️'}</T>
            <View style={{ flex: 1 }}>
              <T kind="semibold" size={14} numberOfLines={2}>
                {`${b.lunch ? 'Lunch' : 'Pauze'}${b.hut ? ` · ${b.hut.name}` : ''}`}
              </T>
              <T size={12} color={t.c.muted}>{`${clock(b.start)}–${clock(b.end)} · ${Math.round((b.end - b.start) / 60000)} min`}</T>
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}

// --- Photos of the day ---------------------------------------------------------------
type PhotoState = {
  status: 'off' | 'loading' | 'ok' | 'denied' | 'none';
  more: boolean;
  list: DayPhoto[];
  pins: [number, number][] | undefined;
  load: () => void;
  open: (i: number) => void;
  shown: number | null;
  close: () => void;
};

/** Photos you added to this day (system photo picker; no gallery permission). */
function useDayPhotos(id: number, full: Analysis, _active: boolean): PhotoState {
  const [status, setStatus] = useState<PhotoState['status']>('off');
  const [list, setList] = useState<DayPhoto[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const placed = placePhotos(storedPhotos(id), full.points);
    setList(placed);
    setStatus(placed.length ? 'ok' : rev > 0 ? 'none' : 'off');
  }, [id, full, rev]);
  const add = useCallback(async () => {
    try {
      const r = await addDayPhotos(id);
      if (r.noTime) Alert.alert("Foto's zonder tijd", `${r.noTime} foto('s) hebben geen opnametijd en zijn overgeslagen.`);
    } catch (e) {
      Alert.alert("Foto's toevoegen mislukt", e instanceof Error ? e.message : String(e));
    }
    setRev((x) => x + 1);
  }, [id]);
  const pins = useMemo(() => (list.length ? list.map((p) => [p.lat, p.lon] as [number, number]) : undefined), [list]);
  return { status, more: list.length > 0, list, pins, load: add, open: setShown, shown, close: () => setShown(null) };
}

function PhotoStrip({ state, numbers, segments }: { state: PhotoState; numbers: Map<number, number>; segments: Analysis['segments'] }) {
  const t = useTheme();
  const { status, list, shown } = state;
  const where = (p: DayPhoto) => {
    const sg = segments.find((s) => p.pointIndex >= s.start && p.pointIndex <= s.end);
    return sg ? `${sg.kind === 'run' ? 'Afdaling' : 'Lift'} ${numbers.get(sg.startTime) ?? ''}` : 'Pauze';
  };
  const cur = shown != null ? list[shown] : null;
  return (
    <View style={{ marginTop: 12 }}>
      {status === 'off' || status === 'denied' ? (
        <Btn title="Foto's van deze dag op de kaart zetten" kind="secondary" height={44} onPress={state.load} />
      ) : status === 'loading' ? (
        <T size={14} color={t.c.muted}>Foto's laden…</T>
      ) : status === 'none' ? (
        <>
          <T size={14} color={t.c.muted} style={{ marginBottom: 8 }}>Geen gekozen foto is van tijdens deze dag (binnen 3 minuten van je track).</T>
          <Btn title="Andere foto's kiezen" kind="secondary" height={44} onPress={state.load} />
        </>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {list.map((p, i) => (
            <Pressable key={p.id} onPress={() => state.open(i)}>
              <Image source={{ uri: p.uri }} style={{ width: 76, height: 76, borderRadius: 8, backgroundColor: t.c.surface }} />
              <T size={12} color={t.c.muted} style={{ textAlign: 'center' }}>
                {clock(p.t)}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {status === 'ok' && (
        <Pressable onPress={state.load} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <T size={14} color={t.c.accent} kind="semibold">Meer foto's toevoegen</T>
        </Pressable>
      )}
      <Modal visible={cur != null} transparent animationType="fade" onRequestClose={state.close}>
        <Pressable onPress={state.close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
          {cur && (
            <>
              <Image source={{ uri: cur.uri }} style={{ width: '100%', aspectRatio: cur.width && cur.height ? cur.width / cur.height : 0.75, maxHeight: '80%' }} resizeMode="contain" />
              <T size={14} color="#FFFFFF" style={{ textAlign: 'center', marginTop: 12 }}>
                {`${clock(cur.t)} · ${where(cur)}`}
              </T>
              <T size={12} color="#BBBBBB" style={{ textAlign: 'center', marginTop: 4 }}>
                Tik om te sluiten
              </T>
            </>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

// --- Day story: the day as a timeline ------------------------------------------------------
function DayStory({
  a,
  pisteFor,
  breaks,
  photos,
  onOpenRun,
}: {
  a: Analysis;
  pisteFor: (s: Analysis['segments'][number]) => { name: string; diff: string | null } | null;
  breaks: ReturnType<typeof findBreaks>;
  photos: PhotoState;
  onOpenRun: (segIndexInView: number) => void;
}) {
  const t = useTheme();
  const items = useMemo(() => buildStory(a, pisteFor, breaks, photos.list.map((p) => p.t)), [a, breaks, photos.list]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length)
    return (
      <T color={t.c.muted} style={{ marginTop: 16 }}>
        Nog niets te vertellen: deze dag heeft te weinig GPS-punten.
      </T>
    );
  const dot = (it: StoryItem) =>
    it.kind === 'run' ? (it.piste ? diffColor(t, it.piste.diff) : t.c.run) : it.kind === 'lift' ? t.c.lift : it.kind === 'break' ? t.c.accent : t.c.muted;
  const lineColor = (it: StoryItem) => (it.kind === 'run' ? dot(it) : t.c.divider);
  return (
    <View style={{ marginTop: 12 }}>
      {photos.status === 'off' && (
        <View style={{ marginBottom: 12 }}>
          <Btn title="Foto's van deze dag toevoegen" kind="secondary" height={44} onPress={photos.load} />
        </View>
      )}
      {items.map((it, i) => {
        const last = i === items.length - 1;
        const time = clock(it.t);
        let title = '';
        let sub = '';
        let emoji = '';
        if (it.kind === 'start') {
          title = 'Start';
          sub = it.alt != null ? `op ${int(it.alt)} m` : '';
          emoji = '▶';
        } else if (it.kind === 'end') {
          title = 'Einde van de dag';
          sub = `${it.runs} afdalingen · ${int(it.descent)} m omlaag`;
          emoji = '🏁';
        } else if (it.kind === 'lift') {
          title = it.piste?.name ?? `Lift ${it.n}`;
          sub = `↑ ${int(it.seg.vertical)} m · ${duration(it.seg.duration)}${it.wait != null && it.wait >= 60 ? ` · ${Math.round(it.wait / 60)} min in de rij` : ''}`;
          emoji = '🚡';
        } else if (it.kind === 'run') {
          title = it.piste?.name ?? `Afdaling ${it.n}`;
          sub = `↓ ${int(it.seg.vertical)} m · ${nl1(it.seg.distance / 1000)} km · top ${kmhNum(it.seg.maxSpeed)} km/u`;
          emoji = '⛷️';
        } else if (it.kind === 'break') {
          title = `${it.b.lunch ? 'Lunch' : 'Pauze'}${it.b.hut ? ` · ${it.b.hut.name}` : ''}`;
          sub = `${Math.round((it.b.end - it.b.start) / 60000)} min, tot ${clock(it.b.end)}`;
          emoji = it.b.lunch ? '🍽️' : '☕';
        }
        const body =
          it.kind === 'photo' ? (
            <Pressable onPress={() => photos.open(it.photo)}>
              <Image source={{ uri: photos.list[it.photo].uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius - 4, backgroundColor: t.c.surface }} />
            </Pressable>
          ) : (
            <Pressable disabled={it.kind !== 'run'} onPress={() => it.kind === 'run' && onOpenRun(it.index)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <T kind={it.kind === 'run' || it.kind === 'break' ? 'semibold' : 'medium'} size={it.kind === 'lift' ? 14 : 15}>
                  {`${emoji} ${title}`}
                </T>
                {it.kind === 'run' &&
                  it.badges.map((b) => (
                    <View key={b} style={{ backgroundColor: t.c.accent, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 }}>
                      <T size={12} kind="semibold" color={t.dark ? '#06222E' : '#FFFFFF'}>
                        {b}
                      </T>
                    </View>
                  ))}
              </View>
              {!!sub && (
                <T size={12} color={t.c.muted}>
                  {sub}
                </T>
              )}
            </Pressable>
          );
        return (
          <View key={`${it.kind}${it.t}${i}`} style={{ flexDirection: 'row', gap: 12 }}>
            <T size={12} color={t.c.muted} style={{ width: 40, textAlign: 'right', paddingTop: 2 }}>
              {it.kind === 'photo' ? '' : time}
            </T>
            <View style={{ width: 14, alignItems: 'center' }}>
              <View
                style={{
                  width: it.kind === 'run' ? 12 : 9,
                  height: it.kind === 'run' ? 12 : 9,
                  borderRadius: 6,
                  marginTop: 4,
                  backgroundColor: it.kind === 'photo' ? 'transparent' : dot(it),
                  borderWidth: it.kind === 'run' && it.piste && (it.piste.diff === 'advanced' || it.piste.diff === 'expert') ? 1.5 : 0,
                  borderColor: t.c.pisteBlackBorder,
                }}
              />
              {!last && <View style={{ flex: 1, width: it.kind === 'run' ? 3 : 2, backgroundColor: lineColor(it), marginTop: 2, borderRadius: 1 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: 16 }}>{body}</View>
          </View>
        );
      })}
      <PhotoViewer state={photos} />
    </View>
  );
}

/** Full-screen photo (shared by the map tab and the story). */
function PhotoViewer({ state }: { state: PhotoState }) {
  const cur = state.shown != null ? state.list[state.shown] : null;
  return (
    <Modal visible={cur != null} transparent animationType="fade" onRequestClose={state.close}>
      <Pressable onPress={state.close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
        {cur && (
          <>
            <Image source={{ uri: cur.uri }} style={{ width: '100%', aspectRatio: cur.width && cur.height ? cur.width / cur.height : 0.75, maxHeight: '80%' }} resizeMode="contain" />
            <Text style={{ color: '#FFFFFF', textAlign: 'center', marginTop: 12, fontSize: 14 }}>{tx(`${clock(cur.t)} · tik om te sluiten`)}</Text>
          </>
        )}
      </Pressable>
    </Modal>
  );
}

// --- Holidays and "pistes verzamelen" ---------------------------------------------
const currentTrips = (): Trip[] => groupTrips(allSummaries());

function medalsNow(): Medal[] {
  const best = collectionRegions().reduce((m, r) => Math.max(m, r.stats.pct), 0);
  const regions = collectionRegions().map((r) => ({ key: r.region.key, name: r.name, done: r.stats.done, total: r.stats.total }));
  return computeMedals(allSummaries(), pisteDays(), best, regions);
}
const seenMedals = (): string[] => JSON.parse(getSetting('medalsSeen') ?? '[]');
const markMedalsSeen = (m: Medal[]) => setSetting('medalsSeen', JSON.stringify(m.filter((x) => x.earned).map((x) => x.key)));

/** Pop-up with a little bounce when you earned new medals. */
function MedalCelebration({ medals, onClose }: { medals: Medal[]; onClose: () => void }) {
  const t = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!medals.length) return;
    v.setValue(0);
    haptic.success();
    Animated.spring(v, { toValue: 1, friction: 4, tension: 70, useNativeDriver: true }).start();
  }, [medals, v]);
  return (
    <Modal visible={medals.length > 0} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Animated.View
          style={{
            backgroundColor: t.c.surface,
            borderRadius: t.radius + 8,
            padding: 24,
            alignItems: 'center',
            width: '100%',
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            opacity: v,
          }}
        >
          <T kind="semibold" size={14} color={t.c.muted} style={{ letterSpacing: 1.5 }}>
            {medals.length === 1 ? 'NIEUWE MEDAILLE' : `${medals.length} NIEUWE MEDAILLES`}
          </T>
          {medals.map((m) => (
            <View key={m.key} style={{ alignItems: 'center', marginTop: 16 }}>
              <T size={56}>{m.emoji}</T>
              <T kind="heading" size={22} style={{ textAlign: 'center' }}>
                {m.title}
              </T>
              <T size={14} color={t.c.muted} style={{ textAlign: 'center' }}>
                {m.how}
              </T>
            </View>
          ))}
          <View style={{ marginTop: 18, alignSelf: 'stretch' }}>
            <Btn title="Top!" onPress={onClose} />
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function MedalGrid({ medals, onOpen }: { medals: Medal[]; onOpen: (dayId: number) => void }) {
  const t = useTheme();
  // two columns: titles and descriptions fit without being cut off
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {medals.map((m) => (
        <Pressable
          key={m.key}
          disabled={!m.earned}
          onPress={() => m.earned && onOpen(m.earned.dayId)}
          style={{
            width: '48.5%',
            minHeight: 128,
            borderRadius: t.radius,
            paddingVertical: 12,
            paddingHorizontal: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: m.earned ? t.c.surface : 'transparent',
            borderWidth: m.earned ? Math.max(1, t.borderWidth) : 1,
            borderColor: m.earned ? t.c.accent : t.c.divider,
            borderStyle: m.earned ? 'solid' : 'dashed',
          }}
        >
          <T size={32} style={{ opacity: m.earned ? 1 : 0.25 }}>
            {m.emoji}
          </T>
          <T kind="semibold" size={14} style={{ textAlign: 'center', marginTop: 4 }} color={m.earned ? t.c.text : t.c.muted}>
            {m.title}
          </T>
          <T size={12} color={t.c.muted} style={{ textAlign: 'center', marginTop: 2 }}>
            {m.how}
          </T>
          <T kind="semibold" size={12} color={m.earned ? t.c.accent : t.c.muted} style={{ textAlign: 'center', marginTop: 4 }}>
            {m.earned ? `✓ ${shortDate(m.earned.t)}` : m.progress ?? ''}
          </T>
          {m.earned && m.progress ? (
            <T size={12} color={t.c.muted} style={{ textAlign: 'center', marginTop: 2 }}>
              {m.progress}
            </T>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

// Regions are rebuilt from the stored areas; cached because the home screen asks every few seconds.
let regionCache: Region[] | null = null;
const regions = () => (regionCache ??= buildRegions(allAreas()).filter((r) => r.pistes.length > 0));
const resetRegions = () => {
  regionCache = null;
};
/** Challenges in every ski area you skied; celebrates the ones completed since last time. */
function checkChallenges(): Challenge[] {
  try {
    const runs = doneCounts('run');
    const lifts = doneCounts('lift');
    const all = regions()
      .filter((r) => r.pistes.some((p) => runs.has(p.key)))
      .flatMap((r) => challengesFor(r.key, regionName(r, runs), regionStats(r, runs, lifts)));
    const seen = new Set<string>(JSON.parse(getSetting('challengesSeen') ?? '[]') as string[]);
    const fresh = newlyComplete(all, seen);
    // first run ever: mark what is already complete as seen, without a party for old days
    const first = getSetting('challengesSeen') == null;
    for (const c of all) if (c.complete) seen.add(c.id);
    setSetting('challengesSeen', JSON.stringify([...seen]));
    return first ? [] : fresh;
  } catch {
    return [];
  }
}

/** Sets up navigation from where you are to your hotel. Returns false when no hotel or no pistes there. */
function hotelTour(): boolean {
  let h: { lat: number; lon: number } | null = null;
  try {
    h = JSON.parse(getSetting('hotel') ?? 'null');
  } catch {
    h = null;
  }
  if (!h) {
    Alert.alert('Geen hotel ingesteld', 'Stel je hotel in bij Instellingen → Opnemen → Hotel.');
    return false;
  }
  const r = regionAt(h);
  if (!r) {
    Alert.alert('Geen pistes rond je hotel', 'Download eerst de pistes van dit skigebied (pistekaart of Instellingen → Pistes offline).');
    return false;
  }
  const tour: Tour = {
    id: newTourId(),
    name: 'Naar mijn hotel',
    region: r.key,
    level: (getSetting('routeLevel') as RouteLevel | null) ?? 'intermediate',
    start: null,
    stops: [{ label: 'je hotel', target: { kind: 'point', lat: h.lat, lon: h.lon } }],
    created: Date.now(),
  };
  setSetting('tourActive', JSON.stringify(tour));
  return true;
}
/** The region you are in (centre within 15 km), or null. */
function regionAt(pos: { lat: number; lon: number }): Region | null {
  let best: Region | null = null;
  let bd = 15000;
  for (const r of regions()) {
    const d = Math.hypot((r.lat - pos.lat) * 111320, (r.lon - pos.lon) * 111320 * Math.cos((pos.lat * Math.PI) / 180));
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}
const distText = (m: number) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${nl1(m / 1000)} km`);

/** While skiing: the closest pistes you haven't done (recomputed when you moved ~200 m). */
function HomeNearby({ lat, lon }: { lat: number; lon: number }) {
  const key = `${(lat * 500) | 0},${(lon * 500) | 0}`;
  const items = useMemo(() => {
    const r = regionAt({ lat, lon });
    return r ? nearbyTodo(r, doneCounts('run'), { lat, lon }, 3) : [];
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length) return null;
  return (
    <>
      <SectionTitle>Dichtbij, nog niet gereden</SectionTitle>
      <NearbyList items={items} />
    </>
  );
}

function NearbyList({ items }: { items: NearbyTodo[] }) {
  const t = useTheme();
  return (
    <Card>
      {items.map((x, i) => (
        <View key={x.piste.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider }}>
          <DiffDot diff={x.piste.diff} />
          <View style={{ flex: 1 }}>
            <T kind="semibold" size={14} numberOfLines={2}>
              {x.piste.name}
            </T>
            <T size={12} color={t.c.muted} numberOfLines={1}>
              {x.lift ? `via ${x.lift.name} (${distText(x.lift.dist)})` : 'geen lift erheen gevonden'}
            </T>
          </View>
          <T kind="semibold" size={14} color={t.c.muted}>
            {distText(x.dist)}
          </T>
        </View>
      ))}
    </Card>
  );
}

function TomorrowCard({ day }: { day: Analysis }) {
  const t = useTheme();
  const [w, setW] = useState<Tomorrow | null>(null);
  const top = useMemo(() => {
    let best: (typeof day.points)[number] | null = null;
    for (const p of day.points) if (p.alt != null && (!best || p.alt > (best.alt ?? -1e9))) best = p;
    return best;
  }, [day]);
  const st = day.stats;
  useEffect(() => {
    if (!top || st.maxAlt == null || st.minAlt == null) return;
    tomorrowWeather(top, st.maxAlt, st.minAlt, { get: getSetting, set: setSetting }).then(setW).catch(() => {});
  }, [top, st.maxAlt, st.minAlt]);
  if (!w) return null;
  const x = w.w;
  const date = new Date(`${w.date}T12:00:00`).toLocaleDateString(LOCALE(), { weekday: 'long' });
  return (
    <>
      <SectionTitle>{`Morgen (${date})`}</SectionTitle>
      <Card style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T kind="display" size={30}>{`${Math.round(x.tempTop.avg)}°`}</T>
          <T kind="semibold" size={16} style={{ flex: 1 }}>
            {x.sky}
          </T>
          <T size={14} color={t.c.muted}>{`op ${int(x.topAlt)} m`}</T>
        </View>
        <T size={14} color={t.c.muted}>
          {[
            `${Math.round(x.tempTop.min)}° tot ${Math.round(x.tempTop.max)}° boven, ${Math.round(x.tempBottom.avg)}° in het dal`,
            `wind ${Math.round(x.windTop)} km/u${x.gustTop != null ? ` (stoten ${Math.round(x.gustTop)})` : ''}`,
            x.freshSnow48h != null && x.freshSnow48h >= 1 ? `${Math.round(x.freshSnow48h)} cm verse sneeuw` : null,
            x.snowDuring >= 1 ? `${Math.round(x.snowDuring)} cm sneeuw overdag` : null,
            w.fog != null && w.fog >= 20 ? `kans op mist (${Math.round(w.fog)}%)` : null,
            x.freezingLevel != null ? `nulgradengrens ${int(Math.round(x.freezingLevel / 100) * 100)} m` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </T>
        <T size={12} color={t.c.muted}>9:00–16:00 · MET Norway</T>
      </Card>
    </>
  );
}
const tripTitle = (tr: Trip) => getSetting(`name:${tr.key}`) || `Vakantie ${tripRange(tr.start, tr.end)}`;

function collectionRegions(): { region: Region; name: string; stats: RegionStats }[] {
  const runs = doneCounts('run');
  const lifts = doneCounts('lift');
  return regions().map((region) => ({ region, name: regionName(region, runs), stats: regionStats(region, runs, lifts) }));
}

function ProgressBar({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.c.divider, marginTop: 8, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: 6, borderRadius: 3, backgroundColor: color ?? t.c.accent }} />
    </View>
  );
}

const DIFF_NAME: Record<string, string> = {
  novice: 'Oefenpistes',
  easy: 'Blauw',
  intermediate: 'Rood',
  advanced: 'Zwart',
  expert: 'Zwart (expert)',
  freeride: 'Freeride',
  extreme: 'Extreem',
};

function CollectScreen({ regionKey, onBack }: { regionKey: string; onBack: () => void }) {
  const t = useTheme();
  const data = useMemo(() => {
    const runs = doneCounts('run');
    const lifts = doneCounts('lift');
    const region = regions().find((r) => r.key === regionKey) ?? null;
    if (!region) return null;
    return { region, runs, lifts, name: regionName(region, runs), stats: regionStats(region, runs, lifts) };
  }, [regionKey]);
  const collect = useMemo(
    () =>
      data
        ? {
            pistes: data.region.pistes,
            lifts: data.region.lifts,
            huts: data.region.huts,
            done: new Set(data.region.pistes.filter((p) => data.runs.has(p.key)).map((p) => p.key)),
            liftsDone: new Set(data.region.lifts.filter((l) => data.lifts.has(l.key)).map((l) => l.key)),
          }
        : undefined,
    [data],
  );
  const empty = useMemo(() => mergeAnalyses([]), []);
  const [show, setShow] = useState<'todo' | 'done'>('todo');
  const [pos, setPos] = useState<{ lat: number; lon: number } | null>(null);
  useEffect(() => {
    Location.getLastKnownPositionAsync({ maxAge: 15 * 60000 })
      .then((p) => p && setPos({ lat: p.coords.latitude, lon: p.coords.longitude }))
      .catch(() => {});
  }, []);
  const nearby = useMemo(() => {
    if (!data || !pos) return [];
    const inside = Math.hypot((data.region.lat - pos.lat) * 111320, (data.region.lon - pos.lon) * 111320 * Math.cos((pos.lat * Math.PI) / 180)) < 20000;
    return inside ? nearbyTodo(data.region, data.runs, pos, 5) : [];
  }, [data, pos]);
  if (!data || !collect) return <ScreenHeader title="Pistes verzamelen" onBack={onBack} />;
  const { region, runs, stats } = data;
  const byDiff = (d: DiffCount) => region.pistes.filter((p) => p.diff === d.diff && (show === 'done' ? runs.has(p.key) : !runs.has(p.key)));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <ScreenHeader title={data.name} onBack={onBack} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 12 }}>
        <T kind="display" size={64} color={t.c.accent} style={{ lineHeight: 70 }}>
          {`${stats.pct}%`}
        </T>
        <T size={14} color={t.c.muted} style={{ paddingBottom: 12, flex: 1 }}>
          {`${stats.done} van ${stats.total} pistes gereden\n${stats.liftsDone} van ${stats.lifts} liften genomen`}
        </T>
      </View>
      {(() => {
        const rt = regionTier(stats.done, stats.total);
        if (stats.total < 8) return null;
        return (
          <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T size={30}>{rt.emoji ?? '⚪'}</T>
            <View style={{ flex: 1 }}>
              <T kind="semibold" size={16}>{rt.name ? `${rt.name}-medaille` : 'Nog geen medaille'}</T>
              <T size={14} color={t.c.muted}>
                {rt.toNext ? `Nog ${rt.toNext.pistes} ${rt.toNext.pistes === 1 ? 'piste' : 'pistes'} tot ${rt.toNext.name.toLowerCase()} (${rt.toNext.name === 'Brons' ? 25 : rt.toNext.name === 'Zilver' ? 50 : 75}%).` : 'Hoogste niveau gehaald.'}
              </T>
            </View>
          </Card>
        );
      })()}
      <Card style={{ marginTop: 12, gap: 12 }}>
        {stats.byDiff.map((d) => (
          <View key={d.diff}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <DiffDot diff={d.diff} />
              <T kind="semibold" size={14} style={{ flex: 1 }}>
                {DIFF_NAME[d.diff] ?? d.diff}
              </T>
              <T size={14} color={t.c.muted}>{`${d.done} / ${d.total}`}</T>
            </View>
            <ProgressBar value={d.total ? d.done / d.total : 0} />
          </View>
        ))}
      </Card>
      <SectionTitle>Uitdagingen</SectionTitle>
      <Card style={{ gap: 12 }}>
        {challengesFor(region.key, data.name, stats).map((c) => (
          <View key={c.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T size={16}>{c.complete ? '✅' : c.emoji}</T>
              <T kind="semibold" size={14} style={{ flex: 1 }} numberOfLines={2}>
                {c.title}
              </T>
              <T size={14} color={c.complete ? t.c.accent : t.c.muted}>{c.complete ? 'Gehaald!' : `nog ${c.total - c.done}`}</T>
            </View>
            <ProgressBar value={c.total ? c.done / c.total : 0} />
          </View>
        ))}
      </Card>
      {nearby.length > 0 && (
        <>
          <SectionTitle>Dichtbij, nog niet gereden</SectionTitle>
          <NearbyList items={nearby} />
        </>
      )}
      <SectionTitle>Kaart</SectionTitle>
      <TrackMap analysis={empty} collect={collect} height={420} />
      <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
        Dik = gereden, dun gestippeld = nog niet. Tik op een piste voor de naam.
      </T>
      <View style={{ marginTop: 16 }}>
        <TabBar
          tabs={[
            ['todo', `Nog te doen ${stats.total - stats.done}`],
            ['done', `Gereden ${stats.done}`],
          ]}
          value={show}
          onChange={setShow}
        />
      </View>
      {stats.byDiff.map((d) => {
        const list = byDiff(d).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
        if (!list.length) return null;
        return (
          <Card key={d.diff} style={{ marginTop: 8 }}>
            <T kind="semibold" size={14} color={t.c.muted} style={{ marginBottom: 4 }}>
              {DIFF_NAME[d.diff] ?? d.diff}
            </T>
            {list.map((p, i) => (
              <View key={p.key} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider, gap: 8 }}>
                <DiffDot diff={p.diff} size={10} />
                <T size={14} style={{ flex: 1 }} numberOfLines={2}>
                  {p.name}
                </T>
                {show === 'done' && (
                  <T size={12} color={t.c.muted}>
                    {`${runs.get(p.key)} ${runs.get(p.key) === 1 ? 'dag' : 'dagen'}`}
                  </T>
                )}
              </View>
            ))}
          </Card>
        );
      })}
      <T size={12} color={t.c.muted} style={{ marginTop: 12 }}>
        Telt pistes met een naam uit OpenStreetMap. Het totaal groeit mee met de gebieden die de app kent: download het hele skigebied in
        Instellingen → Pistes offline voor het volledige aantal.
      </T>
    </ScrollView>
  );
}

function ScreenHeader({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconButton onPress={onBack} label="Terug">
        <BackIcon color={t.c.text} />
      </IconButton>
      <T kind="heading" size={22} style={{ flex: 1, textTransform: t.upper ? 'uppercase' : 'none' }} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </T>
      {right}
    </View>
  );
}

function TripScreen({ tripKey, onBack, onOpen }: { tripKey: string; onBack: () => void; onOpen: (id: number) => void }) {
  const t = useTheme();
  const trip = useMemo(() => currentTrips().find((x) => x.key === tripKey) ?? null, [tripKey]);
  const merged = useMemo(() => (trip ? mergeAnalyses(trip.days.map((d) => loadDay(d.id).full)) : null), [trip]);
  const area = useMemo(() => {
    const b = merged ? skiBbox(merged) : null;
    return b ? cachedArea(b) : null;
  }, [merged]);
  const [name, setName] = useState(() => (trip ? tripTitle(trip) : ''));
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [menu, setMenu] = useState(false);
  if (!trip || !merged) return <ScreenHeader title="Vakantie" onBack={onBack} />;
  const st = trip.stats;
  const save = () => {
    setSetting(`name:${trip.key}`, name.trim());
    setName(name.trim() || `Vakantie ${tripRange(trip.start, trip.end)}`);
    setEditing(false);
  };
  const best = trip.days.reduce((a, d) => (d.stats.descent > a.stats.descent ? d : a), trip.days[0]);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      {editing ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            value={name}
            onChangeText={setName}
            autoFocus
            onSubmitEditing={save}
            placeholder={tx("Bv. Val Gardena 2026")}
            placeholderTextColor={t.c.muted}
            style={inputStyle(t, { flex: 1 })}
          />
          <Btn title="OK" onPress={save} height={44} />
        </View>
      ) : (
        <ScreenHeader
          title={name}
          onBack={onBack}
          right={
            <IconButton onPress={() => setMenu(true)} label="Meer acties">
              <MoreIcon color={t.c.text} />
            </IconButton>
          }
        />
      )}
      <T size={14} color={t.c.muted} style={{ marginTop: 4 }}>
        {`${tripRange(trip.start, trip.end)} · ${trip.days.length} ${trip.days.length === 1 ? 'skidag' : 'skidagen'}`}
      </T>

      <View style={{ marginTop: 16, backgroundColor: t.c.hero, borderRadius: t.radius, paddingVertical: t.id === 'pistebord' ? 14 : 2, paddingHorizontal: t.id === 'pistebord' ? 18 : 0 }}>
        <T kind="semibold" size={12} color={t.c.heroMuted} style={{ letterSpacing: 1.2 }}>
          HOOGTEMETERS OMLAAG
        </T>
        <CountUp kind="display" size={80} color={t.c.onHero} style={{ lineHeight: 86 }} value={st.descent} format={(x) => int(x)} animate />
      </View>

      <SectionTitle>Totaal</SectionTitle>
      <StatGrid
        columns={3}
        items={[
          [String(st.runs), undefined, 'Afdalingen'],
          [nl1(st.skiDistance / 1000), 'km', 'Geskied'],
          [kmhNum(st.maxSpeed), 'km/u', 'Topsnelheid'],
          [hm(st.runTime), 'u', 'Op de piste'],
          [String(st.lifts), undefined, 'Liften'],
          [String(Math.round(st.liftWait / 60)), 'min', 'In de rij'],
          [int(st.descent / trip.days.length), 'm', 'Gem. per dag'],
          [st.maxAlt != null ? int(st.maxAlt) : '–', 'm', 'Hoogste punt'],
          [int(kcal(st, weightKg())), 'kcal', 'Verbrand (≈)'],
        ]}
      />

      <SectionTitle>Kaart</SectionTitle>
      <TrackMap analysis={merged} area={area} height={380} />

      <SectionTitle>Dagen</SectionTitle>
      {trip.days.map((d) => {
        const max = Math.max(...trip.days.map((x) => x.stats.descent), 1);
        return (
          <Pressable key={d.id} onPress={() => onOpen(d.id)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, marginBottom: 8 })}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <T kind="semibold" size={16} style={{ textTransform: 'capitalize' }}>
                    {d.name || new Date(d.start).toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'short' })}
                  </T>
                  <T size={12} color={t.c.muted}>
                    {`${d.stats.runs} afdalingen · ${nl1(d.stats.skiDistance / 1000)} km · top ${kmhNum(d.stats.maxSpeed)} km/u${d.id === best.id && trip.days.length > 1 ? ' · beste dag' : ''}`}
                  </T>
                  <ProgressBar value={d.stats.descent / max} color={d.id === best.id ? t.c.accent : t.c.run} />
                </View>
                <T kind="display" size={18}>{`${int(d.stats.descent)} m`}</T>
                <ChevronIcon color={t.c.muted} />
              </View>
            </Card>
          </Pressable>
        );
      })}

      <View style={{ marginTop: 12 }}>
        <Btn title="Deel als afbeelding" onPress={() => setSharing(true)} disabled={merged.points.length < 2} />
      </View>
      <ShareModal
        visible={sharing}
        onClose={() => setSharing(false)}
        analysis={merged}
        title={name}
        subtitle={`${tripRange(trip.start, trip.end)} · ${trip.days.length} skidagen`}
      />
      <ActionMenu
        visible={menu}
        onClose={() => setMenu(false)}
        items={[
          { label: 'Naam wijzigen', onPress: () => setEditing(true) },
          { label: 'Deel als afbeelding', onPress: () => setSharing(true), disabled: merged.points.length < 2 },
        ]}
      />
    </ScrollView>
  );
}

/** Hotel position for the automatic stop. */
function HotelSetting() {
  const t = useTheme();
  const [hotel, setHotel] = useState(() => getSetting('hotel'));
  const [place, setPlace] = useState(() => getSetting('hotelName'));
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(() => getSetting('autoStopHotel') !== '0');
  const setHere = async () => {
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Geen toestemming voor je locatie.');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if ((p.coords.accuracy ?? 0) > 100) throw new Error(`GPS nog onnauwkeurig (±${Math.round(p.coords.accuracy ?? 0)} m). Probeer het bij een raam of buiten.`);
      const g = await Location.reverseGeocodeAsync(p.coords).catch(() => []);
      const nm = [g[0]?.street, g[0]?.city].filter(Boolean).join(', ') || 'Huidige positie';
      const v = JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude });
      setSetting('hotel', v);
      setSetting('hotelName', nm);
      setHotel(v);
      setPlace(nm);
      haptic.success();
    } catch (e) {
      Alert.alert('Hotel instellen mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const clear = () => {
    setSetting('hotel', '');
    setSetting('hotelName', '');
    setHotel('');
    setPlace('');
  };
  return (
    <View style={{ paddingVertical: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T kind="semibold" size={16}>
            Automatisch stoppen bij je hotel
          </T>
          <T size={12} color={t.c.muted}>
            {hotel
              ? `Hotel: ${place || 'ingesteld'}. Stopt na 14:00 als je 3 min binnen 200 m van je hotel bent, nadat je die dag verder dan 1 km weg was. Je krijgt een melding.`
              : 'Sta in of bij je hotel en tik op de knop. De opname stopt dan vanzelf als je na het skiën terugkomt.'}
          </T>
        </View>
        {!!hotel && (
          <Switch
            value={on}
            onValueChange={(v) => {
              setSetting('autoStopHotel', v ? '1' : '0');
              setOn(v);
            }}
            trackColor={{ true: t.c.accent, false: t.c.divider }}
          />
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Btn title={busy ? 'Locatie bepalen…' : hotel ? 'Hotel opnieuw instellen' : 'Ik ben nu bij mijn hotel'} kind="secondary" height={44} onPress={setHere} disabled={busy} />
        </View>
        {!!hotel && <Btn title="Wis" kind="secondary" height={44} onPress={clear} />}
      </View>
    </View>
  );
}

/** Download pistes and lifts of a ski area in advance, so names and the piste map work without signal. */
function OfflineSection() {
  const t = useTheme();
  const [areas, setAreas] = useState<StoredArea[]>(() => storedAreas());
  const [net, setNet] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const KM = 10;

  useEffect(() => {
    Network.getNetworkStateAsync()
      .then((n) =>
        setNet(
          !n.isConnected || n.isInternetReachable === false
            ? 'none'
            : n.type === Network.NetworkStateType.WIFI
              ? 'wifi'
              : n.type === Network.NetworkStateType.CELLULAR
                ? 'cell'
                : 'other',
        ),
      )
      .catch(() => setNet(''));
  }, [busy]);

  const run = async (what: string, f: () => Promise<{ lat: number; lon: number; name: string | null } | null>) => {
    setBusy(what);
    try {
      const at = await f();
      if (!at) return;
      const a = await downloadAround(at.lat, at.lon, KM, at.name);
      haptic.success();
      setAreas(storedAreas());
      resetRegions();
      syncGeofences().catch(() => {});
      Alert.alert('Klaar voor offline', `${a.pistes} pistes en ${a.lifts} liften${at.name ? ` rond ${at.name}` : ''} opgeslagen (${nl1(a.bytes / 1e6)} MB).`);
    } catch (e) {
      Alert.alert('Downloaden mislukt', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const here = () =>
    run('here', async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Geen toestemming voor je locatie.');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const g = await Location.reverseGeocodeAsync(p.coords).catch(() => []);
      const place = g[0]?.city ?? g[0]?.district ?? g[0]?.subregion ?? null;
      return { lat: p.coords.latitude, lon: p.coords.longitude, name: place ?? 'Huidige positie' };
    });
  const search = () =>
    q.trim() &&
    run('search', async () => {
      const p = await findPlace(q.trim());
      if (!p) throw new Error(`"${q.trim()}" niet gevonden. Probeer de naam van het dorp, bv. "Lech" of "Val Thorens".`);
      return p;
    });
  const remove = (a: StoredArea) =>
    Alert.alert('Gebied verwijderen?', 'Pistenamen van dagen hier worden opnieuw geladen zodra je internet hebt.', [
      { text: 'Annuleren' },
      {
        text: 'Verwijderen',
        style: 'destructive',
        onPress: () => {
          deleteArea(a.id);
          resetRegions();
          setAreas(storedAreas());
          syncGeofences().catch(() => {});
        },
      },
    ]);

  return (
    <Card style={{ gap: 12 }}>
      <T size={14} style={{ lineHeight: 20 }}>
        {`Download de pistes en liften van je skigebied vooraf, dan werken pistenamen, kleuren en de pisteslaag op de kaart ook zonder bereik. Een gebied is ${KM} km rondom en meestal 0,5–3 MB.`}
      </T>
      <T size={14} color={net === 'cell' ? t.c.recSoftText : t.c.muted} kind={net === 'cell' ? 'semibold' : 'body'}>
        {net === 'wifi'
          ? 'Je zit op wifi.'
          : net === 'cell'
            ? 'Je gebruikt mobiele data (4G/5G). Dat kan prima, het gaat om een paar MB.'
            : net === 'none'
              ? 'Geen internet. Probeer het op wifi of met mobiele data.'
              : 'Werkt op wifi en op mobiele data (4G/5G).'}
      </T>
      <Btn title={busy === 'here' ? 'Bezig met downloaden…' : 'Pistes hier downloaden'} onPress={here} disabled={busy != null} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={tx("Zoek een plaats")}
          placeholderTextColor={t.c.muted}
          onSubmitEditing={search}
          returnKeyType="search"
          style={inputStyle(t, { flex: 1 })}
        />
        <Btn title={busy === 'search' ? '…' : 'Download'} kind="secondary" onPress={search} disabled={busy != null || !q.trim()} height={48} />
      </View>
      {areas.length > 0 && (
        <View style={{ marginTop: 4 }}>
          <T size={14} color={t.c.muted} kind="semibold" style={{ marginBottom: 4 }}>
            Opgeslagen gebieden
          </T>
          {areas.map((a, i) => (
            <Pressable
              key={a.id}
              onLongPress={() => remove(a)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.c.divider, gap: 8 }}
            >
              <View style={{ flex: 1 }}>
                <T kind="semibold" size={14} numberOfLines={2}>
                  {a.name ?? `Rond ${a.lat.toFixed(2)}, ${a.lon.toFixed(2)}`}
                </T>
                <T size={12} color={t.c.muted}>
                  {`${a.pistes} pistes · ${a.lifts} liften · ${nl1(a.bytes / 1e6)} MB · ${new Date(a.fetched).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' })}`}
                </T>
              </View>
              <Pressable onPress={() => remove(a)} hitSlop={10} accessibilityLabel="Verwijder gebied">
                <T size={20} color={t.c.muted}>
                  ×
                </T>
              </Pressable>
            </Pressable>
          ))}
        </View>
      )}
      <T size={12} color={t.c.muted}>
        De kaartachtergrond zelf (Topo, Satelliet) wordt bewaard voor plekken die je al eens bekeken hebt.
      </T>
    </Card>
  );
}

function BackupSection() {
  const t = useTheme();
  const [last, setLast] = useState(lastBackupTime());
  const unsaved = listSessions().filter((x) => x.end != null && (last == null || x.end > last)).length;
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <T size={14} style={{ lineHeight: 20 }}>
        Al je skidagen in één bestand. Bewaar het in Google Drive of mail het naar jezelf. Terugzetten voegt alleen dagen toe die
        nog niet op deze telefoon staan; er wordt nooit iets verwijderd.
      </T>
      <T size={12} color={t.c.muted} style={{ marginTop: 8 }}>
        {last ? `Laatste back-up: ${shortDate(last)} ${clock(last)}` : 'Nog nooit een back-up gemaakt'}
      </T>
      {unsaved > 0 && (
        <T kind="semibold" size={14} color={t.c.rec} style={{ marginTop: 4 }}>
          {`${unsaved} ${unsaved === 1 ? 'skidag staat' : 'skidagen staan'} alleen op deze telefoon.`}
        </T>
      )}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn
          title="Back-up maken"
          flex
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const r = await exportBackup();
              setLast(lastBackupTime());
              Alert.alert('Back-up gemaakt', `${r.days} dagen, ${(r.bytes / 1048576).toFixed(1)} MB.`);
            } catch (e) {
              Alert.alert('Back-up mislukt', String(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Btn
          title="Terugzetten"
          kind="secondary"
          flex
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const r = await restoreBackup();
              if (r) Alert.alert('Terugzetten klaar', `${r.added} dagen toegevoegd, ${r.skipped} stonden er al.`);
            } catch (e) {
              Alert.alert('Terugzetten mislukt', e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
      <View style={{ height: 1, backgroundColor: t.c.divider, marginVertical: 12 }} />
      <T kind="semibold" size={16}>
        Importeren uit een andere skiapp
      </T>
      <T size={12} color={t.c.muted} style={{ marginTop: 2 }}>
        Exporteer in je oude skiapp een dag als GPX (of KML) en kies het bestand hier. Elke dag wordt een skidag met alle analyses;
        dagen die al bestaan, worden overgeslagen.
      </T>
      <View style={{ height: 10 }} />
      <Btn
        title="Importeer GPX/KML"
        kind="secondary"
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const r = await importTrackFile();
            if (r) {
              Alert.alert(
                'Import klaar',
                `${r.added} ${r.added === 1 ? 'dag' : 'dagen'} toegevoegd${r.skipped ? `, ${r.skipped} overgeslagen (bestond al)` : ''}.${r.warning ? `\n\n${r.warning}` : ''}`,
              );
              backfillPistes()
                .catch(() => 0)
                .then(() => syncGeofences())
                .catch(() => {});
            }
          } catch (e) {
            Alert.alert('Import mislukt', e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      />
    </Card>
  );
}

// --- Settings -------------------------------------------------------------------
/** Compact style choice: three tiles in a row. */
function ThemeTile({ theme, selected, onPress }: { theme: Theme; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`Stijl ${theme.name}`}
      onPress={onPress}
      style={{ flex: 1, borderRadius: 14, borderWidth: selected ? 2.5 : 1, borderColor: selected ? t.c.accent : t.c.divider, backgroundColor: theme.c.bg, padding: 12, alignItems: 'center', gap: 8 }}
    >
      <View style={{ width: '100%', height: 54, borderRadius: Math.min(theme.radius, 12), backgroundColor: theme.c.hero === 'transparent' ? theme.c.surface : theme.c.hero, borderWidth: theme.borderWidth, borderColor: theme.c.border, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: theme.f.display, fontSize: 26, color: theme.c.onHero }}>54,2</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} allowFontScaling={false} style={{ fontFamily: theme.f.heading, fontSize: 13, color: theme.c.text, maxWidth: '100%' }}>
        {theme.name}
      </Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[theme.c.accent, theme.c.rec, theme.c.pisteBlue, theme.c.pisteRed].map((c, i) => (
          <View key={i} style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: c, borderWidth: 1, borderColor: theme.c.divider }} />
        ))}
      </View>
    </Pressable>
  );
}

/** Heading of a group of settings: icon, small caps label and a one-line explanation. */
function GroupTitle({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 28, marginBottom: 8, paddingHorizontal: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={16}>{icon}</T>
        <T kind="semibold" size={12} color={t.c.muted} style={{ letterSpacing: 1.2 }}>
          {tx(title).toUpperCase()}
        </T>
        <View style={{ flex: 1, height: 1, backgroundColor: t.c.divider }} />
      </View>
      {!!sub && (
        <T size={12} color={t.c.muted} style={{ marginTop: 4 }}>
          {sub}
        </T>
      )}
    </View>
  );
}

/** A settings group that folds away; the first one (Opnemen) starts open. */
function Group({ icon, title, sub, open: startOpen, children }: { icon: string; title: string; sub?: string; open?: boolean; children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(!!startOpen);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)}>
        <View pointerEvents="none">
          <GroupTitle icon={icon} title={title} sub={open ? sub : undefined} />
        </View>
        <T size={12} color={t.c.muted} style={{ position: 'absolute', right: 4, top: 32 }}>
          {open ? '▲' : '▼'}
        </T>
      </Pressable>
      {open && children}
    </View>
  );
}

const Hair = () => {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.c.divider }} />;
};

/** Collapsed by default: help and fine print that you rarely need. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ paddingVertical: 4 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 8 }}>
        <T kind="semibold" size={16} style={{ flex: 1 }}>
          {title}
        </T>
        <T size={14} color={t.c.muted}>
          {open ? '▲' : '▼'}
        </T>
      </Pressable>
      {open && <View style={{ paddingBottom: 12 }}>{children}</View>}
    </Card>
  );
}

/** Language: follow the phone, or choose Dutch or English. */
/** Default sport for new days (each day can be changed in its menu). */
function SportPicker() {
  const t = useTheme();
  const [cur, setCur] = useState<'ski' | 'snowboard'>(() => (getSetting('sportDefault') === 'snowboard' ? 'snowboard' : 'ski'));
  const opts: ['ski' | 'snowboard', string][] = [
    ['ski', `${SPORT_EMOJI.ski} Ski`],
    ['snowboard', `${SPORT_EMOJI.snowboard} Snowboard`],
  ];
  return (
    <Card style={{ marginBottom: 12 }}>
      <T kind="semibold" size={16}>
        Waarmee neem je nieuwe dagen op?
      </T>
      <T size={13} color={t.c.muted} style={{ marginTop: 2 }}>
        Je kunt dit per dag aanpassen via het menu (⋯) van een dag. Het bepaalt ook de vraag in de ochtendmelding.
      </T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {opts.map(([k, name]) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: cur === k }}
            onPress={() => {
              setSetting('sportDefault', k);
              setCur(k);
            }}
            style={{ flex: 1, minHeight: 44, borderRadius: t.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: cur === k ? t.c.primary : t.c.secondary, borderWidth: cur === k ? 0 : 1, borderColor: t.c.divider, paddingHorizontal: 6 }}
          >
            <T kind="semibold" size={13} numberOfLines={1} adjustsFontSizeToFit color={cur === k ? t.c.onPrimary : t.c.onSecondary}>
              {name}
            </T>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function LanguagePicker({ onChange }: { onChange: () => void }) {
  const t = useTheme();
  const [cur, setCur] = useState(langSetting());
  const opts: [LangSetting, string][] = [
    ['auto', 'Automatisch'],
    ['nl', 'Nederlands'],
    ['en', 'English'],
  ];
  return (
    <Card style={{ marginTop: 12 }}>
      <T kind="semibold" size={16}>
        Taal
      </T>
      <T size={13} color={t.c.muted} style={{ marginTop: 2 }}>
        Automatisch volgt de taal van je telefoon.
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {opts.map(([k, name]) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            onPress={() => {
              setSetting('lang', k);
              setLang(k);
              setCur(k);
              onChange();
            }}
            style={{ flexGrow: 1, minWidth: 104, minHeight: 44, borderRadius: t.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: cur === k ? t.c.primary : t.c.secondary, borderWidth: cur === k ? 0 : 1, borderColor: t.c.divider, paddingHorizontal: 6 }}
          >
            <T kind="semibold" size={13} numberOfLines={1} color={cur === k ? t.c.onPrimary : t.c.onSecondary}>
              {name}
            </T>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function SettingsScreen({
  onBack,
  current,
  onChoose,
  onStyle,
  onLang,
}: {
  onBack: () => void;
  current: ThemeId;
  onChoose: (id: ThemeId) => void;
  onStyle: () => void;
  onLang: () => void;
}) {
  const t = useTheme();
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton onPress={onBack} label="Terug">
          <BackIcon color={t.c.text} />
        </IconButton>
        <T kind="heading" size={24}>
          {label(t, 'Instellingen')}
        </T>
      </View>

      <Group icon="⏺️" title="Opnemen" sub="Starten, stoppen en GPS." open>
      <SportPicker />
      <RecordingSection />
      </Group>

      <Group icon="🎨" title="Weergave" sub="Hoe de app eruitziet.">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(Object.keys(THEMES) as ThemeId[]).map((id) => (
          <ThemeTile key={id} theme={THEMES[id]} selected={id === current} onPress={() => onChoose(id)} />
        ))}
      </View>
      <Card style={{ marginTop: 12 }}>
        <SettingSwitch
          title="Zonmodus"
          sub="Grotere tekst en maximaal contrast, voor fel zonlicht en een zonnebril. Werkt met elke stijl."
          keyName="sunMode"
          def={false}
          onChange={onStyle}
        />
        <Hair />
        <SettingSwitch
          title="Donker na zonsondergang"
          sub="Schakelt automatisch naar Gletsjer (donker) tussen zonsondergang en zonsopkomst op de plek waar je bent."
          keyName="autoDark"
          def={false}
          onChange={onStyle}
        />
      </Card>
      <LanguagePicker onChange={onLang} />
      </Group>

      <Group icon="🔔" title="Meldingen">
      <Card>
        <SettingSwitch
          title="Herinnering om te stoppen"
          sub="Eén melding als je na 15:00 een uur stilstaat terwijl de opname nog loopt"
          keyName="stopReminder"
          def
        />
        <Hair />
        <SettingSwitch
          title="Ochtendmelding"
          sub="Na een skidag om 08:30 de volgende ochtend: „Gaan we skiën?” Eén tik start de opname."
          keyName="morningReminder"
          def
        />
        <Hair />
        <SettingSwitch
          title="Zonnebrandmelding"
          sub="De UV-index van vandaag. Vanaf UV 6 een melding om je in te smeren, en om 12:30 nog een keer."
          keyName="uvReminder"
          def
        />
        <Hair />
        <SettingSwitch
          title="Melding na elke afdaling"
          sub="Topsnelheid en hoogtemeters op je vergrendelscherm"
          keyName="notifyRuns"
          def={false}
        />
      </Card>
      </Group>

      <Group icon="👤" title="Profiel">
      <WeightSetting />
      </Group>

      <Group icon="🗺️" title="Pistes offline" sub="Pistes en hoogtes vooraf downloaden voor gebruik zonder bereik.">
      <OfflineSection />
      </Group>

      <Group icon="💾" title="Back-up en import" sub="Je skidagen veilig bewaren of overzetten.">
      <BackupSection />
      </Group>

      <Group icon="❓" title="Hulp en info">
      <View style={{ gap: 8 }}>
        <Fold title="Stopt de opname op de achtergrond?">
          <T size={14} style={{ lineHeight: 21 }}>
            Android (vooral van sommige merken) stopt apps op de achtergrond om batterij te sparen. Zet in de app-instellingen van SkiTracker:
            {'\n'}• Batterij → Batterijgebruik: <T kind="semibold" size={14}>Onbeperkt</T>
            {'\n'}• Locatie: <T kind="semibold" size={14}>Altijd toestaan</T>, nauwkeurige locatie aan
            {'\n'}• Meldingen aan (de opnamemelding houdt de app in leven)
            {'\n'}• Heeft je telefoon een eigen batterijbeheer (bijvoorbeeld 'Apps in slaapstand', 'Automatisch starten' of 'Achtergrondactiviteit'), sluit SkiTracker daar uit
            {'\n'}• Samsung: Instellingen → Batterij → Achtergrondgebruiksbeperkingen → zet 'Ongebruikte apps in slaapstand' uit en voeg SkiTracker toe aan 'Nooit slapende apps'; en bij Apps → SkiTracker zet je 'Appactiviteit onderbreken als de app niet wordt gebruikt' uit
            {'\n'}• Vergrendel de app eventueel in het recente-apps-overzicht
          </T>
          <View style={{ marginTop: 12 }}>
            <Btn title="Sta altijd op achtergrond toe" onPress={() => requestUnrestricted().then((r) => r === 'error' && openBatteryList())} />
          </View>
          <View style={{ marginTop: 8 }}>
            <Btn title="Open app-instellingen" kind="secondary" onPress={() => Linking.openSettings()} />
          </View>
          <T size={12} color={t.c.muted} style={{ marginTop: 10 }}>
            Stappen per merk staan op dontkillmyapp.com.
          </T>
        </Fold>
        <Fold title="Meld een probleem">
          <ReportProblem />
        </Fold>
        <Fold title="Privacy en gegevens">
          <T size={14} style={{ lineHeight: 21 }}>
            Je skidagen, locaties en instellingen staan alleen op deze telefoon. Er is geen account, geen reclame en geen analyse. Alleen voor weer, pistes, hoogtes en kaarten gaan coördinaten van je skigebied naar de aanbieders daarvan.
          </T>
          <View style={{ marginTop: 12 }}>
            <Btn title="Privacybeleid lezen" kind="secondary" onPress={() => Linking.openURL(PRIVACY_URL)} />
          </View>
          <View style={{ marginTop: 8 }}>
            <Btn
              title="Alle gegevens wissen"
              kind="secondary"
              onPress={() =>
                Alert.alert('Alle gegevens wissen?', 'Alle dagen, foto-kopieën, kaarten en instellingen op deze telefoon worden verwijderd. Maak eerst een back-up als je ze wilt bewaren. Dit kan niet ongedaan worden gemaakt.', [
                  { text: 'Annuleren', style: 'cancel' },
                  {
                    text: 'Alles wissen',
                    style: 'destructive',
                    onPress: async () => {
                      if (getActiveSessionId() != null) {
                        Alert.alert('Opname loopt', 'Stop eerst de opname.');
                        return;
                      }
                      removeAllFiles();
                      wipeAll();
                      Alert.alert('Gewist', 'De app sluit nu. Open hem opnieuw om opnieuw te beginnen.', [{ text: 'OK', onPress: () => BackHandler.exitApp() }], { cancelable: false });
                    },
                  },
                ])
              }
            />
          </View>
        </Fold>
        <Fold title={`Over SkiTracker · ${Application.nativeApplicationVersion ?? ""}`}>
          <T size={14} color={t.c.muted} style={{ lineHeight: 19 }}>
            © 2026 Patrick-Ster. Alle rechten voorbehouden.{'\n\n'}Kaartdata © OpenStreetMap-bijdragers (ODbL), kaart © OpenTopoMap (CC-BY-SA), kaartlagen © Esri, satellietbeelden © Esri/Maxar, piste- en liftnamen via Overpass API, weer © MET Norway (CC BY 4.0), hoogtes © AWS Terrain Tiles. Kaartbibliotheek Leaflet (BSD-2). Lettertypes: Space Grotesk, Inter, Archivo, Barlow (SIL Open Font License).
          </T>
        </Fold>
        <T size={12} color={t.c.muted} style={{ textAlign: 'center', marginTop: 8 }}>
          {versionLabel()}
        </T>
      </View>
      </Group>
    </ScrollView>
  );
}

/** "SkiTracker versie 1.0.29 (build 29)"; in dev zonder CI-nummer "1.0.0 (build 1)". */
function versionLabel(): string {
  const v = Application.nativeApplicationVersion ?? '?';
  const b = Application.nativeBuildVersion ?? '?';
  return `SkiTracker versie ${v} (build ${b})`;
}
