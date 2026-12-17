/* Overlay scenes.
 *
 * Each scene is plain HTML driven by the video clock: build() makes the DOM once, update() sets it for
 * local time t (seconds since the overlay started) and dur (the overlay's length). Nothing runs on its own
 * timer, so scrubbing backwards or forwards always shows the right frame.
 *
 * kind:   the overlay type the scene is drawn for (product, animation, video, graphic). If someone switches
 *         the overlay to another type, the storyboard shows a placeholder for that type instead.
 * free:   the scene places its own pieces on the whole stage (used when the overlay sits "around" the subject).
 * aspect: otherwise the scene draws into a panel of this width / height.
 * label:  the name the inspector shows.
 *
 * An overlay picks its scene with `scene` and passes settings in `props`, for example
 *   { scene: "screenshot", props: { src: "media/ui/dashboard.webp", highlight: [52, 30, 40, 18] } }
 *
 * The scenes below are starters. Claude adds new ones here to match the animation style references,
 * and builds product scenes from real screenshots or the product's own code.
 */
(() => {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => 1 - Math.pow(1 - clamp(x), 3);
  const prog = (t, a, b) => ease((t - a) / (b - a));

  function el(tag, cls, parent, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function pic(src, cls, parent) {
    const n = el('img', cls, parent);
    n.src = src; n.alt = ''; n.decoding = 'async'; n.draggable = false;
    return n;
  }
  function pop(node, p) {
    node.style.opacity = p;
    node.style.transform = `translateY(${(1 - p) * 10}px) scale(${0.94 + 0.06 * p})`;
  }

  window.SCENES = {
    // lower third: a name and a role, bottom left, for the first seconds of a talking head
    'title-card': {
      kind: 'graphic', free: true, label: 'Title card (name and role)',
      build(root, { props, title }) {
        const card = el('div', 'tc-card', root);
        el('div', 'tc-bar', card);
        const txt = el('div', 'tc-txt', card);
        const name = el('div', 'tc-name', txt, props.name || title || 'Name Surname');
        const role = el('div', 'tc-role', txt, props.role || 'Role, Company');
        return { card, name, role };
      },
      update(s, t) {
        s.card.style.clipPath = `inset(0 ${100 - prog(t, 0.05, 0.6) * 100}% 0 0)`;
        pop(s.name, prog(t, 0.25, 0.7));
        pop(s.role, prog(t, 0.4, 0.85));
      },
    },

    // one product screenshot in a window, with a slow push-in and an optional highlight box
    // props: { src, zoom (1.06), highlight: [x%, y%, w%, h%], highlightAt (seconds, default 1) }
    screenshot: {
      kind: 'product', aspect: 1.6, label: 'Product screenshot',
      build(root, { props }) {
        const win = el('div', 'ss-win', root);
        const bar = el('div', 'ss-bar', win);
        for (let i = 0; i < 3; i++) el('i', '', bar);
        const view = el('div', 'ss-view', win);
        const img = props.src ? pic(props.src, 'ss-img', view) : el('div', 'ss-missing', view, 'Add a screenshot: props.src');
        let hl = null;
        if (Array.isArray(props.highlight)) {
          const [x, y, w, h] = props.highlight;
          hl = el('div', 'ss-hl', view);
          Object.assign(hl.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' });
        }
        return { img, hl };
      },
      update(s, t, dur, { props }) {
        const z = 1 + ((props.zoom || 1.06) - 1) * clamp(t / Math.max(1, dur));
        s.img.style.transform = `scale(${z})`;
        if (s.hl) { const p = prog(t, props.highlightAt ?? 1, (props.highlightAt ?? 1) + 0.4); s.hl.style.opacity = p; s.hl.style.transform = `scale(${1.08 - 0.08 * p})`; }
      },
    },

    // a click-through: product frames shown in order across the overlay, each crossfading into the next
    // props: { frames: ["media/ui/step-1.webp", ...] }
    'click-through': {
      kind: 'product', aspect: 1.6, label: 'Product click-through',
      build(root, { props }) {
        const win = el('div', 'ss-win', root);
        const bar = el('div', 'ss-bar', win);
        for (let i = 0; i < 3; i++) el('i', '', bar);
        const view = el('div', 'ss-view', win);
        const frames = (props.frames || []).map(src => pic(src, 'ss-img ct-frame', view));
        if (!frames.length) el('div', 'ss-missing', view, 'Add frames: props.frames');
        return { frames };
      },
      update(s, t, dur) {
        const n = s.frames.length;
        if (!n) return;
        const each = dur / n;
        s.frames.forEach((f, i) => {
          const a = i * each;
          const fin = i === 0 ? 1 : clamp((t - a) / 0.3);
          f.style.opacity = t >= a ? fin : 0;
        });
      },
    },

    // big words that land one at a time
    // props: { lines: ["Every PR", "reviewed"], every: 0.18 (seconds between words) }
    'kinetic-text': {
      kind: 'animation', aspect: 1.6, label: 'Kinetic text',
      build(root, { props, title }) {
        const box = el('div', 'kt', root);
        const words = [];
        for (const line of props.lines || [title || 'Your line here']) {
          const row = el('div', 'kt-line', box);
          for (const w of String(line).split(/\s+/)) words.push(el('span', 'kt-w', row, w));
        }
        return { words };
      },
      update(s, t, dur, { props }) {
        const every = props.every ?? 0.18;
        s.words.forEach((w, i) => pop(w, prog(t, 0.1 + i * every, 0.45 + i * every)));
      },
    },

    // a short line of text on a card, for a callout or an explanation
    // props: { text: "...", kicker: "optional small line above" }
    callout: {
      kind: 'graphic', aspect: 1.25, label: 'Callout card',
      build(root, { props, title }) {
        const box = el('div', 'co', root);
        const kick = props.kicker ? el('div', 'co-kick', box, props.kicker) : null;
        const txt = el('div', 'co-txt', box, props.text || title || 'Your line here');
        return { box, kick, txt };
      },
      update(s, t) {
        pop(s.box, prog(t, 0, 0.35));
        if (s.kick) pop(s.kick, prog(t, 0.15, 0.5));
        pop(s.txt, prog(t, 0.25, 0.65));
      },
    },

    // a number that counts up, with a label under it
    // props: { value: 87, prefix: "", suffix: "%", label: "fewer alerts", decimals: 0 }
    stat: {
      kind: 'graphic', aspect: 1.6, label: 'Stat count-up',
      build(root, { props }) {
        const box = el('div', 'st', root);
        const num = el('div', 'st-num', box);
        const lab = el('div', 'st-lab', box, props.label || '');
        return { num, lab };
      },
      update(s, t, dur, { props }) {
        const v = (props.value ?? 100) * prog(t, 0.1, Math.min(1.4, dur * 0.6));
        s.num.textContent = `${props.prefix || ''}${v.toFixed(props.decimals || 0)}${props.suffix || ''}`;
        pop(s.lab, prog(t, 0.6, 1.1));
      },
    },
  };
})();
