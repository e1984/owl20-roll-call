/** What a roll is once Beyond20's version has been boiled down to what the log shows. Only this is ever sent to the room. */
export const KINDS = ['attack', 'damage', 'heal', 'check', 'save', 'initiative', 'death', 'spell', 'feature', 'custom'] as const;
export type Kind = (typeof KINDS)[number];

export interface Die { total: number; detail: string; crit?: boolean; fumble?: boolean; dropped?: boolean }
export interface Damage { type: string; total: number; detail: string; crit?: boolean; heal?: boolean; /** the two-handed (or already hurt) alternative */ alt?: boolean; /** only applies if something else happens */ maybe?: boolean }
export interface Roll {
  kind: Kind; title: string; character: string;
  sub?: string; mod?: string; meta?: string; tag?: 'ADV' | 'DIS'; whisper?: boolean;
  dice: Die[]; damage: Damage[]; info: [string, string][]; text?: string;
}
/** A roll in the log, stamped with who sent it. Owlbear vouches for the sender, not the message. */
export interface Entry extends Roll { id: string; at: number; by: string; player: string; color: string }

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 80): string => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const num = (v: unknown): number => { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN; };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Beyond20's text can carry web markup. The log shows words only. */
export const plain = (v: unknown, max = 80): string =>
  (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
    .replace(/<\/?(?:br|p|div|li|tr)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d{1,6})|(\w+));/g, (all, code, name) => (code ? String.fromCodePoint(Math.min(+code, 0x10ffff)) : ENTITIES[name] ?? all))
    .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/** "1d20 (14) + 4", from the dice that were really rolled */
function detail(roll: Obj): string {
  const words = list(roll.parts).map((p) => {
    if (typeof p !== 'object') return str(p, 12);
    const d = obj(p), rolls = list(d.rolls).map(obj);
    const kept = rolls.filter((r) => !r.discarded).map((r) => str(r.roll, 6)), lost = rolls.filter((r) => r.discarded).map((r) => str(r.roll, 6));
    return `${str(d.formula, 24)} (${kept.join(', ')}${lost.length ? `; dropped ${lost.join(', ')}` : ''})`;
  });
  return (words.join(' ') || str(roll.formula, 160)).replace(/^\+ /, '').slice(0, 160);
}
/** Beyond20 calls any die on its top face a critical, even a d4. Only a d20 counts here. */
const usesD20 = (roll: Obj) => list(roll.parts).some((p) => num(obj(p).faces) === 20) || /(^|\D)\d*d20(\D|$)/.test(str(roll.formula));

const HEALING = 8, CRITICAL = 0x10, VERSATILE = 2, CONDITIONAL = 0x20;
const KIND_OF: Record<string, Kind> = {
  skill: 'check', ability: 'check', 'saving-throw': 'save', initiative: 'initiative', 'death-save': 'death',
  attack: 'attack', 'spell-attack': 'spell', 'spell-card': 'spell', trait: 'feature', item: 'feature', 'chat-message': 'feature',
};
const HIDE_NAMES = 3;

