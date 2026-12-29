import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import OBR from '@owlbear-rodeo/sdk';
import { Dices, Maximize2, Minimize2, SlidersHorizontal, Trash2 } from 'lucide-react';
import { art } from './art';
import type { Notice } from './bridge';
import { RollRow } from './components/RollRow';
import { SettingsDrawer } from './components/SettingsDrawer';
import { StatusDrawer } from './components/StatusDrawer';
import { ID, NAME } from './env';
import { SIZES, usePrefs } from './prefs';
import { arrange, FILTERS, type Entry, type Filter } from './rolls';
import { useIsGM, useLog } from './useLog';

const LABELS: Record<Filter, string> = { all: 'All', combat: 'Combat', checks: 'Checks', whispers: 'Whispers' };
const url = (file?: string) => (file ? `url("${file}")` : 'none');
const HEADER_ART = { '--header-dark': url(art.headerDark), '--header-light': url(art.headerLight) } as CSSProperties;
const DISMISSED = `${ID}/dismissed`;
const dismissedBefore = (): Notice[] => { try { const d = JSON.parse(localStorage.getItem(DISMISSED) ?? '[]'); return Array.isArray(d) ? d : []; } catch { return []; } };
const initials = (name: string) => (name.match(/[\p{L}\p{N}]+/gu) ?? ['?']).slice(0, 2).map((w, _, all) => w.slice(0, all.length > 1 ? 1 : 2)).join('').toUpperCase();
const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function App() {
  const { log, status, clear, undo } = useLog();
  const settings = usePrefs(), { prefs, change } = settings;
  const isGM = useIsGM();
  const [filter, setFilter] = useState<Filter>('all');
  const [drawer, setDrawer] = useState<'status' | 'settings' | null>(null);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [dismissed, setDismissed] = useState(dismissedBefore);
  const [canUndo, setCanUndo] = useState(false);
  const [before, setBefore] = useState(prefs.size === 'cozy' ? 'cozy' as const : 'compact' as const);

  const mini = prefs.size === 'mini';
  // A drawer can't fit in the mini panel, so it borrows the compact size while open
  const { width, height } = SIZES[mini && drawer ? 'compact' : prefs.size];
  useEffect(() => { void OBR.action.setWidth(width); void OBR.action.setHeight(height); }, [width, height]);
  useEffect(() => { if (!canUndo) return; const t = setTimeout(() => setCanUndo(false), 8000); return () => clearTimeout(t); }, [canUndo]);

  const groups = useMemo(() => arrange(log, { pair: prefs.pair, group: prefs.group, filter: mini ? 'all' : filter }), [log, prefs.pair, prefs.group, filter, mini]);
  const shown: Entry[][] = mini ? groups.slice(0, 1).map((g) => g.slice(0, 1)) : groups;
  const count = groups.reduce((n, g) => n + g.length, 0);
  const notices = status.notices.filter((n) => !dismissed.includes(n));
  const dismiss = (n: Notice) => { const all = [...dismissed, n]; setDismissed(all); try { localStorage.setItem(DISMISSED, JSON.stringify(all)); } catch { /* comes back next time */ } };
  const flip = (which: 'status' | 'settings') => setDrawer(drawer === which ? null : which);
  const toggle = (id: string) => setOpened((o) => { const next = new Set(o); if (!next.delete(id)) next.add(id); return next; });

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-line header-art bg-cover bg-center py-1 pr-1.5 pl-3" style={HEADER_ART}>
        {art.logo ? <img src={art.logo} alt="" className="size-6 shrink-0 object-contain" /> : <Dices size={16} aria-hidden className="shrink-0 text-accent" />}
        <h1 className="truncate font-semibold">{NAME}</h1>
        <button type="button" aria-expanded={drawer === 'status'} onClick={() => flip('status')} title="Connection and notices" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-[10px] font-medium ${status.connected ? 'tone' : 'bg-paper text-muted hover:text-ink'}`} style={{ '--tone': 'var(--good)' } as CSSProperties}>
          <span className="size-1.5 rounded-full bg-current" />{status.connected ? 'Live' : 'Listening'}
          {notices.length > 0 && <span className="text-secret" aria-label={`${notices.length} notices`}>{notices.length}</span>}
        </button>
        <div className="ml-auto flex">
          <button type="button" className="icon-btn" aria-label={mini ? 'Full panel' : 'Mini panel: latest roll only'} title={mini ? 'Full panel' : 'Mini panel: latest roll only'} onClick={() => { if (!mini) setBefore(prefs.size === 'cozy' ? 'cozy' : 'compact'); setDrawer(null); change({ size: mini ? before : 'mini' }); }}>{mini ? <Maximize2 size={14} /> : <Minimize2 size={14} />}</button>
          <button type="button" className="icon-btn disabled:pointer-events-none disabled:opacity-40" aria-label="Clear my log" title="Clear my log (other players keep theirs)" disabled={!log.length} onClick={() => { void clear(); setCanUndo(true); }}><Trash2 size={14} /></button>
          <button type="button" className="icon-btn" aria-label="Display settings" title="Display settings" aria-expanded={drawer === 'settings'} onClick={() => flip('settings')}><SlidersHorizontal size={14} /></button>
        </div>
      </header>

      {drawer === 'status' && <StatusDrawer connected={status.connected} notices={notices} onDismiss={dismiss} onClose={() => setDrawer(null)} />}
      {drawer === 'settings' && <SettingsDrawer {...settings} isGM={isGM} onClose={() => setDrawer(null)} />}

      {!mini && (
        <nav aria-label="Filter rolls" className="flex shrink-0 items-center gap-1 border-b border-line px-2.5 py-1.5">
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted hover:text-ink aria-pressed:bg-accent/20 aria-pressed:text-accent">{LABELS[f]}</button>
          ))}
          <span className="ml-auto text-[10px] text-muted">{count} {count === 1 ? 'roll' : 'rolls'}</span>
        </nav>
      )}

      <main role="log" aria-label="Rolls" className={`min-h-0 flex-1 space-y-2 overflow-y-auto px-2.5 ${mini ? 'py-1.5' : 'py-2'}`}>
        {!count && (
          <div className="grid place-items-center gap-1 py-4 text-center text-muted">
            {!mini && (art.empty ? <img src={art.empty} alt="" className="h-28 object-contain" /> : <Dices size={24} aria-hidden />)}
            <p className="font-medium text-ink">{log.length ? `No ${LABELS[filter].toLowerCase()} rolls yet` : 'No rolls yet'}</p>
            {!log.length && (status.connected ? <p className="text-[11px]">Roll on D&D Beyond and it lands here.</p> : <button type="button" className="link-btn text-[11px]" onClick={() => setDrawer('status')}>How to send your rolls here</button>)}
          </div>
        )}
        {shown.map((group) => {
          const [first] = group;
          return (
            // Keyed by its oldest roll, which stays put as new ones join on top
            <section key={mini ? 'mini' : group.at(-1)!.id} aria-label={first.character} className="border border-line bg-card p-1" style={{ borderRadius: 'var(--round-card)' }}>
              <h2 className="flex items-center gap-1.5 border-b border-line px-1.5 pt-0.5 pb-1">
                <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-md bg-paper text-[9px] font-bold" style={{ boxShadow: `inset 0 0 0 1.5px ${first.color}` }}>{initials(first.character)}</span>
                <span className="max-w-[60%] shrink-0 truncate font-semibold">{first.character}</span>
                <span className="min-w-0 truncate text-[10px] text-muted">{first.meta || (first.player !== first.character ? first.player : '')}</span>
                {first.whisper && <span className="tone ml-auto shrink-0 rounded border px-1 text-[9px] font-semibold" style={{ '--tone': 'var(--secret)' } as CSSProperties} title="Whispered: only the roller and the GM see this">Whisper</span>}
                <time className={`shrink-0 font-num text-[10px] text-muted ${first.whisper ? '' : 'ml-auto'}`}>{clock(first.at)}</time>
              </h2>
              <ul className="pt-0.5">
                {group.map((roll) => <RollRow key={roll.id} roll={roll} open={!mini && opened.has(roll.id)} onToggle={() => { if (mini) change({ size: before }); toggle(roll.id); }} tidy={prefs.tidy} showDice={prefs.size === 'cozy'} showText={!prefs.collapse && !mini} />)}
              </ul>
            </section>
          );
        })}
      </main>

      {canUndo && (
        <div role="status" className="flex shrink-0 items-center justify-between border-t border-line bg-card px-3 py-1.5 text-[11px]">
          <span>Log cleared</span>
          <button type="button" className="link-btn" onClick={() => { void undo(); setCanUndo(false); }}>Undo</button>
        </div>
      )}
    </div>
  );
}
