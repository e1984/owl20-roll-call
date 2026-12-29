import { describe, expect, test, vi } from 'vitest';
import cases from './beyond20.json'; // genuine messages, captured from Beyond20's own renderer with scripted dice
import { noticesFrom } from '../src/bridge';
import { readPrefs } from '../src/prefs';
import { arrange, clean, fit, fromBeyond20, pills, splitTiebreak, type Entry, type Roll } from '../src/rolls';
import { describe as sayWho, fitHeading, initials, shortName, shortSubclass, whoFrom } from '../src/who';
import { fingerprint, Twins } from '../src/twins';

vi.mock('@owlbear-rodeo/sdk', () => ({ default: {} })); // the real one needs a browser

const read = (k: keyof typeof cases) => fromBeyond20(cases[k])!;
const totals = (r: Roll) => pills(r).map((p) => `${p.total} ${p.label}`);
let n = 0;
const entry = (roll: Roll, at: number, by = 'u1'): Entry => ({ ...roll, id: `e${n++}`, at, by, player: by, color: '#fff' });
const all = { pair: true, group: true, filter: 'all' } as const;

describe('reading Beyond20', () => {
  test('a critical hit adds its extra dice and names the weapon underneath', () => {
    const r = read('attackCrit');
    expect(r).toMatchObject({ kind: 'attack', title: 'Beneforte', sub: 'Rapier', mod: '+5', character: 'Fade', who: { level: 5, race: 'Tabaxi', classes: [{ name: 'Cleric', level: 5 }] } });
    expect(r.dice).toEqual([{ total: 25, detail: '1d20 (20) + 5', crit: true }]);
    expect(totals(r)).toEqual(['9 Piercing']);
    expect(r.text).toBe('A slender blade.\nIt hums & glows.');
  });
  test('advantage keeps one die, rolling twice keeps both and leaves critical dice apart', () => {
    expect(read('attackAdvantage')).toMatchObject({ tag: 'ADV', dice: [{ total: 9, dropped: true }, { total: 20 }] });
    expect(totals(read('attackTwiceCrit'))).toEqual(['5 Piercing', '8 if crit']);
  });
  test('either/or and only-if damage is never added together', () => {
    expect(totals(read('versatile'))).toEqual(['17 1H', '23 2H']);
    expect(totals(read('boomingBlade'))).toEqual(['11 damage', '9 Thunder?']);
  });
  test('checks, saves and the rest', () => {
    expect(read('skill')).toMatchObject({ kind: 'check', title: 'Investigation', mod: '-1', dice: [{ total: 5 }] });
    expect(read('save')).toMatchObject({ kind: 'save', title: 'Wisdom Save', tag: 'DIS' });
    expect(read('initiative')).toMatchObject({ kind: 'initiative', title: 'Initiative', mod: '+2.14', dice: [{ total: 22.14 }] });
    expect(read('death')).toMatchObject({ kind: 'death', dice: [{ crit: true }] });
    expect(read('skillWhisper').whisper).toBe(true);
    expect(read('healing').kind).toBe('heal');
    expect(totals(read('healing'))).toEqual(['11 Healing']);
    expect(read('lifeTransference').info).toContainEqual(['Healing', 'Twice the Necrotic damage']);
    expect(read('spellSave').info.filter(([k]) => k === 'Components' || k === 'Save')).toEqual([['Components', 'V, S, M (a holy symbol)'], ['Save', 'WIS DC 15']]);
    expect(read('spellCard')).toMatchObject({ kind: 'spell', text: 'You touch one object.' });
    expect(read('trait').kind).toBe('feature');
  });
  test('a top-face d8 is not a critical', () => {
    expect(cases.hitDice.attack_rolls[0]['critical-success']).toBe(true);
    expect(read('hitDice').dice[0].crit).toBeUndefined();
  });
  test('a hidden monster stays hidden, and no private sheet data goes out', () => {
    const hidden = JSON.stringify(read('hiddenMonster'));
    expect(JSON.stringify(cases.hiddenMonster)).toContain('Zarrgoth');
    for (const word of ['Zarrgoth', 'Soul Reaver', 'orc.png', 'CON']) expect(hidden).not.toContain(word);
    for (const k of Object.keys(cases)) expect(JSON.stringify(read(k as keyof typeof cases))).not.toMatch(/PRIVATE|dndbeyond/);
  });
  test('junk is ignored', () => {
    for (const junk of [null, 1, 'x', {}, { action: 'roll' }, { action: 'rendered-roll', request: { type: 'avatar' }, title: 'x' }]) expect(fromBeyond20(junk)).toBeNull();
    expect(clean({ kind: 'nope', title: 'x' })).toBeNull();
    expect(clean({ kind: 'check', title: 'x', dice: [{ total: 'NaN' }, { total: 4, detail: 7, evil: 1 }], damage: 'no', info: [[{}]], extra: 1 })).toEqual({ kind: 'check', title: 'x', character: '', dice: [{ total: 4, detail: '7' }], damage: [], info: [] });
  });
  test('long text is trimmed to fit an Owlbear message', () => {
    const big = fit({ ...read('spellSave'), text: '龍'.repeat(4000) }, 6000);
    expect(new TextEncoder().encode(JSON.stringify(big)).length).toBeLessThanOrEqual(6000);
    expect(big.damage).toHaveLength(1);
  });
});

