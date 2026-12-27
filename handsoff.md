# Handsoff – SkiTracker fase 1 + thema's

## The goal
Een eigen Android-app (OnePlus 12) die Ski Tracks vervangt: de hele skidag op de achtergrond GPS registreren, afdalingen en liften automatisch herkennen en statistieken tonen. Later uitbreiden met dingen die Ski Tracks niet heeft, zoals pistenamen uit OpenStreetMap en analyse per afdaling. Alleen voor eigen gebruik, geïnstalleerd als APK zonder Play Store.

## Where things stand
- **Klaar:** de code van fase 1, getest waar dat zonder telefoon kan:
  - herkenning van afdalingen en liften plus de statistieken: 30 van de 30 gesimuleerde skidagen met ruis geven het juiste aantal afdalingen en liften, hoogtemeters binnen 10% en topsnelheid binnen 10%;
  - de TypeScript-typecheck slaagt;
  - de app-code compileert tot een Android-bundel;
  - het Android-project kan gegenereerd worden met de juiste locatierechten en de achtergrondservice.
- **Nog niet gedaan:** de app daadwerkelijk bouwen tot een APK. Daarvoor moet de code naar GitHub, waar GitHub Actions de APK bouwt. Zolang dat niet gebeurd is, is ook niet bewezen dat het Android-deel (Gradle) zonder fouten bouwt.
- **Nog niet getest:** op de telefoon, op de piste.
- De code staat lokaal in git op branch `main`, met 2 commits. Er is nog geen remote, dus nog niets gepusht.

## Files involved
| Bestand | Rol |
|---|---|
| `index.ts` | Startpunt; laadt eerst `src/tracking.ts` zodat de achtergrondtaak altijd bestaat |
| `App.tsx` | Schermen: start/stop met live statistieken, lijst met dagen, dagdetail (statistieken, kaart, hoogteprofiel, lijst van afdalingen en liften, GPX-export, hernoemen, verwijderen) |
| `src/tracking.ts` | Locatie op de achtergrond via een *foreground service* met een melding; GPS elke 2 s met de hoogste nauwkeurigheid; hervat automatisch na een herstart |
| `src/db.ts` | SQLite-opslag: tabellen `sessions`, `points` en `state` (welke dag actief is) |
| `src/analysis.ts` | Pure analyse zonder React Native: punten opschonen, hoogte gladstrijken, afdalingen en liften herkennen, statistieken berekenen |
| `src/gpx.ts` | GPX-export via het deelmenu |
| `src/components/TrackMap.tsx` | Leaflet-kaart: OpenTopoMap (hoogtelijnen) met de pistekaart van OpenSnowMap eroverheen; afdalingen rood, liften blauw gestippeld. Heeft internet nodig |
| `src/components/AltitudeProfile.tsx` | Hoogteprofiel als SVG; werkt offline |
| `scripts/simulate.ts` | Test: maakt een nep-skidag en controleert de analyse (`npx tsx scripts/simulate.ts`, of met `SEED=n` voor een andere ruisvariant) |
| `.github/workflows/build-apk.yml` | Bouwt bij elke push naar `main` de APK en publiceert die als GitHub Release |
| `credentials/skitracker.keystore.enc` | Vaste ondertekensleutel (AES-256 versleuteld), zodat updates over de oude versie heen installeren en je data blijft. GitHub Actions ontsleutelt hem met het secret `KEYSTORE_PASSPHRASE` |
| `LICENSE`, `THIRD_PARTY_NOTICES.md`, `README.md` | Copyright: alle rechten voorbehouden, plus de licenties van gebruikte software en kaartdata |
| `app.json` | Pakketnaam `nl.skitracker.app`, rechten en de instellingen voor locatie op de achtergrond |

## What changed
- Nieuw Expo-project (SDK 58, React Native 0.88, TypeScript).
- Herkenning van afdalingen en liften:
  - punten weggooien met een nauwkeurigheid slechter dan 35 m, en sprongen sneller dan 162 km/u;
  - hoogte gladstrijken: eerst een mediaanfilter over 5 punten, daarna een voortschrijdend gemiddelde over 20 s;
  - omkeerpunten in de hoogte zoeken met een drempel van 20 m. Dalend = afdaling, stijgend = lift;
  - afdalingen splitsen bij een stilstand van 3 minuten of langer (lunch), en stilstand aan begin en eind wegknippen;
  - liften inkorten tot het deel waarin je beweegt (≥ 1,5 m/s) én stijgt (≥ 0,2 m/s), zodat de wachtrij niet meetelt;
  - minimumeisen: afdaling ≥ 20 m daling en ≥ 20 s; lift ≥ 20 m stijging, ≥ 45 s en gemiddeld ≥ 0,25 m/s stijgen. Een wandeling omhoog telt dus niet als lift;
  - topsnelheid: de Doppler-snelheid van de GPS, maar een uitschieter telt pas mee als de buurpunten in de buurt zitten.
- Op het startscherm staat een uitleg over de batterij-instellingen van OnePlus/OxygenOS, met een knop naar de app-instellingen.
- Overbodige pakketten verwijderd: `expo-sensors`, `expo-keep-awake` en `expo-build-properties`.

## Update: repo openbaar + copyright
- De repo `Patrick-Ster/ski-tracker` is **openbaar**. Daardoor stond de eerste ondertekensleutel open en bloot in commit `4b32870`. Die sleutel is vervangen door een nieuwe, versleutelde sleutel; de oude is nooit gebruikt om een APK te maken.
- `LICENSE` was het MIT-bestand van het Expo-sjabloon (met copyright van Expo). Vervangen door "All rights reserved" op naam van Patrick-Ster.
- Copyrightregel bovenaan elk bronbestand; `package.json` heeft nu `license: UNLICENSED`.
- Bronvermelding voor OpenStreetMap, OpenTopoMap, OpenSnowMap en Leaflet in `THIRD_PARTY_NOTICES.md` en op de kaart.

