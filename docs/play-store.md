# Google Play: wat je invult en aanlevert

Alle teksten hieronder zijn concepten die je zelf nakijkt. Regels van Google veranderen; controleer in de Play Console.

## 1. Account (jij)
- Play Console-ontwikkelaarsaccount: **eenmalig $25 (ongeveer €23), geen jaarlijkse kosten**. Persoonlijk of organisatie.
- Persoonlijk account (aangemaakt na 13-11-2023): eerst een gesloten test met minstens 12 testers die 14 dagen achter elkaar zijn aangemeld, dan pas productie aanvragen. Organisatieaccount (D-U-N-S-nummer, gratis aan te vragen bij Dun & Bradstreet) is daarvan vrijgesteld.
- Identiteitscontrole (paspoort/ID, adres, telefoon). Bij betaalde apps of Pro-aankopen ook een betalingsprofiel (Google houdt 15% (eerste $1 mln/jaar) of 30% in; abonnementen 15%).

## 2. Bestanden uit de build
- Elke GitHub-build maakt ook `SkiTracker-play-<N>.aab` (zonder batterij-vrijstellingspermissie) in de release.
- Play App Signing: upload dit bestand in de Play Console. Google beheert de uiteindelijke sleutel. **Telefoons waar nu de APK op staat kunnen niet bijwerken naar de Play-versie (andere handtekening): eerst verwijderen en een back-up terugzetten.** De huidige keystore blijft je uploadsleutel; bewaar hem.
- Doel-API 36 is al ingesteld door Expo SDK 58 (minSdk 24).

## 3. Winkelvermelding (concept)
**Naam:** SkiTracker – skidag opnemen
**Korte beschrijving (80):** Neem je skidag op: afdalingen, liften, snelheid en hoogtemeters, offline.
**Lange beschrijving:**
SkiTracker neemt je skidag op met de gps van je telefoon, ook als het scherm uit staat. Daarna zie je per afdaling snelheid, hoogteverschil, afstand en tijd, per lift de wachttijd, en op de kaart welke pistes je skiede.
• Automatische herkenning van afdalingen en liften
• Pistes en liften met naam (OpenStreetMap), ook offline te downloaden
• Dagverhaal, medailles, seizoensoverzicht en records
• Weer en voorspelling voor morgen
• Routeplanner op de pistekaart, tochten plannen en navigeren
• Alles blijft op je telefoon: geen account, geen reclame
• Back-up, GPX-import en -export
Locatie wordt op de achtergrond gebruikt zolang een opname loopt.
**Categorie:** Gezondheid en fitness (of Sport). **Contact:** e-mail + website (zie privacy). **Privacybeleid-URL:** https://github.com/Patrick-Ster/Ski-Tracker/blob/main/PRIVACY.md
**Afbeeldingen:** icoon 512×512, feature graphic 1024×500, minstens 2 telefoon-schermafbeeldingen (liefst 4–8, 9:16).

## 4. Gegevensbeveiliging (Data safety)
- Verzamelt locatie: **ja** (nauwkeurig, ook achtergrond). Gebruik: app-functionaliteit. Verplicht (kernfunctie). **Niet gedeeld** met derden; wordt niet naar ons verstuurd (blijft op het apparaat).
- Coördinaten naar kaart-/weerdiensten: dit zijn dienstverleners die een verzoek beantwoorden. Geef in de Console aan dat gegevens worden "verzonden naar services voor het leveren van de functie" zoals Google dat omschrijft (controleer de actuele vraagtekst); er is geen verkoop of reclame.
- Foto's: alleen via de systeemkiezer, op apparaat. Gewicht en notities: op apparaat.
- Versleuteld onderweg: ja (https). Verwijdering: gebruiker kan alle gegevens in de app wissen.
- Geen account, geen advertenties, geen analytics.

## 5. Achtergrondlocatie (Permissions Declaration Form)
Kernfunctie: de app neemt een skidag op terwijl de telefoon in de jaszak zit en het scherm uit staat. Zonder achtergrondlocatie breekt de opname af zodra het scherm vergrendelt of Android de app beperkt.
Voor het formulier lever je aan:
1. Beschrijving: "SkiTracker records the user's ski day (route, speed, altitude, descents, lifts). The user starts the recording; it continues with the screen off because the phone is in a pocket. A persistent notification shows while recording. Data stays on the device."
2. Demo-video (YouTube, niet openbaar): app openen → Start → uitlegscherm "Locatie ook op de achtergrond" → Android-vraag "Altijd toestaan" → melding tijdens opname → scherm uit → terug naar de app met de opgenomen route.
3. Het uitlegscherm in de app (komt vóór de systeemvraag): zie `src/legal.ts`.
4. Foreground-servicetype `location`: verantwoording = hetzelfde (opname loopt als voorgrondservice met melding).

