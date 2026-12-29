import { useState } from 'react';
import { SIZES, type Prefs, type Size } from '../prefs';

const CHOICES: [keyof Omit<Prefs, 'size'>, string, string][] = [
  ['pair', 'Pair attack and damage', 'Shows both on one row'],
  ['tidy', 'Tidy initiative', 'Shrinks the .14 tiebreaker and skips “nat 20”'],
  ['group', 'Group rolls in a row', 'One name above each character’s run of rolls'],
  ['collapse', 'Fold away long text', 'Click a spell to read it'],
];
const NAMES: Record<Size, string> = { mini: 'Mini', compact: 'Compact', cozy: 'Cozy' };

export function SettingsDrawer({ prefs, change, differs, reset, shareWithRoom, isGM, onClose }: { prefs: Prefs; change: (p: Partial<Prefs>) => void; differs: boolean; reset: () => void; shareWithRoom: () => Promise<void>; isGM: boolean; onClose: () => void }) {
  const [shared, setShared] = useState('');
  return (
    <section aria-label="Display settings" className="max-h-[75%] shrink-0 space-y-2 overflow-y-auto border-b border-line bg-card px-3 py-2.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Display</h2>
        <button type="button" className="link-btn" onClick={onClose}>Done</button>
      </div>
      <div role="group" aria-label="Panel size" className="flex gap-1 rounded-lg border border-line p-0.5">
        {(Object.keys(SIZES) as Size[]).map((s) => (
          <button key={s} type="button" aria-pressed={prefs.size === s} onClick={() => change({ size: s })} className="flex-1 rounded-md py-1 font-medium text-muted hover:text-ink aria-pressed:bg-hover aria-pressed:text-ink">{NAMES[s]}</button>
        ))}
      </div>
      {CHOICES.map(([key, label, hint]) => (
        <label key={key} className="flex cursor-pointer items-center justify-between gap-3">
          <span><span className="block font-medium">{label}</span><span className="block text-[10px] text-muted">{hint}</span></span>
          <input type="checkbox" className="size-4 accent-(--accent)" checked={prefs[key]} onChange={(e) => change({ [key]: e.target.checked })} />
        </label>
      ))}
      {(isGM || differs) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2">
          {isGM && <button type="button" className="link-btn" onClick={() => void shareWithRoom().then(() => setShared('Saved. Players who haven’t picked their own now see this.'), () => setShared('That didn’t save. Try again.'))}>Use these for the whole room</button>}
          {differs && <button type="button" className="link-btn" onClick={reset}>Reset mine</button>}
          <p role="status" className="basis-full text-[10px] text-muted empty:hidden">{shared}</p>
        </div>
      )}
    </section>
  );
}
