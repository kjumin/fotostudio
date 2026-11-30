// Gegevenstoegang voor auto's, foto's en opties.
import { sql } from './db.js';
import { downloadUrl } from './s3.js';

export async function maakAuto({ kenteken, rdw, preset, opdracht, fotos }) {
	return sql().begin(async (tx) => {
		const [auto] = await tx`
			insert into fotostudio.auto (kenteken, merk, model, bouwjaar, kleur, preset, opdracht)
			values (${kenteken}, ${rdw?.merk ?? null}, ${rdw?.model ?? null}, ${rdw?.bouwjaar ?? null},
			        ${rdw?.kleur ?? null}, ${preset}, ${opdracht || null})
			returning id`;
		const rows = fotos.map((f, i) => ({
			auto_id: auto.id,
			naam: f.naam.slice(0, 200),
			upload_nr: i + 1,
			volgorde: i + 1,
			object_origineel: `auto/${auto.id}/origineel/${String(i + 1).padStart(3, '0')}.jpg`,
			object_thumb: `auto/${auto.id}/thumb/${String(i + 1).padStart(3, '0')}.jpg`
		}));
		const inserted = await tx`
			insert into fotostudio.foto ${tx(rows, 'auto_id', 'naam', 'upload_nr', 'volgorde', 'object_origineel', 'object_thumb')}
			returning id, upload_nr, object_origineel, object_thumb`;
		inserted.sort((a, b) => a.uploadNr - b.uploadNr);
		return { id: auto.id, fotos: inserted };
	});
}

export async function getAuto(id) {
	if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
	const [auto] = await sql()`select * from fotostudio.auto where id = ${id}`;
	return auto ?? null;
}

export async function getFotos(autoId, { urls = true } = {}) {
	const fotos = await sql()`
		select * from fotostudio.foto where auto_id = ${autoId}
		order by uitgesloten, volgorde nulls last, upload_nr`;
	if (!urls) return fotos;
	return Promise.all(
		fotos.map(async (f) => ({
			...f,
			thumbUrl: await downloadUrl(f.objectBewerktThumb || f.objectThumb),
			origineelUrl: await downloadUrl(f.objectOrigineel),
			bewerktUrl: await downloadUrl(f.objectBewerkt),
			bewerktThumbUrl: await downloadUrl(f.objectBewerktThumb || f.objectBewerkt)
		}))
	);
}

export async function getOpties(autoId) {
	return sql()`select * from fotostudio.optie where auto_id = ${autoId} order by zekerheid, naam`;
}

export async function getCommandos(autoId) {
	return sql()`select * from fotostudio.commando where auto_id = ${autoId} order by aangemaakt desc limit 20`;
}

export async function zetStatus(id, status, { stap, fout } = {}) {
	await sql()`
		update fotostudio.auto
		set status = ${status}, stap = coalesce(${stap ?? null}, stap), fout = ${fout ?? null}, bijgewerkt = now()
		where id = ${id}`;
}

export async function markeerGeupload(autoId, fotoIds) {
	await sql()`update fotostudio.foto set geupload = true where auto_id = ${autoId} and id = any(${fotoIds}::uuid[])`;
	// Niet-geüploade foto's doen niet mee.
	await sql()`delete from fotostudio.foto where auto_id = ${autoId} and not geupload`;
}

/** Nieuwe volgorde: lijst foto-id's in volgorde; de rest blijft uitgesloten. */
export async function zetVolgorde(autoId, fotoIds) {
	await sql().begin(async (tx) => {
		for (const [i, id] of fotoIds.entries()) {
			await tx`update fotostudio.foto set volgorde = ${i + 1} where auto_id = ${autoId} and id = ${id}`;
		}
		await tx`update fotostudio.auto set bijgewerkt = now() where id = ${autoId}`;
	});
}

export async function zetUitgesloten(autoId, fotoId, uitgesloten) {
	await sql()`update fotostudio.foto set uitgesloten = ${uitgesloten} where auto_id = ${autoId} and id = ${fotoId}`;
}

export async function zetOptie(autoId, optieId, aangevinkt) {
	await sql()`update fotostudio.optie set aangevinkt = ${aangevinkt} where auto_id = ${autoId} and id = ${optieId}`;
}

export async function nieuwCommando(autoId, tekst) {
	const [c] = await sql()`insert into fotostudio.commando (auto_id, tekst) values (${autoId}, ${tekst}) returning id`;
	return c.id;
}

export async function commandoFout(id, fout) {
	await sql()`update fotostudio.commando set status = 'fout', antwoord = ${fout} where id = ${id}`;
}

export async function lijst() {
	return sql()`
		select a.*, (select count(*)::int from fotostudio.foto f where f.auto_id = a.id and not f.uitgesloten) as aantal_fotos
		from fotostudio.auto a order by a.aangemaakt desc limit 500`;
}

export async function tellers() {
	const rows = await sql()`select status, count(*)::int as n from fotostudio.auto group by status`;
	return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}
