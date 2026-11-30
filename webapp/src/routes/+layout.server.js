import { config } from '$lib/server/config.js';

export function load() {
	return { branding: { naam: config.branding.naam, logoUrl: config.branding.logoUrl, accent: config.branding.accent }, demo: config.demo };
}
