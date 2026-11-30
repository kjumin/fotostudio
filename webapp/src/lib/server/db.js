// Postgres: eigen schema 'fotostudio' in de database van n8n. De webapp maakt
// de tabellen aan; n8n schrijft voortgang en resultaten in dezelfde tabellen.
import postgres from 'postgres';
import { config } from './config.js';

let _sql;
export function sql() {
	if (!_sql) _sql = postgres(config.databaseUrl, { max: 5, idle_timeout: 30, transform: postgres.camel });
	return _sql;
}

// Statussen van een auto, in volgorde.
export const STATUS = ['uploaden', 'bezig', 'controle', 'naar_wheelerdelta', 'concept', 'online', 'fout'];
// Stappen van de pipeline (auto.stap), voor het voortgangsscherm.
export const STAPPEN = [
	{ id: 'geupload', label: 'Geüpload' },
	{ id: 'herkend', label: 'Herkend en gesorteerd' },
	{ id: 'bewerken', label: 'Bewerken' },
	{ id: 'plaat', label: 'Kentekenplaat' },
	{ id: 'opties', label: 'Opties herkennen' },
	{ id: 'klaar', label: 'Klaar voor controle' }
];

const SCHEMA = `
create schema if not exists fotostudio;

create table if not exists fotostudio.auto (
	id uuid primary key default gen_random_uuid(),
	kenteken text not null,
	merk text,
	model text,
	bouwjaar int,
	kleur text,
	preset text not null check (preset in ('afspraken', 'showroom')),
	opdracht text,
	status text not null default 'uploaden',
	stap text,
	fout text,
	aangemaakt timestamptz not null default now(),
	bijgewerkt timestamptz not null default now()
);
create index if not exists auto_status on fotostudio.auto (status);

create table if not exists fotostudio.foto (
	id uuid primary key default gen_random_uuid(),
	auto_id uuid not null references fotostudio.auto (id) on delete cascade,
	naam text not null,
	upload_nr int not null,
	object_origineel text not null,
	object_thumb text,
	object_bewerkt text,
	object_bewerkt_thumb text,
	geupload boolean not null default false,
	status text not null default 'wacht',
	label text,
	soort text,
	hoek text,
	plaat_zichtbaar boolean,
	volgorde int,
	ai_volgorde int,
	verplaatst boolean not null default false,
	uitgesloten boolean not null default false,
	fout text
);
create index if not exists foto_auto on fotostudio.foto (auto_id);

create table if not exists fotostudio.optie (
	id serial primary key,
	auto_id uuid not null references fotostudio.auto (id) on delete cascade,
	naam text not null,
	zekerheid text not null check (zekerheid in ('zeker', 'twijfel')),
	fotos int[] not null default '{}',
	aangevinkt boolean not null default false,
	unique (auto_id, naam)
);

create table if not exists fotostudio.commando (
	id serial primary key,
	auto_id uuid not null references fotostudio.auto (id) on delete cascade,
	tekst text not null,
	status text not null default 'verstuurd',
	antwoord text,
	aangemaakt timestamptz not null default now()
);
`;

export async function migrate() {
	// Eén transactie met advisory lock: veilig als er ooit twee pods starten.
	await sql().begin(async (tx) => {
		await tx`select pg_advisory_xact_lock(4711)`;
		await tx.unsafe(SCHEMA);
	});
}
