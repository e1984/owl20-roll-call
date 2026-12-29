/** Who made the roll: level, race and classes, as their D&D Beyond sheet had it */
export interface ClassLevel { name: string; level?: number; sub?: string }
export interface Who { level?: number; race?: string; classes: ClassLevel[] }

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const level = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n <= 30 ? { level: n } : {}; };

/**
 * D&D Beyond only names the subclass on newer characters ("Druid Subclass: Circle of the Moon").
 * Otherwise a feature that only one subclass of that class gets gives it away. Mostly the first ones gained, from both the 2014 and 2024 rules.
 */
const SIGNATURES: Record<string, string> = {
  Artificer: "Alchemist=experimental elixir; Armorer=arcane armor; Artillerist=eldritch cannon; Battle Smith=battle ready, steel defender; Cartographer=adventurer's atlas",
  Barbarian: "Ancestral Guardian=ancestral protectors; Battlerager=battlerager armor; Beast=form of the beast; Berserker=frenzy; Giant=giant's havoc; Storm Herald=storm aura; Totem Warrior=totem spirit; Wild Heart=rage of the wilds; Wild Magic=magic awareness; World Tree=vitality of the tree; Zealot=warrior of the gods, divine fury",
  Bard: "Creation=mote of potential; Dance=dazzling footwork; Eloquence=silver tongue, unsettling words; Glamour=mantle of inspiration, beguiling magic; Lore=cutting words; Spirits=guiding whispers, spiritual focus, tales from beyond; Swords=blade flourish; Valor=combat inspiration; Whispers=psychic blades, words of terror",
  Cleric: "Arcana=arcane initiate; Death=reaper; Forge=blessing of the forge; Grave=circle of mortality; Knowledge=blessings of knowledge; Life=disciple of life; Light=warding flare; Nature=acolyte of nature; Order=voice of authority; Peace=emboldening bond; Tempest=wrath of the storm; Trickery=blessing of the trickster, invoke duplicity; Twilight=eyes of night, vigilant blessing; War=war priest",
  Druid: "Dreams=balm of the summer court; Land=natural recovery, land's aid; Moon=circle forms, combat wild shape; Sea=wrath of the sea; Shepherd=speech of the woods, spirit totem; Spores=halo of spores, symbiotic entity; Stars=star map, starry form; Wildfire=summon wildfire spirit",
  Fighter: "Arcane Archer=arcane archer lore, arcane shot; Banneret=rallying cry; Battle Master=combat superiority; Cavalier=unwavering mark; Champion=improved critical; Echo Knight=manifest echo; Eldritch Knight=weapon bond, war bond; Gunslinger=adept marksman; Psi Warrior=psionic power; Rune Knight=rune carver, giant's might; Samurai=fighting spirit",
  Monk: "Ascendant Dragon=draconic disciple; Astral Self=arms of the astral self; Drunken Master=drunken technique; Elements=manipulate elements; Four Elements=disciple of the elements; Kensei=path of the kensei; Long Death=touch of death; Mercy=hand of healing, hand of harm; Open Hand=open hand technique; Shadow=shadow arts; Sun Soul=radiant sun bolt",
  Paladin: "Ancients=nature's wrath; Conquest=conquering presence; Crown=champion challenge; Devotion=sacred weapon; Glory=peerless athlete, inspiring smite; Noble Genies=elemental smite; Oathbreaker=dreadful aspect, control undead; Redemption=emissary of peace, rebuke the violent; Vengeance=vow of enmity; Watchers=watcher's will",
  Ranger: "Beast Master=ranger's companion, primal companion; Drakewarden=drake companion; Fey Wanderer=dreadful strikes, otherworldly glamour; Gloom Stalker=dread ambusher; Horizon Walker=planar warrior, detect portal; Hunter=hunter's prey; Monster Slayer=slayer's prey, hunter's sense; Swarmkeeper=gathered swarm",
  Rogue: "Arcane Trickster=mage hand legerdemain; Assassin=assassinate; Inquisitive=ear for deceit, insightful fighting; Mastermind=master of intrigue, master of tactics; Phantom=whispers of the dead, wails from the grave; Scout=skirmisher, survivalist; Soulknife=psionic power, psychic blades; Swashbuckler=fancy footwork, rakish audacity; Thief=fast hands, second-story work",
  Sorcerer: "Aberrant=psionic spells, telepathic speech; Clockwork=clockwork magic, restore balance; Divine Soul=divine magic, favored by the gods; Draconic=dragon ancestor, draconic resilience; Lunar=lunar embodiment, moon fire; Shadow=eyes of the dark, strength of the grave; Storm=wind speaker, tempestuous magic; Wild Magic=wild magic surge",
  Warlock: "Archfey=fey presence, steps of the fey; Celestial=healing light; Fathomless=tentacle of the deeps; Fiend=dark one's blessing; Genie=genie's vessel; Great Old One=awakened mind; Hexblade=hexblade's curse, hex warrior; Undead=form of dread; Undying=among the dead",
  Wizard: "Abjuration=arcane ward; Bladesinging=bladesong; Chronurgy=chronal shift, temporal awareness; Conjuration=minor conjuration; Divination=portent; Enchantment=hypnotic gaze; Evocation=sculpt spells, potent cantrip; Graviturgy=adjust density; Illusion=improved minor illusion, improved illusions; Necromancy=grim harvest; Scribes=wizardly quill, awakened spellbook; Transmutation=minor alchemy, transmuter's stone; War Magic=arcane deflection, tactical wit",
  'Blood Hunter': 'Ghostslayer=rite of the dawn; Lycan=hybrid transformation; Mutant=mutagencraft; Profane Soul=rite focus',
};
const FROM_FEATURE = new Map(Object.entries(SIGNATURES).flatMap(([cls, all]) => all.split('; ').flatMap((s) => { const [sub, features] = s.split('='); return features.split(', ').map((f) => [`${cls}: ${f}`, sub] as const); })));

