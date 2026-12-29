import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Entry } from '../rolls';
import { describe, fitHeading, initials, type Who } from '../who';

const pen = document.createElement('canvas').getContext('2d');
/** Rounded up a little, since browsers place letters slightly differently on screen */
const measure = (el: Element | null) => (text: string) => { if (!pen || !el) return 0; pen.font = getComputedStyle(el).font; return pen.measureText(text).width * 1.02 + 1; };
const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const GAP = 6;

export function GroupHeading({ roll, who }: { roll: Entry; who?: Who }) {
  const box = useRef<HTMLSpanElement>(null), nameEl = useRef<HTMLSpanElement>(null), detailsEl = useRef<HTMLSpanElement>(null);
  const player = roll.player === roll.character ? '' : roll.player;
  const lines = who ? describe(who) : [player];
  const [shown, setShown] = useState({ name: roll.character, details: lines[0] });
  const key = [roll.character, ...lines].join('|');
  const fit = () => {
    const wide = measure(detailsEl.current);
    setShown(fitHeading(roll.character, lines, box.current!.clientWidth, { name: measure(nameEl.current), details: (s) => wide(s) + GAP }));
  };
  const latest = useRef(fit);
  latest.current = fit;
  useLayoutEffect(fit, [key]);
  useEffect(() => {
    const again = new ResizeObserver(() => latest.current());
    again.observe(box.current!);
    void document.fonts.ready.then(() => box.current && latest.current());
    return () => again.disconnect();
  }, []);

  return (
    <h2 className="flex items-center gap-1.5 border-b border-line px-1.5 pt-0.5 pb-1">
      <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-md bg-paper text-[9px] font-bold" style={{ boxShadow: `inset 0 0 0 1.5px ${roll.color}` }}>{initials(roll.character)}</span>
      <span ref={box} className="flex min-w-0 flex-1 items-baseline gap-1.5" title={[roll.character, who && lines[0], player && `Player: ${player}`].filter(Boolean).join('\n')}>
        <span ref={nameEl} className="min-w-6 truncate font-semibold">{shown.name}</span>
        <span ref={detailsEl} className="min-w-0 truncate text-[10px] font-normal text-muted">{shown.details}</span>
      </span>
      {roll.whisper && <span className="tone shrink-0 rounded border px-1 text-[9px] font-semibold" style={{ '--tone': 'var(--secret)' } as CSSProperties} title="Whispered: only the roller and the GM see this">Whisper</span>}
      <time className="shrink-0 font-num text-[10px] text-muted">{clock(roll.at)}</time>
    </h2>
  );
}
