# webapp

SvelteKit-app (Node, adapter-node) voor de medewerker. Hij ziet alleen deze
app, nooit n8n. Bereikbaar via de Tailscale-Ingress.

| Scherm | Pad | Wat |
|---|---|---|
| Overzicht | `/` | tellers en alle auto's met status |
| Nieuwe auto | `/nieuw` | kenteken (RDW-opzoeking), foto's of hele map slepen, preset, extra opdracht |
| Voortgang | `/auto/<id>` zolang de pipeline loopt | stappen, balk, live raster |
| Controle | `/auto/<id>` bij status `controle` | volgorde slepen, voor/na, opties, commando's, akkoord |

## Hoe een auto door de app gaat

1. **Nieuwe auto**: `POST /api/auto` maakt de auto en foto-rijen aan en geeft
   per foto twee presigned PUT-URL's (S3/Garage). De browser verkleint elke
   foto naar max. 2500 px (JPEG 90) en een thumbnail van 480 px, en uploadt
   die rechtstreeks naar S3 (4 tegelijk).
2. `POST /api/auto/<id>/start` → status `bezig`, stap `geupload`, en de
   webhook **`fotostudio/nieuw`** naar n8n.
3. n8n werkt de tabellen bij (zie hieronder) en zet de status op
   `controle` als alles klaar is.
4. **Controle**: volgorde (direct opgeslagen), foto's uit de set, opties
   aan/uit. Commando's gaan naar de webhook **`fotostudio/commando`**.
5. **Akkoord** → webhook **`fotostudio/akkoord`**, status
   `naar_wheelerdelta`. n8n zet daarna `concept` of `online`.

## Afspraken met n8n

Webhooks: `POST {N8N_WEBHOOK_BASE}/<pad>` met JSON en header
`X-Fotostudio-Token` (in n8n: Webhook-node met Header Auth).

| Pad | Body |
|---|---|
| `fotostudio/nieuw` | `{autoId, kenteken, merk, model, bouwjaar, kleur, preset: "afspraken"\|"showroom", opdracht, fotos: [{id, nr, naam, object}]}` |
| `fotostudio/commando` | `{autoId, commandoId, tekst}` |
| `fotostudio/akkoord` | `{autoId, kenteken, fotos: [{nr, id, object}] (definitieve volgorde), opties: [naam]}` |

`object` is de S3-sleutel in bucket `fotos`. n8n schrijft in Postgres,
schema `fotostudio` (de app maakt de tabellen bij het starten):

- `auto`: `status` (`uploaden`, `bezig`, `controle`, `naar_wheelerdelta`,
  `concept`, `online`, `fout`), `stap` (`geupload`, `herkend`, `bewerken`,
  `plaat`, `opties`, `klaar`), `fout` (tekst bij status `fout`),
  `bijgewerkt = now()` bij elke wijziging.
- `foto`: per foto `status` (`wacht`, `bezig`, `klaar`, `fout`),
  `object_bewerkt` en `object_bewerkt_thumb`, `label` (bijv. "Schuin voor
  L"), `soort`, `hoek`, `plaat_zichtbaar`, `volgorde` en `ai_volgorde`
  (voorstel), `verplaatst` (de AI wijkt af van de uploadvolgorde),
  `uitgesloten`.
- `optie`: `naam`, `zekerheid` (`zeker`/`twijfel`), `fotos` (upload-nummers,
  de app toont ze als positie in de huidige volgorde), `aangevinkt`.
- `commando`: `status` (`verstuurd` → `klaar` of `fout`) en `antwoord`.

## Instellingen (omgeving)

| Variabele | Wat |
|---|---|
| `DATABASE_URL` | Postgres, bijv. `postgres://n8n:…@postgres:5432/n8n` |
| `S3_ENDPOINT` | Garage binnen het cluster, bijv. `http://garage:3900` |
| `S3_SIGN_ENDPOINT` | endpoint waarvoor presigned URLs getekend worden (standaard `http://fotostudio-s3`). De browser krijgt alleen pad + query (`/fotos/…`); de proxy voor de app stuurt `/fotos` naar Garage met deze naam als `Host`. Zo werkt dezelfde URL op elk adres van de app. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET` (`fotos`), `S3_REGION` (`garage`) | |
| `N8N_WEBHOOK_BASE`, `N8N_WEBHOOK_TOKEN` | bijv. `http://n8n:5678/webhook` |
| `BEDRIJF_NAAM`, `LOGO_URL`, `MERK_KLEUR` | huisstijl; overige kleuren in `src/app.css` (CSS-variabelen) |
| `FOTOSTUDIO_DEMO=1` | zonder n8n: de pipeline wordt nagebootst (bewerkt = origineel) |
| `PROTOCOL_HEADER`, `HOST_HEADER` | achter de proxy: `x-forwarded-proto` en `x-forwarded-host`, zodat SvelteKit het adres kent waarmee de browser binnenkwam (de app heeft er meerdere) |

## Ontwikkelen

```sh
cd webapp
npm install
DATABASE_URL=… S3_ENDPOINT=… S3_SIGN_ENDPOINT=<zelfde als S3_ENDPOINT> S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… FOTOSTUDIO_DEMO=1 npm run dev
npm run check
```

De CI (`.github/workflows/webapp.yml`) bouwt het image en pusht
`ghcr.io/kjumin/fotostudio-webapp:0.1.<run>`.
