import type { Kind } from './rolls';

/** Whatever pictures are in art/ when the site is built. Anything missing falls back to plain text or a stock icon. */
const files = import.meta.glob<string>(['../art/**/*.{svg,png,webp}', '!../art/{thumbnail,toolbar}.*'], { eager: true, query: '?url', import: 'default' });
const find = (name: string): string | undefined => ['svg', 'webp', 'png'].map((e) => files[`../art/${name}.${e}`]).find(Boolean);

export const art = { logo: find('logo'), empty: find('empty'), crit: find('crit'), fumble: find('fumble'), headerDark: find('header-dark'), headerLight: find('header-light') };
export const kindArt = (kind: Kind) => find(`kinds/${kind}`);
