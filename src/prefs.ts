import { useEffect, useState } from 'react';
import OBR from '@owlbear-rodeo/sdk';
import { ID } from './env';

export const SIZES = { mini: { width: 306, height: 124 }, compact: { width: 324, height: 420 }, cozy: { width: 344, height: 520 } } as const;
export type Size = keyof typeof SIZES;
export interface Prefs { size: Size; pair: boolean; tidy: boolean; group: boolean; collapse: boolean }
const BUILT_IN: Prefs = { size: 'compact', pair: true, tidy: true, group: true, collapse: true };

/** Keeps only settings that make sense, from storage or from the room */
export function readPrefs(data: unknown): Partial<Prefs> {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const out: Partial<Prefs> = {};
  if (typeof d.size === 'string' && Object.hasOwn(SIZES, d.size)) out.size = d.size as Size;
  for (const k of ['pair', 'tidy', 'group', 'collapse'] as const) if (typeof d[k] === 'boolean') out[k] = d[k];
  return out;
}

const KEY = `${ID}/prefs`, ROOM = `${ID}/defaults`;
const mine = () => { try { return readPrefs(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return {}; } };

/** Your own choices win, then the GM's for the room, then the built-in ones */
export function usePrefs() {
  const [own, setOwn] = useState(mine);
  const [room, setRoom] = useState<Partial<Prefs>>({});
  useEffect(() => {
    const read = (m: Record<string, unknown>) => setRoom(readPrefs(m[ROOM]));
    void OBR.room.getMetadata().then(read);
    return OBR.room.onMetadataChange(read);
  }, []);
  const keep = (p: Partial<Prefs>) => { setOwn(p); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* lasts until the panel closes */ } };
  const prefs: Prefs = { ...BUILT_IN, ...room, ...own };
  return {
    prefs,
    change: (p: Partial<Prefs>) => keep({ ...own, ...p }),
    differs: (Object.keys(own) as (keyof Prefs)[]).some((k) => own[k] !== { ...BUILT_IN, ...room }[k]),
    reset: () => keep({}),
    shareWithRoom: () => OBR.room.setMetadata({ [ROOM]: prefs }),
  };
}
