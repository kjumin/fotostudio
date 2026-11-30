<script>
	import { invalidateAll } from '$app/navigation';
	import { opmaak } from '$lib/kenteken.js';
	import Voortgang from '$lib/components/Voortgang.svelte';
	import Controle from '$lib/components/Controle.svelte';

	let { data } = $props();
	const auto = $derived(data.auto);
	const titel = $derived([auto.merk, auto.model].filter(Boolean).join(' '));

	// Verversen zolang de pipeline werkt, of er een commando loopt.
	const loopt = $derived(
		['uploaden', 'bezig'].includes(auto.status) || data.commandos.some((c) => c.status === 'verstuurd')
	);
	$effect(() => {
		if (!loopt) return;
		const t = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>{opmaak(auto.kenteken)}</title></svelte:head>

{#if auto.status === 'controle'}
	<Controle {data} {titel} />
{:else if ['uploaden', 'bezig', 'fout'].includes(auto.status)}
	<Voortgang {data} {titel} />
{:else}
	<header>
		<h1>{opmaak(auto.kenteken)}</h1>
		<p class="zacht">{titel} · {data.fotos.filter((f) => !f.uitgesloten).length} foto's</p>
	</header>
	<p class="melding info">
		{#if auto.status === 'naar_wheelerdelta'}Goedgekeurd; wordt in Wheelerdelta gezet.
		{:else if auto.status === 'concept'}Staat als concept in Wheelerdelta.
		{:else if auto.status === 'online'}Staat online.
		{:else}Status: {auto.status}{/if}
	</p>
{/if}

<style>
	header { display: flex; flex-direction: column; gap: 4px; }
</style>
