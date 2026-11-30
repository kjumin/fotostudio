import { migrate } from '$lib/server/db.js';

// Tabellen aanmaken bij het opstarten (idempotent).
export async function init() {
	await migrate();
}