## Update: drie thema's in de app
- **Doel:** de drie ontwerpen van het canvas "SkiTracker – 3 stijlrichtingen" (https://claude.ai/artifact/P6NKtA2c2jW44qEwoNAUaG) als kiesbare thema's in de app: Gletsjer (donker), Pistebord (zwart-wit, standaard) en Topokaart (papier met hoogtelijnen).
- **Nieuw:** `src/theme.ts`. Per thema kleuren, lettertypes en stijlkenmerken (hoofdletters, randen, hoogtelijnen, donkere kaart). De lettertypes zitten in de app zelf (`@expo-google-fonts/*`, per gewicht geïmporteerd, alleen de 12 die gebruikt worden), dus het werkt offline.
- **Thema-keuze** wordt bewaard in SQLite (`state`-tabel, sleutel `setting:theme`).
- **`App.tsx` herschreven:**
  - live-scherm volgens de ontwerpen: opnameduur, GPS-nauwkeurigheid, "Nu: afdaling/lift N", grote snelheid, statistiekenraster;
  - **stopknop die je 1,2 s moet vasthouden**, met een balk die volloopt;
  - dagscherm: 3 kerncijfers, kaart, hoogteprofiel, 10 statistieken, lijst met afdalingen (liften optioneel), GPX-export en verwijderen;
  - **nieuw scherm Instellingen**: themakeuze met voorbeeld, de batterijuitleg voor OnePlus, en copyright en bronvermelding.
- **Kaart en hoogteprofiel** nemen de kleuren van het thema over. Bij Gletsjer worden de kaarttegels omgekeerd, zodat de kaart donker is.
- **App-icoon:** het pistebordje uit richting B (rood, wit rond vlak, zwarte berg), gemaakt met Playwright in `assets/`. Een icoon per thema laten wisselen kan op Android alleen met extra native code; dat is niet gedaan.
- **Gecontroleerd:** de typecheck slaagt en de Android-bundel compileert. **Niet** visueel gecontroleerd op een apparaat.

## Update: eerste bruikbare build
- Het secret `KEYSTORE_PASSPHRASE` is ingesteld. **Build 4 is geslaagd:** `SkiTracker-4.apk` (25 MB, arm64). Gecontroleerd dat de ondertekening klopt met de nieuwe sleutel (SHA-256 begint met `6D:4B:B5:5C`).
- Build 1 is nog ondertekend met de oude, openbare sleutel en mag **niet** geïnstalleerd worden. De gebruiker kan die release verwijderen.

## Update: per afdaling en per dagdeel
- **Doel:** niet alleen per dag kunnen kijken, maar ook per afdaling en per dagdeel.
- **Per dagdeel:** `dayParts()` in `src/analysis.ts`. De dag wordt gesplitst bij een pauze van ≥ 30 minuten tussen twee afdalingen of liften (de lunch). Zonder zo'n pauze wordt om 12:00 gesplitst, mits er aan beide kanten activiteit is. Elk deel krijgt een naam (Ochtend/Middag/Avond, naar het midden van het deel), met een nummer als twee delen dezelfde naam krijgen. Het dagscherm heeft knoppen Hele dag / Ochtend / Middag. Statistieken, kaart, hoogteprofiel en lijst gebruiken dan `sliceAnalysis()`.
- **Nummering:** afdalingen houden hun nummer van de hele dag, ook als je een dagdeel bekijkt.
- **Per afdaling:** tik op een afdaling en je krijgt een eigen scherm (`RunScreen` in `App.tsx`):
  - topsnelheid en hoogtemeters, met de plaats van die afdaling binnen de dag;
  - snelheidsgrafiek over de afgelegde afstand (`src/components/SpeedProfile.tsx`), met een stip op de topsnelheid;
  - kaart met alleen deze afdaling;
  - afstand, duur, gemiddelde snelheid en helling;
  - vergelijking met het daggemiddelde;
  - knoppen naar de vorige en volgende afdaling.
- **Navigatie:** de terugknop (ook die van Android) brengt je van een afdaling terug naar de dag, in hetzelfde dagdeel.
- **Test:** `scripts/simulate.ts` controleert nu ook dat de testdag in 2 delen wordt gesplitst en dat alle afdalingen in een deel vallen. 30 van de 30 geslaagd.
- **Nog niet:** groeperen op pistenaam. Dat hoort bij fase 2 (koppeling met OpenStreetMap).

## Update: startscherm als dashboard
- **Doel:** bij het openen direct alle bijgehouden cijfers zien. Starten en stoppen gebeurt vanaf hetzelfde scherm.
- **Startscherm (`HomeScreen`) herschreven:**
  - Het toont de lopende opname. Zonder opname toont het de meest recente dag ("Vandaag", of "Laatste dag · datum").
  - De Start-knop staat rechtsboven en nog eens onderaan. Stoppen gaat met de vasthoudknop onderaan.
  - Groot getal bovenaan: de huidige snelheid tijdens een opname, anders de topsnelheid.
  - Groepen met drie kolommen:
    - Snelheid: maximaal, gemiddeld op de piste, nu.
    - Afstand: skiën, met de lift, totaal.
    - Hoogte: huidig, laagste, hoogste, omlaag, omhoog met de lift, grootste drop.
    - Afdalingen: aantal afdalingen, aantal liften, langste afdaling, tijd op de piste, in de lift, totaal.
  - Daaronder het hoogteprofiel en het snelheidsprofiel van de hele dag, en een knop naar het dagscherm met kaart en afdalingen.
- **Nieuw berekend:**
  - `stats.liftDistance`;
  - `speedTimeline()`: per tijdsvak de hoogste snelheid, maar alleen als een buurpunt die ook ongeveer haalt.
- **Nieuw component:** `src/components/SpeedTimeline.tsx` (snelheid over de tijd). Staat ook op het dagscherm.
- **Dagscherm:** de statistieken tonen nu ook de afstand met de lift en de hoogtemeters omhoog met de lift.
- **In drie kolommen** zijn de getallen kleiner (20 px) en blijven ze op één regel.
- **Nog niet visueel gecontroleerd op een apparaat.**

## Update: kaartweergaven
- **Ondergronden:** Topo (OpenTopoMap), Satelliet (Esri World Imagery), Licht en Donker (CARTO). De laag Pistes (OpenSnowMap) staat los daarvan aan of uit.
- **Route kleuren:** op Soort (afdaling/lift/overig, in de themakleuren) of op Snelheid (<15 / 15–30 / 30–45 / 45–60 / 60+ km/u, liften grijs gestippeld). Bij beide hoort een legenda. Startpunten van afdalingen hebben een stip met popup.
- **Keuzes worden onthouden** in de opslag van de kaartpagina (`localStorage` van de WebView, `domStorageEnabled`). Standaard: Donker bij Gletsjer, anders Topo.
- **Code:** de kaartpagina wordt opgebouwd in `src/mapHtml.ts` (`buildMapHtml`), een losse functie zonder React Native, zodat hij in een browser te testen is. Lettertypes staan nu in `src/fonts.ts`, zodat `src/theme.ts` geen fontbestanden meer importeert.
- **Getest** in headless Chromium met Leaflet uit npm: geen JS-fouten, beide kleurmodi en de knoppen werken. De tegels zelf kon ik niet testen, omdat de tegelservers vanuit de testomgeving geblokkeerd zijn.

## Update: ronde 1 – back-up, stopherinnering, seizoen/records, wachttijden
- **Back-up** (`src/backup.ts`):
  - "Back-up maken" schrijft alle afgesloten dagen plus instellingen naar `skitracker-backup-JJJJ-MM-DD.json` en opent het deelmenu (Drive, mail).
  - "Terugzetten" kiest een bestand en voegt alleen dagen toe die nog niet bestaan (herkend aan de starttijd). Er wordt nooit iets verwijderd.
  - Op het startscherm verschijnt een herinnering zodra 2 of meer dagen geen back-up hebben.
- **Meldingen** (`src/notify.ts`, `expo-notifications`), aangeroepen vanuit de achtergrondtaak:
  - Herinnering om te stoppen, standaard **aan**: één melding als je na 15:00 langer dan 60 minuten stilstaat (< 1,5 m/s), of als de opname al meer dan 13 uur loopt.
  - Melding na elke afdaling, standaard **uit** op verzoek van de gebruiker: hoogstens één keer per 45 s wordt het laatste uur of twee geanalyseerd.
  - Beide staan als schakelaar onder Instellingen → Meldingen.
  - Meldingentoestemming wordt gevraagd bij de start van een opname.
- **Seizoen en records** (`src/season.ts`, `SeasonScreen`):
  - De dagstatistieken worden bewaard in de tabel `summaries`, met een versienummer. Een hoger `SUMMARY_VERSION` laat ze opnieuw berekenen.
  - Seizoen loopt van juli tot juni.
  - Totalen per seizoen en 7 persoonlijke records; tik op een record en je opent die dag.
  - Na het stoppen verschijnt een melding als je die dag een nieuw record hebt gezet.
- **Wachttijd bij liften:**
  - In `analysis.ts` krijgt elke lift `wait` mee: de tijd tussen het einde van de afdaling ervoor en het instappen, mits ≤ 25 min (langer telt als pauze).
  - In de statistieken: `liftWait`, `avgLiftWait` en `maxLiftWait`.
  - Zichtbaar op het dashboard, in het dagoverzicht en per lift in de lijst.
  - Simulatie: gemeten 4m02s bij een echte wachtrij van 4m00s; 30 van de 30 geslaagd.

## Update: ronde 2 – pistenamen (OSM), offline kaart, afdalingen vergelijken
- **Piste- en liftdata** (`src/pistes.ts`, puur, getest):
  - Bron: alle `piste:type=downhill`-wegen en -relaties plus `aerialway`-lijnen uit OpenStreetMap.
  - Een piste die OSM in stukken heeft geknipt, wordt op naam + moeilijkheid weer één piste. Wegen die in een benoemde relatie zitten, tellen niet dubbel.
  - Pistevlakken (`area=yes`): een punt binnen het vlak ligt op afstand 0.
- **Koppelen:**
  - Elk GPS-punt van een afdaling gaat naar de dichtstbijzijnde piste binnen 30 m (lift: 40 m), met een meerderheidsfilter over 5 punten.
  - Aandeel per piste naar afgelegde afstand. Hoofdpiste vanaf 30% (lift: 50%). Een afdaling over meerdere pistes ziet eruit als "A → B".
  - Snelheid: een vooraf-filter op bounding box maakt het ~10× sneller, 27 ms voor 60 segmenten tegen 400 pistes (Node).
- **Laden en cache** (`src/osm.ts`):
  - Overpass API, met een tweede server als reserve. Gebied: de runs en liften van de dag ±2 km (niet de autorit). Boven 0,5° wordt overgeslagen.
  - Opgeslagen in de tabel `osm_areas`. Een volgende dag in hetzelfde gebied gebruikt de cache, ook offline.
  - De koppelingen van afgesloten dagen gaan naar `run_piste`, voor vergelijkingen over meerdere dagen. Eerdere dagen worden 4 s na het openen van de app op de achtergrond bijgewerkt, en dat stopt bij geen internet.
- **In de app:**
  - Dag: pistenaam met kleurstip per afdaling, liftnaam per lift, blokken "Per piste" (aantal, hoogtemeters, beste gemiddelde, top) en "Per lift" (aantal, gem. wachttijd).
  - Afdaling: pistenaam en "Op deze piste": alle keren op die piste over alle dagen, met plaats op gemiddelde snelheid en de beste waarden gemarkeerd. Er wordt op gemiddelde snelheid vergeleken, want afdalingen beginnen niet altijd op hetzelfde punt.
  - Seizoen: "Meest gereden pistes".
- **Offline kaart:**
  - Leaflet zit nu in de app (`src/leafletAsset.ts`, gegenereerd door `scripts/embed-leaflet.ts`) in plaats van van unpkg.
  - De laag "Pistes" tekent de opgeslagen OSM-pistes in pistekleur, met liften gestippeld en naam bij aantikken. Zonder OSM-data valt hij terug op de OpenSnowMap-tegels.
  - De WebView gebruikt `cacheMode=LOAD_CACHE_ELSE_NETWORK`: kaarttegels die je eerder online zag, blijven offline beschikbaar.
  - Getest in Chromium met alle netwerk geblokkeerd: Leaflet laadt, de pistelaag en het spoor worden getekend, geen JS-fouten.
- **Bewust niet gedaan: kaarttegels vooraf in bulk downloaden.** De gebruiksvoorwaarden van OpenTopoMap, Esri en CARTO staan bulk-download niet toe. Echte offline achtergrondkaarten vragen een eigen tegelbron, bijvoorbeeld een MBTiles-bestand dat je zelf maakt.
- **Test:** `scripts/pistes-test.ts` (draait ook in CI) gebruikt een synthetische dag met pistes langs het echte pad, lokpistes op 80 m afstand, een gesplitste piste en een relatie. 20 van de 20 seeds slagen.

## Update: ronde 3 – hoogte boven zeeniveau, barometer, accubesparing, automatisch starten
- **Hoogte was ~49 m te hoog:**
  - Android/expo-location geeft de hoogte boven de WGS84-ellipsoïde, niet boven zeeniveau. In St. Anton scheelt dat +48,9 m, in Zermatt +52,5 m.
  - Nu trekt `correctAltitude()` in `src/analysis.ts` de EGM96-geoïdehoogte af. Die komt uit `src/geoid.ts` met een raster van 1° (`src/geoidGrid.ts`, 130 kB, gem. fout 0,2 m).
  - Opgeslagen punten blijven ruw. De correctie zit in de analyse en de GPX-export, dus ook oude dagen kloppen nu.
  - `SUMMARY_VERSION` → 3, zodat seizoen en records opnieuw worden berekend.
- **Barometer:**
  - Of de OnePlus 12 er een heeft, is onduidelijk: GSMArena en PhoneArena noemen hem niet, twee andere specsites wel. De app controleert het daarom zelf (`Barometer.isAvailableAsync`) en toont het onder Instellingen → Opnemen.
  - Als hij er is: luchtdruk per punt (kolom `points.prs`, ook in de back-up).
  - `fuseBarometer()` kalibreert schaal (temperatuur, over de hele dag) en offset (weer, ±15 min) tegen GPS.
  - Test met −10 °C en een drukdaling van 1,5 hPa/u: RMS-fout 1,6 m tegen 8,0 m met alleen GPS.
- **Accubesparing (`src/gpsMode.ts`):**
  - GPS elke 2 s tijdens het skiën, elke 5 s in de lift (stijgt ≥ 0,5 m/s over 75 s en nog in de laatste 20 s), elke 10 s bij 4 min stilstand.
  - Terug naar 2 s meteen; naar trager hoogstens één keer per minuut.
  - Test (`gpsmode-test`, 15 seeds): 42% minder GPS-punten. Runs, liften, hoogtemeters, topsnelheid en wachttijden blijven gelijk, en elke afdaling draait binnen 15 s weer op volle snelheid.
  - **Standaard uit, gemarkeerd als test:** wisselen herstart de foreground service van expo-location. Als Android dat op de achtergrond weigert, laat expo-location de service los (gezien in `LocationTaskConsumer.kt`). Daarom schakelt de besparing zichzelf uit met een melding als het eerste punt na een wissel meer dan 3 min te laat komt. De app openen herstelt de service.
- **Automatisch starten (`src/autostart.ts`):**
  - Geofences rond de skigebieden uit eerdere dagen (de opgeslagen OSM-gebieden; straal = halve diagonaal + 500 m, 1,5 tot 15 km).
  - Bij binnenkomst tussen 7:00 en 16:00 start de opname met een melding. Voorwaarden: nog niets opgenomen vandaag, één keer per dag.
  - Android staat een foreground service toe vanuit een geofence-event. Lukt het toch niet, dan komt er een melding "Open de app en tik op Start".
  - Vereist "Altijd toestaan" voor locatie; Instellingen toont dit, met een knop naar de Android-instellingen.
  - Standaard aan. Werkt pas vanaf de tweede dag in een gebied.
- Getest: tsc, alle 4 testscripts, `expo export` (916 modules) en `expo prebuild`. De permissies zijn ongewijzigd en er is geen nieuwe permissie nodig.

## Update: ronde 4 – import, calorieën, weer, lawinebulletin, afspelen, deelafbeelding
Strava en Health Connect zijn op verzoek van de gebruiker geparkeerd.
- **Import uit Ski Tracks** (`src/importTrack.ts`, knop onder Instellingen → Back-up):
  - GPX: `trkpt` of `rtept` met tijd, eventueel `<speed>`.
  - KML: `gx:Track`. Een LineString met TimeSpan krijgt tijden verdeeld per stuk, met een waarschuwing. Een KML zonder tijden wordt afgewezen met uitleg.
  - Elk bestand wordt per kalenderdag gesplitst. Hoogte boven zeeniveau gaat terug naar ruwe GPS-hoogte (+ geoïde). Dagen die overlappen met een bestaande dag worden overgeslagen. Daarna komen de pistenamen en geofences.
- **Gevonden en opgelost:** een GPX zonder GPS-snelheid gaf 5 in plaats van 6 runs en +8 km/u topsnelheid, omdat positieruis over 2 s als loopsnelheid telde.
  - `estimateSpeed` gebruikt nu buren op minstens ±4 s. Resultaat: 6/6 runs en topsnelheid 74,9 tegen 74,7 km/u.
  - De hoogtemeters wijken 3,9% af van de opname met GPS-snelheid; de werkelijke waarde (2000 m) ligt ertussen.
- **Calorieën:** MET volgens het Compendium (skiën 4,3/5,3/6,8 naar gemiddelde snelheid, lift 1,8, wachtrij 2,0, rest 1,8) maal tijd. Opgeslagen als `metHours` in DayStats (`SUMMARY_VERSION` 4); kcal = metHours × gewicht.
  - Gewicht onder Instellingen → Profiel, standaard 75 kg.
  - Te zien op het startscherm, per dag, per seizoen en op de deelafbeelding.
- **Weer** (`src/weather.ts`):
  - Open-Meteo zonder key. Twee punten op dezelfde plek: de hoogte van je hoogste en je laagste punt.
  - Toont temperatuur min/max boven en in het dal, wind en windstoten boven, verse sneeuw in de 48 u ervoor, sneeuw tijdens de dag, nulgradengrens en het overheersende weertype.
  - Per dag bewaard (`setting:weather:<id>`); voor vandaag wordt het na 30 min ververst. Dagen ouder dan 85 dagen komen uit de archief-API.
- **Lawinebulletin** (`src/avalanche.ts`):
  - Alleen voor vandaag: links naar de officiële dienst bij je positie (grove vakken per dienst), plus altijd de EAWS-kaart.
  - Bewust geen eigen gevarencijfer: dat zou per dienst een andere API vragen, en een fout cijfer is gevaarlijker dan een link.
- **Afspelen:** knop "▶ Afspelen" op de dagkaart.
  - Een stip volgt de dag met klok, snelheid en afdaling/lift, op 60×, 300× of 1000×. Pauzes van 5 min of meer worden overgeslagen en de kaart schuift mee.
  - Getest in Chromium: geen JS-fouten.
- **Deelafbeelding** (`src/components/ShareCard.tsx`, `react-native-view-shot`):
  - PNG van 1080×1350 met de route getekend uit je GPS-punten (geen kaarttegels), 3 grote cijfers en 4 kleine, in je gekozen stijl.
  - Delen via het Android-deelmenu.
- **Tests:** `scripts/round4-test.ts` (draait ook in CI) gebruikt nep-Open-Meteo-data in het gedocumenteerde formaat, omdat Open-Meteo vanuit deze omgeving geblokkeerd is. Ook getest: tsc, alle 5 testscripts en `expo export` (924 modules).
- **Niet getest:** de deelafbeelding en het weer op een echte telefoon. react-native-view-shot is een native module; de CI-build laat zien of hij compileert.

## Update: startscherm opnieuw ingedeeld (feedback build 12)
- **Dagenstrip bovenaan:**
  - Een horizontale strip onder de titel (`DayStrip` in `App.tsx`) toont de dag die nu loopt met een rode stip en "loopt nu", en daarna eerdere dagen als "Gisteren", "wo 3 dec" enzovoort, elk met hoogtemeters en het aantal afdalingen uit de samenvatting.
  - Tik op een dag om het dashboard naar die dag te wisselen. Het laatste kaartje, "Seizoen", opent totalen en records.
- **Verwijderd van het startscherm:** de grote knop "Start skidag" (de Start-knop rechtsboven blijft), de knop "Seizoen en records", de lijst "Eerdere dagen" en de back-upmelding.
- **Back-upherinnering:** staat nu in Instellingen → Back-up ("N skidagen staan alleen op deze telefoon"). Op het tandwiel verschijnt een rode stip zolang 2 of meer dagen geen back-up hebben.
- **Bekijken tijdens een opname:** kijk je tijdens het opnemen naar een eerdere dag, dan stopt het automatisch verversen. De knop Stoppen staat alleen bij de dag die loopt.
- **Barometer:** de gebruiker meldt dat de OnePlus 12 er geen heeft. De hoogte komt dus uit GPS, gecorrigeerd naar zeeniveau; de barometercode blijft inactief.
- Getest: tsc, `expo export`, simulate. Visueel nog niet gecontroleerd op een telefoon.

## Update: designronde (build 14)
- **Dagscherm in tabbladen:**
  - Tabbladen Overzicht (tegels, profielen, cijfers), Afdalingen (per piste, per lift, lijst), Kaart (460 px hoog, met afspelen) en Weer (weer en lawinebulletin). De tabbalk blijft bovenaan staan als je scrolt.
  - Elke afdaling heeft een snelheidsbalkje, relatief aan de snelste van de dag.
  - Delen, GPX, naam wijzigen en verwijderen zitten nu in het ⋯-menu rechtsboven (een bottom sheet).
- **Beweging:**
  - Schermen faden en schuiven in (220 ms); terug naar home schuift vanaf links.
  - Dag- en afdalingsschermen tonen eerst een spinner ("Dag analyseren…") en rekenen daarna. Afgesloten dagen worden in het geheugen bewaard, dus heen en weer tussen dag en afdaling rekent niet opnieuw.
  - De topsnelheid telt op bij het wisselen van dag.
  - Trillingen (expo-haptics) bij Start, bij Stoppen na het vasthouden, bij nieuwe records en bij het wisselen van tabblad.
- **Lege toestanden:**
  - Welkomstkaart bij het eerste gebruik.
  - "–" in plaats van 0 zonder data.
  - Grafieken pas vanaf 2 min data.
  - Na Stoppen, bij minder dan 3 min of minder dan 20 GPS-punten, vraagt de app of de opname weg mag.
- **Grafieken:** tik of sleep op het hoogte- of snelheidsprofiel voor een lijn met tijd en waarde (`src/components/scrub.tsx`).
- **Groot scherm:** de knop "Groot scherm (handschoenen)" verschijnt tijdens een opname.
  - Toont de snelheid in ~180 pt, plus hoogte, hoogtemeters omlaag, afdalingen, km en de klok.
  - Het scherm blijft aan via expo-keep-awake, alleen zolang dit scherm open is.
- **Thema's:**
  - Snelheidskleuren op de kaart, groen/oranje pistekleuren en de kleur van de opnamemelding komen uit het thema.
  - Knoppen gebruiken geen hoofdletters meer.
- Nieuwe pakketten: `expo-haptics`, `expo-keep-awake`. Beide zijn Expo-modules zonder config plugin; de prebuild in CI linkt ze automatisch.
- Getest: tsc, alle vijf testscripts, `expo export`. Visueel nog niet gecontroleerd op een telefoon.

## Update: kaartfix na build 14 (build 15)
- **Kaartlagen Licht en Donker:** op de telefoon toonden die alleen "API KEY REQUIRED", want CARTO vraagt nu een sleutel voor zijn basemaps.
  - Beide lagen gebruiken nu Esri's grijze "Canvas"-kaarten: een ondergrond plus een laag met namen.
  - Daarvoor is geen sleutel nodig en het is dezelfde server als Satelliet. Esri levert tegels tot zoom 16; daarboven vergroot Leaflet ze.
  - Getest in headless Chromium: geen JS-fouten, en wisselen tussen lagen vraagt de juiste URL's op. De tegels zelf kon ik vanuit de container niet laden (host geblokkeerd).
- **Begintijd 20:31–20:31 met 8m25s:** Android gaf direct na Start een gecachte GPS-positie door van minuten eerder.
  - De locatietaak slaat punten van meer dan 5 s vóór de start nu over.
  - Bij het inlezen van een dag worden zulke punten ook genegeerd, dus de testopname van 8 december is ook rechtgezet.
- **Dagtitel:** krimpt nu tot hij past, in plaats van afgekapt te worden ("DINSDAG 8 DEC…").

## Update: pistes vooraf downloaden (build 16)
- **Nieuw blok in Instellingen → Pistes offline:**
  - "Pistes hier downloaden" haalt alle pistes en liften binnen 10 km van je huidige positie uit OpenStreetMap. De plaatsnaam komt via de Android-geocoder.
  - Of zoek een plaats ("St. Anton", "Val Thorens"); de plaats wordt opgezocht via OpenStreetMap Nominatim. Zo kun je thuis of in het hotel op wifi downloaden.
  - De kaart toont of je op wifi of mobiele data (4G/5G) zit, via `expo-network`.
  - Een lijst toont de opgeslagen gebieden: aantallen, MB en datum. Verwijderen kan met × of door het gebied lang ingedrukt te houden.
  - Is er niets te vinden (bijvoorbeeld thuis), dan meldt de app "Geen pistes of liften gevonden" en slaat hij niets op.
- **Opslag:** de bestaande tabel `osm_areas` heeft een nieuwe kolom `name`. Bij een gebied dat automatisch voor een skidag is geladen is die leeg; bij een gedownload gebied staat de plaatsnaam erin.
- **Automatisch starten:** gebruikt alleen gebieden van echte skidagen (`name IS NULL`). Een gedownload vak van 10 km omvat ook het hotel; als geofence zou de opname dan in het dorp starten, of nooit, omdat je er al binnen bent.
- **Kaartachtergrond:** valt hier niet onder. Topo en Satelliet blijven gewoon gecachet voor plekken die je eerder bekeek.
- Getest: tsc, de vijf testscripts, `expo export`. Het downloaden zelf niet: Overpass en Nominatim zijn geblokkeerd vanuit de container.

## Update: mooiere kaarten voor de Dolomieten (build 17)
- **Nieuwe laag "Terrein":** Esri World Topo Map, een topokaart met reliëf, wereldwijd.
- **Licht en Donker:** krijgen nu Esri-reliëfschaduw erdoorheen.
  - Bij Licht met de blend-modus `multiply` (dekking 45%), bij Donker met de donkere variant en `screen` (dekking 35%).
  - De bergen zijn daardoor zichtbaar in plaats van een vlakke grijze kaart.
- **Nieuwe laag "Luchtfoto":** de luchtfoto van Zuid-Tirol uit 2023, ongeveer 20 cm, van de Autonome Provinz Bozen (CC BY 4.0).
  - Via WMS (`geoservices.buergernetz.bz.it/mapproxy/p_bz-Orthoimagery/wms`, laag `Aerial-2023-RGB`, EPSG:3857).
  - De knop verschijnt alleen als het midden van je track in Zuid-Tirol ligt: lat 46,20–47,11 en lon 10,36–12,50. Dat omvat Val Gardena.
  - De URL en de projectie komen uit de OSM Editor Layer Index (`sources/europe/it/SouthTyrol-Orthofoto-2023.geojson`).
- **Satelliet:** gaat nu tot zoom 19, met tegels tot 18.
- Getest in headless Chromium met een track die naar Val Gardena is verschoven: geen JS-fouten, alle lagen vragen de juiste URL's op en de WMS-aanvraag gebruikt EPSG:3857 met een correcte bbox. De beelden zelf kon ik niet bekijken: de hosts zijn geblokkeerd vanuit de container.

## Update: ronde 6 – pistes verzamelen, stoppen bij het hotel, vakantie-overzicht (build 18)
- **Pistes verzamelen** (`src/collect.ts`, `CollectScreen` in `App.tsx`):
  - Opgeslagen OSM-gebieden waarvan de middelpunten binnen 25 km van elkaar liggen, vormen samen één regio. Pistes worden geteld op sleutel (naam + moeilijkheid), dus overlappende gebieden tellen een piste maar één keer.
  - Pistes zonder naam tellen niet mee; dat zijn vooral verbindingsstukken.
  - In Seizoen staat per regio een rij met percentage en balk. Het scherm toont % gereden, een balk per kleur, een kaart (gereden = dik in de eigen kleur, nog niet = dun gestippeld) en de lijsten "Nog te doen" en "Gereden" (met aantal dagen).
  - De nieuwe tabel `piste_done` slaat per dag álle pistes op waar een afdaling overheen ging: het hoofddeel plus delen met minstens 20% aandeel. `PISTE_VERSION` is naar 2 gegaan, zodat de achtergrondtaak bij het opstarten alle eerdere dagen opnieuw koppelt. Met opgeslagen gebieden werkt dat offline.
  - De regionaam is de naam van een gedownload gebied, anders "Gebied bij <meest gereden piste>".
- **Automatisch stoppen bij het hotel** (`src/hotel.ts`, `checkHotel` in `src/tracking.ts`, `HotelSetting` in Instellingen → Opnemen):
  - Je stelt het hotel in met "Ik ben nu bij mijn hotel"; de app vraagt een GPS-nauwkeurigheid van 100 m of beter en zoekt de straat en plaats op.
  - De opname stopt als alle voorwaarden gelden:
    - je was die opname verder dan 1 km van het hotel;
    - het is 14:00 of later;
    - de opname loopt minstens een uur;
    - je bent 3 minuten binnen 200 m van het hotel, met tot 50 m extra marge voor de GPS-nauwkeurigheid.
  - Punten met een onnauwkeurigheid boven 100 m tellen niet mee.
  - Daarna volgt de melding "Opname gestopt bij je hotel". De tussenstand wordt per opname bewaard in `hotelState:<id>`.
- **Vakantie-overzicht** (`src/trips.ts`, `TripScreen`):
  - Skidagen horen bij dezelfde vakantie zolang er niet meer dan 2 rustdagen tussen zitten.
  - Het scherm toont totalen (`sumStats`: sommen, maxima, gemiddelden opnieuw berekend), één kaart met alle sporen (`mergeAnalyses`), een lijst van de dagen met balkjes en de beste dag, en een deelafbeelding via dezelfde ShareCard.
  - De naam is te wijzigen via ⋯ en wordt bewaard in `name:trip:<eerste dag-id>`.
  - Je opent het scherm via de chip "Vakantie" in de dagenstrip (zodra de laatste vakantie 2 of meer dagen heeft) of via Seizoen → Vakanties.
- Bij de kaart: een collect-modus in `buildMapHtml`, en de legenda verschijnt nu ook als er geen spoor is.
- Getest:
  - Nieuw script `scripts/round6-test.ts`, ook in CI. Het test het groeperen van vakanties en rustdagen, de som- en maximumstatistieken, het samengevoegde spoor, regio's met ontdubbeling, percentage en kleuren, en vijf hotelscenario's: stoppen na 3 min, niet bij de lunch, niet als je nooit weg was, niet bij langslopen, en niet bij slechte GPS.
  - Verder tsc, alle testscripts en `expo export`.
  - De verzamelkaart is in Chromium bekeken (geen fouten).
  - Visueel nog niet gecontroleerd op een telefoon.

## Update: ronde 7 – berghutten en lunch, dichtbij nog te doen, wachttijd per lift, weer morgen, foto's (build 19)
- **Berghutten en lunch** (`parseHuts` en `findBreaks` in `src/pistes.ts`):
  - De Overpass-query haalt nu ook `tourism=alpine_hut|wilderness_hut` en `amenity=restaurant|fast_food|cafe|bar|pub` op (nodes én gebouwen).
  - Restaurants, cafés en bars tellen alleen binnen 150 m van een piste of lift, zodat de restaurants in het dorp wegvallen; berghutten tellen altijd.
  - Gebieden die al opgeslagen waren krijgen de hutten bij de eerstvolgende start met internet (`refreshHuts`, alleen de huttenquery).
  - Op de kaart staan oranje bolletjes voor restaurants en bruine voor berghutten, met een popup.
  - Pauzes van 15 min of langer tussen twee afdalingen of liften worden gekoppeld aan de hut binnen 150 m van je mediane positie. De langste pauze van 25 min of langer die 11:00–15:00 overlapt is de lunch.
  - Het kaartje "Pauzes" staat in Dag → Overzicht.
- **Dichtbij, nog niet gereden** (`nearbyTodo` in `src/collect.ts`):
  - Kijkt naar pistes zonder naam-match in je gereden lijst, gesorteerd op afstand, met een lift waarvan het topstation binnen 250 m van de piste ligt. OSM tekent liften van dal naar top.
  - Tijdens een opname staan de 3 dichtstbijzijnde op het startscherm; die worden opnieuw berekend als je ongeveer 200 m verder bent. In het verzamelscherm staan er 5 (op basis van je laatst bekende positie).
  - De regio's staan in een cache in het geheugen (`regions()`), die wordt geleegd na een download, een verwijdering en de opstarttaken.
- **Wachttijd per lift** (`liftWaits`): per lift met 2 of meer ritten de gemiddelde wachttijd en balkjes per instapuur (8–16 uur); rood is meer dan 5 min. Staat in Seizoen → Wachttijd per lift. De bron is `run_piste.wait`.
- **Weer morgen** (`summarizeTomorrow` en `tomorrowWeather` in `src/weather.ts`):
  - Een Open-Meteo-verwachting voor morgen 9:00–16:00 lokale tijd, op het hoogste punt van je laatste dag en in het dal.
  - Toont temperatuur, lucht, wind en stoten, verse sneeuw (48 uur vóór 9:00), sneeuw overdag, zicht, bewolking en nulgradengrens. Een uur gecachet; offline wordt de laatste voorspelling voor dezelfde datum getoond.
  - Staat op het startscherm als de getoonde dag minder dan 3 dagen oud is en er geen opname loopt.
- **Foto's op de kaart** (`src/photos.ts` puur, `src/photoLibrary.ts` met expo-media-library/legacy):
  - Foto's van 10 min vóór tot 10 min na de dag, geplaatst op het spoor via de tijd (dichtstbijzijnde punt binnen 3 min). Locatiegegevens in de foto zijn dus niet nodig.
  - Op de kaart staan 📷-pins; een tik stuurt een postMessage naar de app, die de foto groot opent met de tijd en de afdaling. Onder de kaart staat een rij miniaturen.
  - De eerste keer met een knop (toestemming alleen voor foto's: `granularPermissions: ["photo"]`); daarna laden ze automatisch.
  - Nieuwe permissies in het manifest: READ_MEDIA_IMAGES en READ_MEDIA_VISUAL_USER_SELECTED (gecontroleerd met een lokale prebuild).
- Getest:
  - Nieuw script `scripts/round7-test.ts`, ook in CI. Het test hutten (dorpsrestaurant en naamloos café vallen weg), pauzes en lunch met hut, dichtbij met lift, wachttijden per uur, de weersamenvatting voor morgen en foto's op tijd.
  - Fotopins en de postMessage zijn in Chromium getest.
  - Verder tsc, alle testscripts en `expo export`. Op een telefoon nog niet gecontroleerd.

## Update: designronde 2 – dagverhaal, deelstijlen, vegen, grafieken, kaart, medailles, zon-modus, seizoensoverzicht (build 20)
- **Dagverhaal** (`src/story.ts`, tabblad Verhaal bij een dag):
  - Een tijdlijn van start, elke lift (met wachttijd), elke afdaling (met pistenaam en kleur), pauzes/lunch met de hut, foto's en het einde.
  - Labels: snelste, langste en meeste hoogtemeters. Een tik op een foto opent die groot.
- **Deelafbeelding in 3 stijlen** (`src/components/ShareCard.tsx`):
  - Kaart (vierkant), Story 9:16 (voor Instagram/WhatsApp-status) en Met foto: je eigen foto van die dag als achtergrond met witte route. "Andere foto" wisselt de foto.
  - Wordt opgeslagen als PNG van 1080 px breed.
- **Vegen:** naar links of rechts vegen op een dag gaat naar de vorige of volgende dag; bij een afdaling naar de vorige of volgende afdaling. Een veeg telt pas bij een horizontale beweging van 80 px of meer, zodat scrollen en grafiek-scrubben blijven werken.
- **Grafieken:** het hoogteprofiel kleurt per afdaling in de pistekleur, liften zijn gestreept, onder de lijn zit een verloop en er staat een 🍽️-markering bij de lunch.
- **Kaart:**
  - Het spoor tekent zich in 1,4 s op (alleen in de weergave Soort).
  - Er zijn vlaggen ▶ en 🏁 voor start en finish, en een gloed rond de snelste afdaling.
  - `<meta charset="utf-8">` is toegevoegd. Zonder die regel liet Chromium de emoji's en het ©-teken als rommel zien.
- **Medailles** (`src/medals.ts`):
  - Het zijn 16 medailles: eerste dag, 5.000/10.000 hm op een dag, 80/100 km/u, 30 afdalingen, 50 km, vroege vogel (start vóór 8:45), tot de laatste lift (na 16:30), eerste zwarte piste, 25/50/100 verschillende pistes, 5 dagen op rij, 100.000 hm in totaal, en de helft van een skigebied.
  - Seizoen → Medailles toont een raster: behaalde medailles in kleur met datum, de andere grijs met voortgang. Een tik op een behaalde medaille opent die dag.
  - Na het stoppen van een opname verschijnt een pop-up met stuiter-animatie en trilling als je iets nieuws haalde.
  - Bij de eerste start met deze versie gelden alle al behaalde medailles als gezien (`medalsSeen`). Daardoor komt er geen pop-up voor oude dagen.
- **Zon-modus en automatisch donker** (Instellingen → Stijl):
  - Zon-modus maakt de tekst 15% groter, geeft maximaal contrast (zwart/wit) en dikkere randen.
  - Automatisch donker schakelt na zonsondergang over naar Gletsjer (donker). De zonnestand wordt berekend met de NOAA-formule op je laatste positie; er is geen internet voor nodig.
- **Laden:** skeleton-blokken terwijl een dag wordt berekend, en pull-to-refresh op het startscherm.
- **Seizoensoverzicht met fotocollage** (nieuw scherm via Seizoen, `src/recap.ts`):
  - De kaart is groot en heet "Je seizoen zit erop!" zodra je laatste skidag meer dan 14 dagen geleden is of het mei–oktober is. Anders heet ze gewoon "Seizoensoverzicht".
  - Een deelbare kaart met het seizoen, skidagen, hoogtemeters, km en topsnelheid. Daaronder een collage van maximaal 12 foto's, verdeeld over al je skidagen en over de dag (`pickCollage`), plus favoriete piste, favoriete hut, beste dag en de emoji's van je medailles.
  - Daaronder staan de hoogtepunten: beste dag, favoriete hut (de meeste minuten pauze, berekend per dag zonder de UI te blokkeren), de 3 vaakst gereden pistes, totalen, vakanties en de medailles van dat seizoen.
  - Nieuw in `src/osm.ts`: `topPistesBetween` (favoriete pistes binnen het seizoen).
- Getest:
  - Nieuw script `scripts/design2-test.ts`, ook in CI, met 39 checks: dagverhaal, alle medailles inclusief de reeks die breekt bij een gat, zonnestand in Ortisei (12:00 → 20,5°, 17:15 donker, 06:30 donker), zon-modus voor alle 3 thema's, seizoensgrenzen, collage-keuze en favoriete hut.
  - Kaartanimatie in Chromium: na 150 ms zijn 1.396 punten getekend, aan het eind 3.555, met 1 gloedlijn, de vlaggen en de fotopin.
  - Verder tsc, alle 8 testscripts en `expo export`. Op een telefoon nog niet gecontroleerd.

## Update: pistekaart met routeplanner (build 21)
- **Pistekaart** (nieuw scherm; kaarticoon rechtsboven op het startscherm, en de knop "Pistekaart" in het grote live-scherm):
  - Toont alle pistes, liften en hutten van het skigebied uit de opgeslagen OSM-data (werkt offline), in pistekleur.
  - Vanaf zoom 15 komen er pistenamen, liftnamen en pijlen in de skirichting bij.
  - Je positie is een blauwe stip die live meebeweegt; ◎ centreert de kaart weer op jou.
  - Het skigebied is het gebied waar je nu bent, anders dat van je laatste skidag. Bij meerdere gebieden kies je met chips.
  - Basiskaart: standaard Terrein, en Luchtfoto in Zuid-Tirol. De keuze wordt apart onthouden van de dagkaart.
- **Route plannen** (`src/route.ts`, puur):
  - Doel kiezen:
    - Tik op een piste ("Route naar begin van deze piste"), op een lift of op een hut.
    - Of tik ergens op de kaart ("Route hierheen" / "Start hier").
    - Of zoek op naam.
  - Moeilijkheid: chips "Tot blauw", "Tot rood" en "Ook zwart" (onthouden als `routeLevel`). Pistes zonder moeilijkheidsgraad tellen als blauw. Freeride telt nooit mee.
  - Graaf:
    - Pistes alleen omlaag. OSM tekent pistes in de skirichting; een piste die duidelijk bij een liftdal begint en bij een liftboven eindigt, wordt omgedraaid.
    - Liften alleen van dal naar top.
    - Overstappen kan lopend binnen 35 m, of binnen 90 m van een liftstation.
    - Lange stukken worden opgedeeld in knopen om de 40 m.
  - Omhoog lopen over een piste kan (0,3 m/s), maar alleen als er niets anders is. De route waarschuwt dan in rood.
  - Tijdschatting: skiën 5–7 m/s afhankelijk van de moeilijkheid, liften per type (gondel 5 m/s, stoeltjeslift 2,5 m/s) plus 2 min wachten, lopen 1 m/s.
  - Stappenlijst: "Neem <lift>", "Skiën: <piste>" (kleur, afstand, minuten), lopen en omhoog lopen. Tik op een stap om in te zoomen.
  - De route wordt opnieuw berekend als je 60 m verder bent.
  - Gebieden die alleen uit je eigen skidagen komen zijn misschien onvolledig. Daarvoor staat er een knop "Download het hele gebied (10 km)".
- `mergeAreas` voegt overlappende opgeslagen gebieden samen zonder dubbele lijnen.
- `BASES_JS` en `DIFF_COLOR` worden nu gedeeld door de dagkaart en de pistekaart (`src/mapHtml.ts`). De pistekaartpagina staat in `src/pisteMapHtml.ts` en het component in `src/components/PisteMap.tsx`. Positie en route worden met injectJavaScript in de pagina gezet, zodat die niet herlaadt.
- Getest:
  - `scripts/route-test.ts` (ook in CI), op een verzonnen gebied met 2 liften en 6 pistes. Getest worden: dorp → zwarte piste via gondel, verbinding en stoeltjeslift; naar een hut; "tot blauw" mijdt rood; rood is sneller als het mag; een omgekeerd getekende piste wordt rechtgezet; zonder lift wordt er geklommen en gewaarschuwd; een onbekend doel; "je bent er al"; samenvoegen zonder dubbelen; een groot gebied (5.740 knopen: graaf 46 ms, route 1 ms).
  - In Chromium: namen, pijlen, popups, "Route hierheen" en "Start hier" sturen het juiste bericht naar de app, en de route wordt getekend.
  - De dagkaart werkt nog (animatie, vlaggen, gloed). Verder tsc, alle 9 testscripts en `expo export`.
  - Niet getest met echte Val Gardena-data: Overpass is vanuit de container niet bereikbaar. Op de telefoon nog niet gecontroleerd.

## Update: tochten vooraf plannen en navigeren (build 22)
- **Tocht plannen** (pistekaart → kaart "Tocht met meerdere stops"):
  - Met de schakelaar aan wordt elke keuze een extra stop: tik op de kaart of zoek. Daarmee stippel je bijvoorbeeld hotel → Seceda → hut → Saslong → dorp uit. De stops staan in een lijst met ✕ en op de kaart als genummerde bolletjes, met een 🏁 bij de laatste.
  - Startpunt: "Vanaf mijn positie", "Vanaf hotel" (als het hotel is ingesteld) of "Start hier" op de kaart. Zo kun je 's avonds vanuit het hotel plannen.
  - De route wordt per stop doorgerekend (`planTour` in `src/tour.ts`). Bij een onbereikbare stop staat er welke het is. In de stappenlijst staat telkens "✓ Stop n: …".
  - Met "Bewaar" geef je de tocht een naam. Hij komt in "Mijn tochten" (setting `tours`), met openen, ▶ navigeren en ✕ verwijderen.
- **Navigeren** (nieuw scherm, ▶ Navigeer):
  - Bovenaan staat de huidige stap groot: icoon of pistekleur, "Neem …" / "Skiën: …", nog X m. Daaronder "Daarna: …".
  - De kaart volgt je op zoom 16 en de huidige stap is geel gemarkeerd. Met slepen stopt het volgen; ◎ zet het weer aan.
  - Onderaan staat "Stap 3 van 9 · nog 4,2 km · aankomst ≈ 11:42", met de knoppen Overzicht, Stappen (lijst met de huidige stap gemarkeerd) en Stop.
  - Bij een nieuwe stap trilt de telefoon kort; bij een bereikte stop krijg je een groene melding met trilling. Aan het eind staat "🏁 Je bent er!".
  - Ben je verder dan 70 m van de route (150 m bij een lift), dan verschijnt een rode balk. Na 25 s wordt er automatisch een nieuwe route berekend vanaf je positie naar de stops die nog over zijn (hooguit eens per 30 s); dat kan ook direct met de knop "Nieuwe route".
  - De voortgang (`follow`) kijkt alleen 150 m terug en 2,5 km vooruit, zodat een route die twee keer langs dezelfde plek komt niet verspringt.
  - Het scherm blijft aan. Navigatie werkt los van een opname: start de opname zelf als je de dag wilt bijhouden.
- Getest:
  - `scripts/tour-test.ts` (ook in CI): een tocht met 3 stops, stops in volgorde, een onbereikbare stop, en volgen langs de hele route met GPS-ruis (nooit terug, niet vooruit springen bij het tweede bezoek aan het dorp, alle stappen bezocht, klaar aan het eind). Verder de start, de resterende tijd, afwijken na 35 s, terugkomen en de resterende stops.
  - In Chromium: stopnummers, navigatiezoom op je positie, gele markering en Overzicht. De blauwe stip lag eerst onder de route en ligt nu erboven.
  - Verder tsc, alle 10 testscripts en `expo export`. Op de telefoon nog niet gecontroleerd.

## Update: gesproken navigatie zoals een Garmin (build 23)
- **Manoeuvres** (`src/guidance.ts`, puur):
  - Elke stap wordt een manoeuvre met richting. De bocht wordt berekend uit de koers 40 m vóór en 40 m na het punt: rechtdoor <25°, aanhouden <60°, links-/rechtsaf <135°, anders scherp.
  - Pistenummers: OSM-`ref` stond al vóór de naam ("5 Saslong"). Dat wordt gesproken als "piste 5, Saslong" en getoond als "Piste 5 · Saslong".
  - Teksten:
    - "Neem nu de Gondel Alpha." / "Neem nu lift Ciampinoi."
    - "Na de lift rechtsaf naar piste 7, Verbinding, blauw."
    - "Rechtsaf. Neem nu piste 5, Saslong, rood."
    - "Loop 80 meter naar …"
    - "Stop 2 bereikt: …"
    - "Je bent er: …"
  - Splitsingen binnen een piste: waar een andere piste bergaf afsplitst (gedeelde OSM-knoop), zegt de app "Links aanhouden, blijf op piste 7, Verbinding". Op het scherm staat "niet naar <andere piste>". Er wordt minstens 80 m van begin en eind en 150 m tussen twee splitsingen aangehouden.
  - Een kort stuk lopen (<60 m, bijvoorbeeld van de liftuitstap naar de piste) hoort bij de volgende stap en wordt niet apart genoemd.
  - Timing (`announcements`):
    - Vooraf: "Over 200 meter: lift X" / "Over 200 meter rechtsaf naar piste 5". Bij een splitsing 120 m vooraf.
    - Op 35 m de "nu"-zin, bij aankomst op 40 m.
    - Elke zin wordt één keer gezegd, en er wordt nooit meer dan 3 manoeuvres vooruit gekeken.
    - Op de lift komt al "Straks bij het uitstappen rechtsaf naar …".
- **Stem**:
  - expo-speech, Nederlands (`nl-NL`), via de spraakengine van de telefoon. Het is offline als de Nederlandse stem van Google is gedownload.
  - Aan/uit met 🔊/🔇 in het navigatiescherm (setting `navVoice`).
  - Bij afwijken zegt de app "Je wijkt af van de route" en daarna "Nieuwe route berekend."
- **Scherm**:
  - Bovenaan groot, Garmin-stijl: een pijl die de bocht toont (of 🚡/🏁), de afstand tot de volgende manoeuvre ("200 m", "nu"), de pistenaam en een hint zoals "rechts aanhouden · rood".
  - Kleiner daaronder: "Nu: Skiën: … · nog 850 m".
- Tik op een bewaarde tocht om meteen te navigeren. "Bewerk" opent hem op de kaart.
- In `Leg` (`src/route.ts`) staan nu ook de graafknopen (`nodes`), nodig voor de splitsingen.
- Getest:
  - `scripts/guidance-test.ts` (ook in CI): uitspraak van pistenummers, bochten, de volgorde lift → piste → splitsing → lift → aankomst, "Na de lift rechtsaf naar piste 7, Verbinding, blauw" en "Links aanhouden, blijf op piste 7" bij een afsplitsende piste. Bij het afrijden van de route wordt alles precies één keer gezegd, de waarschuwing komt 150–200 m voor de lift, en de aankomst komt als laatste.
  - Verder tsc, alle 11 testscripts en `expo export`. Het manifest van expo-speech bevat de TTS-query die Android 11+ nodig heeft.
  - Op de telefoon nog niet gecontroleerd, en ook niet hoe de stem klinkt.

## Update: auto-start werkte niet in de gondel (build 24)
- **Probleem (melding van de gebruiker, 9 dec):** de opname startte niet vanzelf in de gondel omhoog.
- **Oorzaak (waarschijnlijk):** auto-start gebruikte alleen grote geofences rond eerdere skidagen (straal = halve diagonaal van de dag + 500 m, minimaal 1,5 km). Het hotel in het dal ligt daarbinnen, en Android meldt alleen het moment van binnenkomen. Wie in het gebied overnacht, komt 's ochtends dus nergens "binnen". Mogelijke andere oorzaken die ik van hieruit niet kan zien: geen "Altijd toestaan" bij locatie, of OxygenOS die de geofence-meldingen tegenhoudt.
- **Oplossing:**
  - **Liftstations** (`src/stations.ts`, `stationList` in `src/autostart.ts`): er komen geofences van 150 m rond dalstations. Een melding komt zowel bij binnenkomen (je loopt naar de lift) als bij verlaten (de gondel gaat omhoog). De volgorde van kiezen:
    1. Liften die je eerder als eerste lift van de dag nam (uit `run_piste`).
    2. Andere liften die je nam.
    3. Dalstations het dichtst bij je hotel, of bij het begin van je laatste dag, binnen 15 km.
    - Maximaal 60 stations; stations binnen 150 m van elkaar tellen als één.
  - De grote gebieden blijven, maar maximaal 20, zodat het geheel binnen de Android-limiet van 100 geofences blijft.
  - Startregels (`shouldStart`): 7:00–15:59, één keer per dag, niet als er al een opname loopt of als je vandaag al skiede. Bij een station telt binnenkomen én verlaten, bij een gebied alleen binnenkomen.
  - **Ochtendmelding als vangnet** (`scheduleMorning`/`cancelMorning` in `src/notify.ts`):
    - Na een echte skidag (≥1 uur en >200 punten, gemeten in `stopTracking`, dus ook bij de hotel-auto-stop) wordt voor de volgende ochtend 08:30 een melding ingepland: "Goedemorgen! Gaan we skiën? Tik hier om de opname te starten."
    - Een tik opent de app en start de opname (HomeScreen; het laatst verwerkte antwoord wordt onthouden, zodat de opname niet bij elke start opnieuw begint).
    - Elke start, ook een automatische, annuleert de melding.
    - Aan/uit via Instellingen → Opnemen → Ochtendmelding.
  - In de instellingen staat nu "Actief voor N skigebieden en M liftstations".
- Getest:
  - `scripts/autostart-test.ts` (ook in CI): volgorde van de stations (eerste lift, gebruikte liften, dichtstbij het hotel), het dubbele station overgeslagen, een station te ver weg overgeslagen, alle startregels, en de ochtendtijd (ook na middernacht en rond oud en nieuw).
  - Verder tsc, alle 12 testscripts en `expo export`.
  - Niet te testen in de container: of Android de geofences van de stations op tijd afgeeft. Android geofencing is "best effort" en kan enkele minuten vertraging hebben.
- **Open vraag:** op de screenshot staan twee keer "Gisteren 0 m · 0×". Waren dat echte skidagen (dan is er een bug in de dagsamenvatting), of korte test-/lege opnames?

## Update: hoogte met terreinmodel (build 25)
- **Probleem (9 dec, Seiser Alm):** het stationsbord zegt EURO 1.916 m. Onze app gaf 1882 m (−34 m), Ski Tracks 1845 m (−71 m). Tijdens het wachten bij de lift telde onze app ook een nep-afdaling van 0,3 km / 27 m.
- **Oorzaak:** de OnePlus 12 heeft geen bruikbare barometer, dus alleen GPS-hoogte. Die zit vaak 20–70 m ernaast, met ±8–15 m ruis. De geoïdecorrectie (ronde 3) haalt alleen de systematische +49 m weg, niet deze fout.
- **Oplossing: terreinmodel (DEM) als grondwaarheid:**
  - Bron: AWS Terrarium-tegels (gratis, geen key), z12, ongeveer 26 m per pixel en ~130 kB per tegel van 6×6 km. Ze worden gedownload bij de start van een opname (elke 5 km opnieuw gecontroleerd), bij "Pistes offline" en bij de analyse van een dag. Ze staan in `documents/dem/` en werken daarna offline.
  - Controle met een echte tegel: op jouw positie (46.5449, 11.6139) zegt het DEM 1907 m en 100 m verderop 1916 m. Dat is ±10 m, tegen −34 m (wij) en −71 m (Ski Tracks).
  - `terrainAltitude()` in `src/analysis.ts`:
    - op de grond (afdalingen, wachtrij, hut): de hoogte = het terrein onder je, dus geen ruis meer en geen nep-afdalingen bij stilstand;
    - in een lift (kabel boven de grond): de GPS-vorm, verschoven met de lopende GPS-fout (mediaan per minuut, ±10 min, gemeten op de grond). Begin en einde worden precies op de stations gezet;
    - punten zonder tegel: GPS plus de lopende fout. Minder dan 50% dekking: gewoon GPS zoals eerst.
  - Dagen worden opnieuw berekend (`SUMMARY_VERSION` 5), en nog eens zodra de tegels er zijn (`stats.terrain`). Ook de dag van vandaag wordt dus achteraf gecorrigeerd, omdat de ruwe punten bewaard blijven.
- **Nieuwe bestanden:** `src/demCore.ts` (tegelrekenwerk, eigen PNG-decoder met `fflate`, bilineair samplen), `src/dem.ts` (download, cache, koppeling met de analyse), `scripts/terrain-test.ts` (in CI).
- **Getest:**
  - De PNG-decoder komt pixel voor pixel overeen met pngjs op 4 echte tegels.
  - Synthetische dag met een GPS-fout van −40 → −25 m en ±8 m ruis. Alleen GPS: top 2378 en dal 1362 (echt 2407 en 1407). Met terrein: top 2409 en dal 1404; afdalingshoogte 2979 van 3000 m; wachtrij binnen 2,4 m stabiel; lift gemiddeld −0,8 m.
  - tsc en alle 13 testscripts slagen.
- **Niet te testen hier:** echte GPS-data van vandaag. Controleer het vanavond.

## Update: pistenamen kwamen niet (build 25)
- **Melding (9 dec):** de afdalingen heetten "Afdaling 1, 2, …" in plaats van naar de piste, en de pistekaart zei "Nog geen pistes opgeslagen". De gebruiker verwachtte dat de app zelf de pistes rond zijn positie downloadt.
- **Oorzaak:** de app had nog nooit pistedata binnengehaald.
  - Dat gebeurde alleen bij het openen van een dag, of met de knop. Die poging is op de telefoon mislukt.
  - Waarom precies is onbekend: Overpass overbelast, een timeout op mobiel internet, of het scherm al gesloten.
  - De status stond alleen op het Kaart-tabblad, dus je zag niets.
  - Verder: een dag die gedeeltelijk buiten een opgeslagen gebied viel, kreeg helemaal geen namen.
- **Oplossing:**
  - **Automatisch tijdens de opname** (`ensureAreaAround` in `src/osm.ts`, aangeroepen vanuit de locatietaak):
    - Ligt er binnen 1,5 km rond je geen opgeslagen gebied, dan downloadt de app de pistes, liften en hutten binnen 6 km.
    - Lukt dat niet, dan probeert hij het na 5 min opnieuw. Zijn er geen pistes, dan pas na een uur.
  - **Vier Overpass-servers** in plaats van twee (extra: kumi.systems en mail.ru).
  - **Foutmelding zichtbaar:** de laatste fout wordt opgeslagen met server en HTTP-code of timeout (`osmError`). Je ziet hem op de tabbladen Afdalingen en Kaart, en op het lege pistekaartscherm.
  - **Gedeeltelijke dekking:** de overlappende opgeslagen gebieden worden samengevoegd (`overlappingArea`). De ontbrekende rest wordt bijgeladen.
  - **Minder downloads:** marge rond een dag 4 km in plaats van 2 km; "Download rond mijn positie" 7 km in plaats van 10 km (kleiner antwoord, minder kans op timeout).
  - Downloads die gelijktijdig lopen, worden gedeeld en niet afgebroken (`areaFor`).
- **Eenmalige reset (op verzoek van de gebruiker):** bij de eerste start van de nieuwe build worden alle opgeslagen pistegebieden (`osm_areas`) één keer gewist (`migration:osmWipe1` in `src/db.ts`), zodat het automatisch downloaden getest kan worden. De per dag opgeslagen koppelingen (`run_piste`) blijven.
- Getest: tsc, testscripts en `expo export`. Overpass is vanuit de container niet bereikbaar, dus het downloaden zelf is niet getest.

## Update: één dag = één opname, samenvoegen, GPS-gaten (build 25)
- **Melding (9 dec):** de app begon midden op de dag een nieuwe dag, terwijl Ski Tracks de hele dag doorliep. Gemiddelden en totalen klopten daardoor niet; de topsnelheid (62,2 km/u) wel. Eerder: "na de pauze is de laatste rit niet geregistreerd".
- **Oplossing:**
  - `startSession()` in `src/db.ts`: is er vandaag al een afgesloten opname, dan gaat die verder (`end` weer leeg) in plaats van dat er een nieuwe dag begint.
  - **Samenvoegen** (`mergeSessions`, `sameDayOthers`): in het ⋯-menu van een dag staat "Samenvoegen met de andere opname(s) van deze dag". Daarbij:
    - alle punten gaan naar de vroegste opname;
    - de caches (samenvatting, pistekoppelingen) worden opnieuw berekend;
    - loopt een van de opnames nog, dan blijft de samengevoegde dag actief.
  - **GPS-gaten** (`gpsGaps`): Overzicht toont "GPS-onderbreking: 11:55–12:03" bij gaten van 90 s of meer. Zo is te zien of er niets is opgenomen (opname gestopt of app stilgezet door de telefoon), of dat de herkenning faalde.
  - De status "Pauze" op het startscherm heet nu "Stilstand"; het was geen pauzeknop.
- Getest: tsc. De databasefuncties zijn niet getest in de container (expo-sqlite draait alleen op het toestel).

## Update: gondel naar beneden telt niet meer als afdaling (build 25)
- **Gevonden bij de vraag over auto-stop (9 dec):** met de gondel of stoeltjeslift naar beneden telde als een afdaling. De hoogte daalt immers.
- **Oplossing:** `isRideDown()` in `src/analysis.ts`. Een stuk omlaag is een liftrit als het:
  - minstens 400 m en 60 s duurt;
  - recht is: hemelsbreed / afgelegde weg ≥ 0,95, gemeten op punten ~20 s uit elkaar, zodat GPS-ruis niet als bochten telt;
  - een gelijkmatige snelheid heeft: gemiddeld 2–9 m/s met een variatiecoëfficiënt < 0,2.
  - Skiën heeft bochten en wisselt van snelheid, dus valt daar niet onder.
  - De afdaling wordt eerst geknipt bij stilstand van ≥ 30 s (instappen en uitstappen), zodat de rit los van een afdaling ervoor of erna beoordeeld wordt. Wordt een rit herkend, dan verdwijnt alleen die rit; de rest blijft een afdaling.
- Test `scripts/ridedown-test.ts` (in CI): 5 seeds, telkens 3 runs met en zonder gondel naar beneden, hoogtemeters gelijk (±30 m). Een rechte, versnellende schuss van 600 m blijft een afdaling. `simulate` 10/10 en alle 14 tests slagen.
- **Auto-stop (vraag van de gebruiker):** de opname stopt alleen vanzelf bij het hotel (ingesteld, vanaf 14:00, na > 1 km weg geweest, 3 min binnen 200 m). Niet in de gondel naar beneden. Zonder hotel komt na 15:00 bij 60 min stilstand een stopherinnering.

## Update: vergelijking met Ski Tracks op echte data (9 dec) + gemiddelde snelheid in beweging (build 25)
- De gebruiker stuurde de GPX van Ski Tracks van 9 dec (Seiser Alm, 4.245 punten, 10:44–15:33) plus de eindstand. **De GPX staat bewust niet in de repo** (openbaar, bevat locaties).
- **Eindstand Ski Tracks:** 18 runs, ski vertical 2.345 m, lift 1.547 m, ski 14,4 km, gem. 24,6 km/u, max 62,2 km/u, hoogte 996–2.076 m.
  - Ski Tracks telt de gondel naar beneden (Seiser Alm Bahn, ~1.860 → 997 m) als afdaling. Zonder die rit: 17 runs en ~1.480 m.
- **Onze analyse op dezelfde GPX:**
  - alleen GPS: 18 runs, 18 liften, 1.950 m omlaag, 2.243 m omhoog, 13,6 km;
  - met terreinmodel: 16 runs, 14 liften, 2.030 m omlaag, 1.979 m omhoog, 17,2 km, gem. 26,0 km/u;
  - de gondel naar beneden telt niet mee;
  - EURO-lift elke keer ~100 m (1.806 → 1.906 m; bord 1.916 m).
- **Gemiddelde snelheid aangepast:** eerst afstand / hele duur van de afdaling (inclusief stops onder 3 min) → 17,3 km/u. Nu alleen de tijd in beweging (≥ 5,4 km/u, intervallen ≤ 30 s), zoals de "ski avg" van Ski Tracks → 26,0 km/u, tegen 24,6 bij Ski Tracks.
  - `Segment.movingTime`; `avgSpeed` van een afdaling en `avgRunSpeed` gebruiken die.
  - `SUMMARY_VERSION` 6.
- **Open:**
  - Onze hoogtemeters omhoog én omlaag liggen ~30% boven die van Ski Tracks. Beide zijn intern consistent (omhoog ≈ omlaag).
  - De GPX van Ski Tracks heeft 32 gaten van meer dan 1 min (stilstand wordt overgeslagen); een deel van het verschil kan daar liggen.
  - Controle zonder ground truth is niet mogelijk. Bekende liften navragen (dal- en bergstation) zou het beslissen.
  - Topsnelheid uit de GPX 59,9 km/u: de export heeft geen snelheidsveld. Onze eigen opname gaf, net als Ski Tracks, 62,2.

## Update: hoogtes worden meegedownload met de pistes (build 25)
- **Vraag (9 dec):** de hoogtes moeten mee worden geïmporteerd wanneer de pistes downloaden.
- **Terreinmodel:** komt nu bij elke pistedownload mee:
  - "Download rond mijn positie" en "Pistes offline" (al zo);
  - de analyse van een dag (al zo);
  - **nieuw:** ook bij de automatische download tijdens de opname (`ensureAreaAround`).
- **Officiële stationshoogtes uit OpenStreetMap:**
  - De Overpass-query haalt nu ook `nwr["aerialway"="station"]["ele"]` op. `parseStations`/`parseEle` in `src/pistes.ts` (accepteert "2015", "2.015", "2015 m", "1857,5"; van een stationsgebouw telt het midden).
  - Opgeslagen als `OsmArea.stations`.
  - `stationHeightAt()` in `src/osm.ts` (dichtstbijzijnde station binnen 100 m) wordt via `setStationHeights` aan de analyse gegeven.
  - In `terrainAltitude` eindigt een liftrit op de officiële stationshoogte als die er is, anders op het terrein. Dat moet de ~15–20 m die we bij Panorama boven te laag zaten (1.994–1.999 tegen officieel 2.015) rechtzetten, als OSM daar `ele` heeft. Of dat zo is, kon ik niet controleren (Overpass is geblokkeerd vanuit de container).
- Test (terrain-test): het bergstation ligt 12 m boven het terreinmodel en de rit eindigt binnen 4 m daarvan (het resterende verschil komt van het gladstrijken); parseEle en parseStations. Alle 14 testscripts en `expo export` slagen.

## Update: seizoensoverzicht uitgebreid, "Naar mijn hotel", zonnebrandmelding (build 25)
- **Seizoensoverzicht** (Seizoen → kaart "Seizoensoverzicht", `RecapScreen`):
  - Nieuw blok "Je seizoen in cijfers": skidagen, afdalingen, verschillende pistes (met de verdeling per kleur), liftritten en verschillende liften, hoogtemeters omlaag/omhoog, km geskied/totaal, hoogste snelheid, langste afdaling en grootste drop (met datum), tijd op de piste en in de rij.
  - De deelafbeelding heeft een tweede rij: afdalingen · pistes · liftritten · uren op de piste.
  - Favoriete piste en top 3 bestonden al.
  - `seasonCounts()` in `src/osm.ts` telt de verschillende pistes en liften uit `piste_done`/`run_piste`. Dagen tellen pas mee als hun pistes gekoppeld zijn (bij het openen van de dag of de backfill bij de app-start).
- **"Naar mijn hotel"** (`hotelTour()` in App.tsx): een knop op het startscherm tijdens een opname, en "Naar hotel" op het grote scherm.
  - Maakt een tocht naar het hotelpunt in het skigebied rond het hotel, op het niveau van de routeplanner, en opent de gesproken navigatie vanaf je huidige positie.
  - Alleen zichtbaar als het hotel is ingesteld. Zonder gedownloade pistes daar komt er uitleg.
- **Zonnebrandmelding** (`src/uv.ts`, `uvCheck` in `src/notify.ts`, aangeroepen vanuit de locatietaak):
  - Eén keer per dag de UV-index van Open-Meteo.
  - Vanaf UV 6 meteen een melding ("UV-index vandaag 7 (hoog) …, het sterkst rond 12:00") plus een herinnering om 12:30, als die nog > 20 min in de toekomst ligt.
  - Lukt het ophalen niet, dan volgt een nieuwe poging bij de volgende punten.
  - Schakelaar: Instellingen → Opnemen → Zonnebrandmelding (standaard aan).
- Test `scripts/uv-test.ts` (in CI). Alle 15 testscripts, tsc en `expo export` slagen. Open-Meteo is vanuit de container niet bereikbaar, dus de echte UV-waarde is niet getest.

## Update: stille hotelnavigatie, dagrapport, uitdagingen, notities, ghost (build 25)
- **Naar hotel, stil:** het afslagmoment komt nu ook als trilling, naast de stem (die blijft voor wie een oortje in heeft).
  - 1 lange trilling = afslag komt straks.
  - 3 korte = nu afslaan.
  - 2 lange = afgeweken, er wordt een nieuwe route berekend.
  - 📳-knop in het navigatiescherm zet het trillen aan of uit (setting `navBuzz`).
  - De volgende stap staat als vaste melding op het vergrendelscherm (kanaal `skitracker-nav`). Die wordt bijgewerkt per stap of per 50 m.
  - "Zak"-stand: het scherm wordt zwart (accu, geen per-ongeluk-tikken). Houd 1,5 s ingedrukt om eruit te gaan.
- **Dagrapport:** na stoppen (dagen >1 u) komt een melding: "Skidag klaar: N afdalingen · X m" met topsnelheid, km, liften, langste afdaling en wachttijd. Tikken opent de dag. Code: `src/report.ts`, `showDayReport` in `src/notify.ts`.
- **Uitdagingen:** per skigebied: alle blauwe, rode en zwarte pistes (vanaf 2 pistes per kleur), alle liften en alle pistes. Staan op Seizoen → Pistes verzamelen. Een nieuw gehaalde uitdaging geeft na het stoppen een pop-up. Bij de eerste keer worden bestaande uitdagingen stil als gezien gemarkeerd. Code: `src/challenges.ts`.
- **Notities:** per dag sterren, sneeuwchips, met wie, tekst (kaart "Jouw notitie" in Overzicht). Seizoensoverzicht toont het gemiddelde, de beste dag, de meest voorkomende sneeuw en met wie je het vaakst skiede. Wordt mee verwijderd met de dag. Code: `src/notes.ts` + `src/notesCore.ts` (puur, testbaar).
- **Ghost:** in "Op deze piste" staat 👻 bij eerdere afdalingen. Tik voor een kaart met beide lijnen, afspelen (1×/4×/10×), een schuifbalk, live "+x s voor/achter" en het verschil bij de finish. Code: `src/ghostHtml.ts`.
- **Tests:** `scripts/round8-test.ts` (in CI). Alle 16 testscripts slagen, plus tsc en `expo export`. De ghost-pagina is in Chromium getest zonder JS-fouten.

## Update: secties met eigen accentkleur (build 26)
- **Probleem:** de secties op het startscherm (Snelheid, Afstand, Hoogte, Afdalingen) zagen er allemaal hetzelfde uit: elk een raster van 3 gelijke tegels.
- **Accentkleur per sectie** (`Tone` / `toneColor` / `toneTint` in `src/theme.ts`, per stijl afgestemd op contrast):
  - snelheid oranje of rood;
  - afstand blauw;
  - hoogte groen;
  - afdalingen paars;
  - tijd geel of oker.
- **Opbouw van een sectie:**
  - Gekleurd streepje voor de sectietitel.
  - Hoofdcijfer op een eigen brede tegel: groter (34), in de accentkleur, met een getinte achtergrond.
  - De overige tegels krijgen een dunne accentlijn bovenaan.
  - Bij Pistebord wordt de dikke lijn boven de tabel in de accentkleur getekend.
- **Indeling startscherm:**
  - Hoofdcijfers: Snelheid = Maximaal, Afstand = Skiën, Hoogte = Omlaag, Afdalingen = aantal, Tijd = Totaal.
  - "Tijd" is een eigen sectie geworden (tijd op piste en in de lift, wachttijden).
  - "Nu" en "Huidig" staan er alleen tijdens een opname. Daarvoor stonden er "–"-tegels.
- **Dagscherm:** het ene grote raster "Statistieken" (16 gelijke tegels) is opgesplitst in Afstand / Hoogte / Afdalingen en liften / Tijd, elk met een accentkleur. Calorieën staan nu als regel tekst. Hoogteprofiel en snelheidsprofiel krijgen ook een accentstreepje.
- **Overig:** lange waarden worden kleiner geschaald in plaats van afgekapt (dus geen "62,2 k..." meer).

## Update: open/dicht vandaag, openingstijden, webcams (build 27)
- **The goal:** wat de officiële My Dolomiti-app heeft en wij niet: weten wat open is. Live status is niet beschikbaar zonder koppeling met hun systeem, dus handmatig en uit OSM.
- **Open/dicht vandaag (punt 1):**
  - Pistekaart → knop "Open / dicht vandaag" → lijst met alle liften en pistes van het gebied, met zoekveld en een schakelaar per regel.
  - Een als dicht gemarkeerde lift of piste valt uit de routegraaf (`buildGraph(area, closed)` in `src/route.ts`). De routeplanner en de navigatie naar je hotel gaan er dus omheen.
  - De markering geldt alleen vandaag (setting `closedToday` met datum, logica in `src/closuresCore.ts`). "Alles weer open" wist ze.
  - Is een lift niet bereikbaar zonder de dichte lift, dan komt er geen route (of lopend/klimmend, met de bekende waarschuwing).
- **Openingstijden (punt 2):**
  - `OsmLift.hours` komt uit de OSM-tag `opening_hours`. De parser (`parseHours`/`openAt`) begrijpt maanden, weekdagen, tijden, `off`, `24/7` en een nachtelijk bereik. PH, zonsopkomst en weeknummers worden niet geraden.
  - Is een datum niet gedekt door de regels (bijvoorbeeld buiten het seizoen), dan is de uitkomst "onbekend" en blokkeert een verkeerde tag nooit een route.
  - De tijden staan in het lift-popup op de kaart en in de open/dicht-lijst ("nu buiten openingstijden").
  - Alleen tijdens live navigatie (NavScreen en hotelnavigatie) tellen liften buiten hun openingstijden als dicht. In de planner niet, want daar plan je vaak 's avonds voor de volgende ochtend.
- **Webcams en sneeuw (punt 3):** knop op de pistekaart opent een zoekopdracht "<gebied> webcam sneeuwhoogte". Er is geen eigen bron: geen betrouwbare gratis API met webcams. De verse sneeuw van 48 uur stond al in het weerblok.
- **Files involved:** `src/closuresCore.ts` (nieuw, puur), `src/closures.ts` (nieuw, opslag), `src/pistes.ts` (`hours`), `src/route.ts` (`closed`), `src/pisteMapHtml.ts` (uren in popup), `App.tsx` (`ClosuresModal`, knoppen, `regionGraph(r, live)`), `scripts/closures-test.ts` (21 controles, in CI).
- **What failed + why:**
  - `opening_hours` ontbreekt in gebieden die al gedownload zijn voor deze build: het veld wordt bij het downloaden opgeslagen. Ze verschijnen na opnieuw downloaden (Instellingen → Pistes offline). Er is bewust geen wis-migratie, want Overpass was eerder onbetrouwbaar.
  - In de Dolomieten staan opening_hours lang niet overal in OSM. Waar ze ontbreken, blijft het handmatige "dicht" de enige manier.
  - Live status (zoals My Dolomiti) niet gebouwd: geen openbare koppeling, en hun site uitlezen mag niet.
- **Next step:** in de volgende build bij een gesloten lift testen of de hotelnavigatie een andere route kiest.

## Update: piste-records (build 27)
- **The goal:** een melding als je op een piste sneller was dan ooit. Dit is punt 6 uit de laatste featurelijst.
- **Wat:**
  - Record = de hoogste gemiddelde snelheid op die piste over al je dagen. Gemiddelde snelheid is eerlijker dan tijd, omdat afdalingen op dezelfde piste niet altijd op hetzelfde punt beginnen of eindigen.
  - De eerste keer op een piste telt nooit als record, en afdalingen korter dan 250 m (stukjes, een piste die je kruist) tellen niet mee. Per dag telt alleen je beste afdaling op die piste.
  - Het dagrapport na het stoppen noemt het: titel "… · 🏆 2", tekst "🏆 Record op Saslong (35,0 km/u, +3,0)" met maximaal 2 pistes en "en N meer".
  - In "Op deze piste" staat 🏆 bij de snelste afdaling, en de kop zegt "is je piste-record 🏆".
- **Volgorde:** de pistes van een dag worden pas na het stoppen aan afdalingen gekoppeld. Het dagrapport wacht daar maximaal 10 s op voordat de melding komt. Lukt het koppelen niet in die tijd (geen internet voor de pistes), dan komt de melding zonder record; het 🏆 in de dag zelf staat er later wel.
- **Files involved:** `src/pisteRecords.ts` (nieuw, puur), `src/osm.ts` (`recordsOfDay`), `src/report.ts`, `src/notify.ts`, `App.tsx` (PisteHistory), `scripts/records-test.ts` (in CI).
- **What failed + why:** niets. Records gelden alleen voor gematchte pistes; afdalingen zonder pistenaam hebben geen record.
- **Next step:** na een tweede dag op een bekende piste kijken of de melding klopt met de tabel in "Op deze piste".

## Update: instellingenpagina opnieuw ingedeeld (build 28)
- **The goal:** de pagina zag er rommelig uit: losse kaarten zonder vaste volgorde, meldingen op twee plekken (de ochtend- en zonnebrandmelding stonden onder "Opnemen"), drie grote stijlkaarten onder elkaar en veel tekst tussen de schakelaars.
- **Nieuwe indeling**, elke groep met een kop (icoon, kleine hoofdletters, dunne lijn en een regel uitleg):
  1. Weergave: stijl (3 compacte tegels naast elkaar), zonmodus, donker na zonsondergang.
  2. Opnemen: automatisch starten, automatisch stoppen bij hotel, accubesparing, hoogte-info.
  3. Meldingen: alle vier bij elkaar (herinnering om te stoppen, ochtend, zonnebrand, na elke afdaling).
  4. Profiel: gewicht.
  5. Pistes offline.
  6. Back-up en import.
  7. Hulp en info: twee uitklapbare blokken (OnePlus-batterij en over/bronnen), standaard dicht.
- **Files involved:** alleen `App.tsx`: `SettingsScreen`, `RecordingSection`, en nieuw `ThemeTile`, `GroupTitle`, `Hair`, `Fold`. Er is geen instelling toegevoegd of verwijderd; de bronnenlijst noemt nu ook de AWS Terrain Tiles.
- **What failed + why:** niets. Tsc en de bundle-check slagen, maar de pagina is niet op een apparaat bekeken (geen schermafbeelding mogelijk in deze omgeving).
- **Next step:** in de volgende build de pagina doorlopen in alle 3 de stijlen en in zonmodus. Let op de drie stijltegels op een smal scherm.

## Update: webcamknop weg, open/dicht-knop opnieuw (build 29)
- **What changed:** de knop "Webcams en sneeuw" is verwijderd op verzoek. De knop "Open / dicht vandaag" werd afgekapt ("Open / dich…") en kreeg de dikke witte rand van een secundaire knop. Nu een eigen rij over de volle breedte: 🚧, titel, een regel status ("N dicht gemeld, routes gaan eromheen", rode rand als er iets dicht is) en een pijltje.
- **Files involved:** `App.tsx` (PisteMapScreen).
- **What failed + why:** de tekst van twee knoppen naast elkaar paste niet op een smal scherm, en de rand van `Btn kind="secondary"` was te zwaar voor dit gebruik. Het webcams-punt uit de eerdere sectie is dus vervallen.
- **Next step:** in de volgende build de rij en de lijst achter de rij bekijken.

## Update: afgekapte knoppen (build 29)
- **What changed:** `Btn` had een vaste hoogte en `numberOfLines={1}`, waardoor langere titels werden afgekapt ("Hotel opnieuw in…", "Back-up …", "Terugzett…", "Download het hele gebied (10 …"). Nu is de hoogte een minimum (`minHeight`), mag de titel op 2 regels, staat hij gecentreerd en is de zijmarge iets kleiner (14). Geldt voor alle knoppen in de app. Het zoekveld bij Pistes offline heeft een kortere hint ("Zoek een plaats").
- **What failed + why:** de eerste versie van de instellingen (build 28) is niet op een telefoon bekeken. Op een scherm met grotere tekst (zonmodus of Android-lettergrootte) paste de titel van veel knoppen niet op één regel. Eerdere knoppen hadden dit probleem ook, maar het viel minder op.
- **Files involved:** `App.tsx` (`Btn`, `OfflineSection`).
- **Next step:** in de volgende build alle knoppen nalopen, ook in zonmodus: Instellingen, Pistekaart, Dagmenu.

## Update: deelafbeelding met pistes, en past op het scherm (build 29)
- **The goal:** de deelafbeelding zei weinig (route, 3 cijfers, geen pistes) en de popup viel half buiten beeld: de knoppen reikten voorbij de rechterrand en de onderkant van de kaart werd afgesneden.
- **What changed:**
  - **Pistes op de kaart:** onder de cijfers staan de pistes van die dag, gesorteerd op aantal keren (5 op de kaart, 7 op de story, "+ N andere" als er meer zijn). Per piste een kleurpunt (groen/blauw/rood/zwart), de naam, het aantal keer en de topsnelheid op die piste. In de Met foto-variant staan de namen van de eerste 4 pistes onder de titel.
  - **Afmetingen:** de kaart is hoger (360×540 in plaats van 360×450); de story heeft een grotere route (220).
  - **Lettergrootte:** alle tekst in de afbeelding negeert de lettergrootte van de telefoon (`allowFontScaling={false}`). Eerder schoof de inhoud bij een grotere systeemtekst buiten de vaste kaart, en de story werd onderaan afgesneden.
  - **Popup:** de kaart wordt op het scherm geschaald zodat hij tussen de keuzeknoppen en de knoppen past, en de knoppenrij is niet breder dan het scherm.
- **Files involved:** `src/components/ShareCard.tsx`, `App.tsx` (`ShareModal`, nieuwe `sharePistes`).
- **What failed + why:** de eerste versie van de nieuwe tekstwrapper riep zichzelf aan (een zoek-en-vervang raakte ook de wrapper). tsc zag het niet; gevonden bij het nalezen. De indeling is gecontroleerd met een nagebouwde HTML-versie op dezelfde maten (past: kaart 531 van 540, story 626 van 640), niet op een telefoon.
- **Next step:** in de volgende build een dag delen in alle drie de varianten en in zonmodus. Pistes verschijnen alleen als de pistes van de dag zijn gekoppeld.

## Update: terug naar het hotel met de gondel naar beneden (build 29)
- **The goal:** "Naar mijn hotel" gaf op de Seiser Alm "Geen route naar je hotel. Kies een hogere moeilijkheid" (ook bij "Ook zwart"), en ook "Geen route naar stop 1 (Santner's)".
- **Oorzaak (waarschijnlijk):** liften waren in de routegraaf eenrichtingsverkeer, alleen omhoog. De weg naar het hotel in Siusi loopt vanaf Compatsch via de Seiser Alm Bahn naar beneden; er is geen piste naar het dal. Zonder naar beneden rijden bestaat die route dus niet. Dit is niet aan echte kaartdata bevestigd.
- **What changed:**
  - Gondels, kabelbanen, funiculars en mixed lifts (`cable_car`, `gondola`, `funicular`, `mixed_lift`) mogen ook naar beneden gereden worden (`Edge.down`, `Leg.down`). Stoeltjes- en sleepliften niet. Naar beneden kost 60 s extra, zodat skiën de voorkeur houdt als het even snel is.
  - De stap zegt nu "Neem nu de Seiser Alm Bahn naar beneden" (stem, banner en stappenlijst, hint "lift omlaag").
  - Bij geen route staat nu waarom (`explainNoRoute` in `src/route.ts`, `TourPlan.why`): ligt het doel ver van elke piste of lift in de opgeslagen kaart ("Download het hele gebied"), of komt je er vanaf hier tot X m vandaan (met naam van de piste of lift waar het ophoudt), met een opmerking over gesloten meldingen en over het niveau.
- **Files involved:** `src/route.ts`, `src/tour.ts`, `src/guidance.ts`, `App.tsx` (twee foutmeldingen, `legTitle`), `scripts/downlift-test.ts` (9 controles, in CI).
- **What failed + why:** de opgeslagen kaart ("Rond 46.54, 11.62: 94 pistes, 31 liften, 0,1 MB") kan onvolledig zijn; de pistekaart zei "Dit gebied komt alleen uit je eigen skidagen". Dat staat los van de eenrichting-liften; de nieuwe melding laat zien welke van de twee het is. Niet gecontroleerd of de Seiser Alm Bahn in OSM als `gondola` staat.
- **Next step:** bouwen, dan vanaf Compatsch "Naar mijn hotel" proberen. Lukt het niet: noteer de nieuwe melding.

## Update: versie-aanduiding in de app (build 29)
- Instellingen → onderaan "SkiTracker versie 1.0.N (build N)", gelezen uit `expo-application` (nu directe dependency). CI zet N = run_number; in dev staat er 1.0.0 (build 1).
- De Fold heet nu "Over SkiTracker · <versie>".
- Melding "Welkom terug": die tekst bestaat nergens in onze code. Waarschijnlijk systeem/roaming-sms of andere app, of de ochtendmelding "Goedemorgen! Gaan we skiën?" die verdwijnt zodra auto-start een opname begint (`cancelMorning`). Titel/app nog niet bevestigd.

## Update: "Download het hele gebied" verdween niet na downloaden (build 29)
- Oorzaak: de hint kwam terug zolang geen opgeslagen gebied een naam had; `downloadHere` bewaarde het gebied zonder naam.
- Fix: `Region.full` (naam, of gebied ≥ 13 km breed; auto-gebieden zijn 12 km, handmatige 14/20 km). Hint alleen bij `!region.full`. Werkt ook voor al gedownloade gebieden.
- Auto-stop na lange stilstand: user wil dit niet.

## Update: tabbalk even groot (build 29)
- Tabs (Overzicht/Verhaal/Afdalingen/Kaart/Weer) gebruikten `adjustsFontSizeToFit`, waardoor "Afdalingen" kleiner werd dan de rest. Nu vaste 12 px, zonder themaschaal of systeemlettergrootte (`T` kreeg prop `allowFontScaling`).

## Update: afgeknipte teksten op het Afdalingen-tabblad (build 29)
- Per lift: naam mag 2 regels, wachttijd staat eronder, rechts alleen "N×".
- Afdalingenlijst: kengetallen als losse stukjes die netjes doorlopen (geen breuk midden in "4m 23s"), pistenaam max. 2 regels.

## Update: UI-audit op inconsistenties (build 29)
- Namen in lijsten (pistes, liften, hutten, navigatie-aanwijzing, ghost-titel, schermtitel) mogen 2 regels in plaats van afknippen op 1.
- Tekstvelden: één `inputStyle(t)` (hoogte 48, thema-radius, themafont, surface-achtergrond); eerder 44/46/48 hoog, radius 10 vs thema, sommige zonder themafont.
- Chips/knoppen met vaste hoogte → `minHeight` (groeien mee bij grote tekst).
- Seizoenskaart en deelkaart-chips gebruikten systeemfont met vet; nu `Sx` (themafont, schaalt niet mee met systeemlettergrootte). Kleinste teksten (9–10 px) naar 11.
- Niet gedaan: onderrand-inset onder systeemnavigatie (geen safe-area lib; paddingBottom 48 blijft).

## Update: ontwerp-opruimronde (build 30)
- Onderrand: `react-native-safe-area-context` (~5.11.1, direct dependency); root-view krijgt `paddingBottom: insets.bottom` zodat lijsten niet onder de systeemnavigatie lopen; bovenrand gebruikt `insets.top`.
- Typografie: tekstgroottes teruggebracht tot een schaal 12 / 14 / 16 / 18 / 20 / 22 / 24 (+ cijfers 30+); 10-11 → 12, 13 → 14, 15 → 16, 17 → 18 (106 plekken). Ghost-tabelkolommen 60 breed.
- Afstanden: gap/margin/padding 6 → 8, 10 → 12, 14 → 16 (116 plekken).
- Kleur: themakleuren `good` (groen) en `star` (sterren) in alle drie de thema's; vaste groen/goud uit App.tsx. Witte/donkere vaste kleuren op overlays en deelkaarten blijven bewust vast.
- Risico: alles is alleen in code gecontroleerd; letterlijk 1-2 px groter, dus kijk op de telefoon naar krappe rijen (ghost-tabel, chips, dagoverzicht).

## Update: namen op de dagkaart, Pistekaart-stijl teruggedraaid (build 31)
- Feedback: de "Pistekaart"-basislaag was niet mooi (teruggedraaid), en op de dagkaart (Terrein) was niet te zien welke piste of lift het is.
- `src/mapHtml.ts`: namen op pistes (witte pil met rand in de moeilijkheidskleur) en liften (zwarte pil) vanaf zoom 13, zonder overlap (liften eerst, dan lange pistes), herberekend bij zoomen en schuiven en bij de Pistes-knop. Pistes opacity .85 met lichte rand; liften iets dikker.
- Gecontroleerd in Chromium met voorbeeldgeometrie; echte data/toestel nog niet gezien. Pistes zonder naam in OSM krijgen geen label.

## Update: generieke Android-tips i.p.v. OnePlus (build 32)
- Voor de Play Store: Hulp en info heet nu "Stopt de opname op de achtergrond?" met algemene Android-uitleg, tip voor merkspecifiek batterijbeheer en verwijzing naar dontkillmyapp.com; geen OnePlus/OxygenOS meer in de app.
- Import heet nu "Importeren uit een andere skiapp" (geen merknaam van een concurrent in de interface).
- Let op bij publicatie: het tracks-import en de OpenSnowMap/Esri-bronnen in "Over" moeten nog op licentie/gebruiksvoorwaarden voor commercieel gebruik gecontroleerd worden (stap 8).

## Update: licentiecheck externe bronnen voor commerciële Play Store-versie
Gecontroleerd via zoekresultaten van de officiële pagina's; geen juridisch advies, voor elke bron de actuele voorwaarden zelf nalezen vóór publicatie.
- Open-Meteo (api.open-meteo.com, archive-api): gratis API alleen voor niet-commercieel gebruik (< 10.000 calls/dag); commercieel = betaald abonnement. Data zelf CC BY 4.0 (attributie). BLOKKEREND voor een app die geld oplevert (ook Pro/advertenties).
- Esri-tegels (server.arcgisonline.com: Topo, Imagery, Canvas, Hillshade) zonder API-sleutel: verouderde legacy-endpoints, geen duidelijke commerciële garantie; Esri stuurt aan op de API-sleutel-service. Aan te passen: ArcGIS Location Platform met sleutel (gratis tier) of andere leverancier.
- OpenTopoMap (tile.opentopomap.org): CC-BY-SA, eigen gebruiksbeleid niet gevonden; zonder toestemming geen zwaar/commercieel gebruik.
- OpenSnowMap-tegels (tiles.opensnowmap.org, alleen fallback zonder eigen OSM-laag): geen gebruiksvoorwaarden gevonden, beschermd tegen hergebruik; fallback verwijderen of toestemming vragen.
- Overpass (overpass-api.de, kumi.systems, private.coffee): publieke instanties niet voor commerciële apps/veel gebruikers; per gebruiker gaat het via de eigen IP, maar beleid zegt: betaald of eigen server. Alternatief: eigen Overpass/extract per skigebied op eigen server of cachen.
- Nominatim (nominatim.openstreetmap.org): publiek beleid beperkt (1 req/s, identificerende User-Agent, geen zware apps); alternatief eigen instantie of betaalde geocoder.
- AWS Terrain Tiles (s3.amazonaws.com): open data, attributie vereist; waarschijnlijk oké, wel nalezen.
- Zuid-Tirol WMS-luchtfoto: CC BY 4.0, attributie in de app aanwezig.
- OSM-data zelf: ODbL, attributie aanwezig. Leaflet BSD-2, lettertypes SIL OFL: oké.
- Lawinebulletins (lawis, slf, avalanche.report e.d.): alleen links, geen inhoud overgenomen: oké.
- Advies/volgorde: (1) Open-Meteo commerciële licentie of ander weer-API, (2) kaartbronnen vervangen door sleutel-gebaseerde of zelf gehoste tegels (bijv. MapTiler/Stadia/Thunderforest met commerciële plan, of Esri met API-sleutel), (3) eigen Overpass-cache, (4) in-app attributie bijwerken.

## Update: gratis commerciële alternatieven (onderzocht, nog niets gebouwd)
- Weer: MET Norway Locationforecast (api.met.no): gratis, commercieel toegestaan, CC BY 4.0 + attributie + herkenbare User-Agent (geen okhttp/Dalvik). Eerst testen of de Alpenprecisie voldoet. Alternatief: DWD open data (Bright Sky).
- Kaart: OpenFreeMap (vector, geen sleutel, commercieel ja, geen SLA; wel MapLibre i.p.v. Leaflet-rasterlagen) of Esri ArcGIS Location Platform met API-sleutel (2 M tegels/maand gratis, commerciële licentie, ook satelliet) of Protomaps/PMTiles zelf hosten (ODbL; hillshade zelf uit AWS Terrain Tiles).
- Reliëf offline: hillshade zelf berekenen uit de opgeslagen hoogtes (Terrarium), geen externe tegels nodig.
- Pistedata: Overpass-queries via eigen cache/regio-extract; Nominatim vervangen of beperken.
- Let op: voorwaarden van MET Norway zijn herzien (2026-11-05); actuele versie lezen voor gebruik.

## Update: tabbalk laat lange labels niet meer afkappen (build 33)
- "Afdalingen" werd in de smalle actieve tab afgekapt ("Afdaling…"). Tabbreedte volgt nu de lengte van het label (flexGrow = max(1, lengte/7)).

## Update: getekende AI-kaart via ComfyUI (build 33)
- The goal: een getekende kaart per skigebied die klopt met GPS, gemaakt door een beeldmodel (ComfyUI) uit een eigen kale export; de skiresort-panoramaplaat is niet gebruikt (auteursrecht, niet gekoppeld aan GPS).
- `src/aiMapCore.ts` (puur, getest in `scripts/aimap-test.ts`, CI-stap): `frameFor` (veelvoud van 64, lange kant 1536, bounds in Web Mercator uitgelijnd op beeldverhouding), `renderLines` (pistes in kleur, liften zwart met stationsbolletjes, hutten), `renderRelief` (hillshade uit `terrainHeight`, NW-licht), `encodePng` (fflate), `adjustedBounds` (dx/dy/schaal), `AI_PROMPT`.
- `src/aiMap.ts`: `exportAiBase` (deelt `-lijnen.png` en `-relief.png`, bewaart frame in setting `aimap:<regio>`), `importAiDrawing` (kopieert naar documents/aimap), `getAiMap`, `setAiAdjust`, `removeAiMap`, `aiMapDataUrl`.
- `src/pisteMapHtml.ts`: basislaag "Leeg", `setOverlayImage`/`setOverlayGeo` (imageOverlay in eigen pane onder de vectorlaag). `PisteMap` prop `overlay`.
- `App.tsx`: kaartje "Getekende kaart (AI)" op de pistekaart: Exporteer basis, Prompt delen, Importeer tekening, uitlijnen (doorzichtigheid, links/rechts, omhoog/omlaag, grootte), herstel, verwijder.
- Controle: export-PNG als overlay over de vectorpistes in Chromium: lijnen vallen samen. Test (22 checks) slaagt. Niet op toestel geprobeerd; ComfyUI-werkstroom in `docs/ai-kaart.md` is een suggestie, niet getest.
- Niet gedaan: 4-hoeken slepen (nu stappen), tekening op de dagkaart, tekening opnemen in back-up (bestanden staan niet in de JSON-back-up), licentie van het gekozen model controleren (FLUX dev = niet commercieel).

## Update: GPS-gezondheid bij beperkte achtergrondopname (Samsung) (build 33)
- Aanleiding: op een Samsung toonde de live-weergave 3,5 uur opname met weinig afdalingen/snelheid (max 0,0 km/u), het hoogteprofiel had rechte stukken: Samsung beperkt de app op de achtergrond (batterij-instelling kon de gebruiker niet aanvinken). Locatie stond wel op 'Altijd toegestaan'; foto's niet toegestaan.
- `src/gpsHealth.ts` (+ `scripts/gpshealth-test.ts`): aantal punten, mediaan, onderbrekingen, niveau `ok/sparse/stale` (stale = 90 s zonder punt, sparse = laatste 15 min mediaan > 20 s).
- `GpsBanner` op Home en Live tijdens opname: waarschuwing met knoppen 'Batterij-instellingen' (Android IGNORE_BATTERY_OPTIMIZATION_SETTINGS) en 'App-instellingen'. Dagoverzicht toont 'GPS: N punten · meestal elke X s · onderbrekingen'.
- Hulp en info: Samsung-stappen toegevoegd.
- Niet bevestigd: of de oorzaak echt Samsung-batterijbeperking is; de dag-details laten nu zien hoeveel punten er echt zijn.

## Update: systeemdialoog 'altijd op de achtergrond toestaan' (build 33)
- Wat de Dolomiti-app doet is geen widget maar het Android-systeemdialoog `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` ('Toestaan dat SkiTracker altijd op de achtergrond draait?'). Nu gebouwd: `src/battery.ts` (`requestUnrestricted`, `openBatteryList`) met `expo-intent-launcher` (nieuwe dependency) en permissie `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` in app.json.
- Verschijnt: (1) automatisch één keer bij de eerste opname, (2) knop in de GPS-waarschuwing (Home/Live), (3) knop in Instellingen → Hulp en info. Resultaat in settings `batteryAsked`/`batteryAllowed`. Fallback: lijst met batterij-optimalisatie of app-instellingen.
- Let op Play Store: Google beperkt deze permissie tot apps waarvan de kernfunctie eronder lijdt; een GPS-tracker kan dat toelichten in het Play Console-formulier, maar het is een beoordelingsrisico. Alternatief bij afwijzing: permissie verwijderen en alleen `openBatteryList` gebruiken (geen permissie nodig).
- Samsung kan de dialoog alsnog toelaten maar daarnaast 'Nooit slapende apps' houden; dan blijven de handmatige stappen nodig.

## Update: weer via MET Norway i.p.v. Open-Meteo (build 34)
- Doel: Open-Meteo (alleen niet-commercieel) vervangen door MET Norway Locationforecast 2.0 (gratis commercieel, CC BY 4.0, geen sleutel). Echte API getest vanuit de sessie na toestemming voor host api.met.no (nieuwe persoonlijke omgeving "ski-tracker").
- Wat MET NIET heeft (gemeten in een echt antwoord voor 46.54/11.64): geen historie, geen windstoten, geen sneeuwval, geen nulgradengrens, geen zicht. Wel: temperatuur (op opgegeven hoogte, 6,0 K/km), wind, neerslag/uur, symbooltekst, bewolking, mist, UV (helder weer); 60 uur per uur, daarna per 6 uur.
- Oplossing in `src/weather.ts`: elke ophaalbeurt (max per 30 min per cel van 0,25°, bij mislukking pas na 5 min opnieuw) wordt in een uurarchief gemerged (`wxh:<cel>` in de state-tabel, 14 dagen). Temperatuur wordt als zeeniveau-equivalent (t0 = T + 0,006·hoogte) opgeslagen, zodat elke hoogte uit één aanvraag volgt. Sneeuw = neerslag × sneeuwfractie (regen > 2 °C, sneeuw < −1 °C) × verhouding 8–15; nulgradengrens = gem. t0 / 0,006. Opname roept `captureWeather` elke GPS-batch aan (gethrottled), dus de uren van de dag worden bewaard.
- Gevolgen voor de app: kaart "Weer" toont geen windstoten meer, "Sneeuw (geschat)" alleen als er 24+ opgeslagen uren in de 48 u ervoor zijn (anders alleen "tijdens"), tekst "Voorspelling van MET Norway". Een dag zonder opgeslagen uren (bijv. geïmporteerd) toont "Geen weer beschikbaar voor deze dag". "Morgen" toont kans op mist i.p.v. zicht. UV komt uit dezelfde data (helder-hemel; in december ±1, dus geen waarschuwing, zoals eerder).
- Bestanden: src/weather.ts (herschreven), src/uv.ts, src/notify.ts, src/tracking.ts, App.tsx (WeatherCard, TomorrowCard, bronvermelding), THIRD_PARTY_NOTICES.md, scripts/weather-test.ts (nieuw, 22 checks, in CI), scripts/uv-test.ts, round4/round7 (weersecties verplaatst), .github/workflows/build-apk.yml.
- Cache-formaat v2: oude `weather:<id>` (v1) wordt genegeerd; dagen die al in v1 stonden worden opnieuw bepaald en tonen "geen weer" als er geen uren zijn opgeslagen.
- Open: gebruiksvoorwaarden vragen een identificerende User-Agent (nu app + GitHub-repo-url), attributie (aanwezig) en geen overmatig gebruik (gethrottled). Kwaliteit in de Alpen: MET gebruikt daar een grof wereldmodel (~9 km); wind en neerslag in bergterrein zijn minder nauwkeurig dan Open-Meteo (ICON ~2 km). Vergelijk in de praktijk met een andere app.

## Update: Play Store-voorbereiding in de app (build 34)
- Doel: alles wat zonder jouw keuzes kan, klaarzetten voor Google Play. Kaartbronnen vervangen is NIET gedaan (wacht op keuze leverancier/kosten).
- Foto's: geen media-bibliotheek/READ_MEDIA_IMAGES meer (expo-media-library verwijderd). Nieuw: systeemfotokiezer (expo-image-picker, plugin met camera/mic uit). Per dag kies je foto's ("Foto's van deze dag op de kaart zetten"), kopie in documents/dayphotos, tijd uit EXIF; deelkaart "Met foto" en seizoenscollage laten je direct foto's kiezen. De automatische zoek-op-tijd is dus weg: foto's moeten nu per dag handmatig gekozen worden.
- Locatie-uitleg (prominent disclosure): Alert vóór de systeemvraag bij de eerste opname (`LOCATION_DISCLOSURE` in src/legal.ts), instelling `locDisclosure`.
- Privacy: PRIVACY.md (NL+EN, GitHub-URL als privacy-URL; contactadres nog invullen, TODO in het bestand), Instellingen → Hulp → "Privacy en gegevens" met link en "Alle gegevens wissen" (wipeAll + bestanden, sluit de app). Dag verwijderen wist ook de foto-kopieën.
- Batterijpermissie: in de Play-build uit (extra.play); knop opent dan de batterijlijst. Geblokkeerde permissies in app.json: SYSTEM_ALERT_WINDOW, READ/WRITE_EXTERNAL_STORAGE, RECORD_AUDIO, CAMERA. Lokaal gecontroleerd met `expo prebuild` dat de manifest klopt (geen READ_MEDIA, targetSdk 36, minSdk 24).
- CI: extra stap bouwt `SkiTracker-play-<N>.aab` (aparte prebuild zonder batterijpermissie, bundleRelease, arm64-v8a) en hangt hem aan de release; faalt als de permissie er toch in zit. Niet in CI uitgeprobeerd (kost extra bouwtijd, eerste run kan nog fouten tonen).
- WebView-baseUrl: GitHub-repo i.p.v. skitracker.app (domein niet van ons).
- docs/play-store.md: kosten ($25 eenmalig, geen jaarlijkse kosten), accounttypes, winkelteksten, Data safety-antwoorden, achtergrondlocatie-formulier + demovideo-script, overige formulieren.
- Let op: Play App Signing gebruikt een andere handtekening dan de huidige APK: wie nu de APK heeft moet eenmalig verwijderen + back-up terugzetten.
- Open: kaartbronnen/Overpass/Nominatim vervangen, grafische assets (feature graphic, schermafbeeldingen), contactadres, privacy-URL controleren, account + gesloten test, evt. Play Billing.

## Update: gratis-eerst strategie kaartbronnen (build 34)
- Besluit gebruiker: eerst gratis app, later misschien betaald; geen $20-50/maand voor een kaartplan.
- Gedaan: OpenSnowMap-tegels verwijderd (alleen een fallback; zonder pistedata wordt niets getekend); User-Agent voor Overpass/Nominatim identificeert nu app + GitHub-repo; vermeldingen in Over/notices/privacy aangepast.
- Plan zonder maandkosten: (1) nu: huidige bronnen blijven voor een gratis app zonder reclame/inkomsten (kleine kans op blokkade bij veel gebruikers); (2) Esri-lagen (Topo, Satelliet): gratis ArcGIS Location Platform-sleutel (±2 mln tegels/maand gratis, referrer-beperkt) i.p.v. sleutelloze legacy-URL: jij maakt het gratis account/sleutel; (3) pistes/liften: GitHub Action haalt maandelijks per skigebied Overpass op en publiceert JSON op GitHub Pages; app leest dat eerst (gratis, snel, geen publieke Overpass-belasting); (4) Luchtfoto Zuid-Tirol en MET Norway blijven gratis commercieel; (5) betaalde fase: Open-Meteo niet nodig (MET), Esri blijft binnen gratis tier zolang < ±2 mln tegels, OpenTopoMap vervangen of weglaten.
- Nog niet gedaan: Esri-sleutel, Action + Pages-cache.

## Update: piste- en liftdata voor heel Europa via GitHub (build 34)
- Doel: Overpass niet meer rechtstreeks belasten en overal in Europa direct pistes/liften hebben, gratis.
- Opzet: workflow `.github/workflows/areas.yml` (maandelijks op de 5e + handmatig, niet bij push) zoekt eerst alle cellen van 0,5° met pistes/liften in Europa (lat 34,5-72, lon -25-45; 4 blokken), bouwt dan per cel hetzelfde OsmArea-formaat als de app (parseOverpass) en publiceert `c_<lat*2>_<lon*2>.json.gz` + `index.json` als assets van release `areas` (8 shards, max 2 tegelijk, 8 s pauze per verzoek, gelijkmatig over drie Overpass-instanties). Faalt bij >5% mislukte cellen of <50 cellen; mislukte cellen staan in `unknown` zodat de app dan wel Overpass gebruikt.
- App: `src/areaCache.ts` + `src/areaCells.ts`: `fetchArea` probeert eerst de cellen van de release (index 1x per dag), valt terug op Overpass bij geen index/mislukte cel. Geen pistes in een cel = lege uitkomst zonder Overpass.
- Tests: scripts/areacells-test.ts (10 checks, CI). Netwerk niet getest vanuit de sessie (Overpass en releasedownload niet bereikbaar/niet bestaand tot de eerste run).
- Licentie: ODbL, bronvermelding in app en releasebeschrijving; afgeleide database is hier ook ODbL.
- Open: eerste run controleren (duur, assets < 990, grootte), in de app testen of gebieden sneller laden; hut/restaurant-filter per cel (alleen nabij pistes in dezelfde cel).

## Update: besluiten voor de Play-release
- Winkeltitel: "SkiTracker – skidag opnemen" (27 tekens; launchernaam blijft "SkiTracker"). Pakketnaam blijft nl.skitracker.app (definitief na eerste upload).
- 12-testers-regel geldt alleen voor persoonlijke ontwikkelaarsaccounts (aangemaakt na 13-11-2023); organisatieaccounts zijn vrijgesteld maar vragen een D-U-N-S-nummer. De Play Console toont zelf welke eisen gelden.
- Klaar in repo: store/icon-512.png, store/feature-graphic-1024x500.png, docs/play-store.md (NL+EN teksten, stappenplan). Nog van gebruiker: account, echte schermafbeeldingen, formulieren, demovideo, gesloten test.

## Update: piste-data Europa: 3 runs mislukt (Overpass overbelast)
- Runs 49390227993, 49392773461, 49396952371 faalden allemaal in de index-stap: de publieke Overpass-servers gaven foutpagina's (HTML) of 502, ook voor lege oceaan-tegels. De derde run (met tegelsplitsing en logging) haalde in 15 min slechts een deel van de tegels. Geen aanwijzing voor een fout in onze code; wel dat de gratis servers op dit moment te zwaar belast zijn voor een Europa-brede run.
- Stand: er is geen release `areas`; de app valt automatisch terug op Overpass (zoals build 33/34). Niets stuk.
- Opties: (a) later opnieuw proberen (handmatig of de maandelijkse run op de 5e), (b) kleiner beginnen (alleen Alpen, minder tegels), (c) OSM-extracts van Geofabrik (pbf) filteren in de Action in plaats van Overpass: robuust, maar grote downloads (Alpenlanden ±10 GB totaal).

## Update: piste-data eerst alleen de Alpen (build 35)
- Workflow areas.yml heeft nu een regio (input `region`: alps (standaard, ook voor de maandelijkse run) of europe). Alpen = lat 43,5-48,5, lon 5,5-17,5 in 8 zoektegels van 2,5° x 3°; 12 s pauze per verzoek.
- Index bevat `coverage`: de app gebruikt de release alleen als het gevraagde gebied er volledig in ligt; daarbuiten (bijv. Pyreneeën) gewoon Overpass. Voorkomt dat "geen cel" buiten de Alpen als "geen pistes" gelezen wordt.
- Test: areacells-test uitgebreid (alpen-tegels, dekking). Nieuwe run gestart (4e poging).

## Update: medailles per skigebied: brons, zilver, goud (build 35)
- Per gebied (zoals in "Pistes verzamelen") een medaille op basis van het aandeel pistes dat je gereden hebt: brons vanaf 25%, zilver 50%, goud 75%. Gebieden met minder dan 8 pistes krijgen er geen (anders is een klein gebied meteen goud).
- Waar zichtbaar: emoji voor de gebiedsnaam in de lijst, een kaart bovenaan het gebiedsscherm ("Zilver-medaille · nog 8 pistes tot goud"), en in het medailles-overzicht één medaille per gestart gebied met het hoogste niveau. Een hoger niveau heeft een nieuwe sleutel (`area:<gebied>:<niveau>`), dus de viering komt opnieuw.
- Bestanden: src/medals.ts (regionTier, TIERS, computeMedals met regio's), App.tsx (medalsNow, lijst, gebiedsscherm), scripts/design2-test.ts (+8 checks).
- Drempels (25/50/75%, min. 8 pistes) staan als constanten in medals.ts en zijn eenvoudig aan te passen.

## Update: piste-data geparkeerd
- Besluit gebruiker: voorlopig niet verder (weinig gebruikers). 4 runs mislukt door Overpass; de maandelijkse schedule is uitgezet (alleen handmatig starten). App gebruikt Overpass als voorheen.
- Voor later (veel gebruikers of betaald): Geofabrik-pbf-extracts filteren in de Action in plaats van Overpass (zie vorige updates). De app-kant (areaCache, dekking in de index) staat al klaar.

## Update: melden, GPS-gaten, intro en Engels (build 35)
- **Meld een probleem** (Instellingen → Hulp): knop 'Meld op GitHub' opent een issue met voorgevulde diagnose (appversie, Android, toestel, batterij, GPS-status; nooit locaties) en 'Deel diagnose' via het deelmenu. `src/diagnose.ts`, `scripts/diagnose-test.ts`.
- **GPS-onderbrekingen**: `classifyGaps` in `src/gpsHealth.ts` kijkt of je voor en na de onderbreking op dezelfde plek (≤150 m) was. Dan zegt het dagscherm 'waarschijnlijk binnen of in een gondel, normaal'; anders blijft de tekst over tunnel/batterijbeheer. Test in `gpshealth-test.ts`.
- **Intro** bij eerste start (3 schermen: wat de app doet, locatie op de achtergrond, batterij Onbeperkt; overslaan kan). Instelling `onboarded`; bestaande gebruikers met dagen zien hem niet.
- **Engels**: taalkeuze Automatisch / Nederlands / English (Instellingen → Weergave). Automatisch volgt de telefoontaal (nl → Nederlands, rest → Engels). Aanpak: de tekst in de code blijft Nederlands; `t()` in `src/i18n.ts` vertaalt bij het tonen via `src/en.ts` (sleutel = Nederlandse tekst, ±560 exact + ±170 patronen met {0}/{1}). Tekst zonder vertaling blijft Nederlands. Toegepast op T/Sx (alle tekst), knoppen, placeholders, Alert (via `src/i18nNative.ts`), meldingen, gesproken navigatie, deelkaart, grafieklabels en de drie kaartpagina's (`src/enHtml.ts`). Datums en getallen volgen `LOCALE()` (en-GB / nl-NL). Taalwissel hertekent de hele app. Test: `scripts/i18n-test.ts` (in CI).
- Geverifieerd: tsc, alle scripts/*-test (ook round8/closures na kleine aanpassing), `expo export`, syntaxcheck van de drie WebView-pagina's. Niet op een toestel geprobeerd.

## Update: medailles-scherm vanaf het homescreen (build 36)
- Op het homescreen staat bovenin een 🏅-knop (naast pistekaart en instellingen) die een eigen medailles-scherm opent (`MedalsScreen`, route `medals`), met knop door naar 'Seizoen en records'.
- Medaillegrid in 2 kolommen (was 3) zonder `numberOfLines`-afkapping: titels als '10.000 hoogtemeters' en 'Brons · Gebied bij …' passen nu volledig. Zelfde grid in het seizoensscherm.
- Niet op een toestel bekeken.

## Update: audit op overzichtelijkheid (build 36)
Gedaan: (1) Seizoen- en Vakantie-chips staan nu vooraan in de dagbalk (stonden helemaal achteraan, na alle dagen); (2) 'Details van deze dag' staat direct onder de dagkop i.p.v. onderaan de lange statistiekpagina; (3) zichtbare 📤-deelknop op het dagscherm (zat alleen in het ⋯-menu); (4) Instellingen: Opnemen staat nu bovenaan, met een rij 'Betrouwbaar opnemen' + knop zolang de batterij-toestemming niet via de app is gegeven; (5) de welkomsttekst verwees naar 'Instellingen → Betrouwbaar opnemen', dat bestond niet meer: nu 'Instellingen → Opnemen'.
Nog niet gedaan (voorstel): seizoensscherm opdelen met tabs, 'Pistes verzamelen' en Uitdagingen een eigen ingang, routeplanner/navigatie zichtbaarder, instellingenpagina inklapbaar, dubbele hoogte-/snelheidsgrafieken op home en dagscherm samenvoegen.

## Update: overzichtelijkheid, vervolg (build 36)
- Seizoensscherm heeft 3 tabs: Cijfers (seizoen, seizoensoverzicht, records, favorieten, eerdere seizoenen), Gebieden (vakanties, pistes en uitdagingen per gebied, wachttijd per lift) en Medailles. Route `season` heeft een optionele `tab`; terug uit een gebied komt weer op Gebieden.
- De dagbalk op home bevat alleen nog dagen; de 🏅-knop bovenin opent het seizoensscherm. Het aparte medailles-scherm en de Seizoen/Vakantie/Pistes-chips zijn weg (de chips verdrongen 'Vandaag' uit beeld).
- Homescreen: hoogte- en snelheidsprofiel alleen nog tijdens een opname (staan op het dagscherm); knoppen 'Pistekaart en route' en 'Naar mijn hotel' (als hotel is ingesteld) staan nu ook buiten een opname onder de dagkop.
- Instellingen: groepen zijn inklapbaar, alleen Opnemen staat open.
- Niet op een toestel bekeken; let op de positie van het ▲▼-pijltje in de groepskop.

## Update: Engelse Play-screenshots + vertaalfixes (build 37)
- 🏅-knop op home opent nu direct het tabblad Medailles (commit 0eaa48c).
- Engelse screenshots gemaakt via een scratch-rig (react-native-web + sql.js, NIET in de repo) met fictieve demodata en zelfgerenderde hillshade-achtergrond; resultaat in `store/screenshots-en/` (10 PNG's, 1080×2160, ≤2:1 zoals Play eist).
- Gevonden en gefixt in de app: IconButton-labels vertaald, `duration()` toont 'h' in het Engels, kaartattributies via `tr()`, weertypes (Zonnig/Sneeuw/…), "boven" op deelkaart, kleine labels 'afdalingen'/'geskied' op de deelkaart.
- Zelfde set in het Nederlands maken kan met `lang=nl`.

## Update: medailles tonen altijd de uitleg (build 38)
- Elke medaille toont nu altijd wat je moet doen (`how`) plus een regel met ✓ datum of voortgang. Eerder zag je bij behaalde medailles alleen de datum.
- Duidelijker teksten: Vroege vogel = opname gestart vóór 8:45 + minstens één afdaling; Tot de laatste lift = opname loopt tot 16:30 of later; Eerste skidag = dag met minstens één afdaling. (src/medals.ts, MedalGrid in App.tsx, EN in en/extra.txt)

## Update: gebiedsmedailles tonen pistes gereden/totaal (build 38)
- Gebiedsmedailles tonen altijd "X van Y pistes" (ook bij goud en als de medaille al behaald is, dan onder de ✓-datum). EN-vertaling incl. brons/zilver/goud in "nog N tot goud".

## Update: details en pistekaart ook tijdens opname (build 39)
- Tijdens een lopende opname ontbrak "Details van deze dag" (tabs) en "Pistekaart en route" op home sinds de audit (build 36). Nu staan ze onder "Groot scherm" ook in de live-weergave. (App.tsx, home live-blok)

## Update: liftgegevens (build 40)
- Tik op een lift om de gegevens te zien: op de pistekaart (popup → "Gegevens van deze lift"), in het dagscherm bij Afdalingen → "Per lift" en bij een liftrit in de lijst (Toon liften).
- Scherm toont: openingstijden (uit OSM, met nu open/gesloten; anders je eigen vroegste/laatste rit), lengte, hoogteverschil + van–tot (stationshoogtes), helling, capaciteit, per cabine/stoel, ritduur, snelheid, in gebruik sinds, extra's, exploitant. Eronder jouw ritten: aantal/dagen, gem. ritduur, gem./langste wachttijd, tijdsbereik, rustigste/drukste uur, omhoog gebracht, eerste keer.
- Bron: OSM-tags (aerialway:capacity/occupancy/duration, start_date, opening_hours, operator). Veel liften hebben niet alles ingevuld; dan wordt het weggelaten en staat er een korte melding.
- Bestaande opgeslagen gebieden krijgen de nieuwe liftdata eenmalig bij opstarten (refreshLiftInfo, vraagt internet, net als refreshHuts).
- Bestanden: src/liftInfo.ts (nieuw, tests in scripts/liftinfo-test.ts, in CI), src/pistes.ts (LiftInfo, parseLiftInfo), src/osm.ts (liftRideRows, refreshLiftInfo), App.tsx (LiftSheet), pisteMapHtml/PisteMap (popup-knop).
- Getest: tsc, bestaande tests, liftinfo-test, WebView-script syntax, web-rig screenshot met demodata. Niet op een telefoon.

## Update: Seizoen- en Vakantie-chip terug in de dagbalk (build 41)
- In build 36 had ik de chips "Seizoen" en "Vakantie" uit de dagbalk gehaald (alleen nog via 🏅). Gebruiker miste ze. Nu staan ze weer aan het eind van de dagbalk (Vakantie alleen bij een vakantie van 2+ dagen); 🏅 blijft naar Medailles gaan.
- Opgemerkt in gebruikersscreenshot: meerdere lege dagen "di 8 dec · 0 m · 0×" in de balk; oorzaak niet onderzocht (waarschijnlijk lege opnames van auto-start/testen).

## Update: lege dagen uit de dagbalk (build 41)
- Afgeronde dagen zonder één afdaling (valse starts, "0 m · 0×") worden niet meer in de dagbalk getoond. Een lege dag blijft zichtbaar als hij de dag is die op home staat of als hij nog loopt. De dagen worden niet verwijderd (nog te zien via het seizoen en de back-up); alleen de balk is opgeschoond. (DayStrip in App.tsx)

## Update: Play-checklist en controle openstaande punten (build 42)
- Nieuw: docs/play-checklist.md (stappenlijst voor de gebruiker, fase A-E) met een controletabel van de bronnen/licenties.
- Gecontroleerd via zoekresultaten: Esri legacy-endpoints worden uitgefaseerd (eerste fase maart 2028), OpenTopoMap geen beleid gevonden, Nominatim 1 req/s per app (UA aanwezig), AAB van build 41 staat in de release (gh api REST).
- Aangepast: Overpass-spiegel maps.mail.ru verwijderd (src/osm.ts); CARTO uit PRIVACY.md en het Over-scherm gehaald (werd niet meer gebruikt); EN-vertaling bijgewerkt.
- Nog open bij gebruiker: accounts, contactadres, testers, demovideo, formulieren; bij mij: Esri-sleutel of alternatief vóór 2028, contactadres in PRIVACY.md zodra bekend.

## Update: besluit pakketnaam
- Gebruiker bevestigt: pakketnaam blijft `nl.skitracker.app` (app.json ongewijzigd). Definitief na de eerste upload naar Play. Play controleert niet of je het domein skitracker.nl bezit.

## Update: skiën of snowboarden per dag (build 42)
- Instellingen → "Waarmee neem je nieuwe dagen op?" (Ski/Snowboard) = standaard voor nieuwe dagen (setting `sportDefault`).
- Per dag aanpasbaar via ⋯-menu: "Markeer als snowboarddag" / "Markeer als skidag". Kolom `sessions.sport` (migratie), in back-up/herstel.
- 🏂 in dagkop, home-regel en dagbalk; Seizoen → Cijfers toont "⛷️ N skidagen · 🏂 M snowboarddagen" zodra er snowboarddagen zijn.
- Ochtendmelding volgt de sport ("…snowboarden?"). Nieuwe module src/sport.ts, scripts/sport-test.ts (in CI). Overige statistiekteksten ("Skiën") ongewijzigd.
- Getest: tsc, alle testscripts, expo export android. Niet op toestel of in screenshot-rig gecontroleerd.

## Update: Fit-scherm met oefeningen (build 42)
- Nieuw 💪-icoon op home (naast 🏅/kaart/instellingen) → scherm "Fit blijven" met 3 tabs: Oefeningen (20 oefeningen in 6 groepen: beenkracht, core, balans, explosiviteit, conditie, mobiliteit; uitklapbaar met uitleg, dosering, waarom, knop "Vandaag gedaan"), Schema (fases Basis/Opbouw/Laatste weken met voorbeeldweek), Logboek (trainingsdagen deze week, reeks weken met ≥2 dagen, staafgrafiek 8 weken, recente dagen).
- Oefeningtekst zit tweetalig (nl/en) in src/fit.ts; logica getest in scripts/fit-test.ts (in CI); opslag via setting `fitLog` (src/fitStore.ts), zit in back-up.
- UI-teksten vertaald (en/extra.txt → 646 exact / 183 patronen).
- Niet op toestel of in screenshot-rig bekeken. Geen herinneringen/notificaties (bewust niet).

## Update: rustiger kopscherm en afgeknipte tekst (build 43)
- Titel is nu "Ski Tracker" / "SKI TRACKER" (ook op de seizoenskaart). Kop heeft alleen kaart- en instellingenknop; 🏅 Medailles en 💪 Fit blijven staan als knoppenrij onder "Pistekaart en route" (ook tijdens opname).
- Afkappen: taalkeuze en sportkeuze wrappen naar een tweede regel i.p.v. woorden af te breken (minWidth 104); niet-geselecteerde opties hebben een rand; themategels tonen "Pistebord" i.p.v. hoofdletters die werden afgekapt; Btn, Chip en TabBar krimpen tekst (adjustsFontSizeToFit, min 0,6) in plaats van afbreken.
- Gecontroleerd in web-rig op 320/360 dp; adjustsFontSizeToFit werkt daar niet (Android wel), dus afkappen op echt toestel nog te bevestigen.

## Update: trainingsschema met animatie (build 44)
- Fit → tab Schema (nu eerste tab): kies hoeveel weken tot je reis (4/8/12/16/24) → schema van vandaag tot vertrek. Fases per week: >10 weken te gaan = Basis, 3–10 = Opbouw, laatste 2 = Onderhoud; wekelijkse notitie (volume +1 set, rustweek elke 4e week, laatste weken half volume). Toont voortgang, "Vandaag"/"Volgende training" met Start-knop, weekoverzicht (✓/○, week bladeren), schema opnieuw instellen (Alert).
- Training starten opent een begeleide sessie: per oefening animatie + dosering + uitleg, Vorige/Volgende, "Training afronden" logt sessie (`sess:W:key`) + oefeningen in `fitLog`. Plan in setting `fitPlan`; beide in back-up.
- Animatie: src/fitPose.ts (pure FK/IK-stokfiguur, zijaanzicht, 21 animaties, keyframes met easing), src/components/ExerciseFigure.tsx (react-native-svg, RAF-loop). Ook uitklapbaar bij elke oefening in tab Oefeningen.
- Planlogica src/fitPlan.ts. Tests: scripts/fitpose-test.ts (bereik/vloer/beeld voor alle frames), scripts/fitplan-test.ts; beide in CI.
- Beperking: zijwaartse stappen (band) en skaterjumps zijn in zijaanzicht benaderd; geen timers/rustcountdown. Web-rig gecontroleerd; niet op toestel.

## Update: mooiere oefenfiguur (build 44)
- ExerciseFigure tekent nu een mannequin in skikleding i.p.v. een stokfiguur: gevulde ledematen (broek, jas in themakleur accent, handschoenen, schoenen), hoofd met rode muts + pompon en skibril, gewicht als zwarte bal met glans, schaduw en grondverloop, afgeronde paneelachtergrond; verre zijde donkerder. Skelet en animaties (src/fitPose.ts) ongewijzigd.
- Kleuren volgen het thema (donker: lichtere broek/schoenen). Web-rig gecontroleerd (squat, band, wallsit, back, hamcalf, hipflex); niet op toestel.

## Update: keuze figuurstijl (build 44)
- Fit-scherm: chips "Figuur: Skikleding / Stokman" (setting `fitLook`, in back-up). ExerciseFigure krijgt prop `look`; stokman = de eerdere lijnenfiguur. Werkt in sessie en bij uitgeklapte oefeningen.

## Update: besluit verdienmodel
- Besluit gebruiker (18 dec 2026): eerst gratis publiceren, advertenties later. Handelaarsstatus in Play Console staat op "geen-handelaarsaccount" (bevestigd door Google); bij advertenties of betaalde versie moet dat herzien worden (adres/telefoon/e-mail worden dan publiek).
- Later voor advertenties: AdMob + `react-native-google-mobile-ads` (Expo config plugin met `androidAppId`, niet in Expo Go), UMP-toestemming bij elke start, PRIVACY.md en Data safety aanpassen, "Advertenties: ja" in Console, geen advertenties tijdens opnemen en geen locatie naar de SDK. Alternatieven: Pro (Play Billing), sponsorregel, giftenlink.
- Niets gebouwd voor advertenties.

## Update: ACTIVITY_RECOGNITION geblokkeerd (build 45)
- Play Console vroeg een Gezondheidsapps-verklaring omdat expo-sensors (alleen Barometer in gebruik) `ACTIVITY_RECOGNITION` in het manifest zet. De app gebruikt de stappenteller niet.
- `app.json` blockedPermissions + `android.permission.ACTIVITY_RECOGNITION`; gecontroleerd met `expo prebuild` in een kopie: manifest bevat `tools:node="remove"`.
- Volgende stap: `.aab` van build 45 uploaden naar de interne test; daarna vervalt de verklaring in de Console.

## What failed + why
- **CARTO-tegels werken niet meer zonder API-sleutel.** Dat kon ik niet zien voordat het op de telefoon stond, omdat de container kaarttegelservers niet kan bereiken. Vervangen door Esri Canvas.
- **`InteractionManager` bestaat niet meer in React Native 0.88.** Het uitgestelde rekenen gebruikt nu twee `requestAnimationFrame`s, zodat de spinner en het eerste frame van de overgang getekend zijn voordat de analyse begint.
- **`npx expo install` kon geen versie-informatie ophalen**, omdat de netwerkregels van deze sessie `api.expo.dev` blokkeren. Opgelost met `EXPO_OFFLINE=1`: dan gebruikt Expo de versielijst die het al meeneemt.
- **Lokaal een APK bouwen lukt niet**, omdat `dl.google.com` (de Android SDK) geblokkeerd is. Opgelost door het bouwen via GitHub Actions te laten lopen.
- **`gh` is niet ingelogd** (ongeldig token). Een repo koppelen gaat dus via de add_repo-tool, nadat de gebruiker een repo heeft aangemaakt.
- **De barometer is bewust nog niet gebruikt.** Of de OnePlus 12 er een heeft is niet vastgesteld, en of sensoren blijven doorlopen terwijl de app op de achtergrond draait is onzeker. Fase 1 gebruikt daarom de GPS-hoogte met filtering.
- **Onbekend tot de eerste echte test:** of OxygenOS de achtergrondservice stopt terwijl de batterijoptimalisatie aan staat.

## Next step
0. **Build 25 staat klaar** (https://github.com/Patrick-Ster/Ski-Tracker/releases/download/build-25/SkiTracker-25.apk). Bij de eerste start worden de opgeslagen pistegebieden eenmalig gewist, zodat je het automatisch downloaden test.
0. **Build 27 (nieuw):** zet bij een lift "dicht" (pistekaart → Open / dicht vandaag) en kijk of "Naar mijn hotel" een andere route kiest. Download je gebied opnieuw voor de openingstijden. Na een tweede dag op een bekende piste: klopt het 🏆 met de tabel?
0. **Build 26:** kijk of de secties op het startscherm en het dagscherm nu duidelijk van elkaar te onderscheiden zijn, in alle 3 de stijlen en in zon-modus.
0. **Na installatie, nieuw:** zet "Naar hotel" aan met de telefoon op stil en voel of de trillingen op tijd komen. Kijk na het stoppen of het dagrapport komt, vul een notitie in, en probeer 👻 bij een piste die je vaker hebt gedaan.
0. **Vandaag na de build:** open de dag → ⋯ → Samenvoegen, zodat de twee opnames van 9 dec één dag worden. Vergelijk daarna met Ski Tracks: 8 runs, 5,5 km skiën, 929 m omlaag, gem. 26,8 km/u.
0. **Pistenamen:** tik nu in de huidige build op "Download pistes rond mijn positie" en noteer de foutmelding als het mislukt. Na de build van vanavond moeten de namen vanzelf komen tijdens de opname.
0. **Vandaag: feedback verzamelen, vanavond één build** (tussendoor gepusht met `[skip ci]`). Na die build: open de dag van vandaag. De hoogte bij EURO moet nu rond 1.910 m liggen, en de nep-afdaling bij de lift moet weg zijn.
1. **Op de telefoon (build 24), auto-start:**
   - Open de app één keer, zodat de nieuwe geofences worden geregistreerd. Controleer bij Instellingen → Opnemen of er staat "Actief voor … liftstations". Staat er "Nodig: locatietoestemming Altijd toestaan", zet die dan aan.
   - OxygenOS: Instellingen → Batterij → SkiTracker → "Niet optimaliseren" / "Achtergrondactiviteit toestaan".
   - Morgen: doe niets en kijk of de opname vanzelf start bij de lift, of tik op de ochtendmelding van 08:30.
2. **Op de telefoon (build 23), gesproken navigatie:**
   - Controleer of de Nederlandse stem werkt. Zo niet: Android-instellingen → Systeem → Talen → Tekst-naar-spraak → Google → installeer Nederlands. Doe dat met wifi, dan werkt de stem ook offline.
   - Rij een tocht met een oortje in of met de telefoon in je borstzak (het scherm blijft aan). Let op of de aankondigingen op tijd komen, en of links/rechts klopt bij liftuitstappen en splitsingen.
3. **Op de telefoon (build 22), tochten:**
   - Plan 's avonds een tocht voor morgen: zet "Tocht met meerdere stops" aan, kies "Vanaf hotel", tik 3–4 stops en bewaar hem.
   - Op de piste: Mijn tochten → ▶. Let op of de stappen op tijd wisselen, of "nog X m" klopt, en of een nieuwe route komt als je bewust afwijkt.
   - Noteer stappen die niet kloppen met de borden. Waarschijnlijk staat de piste dan verkeerd in OSM, of ligt een liftstation verder dan 90 m van de piste.
4. **Op de telefoon (build 21), pistekaart:**
   - Download eerst je skigebied (Instellingen → Pistes offline, of de knop op de pistekaart).
   - Open de pistekaart via het kaarticoon. Plan een paar bekende routes, bijvoorbeeld van Ortisei naar Seceda, naar de Saslong, of terug naar je hotel. Controleer of ze kloppen met de borden.
   - Een rode waarschuwing over omhoog lopen bij een route die eigenlijk gewoon kan, betekent dat de piste in OSM de verkeerde kant op getekend staat, of dat er een verbinding ontbreekt. Noteer welke.
5. **Op de telefoon (build 20):**
   - Open een dag → tabblad Verhaal. Veeg daarna naar links en rechts tussen dagen en tussen afdalingen.
   - Deel een dag in de 3 stijlen (Kaart, Story, Met foto).
   - Zet Zon-modus aan op de piste en controleer of alles nog leesbaar is en past. Laat Automatisch donker aan en kijk na zonsondergang.
   - Stop een opname en kijk of er een medaille-pop-up komt (alleen bij iets nieuws). Seizoen → Medailles.
   - Seizoen → Seizoensoverzicht: geef toegang tot je foto's en deel de collage.
6. **Ook nog op de telefoon (build 19):**
   - Start de app één keer met internet, zodat de hutten bij je opgeslagen gebieden komen. Kijk daarna bij een dag naar Overzicht → Pauzes en naar de kaart.
   - Kaart → "Foto's van deze dag op de kaart".
   - Stel je hotel in (Instellingen → Opnemen). Controleer na de skidag of de opname vanzelf stopte.
   - Seizoen → Pistes verzamelen: controleer het percentage. Een gedownload gebied geeft het volledige totaal.
   - Na 2 of meer dagen: open de chip Vakantie en probeer de deelafbeelding.
   - Bekijk een dag in Val Gardena met Luchtfoto, Terrein, Licht en Donker, en zoom flink in.
   - Instellingen → Pistes offline: zoek je skigebied en download het. Open daarna een dag of de kaart en kijk of de pistes er staan.
   - Controleer of Licht en Donker op de kaart nu tegels tonen.
   - Loop de tabbladen van een dag door en probeer het ⋯-menu.
   - Sleep over een grafiek.
   - Start een korte testopname, open "Groot scherm" (het scherm moet aan blijven), stop binnen 3 min en controleer dat de verwijdervraag komt.
   - Nog open van build 12: weerblok, afspelen, deelafbeelding, gewicht.
   - Importeer een Ski Tracks-GPX en vergelijk de cijfers met Ski Tracks. Dat is de afstemming die nog openstaat.
7. **Geparkeerd:** Strava, Health Connect, ronde 5 (widget, Wear OS).
8. **Later, publicatie in de Play Store (na de vakantie, live vóór oktober 2027):**
   - **Account:** Play Console-organisatieaccount ($25). Daarmee hoeft er geen gesloten test met 12 testers te komen.
     - Nodig: inschrijving bij de KvK (eenmanszaak is genoeg) en een D-U-N-S-nummer (gratis, 1–4 weken).
     - Daarnaast een website, een telefoonnummer en een contact-e-mailadres.
     - In de store staat de bedrijfsnaam, niet je privé-adres.
     - Je hebt al een eenmanszaak in de KOR. Voeg de app daar als activiteit aan toe bij de KvK; geen tweede bedrijf nodig.
     - Btw: Google is voor de btw de verkoper en draagt de btw van het land van de koper af. Jij levert aan Google Ireland, met verlegde btw.
     - Navragen bij de BelastingTelefoon of je boekhouder vóór livegang: telt deze omzet mee voor de KOR-drempel van €20.000, en moet je met de KOR toch een ICP-opgaaf doen?
   - **Doel:** €50 per maand netto, dus ongeveer €700 omzet per jaar. Dat zijn ca. 90 Pro-abonnees of 2.000–3.000 downloads.
   - **Verdienmodel:** gratis, plus Pro voor €7,99 per jaar of €19,99 eenmalig.
     - Gratis: opnemen, statistieken, kaart, pistenamen.
     - Pro: hotelnavigatie en tochten, ghost-vergelijking, uitdagingen, seizoensoverzicht, deelafbeeldingen zonder watermerk.
   - **Bouwen:**
     - eigen naam en applicatie-ID;
     - AAB-build met een oplopende versionCode;
     - Play Billing via RevenueCat;
     - het Pro-slot op de functies;
     - Engels en Duits naast Nederlands;
     - een uitlegscherm vóór de vraag om locatie op de achtergrond;
     - een privacypagina;
     - een eigen tegelprovider (sleutel via een secret);
     - pistedata per gebied zelf hosten;
     - een licentiescherm.
   - **Groei:**
     - naam en link op de deelafbeeldingen;
     - om een review vragen na een goede dag (in-app review);
     - storeteksten in 3 talen met zoekwoorden als "pistekaart navigatie" en namen van skigebieden;
     - korte video's van de hotelnavigatie en de ghost-race voor r/skiing, TikTok en wintersportfora.
   - **Verwachting:** zonder promotie 300–1.500 downloads in jaar 1; met ongeveer een uur per week promotie zo'n 3.000.
