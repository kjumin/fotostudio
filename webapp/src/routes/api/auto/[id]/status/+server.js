// Voor polling: status, stap en per foto of hij klaar is.
import { error, json } from '@sveltejs/kit';
import { getAuto } from '$lib/server/autos.js';
import { sql } from '$lib/server/db.js';

export async function GET({ params }) {
	const auto = await getAuto(params.id);
	if (!auto) error(404, 'Auto niet gevonden');
	const fotos = await sql()`select id, status from fotostudio.foto where auto_id = ${auto.id}`;
	return json({ status: auto.status, stap: auto.stap, fout: auto.fout, bijgewerkt: auto.bijgewerkt, fotos });
}
