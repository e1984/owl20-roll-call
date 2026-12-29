import OBR, { type Player } from '@owlbear-rodeo/sdk';
import { listenToBridge, type Heard } from './bridge';
import { ID } from './env';
import { hear, tell, type Status, type ToKeeper } from './link';
import { clean, type Entry } from './rolls';
import { Twins } from './twins';

const CHANNEL = `${ID}/roll`;
const KEEP = 100, KEEP_FOR = 12 * 60 * 60 * 1000;

// Beyond20 can speak before Owlbear is ready, so listen at once and queue
let onHeard: ((h: Heard, from: string) => void) | null = null;
const early: Heard[] = [];
listenToBridge((h) => (onHeard ? onHeard(h, 'keeper') : early.push(h)));

OBR.onReady(async () => {
  const store = `${ID}/log/${OBR.room.id}`;
  const connection = await OBR.player.getConnectionId();
  let [role, name, color, party] = await Promise.all([OBR.player.getRole(), OBR.player.getName(), OBR.player.getColor(), OBR.party.getPlayers()]);
  let open = await OBR.action.isOpen();
  let log = load(), cleared: Entry[] | null = null, unread = 0;
  const status: Status = { connected: false, notices: [] };
  const me = OBR.player.id;
  const mineTwice = new Twins(), roomTwice = new Twins();

  OBR.player.onChange((p) => { const was = role; ({ role, name, color } = p); if (role !== was) sendLog(); });
  OBR.party.onChange((p) => { party = p; });
  OBR.action.onOpenChange((now) => { open = now; if (open) count(0); });

  function count(n: number) { unread = n; void OBR.action.setBadgeText(n ? (n > 99 ? '99+' : String(n)) : undefined); }

  function load(): Entry[] {
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? '[]') as Entry[];
      return saved.filter((e) => Date.now() - e.at < KEEP_FOR).flatMap((e) => { const roll = clean(e); return roll ? [{ ...roll, id: e.id, at: e.at, by: e.by, player: e.player, color: e.color }] : []; });
    } catch { return []; }
  }
  function save() { try { localStorage.setItem(store, JSON.stringify(log)); } catch { /* blocked or full: the log lasts until the page closes */ } }

  const allowed = (e: Pick<Entry, 'whisper' | 'by'>) => !e.whisper || role === 'GM' || e.by === me;

  /** In pieces, because one message can't pass 16 KB */
  function sendLog() {
    const pieces: Entry[][] = [[]];
    let size = 0;
    for (const e of log.filter(allowed)) {
      const bytes = new TextEncoder().encode(JSON.stringify(e)).length;
      if (size + bytes > 14500 && pieces.at(-1)!.length) { pieces.push([]); size = 0; }
      pieces.at(-1)!.push(e); size += bytes;
    }
    pieces.forEach((piece, i) => void tell({ to: 'panel', log: piece, fresh: i === 0 }));
  }

  /** Name and color come from Owlbear, matched to the connection, so nobody can roll as someone else */
  async function sender(connectionId: string): Promise<Pick<Player, 'id' | 'name' | 'color'> | undefined> {
    if (connectionId === connection) return { id: me, name, color };
    const find = () => party.find((p) => p.connectionId === connectionId);
    if (!find()) party = await OBR.party.getPlayers();
    return find();
  }

  OBR.broadcast.onMessage(CHANNEL, ({ data, connectionId }) => void (async () => {
    const { roll: raw, key } = (data ?? {}) as { roll?: unknown; key?: unknown };
    const roll = clean(raw), at = Date.now(), from = await sender(connectionId);
    if (!roll || !from || !roomTwice.isNew(`${from.id} ${String(key).slice(0, 40)}`, connectionId)) return;
    if (!allowed({ whisper: roll.whisper, by: from.id })) return;
    const entry: Entry = { ...roll, character: roll.character || from.name, id: crypto.randomUUID(), at, by: from.id, player: from.name, color: /^#[\da-f]{3,8}$/i.test(from.color) ? from.color : '#9aa0b4' };
    log = [...log, entry].slice(-KEEP);
    save();
    void tell({ to: 'panel', log: [entry], fresh: false });
    if (!open) count(unread + 1);
  })());

  onHeard = (h, from) => {
    if ('notices' in h) status.notices = h.notices;
    else if (mineTwice.isNew(h.key, from)) void OBR.broadcast.sendMessage(CHANNEL, { roll: h.roll, key: h.key }, { destination: 'ALL' });
    status.connected = true;
    void tell({ to: 'panel', status });
  };

  await hear<ToKeeper>('keeper', (m) => {
    if ('heard' in m) return onHeard!(m.heard, 'panel');
    if (m.ask === 'clear') { cleared = log; log = []; save(); }
    if (m.ask === 'undo' && cleared) { log = [...cleared, ...log].slice(-KEEP); cleared = null; save(); }
    void tell({ to: 'panel', status });
    sendLog();
  });
  early.splice(0).forEach((h) => onHeard!(h, 'keeper'));
  // The panel may have asked before we were listening
  void tell({ to: 'panel', status });
  sendLog();
});