describe('settings', () => {
  test('notices use the real setting shapes, and never carry the Discord key', () => {
    const usual = { 'use-digital-dice': true, 'whisper-type': '0', 'discord-integration': 'https://beyond20.here-for-more.info/discord', 'discord-channels': null, 'vtt-tab': null };
    expect(noticesFrom(usual)).toEqual(['digital-dice']);
    const odd = noticesFrom({ 'whisper-type': '1', 'vtt-tab': { id: 0, vtt: 'dndbeyond' }, 'discord-channels': [{ name: 'a', secret: 'KEY', active: true }] });
    expect(odd).toEqual(['stays-home', 'whisper', 'discord']);
    expect(noticesFrom(null)).toEqual([]);
  });
  test('only sensible preferences are kept', () => expect(readPrefs({ size: 'toString', pair: false, tidy: 'yes', x: 1 })).toEqual({ pair: false }));
});

describe('laying out the log', () => {
  const swing = () => entry(read('attackOnly'), 1000), hurt = (at: number, by?: string) => entry(read('damageOnly'), at, by), other = entry(read('skill'), 2000, 'u2');
  test('follow-up damage joins its attack, even if someone rolled in between', () => {
    const [[check], [attack]] = arrange([swing(), other, hurt(9000)], all);
    expect(check.title).toBe('Investigation');
    expect(attack.dice[0].total).toBe(16);
    expect(totals(attack)).toEqual(['8 Piercing']);
  });
  test('it stays apart when late, already paired, someone else’s, or switched off', () => {
    const rows = (log: Entry[], pair = true) => arrange(log, { ...all, pair }).flat().length;
    expect(rows([swing(), hurt(16_001)])).toBe(2);
    expect(rows([swing(), hurt(2000), hurt(3000)])).toBe(2);
    expect(rows([swing(), hurt(2000, 'u2')])).toBe(2);
    expect(rows([swing(), hurt(2000)], false)).toBe(2);
    expect(rows([entry(read('attackCrit'), 1000)], false)).toBe(2);
  });
  test('groups runs by character and whisper, and filters', () => {
    const log = [entry(read('skill'), 1), entry(read('save'), 2), entry(read('skillWhisper'), 3), entry(read('attackCrit'), 4)];
    expect(arrange(log, all).map((g) => g.length)).toEqual([1, 1, 2]);
    expect(arrange(log, { ...all, group: false })).toHaveLength(4);
    expect(arrange(log, { ...all, filter: 'checks' }).flat()).toHaveLength(3);
    expect(arrange(log, { ...all, filter: 'whispers' }).flat()).toHaveLength(1);
    expect(arrange(log, { ...all, filter: 'combat' }).flat().map((e) => e.title)).toEqual(['Beneforte']);
  });
  test('tiebreakers', () => {
    expect(splitTiebreak(22.14, true)).toEqual(['22', '.14']);
    expect(splitTiebreak(22.14, false)).toEqual(['22.14', '']);
    expect(splitTiebreak('+2.14', true)).toEqual(['+2', '.14']);
  });
});

test('twins: a repeat from elsewhere is dropped, a real second roll is kept', () => {
  const t = new Twins();
  expect([t.isNew('a', 'keeper', 0), t.isNew('a', 'panel', 5), t.isNew('a', 'keeper', 900), t.isNew('a', 'panel', 905), t.isNew('a', 'panel', 9000)]).toEqual([true, false, true, false, true]);
  expect(fingerprint('abc')).not.toBe(fingerprint('abd'));
});

