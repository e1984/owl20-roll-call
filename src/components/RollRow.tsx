import type { CSSProperties } from 'react';
import { art, kindArt } from '../art';
import { pills, splitTiebreak, type Die, type Entry, type Kind } from '../rolls';

/** Icon colors, from art/skin.css. Everything else stays muted. */
const TINT: Partial<Record<Kind, string>> = { attack: 'bad', damage: 'bad', death: 'bad', heal: 'good', spell: 'accent', feature: 'accent' };

const tone = (name: 'good' | 'bad' | 'secret' | 'accent') => ({ '--tone': `var(--${name})` }) as CSSProperties;
const mask = (url: string): CSSProperties => ({ maskImage: `url("${url}")`, maskSize: 'contain', maskRepeat: 'no-repeat', maskPosition: 'center' });

function Total({ die, roll, tidy }: { die: Die; roll: Entry; tidy: boolean }) {
  const initiative = roll.kind === 'initiative';
  const quiet = initiative && tidy;
  const [main, tiebreak] = splitTiebreak(die.total, quiet);
  const crit = die.crit && !quiet, fumble = die.fumble && !die.crit && !quiet;
  const attack = roll.kind === 'attack' || roll.kind === 'spell';
  const mark = crit ? art.crit : fumble ? art.fumble : undefined;
  return (
    <span title={crit ? (attack ? 'Critical hit' : 'Natural 20') : fumble ? 'Natural 1' : undefined} className={`pill ${crit || fumble ? 'tone' : ''}`} style={crit ? tone('good') : fumble ? tone('bad') : undefined}>
      {mark && <span aria-hidden className="size-3.5 bg-current" style={mask(mark)} />}
      {(crit || fumble) && <span className={mark ? 'sr-only' : 'text-[9px] font-bold tracking-wide'}>{crit ? (attack ? 'CRIT' : 'NAT 20') : 'NAT 1'}</span>}
      <span>{main}{tiebreak && <span className="text-[9px] font-medium text-muted" title="Dexterity tiebreaker">{tiebreak}</span>}</span>
    </span>
  );
}

export function RollRow({ roll, open, onToggle, tidy, showDice, showText }: { roll: Entry; open: boolean; onToggle: () => void; tidy: boolean; showDice: boolean; showText: boolean }) {
  const icon = kindArt(roll.kind);
  const save = roll.info.find(([k]) => k === 'Save')?.[1];
  const mod = roll.mod && (roll.kind === 'initiative' ? splitTiebreak(roll.mod, tidy)[0] : roll.mod);
  const dice = (showDice || open) && roll.dice.length + roll.damage.length > 0, text = roll.text && (showText || open);
  const facts = open ? roll.info : [];
  return (
    <li className="arrive hover:bg-hover" style={{ borderRadius: 'var(--round-row)' }}>
      <button type="button" aria-expanded={open} onClick={onToggle} title={open ? 'Hide details' : 'Show dice and details'} className="flex min-h-8 w-full items-center gap-2 px-2 py-1 text-left" style={{ borderRadius: 'inherit' }}>
        {icon && <span aria-hidden className="size-4 shrink-0" style={{ ...mask(icon), background: `var(--${TINT[roll.kind] ?? 'muted'})` }} />}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5">
            <span className="truncate font-medium" title={roll.title}>{roll.title}</span>
            {roll.sub && <span className="truncate text-[10px] text-muted">{roll.sub}</span>}
            {mod && <span className="shrink-0 font-num text-[10px] text-muted">{mod}</span>}
            {roll.tag && <span className="shrink-0 text-[9px] font-semibold text-muted" title={roll.tag === 'ADV' ? 'Advantage' : 'Disadvantage'}>{roll.tag}</span>}
          </span>
          {save && <span className="block truncate text-[10px] text-muted">{save} save</span>}
        </span>
        <span className="flex max-w-[62%] flex-wrap justify-end gap-1">
          {roll.dice.filter((d) => !d.dropped).map((d, i) => <Total key={i} die={d} roll={roll} tidy={tidy} />)}
          {pills(roll).map((p) => (
            <span key={p.label + p.tone} className="pill tone" title={p.title} style={tone(p.tone === 'heal' ? 'good' : p.tone === 'maybe' ? 'secret' : 'bad')}>{p.total}<small>{p.label}</small></span>
          ))}
        </span>
      </button>
      {(dice || text || facts.length > 0) && (
        <div className="space-y-1 px-2 pb-1.5 text-[11px] text-muted">
          {dice && (
            <ul className="font-num text-[10px]">
              {roll.dice.map((d, i) => <li key={`d${i}`} className={d.dropped ? 'line-through' : ''}>{d.detail} = {d.total}</li>)}
              {roll.damage.map((d, i) => <li key={`x${i}`}>{d.detail} = {d.total} <span className="font-sans">{d.type}{d.crit ? ', critical' : ''}{d.maybe ? ', only if triggered' : ''}</span></li>)}
            </ul>
          )}
          {facts.length > 0 && <dl>{facts.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}{v && ': '}</dt><dd className="inline">{v}</dd></div>)}</dl>}
          {text && <p className="max-h-48 overflow-y-auto whitespace-pre-line border-t border-line pt-1.5 leading-relaxed" tabIndex={0}>{roll.text}</p>}
        </div>
      )}
    </li>
  );
}
