# Play Store: jouw volgende acties (in volgorde)

Stand: build 41. `SkiTracker-play-41.aab` staat in de release (gecontroleerd): https://github.com/Patrick-Ster/Ski-Tracker/releases/tag/build-41

Legenda: **Jij** = kan ik niet doen (account, identiteit, telefoon). **Ik** = kan ik in de repo doen als je het zegt.

## Fase A: nu starten (dit duurt het langst, dus eerst)
- [ ] 1. **Jij:** Proton-adres aanmaken (alleen voor dit doel).
- [ ] 2. **Jij:** Google-account maken met "mijn huidige e-mailadres gebruiken" = het Proton-adres.
- [ ] 3. **Jij:** Play Console-account aanmaken met dat Google-account. Type: **persoonlijk**. Kosten $25 eenmalig. Identiteitscontrole (ID, adres, telefoon). Controleer welke ontwikkelaarsnaam publiek zichtbaar wordt.
- [ ] 4. **Jij:** contactadres kiezen voor de winkelvermelding (publiek zichtbaar bij je app). Dit kan het Proton-adres zijn. Geef het door, dan zet ik het in `PRIVACY.md` en `docs/play-store.md`.
- [ ] 5. **Jij:** Google Group aanmaken (naam bijvoorbeeld "SkiTracker testers"); zet "iedereen met de link mag lid worden" aan. Begin met testers zoeken: je hebt er **minstens 12** nodig die **14 dagen achter elkaar** meedoen (Android-gebruikers, liefst 15-20 voor de zekerheid). Tekst voor de uitnodiging heb ik eerder geschreven.

## Fase B: app aanmaken in de Console
- [ ] 6. **Jij:** "App maken": naam **SkiTracker – skidag opnemen**, standaardtaal Nederlands, app (geen spel), gratis. Pakketnaam is `nl.skitracker.app` en ligt vast na de eerste upload.
- [ ] 7. **Jij:** winkelvermelding invullen met de teksten uit `docs/play-store.md` (NL, plus Engels als extra taal): korte en lange beschrijving, categorie Sport (of Gezondheid en fitness), contactadres, privacybeleid-URL `https://github.com/Patrick-Ster/Ski-Tracker/blob/main/PRIVACY.md`.
- [ ] 8. **Jij:** uploaden: `store/icon-512.png`, `store/feature-graphic-1024x500.png`, telefoon-screenshots uit `store/screenshots-nl/` (NL) en `store/screenshots-en/` (EN), nummers 01-08. Maak liefst een paar eigen screenshots op je telefoon met een echte dag; Google wil echte schermen (mijn screenshots zijn demodata uit een webweergave).
- [ ] 9. **Jij:** formulieren (antwoorden staan in `docs/play-store.md`):
  - Data safety (sectie 4)
  - Inhoudsclassificatie (sectie 6)
  - Doelgroep: volwassenen / 13+
  - Advertenties: nee
  - Overheids-, nieuws- en financiële-app-verklaringen: nee/niet van toepassing
  - Gezondheidsverklaring: controleren of de Console er een vraagt (kies anders categorie Sport)

## Fase C: achtergrondlocatie (langste goedkeuring)
- [ ] 10. **Jij:** demovideo opnemen op je telefoon (scherm opnemen), 1-2 minuten, niet-openbaar op YouTube: app openen, Start, het uitlegscherm "Locatie ook op de achtergrond", de systeemvraag "Altijd toestaan", de melding tijdens opname, scherm uit, terug naar de app met de opgenomen route.
- [ ] 11. **Jij:** het formulier voor achtergrondlocatie en het type voorgrondservice "location" invullen. Tekst en onderbouwing staan in `docs/play-store.md` sectie 5.

## Fase D: gesloten test
- [ ] 12. **Jij:** Release > Testen > Gesloten test: maak een track, voeg de Google Group als testers toe, upload `SkiTracker-play-41.aab` (of een nieuwere build), publiceer voor beoordeling.
- [ ] 13. **Jij:** de **opt-in-link** van de test delen met je testers (de link die de Console toont). Zij moeten die openen en "Tester worden" kiezen, daarna de app via Play installeren.
- [ ] 14. **Jij:** 14 dagen laten lopen met minstens 12 actieve testers. Houd bij hoeveel er meedoen; valt iemand af, dan telt de periode niet door tot je weer 12 hebt.
- [ ] 15. **Ik:** bugs uit de test oplossen en nieuwe builds maken (jij zegt "Build"). Elke nieuwe versie komt als nieuwe `.aab` in dezelfde test.

