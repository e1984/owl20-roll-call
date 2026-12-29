import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Set BASE_PATH when hosting under a sub-path, e.g. BASE_PATH=/owl20-roll-call/ for GitHub Pages.
const base = process.env.BASE_PATH ?? '/';
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'";
let outDir = 'dist';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }] },
    },
    {
      name: 'finish-manifest',
      apply: 'build',
      configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
      closeBundle() {
        const file = resolve(outDir, 'manifest.json');
        if (!existsSync(file)) return;
        const m = JSON.parse(readFileSync(file, 'utf8'));
        const at = (p: string) => base + p.replace(/^\//, '');
        // The finished icons replace the stand-in as soon as they are in art/
        const icon = (name: string) => {
          const found = ['svg', 'png'].map((e) => `${name}.${e}`).find((f) => existsSync(resolve(__dirname, 'art', f)));
          if (!found) return at('icon.svg');
          copyFileSync(resolve(__dirname, 'art', found), resolve(outDir, `art-${found}`));
          return at(`art-${found}`);
        };
        m.icon = icon('logo');
        m.action.icon = icon('toolbar');
        m.background_url = at(m.background_url);
        m.action.popover = at(m.action.popover);
        writeFileSync(file, JSON.stringify(m, null, 2));
      },
    },
  ],
  // Owlbear Rodeo loads the extension from another origin.
  server: { cors: true },
  preview: { cors: true },
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), background: resolve(__dirname, 'background.html') } } },
  test: { include: ['test/**/*.test.ts'] },
});
