// Foto uit de set halen of terugzetten.
import { error, json } from '@sveltejs/kit';
import { getAuto, zetUitgesloten } from '$lib/server/autos.js';

export async function PATCH({ params, request }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'controle') error(409, 'Alleen tijdens de controle');
	const { uitgesloten } = await request.json();
	await zetUitgesloten(auto.id, params.fotoId, Boolean(uitgesloten));
	return json({ ok: true });
}
