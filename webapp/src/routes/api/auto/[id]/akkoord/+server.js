// Controle klaar: definitieve volgorde en opties naar n8n (Wheelerdelta).
import { error, json } from '@sveltejs/kit';
import { getAuto, getFotos, getOpties, zetStatus } from '$lib/server/autos.js';
import { config } from '$lib/server/config.js';
import { PipelineFout, webhook } from '$lib/server/n8n.js';

export async function POST({ params }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'controle') error(409, 'Deze auto wacht niet op controle');
	const fotos = (await getFotos(auto.id, { urls: false })).filter((f) => !f.uitgesloten);
	const opties = (await getOpties(auto.id)).filter((o) => o.aangevinkt).map((o) => o.naam);
	if (fotos.length === 0) error(400, "Geen foto's over");

	if (!config.demo) {
		try {
			await webhook('fotostudio/akkoord', {
				autoId: auto.id,
				kenteken: auto.kenteken,
				fotos: fotos.map((f, i) => ({ nr: i + 1, id: f.id, object: f.objectBewerkt || f.objectOrigineel })),
				opties
			});
		} catch (e) {
			if (!(e instanceof PipelineFout)) throw e;
			error(502, e.message);
		}
	}
	await zetStatus(auto.id, 'naar_wheelerdelta');
	return json({ ok: true });
}