## Fase E: productie
- [ ] 16. **Jij:** na 14 dagen in de Console "Productie aanvragen" (vragenlijst over de test). Beoordeling door Google duurt dagen tot weken, vooral door achtergrondlocatie.
- [ ] 17. **Jij:** productierelease aanmaken, landen kiezen (minstens Nederland, Italië, Oostenrijk, Zwitserland, Duitsland, Frankrijk), uitrollen.

## Voor je eigen telefoons (OnePlus, Samsung)
De APK uit GitHub en de Play-versie hebben een andere handtekening; bijwerken kan niet. Dus: back-up maken in de app (Instellingen), APK verwijderen, Play-versie installeren, back-up terugzetten.

## Bewaren
De keystore (`credentials/skitracker.keystore.enc`) en de wachtwoordzin (GitHub-secret `KEYSTORE_PASSPHRASE`) zijn je uploadsleutel. Bewaar de wachtwoordzin ook ergens veilig buiten GitHub (bijvoorbeeld een wachtwoordmanager).

---

# Controle van de openstaande punten (16 december 2026)

Geen juridisch advies; lees voor elke bron de actuele voorwaarden zelf na.

| Punt | Uitkomst | Actie |
|---|---|---|
| Weer (Open-Meteo) | Al vervangen door MET Norway (gratis, commercieel toegestaan, met herkenbare User-Agent en bronvermelding). | Geen. Lees bij gelegenheid de herziene voorwaarden van MET Norway (2026-11-05). |
| OpenTopoMap (Topo-kaart) | Eigen gebruiksbeleid niet te vinden; alleen vermelding "gratis" en CC-BY-SA met bronvermelding (staat in de app). Het is een door vrijwilligers gehoste server. | Voor een gratis app met weinig gebruikers acceptabel risico. Bij groei vervangen (bijvoorbeeld door een eigen hillshade uit de AWS-hoogtegegevens of een betaalde tegelaanbieder). Optioneel: de beheerders om toestemming mailen. |
| Esri-lagen (Terrein, Licht, Donker, Satelliet, hillshade) zonder sleutel | Dit zijn legacy-endpoints. Esri heeft de uitfasering aangekondigd (eerste fase legacy-basemaps: maart 2028) en stuurt aan op een sleutel (ArcGIS Location Platform, gratis tot 2 miljoen tegels per maand). De voorwaarden voor sleutelloos gebruik zijn niet duidelijk. | Nu geen blokkade; wel een deadline. Plan voor 2027: Esri-sleutel of andere aanbieder. Een sleutel mag niet in de openbare repo; via een GitHub-secret bij de build is mogelijk, maar blijft uit de app te halen. |
| Nominatim (plaatszoeken) | Beleid: maximaal 1 verzoek per seconde voor de hele app, herkenbare User-Agent (staat erin). De app gebruikt het alleen voor een handmatige plaatszoekopdracht. | Geen bij weinig gebruikers. Bij groei vervangen of via eigen instantie. |
| Overpass (pistes en liften) | Publieke servers, eerlijk gebruik, per gebruiker een enkele aanvraag per gebied. De voorgebouwde Alpen-data via GitHub (om Overpass te ontlasten) draait nog niet (de eerdere runs faalden). | De Russische spiegel (`maps.mail.ru`) heb ik uit de lijst gehaald (stond niet in het privacybeleid en is voor een EU-app onwenselijk). Overige servers blijven. |
| Privacybeleid / "Over"-scherm | Noemde CARTO als kaartaanbieder, terwijl de app die niet meer gebruikt. | Verholpen: CARTO verwijderd, "kaartlagen © Esri" toegevoegd. |
| Betalen (Pro) / Play Billing | Niet gebouwd. | Aanrader: eerst gratis uitbrengen. Pro kan later als update, mits je dan ook de bronnenkwestie hierboven oplost. |
| Pakketnaam | `nl.skitracker.app`, definitief na eerste upload. | Alleen wijzigen vóór de eerste upload; zeg het nu als je een andere wilt. |
