# Fotostudio: vergelijkingstest fotobewerking

`compare.py` stuurt de foto's van één auto door drie routes en zet het
resultaat naast elkaar in `output/overzicht.html`. Zo kun je op het oog
kiezen welke route de foto's mooier maakt zonder de auto te veranderen.

| Route | Wat | Kosten |
|---|---|---|
| `photoroom` | Photoroom Image Editing API: **AI Relight** (`lighting.mode=ai.auto`), achtergrond blijft staan | 1 beeld per foto (Plus-plan); sandbox gratis met watermerk |
| `claid` | Claid.ai: **HDR** (licht en kleur, `adjustments.hdr=100`) | per foto, volgens je Claid-tegoed |
| `goedkoop` | lokaal: witbalans, contrast (CLAHE), verzadiging, verscherping | gratis |

Regel voor elke route: **de auto zelf verandert nooit** (vorm, velgen,
emblemen, schade). Daarom gebruikt dit script geen generatieve functies:
geen Photoroom `beautify`, `expand`, `uncrop`, `upscale` of
`background.prompt`, en geen Claid `polish`, `upscale` of `generative`.

> **Reflecties:** Photoroom heeft geen aparte parameter voor reflecties op glas
> of chroom. Alleen de "beautifier" voor auto's (`beautify.mode=ai.car`) haalt
> reflecties weg, maar die tekent de auto opnieuw en gooit de achtergrond weg.
> Dat mag hier niet, dus die zit er bewust niet in.

## Installeren

Nodig: Python 3.10 of nieuwer. Op Ubuntu/Debian ook `python3-venv`:

```sh
sudo apt install python3-venv
cd ~/repos/fotostudio/worker
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
```

## Sleutels zetten

```sh
export PHOTOROOM_API_KEY=...   # uit het Photoroom-dashboard
export CLAID_API_KEY=...       # uit het Claid-dashboard (scope: Image editing)
```

- **Photoroom draait standaard in de sandbox**: het script zet er zelf
  `sandbox_` voor. Dat is gratis (max. 100 per dag, 1000 per maand), maar
  de resultaten krijgen een watermerk. Voor echte resultaten:
  `export PHOTOROOM_SANDBOX=0`.
- Ontbreekt een sleutel, dan slaat het script die route over en staat
  "overgeslagen" in het overzicht.

## Draaien

```sh
mkdir -p input
cp /pad/naar/fotos-van-een-auto/* input/
python compare.py
xdg-open output/overzicht.html     # of open het bestand in je browser
```

Opties:

```sh
python compare.py --routes goedkoop             # alleen de gratis route
python compare.py --routes photoroom,goedkoop   # subset
python compare.py --workers 3                   # minder foto's tegelijk (standaard 5)
python compare.py --input ~/auto-123 --output ~/auto-123-test
```

Ondersteund: JPEG, PNG, WEBP, TIFF en HEIC (iPhone). Elke foto wordt eerst
rechtop gezet (EXIF), zonder metadata (geen GPS) opgeslagen en verkleind tot
maximaal 3000 px aan de langste kant. AI Relight werkt tot 3500 px, en het
eindformaat wordt toch ongeveer 2500 px.

## Uitvoer

```
output/
  overzicht.html      origineel | Photoroom | Claid | goedkoop, per foto
  compare.log         alles wat er gebeurde, met fouten per foto
  origineel/          de voorbereide originelen
  photoroom/  claid/  goedkoop/
```

Een fout bij één foto of één route stopt het script niet. De fout staat
in `compare.log` en in het overzicht op de plek van die foto. De exitcode
is 1 als er fouten waren.

## Opbouw (voor de latere worker)

```
fotostudio/
  imaging.py          inlezen, rechtop zetten, verkleinen, JPEG (geen AI)
  routes/
    photoroom.py      enhance(jpeg) -> jpeg
    claid.py          enhance(jpeg) -> jpeg
    local.py          enhance(jpeg) -> jpeg, met losse filters
    http.py           time-outs en opnieuw proberen (429/5xx)
  report.py           overzicht.html
compare.py            alleen de test: routes naast elkaar
```

Elke stap is een gewone functie met bytes in en bytes uit. De
worker-container kan dezelfde functies later als stappen aanbieden (bijvoorbeeld
via een kleine HTTP-API die n8n aanroept), samen met de stappen die nog
komen: herkennen (Claude), kenteken (Plate Recognizer + OpenCV),
verkleinen, nummeren en zippen.

## Documentatie van de diensten

- Photoroom: https://docs.photoroom.com/image-editing-api-plus-plan
  (POST `https://image-api.photoroom.com/v2/edit`, header `x-api-key`)
- Claid: https://docs.claid.ai/image-editing-api
  (POST `https://api.claid.ai/v1/image/edit/upload`, header `Authorization: Bearer`)
