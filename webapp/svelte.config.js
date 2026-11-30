import adapter from '@sveltejs/adapter-node';

/** @type {import('@sveltejs/kit').Config} */
export default {
	kit: {
		adapter: adapter(),
		// Alleen via de eigen pagina's; formulieren van elders weigeren.
		csrf: { checkOrigin: true }
	}
};
