// Webhooks naar n8n (intern adres). n8n checkt de header X-Fotostudio-Token
// (Header Auth in de Webhook-node).
import { config } from './config.js';

export class PipelineFout extends Error {}

export async function webhook(pad, body) {
	const base = config.n8n.webhookBase;
	if (!base) throw new PipelineFout('N8N_WEBHOOK_BASE is niet ingesteld');
	let res;
	try {
		res = await fetch(`${base.replace(/\/$/, '')}/${pad}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'x-fotostudio-token': config.n8n.token },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(15000)
		});
	} catch (e) {
		throw new PipelineFout(`n8n niet bereikbaar: ${e.message}`);
	}
	if (!res.ok) {
		const tekst = (await res.text()).slice(0, 200);
		throw new PipelineFout(
			res.status === 404
				? `n8n-workflow '${pad}' bestaat niet of staat niet aan (404)`
				: `n8n antwoordde ${res.status}: ${tekst}`
		);
	}
}
