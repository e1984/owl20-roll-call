import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './index.css';
import OBR from '@owlbear-rodeo/sdk';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { listenToBridge, type Heard } from './bridge';
import { NAME } from './env';
import { hear, tell, type ToPanel } from './link';
import { followTheme } from './theme';

const root = createRoot(document.getElementById('root')!);
if (OBR.isAvailable) {
  // The browser extension may only find one of our two pages, so both listen and the hidden one sorts out doubles
  let ready = false;
  const early: Heard[] = [];
  const pass = (heard: Heard) => void tell({ to: 'keeper', heard });
  listenToBridge((h) => (ready ? pass(h) : early.push(h)));
  OBR.onReady(() => {
    // Hold what we hear until the hidden page has shown it's there to take it
    void hear<ToPanel>('panel', () => { ready = true; early.splice(0).forEach(pass); });
    followTheme();
    root.render(<App />);
  });
} else root.render(<p className="p-4 text-sm">{NAME} runs inside Owlbear Rodeo. Add it there with this site's manifest.json link.</p>);
