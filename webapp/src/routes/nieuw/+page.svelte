<script>
	import { goto } from '$app/navigation';
	import Kenteken from '$lib/components/Kenteken.svelte';
	import { isGeldig, normaliseer } from '$lib/kenteken.js';
	import { bestandenUitDrop, filterFotos, mb, parallel, put, verklein } from '$lib/upload.js';

	const MAX_BREED = 2500; // eindformaat ~2500 px
	const THUMB = 480;

	let kenteken = $state('');
	let rdw = $state(null); // { gevonden, merk, model, bouwjaar, kleur, reden }
	let rdwBezig = $state(false);
	let preset = $state('afspraken');
	let opdracht = $state('');
	/** @type {{file: File, url: string}[]} */
	let fotos = $state([]);
	let sleepOver = $state(false);
	let bezig = $state(false);
	let voortgang = $state({ klaar: 0, totaal: 0 });
	let fouten = $state([]);
	let melding = $state('');
	let kiezer;

	const totaal = $derived(fotos.reduce((s, f) => s + f.file.size, 0));
	const kan = $derived(isGeldig(kenteken) && fotos.length > 0 && !bezig);

	// RDW opzoeken zodra het kenteken compleet is.
	let laatste = '';
	$effect(() => {
		const k = normaliseer(kenteken);
		if (!isGeldig(k)) {
			rdw = null;
			laatste = '';
			return;
		}
		if (k === laatste) return;
		laatste = k;
		rdwBezig = true;
		fetch(`/api/rdw/${k}`)
			.then((r) => r.json())
			.then((d) => {
				if (laatste === k) rdw = d;
			})
			.catch(() => (rdw = { gevonden: false, reden: 'RDW niet bereikbaar' }))
			.finally(() => (rdwBezig = false));
	});

	function voegToe(files) {
		const nieuw = filterFotos(files);
		const bekend = new Set(fotos.map((f) => f.file.name + f.file.size));
		for (const file of nieuw) {
			if (!bekend.has(file.name + file.size)) fotos.push({ file, url: URL.createObjectURL(file) });
		}
		fotos.sort((a, b) => a.file.name.localeCompare(b.file.name, 'nl', { numeric: true }));
	}

	async function drop(e) {
		e.preventDefault();
		sleepOver = false;
		voegToe(await bestandenUitDrop(e.dataTransfer));
	}

	function verwijder(i) {
		URL.revokeObjectURL(fotos[i].url);
		fotos.splice(i, 1);
	}

	function wisAlles() {
		for (const f of fotos) URL.revokeObjectURL(f.url);
		fotos = [];
	}

	async function start() {
		if (!kan) return;
		bezig = true;
		melding = '';
		fouten = [];
		try {
			const res = await fetch('/api/auto', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					kenteken: normaliseer(kenteken),
					rdw,
					preset,
					opdracht,
					fotos: fotos.map((f) => ({ naam: f.file.name }))
				})
			});
			if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || `fout ${res.status}`);
			const { id, uploads } = await res.json();

			voortgang = { klaar: 0, totaal: fotos.length };
			const gelukt = [];
			await parallel(fotos, 4, async (f, n) => {
				try {
					const groot = await verklein(f.file, MAX_BREED, 0.9);
					const klein = await verklein(f.file, THUMB, 0.8);
					await put(uploads[n].origineel, groot);
					await put(uploads[n].thumb, klein);
					gelukt.push(uploads[n].fotoId);
				} catch (e) {
					fouten.push(`${f.file.name}: ${e.message}`);
				}
				voortgang.klaar++;
			});
			if (gelukt.length === 0) throw new Error("Geen enkele foto kon worden geüpload");

			const s = await fetch(`/api/auto/${id}/start`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ geupload: gelukt })
			});
			if (!s.ok) throw new Error((await s.json().catch(() => ({}))).message || `fout ${s.status}`);
			wisAlles();
			await goto(`/auto/${id}`);
		} catch (e) {
			melding = e.message;
		} finally {
			bezig = false;
		}
	}
</script>

<svelte:head><title>Nieuwe auto</title></svelte:head>

<header>
	<h1>Nieuwe auto</h1>
	<p class="zacht">Vul het kenteken in en sleep alle foto's in één keer hierheen. De volgorde regelt de app.</p>
</header>