describe('who rolled', () => {
  const who = (classes: Record<string, string>, features: string[] = [], race = 'Tabaxi') => whoFrom({ level: String(Object.values(classes).reduce((n, l) => n + +l, 0)), race, classes, 'class-features': features });
  const say = (...a: Parameters<typeof who>) => sayWho(who(...a)!)[0];
  test('reads the subclass however the sheet gives it away', () => {
    expect(say({ Cleric: '5' })).toBe('Lvl 5 Tabaxi Cleric');
    expect(say({ Cleric: '5' }, ['Spellcasting', 'Blessing of the Trickster', 'Channel Divinity', 'Channel Divinity: Invoke Duplicity'])).toBe('Lvl 5 Tabaxi Trickery Cleric');
    expect(say({ Druid: '3' }, ['Core Druid Traits', 'Circle Forms 2024', 'Druid Subclass: Circle of Mutation'])).toBe('Lvl 3 Tabaxi Mutation Druid');
    expect(say({ Cleric: '1' }, ['Divine Domain: Life Domain'])).toBe('Lvl 1 Tabaxi Life Cleric');
    expect(say({ Fighter: '2' }, ['Fighter Subclass: Choose an Option'])).toBe('Lvl 2 Tabaxi Fighter');
    expect(say({ Warlock: '4' }, ['Hexblade’s Curse'])).toBe('Lvl 4 Tabaxi Hexblade Warlock');
  });
  test('multiclass keeps each class with its own subclass', () => {
    expect(say({ Fighter: '3', Rogue: '4' }, ['Improved Critical', 'Psionic Power', 'Fast Hands'], 'Half-Elf')).toBe('Lvl 7 Half-Elf Champion Fighter 3 / Thief Rogue 4');
    expect(say({ Fighter: '3', Rogue: '4' }, ['Psionic Power'], '')).toBe('Lvl 7 Fighter 3 / Rogue 4');
  });
  test('subclass names lose their padding', () => {
    const pairs = { 'Circle of the Moon': 'Moon', 'College of Lore': 'Lore', 'Oath of Vengeance': 'Vengeance', 'Path of the Wild Heart': 'Wild Heart', 'Warrior of the Open Hand': 'Open Hand', 'School of Evocation': 'Evocation', 'The Fiend': 'Fiend', 'Great Old One Patron': 'Great Old One', 'Draconic Bloodline': 'Draconic', 'Clockwork Soul': 'Clockwork Soul', 'Arcane Trickster': 'Arcane Trickster', 'Thief 2024': 'Thief' };
    for (const [full, short] of Object.entries(pairs)) expect(shortSubclass(full)).toBe(short);
  });
  test('names shorten sensibly', () => {
    const pairs = { Fade: ['FA', 'Fade'], 'Bartholomew Thistlewick': ['BT', 'Bartholomew T.'], 'Sir Reginald Fluffington III': ['RF', 'Reginald F.'], 'Grog the Mighty': ['GM', 'Grog M.'], 'Wilhelmina "Billie" van der Berg': ['WB', 'Wilhelmina B.'], 'Émile O’Dowd': ['ÉO', 'Émile O.'], '???': ['?', '???'], 'The Captain': ['TC', 'The C.'], '龍': ['龍', '龍'] };
    for (const [name, [two, short]] of Object.entries(pairs)) expect([initials(name), shortName(name)]).toEqual([two, short]);
  });
  test('gives up only as much as the space needs', () => {
    const lines = sayWho(who({ Rogue: '5' }, ['Mage Hand Legerdemain'], 'Half-Elf')!), wide = { name: (s: string) => s.length * 7, details: (s: string) => s.length * 5 };
    const at = (room: number, name = 'Bartholomew Thistlewick') => Object.values(fitHeading(name, lines, room, wide)).join(' | ');
    expect(at(400)).toBe('Bartholomew Thistlewick | Lvl 5 Half-Elf Arcane Trickster Rogue');
    expect(at(330)).toBe('Bartholomew Thistlewick | L5 Half-Elf Arcane Trickster Rog');
    expect(at(260)).toBe('Bartholomew T. | L5 Half-Elf Arcane Trickster Rog');
    expect(at(215)).toBe('Bartholomew T. | L5 Arcane Trickster Rog');
    expect(at(10)).toBe('Bartholomew T. | L5 Rog');
    expect(at(230, 'Fade')).toBe('Fade | Lvl 5 Half-Elf Arcane Trickster Rogue');
  });
  test('junk and private sheet details stay out', () => {
    for (const junk of [null, 'x', {}, { classes: 'no', race: 7, level: {} }]) expect(whoFrom(junk)).toBeUndefined();
    expect(clean({ kind: 'check', title: 'x', who: { level: 99, race: {}, classes: [{ name: 'Cleric', level: '-1', sub: ['x'], evil: 1 }, 'no'] } })!.who).toEqual({ classes: [{ name: 'Cleric' }] });
    expect(JSON.stringify(whoFrom({ level: '5', race: 'Elf', classes: { Wizard: '5' }, hp: 9, settings: { secret: 'PRIVATE' }, 'class-features': ['Portent', 'My Secret'] }))).not.toMatch(/PRIVATE|Secret|hp/);
  });
});
