import { error, json } from '@sveltejs/kit';
import { getAuto, zetOptie } from '$lib/server/autos.js';

export async function PATCH({ params, request }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'controle') error(409, 'Alleen tijdens de controle');
	const { aangevinkt } = await request.json();
	await zetOptie(auto.id, Number(params.optieId), Boolean(aangevinkt));
	return json({ ok: true });
}
