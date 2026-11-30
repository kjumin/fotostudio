<script>
	import { invalidateAll } from '$app/navigation';
	import { opmaak } from '$lib/kenteken.js';

	let { data } = $props();

	const STATUS = {
		uploaden: 'Uploaden',
		bezig: 'Bezig',
		controle: 'Wacht op controle',
		naar_wheelerdelta: 'Naar Wheelerdelta',
		concept: 'Concept in Wheelerdelta',
		online: 'Online',
		fout: 'Fout'
	};
	const tegels = $derived([
		{ label: 'Bezig', n: (data.aantal.bezig ?? 0) + (data.aantal.uploaden ?? 0) },
		{ label: 'Wacht op controle', n: data.aantal.controle ?? 0 },
		{ label: 'Concept in Wheelerdelta', n: (data.aantal.concept ?? 0) + (data.aantal.naar_wheelerdelta ?? 0) },
		{ label: 'Online', n: data.aantal.online ?? 0 }
	]);
	const datum = (d) => new Date(d).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

	$effect(() => {
		const t = setInterval(() => invalidateAll(), 10000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Overzicht</title></svelte:head>

<header>
	<h1>Overzicht</h1>
	<a class="knop-primair" href="/nieuw">Nieuwe auto</a>
</header>

<ul class="tellers">
	{#each tegels as t (t.label)}
		<li class="kaart"><span class="n">{t.n}</span><span class="zacht">{t.label}</span></li>
	{/each}
</ul>

<section class="kaart">
	{#if data.autos.length === 0}
		<p class="zacht">Nog geen auto's. Begin met <a href="/nieuw">Nieuwe auto</a>.</p>
	{:else}
		<div class="tabel">
			<table>
				<thead>
					<tr><th>Kenteken</th><th>Auto</th><th>Foto's</th><th>Status</th><th>Bijgewerkt</th></tr>
				</thead>
				<tbody>
					{#each data.autos as a (a.id)}
						<tr>
							<td><a href="/auto/{a.id}" class="kenteken">{opmaak(a.kenteken)}</a></td>
							<td>{[a.merk, a.model].filter(Boolean).join(' ') || '–'}</td>
							<td>{a.aantalFotos}</td>
							<td><span class="status {a.status}">{STATUS[a.status] ?? a.status}</span></td>
							<td class="zacht">{datum(a.bijgewerkt)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</section>

<style>
	header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
	.tellers { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
	.tellers .kaart { gap: 4px; padding: 20px; }
	.n { font-family: var(--font-kop); font-size: 32px; font-weight: 700; }
	.tabel { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; }
	th { text-align: left; font-size: 13px; color: var(--tekst-zacht); font-weight: 600; padding: 8px 12px; border-bottom: 1px solid var(--rand); }
	td { padding: 12px; border-bottom: 1px solid var(--rand-licht); }
	.kenteken { display: inline-block; background: var(--plaat-geel); border: 1.5px solid var(--tekst); border-radius: 4px; padding: 2px 8px; font-family: var(--font-kop); font-weight: 700; color: var(--tekst); text-decoration: none; letter-spacing: 1px; }
	.status { font-size: 13px; font-weight: 600; padding: 3px 8px; border-radius: 6px; background: var(--vlak); }
	.status.controle { background: var(--twijfel-bg); color: var(--twijfel-tekst); }
	.status.online { background: var(--goed-bg); color: var(--goed-tekst); }
	.status.fout { background: var(--fout-bg); color: var(--fout); }
</style>
