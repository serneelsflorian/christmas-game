// F23: the folding guide of the printed card (/admin/folding): six steps drawn as SVG with an example card, in mm of
// the real sheet. The two small pictures come from design/print/ (GUIDE_PICTURES), the rest is drawn here.
import { cardQr } from './printCard.ts';

/** Files the guide shows, served under /admin/print/ behind the login. */
export const GUIDE_PICTURES: Readonly<Record<string, string>> = { 'guide-front.jpg': 'image/jpeg', 'gift.png': 'image/png' };

const PAPER = 'fill="#fff" stroke="#b9b2a8" stroke-width=".8"';
const FOLD = 'stroke="#a8201a" stroke-width="2" stroke-dasharray="7 4" fill="none"';
const ARROW = 'stroke="#a8201a" stroke-width="4" fill="none" stroke-linecap="round"';
const SERIF = 'font-family="Georgia, serif" font-weight="600" fill="#17513b"';
const SANS = 'font-family="system-ui, sans-serif" font-size="5.2" fill="#3b2618"';

function defs(): string {
  const { modules, runs } = cardQr('https://example.org/');
  const qr = runs.map(([x, y, n]) => `M${x + 4} ${y + 4}h${n}v1h-${n}z`).join('');
  const lines = (at: readonly [number, string][]) => at.map(([y, t]) => `<text x="13" y="${y}">${t}</text>`).join('');
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<rect id="fg-paper" width="105" height="148.5" ${PAPER}/>
<g id="fg-front"><image x="8" y="8" width="89" height="98" href="/admin/print/guide-front.jpg"/>
<g ${SERIF} font-size="8.6" text-anchor="middle"><text x="52.5" y="123">Vrolijk kerstfeest,</text><text x="52.5" y="133.5">Anna!</text></g></g>
<g id="fg-back"><image x="43.6" y="118.5" width="17.9" height="17" href="/admin/print/gift.png"/></g>
<g id="fg-left"><g ${SANS}>${lines([
    [30, 'Het feest is voorbij en de'],
    [38, 'woonkamer is een rommeltje.'],
    [50, 'Ruim jij alles op? Dan staat je'],
    [58, 'cadeautje klaar onder de boom.'],
    [121, 'Tot snel!'],
  ])}</g><text x="13" y="129" ${SERIF} font-size="6">Florian</text></g>
<g id="fg-right"><g ${SERIF} font-size="6.2">${lines([
    [29, 'Scan de QR-code voor je'],
    [37, 'cadeautje!'],
  ])}</g>
<rect x="13" y="57.5" width="72" height="72" rx="2.5" fill="#fff" stroke="#d9cdbb" stroke-width=".6"/><svg x="13" y="57.5" width="72" height="72" viewBox="0 0 ${modules + 8} ${modules + 8}"><path d="${qr}"/></svg></g>
<g id="fg-top"><use href="#fg-right" transform="rotate(180 52.5 74.25)"/><use href="#fg-left" transform="translate(105) rotate(180 52.5 74.25)"/></g>
<g id="fg-spread"><use href="#fg-paper"/><use href="#fg-paper" x="105"/></g>
<g id="fg-bottom"><use href="#fg-spread"/><use href="#fg-back"/><use href="#fg-front" x="105"/></g>
<marker id="fg-head" viewBox="0 0 10 10" refX="4" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0l10 5-10 5z" fill="#a8201a"/></marker>
</defs></svg>`;
}

const STEPS: readonly { title: string; text: string; art: string }[] = [
  {
    title: 'Lay the sheet down',
    text: 'The print faces you, the picture is at the bottom right.',
    art: `<use href="#fg-spread"/><use href="#fg-top"/><use href="#fg-bottom" y="148.5"/><path d="M-14 148.5h238" ${FOLD}/>`,
  },
  {
    title: 'Fold the top half backwards',
    text: 'Away from you, along the middle. The print stays on the outside.',
    art: `<path d="M0 148.5L16 84H194L210 148.5zM105 84v64.5" ${PAPER}/><use href="#fg-top" transform="translate(16 84) scale(.8476 .434)"/>
<path d="M0 148.5L16 84H194L210 148.5z" fill="#3b2618" fill-opacity=".16"/><use href="#fg-bottom" y="148.5"/><path d="M-14 148.5h238" ${FOLD}/>
<path d="M196 36C222 48 228 74 213 100" ${ARROW} marker-end="url(#fg-head)"/>`,
  },
  {
    title: 'You now have this',
    text: 'Half the size: the present on the left, the picture on the right.',
    art: `<use href="#fg-bottom" y="74"/><path d="M105 60v177" ${FOLD}/>`,
  },
  {
    title: 'Fold the left half backwards',
    text: 'Away from you again, behind the picture.',
    art: `<path d="M105 74L58 86V211L105 222.5z" ${PAPER}/><use href="#fg-back" transform="translate(58 86) scale(.4476 .8418)"/>
<path d="M105 74L58 86V211L105 222.5z" fill="#3b2618" fill-opacity=".16"/><use href="#fg-paper" x="105" y="74"/><use href="#fg-front" x="105" y="74"/><path d="M105 60v177" ${FOLD}/>
<path d="M34 232C44 254 72 260 90 243" ${ARROW} marker-end="url(#fg-head)"/>`,
  },
  {
    title: 'Done: the front',
    text: 'The fold is on the left, like a book.',
    art: '<use href="#fg-paper" x="52.5" y="74"/><use href="#fg-front" x="52.5" y="74"/><path d="M52.5 74v148.5" stroke="#8d8478" stroke-width="2.4"/>',
  },
  {
    title: 'Open it',
    text: 'The message is on the left, the QR code on the right.',
    art: '<use href="#fg-spread" y="74"/><use href="#fg-left" y="74"/><use href="#fg-right" x="105" y="74"/>',
  },
];

/** The body of the guide page: how to print, and the six steps. */
export function foldingGuide(): string {
  const steps = STEPS.map(
    ({ title, text, art }, i) => `<li><h2><b>${i + 1}</b> ${title}</h2><p>${text}</p>
<svg viewBox="-16 -4 242 305" role="img" aria-label="Step ${i + 1}: ${title}">${art}</svg></li>`,
  ).join('\n');
  return `<style>
  .fold { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
  .fold li { background: #f7f5f1; border-radius: 8px; padding: .75rem 1rem 1rem; }
  .fold h2 { font-size: 1.05rem; margin: 0; }
  .fold h2 b { display: inline-block; width: 1.6em; line-height: 1.6; text-align: center; color: #fff; background: #17513b; border-radius: 4px; }
  .fold p { margin: .4rem 0 .6rem; min-height: 2.8em; }
  .fold svg { display: block; width: 100%; height: auto; }
</style>
${defs()}
<p class="notice">Print at <strong>100 %</strong> ("actual size", not "fit to page"), <strong>one-sided</strong>, on <strong>A4</strong>,
portrait and in colour. Each page is one card. Print one page first and scan its QR code with a phone.</p>
<ol class="fold">
${steps}
</ol>`;
}
