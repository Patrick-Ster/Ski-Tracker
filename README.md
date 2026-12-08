# SkiTracker

Android-app die een skidag op de achtergrond met GPS registreert, afdalingen en liften automatisch herkent en statistieken toont (topsnelheid, hoogtemeters, afstand, tijd op piste/in lift, kaart, hoogteprofiel, GPX-export).

## Installeren
Open op je Android-telefoon de nieuwste [Release](../../releases/latest) en installeer het `.apk`-bestand.

## Bouwen
Elke push naar `main` bouwt via GitHub Actions een APK. Daarvoor is het repository-secret `KEYSTORE_PASSPHRASE` nodig (ontsleutelt `credentials/skitracker.keystore.enc`).

Lokaal testen: `npm ci && npx tsx scripts/simulate.ts && npx tsx scripts/pistes-test.ts` (afdalingen/liften herkennen; pistes en liften koppelen aan OpenStreetMap).

Leaflet zit in de app (`src/leafletAsset.ts`). Na een Leaflet-update: `npx tsx scripts/embed-leaflet.ts`.

## Copyright
© 2026 Patrick-Ster. Alle rechten voorbehouden – zie [LICENSE](LICENSE). Onderdelen van derden: zie [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
