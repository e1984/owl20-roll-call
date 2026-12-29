import { X } from 'lucide-react';
import type { Notice } from '../bridge';

const WORDS: Record<Notice, [string, string]> = {
  'stays-home': ['Your rolls aren’t leaving D&D Beyond', 'Beyond20 is set to show rolls only there. In its menu, change “Select the VTT tab” to send rolls to all VTT tabs.'],
  whisper: ['Your rolls are whispered', 'Beyond20 is set to whisper everything, so only you and the GM see your rolls here.'],
  'digital-dice': ['D&D Beyond’s digital dice are on', 'Rolls arrive once the dice stop. If any go missing or show up twice, turn digital dice off in Beyond20.'],
  discord: ['Rolls also go to Discord', 'Beyond20 posts them to your Discord channel as well as here.'],
};

export function StatusDrawer({ connected, notices, onDismiss, onClose }: { connected: boolean; notices: Notice[]; onDismiss: (n: Notice) => void; onClose: () => void }) {
  return (
    <section aria-label="Connection" className="max-h-[70%] shrink-0 space-y-2 overflow-y-auto border-b border-line bg-card px-3 py-2.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`font-semibold ${connected ? 'text-good' : ''}`}>{connected ? 'Beyond20 is connected' : 'Not hearing from Beyond20 yet'}</h2>
        <button type="button" className="link-btn" onClick={onClose}>Done</button>
      </div>
      {!connected && (
        <>
          <p className="text-muted">You’ll see everyone’s rolls either way. To send your own:</p>
          <ol className="list-decimal space-y-1 pl-4 text-muted">
            <li>Install the <strong className="text-ink">Beyond20</strong> and <strong className="text-ink">Owl20</strong> browser extensions.</li>
            <li>In Beyond20’s options, add <code className="font-num text-ink select-all">https://www.owlbear.rodeo/*</code> to the custom domains.</li>
            <li>Reload this page and your character sheet.</li>
          </ol>
          <a className="link-btn inline-block" href="https://owl20.uberdragon.org/player-setup.html" target="_blank" rel="noreferrer">Full setup guide</a>
        </>
      )}
      {connected && <p className="text-muted">Leveled up, or is your subclass missing? Reload your character sheet, then open its Features &amp; Traits tab once.</p>}
      {notices.map((n) => (
        <div key={n} className="tone flex items-start gap-2 rounded-lg border p-2" style={{ '--tone': n === 'stays-home' ? 'var(--bad)' : 'var(--secret)' } as React.CSSProperties}>
          <div className="flex-1"><p className="font-semibold">{WORDS[n][0]}</p><p className="mt-0.5 text-ink">{WORDS[n][1]}</p></div>
          <button type="button" className="rounded p-0.5" aria-label={`Dismiss: ${WORDS[n][0]}`} onClick={() => onDismiss(n)}><X size={12} /></button>
        </div>
      ))}
    </section>
  );
}
