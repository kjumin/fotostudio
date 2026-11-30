<script>
	import '../app.css';
	import { page } from '$app/state';

	let { data, children } = $props();
	const b = $derived(data.branding);
	// Alleen een geldige hex-kleur overnemen (komt uit de omgeving).
	const accentStijl = $derived(/^#[0-9a-f]{3,8}$/i.test(b.accent) ? `--accent: ${b.accent}` : '');

	const menu = [
		{ href: '/', label: 'Overzicht', icoon: 'M4 5h16M4 12h16M4 19h16' },
		{ href: '/nieuw', label: 'Nieuwe auto', icoon: 'M12 5v14M5 12h14' }
	];
	const actief = (href) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
	<title>{b.naam}</title>
</svelte:head>

<div class="app" style={accentStijl}>
	<nav aria-label="Hoofdmenu">
		<a class="merk" href="/">
			{#if b.logoUrl}
				<img src={b.logoUrl} alt="" />
			{/if}
			<span>{b.naam}</span>
		</a>
		<ul>
			{#each menu as m (m.href)}
				<li>
					<a href={m.href} aria-current={actief(m.href) ? 'page' : undefined}>
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d={m.icoon}></path></svg>
						{m.label}
					</a>
				</li>
			{/each}
		</ul>
		{#if data.demo}
			<p class="demo">Demo-modus: geen echte bewerking</p>
		{/if}
	</nav>
	<main>
		<div class="inhoud">
			{@render children()}
		</div>
	</main>
</div>

<style>
	.app { min-height: 100vh; display: flex; }
	nav {
		position: sticky; top: 0; height: 100vh; width: 232px; flex: 0 0 232px;
		background: var(--nav-bg); color: #fff; padding: 24px 16px; display: flex; flex-direction: column; gap: 28px;
	}
	.merk { display: flex; align-items: center; gap: 10px; padding: 0 8px; color: #fff; text-decoration: none; }
	.merk img { width: 40px; height: 40px; object-fit: contain; border-radius: 8px; }
	.merk span { font-family: var(--font-kop); font-weight: 700; font-size: 18px; }
	ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
	ul a {
		display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 12px; border-radius: 10px;
		color: var(--nav-tekst); text-decoration: none; font-weight: 500;
	}
	ul a:hover { color: #fff; }
	ul a[aria-current='page'] { background: var(--nav-actief-bg); color: #fff; font-weight: 600; }
	.demo { margin-top: auto; font-size: 12px; color: var(--nav-tekst); padding: 0 8px; }
	main { flex: 1; min-width: 0; padding: 32px 40px 48px; }
	.inhoud { max-width: 1240px; margin: 0 auto; display: flex; flex-direction: column; gap: 24px; }
</style>
