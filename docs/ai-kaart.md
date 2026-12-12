# Getekende kaart maken met ComfyUI (SkiTracker)

Doel: van de kale pistekaart van een skigebied een getekende kaart maken die precies op de pistes past.

## 1. Basis exporteren (in de app)
Pistekaart → kies het gebied → kaartje **Getekende kaart (AI)** → **1. Exporteer basis**.
Je krijgt twee afbeeldingen (deel ze naar je pc, bijvoorbeeld via Drive of mail):
- `<gebied>-lijnen.png`: witte kaart, pistes in hun kleur, liften zwart, hutten bruin.
- `<gebied>-relief.png`: schaduwreliëf van het terrein (alleen als de hoogtes zijn gedownload: Instellingen → Pistes offline).
Beide hebben exact dezelfde grootte (veelvoud van 64, lange kant 1536 px) en dekken exact hetzelfde gebied. Verander de afmetingen NIET (niet bijsnijden, niet draaien). De app onthoudt het gebied van de export.

## 2. Tekenen in ComfyUI (suggestie, niet getest op jouw pc)
Model: kies een model waarvan de licentie commercieel gebruik toestaat als je de app later verkoopt. SDXL base 1.0 (OpenRAIL++) mag; FLUX.1 [schnell] (Apache-2.0) mag; **FLUX.1 [dev] is niet-commercieel**. Controleer de licentie van elk model en elke LoRA zelf.

Nodes (standaard ComfyUI + ControlNet-model "union" voor SDXL, bijvoorbeeld xinsir/controlnet-union-sdxl-1.0):
1. Load Checkpoint (SDXL) → CLIP Text Encode (positief: de prompt uit de app, "2. Prompt delen"; negatief: `text, letters, logo, border, perspective, 3d, photo, blurry`).
2. Load Image (`-relief.png`) → VAE Encode → startbeeld voor de sampler (img2img).
3. Load Image (`-lijnen.png`) → Canny (of direct) → Apply ControlNet (Advanced) met het ControlNet-model, strength 0.8–1.0, end percent 0.8. Dit houdt pistes en liften op hun plek.
4. KSampler: steps 30, cfg 5–7, **denoise 0.55–0.7** (lager = trouwer aan het reliëf, hoger = meer tekening), sampler dpmpp_2m, scheduler karras.
5. VAE Decode → Save Image.
Geen relief beschikbaar? Gebruik de lijnen-afbeelding als startbeeld met denoise 0.8.
Tip: loopt je videokaart vol (VRAM), werk met een kleinere kopie (bijvoorbeeld 1024 px lange kant); de verhouding moet gelijk blijven. De app schaalt de tekening vanzelf op de kaart.

## 3. Importeren (in de app)
Zelfde kaartje → **3. Importeer tekening** → kies de PNG/JPG. Daarna verschijnt **Uitlijnen**: zet de doorzichtigheid op ~50% en schuif/schaal tot de getekende pistes over de echte pistes liggen. De instellingen worden bewaard per gebied. Kaartlaag "Leeg" (balk boven de kaart) laat alleen je tekening en de pistes zien.

## Opmerkingen
- De tekening is een decoratieve achtergrond; de lijnen, namen, je positie en je route blijven de echte vectorlaag.
- Voor de Play Store: gebruik alleen eigen afbeeldingen als invoer (deze export), geen kaarten van anderen.
