// Uploads klaar: status 'bezig' en de pipeline in n8n starten.
import { error, json } from '@sveltejs/kit';
import { getAuto, getFotos, markeerGeupload, zetStatus } from '$lib/server/autos.js';
import { config } from '$lib/server/config.js';
import { simuleer } from '$lib/server/demo.js';
import { PipelineFout, webhook } from '$lib/server/n8n.js';

export async function POST({ params, request }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'uploaden') error(409, 'Deze auto is al gestart');
	const { geupload } = await request.json();
	if (!Array.isArray(geupload) || geupload.length === 0) error(400, "Geen geüploade foto's");

	await markeerGeupload(auto.id, geupload);
	await zetStatus(auto.id, 'bezig', { stap: 'geupload' });

	if (config.demo) {
		simuleer(auto.id).catch((e) => zetStatus(auto.id, 'fout', { fout: `demo: ${e.message}` }));
		return json({ ok: true });
	}
	const fotos = await getFotos(auto.id, { urls: false });
	try {
		await webhook('fotostudio/nieuw', {
			autoId: auto.id,
			kenteken: auto.kenteken,
			merk: auto.merk,
			model: auto.model,
			bouwjaar: auto.bouwjaar,
			kleur: auto.kleur,
			preset: auto.preset,
			opdracht: auto.opdracht,
			fotos: fotos.map((f) => ({ id: f.id, nr: f.uploadNr, naam: f.naam, object: f.objectOrigineel }))
		});
	} catch (e) {
		if (!(e instanceof PipelineFout)) throw e;
		await zetStatus(auto.id, 'fout', { fout: e.message });
	}
	return json({ ok: true });
}