/** Turns a Beyond20 "rendered-roll" message into a Roll, or null if there is nothing to show */
export function fromBeyond20(data: unknown): Roll | null {
  const m = obj(data), req = obj(m.request);
  if (m.action !== 'rendered-roll' || req.type === 'avatar') return null;
  // The message still holds the monster's real name, picture and description when its owner asked to hide them
  const hidden = num(m.whisper) === HIDE_NAMES || num(req.whisper) === HIDE_NAMES;
  const who = hidden ? {} : obj(req.character);

  const dice: Die[] = list(m.attack_rolls).slice(0, 12).map(obj).flatMap((r) => {
    const total = num(r.total);
    if (Number.isNaN(total)) return [];
    const d20 = usesD20(r);
    return [{ total, detail: detail(r), ...(d20 && !!r['critical-success'] && { crit: true }), ...(d20 && !!r['critical-failure'] && { fumble: true }), ...(!!r.discarded && { dropped: true }) } as Die];
  });

  const info: [string, string][] = [];
  const damage: Damage[] = [];
  for (const row of list(m.damage_rolls).slice(0, 24)) {
    const [name, roll, flag] = list(row), flags = num(flag) || 0;
    const type = plain(name, 60).replace(/ (?:Critical )?Damage$/i, '');
    const total = num(obj(roll).total);
    if (Number.isNaN(total)) { info.push([type, plain(roll, 120)]); continue; }
    damage.push({ type, total, detail: detail(obj(roll)), ...(flags & CRITICAL && { crit: true }), ...(flags & HEALING && { heal: true }), ...(flags & VERSATILE && { alt: true }), ...(flags & CONDITIONAL && { maybe: true }) } as Damage);
  }
  if (!hidden) for (const row of list(m.roll_info).slice(0, 12)) { const [k, v] = list(row); if (plain(k)) info.push([plain(k, 40).replace(/:$/, ''), plain(typeof v === 'object' ? Object.values(obj(v)).join(', ') : v, 200)]); }

  let kind = KIND_OF[str(req.type)] ?? 'custom';
  if (kind === 'attack' && !dice.length) kind = damage.length ? 'damage' : 'feature';
  if ((kind === 'damage' || kind === 'spell') && !dice.length && damage.length && damage.every((d) => d.heal)) kind = 'heal';

  let title = plain(m.title) || plain(req.name) || 'Roll', mod = '';
  // "Stealth (+5)" and "Fire (8d6)" carry the bonus or dice in the title
  const tail = kind !== 'attack' && kind !== 'spell' && kind !== 'feature' && title.match(/^(.+?) ?\(([-+−]?[\dd][\dd+\-−. ]*)\)$/i);
  if (tail) [, title, mod] = tail;
  else if (dice.length && !hidden) mod = str(req['to-hit'], 12).trim().replace(/^(?=\d)/, '+');
  const base = plain(req['item-type'], 120).match(/\(([^)]{2,24})\)/)?.[1];

  const body = hidden ? '' : req.type === 'chat-message' ? plain(m.html, 4000) : plain(m.description, 4000);
  const extras = hidden ? [] : Object.entries(obj(m.attributes)).slice(0, 10).map(([k, v]) => [plain(k, 40), plain(v, 200)] as [string, string]).filter(([k, v]) => v && v !== 'undefined' && !info.some((i) => i[0] === k));
  const race = str(who.race, 40).trim(), level = str(who.level, 3), classes = Object.keys(obj(who.classes)).join('/').slice(0, 40);
  const meta = [level && `Lvl ${level}`, race, classes].filter(Boolean).join(' ');
  const advantage = num(req.advantage);

  return clean({
    kind, title, mod, dice, damage, meta, text: body, info: [...info, ...extras],
    character: hidden ? plain(m.character) || '???' : (typeof m.character === 'string' && plain(m.character)) || plain(who.name),
    sub: !hidden && base && !title.toLowerCase().includes(base.toLowerCase()) ? base[0].toUpperCase() + base.slice(1) : '',
    tag: dice.length > 1 ? ({ 3: 'ADV', 6: 'ADV', 4: 'DIS', 7: 'DIS' } as Record<number, string>)[advantage] : undefined,
    whisper: num(m.whisper) === 1 || num(req.whisper) === 1,
  });
}

/** Rebuilds a roll field by field. Everything that arrives from another player goes through here before it is kept or shown. */
export function clean(data: unknown): Roll | null {
  const r = obj(data);
  const title = str(r.title), kind = KINDS.find((k) => k === r.kind);
  if (!title || !kind) return null;
  const flag = (o: Obj, ...keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] === true).map((k) => [k, true]));
  const some = (key: string, max: number) => (str(r[key], max) ? { [key]: str(r[key], max) } : {});
  return {
    kind, title, character: str(r.character),
    ...some('sub', 24), ...some('mod', 24), ...some('meta', 90), ...some('text', 4000),
    ...(r.tag === 'ADV' || r.tag === 'DIS' ? { tag: r.tag } : {}), ...flag(r, 'whisper'),
    dice: list(r.dice).slice(0, 12).map(obj).filter((d) => !Number.isNaN(num(d.total))).map((d) => ({ total: num(d.total), detail: str(d.detail, 160), ...flag(d, 'crit', 'fumble', 'dropped') })),
    damage: list(r.damage).slice(0, 24).map(obj).filter((d) => !Number.isNaN(num(d.total))).map((d) => ({ type: str(d.type, 60), total: num(d.total), detail: str(d.detail, 160), ...flag(d, 'crit', 'heal', 'alt', 'maybe') })),
    info: list(r.info).slice(0, 24).map(list).filter((p) => str(p[0])).map((p) => [str(p[0], 60), str(p[1], 200)]),
  };
}

/** Owlbear refuses messages over 16 KB, so very long rules text gives way first */
export function fit(roll: Roll, limit = 14000): Roll {
  const bytes = (r: Roll) => new TextEncoder().encode(JSON.stringify(r)).length;
  let r = roll;
  while (r.text && bytes(r) > limit) r = { ...r, text: r.text.length > 200 ? `${r.text.slice(0, Math.floor(r.text.length * 0.7))}…` : undefined };
  return bytes(r) > limit ? { ...r, info: [], damage: r.damage.slice(0, 8) } : r;
}