<div class="kolommen">
	<section class="kaart links">
		<div class="veld">
			<label for="kenteken" class="label">Kenteken</label>
			<Kenteken bind:value={kenteken} />
			<p id="kenteken-hulp" class="rdw" aria-live="polite">
				{#if rdwBezig}
					<span class="zacht">Opzoeken bij de RDW…</span>
				{:else if rdw?.gevonden}
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--goed)" stroke-width="2.5" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>
					<span><strong>{[rdw.merk, rdw.model].filter(Boolean).join(' ')}</strong>{#if rdw.bouwjaar} · {rdw.bouwjaar}{/if}{#if rdw.kleur} · {rdw.kleur}{/if}</span>
					<span class="bron">via RDW</span>
				{:else if rdw}
					<span class="zacht">Niet gevonden bij de RDW ({rdw.reden}). Je kunt toch doorgaan.</span>
				{:else}
					<span class="zacht">Merk, model, bouwjaar en kleur worden automatisch opgezocht.</span>
				{/if}
			</p>
		</div>

		<fieldset class="veld">
			<legend class="label">Bewerking</legend>
			<div class="schakelaar">
				<label class:actief={preset === 'afspraken'}>
					<input type="radio" name="preset" value="afspraken" bind:group={preset} class="sr-only" />Afspraken
				</label>
				<label class:actief={preset === 'showroom'}>
					<input type="radio" name="preset" value="showroom" bind:group={preset} class="sr-only" />Met showroom
				</label>
			</div>
		</fieldset>

		<div class="veld">
			<label for="opdracht" class="label">Extra opdracht (optioneel)</label>
			<textarea id="opdracht" rows="3" bind:value={opdracht} placeholder="Bijv. achtergrond op foto 1 en 4"></textarea>
		</div>

		{#if melding}<p class="melding fout" role="alert">{melding}</p>{/if}

		<button class="knop-primair" onclick={start} disabled={!kan}>
			{#if bezig}
				Uploaden… {voortgang.klaar} van {voortgang.totaal}
			{:else}
				Start bewerken
			{/if}
		</button>
		{#if bezig}
			<progress max={voortgang.totaal} value={voortgang.klaar} aria-label="Uploadvoortgang"></progress>
		{/if}
		{#if !isGeldig(kenteken) || fotos.length === 0}
			<p class="zacht klein">Nodig: een geldig kenteken en minstens één foto.</p>
		{/if}
	</section>

	<section class="kaart rechts">
		<div class="kop">
			<h2>Foto's</h2>
			<span class="zacht">
				{fotos.length} geselecteerd{#if fotos.length} · {mb(totaal)}{/if}
				{#if fotos.length && !bezig}· <button class="link" onclick={wisAlles}>alles weghalen</button>{/if}
			</span>
		</div>

		<div
			class="sleepzone"
			class:over={sleepOver}
			role="region"
			aria-label="Sleepzone voor foto's"
			ondragover={(e) => {
				e.preventDefault();
				sleepOver = true;
			}}
			ondragleave={() => (sleepOver = false)}
			ondrop={drop}
		>
			<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--tekst-zacht)" stroke-width="1.6" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path></svg>
			<span class="groot">Sleep foto's of een hele map hierheen</span>
			<button class="knop" onclick={() => kiezer.click()} disabled={bezig}>Bestanden kiezen</button>
			<input
				bind:this={kiezer}
				type="file"
				accept="image/*"
				multiple
				class="sr-only"
				tabindex="-1"
				onchange={(e) => {
					voegToe([...e.currentTarget.files]);
					e.currentTarget.value = '';
				}}
			/>
		</div>

		{#if fouten.length}
			<div class="melding fout" role="alert">
				{fouten.length} foto('s) niet geüpload:
				<ul>{#each fouten as f, i (i)}<li>{f}</li>{/each}</ul>
			</div>
		{/if}

		{#if fotos.length}
			<ul class="raster">
				{#each fotos as f, i (f.url)}
					<li>
						<img src={f.url} alt="" loading="lazy" />
						<span class="naam">{f.file.name}</span>
						{#if !bezig}
							<button class="weg" aria-label="{f.file.name} weghalen" onclick={() => verwijder(i)}>
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

<style>
	header { display: flex; flex-direction: column; gap: 4px; }
	.kolommen { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
	.links { flex: 1 1 340px; gap: 20px; }
	.rechts { flex: 2 1 480px; }
	.veld { display: flex; flex-direction: column; gap: 8px; border: 0; padding: 0; margin: 0; }
	.label { font-size: 13px; font-weight: 600; color: var(--tekst-zacht); padding: 0; }
	.rdw { display: flex; align-items: center; gap: 8px; background: var(--bg); border-radius: 10px; padding: 10px 12px; font-size: 14px; min-height: 44px; }
	.bron { margin-left: auto; font-size: 12px; color: var(--tekst-zacht); }
	.schakelaar { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: var(--vlak); padding: 4px; border-radius: 12px; }
	.schakelaar label { height: 44px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 500; color: var(--tekst-zacht); cursor: pointer; }
	.schakelaar label.actief { background: var(--kaart); color: var(--tekst); font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }
	.schakelaar label:focus-within { outline: 3px solid var(--accent); }
	textarea { border-radius: 12px; border: 1px solid var(--rand); background: var(--kaart); padding: 12px 14px; resize: vertical; }
	progress { width: 100%; height: 8px; accent-color: var(--accent); }
	.kop { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.link { border: 0; background: none; padding: 0; color: var(--accent); text-decoration: underline; }
	.sleepzone { border: 2px dashed var(--rand); border-radius: 14px; background: #f8f9fa; padding: 28px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
	.sleepzone.over { border-color: var(--accent); background: #eef2ff; }
	.groot { font-size: 16px; font-weight: 600; }
	.raster { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; }
	.raster li { position: relative; display: flex; flex-direction: column; gap: 4px; }
	.raster img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 8px; background: var(--vlak); }
	.naam { font-size: 11px; color: var(--tekst-zacht); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.weg { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; border-radius: 14px; border: 0; background: rgba(22, 24, 29, 0.75); color: #fff; display: flex; align-items: center; justify-content: center; }
	.melding ul { margin: 6px 0 0; padding-left: 18px; }
</style>
