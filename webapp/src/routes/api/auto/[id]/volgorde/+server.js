import { error, json } from '@sveltejs/kit';
import { getAuto, zetVolgorde } from '$lib/server/autos.js';

export async function PUT({ params, request }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	if (auto.status !== 'controle') error(409, 'De volgorde kan alleen tijdens de controle veranderen');
	const { volgorde } = await request.json();
	if (!Array.isArray(volgorde)) error(400, 'Ongeldige volgorde');
	await zetVolgorde(auto.id, volgorde);
	return json({ ok: true });
}
