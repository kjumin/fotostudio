// Browser: foto's (ook hele mappen) verzamelen, verkleinen en uploaden.

const BEELD = /\.(jpe?g|png|webp|heic|heif)$/i;

/** Alle bestanden uit een drop, inclusief (sub)mappen. */
export async function bestandenUitDrop(dataTransfer) {
	const entries = [...dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
	if (entries.length === 0) return [...dataTransfer.files];
	const files = [];
	async function lees(entry) {
		if (entry.isFile) {
			files.push(await new Promise((ok, nok) => entry.file(ok, nok)));
		} else if (entry.isDirectory) {
			const reader = entry.createReader();
			// readEntries geeft per keer maximaal ~100 items: herhalen tot leeg.
			for (;;) {
				const batch = await new Promise((ok, nok) => reader.readEntries(ok, nok));
				if (batch.length === 0) break;
				for (const e of batch) await lees(e);
			}
		}
	}
	for (const e of entries) await lees(e);
	return files;
}

export function filterFotos(files) {
	return files
		.filter((f) => f.type.startsWith('image/') || BEELD.test(f.name))
		.sort((a, b) => a.name.localeCompare(b.name, 'nl', { numeric: true }));
}

/** Verkleinen tot de langste kant max is; nooit vergroten. Geeft een JPEG-blob. */
export async function verklein(file, max, kwaliteit) {
	let bitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		throw new Error(`${file.name} kan niet gelezen worden (HEIC? Exporteer als JPEG)`);
	}
	const schaal = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
	const w = Math.round(bitmap.width * schaal);
	const h = Math.round(bitmap.height * schaal);
	const canvas = new OffscreenCanvas(w, h);
	const ctx = canvas.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(bitmap, 0, 0, w, h);
	bitmap.close();
	return canvas.convertToBlob({ type: 'image/jpeg', quality: kwaliteit });
}

export async function put(url, blob) {
	for (let poging = 1; poging <= 3; poging++) {
		try {
			const res = await fetch(url, { method: 'PUT', body: blob, headers: { 'content-type': 'image/jpeg' } });
			if (res.ok) return;
			if (res.status < 500) throw new Error(`upload geweigerd (${res.status})`);
		} catch (e) {
			if (poging === 3) throw e;
		}
		await new Promise((r) => setTimeout(r, 1000 * poging));
	}
	throw new Error('upload mislukt');
}

/** Taken met beperkte gelijktijdigheid; fouten per taak, niet stoppen. */
export async function parallel(items, max, taak) {
	let i = 0;
	const werkers = Array.from({ length: Math.min(max, items.length) }, async () => {
		while (i < items.length) {
			const n = i++;
			await taak(items[n], n);
		}
	});
	await Promise.all(werkers);
}

export function mb(bytes) {
	return `${(bytes / 1024 / 1024).toFixed(0)} MB`;
}
