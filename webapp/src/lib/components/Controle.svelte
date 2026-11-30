<script>
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { opmaak } from '$lib/kenteken.js';

	let { data, titel } = $props();
	const auto = $derived(data.auto);

	// --- Volgorde -----------------------------------------------------------
	// Lokale lijst van foto-id's (in de set). Svelte bepaalt de DOM-volgorde;
	// SortableJS meldt alleen van-naar.
	let volgorde = $state([]);
	let opslaanBezig = $state(0);
	let status = $state('');
	$effect(() => {
		const ids = data.fotos.filter((f) => !f.uitgesloten).map((f) => f.id);
		// Alleen bij nieuwe gegevens van de server, en niet terwijl een
		// wijziging onderweg is (anders springt de oude volgorde terug).
		untrack(() => {
			if (opslaanBezig === 0) volgorde = ids;
		});
	});

	const perId = $derived(new Map(data.fotos.map((f) => [f.id, f])));
	const inSet = $derived(volgorde.map((id) => perId.get(id)).filter(Boolean));
	const uitgesloten = $derived(data.fotos.filter((f) => f.uitgesloten));
	// Fotonummer (positie) per upload-nummer, voor de verwijzingen bij de opties.
	const positie = $derived(new Map(inSet.map((f, i) => [f.uploadNr, i + 1])));
	const verplaatst = $derived(inSet.filter((f) => f.verplaatst).length);

	async function opslaan() {
		opslaanBezig++;
		status = 'Opslaan…';
		try {
			const res = await fetch(`/api/auto/${auto.id}/volgorde`, {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ volgorde })
			});
			if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || `fout ${res.status}`);
			status = 'Volgorde opgeslagen';
		} catch (e) {
			status = `Niet opgeslagen: ${e.message}`;
		} finally {
			opslaanBezig--;
		}
	}

	function verplaats(van, naar) {
		if (van === naar || naar < 0 || naar >= volgorde.length) return;
		const lijst = [...volgorde];
		const [id] = lijst.splice(van, 1);
		lijst.splice(naar, 0, id);
		volgorde = lijst;
		opslaan();
	}

	/** Svelte-action: SortableJS op de lijst. */
	function sorteerbaar(node) {
		let sortable;
		import('sortablejs').then(({ default: Sortable }) => {
			sortable = Sortable.create(node, {
				animation: 150,
				ghostClass: 'spook',
				onEnd(evt) {
					const { oldIndex, newIndex, item, from } = evt;
					if (oldIndex === newIndex) return;
					// DOM terugzetten zoals het was; daarna past Svelte het aan.
					from.removeChild(item);
					from.insertBefore(item, from.children[oldIndex] ?? null);
					verplaats(oldIndex, newIndex);
				}
			});
		});
		return { destroy: () => sortable?.destroy() };
	}

	// --- Geselecteerde foto en grote weergave --------------------------------
	let selId = $state(null);
	let na = $state(true);
	const sel = $derived(perId.get(selId) ?? inSet[0]);
	const selIndex = $derived(sel ? volgorde.indexOf(sel.id) : -1);
	let groot;

	const beeld = (f, versie) => (versie && f.bewerktUrl ? f.bewerktUrl : f.origineelUrl);
	const klein = (f) => f.bewerktThumbUrl || f.thumbUrl;

	function kies(f) {
		selId = f.id;
	}

	function bladeren(stap) {
		const lijst = inSet;
		const i = lijst.findIndex((f) => f.id === sel?.id);
		const n = lijst[(i + stap + lijst.length) % lijst.length];
		if (n) selId = n.id;
	}

	function toetsen(e) {
		if (e.key === 'ArrowRight') bladeren(1);
		else if (e.key === 'ArrowLeft') bladeren(-1);
		else if (e.key === ' ') {
			e.preventDefault();
			na = !na;
		}
	}

	async function zetInSet(f, weg) {
		const res = await fetch(`/api/auto/${auto.id}/foto/${f.id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ uitgesloten: weg })
		});
		if (res.ok) {
			if (weg && f.id === sel?.id) bladeren(1);
			await invalidateAll();
		}
	}

	// --- Opties --------------------------------------------------------------
	async function vink(o, aan) {
		o.aangevinkt = aan;
		const res = await fetch(`/api/auto/${auto.id}/optie/${o.id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ aangevinkt: aan })
		});
		if (!res.ok) o.aangevinkt = !aan;
	}

	const fotoVerwijzing = (o) =>
		o.fotos.length ? 'Foto ' + o.fotos.map((nr) => positie.get(nr) ?? '–').join(', ') : 'geen foto';

	// --- Commando ------------------------------------------------------------
	let commando = $state('');
	let commandoBezig = $state(false);
	let commandoFout = $state('');

	async function stuurCommando(e) {
		e.preventDefault();
		const tekst = commando.trim();
		if (!tekst) return;
		commandoBezig = true;
		commandoFout = '';
		try {
			const res = await fetch(`/api/auto/${auto.id}/commando`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ tekst })
			});
			if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || `fout ${res.status}`);
			commando = '';
			await invalidateAll();
		} catch (e) {
			commandoFout = e.message;
		} finally {
			commandoBezig = false;
		}
	}

	// --- Akkoord -------------------------------------------------------------
	let akkoordBezig = $state(false);
	let akkoordFout = $state('');

	async function akkoord() {
		if (!confirm(`${inSet.length} foto's in deze volgorde, met ${data.opties.filter((o) => o.aangevinkt).length} opties, naar Wheelerdelta?`)) return;
		akkoordBezig = true;
		akkoordFout = '';
		try {
			const res = await fetch(`/api/auto/${auto.id}/akkoord`, { method: 'POST' });
			if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || `fout ${res.status}`);
			await invalidateAll();
		} catch (e) {
			akkoordFout = e.message;
		} finally {
			akkoordBezig = false;
		}
	}