/** What the 2014 rules call the choice of subclass */
const CHOICE: Record<string, string> = {
  'artificer specialist': 'Artificer', 'primal path': 'Barbarian', 'bard college': 'Bard', 'divine domain': 'Cleric', 'druid circle': 'Druid', 'martial archetype': 'Fighter', 'monastic tradition': 'Monk',
  'sacred oath': 'Paladin', 'ranger archetype': 'Ranger', 'ranger conclave': 'Ranger', 'roguish archetype': 'Rogue', 'sorcerous origin': 'Sorcerer', 'otherworldly patron': 'Warlock', 'arcane tradition': 'Wizard', 'blood hunter order': 'Blood Hunter',
};

/** "Circle of the Moon" and "Trickery Domain" read better as "Moon" Druid and "Trickery" Cleric */
export const shortSubclass = (name: string) =>
  name.replace(/\s*\(?\b(2014|2024|legacy)\b\)?$/i, '').replace(/^(?:(?:path|college|circle|way|warrior|oath|order) of (?:the )?|school of |the )/i, '').replace(/ (?:domain|patron|bloodline|sorcery|mind)$/i, '').trim();

/** The subclass of each class this character has, as far as the sheet's feature list tells */
function subclasses(features: unknown, classes: string[]): Map<string, string> {
  const named = new Map<string, string>(), guessed = new Map<string, string>();
  for (const f of (Array.isArray(features) ? features : []).slice(0, 400)) {
    const [head, ...rest] = text(f, 200).replace(/[’‘]/g, "'").split(': '), choice = rest.join(': ');
    const label = head.toLowerCase().replace(/ 2024$/, ''), cls = CHOICE[label] ?? classes.find((c) => label === `${c.toLowerCase()} subclass`);
    if (cls && choice && choice.length <= 40 && !/^\W*(choose|select)\b/i.test(choice)) named.set(cls, shortSubclass(choice));
    for (const part of [head, ...rest]) {
      const hits = classes.flatMap((c) => { const sub = FROM_FEATURE.get(`${c}: ${part.toLowerCase().replace(/ 2024$/, '')}`); return sub ? [[c, sub] as const] : []; });
      // Two classes share a few feature names, so someone with both needs a clearer sign
      if (hits.length === 1 && !guessed.has(hits[0][0])) guessed.set(...hits[0]);
    }
  }
  return new Map([...guessed, ...named]);
}

