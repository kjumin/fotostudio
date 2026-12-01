// Alle instellingen komen uit omgevingsvariabelen (Kubernetes). Bedrijfsnaam,
// logo en huisstijl staan dus niet in de code.
import { env } from '$env/dynamic/private';

function required(name) {
	const v = env[name];
	if (!v) throw new Error(`Omgevingsvariabele ${name} ontbreekt`);
	return v;
}

export const config = {
	get databaseUrl() {
		return required('DATABASE_URL');
	},
	s3: {
		get bucket() {
			return env.S3_BUCKET || 'fotos';
		},
		get region() {
			return env.S3_REGION || 'garage';
		},
		// Binnen het cluster (server -> Garage).
		get endpoint() {
			return required('S3_ENDPOINT');
		},
		// Endpoint waarvoor presigned URLs getekend worden. Alleen de Host telt:
		// de nginx in de pod zet die Host richting Garage (zie s3.js).
		get signEndpoint() {
			return env.S3_SIGN_ENDPOINT || 'http://fotostudio-s3';
		},
		get accessKeyId() {
			return required('S3_ACCESS_KEY_ID');
		},
		get secretAccessKey() {
			return required('S3_SECRET_ACCESS_KEY');
		}
	},
	n8n: {
		// Bijv. http://n8n:5678/webhook (intern, niet via de Ingress).
		get webhookBase() {
			return env.N8N_WEBHOOK_BASE || '';
		},
		get token() {
			return env.N8N_WEBHOOK_TOKEN || '';
		}
	},
	// Demo: zonder n8n de pipeline nabootsen (originelen als 'bewerkt').
	get demo() {
		return env.FOTOSTUDIO_DEMO === '1';
	},
	branding: {
		get naam() {
			return env.BEDRIJF_NAAM || 'Fotostudio';
		},
		get logoUrl() {
			return env.LOGO_URL || '';
		},
		get accent() {
			return env.MERK_KLEUR || '';
		}
	}
};