export interface Pill { total: number; label: string; tone: 'damage' | 'heal' | 'maybe'; title: string }
const sum = (ds: Damage[]) => Math.round(ds.reduce((t, d) => t + d.total, 0) * 100) / 100;
const bare = (type: string) => type.replace(/\s*\(.*\)$/, '');
const HANDS: Record<string, string> = { '1-hand': '1H', '2-hand': '2H' };
const variant = (type: string) => { const v = type.match(/\(([^)]*)\)/)?.[1] ?? ''; return HANDS[v.toLowerCase()] ?? v; };
/** One name if every part shares it, otherwise plain "damage" */
const named = (ds: Damage[]) => { const names = [...new Set(ds.map((d) => bare(d.type)))]; return names.length === 1 && names[0] ? names[0] : 'damage'; };

/** The totals worth showing: critical dice are already added in, and either/or damage stays apart */
export function pills({ damage, dice }: Pick<Roll, 'damage' | 'dice'>): Pill[] {
  const out: Pill[] = [];
  const add = (ds: Damage[], label: string, tone: Pill['tone']) => { if (ds.length) out.push({ total: sum(ds), label, tone, title: ds.map((d) => `${d.total} ${d.type}${d.crit ? ' (critical)' : ''}`).join(' + ') }); };
  const hurt = damage.filter((d) => !d.heal && !d.maybe);
  // Rolled twice and kept both: only one of them may be the critical, so its dice can't be folded in
  const open = dice.filter((d) => !d.dropped);
  const split = open.length > 1 && open.some((d) => !d.crit);
  const main = split ? hurt.filter((d) => !d.crit) : hurt;
  if (main.some((d) => d.alt)) {
    // The first plain entry of each batch is the one-handed roll. The rest are extras that apply either way.
    const one = [main.find((d) => !d.alt && !d.crit), main.find((d) => !d.alt && d.crit)].filter((d): d is Damage => !!d);
    const two = main.filter((d) => d.alt), both = main.filter((d) => !d.alt && !one.includes(d));
    add([...one, ...both], variant(one[0]?.type ?? '') || '1H', 'damage');
    add([...two, ...both], variant(two[0].type) || '2H', 'damage');
  } else add(main, named(main), 'damage');
  if (split) add(hurt.filter((d) => d.crit), 'if crit', 'maybe');
  for (const type of new Set(damage.filter((d) => d.heal).map((d) => d.type))) add(damage.filter((d) => d.heal && d.type === type), type, 'heal');
  for (const type of new Set(damage.filter((d) => d.maybe).map((d) => bare(d.type)))) add(damage.filter((d) => d.maybe && bare(d.type) === type), `${type}?`, 'maybe');
  return out;
}

/** "22.14" is 22 with a Dexterity tiebreaker */
export function splitTiebreak(total: number | string, tidy: boolean): [string, string] {
  const m = tidy && String(total).match(/^([-+−]?\d+)(\.\d+)$/);
  return m ? [m[1], m[2]] : [String(total), ''];
}

export const FILTERS = ['all', 'combat', 'checks', 'whispers'] as const;
export type Filter = (typeof FILTERS)[number];
const COMBAT: Kind[] = ['attack', 'damage', 'heal', 'spell'], CHECKS: Kind[] = ['check', 'save', 'initiative', 'death'];
const fits = (e: Entry, f: Filter) => f === 'all' || (f === 'whispers' ? !!e.whisper : (f === 'combat' ? COMBAT : CHECKS).includes(e.kind));

export const PAIR_WITHIN = 15_000;
const sameActor = (a: Entry, b: Entry) => a.by === b.by && a.character === b.character && !a.whisper === !b.whisper;

/** Lays out the log for display, newest first: pairs follow-up damage with its attack, filters, then gathers each character's run of rolls */
export function arrange(log: Entry[], { pair, group, filter }: { pair: boolean; group: boolean; filter: Filter }): Entry[][] {
  const rows: Entry[] = [];
  for (const e of log) {
    const onlyDamage = !e.dice.length && e.damage.length > 0;
    if (pair && onlyDamage) {
      // Others may have rolled in between, so look back for this character's own latest attack
      const i = rows.findLastIndex((r) => sameActor(r, e) && r.dice.length > 0 && COMBAT.includes(r.kind) && r.title === e.title);
      if (i >= 0 && !rows[i].damage.length && e.at - rows[i].at <= PAIR_WITHIN) { rows[i] = { ...rows[i], damage: e.damage, info: [...rows[i].info, ...e.info.filter(([k]) => !rows[i].info.some((x) => x[0] === k))] }; continue; }
    }
    if (!pair && e.dice.length && e.damage.length) rows.push({ ...e, id: `${e.id}-damage`, kind: e.damage.every((d) => d.heal) ? 'heal' : 'damage', dice: [], mod: undefined, text: undefined, info: [] }, { ...e, damage: [] }); // the attack ends up on top
    else rows.push(e);
  }
  const groups: Entry[][] = [];
  for (const e of rows.reverse()) {
    if (!fits(e, filter)) continue;
    const last = groups.at(-1);
    if (group && last && sameActor(last[0], e)) last.push(e);
    else groups.push([e]);
  }
  return groups;
}
