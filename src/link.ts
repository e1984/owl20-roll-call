import OBR from '@owlbear-rodeo/sdk';
import type { Heard, Notice } from './bridge';
import { ID } from './env';
import type { Entry } from './rolls';

/** Messages between this person's own two pages: the hidden one that keeps the log, and the panel that shows it */
export interface Status { connected: boolean; notices: Notice[] }
export type ToKeeper = { to: 'keeper' } & ({ heard: Heard } | { ask: 'log' | 'clear' | 'undo' });
export type ToPanel = { to: 'panel' } & ({ log: Entry[]; fresh: boolean } | { status: Status });

const CHANNEL = `${ID}/own`;
export const tell = (message: ToKeeper | ToPanel) => OBR.broadcast.sendMessage(CHANNEL, message, { destination: 'LOCAL' });

/** Other players could send on this channel too, so only our own connection counts */
export async function hear<T extends ToKeeper | ToPanel>(to: T['to'], callback: (message: T) => void): Promise<() => void> {
  const mine = await OBR.player.getConnectionId();
  return OBR.broadcast.onMessage(CHANNEL, ({ data, connectionId }) => {
    if (connectionId === mine && (data as T | null)?.to === to) callback(data as T);
  });
}
