/* ─────────────────────────────────────────────────────────────
   MQTTiles Scripting Manual — application logic
   Hash-based router → every page has a stable URL like
     #/                 → Introduction
     #/lifecycle        → Handler Lifecycle
     #/text/on-receive  → Text metric, On Receive handler
   ───────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ─── Utilities ─────────────────────────────────────────── */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parsePath() {
    const h = location.hash.replace(/^#\/?/, '').replace(/\/+$/, '');
    return h;
  }

  function navigate(path) {
    const clean = (path || '').replace(/^\/+/, '').replace(/\/+$/, '');
    const target = '#/' + clean;
    if (location.hash === target || (clean === '' && (location.hash === '' || location.hash === '#/'))) {
      render();
      return;
    }
    location.hash = target;
  }

  function getPage() {
    const p = parsePath();
    if (PAGES[p]) return PAGES[p];
    return PAGES[''];
  }

  /* ─── Syntax highlighter (JS-ish, for examples) ─────────── */
  const KEYWORDS = new Set(['if','else','return','var','let','const','function','for','while','true','false','null','undefined','new','typeof','in','of','switch','case','break','continue','do','try','catch','throw','this']);
  const BUILTINS = new Set(['app','event','parseInt','parseFloat','console','Math','JSON','Number','String','Boolean']);

  function highlight(code) {
    // Very small tokenizer, good enough for the snippets in this manual
    let out = '';
    let i = 0;
    const len = code.length;
    const isAlpha = (c) => /[A-Za-z_$]/.test(c);
    const isAlphaNum = (c) => /[A-Za-z0-9_$]/.test(c);

    while (i < len) {
      const c = code[i];

      // comments
      if (c === '/' && code[i + 1] === '/') {
        let j = i;
        while (j < len && code[j] !== '\n') j++;
        out += '<span class="tok-com">' + esc(code.slice(i, j)) + '</span>';
        i = j;
        continue;
      }
      if (c === '/' && code[i + 1] === '*') {
        let j = i + 2;
        while (j < len - 1 && !(code[j] === '*' && code[j + 1] === '/')) j++;
        j = Math.min(len, j + 2);
        out += '<span class="tok-com">' + esc(code.slice(i, j)) + '</span>';
        i = j;
        continue;
      }

      // strings
      if (c === '"' || c === "'" || c === '`') {
        const quote = c;
        let j = i + 1;
        while (j < len && code[j] !== quote) {
          if (code[j] === '\\') j++;
          j++;
        }
        j = Math.min(len, j + 1);
        out += '<span class="tok-str">' + esc(code.slice(i, j)) + '</span>';
        i = j;
        continue;
      }

      // numbers
      if (/[0-9]/.test(c) && !(i > 0 && isAlphaNum(code[i - 1]))) {
        let j = i;
        while (j < len && /[0-9.]/.test(code[j])) j++;
        out += '<span class="tok-num">' + esc(code.slice(i, j)) + '</span>';
        i = j;
        continue;
      }

      // identifiers
      if (isAlpha(c)) {
        let j = i;
        while (j < len && isAlphaNum(code[j])) j++;
        const word = code.slice(i, j);

        // Look ahead: is it a function call?
        let k = j;
        while (k < len && /\s/.test(code[k])) k++;
        const isCall = code[k] === '(';

        // Is this after a dot?
        let prev = i - 1;
        while (prev >= 0 && /\s/.test(code[prev])) prev--;
        const afterDot = prev >= 0 && code[prev] === '.';

        if (KEYWORDS.has(word)) {
          if (word === 'true' || word === 'false' || word === 'null' || word === 'undefined') {
            out += '<span class="tok-bool">' + esc(word) + '</span>';
          } else {
            out += '<span class="tok-kw">' + esc(word) + '</span>';
          }
        } else if (afterDot && isCall) {
          out += '<span class="tok-fn">' + esc(word) + '</span>';
        } else if (afterDot) {
          out += '<span class="tok-prop">' + esc(word) + '</span>';
        } else if (BUILTINS.has(word)) {
          out += '<span class="tok-fn">' + esc(word) + '</span>';
        } else if (isCall) {
          out += '<span class="tok-fn">' + esc(word) + '</span>';
        } else {
          out += esc(word);
        }
        i = j;
        continue;
      }

      // punctuation / operators
      if (/[{}()\[\];,.]/.test(c)) {
        out += '<span class="tok-punc">' + esc(c) + '</span>';
        i++;
        continue;
      }
      if (/[=!<>+\-*\/%&|^~?:]/.test(c)) {
        out += '<span class="tok-op">' + esc(c) + '</span>';
        i++;
        continue;
      }

      out += esc(c);
      i++;
    }
    return out;
  }

  /* ─── API signature renderer ────────────────────────────── */
  function renderSig(tokens) {
    return tokens.map((t) => {
      switch (t.t) {
        case 'obj':   return `<span class="sig-obj">${esc(t.v)}</span>`;
        case '.':     return `<span class="sig-dot">.</span>`;
        case 'name':  return `<span class="sig-name">${esc(t.v)}</span>`;
        case '(':     return `<span class="sig-paren">(</span>`;
        case ')':     return `<span class="sig-paren">)</span>`;
        case 'arg':   return `<span class="sig-arg">${esc(t.v)}</span>`;
        case ',':     return `<span class="sig-comma">, </span>`;
        default:      return esc(t.v || '');
      }
    }).join('');
  }

  function renderApiList(api) {
    if (!api || !api.length) return '';
    return `<ul class="api-list">${api.map((a) => `
      <li class="api-item" id="api-${esc(a.plain.replace(/[^a-z0-9]/gi, '-').toLowerCase())}">
        <div class="api-head">
          <code class="api-sig">${renderSig(a.sig)}</code>
          <div class="api-meta">
            ${a.type ? `<span class="tag type">${esc(a.type)}</span>` : ''}
            <span class="tag kind-${a.kind}">${a.kind}</span>
          </div>
        </div>
        <p class="api-desc">${a.desc}</p>
        ${a.params ? `<ul class="api-params">${a.params.map(([n, t, d]) => `
          <li><span class="p-name">${esc(n)}</span><span class="p-type">${esc(t)}</span><span class="p-desc">${d}</span></li>`).join('')}</ul>` : ''}
      </li>`).join('')}</ul>`;
  }

  /* ─── Code block renderer ───────────────────────────────── */
  function renderCode(code, lang = 'javascript') {
    return `<figure class="code">
      <figcaption class="code-head">
        <span class="code-lang">${esc(lang)}</span>
        <button class="copy-btn" data-copy="${esc(code)}" aria-label="Copy code">
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><rect x="3.5" y="3.5" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1"/><path d="M2.5 7.5V3a.5.5 0 0 1 .5-.5h4.5" stroke="currentColor" stroke-width="1"/></svg>
          <span>Copy</span>
        </button>
      </figcaption>
      <pre><code>${highlight(code)}</code></pre>
    </figure>`;
  }

  /* ─── Page renderers ────────────────────────────────────── */

  function crumbHtml(parts, currentPath) {
    const segs = [`<a href="#/">Manual</a>`];
    if (parts[0] !== 'Manual') segs[0] = `<a href="#/">${parts[0]}</a>`;
    for (let i = 1; i < parts.length; i++) {
      segs.push(`<span class="sep">/</span>`);
      if (i === parts.length - 1) {
        segs.push(`<span class="current">${esc(parts[i])}</span>`);
      } else {
        segs.push(`<span>${esc(parts[i])}</span>`);
      }
    }
    return `<nav class="crumb" aria-label="Breadcrumb">${segs.join('')}</nav>`;
  }

  function renderIntro() {
    return `
      ${crumbHtml(['Manual', 'Introduction'])}
      <div class="kicker"><span class="kicker-num">00</span><span class="kicker-rule"></span><span class="kicker-meta">Preface</span></div>
      <h1 class="title">A manual for <span style="white-space:nowrap">tiny</span> scripts<br><span class="roman">on live tiles.</span></h1>
      <p class="lede">MQTTiles turns MQTT traffic into tiles — switches, readings, colors, images. Each tile exposes three JavaScript hooks, and between them you shape everything the tile does: how payloads are transformed, how they're rendered, how taps are handled.</p>

      <h2 class="section" id="overview"><span class="section-num">§ 01</span><span>Overview</span></h2>
      <div class="prose">
        <p>Every tile on a dashboard is bound to an MQTT topic. Whenever a payload arrives the tile updates; whenever the user taps it, something happens. Out of the box that behaviour is sensible, but the moment you want a degree sign rendered in amber above 30°, or a cheap IKEA switch to publish both <code>ON</code> and a log line, you reach for scripts.</p>
        <p>The scripting surface is intentionally small. Three handlers, three or four event properties per tile type, two <code>app.*</code> helpers. You can learn all of it in ten minutes. The rest of this manual is reference.</p>
      </div>

      <h2 class="section" id="reading"><span class="section-num">§ 02</span><span>How to read this manual</span></h2>
      <div class="feature">
        <div class="feature-num">I.</div>
        <div class="feature-body">
          <h4>Start with the lifecycle.</h4>
          <p>Understanding <em>when</em> each handler fires clarifies what you should (and shouldn't) do inside each one.</p>
        </div>
      </div>
      <div class="feature">
        <div class="feature-num">II.</div>
        <div class="feature-body">
          <h4>Skim the common API.</h4>
          <p>The <code>app.publish</code>, <code>app.openUri</code> and <code>event.data</code> primitives are available in <em>every</em> handler — the per-metric pages won't repeat them.</p>
        </div>
      </div>
      <div class="feature">
        <div class="feature-num">III.</div>
        <div class="feature-body">
          <h4>Jump to your metric.</h4>
          <p>Six metric types, three handlers each. Every handler page shows only what's unique to it, plus a copy-ready example you can paste into the tile editor.</p>
        </div>
      </div>

      <h2 class="section" id="next"><span class="section-num">§ 03</span><span>Start reading</span></h2>
      <div class="card-grid">
        <a class="card" href="#/lifecycle">
          <div class="card-num">00 · A</div>
          <div class="card-title">Handler Lifecycle</div>
          <div class="card-sub">When, and in what order</div>
          <p class="card-desc">The three handlers, the events that drive them, and the state they share.</p>
        </a>
        <a class="card" href="#/common">
          <div class="card-num">00 · B</div>
          <div class="card-title">Common API</div>
          <div class="card-sub">Available everywhere</div>
          <p class="card-desc">Publish, open external URIs, and persist state across handlers with <code>event.data</code>.</p>
        </a>
        <a class="card" href="#/text">
          <div class="card-num">01</div>
          <div class="card-title">Text metric</div>
          <div class="card-sub">The versatile default</div>
          <p class="card-desc">A string in a box — the most flexible tile type, good for almost anything.</p>
        </a>
      </div>
    `;
  }

  function renderLifecycle() {
    return `
      ${crumbHtml(['Manual', 'Handler Lifecycle'])}
      <div class="kicker"><span class="kicker-num">00 · A</span><span class="kicker-rule"></span><span class="kicker-meta">Preface</span></div>
      <h1 class="title">The handler <em>lifecycle</em>.</h1>
      <p class="lede">Every tile has three JavaScript handlers — one for incoming payloads, one for rendering, one for taps. They share a scope, they see the same <code>event.data</code>, and they fire in predictable moments.</p>

      <h2 class="section" id="three"><span class="section-num">§ 01</span><span>Three handlers, three moments</span></h2>
      <div class="feature">
        <div class="feature-num">A.</div>
        <div class="feature-body">
          <h4>On Receive — once per payload.</h4>
          <p>Runs the instant a message arrives on the tile's topic. This is where you normalise raw bytes into the form the tile expects, or fire off a side effect when a value crosses a threshold.</p>
        </div>
      </div>
      <div class="feature">
        <div class="feature-num">B.</div>
        <div class="feature-body">
          <h4>On Display — roughly once a second.</h4>
          <p>Runs on every render tick for every visible tile, and again on any state change. It is the right place to drive the rendered text, colors, <code>blink</code> state, and the last-activity label.</p>
        </div>
      </div>
      <div class="feature">
        <div class="feature-num">C.</div>
        <div class="feature-body">
          <h4>On Tap — once per user tap.</h4>
          <p>Runs when the user presses the tile. Without <code>preventDefault</code> it runs <em>alongside</em> the tile's built-in tap behaviour; with it, the handler is in charge.</p>
        </div>
      </div>

      <h2 class="section" id="state"><span class="section-num">§ 02</span><span>Shared state</span></h2>
      <div class="prose">
        <p>All three handlers for a tile share the same <code>event.data</code> slot. Write to it in one handler; read from it in another. It's a normal JavaScript value — strings, numbers, arrays, plain objects, whatever you need.</p>
        <p>The slot survives for as long as the app runs. It is <strong>not</strong> persisted across app launches — treat it as a cache, not storage.</p>
      </div>

      ${renderCode(`// on-receive: stash the transformed value
event.data = parseInt(event.payload, 10);

// on-display: read it back
if (event.data > 90) {
    event.textColor = '#ffcccc';
}

// on-tap: send it somewhere
app.publish('log/last-reading', String(event.data), false, 0);`)}

      <div class="callout">
        <span class="callout-label">Note</span>
        Handlers don't share state with <em>other</em> tiles. If two tiles need to communicate, route the value through an MQTT topic (you can subscribe to anything).
      </div>

      <h2 class="section" id="order"><span class="section-num">§ 03</span><span>Order of events</span></h2>
      <div class="prose">
        <p>A typical message flow looks like this:</p>
      </div>
      ${renderCode(`1. Payload arrives on the topic.
2. on-receive fires. You may mutate event.payload
   and call app.publish or app.openUri.
3. The tile's internal state updates from the
   (possibly transformed) payload.
4. on-display fires — now, and again on every tick
   while the tile is visible.`, 'flow')}
    `;
  }

  function renderCommon() {
    const api = COMMON_API;
    return `
      ${crumbHtml(['Manual', 'Common API'])}
      <div class="kicker"><span class="kicker-num">00 · B</span><span class="kicker-rule"></span><span class="kicker-meta">Preface</span></div>
      <h1 class="title">The common <em>API</em>.</h1>
      <p class="lede">These three primitives are available in every handler on every metric. The per-metric pages assume you know them and won't repeat them.</p>

      <h2 class="section" id="api"><span class="section-num">§ 01</span><span>Reference</span></h2>
      ${renderApiList(api)}

      <h2 class="section" id="examples"><span class="section-num">§ 02</span><span>In practice</span></h2>
      <div class="prose">
        <p>Publishing and persisting state across handlers is the bread and butter of most scripts. A common shape:</p>
      </div>
      ${renderCode(`// Stash a parsed value in on-receive
event.data = parseFloat(event.payload);

// React to it later in on-display
if (event.data > 24.5) {
    event.blink = true;
    event.textColor = '#ff8866';
}`)}

      <div class="prose">
        <p>Or hand off to the operating system:</p>
      </div>
      ${renderCode(`// Open a camera stream when the tile is tapped
event.preventDefault = true;
app.openUri('http://192.168.1.42/stream');`)}
    `;
  }

  function renderMetricIndex(page) {
    const m = page.metric;
    return `
      ${crumbHtml(['Metrics', m.name])}
      <div class="kicker"><span class="kicker-num">${m.num}</span><span class="kicker-rule"></span><span class="kicker-meta">Metric</span></div>
      <h1 class="title"><em>${esc(m.name)}</em><br><span class="roman">metric.</span></h1>
      <p class="lede">${m.blurb}</p>

      <h2 class="section" id="handlers"><span class="section-num">§ 01</span><span>Handlers</span></h2>
      <div class="card-grid">
        ${HANDLERS.map((h) => `
          <a class="card" href="#/${m.id}/${h.slug}">
            <div class="card-num">${m.num} · ${h.letter}</div>
            <div class="card-title">${esc(h.name)}</div>
            <div class="card-sub">${esc(h.description)}</div>
            <p class="card-desc">${esc((m.handlers[h.slug].description || '').replace(/<[^>]+>/g, '').split('.')[0] + '.')}</p>
          </a>`).join('')}
      </div>

      <h2 class="section" id="tip"><span class="section-num">§ 02</span><span>Tip</span></h2>
      <div class="callout">
        <span class="callout-label">Before you dive in</span>
        The three primitives on <a href="#/common">Common API</a> — <code>app.publish</code>, <code>app.openUri</code>, <code>event.data</code> — are available in every handler on this metric. The handler pages only list what's <em>additional</em>.
      </div>
    `;
  }

  function renderHandler(page) {
    const m = page.metric;
    const h = page.handler;
    const c = page.content;

    // availability pills
    const pillsHtml = HANDLERS.map((x) => `
      <a class="pill ${x.slug === h.slug ? 'active' : ''}" href="#/${m.id}/${x.slug}">
        <span class="dot"></span>${x.name}
      </a>`).join('');

    return `
      ${crumbHtml(['Metrics', m.name, h.name])}
      <div class="kicker"><span class="kicker-num">${m.num}.${h.letter}</span><span class="kicker-rule"></span><span class="kicker-meta">${esc(m.name)} metric</span></div>
      <h1 class="title"><em>${esc(h.name)}</em></h1>
      <p class="lede">${c.description}</p>

      <div class="availability">${pillsHtml}</div>

      <h2 class="section" id="reference"><span class="section-num">§ 01</span><span>Reference</span></h2>
      ${renderApiList(page.api)}

      <h2 class="section" id="example"><span class="section-num">§ 02</span><span>Example</span></h2>
      ${renderCode(c.example)}
    `;
  }

  function renderPage(page) {
    if (page.type === 'intro') return renderIntro();
    if (page.type === 'lifecycle') return renderLifecycle();
    if (page.type === 'common') return renderCommon();
    if (page.type === 'metric') return renderMetricIndex(page);
    if (page.type === 'handler') return renderHandler(page);
    return `<p>Not found.</p>`;
  }

  /* ─── Pager (prev/next) ─────────────────────────────────── */
  function pagerHtml(currentPath) {
    const i = ORDER.indexOf(currentPath);
    const prev = i > 0 ? PAGES[ORDER[i - 1]] : null;
    const next = i >= 0 && i < ORDER.length - 1 ? PAGES[ORDER[i + 1]] : null;
    const arrowL = `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M6 2L3 5l3 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const arrowR = `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M4 2l3 3-3 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    if (!prev && !next) return '';
    let out = '<nav class="pager" aria-label="Pagination">';
    if (prev) {
      out += `<a class="pager-link prev" href="#/${prev.path}">
        <div class="pager-label">${arrowL} Previous</div>
        <div class="pager-title">${esc(prev.title)}</div>
      </a>`;
    } else {
      out += '<div class="pager-empty"></div>';
    }
    if (next) {
      out += `<a class="pager-link next" href="#/${next.path}">
        <div class="pager-label">Next ${arrowR}</div>
        <div class="pager-title">${esc(next.title)}</div>
      </a>`;
    } else {
      out += '<div class="pager-empty"></div>';
    }
    out += '</nav>';
    return out;
  }

  /* ─── TOC (right rail) ──────────────────────────────────── */
  function buildToc(article) {
    const headings = $$('h2.section[id]', article);
    if (!headings.length) return '';
    return `
      <div class="toc-label">On this page</div>
      <ul>
        ${headings.map((h) => {
          const txt = h.querySelector('span:last-child')?.textContent || h.textContent;
          return `<li><a href="#/${parsePath()}" data-toc="${h.id}">${esc(txt)}</a></li>`;
        }).join('')}
      </ul>`;
  }

  /* ─── Sidebar nav ────────────────────────────────────────── */
  function renderNav(currentPath) {
    const nav = $('#nav');
    const html = NAV.map((group) => `
      <div class="nav-group">
        <div class="nav-label">
          <span class="num">${esc(group.num)}</span>
          <span>${esc(group.label)}</span>
        </div>
        <ul class="nav-list">
          ${group.items.map((item) => {
            const active = currentPath === item.path;
            const childActive = item.children && item.children.some((c) => c.path === currentPath);
            return `
              <li class="nav-item nav-section">
                <a class="nav-link ${active || (childActive && !item.children) ? 'active' : ''}" href="#/${item.path}">
                  <span class="nav-ico">${item.icon || ''}</span>
                  <span>${esc(item.title)}</span>
                  ${item.num ? `<span class="nav-num">${esc(item.num)}</span>` : ''}
                </a>
                ${item.children ? `
                  <ul class="nav-sublist">
                    ${item.children.map((c) => `
                      <li class="nav-item">
                        <a class="nav-link ${currentPath === c.path ? 'active' : ''}" href="#/${c.path}">
                          <span>${esc(c.title)}</span>
                        </a>
                      </li>`).join('')}
                  </ul>` : ''}
              </li>`;
          }).join('')}
        </ul>
      </div>`).join('');
    nav.innerHTML = html;
  }

  /* ─── Main render ───────────────────────────────────────── */
  function render() {
    const page = getPage();
    const path = page.path;

    document.title = (page.title === 'Introduction' ? 'MQTTiles · Scripting Manual' : `${page.title} — MQTTiles`);

    renderNav(path);

    const article = $('#article');
    article.classList.remove('article-enter');
    // Force reflow so the animation replays
    void article.offsetWidth;

    article.innerHTML = renderPage(page) + pagerHtml(path);
    article.classList.add('article-enter');

    // TOC
    const toc = $('#toc');
    toc.innerHTML = buildToc(article);
    // Intercept TOC clicks — scroll without changing route hash
    $$('a[data-toc]', toc).forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const id = a.getAttribute('data-toc');
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Wire copy buttons
    $$('.copy-btn', article).forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-copy');
        const decoded = (new DOMParser()).parseFromString('<!doctype html><body>' + text, 'text/html').body.textContent;
        navigator.clipboard?.writeText(decoded).then(() => {
          btn.classList.add('copied');
          const label = btn.querySelector('span');
          const prev = label.textContent;
          label.textContent = 'Copied';
          toast('Copied to clipboard');
          setTimeout(() => { btn.classList.remove('copied'); label.textContent = prev; }, 1400);
        }).catch(() => toast('Copy failed'));
      });
    });

    // Scroll to top of content on navigation (but only if no sub-hash target)
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Mobile: close sidebar on navigation
    $('#sidebar')?.classList.remove('open');

    // Active TOC observer
    setupTocObserver();
  }

  /* ─── TOC active-section observer ───────────────────────── */
  let currentTocObserver;
  function setupTocObserver() {
    if (currentTocObserver) currentTocObserver.disconnect();
    const headings = $$('#article h2.section');
    const links = $$('#toc a[data-toc]');
    if (!headings.length || !links.length) return;

    currentTocObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          const id = e.target.id;
          links.forEach((l) => l.classList.toggle('active', l.getAttribute('data-toc') === id));
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px', threshold: 0 });

    headings.forEach((h) => currentTocObserver.observe(h));
  }

  /* ─── Toast ─────────────────────────────────────────────── */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  /* ─── Search ────────────────────────────────────────────── */
  const SEARCH_INDEX = (() => {
    const idx = [];
    Object.values(PAGES).forEach((p) => {
      const crumb = p.breadcrumb.join(' / ');
      let snippet = '';
      if (p.type === 'handler') snippet = (p.content.description || '').replace(/<[^>]+>/g, '');
      else if (p.type === 'metric') snippet = p.metric.blurb;
      else if (p.type === 'intro') snippet = 'Start here — what MQTTiles scripting is about.';
      else if (p.type === 'lifecycle') snippet = 'When each handler fires and what state they share.';
      else if (p.type === 'common') snippet = 'app.publish, app.openUri, event.data — available everywhere.';
      idx.push({
        kind: 'page',
        path: p.path,
        title: p.type === 'handler' ? `${p.metric.name} · ${p.handler.name}` : p.title,
        crumb,
        snippet,
        search: (p.title + ' ' + crumb + ' ' + snippet).toLowerCase(),
      });

      if (p.api) {
        p.api.forEach((a) => {
          idx.push({
            kind: 'api',
            path: p.path,
            title: a.plain,
            crumb: `${p.metric ? p.metric.name : 'Manual'} · ${p.handler ? p.handler.name : p.title}`,
            snippet: (a.desc || '').replace(/<[^>]+>/g, ''),
            search: (a.plain + ' ' + (a.desc || '')).toLowerCase(),
          });
        });
      }
    });
    return idx;
  })();

  function searchScore(q, item) {
    const lc = item.search;
    if (!lc.includes(q)) return -1;
    let score = 0;
    if (item.title.toLowerCase().includes(q)) score += 10;
    if (item.title.toLowerCase().startsWith(q)) score += 5;
    if (item.kind === 'page') score += 2;
    return score;
  }

  function highlightMatch(text, q) {
    if (!q) return esc(text);
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function renderSearchResults(q) {
    const results = $('#search-results');
    if (!q) {
      // Show a "jump to" list of pages
      const top = SEARCH_INDEX.filter((i) => i.kind === 'page').slice(0, 9);
      results.innerHTML = `<div class="sr-group-label">Jump to</div>${
        top.map((r, i) => srItemHtml(r, q, i === 0)).join('')
      }`;
      return;
    }
    const matches = SEARCH_INDEX
      .map((item) => ({ item, score: searchScore(q, item) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    if (!matches.length) {
      results.innerHTML = `<div class="search-empty">No results for <strong>${esc(q)}</strong></div>`;
      return;
    }
    const pageMatches = matches.filter((m) => m.item.kind === 'page');
    const apiMatches = matches.filter((m) => m.item.kind === 'api');
    let html = '';
    let i = 0;
    if (pageMatches.length) {
      html += `<div class="sr-group-label">Pages</div>`;
      pageMatches.forEach((m) => { html += srItemHtml(m.item, q, i === 0); i++; });
    }
    if (apiMatches.length) {
      html += `<div class="sr-group-label">API</div>`;
      apiMatches.forEach((m) => { html += srItemHtml(m.item, q, i === 0); i++; });
    }
    results.innerHTML = html;
  }

  function srItemHtml(r, q, active) {
    const kindIcon = r.kind === 'page'
      ? '<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="2.5" y="2" width="7" height="9" rx="1" stroke="currentColor" stroke-width="1.1"/><path d="M4 4.5h4M4 6.5h4M4 8.5h2" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>'
      : '<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 3L2 6l2 3M8 3l2 3-2 3" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return `
      <div class="sr-item ${active ? 'active' : ''}" data-path="${esc(r.path)}" role="option" aria-selected="${active ? 'true' : 'false'}">
        <span class="sr-kind">${kindIcon}</span>
        <div class="sr-text">
          <div class="sr-title">${highlightMatch(r.title, q)}<span class="sr-crumb">${esc(r.crumb)}</span></div>
          ${r.snippet ? `<div class="sr-snippet">${highlightMatch(r.snippet.slice(0, 140), q)}${r.snippet.length > 140 ? '…' : ''}</div>` : ''}
        </div>
        <span class="sr-enter">↵</span>
      </div>`;
  }

  function openSearch() {
    const overlay = $('#search-overlay');
    overlay.hidden = false;
    const inp = $('#search-input');
    inp.value = '';
    renderSearchResults('');
    requestAnimationFrame(() => inp.focus());
  }
  function closeSearch() {
    $('#search-overlay').hidden = true;
  }
  function moveSearchSelection(dir) {
    const items = $$('.sr-item');
    if (!items.length) return;
    let idx = items.findIndex((el) => el.classList.contains('active'));
    items.forEach((el) => el.classList.remove('active'));
    idx = (idx + dir + items.length) % items.length;
    items[idx].classList.add('active');
    items[idx].scrollIntoView({ block: 'nearest' });
  }
  function confirmSearchSelection() {
    const active = $('.sr-item.active');
    if (!active) return;
    navigate(active.getAttribute('data-path'));
    closeSearch();
  }

  /* ─── Event bindings ────────────────────────────────────── */
  window.addEventListener('hashchange', render);
  window.addEventListener('DOMContentLoaded', () => {
    render();

    // Theme toggle
    $('#theme-toggle').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('mqtl-theme', next); } catch(e) {}
    });

    // Mobile nav toggle
    $('#menu-toggle')?.addEventListener('click', () => {
      $('#sidebar').classList.toggle('open');
    });

    // Search triggers
    $('#search-trigger').addEventListener('click', openSearch);
    $('[data-search-close]').addEventListener('click', closeSearch);
    $('#search-input').addEventListener('input', (e) => {
      renderSearchResults(e.target.value.toLowerCase().trim());
    });
    $('#search-results').addEventListener('click', (e) => {
      const it = e.target.closest('.sr-item');
      if (!it) return;
      navigate(it.getAttribute('data-path'));
      closeSearch();
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
      const inField = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      const overlayOpen = !$('#search-overlay').hidden;

      if (overlayOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); moveSearchSelection(1); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); moveSearchSelection(-1); return; }
        if (e.key === 'Enter') { e.preventDefault(); confirmSearchSelection(); return; }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
        return;
      }
      if (!inField && e.key === '/') {
        e.preventDefault();
        openSearch();
        return;
      }
      if (!inField && (e.key === 'j' || e.key === 'k')) {
        // navigate prev/next
        const page = getPage();
        const i = ORDER.indexOf(page.path);
        if (i < 0) return;
        const delta = e.key === 'j' ? 1 : -1;
        const ni = i + delta;
        if (ni >= 0 && ni < ORDER.length) {
          e.preventDefault();
          navigate(ORDER[ni]);
        }
      }
    });
  });
})();
