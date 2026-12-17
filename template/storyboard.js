/* Video Storyboard
 *
 * Plays a cut of a video with every planned overlay drawn on it, and lets you retime, retype, split and
 * comment on overlays live. Setup (cuts, audiences, colors) lives in storyboard.config.js; overlay
 * animations live in scenes.js.
 *
 * Data: one collection, `overlays`. Each document is an overlay or a note on one cut:
 *   overlay: { id, cut, kind: "overlay", start, end, what, where, title, scene, props, opacity, shot, note, audience }
 * shot:  "still" (default, the video never moves) | "cut-in" (hard cut to a tighter framing while it plays)
 *   note:    { id, cut, kind: "note", start, note, audience, images }
 *   audience: a key of CONFIG.audiences. "claude" notes also carry { claude: true, sent, done }
 * what:  product | animation | video | graphic
 * where: around | right | faded | full
 * scene: a key in window.SCENES (props are passed to it), or null for a placeholder
 *
 * In a claude.ai artifact with a database the storyboard is shared and saved; anywhere else it keeps a
 * copy in this browser. window.storyboard exposes the same operations to scripts and agents.
 */
(() => {
  const WHAT = {
    product: { label: 'Product UI', c: 'var(--product)' },
    animation: { label: 'Animation', c: 'var(--animation)' },
    video: { label: 'Video', c: 'var(--video)' },
    graphic: { label: 'Graphic', c: 'var(--graphic)' },
  };
  const CONFIG = window.STORYBOARD_CONFIG || {};
  const WHERE = { around: `Around ${CONFIG.subject || 'the speaker'}`, right: 'Right side', faded: 'Full screen faded', full: 'Full screen' };
  const CUT_LIST = (CONFIG.cuts && CONFIG.cuts.length ? CONFIG.cuts : [{ key: 'main', label: 'Main cut', src: 'media/main.mp4', transcript: 'transcript/main.json' }]);
  const CUTS = Object.fromEntries(CUT_LIST.map(c => [c.key, c]));
  if (CONFIG.accent) document.documentElement.style.setProperty('--accent', CONFIG.accent);
  if (CONFIG.title) { document.title = CONFIG.title; document.getElementById('appTitle').textContent = CONFIG.title; }
  const ICONS = {
    product: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M8 21h8"/></svg>',
    animation: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><circle cx="12" cy="6" r="2"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>',
    graphic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="M20 15l-5-5L5 20"/></svg>',
  };
  const SHOT = { still: { label: 'Stays still' }, 'cut-in': { label: 'Cut in' } };
  const SNAP = 0.1, MIN_LEN = 0.3, FADE = 0.25;

  const $ = id => document.getElementById(id);
  const video = $('video'), stage = $('stage'), layer = $('overlayLayer'), captionText = $('captionText');
  const inspector = $('inspector'), track = $('track'), scroller = $('scroller'), laneLabels = $('laneLabels');

  const S = {
    cut: CUT_LIST[0].key, docs: new Map(), selected: null, captions: true, transcripts: {}, duration: 0, zoom: 1,
    dragging: null, loaded: false,
  };
  const mkey = cut => cut;

  /* ---------- small helpers ---------- */
  const round = x => Math.round(x / SNAP) * SNAP;
  const fmt = t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60); const s = (t - m * 60).toFixed(1).padStart(4, '0'); return `${m}:${s}`; };
  const fix1 = x => Math.round(x * 10) / 10;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, '').slice(0, 12);
  function el(tag, cls, parent, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  const items = () => [...S.docs.values()].filter(d => d.cut === S.cut);
  const overlays = () => (CUTS[S.cut]?.baked ? [] : items()).filter(d => d.kind === 'overlay').sort((a, b) => a.start - b.start || a.end - b.end);
  const notes = () => items().filter(d => d.kind === 'note').sort((a, b) => a.start - b.start);
  function setStatus(text, tone) { const s = $('status'); s.textContent = text; s.dataset.tone = tone || ''; }

  /* ---------- store ---------- */
  const FIELDS = ['cut', 'kind', 'start', 'end', 'what', 'where', 'title', 'scene', 'props', 'opacity', 'shot', 'note', 'audience', 'claude', 'ref', 'sent', 'images', 'by', 'owner', 'done', 'done_at', 'reply', 'hidden'];
  // who a note is for, from the config: "internal" (you) and "claude" are always there; the rest are
  // the people who build the video. Overlays carry it for their own note.
  const AUD_IN = CONFIG.audiences || {};
  const AUDIENCE = {
    internal: { label: 'Internal', pin: '', ...(AUD_IN.internal || {}) },
    ...Object.fromEntries(Object.entries(AUD_IN).filter(([k]) => k !== 'internal' && k !== 'claude')),
    claude: { label: 'Claude', pin: 'C', ...(AUD_IN.claude || {}) },
  };
  for (const [k, a] of Object.entries(AUDIENCE)) {
    a.c = a.color || (k === 'internal' ? 'var(--note)' : k === 'claude' ? 'var(--accent)' : 'var(--graphic)');
    if (k !== 'internal' && k !== 'claude' && !a.tag) a.tag = `For the ${a.label.toLowerCase()}`;
    if (k !== 'internal' && k !== 'claude' && !a.pin) a.pin = a.label[0].toUpperCase();
  }
  const EXTERNAL = new Set(Object.keys(AUDIENCE).filter(k => k !== 'internal' && k !== 'claude'));
  const audienceOf = d => (d.claude || d.audience === 'claude' ? 'claude' : EXTERNAL.has(d.audience) ? d.audience : 'internal');
  function clean(doc) {
    const out = { id: doc.id };
    for (const k of FIELDS) if (doc[k] !== undefined) out[k] = doc[k];
    return out;
  }
  const LOCAL_KEY = CONFIG.storageKey || 'video-storyboard-v1';

  const store = {
    mode: 'loading', db: null, writing: new Map(),
    async init() {
      let db = null;
      try { db = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('db') : null; } catch { db = null; }
      if (db) { this.db = db; this.mode = 'db'; this.subscribe(); }
      else { this.mode = 'local'; await this.loadLocal(); }
    },
    subscribe() {
      setStatus('Loading storyboard');
      const timer = setTimeout(() => { if (!S.loaded) setStatus("Can't reach the storyboard yet", 'warn'); }, 10000);
      this.db.collection('overlays').onSnapshot(snap => {
        const next = new Map();
        for (const d of snap.docs) next.set(d.id, { ...d.data(), id: d.id });
        // local edits in flight win over the store's copy
        for (const id of this.writing.keys()) { if (S.docs.has(id)) next.set(id, S.docs.get(id)); else next.delete(id); }
        if (S.dragging && S.docs.has(S.dragging)) next.set(S.dragging, S.docs.get(S.dragging));
        S.docs = next;
        if (!snap.metadata.fromCache) { S.loaded = true; clearTimeout(timer); if (!this.writing.size) setStatus('Saved'); }
        if (S.selected && !S.docs.has(S.selected)) S.selected = null;
        renderAll();
      }, err => {
        clearTimeout(timer);
        S.loaded = true;
        setStatus(err.code === 'revoked' ? 'Read only' : "Storyboard can't be saved right now", 'bad');
        renderAll();
      });
    },
    async loadLocal() {
      let list = null;
      try { const raw = localStorage.getItem(LOCAL_KEY); if (raw) list = JSON.parse(raw); } catch { list = null; }
      if (!list) list = await fetchSeed();
      S.docs = new Map(list.map(d => [d.id, d]));
      S.loaded = true;
      setStatus('Saved in this browser');
      renderAll();
    },
    persistLocal() {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify([...S.docs.values()].map(clean))); setStatus('Saved in this browser'); }
      catch { setStatus('Not saved: browser storage is off', 'warn'); }
    },
    save(doc, opts = {}) {
      S.docs.set(doc.id, doc);
      if (!opts.quiet) renderAll(opts);
      if (this.mode === 'db') this.queue(doc.id); else this.persistLocal();
    },
    remove(id) {
      S.docs.delete(id);
      if (S.selected === id) S.selected = null;
      renderAll({ inspector: true });
      if (this.mode === 'db') this.queue(id); else this.persistLocal();
    },
    // one write at a time per document; a change during a write is sent right after it
    async queue(id) {
      let w = this.writing.get(id);
      if (!w) { w = { busy: false, again: false }; this.writing.set(id, w); }
      if (w.busy) { w.again = true; return; }
      w.busy = true;
      setStatus('Saving');
      try {
        do {
          w.again = false;
          const doc = S.docs.get(id), ref = this.db.doc('overlays/' + id);
          if (doc) await ref.set(clean(doc)); else await ref.delete();
        } while (w.again);
        this.writing.delete(id);
        if (!this.writing.size) setStatus('Saved');
      } catch (e) {
        this.writing.delete(id);
        setStatus(e && e.code === 'quota_exceeded' ? 'Storyboard is full. Delete a few overlays.' : "Last change wasn't saved. Try again.", 'bad');
      }
    },
    async seed(cut) {
      const list = (await fetchSeed()).filter(d => d.cut === cut);
      if (this.mode !== 'db') { list.forEach(d => S.docs.set(d.id, d)); this.persistLocal(); renderAll({ inspector: true }); return; }
      setStatus('Loading the starting storyboard');
      for (const d of list) { S.docs.set(d.id, d); await this.queue(d.id); }
      renderAll({ inspector: true });
    },
  };
  async function fetchSeed() {
    try { const r = await fetch('seed/overlays.json'); if (r.ok) return await r.json(); } catch { /* fall through */ }
    return [];
  }

  /* ---------- video ---------- */
  const mediaCache = {};
  async function mediaUrl(cut) {
    if (mediaCache[cut]) return mediaCache[cut];
    // load the whole proxy so seeking works wherever the page is hosted
    try {
      const r = await fetch(CUTS[cut].src);
      if (!r.ok) throw new Error(String(r.status));
      return (mediaCache[cut] = URL.createObjectURL(await r.blob()));
    } catch { return CUTS[cut].src; }
  }
  async function loadTranscript(cut) {
    if (S.transcripts[cut]) return;
    try { const r = await fetch(CUTS[cut].transcript); S.transcripts[cut] = await r.json(); }
    catch { S.transcripts[cut] = { words: [], captions: [] }; }
  }
  async function setCut(cut, keep) {
    if (!CUTS[cut]) return;
    const at = keep ? video.currentTime : 0, wasPlaying = keep && !video.paused;
    S.cut = cut; if (!keep) S.selected = null;
    document.querySelectorAll('#cutSwitch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cut === cut)));
    video.pause();
    $('videoLoading').hidden = false;
    $('videoLoading').textContent = 'Loading video';
    unmountAll();
    const key = mkey(cut);
    await loadTranscript(key);
    const src = await mediaUrl(key);
    if (S.cut !== cut || mkey(S.cut) !== key) return;
    video.src = src;
    await new Promise(res => {
      const ok = () => { video.removeEventListener('loadedmetadata', ok); res(); };
      video.addEventListener('loadedmetadata', ok);
      video.addEventListener('error', () => { $('videoLoading').textContent = "Couldn't load the video"; res(); }, { once: true });
    });
    S.duration = video.duration || (S.transcripts[key].captions.at(-1)?.e ?? 60);
    if (at) video.currentTime = Math.min(at, S.duration);
    if (wasPlaying) video.play().catch(() => {});
    $('videoLoading').hidden = !!video.duration;
    renderAll({ inspector: true });
    // warm the other cut so switching is instant
    const others = CUT_LIST.map(c => c.key).filter(k => k !== key);
    setTimeout(() => others.forEach(k => { mediaUrl(k); loadTranscript(k); }), 800);
  }
  function seek(t) {
    video.currentTime = Math.max(0, Math.min(S.duration || 0, t));
    renderFrame();
  }
  function togglePlay() { if (video.paused) video.play().catch(() => {}); else video.pause(); }

  let raf = 0;
  function loop() { renderFrame(); if (!video.paused) raf = requestAnimationFrame(loop); }
  video.addEventListener('play', () => { updatePlay(); cancelAnimationFrame(raf); loop(); });
  video.addEventListener('pause', () => { updatePlay(); renderFrame(); });
  video.addEventListener('seeked', renderFrame);
  video.addEventListener('timeupdate', () => { if (video.paused) renderFrame(); });
  function updatePlay() {
    const playing = !video.paused;
    $('playBtn').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('playIcon').innerHTML = playing ? '<path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>';
  }

  /* ---------- notes for Claude ----------
   * A note set to "Claude" sits on the timeline like any other note. Pressing Send posts it as an artifact
   * comment (when the viewer can edit and a Claude session is watching), with the time and the overlays
   * on screen at that moment attached. Without that, it stays on the timeline for Claude to read later.
   */
  /* images on notes: uploaded as artifact assets (editors only), stored on the note as asset ids */
  const imageLink = {
    api: null,
    async init() {
      try { this.api = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('assets') : null; } catch { this.api = null; }
      if (this.api && S.selected) renderInspector();
    },
  };
  const imgSrc = id => '/_blob/' + id;
  async function attachImages(id, files, hintEl) {
    const imgs = [...files].filter(f => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    if (!imgs.length || !imageLink.api) return;
    if (hintEl) { hintEl.textContent = imgs.length > 1 ? `Uploading ${imgs.length} images` : 'Uploading image'; hintEl.dataset.tone = ''; }
    const added = [];
    let err = '';
    for (const f of imgs) {
      try { const r = await imageLink.api.upload(f); added.push(r.id); }
      catch (e) {
        const c = e && e.code;
        err = c === 'too_large' ? 'That image is over 20 MB.' : c === 'quota_or_state' ? 'The storyboard is out of image space.' : c === 'rate_limited' ? 'Too many uploads at once. Try again in a moment.' : 'The image couldn\'t be uploaded.';
      }
    }
    const d = S.docs.get(id);
    if (d && added.length) edit(id, { images: [...(d.images || []), ...added], ...(d.sent ? { sent: false } : {}) }, { now: true, inspector: true });
    if (err) setStatus(err, 'warn');
  }
  function imageField(parent, d) {
    const f = el('div', 'field note-imgs', parent);
    const list = el('div', 'thumbs', f);
    for (const aid of d.images || []) {
      const t = el('div', 'thumb', list);
      const im = el('img', '', t); im.src = imgSrc(aid); im.alt = 'Attached image'; im.loading = 'lazy';
      im.addEventListener('error', () => t.classList.add('missing'));
      const x = el('button', 'x', t, '×'); x.type = 'button'; x.title = 'Remove image'; x.setAttribute('aria-label', 'Remove image');
      x.addEventListener('click', () => edit(d.id, { images: (d.images || []).filter(i => i !== aid), ...(d.sent ? { sent: false } : {}) }, { now: true, inspector: true }));
    }
    if (!imageLink.api) {
      if (!(d.images || []).length) f.remove();
      return;
    }
    const row = el('div', 'img-row', f);
    const lab = el('label', 'btn', row, 'Attach image');
    const inp = el('input', '', lab); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/gif,image/webp'; inp.multiple = true; inp.hidden = true;
    const hint = el('span', 'hint', row, 'or paste one into the note');
    inp.addEventListener('change', () => { attachImages(d.id, inp.files, hint); inp.value = ''; });
  }

  // who is viewing: stamped on new notes so Claude can tell the owner's notes from everyone else's
  const viewer = {
    id: null, owner: null,
    async init() {
      try {
        const u = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('user') : null;
        if (!u) return;
        try { this.owner = !!u.isOwner(); } catch {}
        try { this.id = await u.id(); } catch {}
      } catch {}
    },
  };

  const claudeLink = {
    api: null, state: 'off',
    async init() {
      try { this.api = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('comments') : null; } catch { this.api = null; }
      await this.refresh();
    },
    async refresh() {
      const before = this.state;
      if (!this.api || typeof this.api.sendToClaude !== 'function') this.state = 'off';
      else { try { this.state = await this.api.canSendToClaude(); } catch { this.state = 'off'; } }
      if (before !== this.state) document.querySelectorAll('.claude-send').forEach(paintSend);
    },
  };
  const CLAUDE_HINT = {
    available: 'Send posts it to Claude, which makes the change and replies right here on this note.',
    writers_only: 'Only editors of this page can send to Claude. The note is saved on the timeline for Claude.',
    no_session: 'No Claude session is listening right now. Send posts it as a page comment, and Claude picks it up next time it opens this storyboard.',
    off: 'Saved on the timeline. Claude reads it next time it opens this storyboard.',
  };
  // with comments on, the button always shows: straight to Claude when a session listens, else a page comment
  const canPost = () => !!claudeLink.api && (claudeLink.state === 'available' || claudeLink.state === 'no_session');
  function paintSend(row) {
    const d = S.docs.get(row.dataset.id);
    const hint = row.querySelector('.hint'), btn = row.querySelector('button');
    if (!d || !btn) return;
    btn.hidden = !canPost();
    btn.textContent = d.sent ? 'Send again' : claudeLink.state === 'available' ? 'Send to Claude' : 'Post for Claude';
    btn.disabled = !(d.note || '').trim() && !(d.images || []).length;
    if (!row.dataset.result) {
      hint.dataset.tone = '';
      hint.textContent = d.reply ? 'Claude replied below. Edit the note and send again for another round.' : d.done ? `Done: ${d.done}` : d.sent ? (d.sent === 'comment' ? 'Posted as a page comment for Claude.' : 'Sent to Claude. Its reply shows up here on this note.') : (CLAUDE_HINT[claudeLink.state] || CLAUDE_HINT.off);
    }
  }
  function claudeContext(t) {
    const cut = CUTS[S.cut].label.toLowerCase();
    const on = overlays().filter(o => t >= o.start && t < o.end);
    const what = on.length
      ? on.map(o => `"${o.title || 'Untitled'}" [${o.id}] ${fmt(o.start)} to ${fmt(o.end)}, ${WHAT[o.what]?.label}, ${WHERE[o.where]}`).join('; ')
      : 'no overlay on screen';
    return `${CONFIG.title || 'Video storyboard'}, ${cut} at ${fmt(t)}: ${what}`;
  }
  async function sendToClaude(id, row) {
    const d = S.docs.get(id);
    const text = (d?.note || '').trim() || ((d?.images || []).length ? 'See the attached image.' : '');
    if (!text || row.dataset.busy || !canPost()) return;
    row.dataset.busy = '1';
    const btn = row.querySelector('button'), hint = row.querySelector('.hint');
    btn.disabled = true;
    let msg = '', tone = '';
    try {
      await claudeLink.refresh();
      const anchor = await claudeLink.api.anchorFor(stage);
      const pics = (d.images || []).length ? `\nImages attached (asset ids): ${d.images.join(', ')}` : '';
      const body = `${text}\n\n(${claudeContext(d.start)}, note ${d.id})${pics}`.slice(0, 3900);
      let direct = claudeLink.state === 'available';
      if (direct) {
        try { await claudeLink.api.sendToClaude({ anchor, text: body }); }
        catch (e) { if (e && e.code === 'claude_unavailable') direct = false; else throw e; }
      }
      if (!direct) await claudeLink.api.create({ anchor, text: `For Claude: ${body}`.slice(0, 3900) });
      edit(id, { sent: direct ? true : 'comment' }, { now: true });
      msg = direct ? 'Sent to Claude. Its reply shows up here on this note.' : 'No Claude session was listening, so it is posted as a page comment. Claude picks it up next time it opens this storyboard.';
    } catch (e) {
      const code = e && e.code;
      tone = 'warn';
      if (code === 'consent_required') msg = 'Allow comments from this page, then press Send again. The note is saved either way.';
      else if (code === 'rate_limited') msg = 'Sending too fast. Wait a moment and press Send again.';
      else if (code === 'forbidden' || code === 'writers_only') msg = 'You can\'t post comments on this page. The note is saved on the timeline for Claude.';
      else { msg = 'It couldn\'t be sent from here, so it\'s saved on the timeline for Claude.'; claudeLink.refresh(); }
    }
    delete row.dataset.busy;
    row.dataset.result = '1';
    hint.textContent = msg; hint.dataset.tone = tone;
    paintSend(row);
    renderTimeline();
  }

  /* ---------- stage: overlays, captions, notes ---------- */
  const mounted = new Map();
  function unmountAll() { for (const m of mounted.values()) m.el.remove(); mounted.clear(); }

  function placeholder(frame, o) {
    const box = el('div', 'panel', frame);
    box.style.setProperty('--ar', 1.6);
    const ph = el('div', 'ph', box);
    ph.style.setProperty('--c', WHAT[o.what]?.c || 'var(--graphic)');
    const kind = el('div', 'ph-kind', ph);
    kind.innerHTML = ICONS[o.what] || '';
    kind.appendChild(document.createTextNode(WHAT[o.what]?.label || o.what));
    el('div', 'ph-title', ph, o.title || 'Untitled');
    if (o.note) el('div', 'ph-note', ph, o.note);
    return { panel: box };
  }

  function mount(o) {
    const root = el('div', `ov where-${o.where} what-${o.what}` + (o.scene ? ` scene-${o.scene}` : ''), layer);
    let backdrop = null;
    if (o.where === 'faded' || o.where === 'full') backdrop = el('div', 'backdrop', root);
    const frame = el('div', 'frame', root);
    const sc = o.scene && window.SCENES?.[o.scene];
    let scene = null, state = null, panel = null;
    if (sc && sc.kind === o.what) {
      if (sc.free && o.where === 'around') { panel = frame; }
      else { panel = el('div', 'panel', frame); panel.style.setProperty('--ar', sc.aspect || 1.6); }
      try { state = sc.build(panel, { where: o.where, props: o.props || {}, title: o.title }); scene = sc; }
      catch (e) { console.error('scene build failed', o.scene, e); panel.remove(); panel = placeholder(frame, o).panel; }
    } else {
      panel = placeholder(frame, o).panel;
    }
    return { el: root, backdrop, frame, panel, scene, state };
  }

  // Back-to-back overlays in the same spot (gap up to GAP) are one continuous shot: no fade to the subject between
  // them, the backdrop and reframe hold, and only the content crossfades.
  const GAP = 0.45;
  function chain(o, all) {
    if (o.where === 'around') return { prev: false, next: null };
    const same = all.filter(x => x !== o && x.where === o.where);
    const prev = same.some(x => x.end <= o.start + 0.05 && o.start - x.end <= GAP);
    const nx = same.filter(x => x.start >= o.end - 0.05 && x.start - o.end <= GAP).sort((a, b) => a.start - b.start)[0];
    return { prev, next: nx ? nx.start : null };
  }
  // A full-frame overlay (faded or full) followed straight away by a right-side one hands off under cover:
  // the shade comes up behind the backdrop, then the backdrop lifts as the right panel arrives.
  const PUNCH = 0.6;
  function handoff(o, all) {
    if (o.where !== 'faded' && o.where !== 'full') return null;
    const nx = all.filter(x => x.where === 'right' && x.start >= o.end - 0.05 && x.start - o.end <= GAP).sort((a, b) => a.start - b.start)[0];
    return nx || null;
  }
  function renderOverlays(t) {
    // hidden overlays stay on the timeline but never play on the video
    const all = overlays().filter(o => !o.hidden);
    const links = new Map(all.map(o => [o.id, chain(o, all)]));
    const hands = new Map(all.map(o => [o.id, links.get(o.id).next == null ? handoff(o, all) : null]));
    const endOf = o => { const n = links.get(o.id).next, h = hands.get(o.id); return n != null ? Math.max(o.end, n) + FADE : h ? Math.max(o.end, h.start) + FADE : o.end; };
    const active = all.filter(o => t >= o.start && t < endOf(o));
    const rightsAll = active.filter(o => o.where === 'right');
    // an overlay crossfading out under its follower takes no slot of its own
    const tail = o => { const n = links.get(o.id).next; return n != null && t >= n; };
    const rights = rightsAll.filter(o => !tail(o));
    const pending = active.map(o => hands.get(o.id)).filter(h => h && t >= h.start - PUNCH && t < h.start);
    stage.classList.toggle('reframe', rightsAll.length > 0 || pending.length > 0);
    // stacked panels widen the right column from the moment the first of the stack appears, so nothing jumps
    const stacked = o => all.some(x => x !== o && x.where === 'right' && x.start < o.end && x.end > o.start);
    stage.classList.toggle('wide', rights.length > 1 || rights.some(stacked) || pending.some(stacked));
    // cut in: a hard cut to a tighter framing for as long as the overlay runs (only when asked for)
    const cuts = all.filter(o => o.shot === 'cut-in' && t >= o.start && t < o.end);
    stage.classList.toggle('cut-in', cuts.length > 0);
    stage.classList.toggle('cut-right', cuts.some(o => o.where === 'right'));
    const ids = new Set(active.map(o => o.id));
    for (const [id, m] of mounted) if (!ids.has(id)) { m.el.remove(); mounted.delete(id); }
    active.forEach((o, i) => {
      const sig = [o.what, o.where, o.scene, o.title, o.note, o.opacity, JSON.stringify(o.props || {})].join('|');
      let m = mounted.get(o.id);
      if (!m || m.sig !== sig) { if (m) m.el.remove(); m = mount(o); m.sig = sig; mounted.set(o.id, m); }
      m.el.style.zIndex = String(10 + i);
      const lt = t - o.start, dur = o.end - o.start;
      const ln = links.get(o.id);
      const fin = Math.min(1, lt / FADE);
      // content: fades in; with a follower it holds through the gap, then crossfades out under it
      const hd = hands.get(o.id);
      const fout = ln.next != null ? Math.min(1, Math.max(0, 1 - (t - ln.next) / FADE))
        : hd ? Math.min(1, Math.max(0, 1 - (t - hd.start) / FADE)) : Math.min(1, (dur - lt) / FADE);
      const vis = Math.max(0, Math.min(fin, fout));
      // backdrop: never dips between linked overlays; the follower takes over at full strength
      const bin = ln.prev ? 1 : Math.min(1, lt / FADE);
      const bout = ln.next != null ? (t < ln.next ? 1 : 0) : hd ? fout : Math.min(1, (dur - lt) / FADE);
      const bvis = Math.max(0, Math.min(bin, bout));
      if (m.backdrop) {
        m.backdrop.style.opacity = String(bvis * (o.where === 'full' ? 1 : (o.opacity ?? 0.85)));
        m.frame.style.opacity = String(vis);
      } else {
        m.el.style.opacity = String(vis);
      }
      if (o.where === 'right' && m.panel && m.panel !== m.frame) {
        // a stacked panel keeps the slot it will have in the full stack, so earlier panels don't move when later ones arrive
        const group = all.filter(x => x.where === 'right' && x.start < o.end && x.end > o.start && (x === o || stacked(x))).sort((p, q) => p.start - q.start || (p.id < q.id ? -1 : 1));
        const useGroup = stacked(o) && group.length > 1;
        const slot = useGroup ? group.indexOf(o) : Math.max(0, rights.indexOf(o)), count = useGroup ? group.length : Math.max(1, rights.length);
        const slide = ln.prev || ln.next != null ? 0 : (1 - vis) * 24;
        if (count === 1) { m.panel.style.top = '50%'; m.panel.style.transform = `translateY(-50%) translateX(${slide}px)`; }
        else { m.panel.style.top = `${2 + slot * Math.min(33, 66 / (count - 1))}%`; m.panel.style.transform = `translateX(${slide}px)`; }
      }
      if (m.scene) { try { m.scene.update(m.state, lt, dur, { where: o.where, props: o.props || {} }); } catch (e) { console.error('scene update failed', o.scene, e); } }
    });
  }

  let lastCap = -1;
  function renderCaptions(t) {
    const caps = S.transcripts[mkey(S.cut)]?.captions || [];
    let idx = -1;
    for (let i = 0; i < caps.length; i++) if (t >= caps[i].s && t < caps[i].e) { idx = i; break; }
    captionText.textContent = S.captions && idx >= 0 ? caps[idx].text : '';
    if (idx !== lastCap) {
      lastCap = idx;
      track.querySelectorAll('.cap.on').forEach(c => c.classList.remove('on'));
      if (idx >= 0) track.querySelector(`.cap[data-i="${idx}"]`)?.classList.add('on');
    }
  }

  let stageNote = null;
  function renderStageNote(t) {
    const n = notes().find(n => t >= n.start && t < n.start + 3 && n.note);
    if (!n) { if (stageNote) { stageNote.remove(); stageNote = null; } return; }
    if (!stageNote) stageNote = el('div', 'stage-note', stage);
    const k = audienceOf(n);
    const tag = k === 'claude' ? 'For Claude' : AUDIENCE[k].tag || 'Internal';
    const cls = 'stage-note ' + k;
    if (stageNote.className !== cls) { stageNote.className = cls; stageNote.style.setProperty('--ac', AUDIENCE[k].c); }
    if (stageNote.dataset.text !== n.note || stageNote.dataset.tag !== tag) {
      stageNote.dataset.text = n.note; stageNote.dataset.tag = tag;
      stageNote.innerHTML = '';
      el('span', 'tag', stageNote, tag);
      el('span', '', stageNote, n.note);
    }
  }

  function renderFrame() {
    const t = video.currentTime || 0;
    $('timecode').innerHTML = '';
    el('b', '', $('timecode'), fmt(t));
    $('timecode').appendChild(document.createTextNode(' / ' + fmt(S.duration)));
    renderOverlays(t);
    renderCaptions(t);
    renderStageNote(t);
    const ph = track.querySelector('.playhead');
    if (ph && S.duration) {
      const x = t * pps();
      ph.style.left = x + 'px';
      if (!video.paused && S.zoom > 1) {
        const view = scroller.scrollLeft, w = scroller.clientWidth;
        if (x < view + 40 || x > view + w - 80) scroller.scrollLeft = x - w * 0.3;
      }
    }
  }

  /* ---------- timeline ---------- */
  const LANE = { ruler: 22, row: 30, notes: 26, caps: 30 };
  function pps() { return (scroller.clientWidth * S.zoom) / Math.max(1, S.duration); }
  function rowsFor(list) {
    const ends = [], rows = new Map();
    for (const o of list) {
      let r = ends.findIndex(e => e <= o.start + 0.001);
      if (r < 0) { r = ends.length; ends.push(0); }
      ends[r] = o.end; rows.set(o.id, r);
    }
    return { rows, count: Math.max(1, ends.length) };
  }

  function renderTimeline() {
    const p = pps(), dur = S.duration || 1;
    track.innerHTML = '';
    track.style.width = (scroller.clientWidth * S.zoom) + 'px';
    const list = overlays();
    const { rows, count } = rowsFor(list);
    const ovH = count * LANE.row + 6;

    laneLabels.innerHTML = '';
    [['', LANE.ruler], ['Overlays', ovH], ['Notes', LANE.notes], ['Captions', LANE.caps]].forEach(([name, h]) => {
      const d = el('div', '', laneLabels, name); d.style.height = h + 'px';
    });

    // ruler
    const ruler = el('div', 'ruler', track);
    const step = p > 40 ? 1 : p > 14 ? 1 : 5;
    for (let s = 0; s <= dur; s += step) {
      const major = s % 5 === 0;
      const tk = el('div', 'tick' + (major ? ' major' : ''), ruler); tk.style.left = s * p + 'px';
      if (major && (p * 5 > 34)) { const l = el('div', 'lbl', ruler, fmt(s).replace(/\.0$/, '')); l.style.left = s * p + 'px'; }
    }
    ruler.addEventListener('pointerdown', e => scrub(e, ruler));

    // overlays lane
    const lane = el('div', 'lane overlays', track); lane.style.height = ovH + 'px';
    lane.addEventListener('pointerdown', e => { if (e.target === lane) { select(null); scrub(e, lane); } });
    for (const o of list) {
      const b = el('div', 'block', lane);
      const sc = o.scene && window.SCENES?.[o.scene];
      if (!(sc && sc.kind === o.what)) b.classList.add('placeholder');
      if (o.hidden) b.classList.add('off');
      if (o.note) { b.classList.add('has-note'); b.style.setProperty('--ac', AUDIENCE[audienceOf(o)].c); }
      b.style.setProperty('--c', WHAT[o.what]?.c || 'var(--graphic)');
      b.style.left = o.start * p + 'px';
      b.style.width = Math.max(4, (o.end - o.start) * p) + 'px';
      b.style.top = (3 + rows.get(o.id) * LANE.row) + 'px';
      b.dataset.id = o.id;
      b.title = `${o.hidden ? '(Hidden) ' : ''}${o.title || 'Untitled'}${o.scene ? '' : ' (placeholder)'}${o.shot === 'cut-in' ? ' · cuts in' : ''} · ${WHAT[o.what]?.label} · ${WHERE[o.where]} · ${fmt(o.start)} to ${fmt(o.end)}`;
      b.setAttribute('aria-selected', String(S.selected === o.id));
      el('span', 't', b, o.title || 'Untitled');
      el('span', 'h l', b); el('span', 'h r', b);
      b.addEventListener('pointerdown', e => dragBlock(e, o.id, b));
    }

    // notes lane
    const nl = el('div', 'lane notes', track);
    nl.addEventListener('pointerdown', e => { if (e.target === nl) { select(null); scrub(e, nl); } });
    let num = 0;
    notes().forEach(n => {
      const kind = audienceOf(n);
      const pin = el('div', 'pin ' + kind + (n.done ? ' done' : ''), nl, n.done ? '\u2713' : (AUDIENCE[kind].pin || String(++num)));
      pin.style.left = n.start * p + 'px';
      pin.style.setProperty('--ac', AUDIENCE[kind].c);
      pin.dataset.id = n.id;
      pin.title = `${fmt(n.start)} · ${AUDIENCE[kind].label}${n.done ? ' (done)' : kind === 'claude' && n.sent ? ' (sent)' : ''}: ${n.note || 'Empty note'}${(n.images || []).length ? ` (${n.images.length} image${n.images.length > 1 ? 's' : ''})` : ''}`;
      pin.setAttribute('aria-selected', String(S.selected === n.id));
      pin.addEventListener('pointerdown', e => dragBlock(e, n.id, pin));
    });

    // captions lane
    const cl = el('div', 'lane caps', track);
    (S.transcripts[mkey(S.cut)]?.captions || []).forEach((c, i) => {
      const d = el('div', 'cap', cl, c.text);
      d.dataset.i = i;
      d.style.left = c.s * p + 'px';
      d.style.width = Math.max(2, (c.e - c.s) * p - 2) + 'px';
      d.title = c.text;
      d.addEventListener('click', () => seek(c.s + 0.01));
    });
    lastCap = -1;

    const ph = el('div', 'playhead', track);
    ph.style.left = (video.currentTime || 0) * p + 'px';

    if (CUTS[S.cut].baked && S.loaded && !notes().length) {
      const empty = el('div', 'timeline-empty', track);
      el('span', '', el('div', 'empty', empty), 'This is a finished cut, so the overlays are already in the picture. Leave notes on it.');
    } else if (S.loaded && !list.length && !notes().length) {
      const empty = el('div', 'timeline-empty', track);
      const box = el('div', 'empty', empty);
      el('span', '', box, `No overlays on the ${CUTS[S.cut].label.toLowerCase()} yet.`);
      const btn = el('button', 'btn primary', box, 'Load the starting storyboard');
      btn.type = 'button';
      btn.addEventListener('click', () => { btn.disabled = true; store.seed(S.cut); });
    }
  }

  function timeAt(e) {
    const r = track.getBoundingClientRect();
    return Math.max(0, Math.min(S.duration, (e.clientX - r.left) / pps()));
  }
  function scrub(e, target) {
    e.preventDefault();
    try { target.setPointerCapture(e.pointerId); } catch { /* synthetic or finished pointer */ }
    seek(timeAt(e));
    const move = ev => seek(timeAt(ev));
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up); };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  }

  function dragBlock(e, id, node) {
    e.preventDefault(); e.stopPropagation();
    const doc0 = S.docs.get(id);
    if (!doc0) return;
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'move';
    const x0 = e.clientX, p = pps();
    let moved = false, doc = doc0;
    try { node.setPointerCapture(e.pointerId); } catch { /* synthetic or finished pointer */ }
    S.dragging = id;
    const move = ev => {
      const dx = (ev.clientX - x0) / p;
      if (!moved && Math.abs(ev.clientX - x0) < 3) return;
      moved = true;
      node.style.cursor = 'grabbing';
      if (doc0.kind === 'note') {
        doc = { ...doc0, start: fix1(Math.max(0, Math.min(S.duration, round(doc0.start + dx)))) };
        node.style.left = doc.start * p + 'px';
      } else {
        const len = doc0.end - doc0.start;
        let start = doc0.start, end = doc0.end;
        if (mode === 'move') { start = Math.max(0, Math.min(S.duration - len, round(doc0.start + dx))); end = start + len; }
        if (mode === 'l') start = Math.max(0, Math.min(doc0.end - MIN_LEN, round(doc0.start + dx)));
        if (mode === 'r') end = Math.min(S.duration, Math.max(doc0.start + MIN_LEN, round(doc0.end + dx)));
        doc = { ...doc0, start: fix1(start), end: fix1(end) };
        node.style.left = doc.start * p + 'px';
        node.style.width = Math.max(4, (doc.end - doc.start) * p) + 'px';
      }
      S.docs.set(id, doc);
      if (S.selected === id) renderInspector();
      // preview what the edit looks like: show the frame at the edge being dragged
      seek(mode === 'r' ? doc.end - 0.05 : doc.start + 0.01);
    };
    const up = () => {
      node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up);
      S.dragging = null;
      if (moved) { store.save(doc, { inspector: S.selected === id }); }
      else {
        select(id);
        const d = S.docs.get(id), t = video.currentTime;
        if (d && (t < d.start || t >= (d.end ?? d.start + 3))) seek(d.start + 0.01);
      }
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
  }

  /* ---------- inspector ---------- */
  function select(id) {
    if (S.selected === id) return;
    S.selected = id;
    track.querySelectorAll('[aria-selected]').forEach(n => n.setAttribute('aria-selected', String(n.dataset.id === id)));
    renderInspector();
  }

  let saveTimer = 0;
  function edit(id, patch, { now = false, inspector: redraw = false } = {}) {
    const d = S.docs.get(id);
    if (!d) return;
    const doc = { ...d, ...patch };
    S.docs.set(id, doc);
    renderTimeline(); renderFrame();
    if (redraw) renderInspector();
    clearTimeout(saveTimer);
    if (now) store.save(doc, { quiet: true });
    else saveTimer = setTimeout(() => store.save(S.docs.get(id), { quiet: true }), 500);
  }

  function choiceGroup(parent, label, options, value, onPick) {
    const f = el('div', 'field', parent);
    el('div', 'label', f, label);
    const g = el('div', 'choices', f);
    for (const [key, opt] of Object.entries(options)) {
      const b = el('button', '', g);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(key === value));
      if (opt.c) { b.style.setProperty('--c', opt.c); el('span', 'dot', b); }
      b.appendChild(document.createTextNode(opt.label || opt));
      b.addEventListener('click', () => onPick(key));
    }
  }

  function timeField(parent, label, value, onSet) {
    const f = el('div', 'field', parent);
    const id = 'f-' + label.toLowerCase();
    const l = el('label', '', f, label); l.htmlFor = id;
    const row = el('div', 'timefield', f);
    const input = el('input', '', row);
    input.type = 'number'; input.step = '0.1'; input.min = '0'; input.id = id; input.value = value.toFixed(1);
    input.addEventListener('change', () => { const v = parseFloat(input.value); if (!Number.isNaN(v)) onSet(v); });
    const now = el('button', '', row, 'Now');
    now.type = 'button'; now.title = 'Set to the playhead';
    now.addEventListener('click', () => onSet(fix1(video.currentTime)));
  }

  function renderInspector() {
    inspector.innerHTML = '';
    const d = S.selected && S.docs.get(S.selected);
    if (!d) return renderOutline();

    const head = el('header', '', inspector);
    const isNote = d.kind === 'note';
    el('h2', '', head, isNote ? `Note at ${fmt(d.start)}` : (d.title || 'Untitled'));
    const close = el('button', 'btn', head, 'Done'); close.type = 'button';
    close.addEventListener('click', () => select(null));
    const body = el('div', 'body', inspector);

    if (isNote) {
      const k = audienceOf(d);
      audienceToggle(body, d);
      const f = el('div', 'field', body);
      const lab = el('label', '', f, k === 'claude' ? 'Tell Claude' : 'Note'); lab.htmlFor = 'f-note';
      const ta = el('textarea', '', f); ta.id = 'f-note'; ta.value = d.note || '';
      ta.placeholder = k === 'claude' ? 'Make this land on the word "today", and cut the second screen.' : k === 'internal' ? 'Animation needed here, this has gone on too long' : `What should the ${AUDIENCE[k].label.toLowerCase()} change here?`;
      let row = null;
      if (k === 'claude') {
        row = el('div', 'claude-send', f);
        row.dataset.id = d.id;
        el('span', 'hint', row);
        const sb = el('button', 'btn primary', row); sb.type = 'button';
        sb.addEventListener('click', () => sendToClaude(d.id, row));
        ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendToClaude(d.id, row); } });
        paintSend(row);
        claudeLink.refresh();
      }
      ta.addEventListener('input', () => {
        const patch = { note: ta.value };
        if (d.sent) patch.sent = false;
        edit(d.id, patch);
        if (row) { delete row.dataset.result; paintSend(row); }
      });
      ta.addEventListener('paste', e => {
        const files = [...(e.clipboardData?.files || [])];
        if (files.some(f => f.type.startsWith('image/')) && imageLink.api) { e.preventDefault(); attachImages(d.id, files, row?.querySelector('.hint')); }
      });
      if (d.reply) {
        // Claude answers on the note itself, never in the page comments
        const rf = el('div', 'field reply', body);
        el('label', '', rf, 'Claude replied');
        el('p', 'reply-text', rf, d.reply);
      }
      imageField(body, d);
      timeField(body, 'At', d.start, v => edit(d.id, { start: Math.max(0, Math.min(S.duration, v)) }, { now: true, inspector: true }));
      deleteRow(body, d.id);
      return;
    }

    const tf = el('div', 'field', body);
    const tl = el('label', '', tf, 'Title'); tl.htmlFor = 'f-title';
    const ti = el('input', '', tf); ti.type = 'text'; ti.id = 'f-title'; ti.value = d.title || '';
    ti.addEventListener('input', () => { edit(d.id, { title: ti.value }); head.querySelector('h2').textContent = ti.value || 'Untitled'; });

    choiceGroup(body, 'What', WHAT, d.what, v => edit(d.id, { what: v }, { now: true, inspector: true }));
    choiceGroup(body, 'Where', Object.fromEntries(Object.entries(WHERE).map(([k, v]) => [k, { label: v }])), d.where, v => edit(d.id, { where: v }, { now: true, inspector: true }));
    choiceGroup(body, 'Shot', SHOT, d.shot || 'still', v => edit(d.id, { shot: v }, { now: true, inspector: true }));

    const scf = el('div', 'field', body);
    el('div', 'label', scf, 'Scene');
    const known = d.scene && window.SCENES?.[d.scene];
    el('div', 'hint', scf, known ? (known.label || d.scene) : 'Placeholder. Leave a note for Claude saying what this should show, and it builds the scene.');

    if (d.where === 'faded') {
      const of = el('div', 'field', body);
      const ol = el('label', '', of, `Overlay opacity · ${Math.round((d.opacity ?? 0.85) * 100)}%`); ol.htmlFor = 'f-opacity';
      const r = el('input', '', of); r.type = 'range'; r.id = 'f-opacity'; r.min = '0.3'; r.max = '1'; r.step = '0.01'; r.value = String(d.opacity ?? 0.85);
      r.addEventListener('input', () => { ol.textContent = `Overlay opacity · ${Math.round(r.value * 100)}%`; edit(d.id, { opacity: parseFloat(r.value) }); });
    }

    const pair = el('div', 'pair', body);
    timeField(pair, 'Start', d.start, v => { const s = Math.max(0, Math.min(d.end - MIN_LEN, v)); edit(d.id, { start: fix1(s) }, { now: true, inspector: true }); seek(s + 0.01); });
    timeField(pair, 'End', d.end, v => { const en = Math.min(S.duration, Math.max(d.start + MIN_LEN, v)); edit(d.id, { end: fix1(en) }, { now: true, inspector: true }); });

    const nf = el('div', 'field', body);
    const nl = el('label', '', nf, 'Note'); nl.htmlFor = 'f-note';
    audienceToggle(nf, d, true);
    const ta = el('textarea', '', nf); ta.id = 'f-note'; ta.value = d.note || '';
    ta.placeholder = 'Make this three product screens';
    ta.addEventListener('input', () => edit(d.id, { note: ta.value }));

    const acts = el('div', 'actions', body);
    const btn = (label, fn) => { const b = el('button', 'btn', acts, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
    btn(d.hidden ? 'Show on video' : 'Hide on video', () => edit(d.id, { hidden: !d.hidden }, { now: true, inspector: true }));
    btn('Split in 2', () => split(d.id, 2));
    btn('Split in 3', () => split(d.id, 3));
    btn('Duplicate', () => duplicate(d.id));
    deleteRow(acts, d.id, true);
  }

  // who a note is for (an overlay's own note can't go to Claude: use a timeline note for that)
  function audienceToggle(parent, d, compact) {
    const holder = compact ? parent : el('div', 'field', parent);
    if (!compact) el('div', 'label', holder, 'Note for');
    const g = el('div', 'seg audience', holder);
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Who this note is for');
    for (const [key, opt] of Object.entries(AUDIENCE)) {
      if (compact && key === 'claude') continue;
      const b = el('button', '', g, opt.label);
      b.type = 'button';
      b.dataset.k = key;
      b.style.setProperty('--ac', opt.c);
      b.setAttribute('aria-pressed', String(audienceOf(d) === key));
      b.addEventListener('click', () => edit(d.id, { audience: key, claude: key === 'claude' }, { now: true, inspector: true }));
    }
  }

  function deleteRow(parent, id, inline) {
    const holder = inline ? parent : el('div', 'actions', parent);
    const b = el('button', 'btn danger', holder, 'Delete'); b.type = 'button';
    let armed = false, timer = 0;
    b.addEventListener('click', () => {
      if (!armed) { armed = true; b.classList.add('armed'); b.textContent = 'Confirm delete'; timer = setTimeout(() => { armed = false; b.classList.remove('armed'); b.textContent = 'Delete'; }, 3000); return; }
      clearTimeout(timer);
      store.remove(id);
    });
  }

  function renderOutline() {
    const head = el('header', '', inspector);
    // only what's still outstanding: open notes. Overlays live on the timeline.
    const list = items().filter(d => d.kind === 'note' && !d.done).sort((a, b) => a.start - b.start);
    el('h2', '', head, `${CUTS[S.cut].label} · ${list.length} open note${list.length === 1 ? '' : 's'}`);
    if (!S.loaded) { el('div', 'empty', inspector, 'Loading the storyboard'); return; }
    if (!list.length) { el('div', 'empty', inspector, 'No open notes on this cut.'); return; }
    const ul = el('ul', 'outline', inspector);
    let n = 0;
    for (const d of list) {
      const li = el('li', '', ul);
      const b = el('button', '', li); b.type = 'button';
      const t = video.currentTime;
      if (d.kind === 'overlay' && t >= d.start && t < d.end) b.setAttribute('aria-current', 'true');
      el('span', 'tc', b, d.kind === 'note' ? fmt(d.start) : `${fmt(d.start)}`);
      const dot = el('span', 'dot', b);
      const nk = d.kind === 'note' ? audienceOf(d) : null;
      dot.style.setProperty('--c', nk ? AUDIENCE[nk].c : WHAT[d.what]?.c);
      if (d.kind === 'note') {
        n++;
        const t = el('span', 'ttl notetext ' + nk, b, d.note || `Note ${n}`);
        t.style.setProperty('--ac', AUDIENCE[nk].c);
        t.prepend(el('b', 'who', null, AUDIENCE[nk].label + (d.reply ? ' · replied' : nk === 'claude' && d.sent ? ' · sent' : '')));
      }
      else {
        el('span', 'ttl', b, d.title || 'Untitled');
        const ak = d.note ? audienceOf(d) : null;
        if (EXTERNAL.has(ak)) { const w = el('b', 'who ext', b, AUDIENCE[ak].label); w.style.setProperty('--ac', AUDIENCE[ak].c); }
      }
      b.addEventListener('click', () => { select(d.id); seek(d.start + 0.01); });
    }
  }

  /* ---------- export: a cue sheet of notes for one audience ---------- */
  // Each line: the time, what is on screen, the spoken line there, and the note. Overlay notes count too.
  function spokenAt(a, b) {
    const caps = S.transcripts[mkey(S.cut)]?.captions || [];
    return caps.filter(c => c.e > a && c.s < (b ?? a + 0.01)).map(c => c.text).join(' ');
  }
  function cueSheet(who) {
    const want = d => who === 'all' ? EXTERNAL.has(audienceOf(d)) : audienceOf(d) === who;
    const rows = items().filter(d => (d.note || '').trim() && !d.done && want(d)).sort((a, b) => a.start - b.start);
    return rows.map(d => {
      const on = d.kind === 'overlay' ? [d] : overlays().filter(o => !o.hidden && d.start >= o.start && d.start < o.end);
      return {
        time: d.kind === 'overlay' ? `${fmt(d.start)} to ${fmt(d.end)}` : fmt(d.start),
        for: AUDIENCE[audienceOf(d)].label,
        onScreen: on.length ? on.map(o => `${o.title || 'Untitled'} (${WHAT[o.what]?.label}, ${WHERE[o.where]}${o.shot === 'cut-in' ? ', cut in' : ''})`).join('; ') : 'No overlay',
        said: spokenAt(d.start, d.kind === 'overlay' ? d.end : undefined),
        note: d.note.trim(),
        reply: (d.reply || '').trim(),
      };
    });
  }
  function sheetText(who, rows) {
    const name = who === 'all' ? 'Everyone' : AUDIENCE[who].label;
    const head = `${CONFIG.title || 'Video storyboard'}, ${CUTS[S.cut].label}: notes for ${name}`;
    if (!rows.length) return `${head}\n\nNo open notes.`;
    return head + '\n\n' + rows.map(r => `${r.time}${who === 'all' ? ` · ${r.for}` : ''}\nOn screen: ${r.onScreen}\nSaid: ${r.said ? `"${r.said}"` : 'nothing'}\nNote: ${r.note}${r.reply ? `\nClaude: ${r.reply}` : ''}`).join('\n\n');
  }
  function sheetCsv(rows) {
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    return [['Time', 'For', 'On screen', 'Said', 'Note', 'Claude reply'], ...rows.map(r => [r.time, r.for, r.onScreen, r.said, r.note, r.reply])].map(r => r.map(q).join(',')).join('\n');
  }
  const exportBox = $('exportBox');
  let exportWho = [...EXTERNAL][0] || 'internal';
  function renderExport() {
    const seg = $('exportWho'); seg.innerHTML = '';
    for (const k of [...EXTERNAL, 'all']) {
      const b = el('button', '', seg, k === 'all' ? 'Everyone' : AUDIENCE[k].label);
      b.type = 'button'; b.setAttribute('aria-pressed', String(k === exportWho));
      if (k !== 'all') b.style.setProperty('--ac', AUDIENCE[k].c);
      b.addEventListener('click', () => { exportWho = k; renderExport(); });
    }
    const rows = cueSheet(exportWho);
    $('exportCount').textContent = `${rows.length} open note${rows.length === 1 ? '' : 's'} on the ${CUTS[S.cut].label.toLowerCase()}`;
    $('exportText').value = sheetText(exportWho, rows);
    $('exportMsg').textContent = '';
  }
  async function copyOut(text) {
    try { await navigator.clipboard.writeText(text); $('exportMsg').textContent = 'Copied'; }
    catch { $('exportText').select(); $('exportMsg').textContent = 'Select all and copy from the box'; }
  }
  $('exportOpen').addEventListener('click', () => { exportBox.hidden = false; renderExport(); });
  $('exportClose').addEventListener('click', () => { exportBox.hidden = true; });
  exportBox.addEventListener('click', e => { if (e.target === exportBox) exportBox.hidden = true; });
  $('exportCopy').addEventListener('click', () => copyOut($('exportText').value));
  $('exportCsv').addEventListener('click', () => copyOut(sheetCsv(cueSheet(exportWho))));

  /* ---------- operations ---------- */
  function split(id, n) {
    const d = S.docs.get(id);
    if (!d || d.kind !== 'overlay') return;
    const len = (d.end - d.start) / n;
    if (len < MIN_LEN) return;
    const parts = [];
    for (let i = 0; i < n; i++) {
      const start = fix1(d.start + i * len), end = i === n - 1 ? d.end : fix1(d.start + (i + 1) * len);
      parts.push(i === 0 ? { ...d, end } : { ...d, id: uid(), start, end, title: `${d.title || 'Untitled'} ${i + 1}`, scene: null, props: undefined, note: '' });
    }
    parts.forEach(p => store.save(p, { quiet: true }));
    renderAll({ inspector: true });
  }
  function duplicate(id) {
    const d = S.docs.get(id);
    if (!d) return;
    const len = d.end - d.start;
    const start = fix1(Math.min(S.duration - len, d.end));
    const copy = { ...d, id: uid(), start, end: fix1(start + len), title: `${d.title || 'Untitled'} copy` };
    store.save(copy, { quiet: true });
    S.selected = copy.id;
    renderAll({ inspector: true });
    seek(copy.start + 0.01);
  }
  function addOverlay() {
    const t = fix1(video.currentTime || 0);
    const doc = { id: uid(), cut: S.cut, kind: 'overlay', start: t, end: fix1(Math.min(S.duration, t + 3)), what: 'animation', where: 'around', title: 'New overlay', scene: null, opacity: 0.85, note: '' };
    store.save(doc, { quiet: true });
    S.selected = doc.id;
    renderAll({ inspector: true });
    const ti = $('f-title'); if (ti) { ti.focus(); ti.select(); }
  }
  function addNote(audience) {
    const doc = { id: uid(), cut: S.cut, kind: 'note', start: fix1(video.currentTime || 0), note: '' };
    if (audience === 'claude') Object.assign(doc, { audience: 'claude', claude: true });
    if (viewer.id) doc.by = viewer.id;
    if (viewer.owner != null) doc.owner = viewer.owner;
    store.save(doc, { quiet: true });
    S.selected = doc.id;
    renderAll({ inspector: true });
    $('f-note')?.focus();
  }

  function renderAll(opts = {}) {
    renderTimeline();
    renderFrame();
    const typing = inspector.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (opts.inspector || !typing) renderInspector();
  }

  /* ---------- wiring ---------- */
  $('playBtn').addEventListener('click', togglePlay);
  // one button per cut; hidden when there is only one video
  const cutSwitch = $('cutSwitch');
  for (const c of CUT_LIST) { const b = el('button', '', cutSwitch, c.label); b.type = 'button'; b.dataset.cut = c.key; b.setAttribute('aria-pressed', String(c.key === S.cut)); }
  cutSwitch.hidden = CUT_LIST.length < 2;
  $('cutSwitch').addEventListener('click', e => { const b = e.target.closest('button[data-cut]'); if (b && b.dataset.cut !== S.cut) setCut(b.dataset.cut); });
  $('capToggle').addEventListener('click', () => { S.captions = !S.captions; $('capToggle').setAttribute('aria-pressed', String(S.captions)); renderFrame(); });
  $('addOverlay').addEventListener('click', addOverlay);
  $('addNote').addEventListener('click', () => addNote());
  $('addOverlay').title = 'Add an overlay at the playhead (O)';
  $('addNote').title = 'Add a note at the playhead (N, or C for a note to Claude)';
  $('playBtn').title = 'Play or pause (Space)';
  $('zoom').addEventListener('input', e => {
    const t = video.currentTime;
    S.zoom = parseFloat(e.target.value);
    renderTimeline();
    scroller.scrollLeft = t * pps() - scroller.clientWidth / 2;
  });
  stage.addEventListener('click', togglePlay);
  // first-visit guide: spotlights the timeline, the Note button and the cut switch, once per viewer
  const guide = $('guide'), GUIDE_KEY = LOCAL_KEY + '-guide-seen';
  const AUD_TEXT = { internal: 'Internal, for you', claude: 'Claude, who makes the change when you press Send to Claude' };
  for (const [k, a] of Object.entries(AUDIENCE)) {
    const li = el('li', '', $('guideAudiences'));
    const sw = el('span', 'sw', li, a.pin || ''); sw.style.setProperty('--ac', a.c);
    el('span', '', li, AUD_TEXT[k] || `${a.label}, an instruction for them`);
  }
  function placeGuide() {
    if (guide.hidden) return;
    const W = innerWidth, H = innerHeight, pad = 6;
    const box = node => { const r = node.getBoundingClientRect(); return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 }; };
    const multi = !cutSwitch.hidden;
    const tl = box($('timeline')), nt = box($('addNote')), ct = box(cutSwitch);
    const hole = b => `M${b.x},${b.y}h${b.w}v${b.h}h${-b.w}z`;
    $('guideDim').setAttribute('d', `M0,0H${W}V${H}H0z ${hole(tl)} ${hole(nt)}${multi ? ' ' + hole(ct) : ''}`);
    $('ringCut').hidden = $('tipCut').hidden = !multi;
    [['ringTimeline', tl], ['ringNote', nt], ['ringCut', ct]].forEach(([id, b]) => Object.assign($(id).style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }));
    const tt = $('tipTimeline'), tn = $('tipNote');
    // timeline tip sits above the timeline at its left; note tip sits above the Note button, right-aligned to it
    tt.style.left = Math.max(16, tl.x + 24) + 'px';
    tt.style.top = Math.max(16, tl.y - tt.offsetHeight - 14) + 'px';
    tn.style.left = Math.max(16, Math.min(W - tn.offsetWidth - 16, nt.x + nt.w - tn.offsetWidth)) + 'px';
    tn.style.top = Math.max(16, nt.y - tn.offsetHeight - 14) + 'px';
    // cut tip sits just under the cut switch
    const tc = $('tipCut');
    tc.style.left = Math.max(16, Math.min(W - tc.offsetWidth - 16, ct.x)) + 'px';
    tc.style.top = (ct.y + ct.h + 14) + 'px';
    // the title card sits over the right-hand panel, where no callout lands
    const hd = guide.querySelector('.head'), ins = $('inspector').getBoundingClientRect();
    const hw = Math.min(380, Math.max(260, ins.width - 16));
    hd.style.width = hw + 'px'; hd.style.transform = 'none';
    hd.style.left = Math.max(16, Math.min(W - hw - 16, ins.left + (ins.width - hw) / 2)) + 'px';
    hd.style.top = Math.max(16, ins.top + 24) + 'px';
  }
  const openGuide = () => { select(null); guide.hidden = false; placeGuide(); $('guideClose').focus(); };
  const closeGuide = () => { guide.hidden = true; try { localStorage.setItem(GUIDE_KEY, '1'); } catch {} };
  $('guideOpen').addEventListener('click', openGuide);
  $('guideClose').addEventListener('click', closeGuide);
  guide.addEventListener('click', e => { if (e.target === guide || e.target.closest('svg.dim')) closeGuide(); });
  window.addEventListener('resize', placeGuide);
  let seen = false; try { seen = localStorage.getItem(GUIDE_KEY) === '1'; } catch {}
  if (!seen) setTimeout(openGuide, 300);
  document.addEventListener('keydown', e => {
    if (!guide.hidden) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeGuide(); } return; }
    if (!exportBox.hidden) { if (e.key === 'Escape') exportBox.hidden = true; return; }
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (e.key === 'Escape') { if (typing) e.target.blur(); else select(null); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(video.currentTime - (e.shiftKey ? 0.1 : 1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(video.currentTime + (e.shiftKey ? 0.1 : 1)); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); addNote(); }
    else if (e.key === 'c' || e.key === 'C') { e.preventDefault(); addNote('claude'); }
    else if (e.key === 'o' || e.key === 'O') { e.preventDefault(); addOverlay(); }
    else if ((e.key === 'h' || e.key === 'H') && S.selected) { const d = S.docs.get(S.selected); if (d && d.kind === 'overlay') { e.preventDefault(); edit(d.id, { hidden: !d.hidden }, { now: true, inspector: true }); } }
  });
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(renderTimeline, 80); });

  // the same operations, for scripts and agents
  window.storyboard = {
    list: (cut = S.cut) => [...S.docs.values()].filter(d => d.cut === cut).map(clean),
    get: id => S.docs.get(id) && clean(S.docs.get(id)),
    save: doc => { if (!doc.id) doc = { ...doc, id: uid() }; store.save({ cut: S.cut, ...doc }); return doc.id; },
    remove: id => store.remove(id),
    select, seek, setCut, play: () => video.play(), pause: () => video.pause(),
    split, duplicate, addOverlay, addNote,
    // Claude's answer to a note goes on the note: reply('id', 'Moved the card to 0:12.') marks it done too
    reply: (id, text, done = true) => { const d = S.docs.get(id); if (!d) return false; store.save({ ...d, reply: text, ...(done ? { done: text.split(/(?<=\.)\s/)[0].slice(0, 120), done_at: new Date().toISOString() } : {}) }); return true; },
    cueSheet: (who = 'all') => sheetText(who, cueSheet(who)),
    state: () => ({ cut: S.cut, time: video.currentTime, duration: S.duration, selected: S.selected, mode: store.mode }),
  };

  updatePlay();
  setCut(S.cut);
  store.init();
  claudeLink.init();
  viewer.init();
  imageLink.init();
})();
