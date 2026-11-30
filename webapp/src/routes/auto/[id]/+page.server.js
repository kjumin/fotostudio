import { error } from '@sveltejs/kit';
import { getAuto, getCommandos, getFotos, getOpties } from '$lib/server/autos.js';
import { STAPPEN } from '$lib/server/db.js';

export async function load({ params }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	const [fotos, opties, commandos] = await Promise.all([getFotos(auto.id), getOpties(auto.id), getCommandos(auto.id)]);
	return { auto, fotos, opties, commandos, stappen: STAPPEN };
}
