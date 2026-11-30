# fotostudio

Fotopipeline voor een autobedrijf: per auto 20-50 foto's netjes maken,
sorteren, het kenteken afdekken en de auto met opties in Wheelerdelta
zetten. De auto zelf mag daarbij **nooit** veranderen (geen generatieve
bewerking van de auto).

| Map | Wat |
|---|---|
| [`webapp/`](webapp/README.md) | Webapp voor de medewerker: nieuwe auto, voortgang, controle, overzicht. Stuurt n8n aan via webhooks. |
| [`worker/`](worker/README.md) | Python: bewerkingsstappen (nu: vergelijkingstest `compare.py`). Wordt later een worker-container. |

Uitrol: in het lab-cluster via Flux, zie de homelab-repo
(`apps/lab/fotostudio`). Bedrijfsnaam, logo, kleuren en de tekst op de
kentekenplaat komen uit de configuratie daar, niet uit deze code.
