/* TIB Design Language — renderer.
   All copy, colours and images come from content.json (or a CMS endpoint returning the same shape).
   Set window.TIB_CONTENT_URL to point at your CMS; otherwise content.json, then the embedded copy, is used. */
(function () {
  const SVG = window.TIB_SVG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const AR = /[؀-ۿ]/;
  const txt = s => esc(s).replace(/\[([^\]]+)\]\((#[\w-]+|https?:\/\/[^\s)]+)\)/g, '<a href="$2" style="text-decoration:underline">$1</a>').replace(/&lt;ar&gt;(.*?)&lt;\/ar&gt;/g, '<span class="ar">$1</span>').replace(/([\w.+-]+@[\w-]+\.[\w.]+\w)/g, '<a href="mailto:$1" style="text-decoration:underline">$1</a>');
  const fontVar = { readex: 'var(--f-text)', markazi: 'var(--f-ar)', marcellus: 'var(--f-display)', 'marcellus-sc': 'var(--f-display);text-transform:uppercase' };

  // colour maths
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = h => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = rgb(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const ink = h => lum(h) > 0.28 ? '#021208' : '#F2EEE8';
  const cmyk = h => { const [r, g, b] = rgb(h).map(v => v / 255); const k = 1 - Math.max(r, g, b); if (k >= 1) return '0 0 0 100'; const q = v => Math.round((1 - v - k) / (1 - k) * 100); return `${q(r)} ${q(g)} ${q(b)} ${Math.round(k * 100)}`; };

  const svg = (name, color, height, extra = '') => {
    const s = SVG[name]; if (!s) return '';
    return s.replace('<svg ', `<svg style="height:${height}px;width:auto;color:${color};${extra}" aria-hidden="true" `);
  };
  const bgToggle = b => b.toggle ? `<div class="content bg-toggle" role="group" aria-label="Background"><button type="button" aria-pressed="false" data-bg="dark">On Deep Green</button><button type="button" aria-pressed="true" data-bg="light">On Craft</button></div>` : '';
  const icon = (name, h, value) => {
    if (name === 'linear-progress') {
      const w = h * 4.3, v = value ?? 63;
      return `<svg viewBox="0 0 225 53" style="height:${h}px;width:${w}px" aria-hidden="true"><text x="225" y="36" text-anchor="end" font-size="30" class="pct">${v}%</text><path d="M0 51H225" stroke="var(--icon-line)" stroke-width="1"/><path d="M0 51H${(225 * v / 100).toFixed(1)}" stroke="var(--icon-line)" stroke-width="4"/></svg>`;
    }
    if (name === 'radial-progress') {
      const v = value ?? 92; let d = '';
      for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2 - Math.PI / 2; const c = Math.cos(a), s = Math.sin(a); d += `M${114.5 + c * 60} ${114.5 + s * 60}L${114.5 + c * 112.5} ${114.5 + s * 112.5}`; }
      return `<svg viewBox="0 0 229 229" style="height:${h}px;width:${h}px" aria-hidden="true"><path d="${d}" stroke="var(--icon-line)" stroke-width=".92"/><text x="114.5" y="127" text-anchor="middle" font-size="36" class="pct">${v}%</text></svg>`;
    }
    return svg('icon-' + name, 'currentColor', h);
  };

  // ---------- blocks
  const head = b => `${b.heading ? `<h2 id="${b.id}">${esc(b.heading)}${tag(b.tag)}</h2>` : (b.id ? `<span id="${b.id}"></span>` : '')}${b.body ? b.body.split('\n\n').map(p => `<p class="body">${txt(p)}</p>`).join('') : ''}`;
  const tag = t => t === 'external' || t === 'internal' ? `<span class="tag ${t}">${t === 'external' ? 'External' : 'Internal'}</span>` : '';
  const copyExt = (t, s) => t === 'external' ? `<button type="button" class="cb-btn" data-copy="${esc(s)}">Copy</button>` : '';
  const cap = (s, cls = '') => s ? `<p class="cap ${cls}">${txt(s)}</p>` : '';
  const copyBtn = h => `<button type="button" class="hex-copy" data-copy="${esc(h)}" aria-label="Copy ${esc(h)}">${esc(h)}</button>`;
  const verdict = (ok, label) => `<div class="verdict ${ok ? 'do' : 'dont'}"></div><p class="cap">${ok ? 'Do' : 'Don’t'} · ${esc(label)}</p>`;

  const B = {
    text: b => head(b),
    legend: b => `<div class="legend" role="note" aria-label="Key">${b.items.map(i => `<p>${tag(i.tag)}<span>${txt(i.body)}</span></p>`).join('')}</div>`,
    'line-card': b => head(b) + `<div class="content"><div class="card linecard"><p class="lc-line">${esc(b.text)}</p>${b.note ? `<p class="t2">${esc(b.note)}</p>` : ''}</div></div>`,
    resources: b => `<h3 id="${b.id}">${esc(b.heading)}</h3><p class="t2" style="margin-top:8px">${txt(b.body)}</p>`,
    link: b => `<a id="${b.id}" class="anchors" style="display:inline-block;margin:0" href="${esc(b.href)}"><span style="display:block;padding:8px 16px;font-weight:500">${esc(b.label)}  →</span></a>`,

    'specimen-columns': b => head(b) + `<div class="content cols c${Math.min(b.columns.length, 4)}">${b.columns.map(c => `<div class="spec-col ${c.dir === 'rtl' ? 'rtl' : ''}"><h3>${esc(c.family)}</h3><p class="cap role">${esc(c.role)}</p>${c.items.map(i => `<div class="row" ${c.dir ? 'dir="rtl"' : ''} style="font-family:${fontVar[c.font]};font-weight:${i.weight || 400};${c.font === 'marcellus-sc' ? 'letter-spacing:.06em' : ''}">${esc(i.text)}</div>`).join('')}</div>`).join('')}</div>`,

    'type-tester': b => head(b) + `<div class="content tester" data-tester>
      <div class="controls">
        <select data-k="family"><option value="var(--f-text)">Readex Pro</option><option value="var(--f-display)">Marcellus</option></select>
        <span class="t2">Weight</span><input type="range" min="200" max="700" step="100" value="400" data-k="weight"><b data-out class="t-out">Regular · 400</b>
        <span class="t2">Size</span><input type="number" value="64" min="16" max="160" data-k="size">
        <div class="seg"><button class="on" data-script="lat">Latin</button><button data-script="ar" class="ar">العربية</button></div>
      </div>
      <div class="sample" contenteditable="true" spellcheck="false"><div class="lat">${esc(b.latin)}</div><div class="ar" dir="rtl">${esc(b.arabic)}</div><div class="pg">${esc(b.pangram)}</div></div>
    </div><p class="cap" data-tcap aria-live="polite"></p>`,

    'feature-cards': b => head(b) + `<div class="content cols c4">${b.items.map(i => `<div class="fcard"><div class="box" style="font-family:${fontVar[i.font]};font-weight:${i.weight || 400};${i.font === 'marcellus-sc' ? 'letter-spacing:.08em' : ''}">${txt(i.sample)}</div><h3>${esc(i.title)}</h3><p>${esc(i.body)}</p></div>`).join('')}</div>`,

    lists: b => head(b) + `<div class="content cols c4">${b.columns.map(c => `<div class="rule"><h3>${esc(c.title)}</h3>${c.items.map(i => `<p class="t2">${esc(i)}</p>`).join('')}</div>`).join('')}</div>`,

    buttons: b => head(b) + `<div class="content btns">${b.items.map(i => `<a class="btn" href="${esc(i.href)}" target="_blank" rel="noopener"><span>${esc(i.label)}</span><span>→</span></a>`).join('')}</div>`,

    rules: b => head(b) + `<div class="content cols c3" style="row-gap:64px">${b.items.map((i, n) => `<div>${b.numbered ? `<div aria-hidden="true" style="font:400 80px/80px var(--f-display);color:var(--gold);margin-bottom:32px">0${n + 1}</div>` : ''}<div class="rule"><h3>${esc(i.title)}${tag(i.tag)}</h3><p>${txt(i.body)}</p></div></div>`).join('')}</div>`,

    'type-scale': b => `<table class="scale"><tr><th>Token</th><th>Size / line height</th><th>Family</th><th>Example</th></tr>${b.rows.map(r => `<tr><td class="tk">${esc(r.token)}</td><td class="t2">${esc(r.spec)}</td><td class="t2">${esc(r.family)}</td><td style="font:400 ${r.size}px/${r.lh}px ${fontVar[r.font]};${r.tracking ? `letter-spacing:${r.tracking}em` : ''}">${esc(r.sample || 'Trade. Invest. Build.')}</td></tr>`).join('')}</table>${b.note ? `<p class="t2" style="margin-top:24px;font-size:14px">${esc(b.note)}</p>` : ''}`,

    theory: b => head(b) + `<div class="content">${b.items.map(i => `<div class="theory-row"><div class="img" style="background-image:url('${esc(i.image)}')" role="img" aria-label="${esc(i.title)}"></div><div class="txt"><h3>${esc(i.title)}</h3><p>${esc(i.body)}</p><div class="chips">${(i.chips || []).map(c => `<span class="chip"><i style="background:${c.hex}"></i>${esc(c.label)}  ${c.hex}</span>`).join('')}</div></div></div>`).join('')}</div>`,

    'palette-grid': b => {
      const st = b.steps || [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      const cols = [['Core', b.core], ...Object.entries(b.families).map(([n, a]) => [(b.headers || {})[n] || n, a.map((h, i) => [`${n} ${st[i]}`, h])])];
      return head(b) + `<div class="content palette2" style="grid-template-columns:304fr repeat(${cols.length - 1},240fr)">${cols.map(([n, items]) => `<div class="pcol"><div class="ph">${esc(n)}</div><div class="pcells">${items.map(([nm, h]) => `<div class="cell" style="background:${h};color:${ink(h)}"><span>${esc(nm)}</span><span>${h}</span></div>`).join('')}</div></div>`).join('')}</div>${cap(b.caption, 'mt')}`;
    },

    'core-mosaic': b => head(b) + `<div class="content mosaic">${b.cells.map(c => `<div class="mc" style="background:${c.hex};color:${ink(c.hex)};grid-column:${c.col};grid-row:${c.row}"><span>${esc(c.name)}</span>${c.hideHex ? '' : `<span class="mh">${esc(c.hex)}</span>`}</div>`).join('')}</div>${cap(b.caption, 'mt')}`,
    'field-cards': b => head(b) + `<div class="content cols fields">${b.items.map(i => `<div><div class="fsw" style="background:${i.hex};color:${ink(i.hex)}"><span>${esc(i.name)}</span></div><h3>${esc(i.title)}</h3><p class="t2">${esc(i.body)}</p></div>`).join('')}</div>`,
    'spec-tables': (b, ctx) => {
      const fam = ctx.families || {};
      return head(b) + `<div class="content cols c2">${b.families.map(n => `<table><tr><th></th><th>Name</th><th>HEX</th><th>RGB</th><th>CMYK</th></tr>${(fam[n] || []).map((h, i) => `<tr><td style="width:64px"><span class="sw lg" style="background:${h}"></span></td><td>${n} ${ctx.steps[i]}</td><td>${h}</td><td>${rgb(h).join(' ')}</td><td>${cmyk(h)}</td></tr>`).join('')}</table>`).join('')}</div>${cap(b.caption)}`;
    },

    // ---------- Color page (rebuilt)
    'color-hierarchy': b => {
      const sw = (i, cls) => `<div class="ch-sw ${cls}" style="background:${i.hex};color:${ink(i.hex)}"><span class="ch-n">${esc(i.name)}</span>${copyBtn(i.hex)}</div>`;
      const row = (items, cls) => `<div class="ch-strip ${cls}">${items.map(i => `<div class="ch-item" style="flex:${i.weight || 1}">${sw(i, cls)}<p class="ch-role">${esc(i.role)}</p><p class="t2">${esc(i.use)}</p></div>`).join('')}</div>`;
      const p = b.primary, x = b.extended;
      return head(b) + `<div class="content ch">
        <div class="ch-primary" style="background:${p.hex};color:${ink(p.hex)}"><span class="ch-tag">${esc(p.tag)}</span><span class="ch-big">${esc(p.name)}</span>${copyBtn(p.hex)}${svg('symbol', '#886835', 72, 'position:absolute;right:48px;bottom:48px')}</div>
        <div class="grid ch-pnote"><p class="ch-role" style="grid-column:1/span 5">${esc(p.role)}</p><p class="t2" style="grid-column:7/span 9">${esc(p.use)}</p></div>
        ${b.groups.map(g => `<h3 class="sub-h">${esc(g.heading)}</h3><p class="body">${esc(g.body)}</p>${row(g.items, g.size || '')}`).join('')}
        <h3 class="sub-h">${esc(x.heading)}</h3><p class="body">${esc(x.body)}</p>
        <div class="ch-fams">${Object.entries(x.families).map(([n, a]) => `<div><div class="ch-fam">${a.map(h => `<i style="background:${h}"></i>`).join('')}</div><p class="cap">${esc(n)} 10–100</p></div>`).join('')}</div>
        <p style="margin-top:24px">${x.linkPage ? `<a class="ch-link" href="#${esc(x.linkPage.replace(/\//g, '-'))}">${esc(x.link)}  →</a>` : `<a class="ch-link" href="#" data-s="${esc(x.linkTo)}">${esc(x.link)}  ↓</a>`}</p></div>`;
    },

    'color-combos': b => head(b) + `<div class="content combos">${b.items.map(i => {
      const r = ratio(i.bg, i.fg), ar = i.accent ? ratio(i.bg, i.accent) : 0;
      const labelColor = ar >= 4.5 ? i.accent : i.fg;
      return `<figure class="combo"><div class="mini" style="background:${i.bg};color:${i.fg}">
        ${i.symbol ? `<span class="m-sym">${svg('symbol', i.symbolColor || i.accent || i.fg, 26)}</span>` : '<span class="m-sym"></span>'}
        <div class="m-body">${i.figure ? `<div class="m-fig" style="color:${i.accent}">${esc(i.figure)}</div>` : ''}<p class="m-title ${i.figure ? 'small' : ''}">${esc(i.title)}</p></div>
        ${i.label ? `<p class="m-label" style="color:${labelColor}">${esc(i.label)}</p>` : '<span></span>'}
      </div><figcaption><h3>${esc(i.name)}</h3><dl class="m-spec">
        <div><dt>Background</dt><dd><i style="background:${i.bg}"></i>${esc(i.bgName)}</dd></div>
        <div><dt>Text</dt><dd><i style="background:${i.fg}"></i>${esc(i.fgName)} · ${r.toFixed(1)}:1</dd></div>
        ${i.accent ? `<div><dt>Accent</dt><dd><i style="background:${i.accent}"></i>${esc(i.accentName)} · ${ar.toFixed(1)}:1</dd></div>` : ''}
      </dl></figcaption></figure>`;
    }).join('')}</div>${cap(b.caption, 'mt')}`,

    principles: b => {
      const demo = {
        light: `<div class="pd" style="display:flex"><i style="flex:3;background:#F0EBE3"></i><i style="flex:2;background:#F6F5F3"></i><i style="flex:1.4;background:#C5DACD"></i></div>`,
        anchor: `<div class="pd" style="background:#021208;display:flex;align-items:center;justify-content:center">${svg('lockup', '#F0EBE3', 44)}</div>`,
        restraint: `<div class="pd pd-type" style="background:#C5DACD;color:#021208"><span>Trade. Invest. Build.</span></div>`,
        gold: `<div class="pd pd-type" style="background:#021208;color:#F0EBE3"><span class="pd-fig" style="color:#C7AA7E">0%</span><span class="pd-sm">commission on US stock and ETF trades</span></div>`,
        field: `<div class="pd pd-type" style="background:#021208;color:#F0EBE3"><span class="pd-fig" style="color:#C7AA7E">4.25%</span><span class="pd-sm" style="border-top:1px solid #C7AA7E;padding-top:10px">Gold marks the figure. The field stays Deep Green.</span></div>`,
        clarity: `<div class="pd" style="display:flex"><div class="pd-aa" style="background:#F0EBE3;color:#021208">Aa<small>16.2:1 · Pass</small></div><div class="pd-aa" style="background:#F0EBE3;color:#999187">Aa<small style="color:#021208">2.6:1 · Fail</small></div></div>`
      };
      return head(b) + `<div class="content principles">${b.items.map((i, n) => `<div>${demo[i.demo] || ''}<div class="rule" style="margin-top:20px"><h3>0${n + 1}  ${esc(i.title)}</h3><p>${esc(i.body)}</p></div></div>`).join('')}</div>`;
    },

    balance: b => head(b) + `<div class="content bal">${b.segments.map(s => `<div style="flex:${s.weight}"><div class="bal-bar" style="${s.image ? `background:url('${esc(s.image)}') center/cover` : ''}">${(s.parts || []).map(h => `<i style="background:${h}"></i>`).join('')}</div><p class="bal-n"><span>${esc(s.value)}</span></p><p class="ch-role">${esc(s.label)}</p><p class="t2">${esc(s.body)}</p></div>`).join('')}</div>${cap(b.caption, 'mt')}`,

    a11y: b => {
      const grade = r => r >= 4.5 ? ['Text', 'Normal text', 'g-text'] : r >= 3 ? ['Large', 'Large text only', 'g-large'] : ['Deco', 'Not for text', 'g-deco'];
      return head(b) + `<div class="content"><ul class="a11y-key">${[['g-text', 'Normal text', '4.5:1 or more'], ['g-large', 'Large text only', '3:1 to 4.5:1 · 24 px and up, or 19 px bold; also icons and the symbol'], ['g-deco', 'Not for text', 'below 3:1 · never for text or meaning']].map(([c, t, d]) => `<li><span class="gb ${c}">${t}</span><span class="t2">${d}</span></li>`).join('')}</ul>
        <div class="a11y">${b.groups.map(g => `<div><h3>On ${esc(g.name)}</h3><table>${g.rows.map(([n, h]) => { const r = ratio(g.bg, h), [, t, c] = grade(r); return `<tr><td><span class="aa" style="background:${g.bg};color:${h}">Aa</span></td><td>${esc(n)}</td><td class="t2">${r.toFixed(1)}:1</td><td><span class="gb ${c}">${t}</span></td></tr>`; }).join('')}</table></div>`).join('')}</div>
        <h3 class="sub-h">${esc(b.blindnessHeading)}</h3><p class="body">${esc(b.blindness)}</p><div class="chips" style="margin-top:24px">${b.chips.map(c => `<span class="chip" style="background:#021208;color:${c.color};padding:8px 16px;border-radius:12px">${esc(c.text)}</span>`).join(' ')}</div></div>`;
    },

    'color-specs': b => {
      const t = rows => `<table class="specs"><tr><th></th><th>Name</th><th>HEX</th><th>RGB</th><th>CMYK*</th>${rows.some(r => r[2]) ? '<th>Use</th>' : ''}</tr>${rows.map(([n, h, u]) => `<tr><td style="width:56px"><span class="sw lg" style="background:${h}"></span></td><td>${esc(n)}</td><td>${copyBtn(h)}</td><td class="t2">${rgb(h).join(' ')}</td><td class="t2">${cmyk(h)}</td>${u !== undefined ? `<td class="t2">${esc(u || '')}</td>` : ''}</tr>`).join('')}</table>`;
      const steps = b.steps;
      return head(b) + `<div class="content specs-wrap">
        <h3 class="sub-h" style="margin-top:0">${esc(b.brandHeading)}</h3>${t(b.brand)}
        ${b.sections.map(s => `<details class="disc"><summary><span>${esc(s.heading)}</span><span class="t2">${esc(s.summary)}</span></summary>${s.body ? `<p class="body" style="margin:16px 0 24px">${esc(s.body)}</p>` : ''}${s.families ? `<div class="cols c2">${Object.entries(s.families).map(([n, a]) => t(a.map((h, i) => [`${n} ${steps[i]}`, h]))).join('')}</div>` : t(s.rows)}</details>`).join('')}
        ${cap(b.caption, 'mt')}<p class="t2" style="margin-top:16px">${esc(b.resources)}</p></div>`;
    },

    'proportion-bars': b => head(b) + `<div class="content">${b.bars.map(r => `<div class="bar-row"><div class="meta"><h3>${esc(r.name)}</h3><span class="cap">${esc(r.caption)}</span></div><div class="bar">${r.segments.map(([h, w]) => `<div style="flex:${w};background:${h};"></div>`).join('')}</div></div>`).join('')}</div>
      <h3 class="sub-h">${esc(b.avoidHeading)}</h3><div class="cols c4 avoid">${b.avoid.map(a => `<div><div class="tile" style="background:${a.bg};color:${a.fg}">Aa<small style="color:${ink(a.bg)}">${ratio(a.bg, a.fg).toFixed(1)}:1</small></div>${verdict(false, a.label)}</div>`).join('')}</div>${b.checks ? `<h3 class="sub-h">${esc(b.checksHeading || 'Contrast checks')}</h3><div class="cols c3 avoid">${b.checks.map(a => `<div><div class="tile" style="background:${a.bg};color:${a.fg};">Aa<small style="color:${ink(a.bg)}">${ratio(a.bg, a.fg).toFixed(1)}:1</small></div><div class="verdict ${a.ok ? 'do' : 'dont'}"></div><p class="cap">${esc(a.label)}</p></div>`).join('')}</div>` : ''}`,

    gradient: b => head(b) + `<div class="content grid"><div style="grid-column:1/span 10"><div class="img-tile" style="aspect-ratio:1004/603;background-image:url('${esc(b.image)}')"></div>${cap(b.caption)}</div>
      <div style="grid-column:12/span 5"><div class="gradient-bar" style="background:linear-gradient(90deg,${b.stops.map(s => `${s.hex} ${s.pos}%`).join(',')})"></div>
      <table class="stops" style="margin-top:16px">${b.stops.map(s => `<tr><td style="width:40px"><span class="sw" style="width:20px;height:20px;background:${s.hex}"></span></td><td><b>${s.pos}%</b></td><td class="t2">${esc(s.name)}  ${s.hex}</td></tr>`).join('')}</table>
      ${b.rules.map(r => `<div class="rule" style="margin-top:40px"><h3>${esc(r.title)}</h3><p>${esc(r.body)}</p></div>`).join('')}</div></div>`,

    'token-table': b => head(b) + `<table class="content"><tr><th>Token</th><th>Role</th><th>Dark theme</th><th>Light theme</th></tr>${b.tokens.map(([t, r, d, l]) => `<tr><td><b style="font-weight:500">${esc(t)}</b></td><td class="t2">${esc(r)}</td><td><span class="sw" style="background:${d}"></span>${d}</td><td><span class="sw" style="background:${l}"></span>${l}</td></tr>`).join('')}</table>${cap(b.caption)}`,

    contrast: (b, ctx) => {
      const fam = ctx.families || {};
      const minStep = (a, bg, min) => { const s = a.map((h, i) => [ctx.steps[i], ratio(h, bg)]).filter(([, c]) => c >= min).map(([s]) => s); return s.length ? `step ${Math.min(...s)} and darker` : '—'; };
      const maxStep = (a, bg, min) => { let last = null; for (let i = 0; i < a.length; i++) { if (ratio(a[i], bg) >= min) last = ctx.steps[i]; else break; } return last ? `step ${last} and lighter` : '—'; };
      return head(b) + `<h3 class="sub-h">Contrast ratios</h3><table><tr><th>Family</th><th>On Cream · 4.5:1</th><th>On Cream · 3:1</th><th>On Deep Green · 4.5:1</th><th>On Deep Green · 3:1</th></tr>${Object.entries(fam).map(([n, a]) => `<tr><td>${esc(n)}</td><td>${minStep(a, b.light, 4.5)}</td><td>${minStep(a, b.light, 3)}</td><td>${maxStep(a, b.dark, 4.5)}</td><td>${maxStep(a, b.dark, 3)}</td></tr>`).join('')}</table>
      <h3 class="sub-h">${esc(b.blindnessHeading)}</h3><p class="body">${esc(b.blindness)}</p><div style="display:flex;gap:32px;margin-top:24px">${b.chips.map(c => `<span style="background:#0C2515;border-radius:12px;height:56px;width:256px;display:flex;align-items:center;padding:0 20px;font:600 20px var(--f-text);color:${c.color}">${esc(c.text)}</span>`).join('')}</div><p class="cap" style="margin-top:8px">Do · sign, arrow and colour together</p>`;
    },

    figure: b => head(b) + `<figure class="figure content"><div class="img-tile" style="aspect-ratio:${b.aspect || '16 / 9'};background-image:url('${esc(b.src)}')" role="img" aria-label="${esc(b.alt || b.caption || '')}"></div>${cap(b.caption)}</figure>`,

    'image-grid': b => b.layout === 'row' ? head(b) + `<div class="content" style="display:flex;gap:32px;align-items:flex-start">${b.items.map(i => { const [w, h] = i.aspect.split('/').map(Number); return `<figure class="figure" style="flex:${(w / h).toFixed(3)} 1 0"><div class="img-tile" style="aspect-ratio:${i.aspect};background-image:url('${esc(i.src)}')" role="img" aria-label="${esc(i.caption || '')}"></div>${cap(i.caption)}</figure>`; }).join('')}</div>${cap(b.caption)}` : head(b) + `<div class="content cols ${b.columns === 4 ? 'c4 tight' : b.columns === 3 ? 'c3 tight' : 'c2'}">${b.items.map(i => i.placeholder ? `<figure class="figure"><div class="img-tile ph${i.white ? ' white' : ''}" style="aspect-ratio:${b.aspect || '1003 / 603'}"><p class="ph-t">${esc(i.placeholderTitle || 'Photo to come')}</p>${i.placeholder === true ? '' : `<p class="ph-b">${esc(i.placeholder)}</p>`}</div>${cap(i.caption)}</figure>` : `<figure class="figure"><div class="img-tile" style="aspect-ratio:${b.aspect || '1003 / 603'};background-image:url('${esc(i.src)}');background-position:${i.position || 'center'};${i.zoom ? `background-size:${i.zoom * 100}%` : ''}" role="img" aria-label="${esc(i.caption || b.heading)}"></div>${cap(i.caption)}</figure>`).join('')}</div>${cap(b.caption)}`,

    'photo-cards': b => head(b) + `<div class="content cols c4">${b.items.map(i => `<div><div class="img-tile" style="aspect-ratio:352/400;background-image:url('${esc(i.src)}');background-position:${i.position || 'center'};${i.zoom ? `background-size:${i.zoom * 100}% auto` : ''}"></div><h3 style="margin-top:16px">${esc(i.title)}</h3><p class="t2">${esc(i.body)}</p></div>`).join('')}</div>`,

    'photo-palette': b => head(b) + `<div class="content grid"><div style="grid-column:1/span 7">${b.families.map(f => `<p style="font-size:14px;font-weight:500;margin:0 0 8px">${esc(f.name)}</p><div style="display:flex;margin-bottom:24px">${f.swatches.map((h, i) => `<div title="${f.name} 0${i + 1} · ${h}" style="flex:1;height:72px;background:${h}"></div>`).join('')}</div>`).join('')}${cap(b.caption)}</div><div style="grid-column:9/span 8"><div class="img-tile" style="aspect-ratio:736/440;background-image:url('${esc(b.image)}')"></div></div></div>`,

    'media-text': b => `<div class="grid mtext"><div style="grid-column:1/span 8"><div class="img-tile" style="aspect-ratio:${b.aspect || '4/5'};background-image:url('${esc(b.image)}');background-position:${b.position || 'center'}"></div>${cap(b.caption)}</div><div class="mtext-copy" style="grid-column:10/span 7"><h2>${esc(b.heading)}</h2><p>${esc(b.body)}</p></div></div>`,
    composition: b => `<div class="grid"><div style="grid-column:1/span 8">${head(b)}<div class="content img-tile" style="aspect-ratio:736/560;background-image:url('${esc(b.image)}');background-position:${b.position}">
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,transparent calc(33.33% - .5px),rgba(242,238,232,.5) 0 calc(33.33% + .5px),transparent 0 calc(66.66% - .5px),rgba(242,238,232,.5) 0 calc(66.66% + .5px),transparent 0),linear-gradient(transparent calc(33.33% - .5px),rgba(242,238,232,.5) 0 calc(33.33% + .5px),transparent 0 calc(66.66% - .5px),rgba(242,238,232,.5) 0 calc(66.66% + .5px),transparent 0)"></div></div>${cap(b.caption)}</div>
      <div style="grid-column:9/span 8"><h2>${esc(b.aside.heading)}</h2><p>${esc(b.aside.body)}</p><table style="margin-top:48px">${b.aside.table.map(([a, v]) => `<tr><td style="font-weight:500;width:40%">${esc(a)}</td><td class="t2">${esc(v)}</td></tr>`).join('')}</table></div></div>`,

    'do-dont': b => head(b) + `<div class="content cols c2" style="row-gap:48px">${b.items.map(i => {
      const tint = i.tint === 'cold' ? '<div style="position:absolute;inset:0;background:#2D5B9A;mix-blend-mode:color;opacity:.85"></div>' : i.tint === 'flat' ? '<div style="position:absolute;inset:0;background:#000;opacity:.45"></div>' : '';
      const pos = i.logo ? (i.logo.position === 'bottom-left' ? 'left:48px;bottom:48px' : 'left:50%;top:18%;transform:translateX(-50%)') : '';
      return `<figure><div class="img-tile" style="aspect-ratio:${b.aspect || ('736/' + (i.logo ? 460 : 300))};background-image:url('${esc(i.src)}');background-position:${i.position || 'center'}">${tint}${i.logo ? `<div style="position:absolute;${pos}">${svg('lockup', i.logo.fg, 48)}</div>` : ''}</div>${verdict(i.do, i.caption)}</figure>`;
    }).join('')}</div>`,

    'logo-tiles': b => `${head(b)}${b.subheading ? `<h3 class="sub-h">${esc(b.subheading)}</h3>` : ''}<div class="${b.heading || b.body ? 'content ' : ''}cols c${b.columns}">${b.items.map(i => `<div><div class="ltile ${i.bg === '#F2EEE8' ? 'cl' : ''}" style="height:${b.height}px;background:${i.bg}">${i.src ? `<img src="${esc(i.src)}" alt="${esc(i.alt || i.caption || '')}" style="width:100%;height:100%;object-fit:cover">` : svg(i.logo, i.fg, i.logoHeight || b.logoHeight)}</div>${b.verdict ? verdict(false, i.caption) : cap(i.caption)}</div>`).join('')}</div>`,

    'clear-space': b => head(b) + `<div class="content grid"><div style="grid-column:1/span 10"><h3 style="margin-bottom:16px">Clear space</h3><div class="clear"><div class="box" style="padding:var(--x)">${svg('lockup', '#021208', 0).replace('height:0px', 'height:var(--h)')}
      <span class="x" style="left:0;top:var(--x)">x</span><span class="x" style="right:0;top:var(--x)">x</span><span class="x" style="left:var(--x);top:0">x</span><span class="x" style="left:var(--x);bottom:0">x</span></div></div>${cap(b.caption)}</div>
      <div style="grid-column:12/span 5">${b.side.map(s => `<h3>${esc(s.title)}</h3><p style="margin:8px 0 48px">${esc(s.body)}</p>`).join('')}<h3>${esc(b.tableTitle)}</h3><table style="margin-top:12px">${b.table.map(([a, v]) => `<tr><td>${esc(a)}</td><td style="text-align:right;font-weight:500">${esc(v)}</td></tr>`).join('')}</table>${cap(b.tableCaption)}</div></div>`,

    misuse: b => head(b) + `<div class="content cols c4 misuse" style="row-gap:48px">${b.items.map((i, n) => {
      const dark = n % 2 === 0, bg = i.effect === 'recolour' ? '#5A3560' : dark ? '#021208' : '#ECE5D8', fg = i.effect === 'recolour' ? '#49B974' : dark ? '#D2C5B5' : '#021208';
      let art = svg('lockup', fg, 64);
      if (i.effect === 'stretch') art = svg('lockup', fg, 45, 'transform:scaleX(1.55)');
      if (i.effect === 'rotate') art = svg('lockup', fg, 64, 'transform:rotate(15deg)');
      if (i.effect === 'shadow') art = svg('lockup', fg, 64, 'filter:drop-shadow(6px 8px 6px rgba(0,0,0,.5))');
      if (i.effect === 'outline') art = svg('lockup', 'transparent', 64, `stroke:${fg};stroke-width:2`);
      if (i.effect === 'respace') art = `<span style="display:flex;align-items:center;gap:15.9cqi">${svg('symbol', fg, 64)}<b style="font:500 21.6cqi/1 var(--f-text);color:${fg}">TIB</b></span>`;
      if (i.effect === 'retype') art = `<span style="display:flex;align-items:center;gap:4.5cqi">${svg('symbol', fg, 64)}<span style="font:400 20.5cqi/1 var(--f-display);color:${fg}">TIB</span></span>`;
      if (i.effect === 'rebuild') art = `<span style="display:flex;align-items:flex-end;gap:11.4cqi">${svg('symbol', fg, 64)}<b style="font:500 14.8cqi/1 var(--f-text);color:${fg}">TIB</b></span>`;
      art = art.replace(/height:(\d+)px/g, (_, v) => `height:${(v / 352 * 100).toFixed(1)}cqi`);
      return `<div><div class="ltile" style="background:${bg}">${art}</div>${verdict(false, i.label)}</div>`;
    }).join('')}</div>`,

    construction: b => head(b) + `<div class="content grid"><div style="grid-column:1/span 10"><div class="construct">${svg('symbol', '#021208', 576 * 0.7)}</div></div><div style="grid-column:12/span 5"><table>${b.metrics.map(([a, v]) => `<tr><td>${esc(a)}</td><td style="text-align:right;font-weight:500">${esc(v)}</td></tr>`).join('')}</table>${cap(b.caption)}</div></div>`,

    'app-icon': b => head(b) + `<div class="content" style="display:flex;align-items:flex-end;gap:48px">${b.sizes.map(s => `<div><div style="width:${s}px;height:${s}px;border-radius:${Math.round(s * 0.22)}px;background:${b.bg};display:flex;align-items:center;justify-content:center">${svg('symbol', b.fg, Math.round(s * 0.5))}</div><p class="cap" style="margin-top:8px">${s} px</p></div>`).join('')}</div>`,

    avatar: b => head(b) + `<div class="content cols c2">${b.contexts.map(c => `<figure><div class="img-tile" style="aspect-ratio:1003/603;background-image:url('${esc(c.src)}')"></div>${cap(c.caption)}</figure>`).join('')}</div>
      <div style="display:flex;align-items:flex-end;gap:32px;margin-top:48px">${b.variants.map(v => b.sizes.map(s => `<div style="width:${s}px;height:${s}px;border-radius:50%;background:${v.circle};display:flex;align-items:center;justify-content:center">${svg('symbol', v.symbol, Math.round(s * 0.42))}</div>`).join('')).join('')}</div>`,

    'icon-grid': b => head(b) + bgToggle(b) + `<div class="content cols c3 tight icon-set${b.toggle ? ' light' : ''}">${b.items.map(i => `<div class="icon-tile">${icon(i.icon, i.icon.includes('progress') ? (i.icon === 'radial-progress' ? 180 : 52) : 120, i.value)}<span class="nm">${esc(i.name)}</span><span class="ds">${esc(i.desc)}</span></div>`).join('')}</div>`,

    'icon-construction': b => `<div class="grid"><div style="grid-column:1/span 10"><div class="icon-grid16">${icon(b.icon, 460)}</div>${cap(b.caption)}</div><div style="grid-column:12/span 5">${b.rules.map(r => `<div class="rule" style="margin-bottom:48px"><h3>${esc(r.title)}</h3><p>${esc(r.body)}</p></div>`).join('')}
      <div style="display:flex">${[['#F2EEE8', 'Top'], ['#6A4C1A', 'Line'], ['#886835', 'Accent'], ['#A79885', 'Figures']].map(([h, n]) => `<div style="flex:1"><div style="height:80px;background:${h};"></div><p class="cap" style="margin-top:8px">${n}</p></div>`).join('')}</div></div></div>`,

    'icon-thumbs': b => head(b) + `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${window.TIB_SVG.iconset}</defs></svg>` + bgToggle(b) + `<div class="content thumbs icon-set${b.toggle ? ' light' : ''}">${b.items.map(i => `<div class="thumb"><div class="icon-tile"><svg viewBox="${i.vb || `${i.x - 2} ${i.y - 2} 52 52`}" width="64" height="64" aria-hidden="true"><use href="#tib-iconset"/></svg></div><p>${esc(i.name)}</p></div>`).join('')}</div>`,
    'icon-sizes': b => head(b) + bgToggle(b) + `<div class="content icon-set${b.toggle ? ' light' : ''}" style="display:flex;align-items:flex-end;gap:32px">${b.sizes.map(s => `<div><div class="icon-tile" style="width:${s * 2 + 64}px;height:${s * 2 + 64}px">${icon(b.icon, s * 1.4)}</div><p class="cap" style="margin-top:8px">${s} px</p></div>`).join('')}</div>`,

    'icon-backgrounds': b => head(b) + `<div class="content cols c3 tight">${b.items.map(i => `<div><div class="icon-tile" style="background:${i.bg};height:280px;${i.bg === '#F2EEE8' ? 'box-shadow:inset 0 0 0 1px var(--line)' : ''}">${icon(b.icon, 180)}</div>${cap(i.label)}</div>`).join('')}</div>`,

    'icon-set-block': b => head(b) + `<div class="content">${iconSet(1.3)}</div>`,

    phones: b => head(b) + `<div class="content" style="display:grid;grid-template-columns:${b.items.length > 3 ? 'repeat(6,minmax(0,1fr))' : 'repeat(3,minmax(0,320px))'};gap:${b.items.length > 3 ? 32 : 64}px">${b.items.map(i => `<figure><div class="phone" style="aspect-ratio:${b.items.length > 3 ? '224/560' : '320/640'}"><img src="${esc(i.src)}" alt="${esc(i.caption)}" loading="lazy"></div>${cap(i.caption)}</figure>`).join('')}</div>`,

    'copy-block': b => head(b) + `<div class="content copyblocks">${b.items.map(i => `<div class="card cb"><div class="cb-top"><h4>${esc(i.title)}</h4><button type="button" class="cb-btn" data-copy="${esc(i.body)}" aria-label="Copy ${esc(i.title)}">Copy</button></div><p class="cb-text">${esc(i.body)}</p></div>`).join('')}</div>`,
    mix: b => head(b) + `<div class="content"><ul class="mix-list">${b.items.map(i => `<li><b>${esc(i.range)}</b><span>${esc(i.label)}</span></li>`).join('')}</ul></div>${cap(b.caption, 'mt')}`,
    cards: b => head(b) + `<div class="content cols c${b.columns || 3}">${b.items.map(i => `<${i.href ? `a href="${esc(i.href)}"` : 'div'} class="card">${i.label ? `<p class="cap" style="margin:0 0 8px">${esc(i.label)}</p>` : ''}<h4>${esc(i.title)}${tag(i.tag)}</h4><p>${esc(i.body)}</p>${i.meta ? `<p class="cap">${esc(i.meta)}</p>` : ''}${i.href ? '<span class="arrow">→</span>' : ''}</${i.href ? 'a' : 'div'}>`).join('')}</div>`,

    table: b => head(b) + `<div class="content tbl-wrap"><table class="gen"><tr>${b.columns.map((c, j) => `<th style="width:${j === 0 ? 2 : 1}fr">${esc(c)}</th>`).join('')}</tr>${b.rows.map(r => `<tr>${r.map((v, j) => `<td class="${j ? 't2' : 'k'}">${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>${cap(b.caption)}`,

    compare: b => head(b) + `<div class="content cols c2">${[[b.left, 0, 'do'], [b.right, 1, 'dont']].map(([lab, k, cls]) => `<div><div class="verdict ${cls}"></div><p style="font-size:14px;font-weight:500;margin:8px 0 12px">${esc(lab)}</p>${b.rows.map(r => `<p class="cmp ${k ? 't2' : ''}">${esc(r[k])}</p>`).join('')}</div>`).join('')}</div>`,

    statement: b => `${b.tag || b.caption ? `<div class="statement-cap">${tag(b.tag)}${cap(b.caption)}</div>` : ''}<div class="statement"${b.id ? ` id="${b.id}"` : ''}>${b.tag === 'external' ? `<button type="button" class="cb-btn st-copy" data-copy="${esc(b.text)}" aria-label="Copy: ${esc(b.text)}">Copy text</button>` : ''}<p class="lat">${esc(b.text)}</p>${b.arabic ? `<p class="ar" dir="rtl">${esc(b.arabic)}</p>` : ''}</div>`,

    faq: b => head(b) + `<div class="content">${b.items.map(i => `<div class="faq grid"><h3>${esc(i.q)}</h3><p>${esc(i.a)}</p></div>`).join('')}</div>`,

    timeline: b => head(b) + `<div class="content">${b.items.map(i => `<div class="tl grid"><p class="date">${esc(i.date)}</p><div><h3>${esc(i.title)}</h3><ul>${i.items.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>`).join('')}</div>`,

    downloads: b => head(b) + `<div class="content cols c${b.columns || 3}">${b.items.map(i => `<a class="card dl" ${i.comingSoon ? 'aria-disabled="true" style="pointer-events:none;opacity:.7"' : `href="${esc(i.href || '#')}"`} ${i.href && i.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}><h4>${esc(i.title)}</h4><p>${esc(i.body)}</p>${(i.formats || []).length ? `<div class="fmts">${i.formats.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}<b>${i.comingSoon ? 'Coming soon' : esc(i.cta || 'Download') + '  →'}</b></a>`).join('')}</div>`,

    'ux-layout': b => `<div class="grid"><div style="grid-column:1/span 6"><div style="background:var(--sand);padding:0 0 0;aspect-ratio:544/660;display:flex;justify-content:center;overflow:hidden"><div class="phone" style="width:68.9%;aspect-ratio:375/660;position:relative;border-radius:0"><img src="${esc(b.phone)}" alt=""><div class="cgrid"><span></span><span></span><span></span><span></span></div></div></div>${cap(b.caption)}</div>
      <div style="grid-column:8/span 9"><h3 id="${b.id}">Grid</h3><table style="margin-top:16px"><tr><th>Breakpoint</th><th>Columns</th><th>Margin</th><th>Gutter</th></tr>${b.grid.map(r => `<tr>${r.map((v, j) => `<td ${j ? 'class="t2"' : 'style="font-weight:500"'}>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>
      <h3 style="margin:56px 0 16px">Spacing</h3>${b.spacing.map(([n, v]) => `<div class="spacing-row"><b>${n}</b><i style="width:${v * 4}px"></i><span class="t2">${v} px</span></div>`).join('')}${cap(b.note)}</div></div>`,

    'ux-components': b => `<div class="grid"><div style="grid-column:1/span 10"><div class="comp-panel">
      <div><div class="ubtn" style="background:var(--gold);color:var(--deep-green)">Start investing</div><div class="ubtn" style="border:1px solid #ECE5D8;margin-top:16px">Learn how it works</div><p style="color:var(--gold);font-weight:500;margin:24px 0">Ghost action  →</p>
      <div><span class="uchip" style="background:#ECE5D8;color:var(--deep-green)">All</span><span class="uchip">Stocks</span><span class="uchip">Sukuk</span><span class="uchip">Gold</span></div>
      <div class="ubtn" style="background:var(--layer-02);justify-content:flex-start;padding:0 20px;color:var(--taupe);font-weight:400;margin-top:32px">Search stocks, ETFs, markets</div></div>
      <div><div class="ucard"><p style="font:400 12px var(--f-sc);letter-spacing:.08em;color:var(--gold)">HALAL · SCREENED</p><p style="font:400 22px/28px var(--f-display);margin:8px 0 72px">Global Sukuk Fund</p><p><b style="font:600 28px var(--f-text);color:var(--success)">+4.2%</b> <span style="color:var(--taupe);font-size:13px;margin-left:16px">12 months · low risk</span></p></div>
      <div class="ucard" style="margin-top:32px"><p style="font:400 12px var(--f-sc);letter-spacing:.08em;color:var(--gold)">✦  TIB AI · BRIEFING</p><p style="font:400 22px/28px var(--f-display);margin:8px 0 16px">What moved and why</p><p style="border-left:2px solid var(--gold);padding-left:14px;font-size:15px;line-height:22px">Sukuk yields eased after the central bank decision.</p><p style="color:var(--taupe);font-size:12px;margin-top:40px">AI summary · not investment advice</p></div></div>
      </div>${cap(b.note)}</div><div style="grid-column:12/span 5">${b.specs.map(([a, v]) => `<div class="rule" style="margin-bottom:24px"><h3>${esc(a)}</h3><p class="t2">${esc(v)}</p></div>`).join('')}</div></div>`
  };

  function iconSet(scale = 0.6) {
    const items = [['switch', 62], ['documents', 130], ['linear-progress', 53, 63], ['bloom', 180], ['exchange', 160], ['radial-progress', 225, 92]];
    return `<div style="background:var(--deep-green);display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:1fr 1fr;aspect-ratio:1003/603;align-items:center;justify-items:center;padding:3% 4%">${items.map(([n, h, v]) => `<div style="color:var(--cream-text)">${icon(n, Math.round(h * scale), v)}</div>`).join('')}</div>`;
  }

  // ---------- hero
  function hero(h) {
    if (!h) return '';
    let inner = '';
    if (h.type === 'specimen') inner = `<div class="hero-specimen"><span class="lat">${esc(h.latin)}</span><span class="ar" dir="rtl">${esc(h.arabic)}</span></div>`;
    if (h.type === 'bands') inner = `<div class="hero-bands">${h.bands.map(b => `<div style="flex:${b.weight};background:${b.hex}">${b.symbol ? svg('symbol', b.symbol, 120) : ''}</div>`).join('')}</div>`;
    if (h.type === 'logo') inner = `<div class="hero-logo" style="background:${h.bg}">${svg(h.logo, h.fg, h.logoHeight || 96)}</div>`;
    if (h.type === 'image') inner = `<div class="hero-image" style="background-image:url('${esc(h.src)}');background-position:${h.position || 'center'};${h.aspect ? `aspect-ratio:${h.aspect}` : ''}"></div>`;
    if (h.type === 'phone') inner = `<div class="hero-phone" style="background:${h.bg}"><div class="phone"><img src="${esc(h.src)}" alt=""></div></div>`;
    if (h.type === 'icon-set') inner = iconSet();
    return `<div class="hero">${inner}${cap(h.caption)}</div>`;
  }

  // ---------- page
  const secState = new Map(); // section name -> open (true/false) when the visitor toggled it
  function render(data, slug) {
    const H = s => s.replace(/\//g, '-');
    const pages = data.pages, page = pages.find(p => p.slug === slug) || pages[0];
    // Previous / next follow the sidebar order, within the current top-level area, with no wrap-around
    const seq = data.navigation.filter(n => (n.area || 'foundations') === (page.area || 'foundations') && !n.comingSoon).flatMap(n => n.pages).map(sl => pages.find(p => p.slug === sl)).filter(Boolean);
    const idx = seq.indexOf(page), prev = idx > 0 ? seq[idx - 1] : null, next = idx >= 0 && idx < seq.length - 1 ? seq[idx + 1] : null;
    const bySlug = s => pages.find(p => p.slug === s);
    const pgb = pages.find(p => p.slug === 'color')?.blocks.find(b => b.families && !Array.isArray(b.families)) || pages.find(p => p.slug === 'color')?.blocks.flatMap(b => b.sections || []).find(x => x.families) || {}; const ctx = { families: pgb.families, steps: pgb.steps || [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] };
    const site = data.site;

    const area = page.area || 'foundations';
    $('#header').innerHTML = `<a class="brand" href="#brand-who-we-are">${svg('symbol', '#A87835', 19)}<span><b>${esc(site.brand)}</b> ${esc(site.name)}</span></a>
      <nav>${site.topNav.map(n => n.comingSoon ? `<span class="soon" aria-disabled="true">${esc(n.label)}<small>Coming soon</small></span>` : `<a href="${esc(n.href)}" class="${n.area === area ? 'on' : ''}">${esc(n.label)}${n.badge ? `<small class="badge">${esc(n.badge)}</small>` : ''}</a>`).join('')}</nav>
      `;

    let lastGroup = null;
    $('#side').innerHTML = `<a class="titular" href="#${H(data.pages[0].slug)}" aria-label="Home: ${esc(data.pages[0].title)}">${esc(site.sidebarTitle)}</a><ul>${data.navigation.filter(s => (s.area || 'foundations') === area).map(s => {
      const grp = s.group && s.group !== lastGroup ? `<li class="grp">${esc(s.group)}</li>` : ''; lastGroup = s.group || lastGroup;
      const ind = s.group ? ' in' : '';
      if (s.comingSoon) return grp + `<li class="sec soon${ind}" aria-disabled="true"><span>${esc(s.section)}</span><small>Coming soon</small></li>`;
      const on = s.section === page.section, single = s.pages.length === 1, k = H(s.pages[0]);
      const open = secState.has(s.section) ? secState.get(s.section) : on;
      const chev = single ? '' : `<button type="button" class="chev" data-sec="${esc(s.section)}" data-k="${k}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'Show'} ${esc(s.section)} pages"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.25"/></svg></button>`;
      return grp + `<li class="sec${ind} ${on ? 'on' : ''}"><a href="#${k}" class="${on && single ? 'on' : ''}">${esc(s.section)}</a>${chev}</li>${!single ? s.pages.map(p => `<li class="sub${ind}" data-k="${k}"${open ? '' : ' hidden'}><a href="#${H(p)}" class="${p === page.slug ? 'on' : ''}">${esc(bySlug(p)?.navLabel || p)}${bySlug(p)?.navBadge ? `<small class="nbadge">${esc(bySlug(p).navBadge)}</small>` : ''}</a></li>`).join('') : ''}`;
    }).join('')}</ul><p class="updated">${esc(site.updated)}</p>`;

    const anchors = (page.jump || []).map(j => `<li><a href="#${H(page.slug)}" data-s="${esc(j.id)}">${esc(j.label)}</a></li>`).join('');
    const tabs = false && page.tabs ? `<div class="tabs">${page.tabs.map(t => `<a href="#${H(t)}" class="${t === page.slug ? 'on' : ''}">${esc(bySlug(t)?.navLabel || t)}</a>`).join('')}</div>` : '';
    const lead = page.lead ? `<p class="lead">${txt(page.lead)}</p>` : '';

    const heroFull = page.hero && page.hero.type === 'image'
      ? `<figure class="hero-full"><img src="${esc(page.hero.src)}" alt="${esc(page.hero.alt || '')}" style="object-position:${page.hero.position || 'center'}"></figure>`
      : (page.hero ? `<div class="hero-full legacy">${hero(page.hero)}</div>` : '');
    $('#main').dataset.page = page.slug;
    $('#main').innerHTML = `<div class="page page-top"><header class="page-head"><h1>${esc(page.title)}</h1>${tabs || '<div class="tabs"></div>'}</header></div>${heroFull}<div class="page page-body">${lead ? `<div class="grid head-body">${lead}${anchors ? `<ul class="anchors">${anchors}</ul>` : ''}</div>` : ''}
      ${page.blocks.map((b, i) => `<section class="section" ${b.tight ? 'style="margin-top:48px"' : ''} ${i === 0 && !lead ? 'style="margin-top:0"' : (i === 0 && page.firstGap != null ? `style="margin-top:${page.firstGap}px"` : '')} data-block="${b.type}">${(B[b.type] || (() => `<p>Unknown block: ${b.type}</p>`))(b, ctx)}</section>`).join('')}
      </div><nav class="pager">${prev ? `<a class="prev" href="#${H(prev.slug)}"><small>Previous</small><span>←  ${esc(prev.navLabel || prev.title)}</span></a>` : '<span class="prev"></span>'}${next ? `<a class="next" href="#${H(next.slug)}"><small>Next</small><span>${esc(next.navLabel || next.title)}  →</span></a>` : '<span class="next"></span>'}</nav>`;

    document.title = `${page.title} · ${site.brand} ${site.name}`;
    wireTester();
  }

  function wireTester() {
    const t = $('[data-tester]'); if (!t) return;
    const sample = $('.sample', t), out = $('[data-out]', t);
    const names = { 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold' };
    const apply = () => {
      const fam = $('[data-k=family]', t).value, slider = $('[data-k=weight]', t), mar = fam.includes('display'), s = $('[data-k=size]', t).value;
      slider.disabled = mar; const w = mar ? 400 : slider.value;
      const lat = $('.lat', sample); lat.style.fontFamily = fam; lat.style.fontWeight = w; lat.style.fontSize = s + 'px'; lat.style.lineHeight = Math.round(s * 1.25) + 'px';
      const ar = $('.ar', sample); ar.style.fontWeight = Math.max(400, Math.min(700, w)); ar.style.fontSize = Math.round(s * 0.875) + 'px'; ar.style.lineHeight = Math.round(s * 1.375) + 'px';
      const aw = Math.max(400, Math.min(700, w));
      out.textContent = mar ? 'Regular · one weight' : `${names[w]} · ${w}`;
      $('[data-tcap]', t).textContent = `Latin: ${mar ? 'Marcellus' : 'Readex Pro'} ${names[w]} at ${s} px. Arabic: Markazi Text ${names[aw]} at ${Math.round(s * 0.875)} px.`;
    };
    t.addEventListener('input', apply); t.addEventListener('change', apply); apply();
    t.querySelectorAll('[data-script]').forEach(btn => btn.addEventListener('click', () => {
      t.querySelectorAll('[data-script]').forEach(b => b.classList.toggle('on', b === btn));
      $('.lat', sample).style.display = btn.dataset.script === 'lat' ? '' : 'none';
      $('.ar', sample).style.display = btn.dataset.script === 'ar' ? '' : 'none';
    }));
  }

  // ---------- boot
  function route(all) {
    // Sections marked comingSoon stay in the menu but their pages can't be opened.
    const hidden = new Set(all.navigation.filter(s => s.comingSoon).flatMap(s => s.pages));
    const hiddenAreas = new Set(all.site.topNav.filter(n => n.comingSoon).map(n => n.area));
    const data = { ...all, pages: all.pages.filter(p => !hidden.has(p.slug) && !hiddenAreas.has(p.area || 'foundations')) };
    const h = location.hash.replace(/^#\/?/, '');
    const page = data.pages.find(p => p.slug.replace(/\//g, '-') === h || p.slug === h);
    const target = page || data.pages[0]; secState.delete(target.section);
    render(data, target.slug);
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('.bg-toggle button'); if (!t) return;
    const g = t.parentElement; g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === t ? 'true' : 'false'));
    const set = g.nextElementSibling; if (set) set.classList.toggle('light', t.dataset.bg === 'light');
  });
  document.addEventListener('click', e => {
    const c = e.target.closest('button.chev'); if (!c) return;
    const open = c.getAttribute('aria-expanded') !== 'true';
    secState.set(c.dataset.sec, open);
    c.setAttribute('aria-expanded', open); c.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${c.dataset.sec} pages`);
    document.querySelectorAll(`#side li.sub[data-k="${c.dataset.k}"]`).forEach(li => { li.hidden = !open; });
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-s]'); if (!a) return;
    e.preventDefault(); document.getElementById(a.dataset.s)?.scrollIntoView({ behavior: 'smooth' });
  });
  document.addEventListener('click', async e => {
    const c = e.target.closest('.hex-copy, .cb-btn'); if (!c) return;
    e.preventDefault(); e.stopPropagation();
    try { await navigator.clipboard.writeText(c.dataset.copy); } catch (err) { const ta = document.createElement('textarea'); ta.value = c.dataset.copy; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) { /* ignore */ } ta.remove(); }
    const was = c.textContent; c.textContent = 'Copied'; c.classList.add('done'); setTimeout(() => { c.textContent = was; c.classList.remove('done'); }, 1200);
  });
  async function load() {
    const url = window.TIB_CONTENT_URL || 'content.json';
    if (url === '__embedded__') return window.TIB_CONTENT;
    try { const r = await fetch(url, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) { /* file:// or offline */ }
    return window.TIB_CONTENT;
  }
  load().then(data => { if (!data) { document.body.innerHTML = '<p style="padding:40px">No content found.</p>'; return; } window.addEventListener('hashchange', () => route(data)); route(data); });
})();
