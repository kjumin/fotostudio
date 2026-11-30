// Vrije opdracht ("achtergrond op foto 1 en 4"): n8n vertaalt hem naar vaste acties.
import { error, json } from '@sveltejs/kit';
import { commandoFout, getAuto, nieuwCommando } from '$lib/server/autos.js';
import { PipelineFout, webhook } from '$lib/server/n8n.js';

export async function POST({ params, request }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'controle') error(409, 'Alleen tijdens de controle');
	const { tekst } = await request.json();
	const t = typeof tekst === 'string' ? tekst.trim().slice(0, 1000) : '';
	if (!t) error(400, 'Lege opdracht');
	const id = await nieuwCommando(auto.id, t);
	try {
		await webhook('fotostudio/commando', { autoId: auto.id, commandoId: id, tekst: t });
	} catch (e) {
		if (!(e instanceof PipelineFout)) throw e;
		await commandoFout(id, e.message);
		error(502, e.message);
	}
	return json({ ok: true, id });
}
