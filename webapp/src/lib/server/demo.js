// Demo-modus (FOTOSTUDIO_DEMO=1): bootst de n8n-pipeline na zodat de schermen
// te testen zijn voordat de echte workflow bestaat. 'Bewerkt' = het origineel.
import { sql } from './db.js';

const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

export async function simuleer(autoId) {
	const s = sql();
	const stap = (naam) => s`update fotostudio.auto set stap = ${naam}, bijgewerkt = now() where id = ${autoId}`;
	await stap('herkend');
	await wacht(1500);
	await stap('bewerken');
	const fotos = await s`select id from fotostudio.foto where auto_id = ${autoId} order by upload_nr`;
	for (const f of fotos) {
		await s`update fotostudio.foto set status = 'klaar', object_bewerkt = object_origineel,
		        object_bewerkt_thumb = object_thumb where id = ${f.id}`;
		await wacht(300);
	}
	await stap('plaat');
	await wacht(1000);
	await stap('opties');
	await wacht(1000);
	await s`update fotostudio.auto set status = 'controle', stap = 'klaar', bijgewerkt = now() where id = ${autoId}`;
}
