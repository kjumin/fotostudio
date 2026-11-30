<script>
	// Kenteken in de stijl van een gele Nederlandse plaat.
	import { opmaak } from '$lib/kenteken.js';

	let { value = $bindable(''), id = 'kenteken', groot = true } = $props();

	function invoer(e) {
		// Streepjes zelf zetten zodra het een bekend patroon is.
		value = opmaak(e.currentTarget.value);
	}
</script>

<div class="plaat" class:groot>
	<div class="nl" aria-hidden="true">NL</div>
	<input
		{id}
		value={value}
		oninput={invoer}
		maxlength="8"
		autocomplete="off"
		spellcheck="false"
		placeholder="XX-999-X"
		aria-describedby="{id}-hulp"
	/>
</div>

<style>
	.plaat { display: flex; height: 44px; border-radius: 8px; overflow: hidden; border: 2px solid var(--tekst); background: var(--plaat-geel); }
	.plaat.groot { height: 56px; }
	.nl { width: 36px; background: var(--plaat-blauw); color: #fff; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 6px; font-size: 12px; font-weight: 700; }
	input {
		flex: 1; min-width: 0; border: 0; background: transparent; font-family: var(--font-kop); font-size: 26px; font-weight: 700;
		letter-spacing: 2px; text-align: center; text-transform: uppercase; outline: none;
	}
	input::placeholder { color: rgba(0, 0, 0, 0.3); }
	.plaat:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
</style>
