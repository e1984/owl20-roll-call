/**
 * The same roll can arrive more than once: both of our pages hear the browser extension, and someone with the room open in two tabs sends everything twice.
 * A repeat from a different source is a twin. A repeat from the same source is a real second roll that happened to match.
 */
export class Twins {
  private seen: { key: string; at: number; from: Set<string> }[] = [];
  constructor(private within = 5000) {}
  isNew(key: string, source: string, now = Date.now()): boolean {
    this.seen = this.seen.filter((s) => now - s.at < this.within);
    const twin = this.seen.find((s) => s.key === key && !s.from.has(source));
    if (twin) { twin.from.add(source); return false; }
    this.seen.push({ key, at: now, from: new Set([source]) });
    return true;
  }
}

/** A short fingerprint (FNV-1a, run twice with different seeds) */
export function fingerprint(text: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
