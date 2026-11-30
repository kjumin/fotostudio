<script>
	import { opmaak } from '$lib/kenteken.js';

	let { data, titel } = $props();
	const auto = $derived(data.auto);
	const klaar = $derived(data.fotos.filter((f) => f.status === 'klaar').length);
	const totaal = $derived(data.fotos.length);
	const huidige = $derived(Math.max(0, data.stappen.findIndex((s) => s.id === auto.stap)));
	const procent = $derived(
		auto.status === 'fout' ? 0 : Math.round(((huidige + (totaal ? klaar / totaal : 0)) / data.stappen.length) * 100)
	);
</script>

<header>
	<h1>Bezig · {opmaak(auto.kenteken)}</h1>
	<p class="zacht">{titel}{titel ? ' · ' : ''}{totaal} foto's · {auto.preset === 'showroom' ? 'met showroom' : 'afspraken'}</p>
</header>

{#if auto.status === 'fout'}
	<p class="melding fout" role="alert">De pipeline is gestopt: {auto.fout}</p>
{/if}

<div class="kolommen">
	<section class="kaart stappen">
		<div class="balk" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={procent} aria-label="Voortgang">
			<div style="width: {procent}%"></div>
		</div>
		<ol>
			{#each data.stappen as s, i (s.id)}
				<li class:klaar={i < huidige || auto.stap === 'klaar'} class:nu={i === huidige && auto.stap !== 'klaar' && auto.status !== 'fout'}>
					<span class="bol" aria-hidden="true"></span>
					{s.label}
					{#if s.id === 'bewerken' && i <= huidige}<span class="zacht klein">{klaar} van {totaal}</span>{/if}
				</li>
			{/each}
		</ol>
		<p class="zacht klein" aria-live="polite">Deze pagina ververst vanzelf. Je kunt hem ook sluiten; de auto staat in het overzicht.</p>
	</section>

	<section class="kaart fotos">
		<h2>Foto's</h2>
		<ul class="raster">
			{#each data.fotos as f (f.id)}
				<li class:klaar={f.status === 'klaar'}>
					<img src={f.status === 'klaar' ? f.bewerktThumbUrl || f.thumbUrl : f.thumbUrl} alt={f.naam} loading="lazy" />
					{#if f.status === 'klaar'}
						<span class="vink" aria-label="klaar">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>
						</span>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	header { display: flex; flex-direction: column; gap: 4px; }
	.kolommen { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
	.stappen { flex: 1 1 320px; }
	.fotos { flex: 2 1 480px; }
	.balk { height: 10px; border-radius: 5px; background: var(--vlak); overflow: hidden; }
	.balk div { height: 100%; background: var(--accent); transition: width 0.4s; }
	ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
	li { display: flex; align-items: center; gap: 10px; color: var(--tekst-zacht); }
	li.klaar, li.nu { color: var(--tekst); }
	li.nu { font-weight: 600; }
	.bol { width: 14px; height: 14px; border-radius: 7px; border: 2px solid var(--rand); flex: none; }
	li.klaar .bol { background: var(--goed); border-color: var(--goed); }
	li.nu .bol { border-color: var(--accent); background: var(--kaart); box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.2); }
	.raster { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; }
	.raster li { position: relative; }
	.raster img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 8px; background: var(--vlak); opacity: 0.45; display: block; }
	.raster li.klaar img { opacity: 1; }
	.vink { position: absolute; right: 6px; bottom: 6px; width: 22px; height: 22px; border-radius: 11px; background: var(--goed); display: flex; align-items: center; justify-content: center; }
</style>
