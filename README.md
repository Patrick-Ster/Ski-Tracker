# SkiTracker

Android-app die een skidag op de achtergrond met GPS registreert, afdalingen en liften automatisch herkent en statistieken toont (topsnelheid, hoogtemeters, afstand, tijd op piste/in lift, kaart, hoogteprofiel, GPX-export).

## Installeren
Open op je Android-telefoon de nieuwste [Release](../../releases/latest) en installeer het `.apk`-bestand.

## Bouwen
Elke push naar `main` bouwt via GitHub Actions een APK. Daarvoor is het repository-secret `KEYSTORE_PASSPHRASE` nodig (ontsleutelt `credentials/skitracker.keystore.enc`).

Lokaal testen: `npm ci`, dan `npx tsx scripts/<naam>.ts` voor `simulate` (afdalingen/liften herkennen), `pistes-test` (koppelen aan OpenStreetMap), `altitude-test` (hoogte boven zeeniveau, barometer) `gpsmode-test` (accubesparing) en `round4-test` (GPX/KML-import, calorieën, weer, lawinebulletins).

Leaflet zit in de app (`src/leafletAsset.ts`). Na een Leaflet-update: `npx tsx scripts/embed-leaflet.ts`. Het geoïde-raster (`src/geoidGrid.ts`) komt uit `npx tsx scripts/embed-geoid.ts`.

## Copyright
© 2026 Patrick-Ster. Alle rechten voorbehouden – zie [LICENSE](LICENSE). Onderdelen van derden: zie [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
