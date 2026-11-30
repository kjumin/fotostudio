// Kenteken opzoeken in de RDW open data (Gekentekende voertuigen, m9d7-ebf2).
import { json } from '@sveltejs/kit';
import { normaliseer, isGeldig } from '$lib/kenteken.js';

const RDW = 'https://opendata.rdw.nl/resource/m9d7-ebf2.json';

const hoofdletter = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : null);

export async function GET({ params, fetch, setHeaders }) {
	const k = normaliseer(params.kenteken);
	if (!isGeldig(k)) return json({ gevonden: false, reden: 'ongeldig' }, { status: 400 });
	let rows;
	try {
		const res = await fetch(`${RDW}?kenteken=${k}`, { signal: AbortSignal.timeout(8000) });
		if (!res.ok) throw new Error(`RDW ${res.status}`);
		rows = await res.json();
	} catch {
		return json({ gevonden: false, reden: 'RDW niet bereikbaar' }, { status: 502 });
	}
	setHeaders({ 'cache-control': 'private, max-age=3600' });
	const v = rows[0];
	if (!v) return json({ gevonden: false, reden: 'onbekend kenteken' });
	const datum = v.datum_eerste_toelating || '';
	const merk = v.merk || '';
	let model = v.handelsbenaming || '';
	// handelsbenaming begint soms met het merk: dat eraf halen.
	if (merk && model.toUpperCase().startsWith(merk.toUpperCase() + ' ')) model = model.slice(merk.length + 1);
	return json({
		gevonden: true,
		merk: hoofdletter(merk),
		model: model || null,
		bouwjaar: datum.length >= 4 ? Number(datum.slice(0, 4)) : null,
		kleur: hoofdletter(v.eerste_kleur && v.eerste_kleur !== 'Niet geregistreerd' ? v.eerste_kleur : null)
	});
}
