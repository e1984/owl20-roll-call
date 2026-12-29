import { fit, fromBeyond20, type Roll } from './rolls';
import { fingerprint } from './twins';

/**
 * The Owl20 browser extension posts Beyond20's messages into every Owlbear frame whose address contains "owl20".
 * That is why this project's name, and so its address, has to contain it.
 */
export const NOTICES = ['stays-home', 'whisper', 'digital-dice', 'discord'] as const;
export type Notice = (typeof NOTICES)[number];
export type Heard = { roll: Roll; key: string } | { notices: Notice[] };

/** Reads four facts from Beyond20's settings and drops the rest, which can include private Discord keys */
export function noticesFrom(data: unknown): Notice[] {
  const s = (data && typeof data === 'object' ? data : {}) as Record<string, any>;
  const on: Record<Notice, boolean> = {
    'stays-home': s['vtt-tab']?.vtt === 'dndbeyond',
    whisper: Number(s['whisper-type']) === 1,
    'digital-dice': s['use-digital-dice'] === true,
    discord: Array.isArray(s['discord-channels']) && s['discord-channels'].some((c: any) => c?.active),
  };
  return NOTICES.filter((n) => on[n]);
}

export function listenToBridge(tell: (heard: Heard) => void) {
  addEventListener('message', ({ data }) => {
    if (data?.type === 'Beyond20_Loaded') tell({ notices: noticesFrom(data.data) });
    if (data?.type !== 'Beyond20_Roll') return;
    const roll = fromBeyond20(data.data);
    if (roll) tell({ roll: fit(roll), key: fingerprint(JSON.stringify(data.data)) });
  });
}
