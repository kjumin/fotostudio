import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Alleen voor `npm run dev`: /fotos naar Garage, zoals de nginx in de pod.
// Zet dan S3_SIGN_ENDPOINT gelijk aan S3_ENDPOINT (changeOrigin zet die Host).
const s3 = process.env.S3_ENDPOINT;

export default defineConfig({
	plugins: [sveltekit()],
	server: s3 ? { proxy: { '/fotos': { target: s3, changeOrigin: true } } } : {}
});
