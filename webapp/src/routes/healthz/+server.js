import { sql } from '$lib/server/db.js';

export async function GET() {
	await sql()`select 1`;
	return new Response('ok');
}
