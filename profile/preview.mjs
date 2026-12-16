// Aperçu autonome : profile/preview.html, clair et sombre, à la largeur du README GitHub
import { readFile, writeFile } from 'node:fs/promises';
const at = (p) => new URL(p, import.meta.url);
const md = (await readFile(at('../README.md'), 'utf8')).replace(/\.svg\?v=\w+/g, '.svg').replace(/<!--.*?-->\n/, '');
async function mode(m) {
  let out = md.replace(/<picture><source[^>]*>(<img[^>]*>)<\/picture>/g, '$1');
  for (const [, n] of out.matchAll(/src="profile\/cards\/([^"]+)-light\.svg"/g)) {
    const b = (await readFile(at(`./cards/${n}-${m}.svg`))).toString('base64');
    out = out.replace(`profile/cards/${n}-light.svg`, `data:image/svg+xml;base64,${b}`);
  }
  return `<div class="page ${m}" id="${m}"><main>${out}</main></div>`;
}
await writeFile(at('./preview.html'), `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Aperçu du README GitHub</title>
<style>body{margin:0;font:16px system-ui}nav{position:fixed;right:16px;top:16px;z-index:1}button{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #8888;background:#e1141a;color:#fff;cursor:pointer}.page{min-height:100vh;padding:24px 12px}.dark{background:#0d1117}.light{background:#fff;display:none}body.l .light{display:block}body.l .dark{display:none}main{max-width:846px;margin:auto}p{margin:0 0 16px}img{max-width:100%;vertical-align:middle}</style>
<nav><button onclick="document.body.classList.toggle('l')">Clair / sombre</button></nav>${await mode('dark')}${await mode('light')}</html>`);
console.log('profile/preview.html');
