// Stands in for the Owl20 browser extension: passes Beyond20's page events into frames whose address has "owl20" or "localhost".
// Set BRIDGE=/path/to/owl20/content.js to run the tests with the real one instead.
const seen = new Set();
let settings = null;
const send = (f, type, data) => f.contentWindow?.postMessage({ type, data }, '*');
const add = (f) => { if (/owl20|localhost/.test(f.src) && !seen.has(f)) { seen.add(f); if (settings) f.addEventListener('load', () => send(f, 'Beyond20_Loaded', settings)); } };
document.addEventListener('Beyond20_RenderedRoll', (e) => seen.forEach((f) => send(f, 'Beyond20_Roll', e.detail[0])));
for (const name of ['Loaded', 'NewSettings']) document.addEventListener('Beyond20_' + name, (e) => { settings = e.detail[0]; seen.forEach((f) => send(f, 'Beyond20_Loaded', settings)); });
new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.tagName === 'IFRAME' && add(n)))).observe(document.body, { childList: true, subtree: true });