## 6. Andere formulieren
- Inhoudsclassificatie (IARC-vragenlijst): geen geweld/gokken; antwoord eerlijk, resultaat meestal 3+/Everyone.
- Doelgroep: 13+ of volwassenen (niet kinderen).
- Advertenties: nee. Nieuws-/gezondheidsapp-verklaring: niet van toepassing (controleer of "gezondheid" in categorie een extra verklaring vraagt; kies anders Sport).
- Belasting: Nederlandse btw/KOR en ICP: BelastingTelefoon of accountant (zie handsoff.md).

## 7. Nog open in de app
- Kaartbronnen met commercieel recht (Esri, OpenTopoMap, Overpass, Nominatim): zie handsoff.md "licentiecheck".
- Betalen (Pro) via Google Play Billing, als je dat wilt.
- (Gedaan) WebView-baseUrl wijst nu naar de GitHub-repo i.p.v. het niet-bezeten domein skitracker.app.

## 8. Engelse vermelding (concept)
**Title:** SkiTracker – ski day recorder
**Short description (80):** Record your ski day: runs, lifts, speed and vertical metres. Offline, private.
**Full description:**
SkiTracker records your ski day with your phone's GPS, even with the screen off. Afterwards you see speed, vertical drop, distance and time per run, the queue time per lift, and which pistes you skied on the map.
• Automatic detection of runs and lifts
• Named pistes and lifts (OpenStreetMap), downloadable for offline use
• Day story, medals, season overview and records
• Weather and tomorrow's forecast
• Route planner on the piste map, plan and follow tours
• Everything stays on your phone: no account, no ads
• Backup, GPX import and export
Location is used in the background while a recording is running.

## 9. Grafische bestanden (in `store/`)
- `store/icon-512.png` (512×512) en `store/feature-graphic-1024x500.png`: klaar. Gemaakt met `store/make-graphics.js.txt` (Playwright; hernoem naar .js).
- **Schermafbeeldingen moet jij maken** met een echte opname op je telefoon (Google wil echte schermen, geen verzonnen). Minimaal 2, liefst 6–8, staand. Voorstel: dagoverzicht, kaart met track, afdalingen, pistekaart met namen, live-scherm, seizoensoverzicht, deelkaart. Maak ze bij voorkeur met testdata (geen privélocatie zichtbaar: zoom uit of gebruik een dag die je wilt tonen).

## 10. Stappenplan (volgorde)
1. **Naam en pakketnaam vastleggen** (zie handsoff.md): vóór de eerste upload; de pakketnaam is daarna niet meer te wijzigen.
2. Ontwikkelaarsaccount aanmaken, identiteit verifiëren ($25 eenmalig).
3. App aanmaken in de Play Console: gratis, Nederlands standaard, Engels erbij.
4. Winkelvermelding invullen (sectie 3 en 8), grafische bestanden uploaden, privacy-URL invullen.
5. Formulieren: Data safety (sectie 4), content rating, doelgroep, advertenties nee, achtergrondlocatie + foreground service `location` (sectie 5, met demovideo).
6. Release → Testen → **Gesloten test**: upload `SkiTracker-play-<N>.aab`; nodig minstens 12 testers uit (e-mailadressen van Google-accounts of een Google-groep) en laat ze deelnemen; 14 dagen laten lopen. (Alleen voor persoonlijke accounts na 13-11-2023.)
7. Na 14 dagen: productie aanvragen, beoordeling door Google (dagen tot weken, vooral door achtergrondlocatie).
8. Daarna elke versie: nieuwe `.aab` van een nieuwe build (versionCode loopt automatisch op).

## 11. Wat ik nog kan doen
- Naam/pakketnaam aanpassen zodra jij kiest.
- Play Billing inbouwen als je Pro wilt.
- Kaartlagen op Esri-sleutel zetten zodra je de sleutel hebt.
