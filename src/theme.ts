import OBR, { type Theme } from '@owlbear-rodeo/sdk';

/** Hands Owlbear's own colors to art/skin.css, so the panel matches the room in dark and light */
export function followTheme() {
  const apply = (t: Theme) => {
    const root = document.documentElement;
    root.dataset.mode = t.mode === 'LIGHT' ? 'light' : 'dark';
    const set = { 'owlbear-paper': t.background.paper, 'owlbear-text': t.text.primary, 'owlbear-muted': t.text.secondary, 'owlbear-accent': t.mode === 'LIGHT' ? t.primary.dark : t.primary.main };
    for (const [k, v] of Object.entries(set)) root.style.setProperty(`--${k}`, v);
  };
  void OBR.theme.getTheme().then(apply);
  OBR.theme.onChange(apply);
}
