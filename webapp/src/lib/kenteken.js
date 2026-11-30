// Nederlandse kentekens: normaliseren (zonder streepjes, hoofdletters) en
// weergeven met streepjes volgens de sidecode.

export function normaliseer(invoer) {
	return (invoer || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** 'R482NV' -> 'R-482-NV', 'AB1234' -> 'AB-12-34'. Onbekend: zoals ingevoerd. */
export function opmaak(invoer) {
	const k = normaliseer(invoer);
	if (k.length !== 6) return k;
	// Groepen van letters of cijfers.
	const groepen = k.match(/[A-Z]+|[0-9]+/g) || [];
	if (groepen.length === 3) return groepen.join('-');
	if (groepen.length === 2) {
		// Sidecodes 1-6: twee groepen van 2 die hetzelfde soort zijn, plus één.
		const [a, b] = groepen;
		if (a.length === 4 && b.length === 2) return `${a.slice(0, 2)}-${a.slice(2)}-${b}`;
		if (a.length === 2 && b.length === 4) return `${a}-${b.slice(0, 2)}-${b.slice(2)}`;
	}
	return k;
}

export function isGeldig(invoer) {
	const k = normaliseer(invoer);
	return k.length === 6 && opmaak(k).includes('-');
}
