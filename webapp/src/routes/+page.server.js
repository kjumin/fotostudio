import { lijst, tellers } from '$lib/server/autos.js';

export async function load() {
	const [autos, aantal] = await Promise.all([lijst(), tellers()]);
	return { autos, aantal };
}
