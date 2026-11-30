// Nieuwe auto: rijen in de database en presigned upload-URLs per foto.
import { error, json } from '@sveltejs/kit';
import { isGeldig, normaliseer } from '$lib/kenteken.js';
import { maakAuto } from '$lib/server/autos.js';
import { uploadUrl } from '$lib/server/s3.js';

const MAX_FOTOS = 150;

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	if (!body) error(400, 'Ongeldige aanvraag');
	const { kenteken, rdw, preset, opdracht, fotos } = body;
	if (!isGeldig(kenteken)) error(400, 'Ongeldig kenteken');
	if (!['afspraken', 'showroom'].includes(preset)) error(400, 'Ongeldige bewerking');
	if (!Array.isArray(fotos) || fotos.length === 0) error(400, "Geen foto's");
	if (fotos.length > MAX_FOTOS) error(400, `Maximaal ${MAX_FOTOS} foto's per auto`);

	const auto = await maakAuto({
		kenteken: normaliseer(kenteken),
		rdw: rdw?.gevonden ? rdw : null,
		preset,
		opdracht: typeof opdracht === 'string' ? opdracht.trim().slice(0, 2000) : null,
		fotos: fotos.map((f) => ({ naam: String(f.naam || 'foto') }))
	});
	const uploads = await Promise.all(
		auto.fotos.map(async (f) => ({
			fotoId: f.id,
			origineel: await uploadUrl(f.objectOrigineel),
			thumb: await uploadUrl(f.objectThumb)
		}))
	);
	return json({ id: auto.id, uploads });
}
