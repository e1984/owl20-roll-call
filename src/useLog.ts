import { useEffect, useState } from 'react';
import OBR from '@owlbear-rodeo/sdk';
import { hear, tell, type Status, type ToPanel } from './link';
import type { Entry } from './rolls';

/** The log as the hidden page keeps it, which goes on listening while this panel is closed */
export function useLog() {
  const [log, setLog] = useState<Entry[]>([]);
  const [status, setStatus] = useState<Status>({ connected: false, notices: [] });
  useEffect(() => {
    let stop: (() => void) | undefined, gone = false;
    void hear<ToPanel>('panel', (m) => {
      if ('status' in m) return setStatus(m.status);
      setLog((old) => {
        const kept = m.fresh ? [] : old, have = new Set(kept.map((e) => e.id));
        return [...kept, ...m.log.filter((e) => !have.has(e.id))].slice(-100);
      });
    }).then((s) => { if (gone) return s(); stop = s; void tell({ to: 'keeper', ask: 'log' }); });
    return () => { gone = true; stop?.(); };
  }, []);
  return { log, status, clear: () => tell({ to: 'keeper', ask: 'clear' }), undo: () => tell({ to: 'keeper', ask: 'undo' }) };
}

export function useIsGM() {
  const [isGM, set] = useState(false);
  useEffect(() => {
    void OBR.player.getRole().then((r) => set(r === 'GM'));
    return OBR.player.onChange((p) => set(p.role === 'GM'));
  }, []);
  return isGM;
}