/** Reads the character Beyond20 sends along with a roll. Only these few facts are kept. */
export function whoFrom(character: unknown): Who | undefined {
  const c = obj(character), classes = Object.entries(obj(c.classes)), subs = subclasses(c['class-features'], classes.map(([name]) => name));
  return cleanWho({ level: c.level, race: c.race, classes: classes.map(([name, level]) => ({ name, level, sub: subs.get(name) })) });
}

export function cleanWho(data: unknown): Who | undefined {
  const w = obj(data), race = text(w.race, 40);
  const classes = (Array.isArray(w.classes) ? w.classes : []).slice(0, 6).map(obj).filter((c) => text(c.name, 24)).map((c) => { const sub = text(c.sub, 32); return { name: text(c.name, 24), ...level(c.level), ...(sub && { sub }) }; });
  return race || classes.length ? { ...level(w.level), ...(race && { race }), classes } : undefined;
}

const SHORT: Record<string, string> = { Artificer: 'Art', Barbarian: 'Bbn', Bard: 'Brd', Cleric: 'Clr', Druid: 'Drd', Fighter: 'Ftr', Monk: 'Mnk', Paladin: 'Pal', Ranger: 'Rgr', Rogue: 'Rog', Sorcerer: 'Sor', Warlock: 'Wlk', Wizard: 'Wiz', 'Blood Hunter': 'BH' };

/** The same facts from longest to shortest, so the panel can show the fullest one that fits */
export function describe(who: Who): string[] {
  const { level, race, classes } = who, many = classes.length > 1;
  const line = (lvl: string, showRace: boolean, sub: boolean, short: boolean) => [level && `${lvl}${level}`, showRace && race,
    classes.map((c) => [sub && c.sub, short ? SHORT[c.name] ?? c.name : c.name, many && c.level].filter(Boolean).join(' ')).join(' / ')].filter(Boolean).join(' ');
  return [...new Set([line('Lvl ', true, true, false), line('L', true, true, false), line('L', true, true, true), line('L', false, true, false), line('L', false, true, true), line('L', false, false, false), line('L', false, false, true)])];
}

const TITLES = /^(?:sir|lady|lord|dame|king|queen|prince|princess|captain|doctor|dr|master|mistress|brother|sister|father|mother|professor|mr|mrs|ms|the|of|a|an|von|van|de|la|le|du)$/i;
const NUMERAL = /^(?:[IVX]{1,4}|jr|sr)$/i;
/** The words of a name that identify someone, without nicknames, titles or numerals. Falls back to the whole name. */
function words(name: string): string[] {
  const all = name.replace(/["“(][^"”)]*["”)]/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const main = all.filter((w, i) => !TITLES.test(w) && !(i && NUMERAL.test(w)));
  return main.length ? main : all;
}
const start = (w: string, n: number) => [...w.replace(/['’-]/g, '')].slice(0, n).join('');
/** Two letters for the badge: first and last name, or the first two of a single name */
export function initials(name: string): string {
  const w = words(name);
  return (w.length > 1 ? start(w[0], 1) + start(w.at(-1)!, 1) : start(w[0] ?? '?', 2)).toUpperCase();
}
/** "Bartholomew Thistlewick" to "Bartholomew T." */
export function shortName(name: string): string {
  const w = words(name);
  return w.length > 1 ? `${w[0]} ${start(w.at(-1)!, 1).toUpperCase()}.` : w[0] ?? name;
}

/** Picks the fullest name and details that fit side by side. `room` and the measures are in pixels. */
export function fitHeading(name: string, lines: string[], room: number, wide: { name: (s: string) => number; details: (s: string) => number }) {
  const names = [...new Set([name, shortName(name)])];
  // Shorten the details a little first, then the name, and give up detail only after that
  const gentle = lines.slice(0, 3);
  for (const [ns, ls] of [[names, gentle], [names.slice(-1), lines]] as const)
    for (const n of ns) for (const l of ls) if (wide.name(n) + (l ? wide.details(l) : 0) <= room) return { name: n, details: l };
  return { name: names.at(-1)!, details: lines.at(-1)! };
}