</script>

<header>
	<div>
		<h1>Controle · {opmaak(auto.kenteken)}</h1>
		<p class="zacht">
			{titel}{titel ? ' · ' : ''}{inSet.length} foto's · {data.opties.length} opties gevonden{#if verplaatst} · {verplaatst} foto{verplaatst === 1 ? '' : "'s"} verplaatst{/if}
		</p>
	</div>
	<button class="knop-primair" onclick={akkoord} disabled={akkoordBezig || opslaanBezig > 0 || inSet.length === 0}>
		{akkoordBezig ? 'Bezig…' : 'Akkoord · naar Wheelerdelta'}
	</button>
</header>
{#if akkoordFout}<p class="melding fout" role="alert">{akkoordFout}</p>{/if}

<div class="kolommen">
	<section class="kaart volgorde">
		<div class="kop">
			<h2>Volgorde</h2>
			<span class="hulp" aria-live="polite">
				{#if status}{status}{:else}Sleep foto's naar de juiste plek · klik om te bekijken{/if}
			</span>
		</div>

		<ul class="raster" use:sorteerbaar>
			{#each inSet as f, i (f.id)}
				<li>
					<button
						class="tegel"
						class:gekozen={f.id === sel?.id}
						class:verplaatst={f.verplaatst}
						onclick={() => kies(f)}
						aria-label="Foto {i + 1}: {f.label || f.naam}{f.verplaatst ? ', verplaatst door de AI' : ''}"
					>
						<span class="beeld">
							<img src={klein(f)} alt="" loading="lazy" draggable="false" />
							<span class="nr">{i + 1}</span>
							{#if f.plaatZichtbaar}<span class="plaat" title="Kentekenplaat vervangen">plaat</span>{/if}
						</span>
						<span class="label">{f.verplaatst ? `${f.label || f.naam} · verplaatst` : f.label || f.naam}</span>
					</button>
				</li>
			{/each}
		</ul>

		{#if uitgesloten.length}
			<details>
				<summary>Uit de set ({uitgesloten.length})</summary>
				<ul class="raster uit">
					{#each uitgesloten as f (f.id)}
						<li>
							<img src={klein(f)} alt={f.label || f.naam} loading="lazy" />
							<button class="knop" onclick={() => zetInSet(f, false)}>Terugzetten</button>
						</li>
					{/each}
				</ul>
			</details>
		{/if}
	</section>

	<aside>
		{#if sel}
			<section class="kaart">
				<div class="kop">
					<h2>Foto {selIndex + 1}</h2>
					<div class="schakelaar" role="group" aria-label="Voor of na bewerking">
						<button aria-pressed={!na} class:actief={!na} onclick={() => (na = false)}>Voor</button>
						<button aria-pressed={na} class:actief={na} onclick={() => (na = true)}>Na</button>
					</div>
				</div>
				<button class="voorbeeld" onclick={() => groot.showModal()} aria-label="Foto {selIndex + 1} groot bekijken">
					<img src={beeld(sel, na)} alt="" />
				</button>
				<p class="zacht klein">{sel.label || sel.naam}{sel.soort ? ` · ${sel.soort}` : ''} · {na && sel.bewerktUrl ? 'bewerkt' : 'origineel'}</p>
				<div class="acties">
					<button class="knop" onclick={() => verplaats(selIndex, selIndex - 1)} disabled={selIndex <= 0}>← Eerder</button>
					<button class="knop" onclick={() => verplaats(selIndex, selIndex + 1)} disabled={selIndex >= volgorde.length - 1}>Later →</button>
					<button class="knop" onclick={() => zetInSet(sel, true)}>Uit de set</button>
				</div>
			</section>
		{/if}

		<section class="kaart">
			<h2>Opties</h2>
			<p class="zacht klein">Alleen aangevinkte opties gaan naar Wheelerdelta.</p>
			{#if data.opties.length === 0}
				<p class="zacht">Geen opties herkend.</p>
			{:else}
				<ul class="opties">
					{#each data.opties as o (o.id)}
						<li>
							<input type="checkbox" id="optie-{o.id}" checked={o.aangevinkt} onchange={(e) => vink(o, e.currentTarget.checked)} />
							<label for="optie-{o.id}">
								<span class="naam">{o.naam}</span>
								<span class="zacht klein">{fotoVerwijzing(o)}</span>
							</label>
							<span class="chip {o.zekerheid}">{o.zekerheid === 'zeker' ? 'Zeker' : 'Twijfel'}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="kaart">
			<form onsubmit={stuurCommando}>
				<h2><label for="cmd">Commando</label></h2>
				<div class="cmd">
					<input id="cmd" bind:value={commando} placeholder="Bijv. achtergrond op foto 1 en 4" disabled={commandoBezig} />
					<button type="submit" class="verstuur" aria-label="Commando versturen" disabled={commandoBezig || !commando.trim()}>
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>
					</button>
				</div>
			</form>
			<p class="zacht klein">Of: "voer afspraken uit", "foto 12 na 8", "foto 7 eruit", "zonder plaat"</p>
			{#if commandoFout}<p class="melding fout" role="alert">{commandoFout}</p>{/if}
			{#if data.commandos.length}
				<ul class="commandos">
					{#each data.commandos as c (c.id)}
						<li>
							<span>{c.tekst}</span>
							<span class="zacht klein">
								{#if c.status === 'verstuurd'}bezig…{:else if c.status === 'fout'}mislukt{#if c.antwoord}: {c.antwoord}{/if}{:else}{c.antwoord || 'klaar'}{/if}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</aside>
</div>

<dialog bind:this={groot} onkeydown={toetsen} aria-label="Foto groot">
	{#if sel}
		<div class="dialoog-kop">
			<strong>Foto {selIndex + 1} van {inSet.length}</strong>
			<span class="zacht">{sel.label || sel.naam}</span>
			<div class="schakelaar" role="group" aria-label="Voor of na bewerking">
				<button aria-pressed={!na} class:actief={!na} onclick={() => (na = false)}>Voor</button>
				<button aria-pressed={na} class:actief={na} onclick={() => (na = true)}>Na</button>
			</div>
			<button class="knop" onclick={() => groot.close()}>Sluiten</button>
		</div>
		<div class="dialoog-beeld">
			<button class="pijl" onclick={() => bladeren(-1)} aria-label="Vorige foto">‹</button>
			<img src={beeld(sel, na)} alt="{sel.label || sel.naam}, {na ? 'bewerkt' : 'origineel'}" />
			<button class="pijl" onclick={() => bladeren(1)} aria-label="Volgende foto">›</button>
		</div>
		<p class="zacht klein">Pijltjestoetsen: vorige/volgende · spatie: voor/na</p>
	{/if}
</dialog>

<style>
	header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
	header > div { display: flex; flex-direction: column; gap: 4px; }
	.kolommen { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
	.volgorde { flex: 2 1 520px; padding: 20px 24px; }
	aside { flex: 1 1 340px; min-width: 0; display: flex; flex-direction: column; gap: 24px; }
	aside .kaart { padding: 20px; gap: 12px; }
	.kop { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.hulp { font-size: 13px; color: var(--tekst-zacht); }

	.raster { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 10px; }
	.tegel { width: 100%; border: 0; padding: 0; background: transparent; text-align: left; display: flex; flex-direction: column; gap: 4px; cursor: grab; }
	.beeld { position: relative; display: block; border-radius: 10px; }
	.beeld img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; display: block; background: var(--vlak); pointer-events: none; }
	.tegel.verplaatst .beeld { outline: 2px solid var(--verplaatst); outline-offset: 2px; }
	.tegel.gekozen .beeld { outline: 3px solid var(--accent); outline-offset: 2px; }
	.nr { position: absolute; left: 6px; top: 6px; min-width: 22px; height: 22px; border-radius: 11px; background: var(--tekst); color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 0 6px; }
	.plaat { position: absolute; right: 6px; bottom: 6px; height: 16px; border-radius: 3px; background: var(--plaat-geel); border: 1px solid var(--tekst); font-size: 9px; font-weight: 700; padding: 0 4px; display: flex; align-items: center; color: var(--tekst); }
	.label { font-size: 12px; color: var(--tekst-zacht); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.tegel.verplaatst .label { color: var(--twijfel-tekst); font-weight: 600; }
	:global(.spook) { opacity: 0.35; }

	details summary { cursor: pointer; font-weight: 600; padding: 6px 0; }
	.uit li { display: flex; flex-direction: column; gap: 6px; }
	.uit img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; opacity: 0.6; }

	.schakelaar { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: var(--vlak); padding: 3px; border-radius: 10px; }
	.schakelaar button { height: 36px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; font-size: 13px; font-weight: 600; }
	.schakelaar button.actief { background: var(--kaart); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }
	.voorbeeld { border: 0; padding: 0; background: none; cursor: zoom-in; }
	.voorbeeld img { width: 100%; aspect-ratio: 4 / 3; object-fit: contain; border-radius: 12px; background: var(--vlak); display: block; }
	.acties { display: flex; gap: 8px; flex-wrap: wrap; }
	.acties .knop { flex: 1; padding: 0 10px; }

	.opties { list-style: none; margin: 0; padding: 0; }
	.opties li { display: flex; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--rand-licht); }
	.opties input { width: 20px; height: 20px; margin: 0; accent-color: var(--accent); flex: none; }
	.opties label { flex: 1; display: flex; flex-direction: column; gap: 1px; cursor: pointer; }
	.opties .naam { font-size: 14px; font-weight: 600; }

	form h2 { margin-bottom: 10px; }
	.cmd { display: flex; gap: 8px; }
	.cmd input { flex: 1; min-width: 0; height: 44px; border-radius: 10px; border: 1px solid var(--rand); background: var(--kaart); padding: 0 12px; }
	.verstuur { width: 44px; height: 44px; border-radius: 10px; border: 0; background: var(--tekst); display: flex; align-items: center; justify-content: center; flex: none; }
	.commandos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
	.commandos li { display: flex; flex-direction: column; gap: 2px; font-size: 14px; }

	dialog { width: min(1400px, 96vw); max-height: 96vh; border: 0; border-radius: var(--radius); padding: 16px; }
	dialog::backdrop { background: rgba(0, 0, 0, 0.7); }
	.dialoog-kop { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
	.dialoog-kop .schakelaar { margin-left: auto; }
	.dialoog-beeld { display: flex; align-items: center; gap: 8px; }
	.dialoog-beeld img { flex: 1; min-width: 0; max-height: 78vh; object-fit: contain; }
	.pijl { width: 44px; height: 88px; border: 0; border-radius: 10px; background: var(--vlak); font-size: 32px; flex: none; }
</style>
