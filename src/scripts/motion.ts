// 全站動畫控制：所有動畫都透過這個模組播放與停止
// 1. 在畫面上才播放：IntersectionObserver，離開畫面就暫停
// 2. 分頁不在前景（visibilitychange）時暫停所有循環
// 3. prefers-reduced-motion: reduce 或使用者在頁尾按了「暫停全站動畫」：不播放，直接顯示最後狀態
// 4. 循環動畫：區塊右上角的暫停／播放按鈕；滑鼠移上去或鍵盤 focus 到區塊內就暫停
// 5. 每個循環只有一個計時器，暫停時記下剩餘時間，恢復時從剩餘時間接著跑，不會疊加或加速
// 6. 同一個畫面內只讓一個循環在跑：優先權（priority）高的先，同優先權時露出面積最大的；其他循環維持暫停

const KEY = 'motion-paused';
const mq = matchMedia('(prefers-reduced-motion: reduce)');
const readPaused = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const writePaused = (v: boolean) => { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* 無法儲存時只影響這一頁 */ } };
let globalPaused = readPaused();

/** 可以播放動畫：沒有開減少動態效果，也沒有暫停全站動畫 */
export const allowed = () => !mq.matches && !globalPaused;
export const reducedMotion = () => mq.matches;
export const isGloballyPaused = () => globalPaused;

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
mq.addEventListener('change', changed);
document.addEventListener('visibilitychange', changed);
// 其他分頁切換了全站暫停，這一頁也跟著
addEventListener('storage', (e) => { if (e.key === KEY) { globalPaused = readPaused(); changed(); } });

export function setGlobalPaused(v: boolean) {
  globalPaused = v;
  writePaused(v);
  changed();
}
/** 狀態改變（減少動態效果、全站暫停、分頁可見度）時通知 */
export function onMotionChange(f: () => void) { listeners.add(f); }

/* ---------- 循環動畫 ---------- */

type Step = [number, () => void];
export interface LoopOptions {
  /** 用來判斷是否在畫面上的元素 */
  root: Element;
  /** 滑鼠、鍵盤暫停的範圍；預設同 root */
  area?: Element;
  /** 暫停／播放按鈕（需有 data-pause、data-play 兩個標籤文字） */
  button?: HTMLButtonElement | null;
  /** 一輪的長度（ms）與時間軸上的事件；沒有 steps 代表純 CSS 動畫（只切換 data-mo） */
  period?: number;
  steps?: Step[];
  /** 回到初始畫面：不能播放動畫時呼叫 */
  reset?: () => void;
  /** 同時出現在畫面上時誰先跑：數字大的先（預設 0），例如申請單演示優先於架構圖的流動虛線 */
  priority?: number;
}

const loops: Loop[] = [];
let active: Loop | null = null;

class Loop {
  vis = 0;
  user = false;
  hover = false;
  skipHover = false;
  focus = false;
  running = false;
  started = false;
  timer = 0;
  due = 0;
  left = -1;
  idx = 0;
  constructor(public o: LoopOptions) {}

  want() {
    return allowed() && !document.hidden && !this.user && !(this.hover && !this.skipHover) && !this.focus && this.vis > 0 && active === this;
  }

  sync() {
    const ok = allowed();
    const run = this.want();
    (this.o.root as HTMLElement).dataset.mo = !ok ? 'off' : run ? 'run' : 'pause';
    if (this.o.area && this.o.area !== this.o.root) (this.o.area as HTMLElement).dataset.mo = (this.o.root as HTMLElement).dataset.mo;
    if (!ok && (this.started || this.running)) {
      this.halt();
      this.idx = 0; this.left = -1; this.started = false;
      this.o.reset?.();
    } else if (run && !this.running) this.resume();
    else if (!run && this.running) this.pause();
    const b = this.o.button;
    if (b) {
      b.hidden = !ok;
      b.setAttribute('aria-pressed', String(this.user));
      b.setAttribute('aria-label', (this.user ? b.dataset.play : b.dataset.pause) ?? '');
      b.title = b.getAttribute('aria-label') ?? '';
    }
  }

  halt() { clearTimeout(this.timer); this.timer = 0; this.running = false; }

  resume() {
    this.running = true;
    const st = this.o.steps;
    if (!st?.length) return;
    this.started = true;
    this.arm(this.left >= 0 ? this.left : st[this.idx][0]);
    this.left = -1;
  }

  pause() {
    if (this.timer) this.left = Math.max(0, this.due - performance.now());
    clearTimeout(this.timer); this.timer = 0;
    this.running = false;
  }

  arm(ms: number) {
    clearTimeout(this.timer);
    this.due = performance.now() + ms;
    this.timer = window.setTimeout(() => this.fire(), ms);
  }

  fire() {
    this.timer = 0;
    const st = this.o.steps!;
    const [t, fn] = st[this.idx];
    fn();
    if (this.idx + 1 < st.length) { this.idx++; this.arm(st[this.idx][0] - t); }
    else { this.idx = 0; this.arm(this.o.period! - t + st[0][0]); }
  }
}

const pickActive = () => {
  let best: Loop | null = null;
  const pr = (l: Loop) => l.o.priority ?? 0;
  for (const l of loops) if (l.vis > 0 && (!best || pr(l) > pr(best) || (pr(l) === pr(best) && l.vis > best.vis))) best = l;
  active = best;
  loops.forEach((l) => l.sync());
};

const loopIO = new IntersectionObserver((es) => {
  es.forEach((e) => {
    const l = loops.find((x) => x.o.root === e.target);
    if (l) l.vis = e.isIntersecting ? e.intersectionRect.width * e.intersectionRect.height : 0;
  });
  pickActive();
}, { threshold: Array.from({ length: 11 }, (_, i) => i / 10) });

onMotionChange(() => loops.forEach((l) => l.sync()));

export function loop(o: LoopOptions) {
  const l = new Loop(o);
  loops.push(l);
  const area = o.area ?? o.root;
  const b = o.button;
  area.addEventListener('pointerenter', (e) => { if ((e as PointerEvent).pointerType !== 'touch') { l.hover = true; l.sync(); } });
  area.addEventListener('pointerleave', (e) => { if ((e as PointerEvent).pointerType !== 'touch') { l.hover = false; l.skipHover = false; l.sync(); } });
  // 只有鍵盤 focus（:focus-visible）才暫停；按鈕本身不算，才按得到「播放」
  area.addEventListener('focusin', (e) => {
    const t = e.target as Element;
    l.focus = t !== b && t.matches(':focus-visible');
    l.sync();
  });
  area.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as Node | null;
    if (!to || !area.contains(to)) { l.focus = false; l.sync(); }
  });
  b?.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    l.user = !l.user;
    // 按下播放時滑鼠還在區塊上：這次不因 hover 暫停，移開再回來才算
    if (!l.user && l.hover) l.skipHover = true;
    l.sync();
  });
  l.sync();
  loopIO.observe(o.root);
  return l;
}

/* ---------- 只播一次的動畫 ---------- */

export interface Ctx {
  /** ms 之後執行 */
  at(ms: number, fn: () => void): void;
  /** 從 delay 開始，dur 內每一幀呼叫 fn(0→1) */
  tween(dur: number, fn: (p: number) => void, delay?: number): void;
}
export interface OnceOptions {
  root: Element;
  /** 播放前的畫面（只在可以播放時才套用，沒有 JS 時內容照常顯示） */
  pre?: () => void;
  play: (c: Ctx) => void;
  /** 總長度（ms），時間到就呼叫 final */
  dur: number;
  /** 最後的畫面（也是減少動態效果時直接顯示的畫面）；要能重複呼叫 */
  final: () => void;
  margin?: string;
}

type OnceState = 'pre' | 'play' | 'done';
class Once {
  state: OnceState = 'done';
  visible = false;
  timers: number[] = [];
  rafs: number[] = [];
  constructor(public o: OnceOptions) {}
  clear() { this.timers.forEach(clearTimeout); this.rafs.forEach(cancelAnimationFrame); this.timers = []; this.rafs = []; }
  finish() { this.clear(); this.state = 'done'; this.o.final(); }
  arm() {
    if (!allowed()) { this.finish(); return; }
    this.clear();
    this.o.pre?.();
    this.state = 'pre';
    if (this.visible) this.start();
  }
  start() {
    if (this.state !== 'pre') return;
    if (!allowed()) { this.finish(); return; }
    this.state = 'play';
    const c: Ctx = {
      at: (ms, fn) => { this.timers.push(window.setTimeout(fn, ms)); },
      tween: (dur, fn, delay = 0) => {
        const go = () => {
          const t0 = performance.now();
          const tick = (now: number) => {
            const p = Math.min(1, (now - t0) / dur);
            fn(p);
            if (p < 1) this.rafs.push(requestAnimationFrame(tick));
          };
          this.rafs.push(requestAnimationFrame(tick));
        };
        if (delay) this.timers.push(window.setTimeout(go, delay)); else go();
      },
    };
    this.o.play(c);
    this.timers.push(window.setTimeout(() => this.finish(), this.o.dur));
  }
}

const onces: Once[] = [];
onMotionChange(() => onces.forEach((x) => { if (!allowed() && x.state !== 'done') x.finish(); }));

const ioFor = new Map<string, IntersectionObserver>();
const onceIO = (margin: string) => {
  let io = ioFor.get(margin);
  if (!io) {
    io = new IntersectionObserver((es) => es.forEach((e) => {
      const x = onces.find((o) => o.o.root === e.target);
      if (!x) return;
      x.visible = e.isIntersecting;
      if (e.isIntersecting) x.start();
      // 播到一半離開畫面：直接跳到最後狀態
      else if (x.state === 'play') x.finish();
    }), { rootMargin: margin });
    ioFor.set(margin, io);
  }
  return io;
};

export function once(o: OnceOptions) {
  const x = new Once(o);
  onces.push(x);
  x.arm();
  onceIO(o.margin ?? '0px 0px -12% 0px').observe(o.root);
  return { replay: () => x.arm() };
}

/* ---------- 小工具 ---------- */

export const ease = (p: number) => 1 - Math.pow(1 - p, 3);

type Num = { pre: string; n: number; dec: number; comma: boolean; post: string };
export function parseNum(s: string): Num | null {
  const m = s.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/);
  if (!m) return null;
  const raw = m[2];
  return { pre: m[1], n: Number(raw.replace(/,/g, '')), dec: (raw.split('.')[1] ?? '').length, comma: raw.includes(','), post: m[3] };
}
export function fmtNum(x: Num, v: number) {
  const s = v.toFixed(x.dec);
  const t = x.comma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: x.dec, maximumFractionDigits: x.dec }) : s;
  return x.pre + t + x.post;
}
/** 元素第一個有數字的文字節點（例如「32 ms」後面還接著走勢圖） */
export function numText(el: Element): Text | null {
  for (const n of Array.from(el.childNodes)) if (n.nodeType === 3 && /\d/.test(n.nodeValue ?? '')) return n as Text;
  return null;
}

/** 一組數字從 0 跑到原本的值：回傳 pre / run / final，給 once() 用 */
export function counters(nodes: Text[]) {
  const items = nodes.map((t) => ({ t, orig: t.data, n: parseNum(t.data) })).filter((x) => x.n);
  return {
    pre: () => items.forEach((x) => { x.t.data = fmtNum(x.n!, 0); }),
    run: (c: Ctx, dur: number, delay = 0) => c.tween(dur, (p) => items.forEach((x) => { x.t.data = p >= 1 ? x.orig : fmtNum(x.n!, x.n!.n * ease(p)); }), delay),
    final: () => items.forEach((x) => { x.t.data = x.orig; }),
  };
}

/** 長條從 0 長到原本的長度（transform: scaleX，原點在左） */
export function grow(els: Element[], dur: number) {
  const list = els as HTMLElement[];
  return {
    pre: () => list.forEach((e) => { e.style.transition = 'none'; e.style.transformOrigin = 'left center'; e.style.transform = 'scaleX(0)'; }),
    run: () => {
      list.forEach((e) => void e.getBoundingClientRect());
      list.forEach((e) => { e.style.transition = `transform ${dur}ms cubic-bezier(.2,.7,.3,1)`; e.style.transform = 'scaleX(1)'; });
    },
    final: () => list.forEach((e) => { e.style.transition = ''; e.style.transform = ''; e.style.transformOrigin = ''; }),
  };
}

/* ---------- 頁尾：暫停全站動畫 ---------- */

export function bindGlobalToggle(btn: HTMLButtonElement) {
  const sync = () => {
    btn.hidden = reducedMotion();
    btn.setAttribute('aria-pressed', String(globalPaused));
  };
  btn.addEventListener('click', () => setGlobalPaused(!globalPaused));
  onMotionChange(sync);
  sync();
}

/* ---------- 段落進場：往上 8px 淡入，只播一次 ---------- */

export function reveal(els: Element[]) {
  els.forEach((el) => {
    const e = el as HTMLElement;
    // 載入時已經在畫面內（或上方）的段落不做，避免一打開就閃一下
    if (e.getBoundingClientRect().top < innerHeight) return;
    once({
      root: e,
      margin: '0px 0px -8% 0px',
      dur: 320,
      pre: () => { e.classList.remove('mo-in'); e.classList.add('mo-rv'); },
      play: (c) => { void e.offsetWidth; e.classList.add('mo-in'); c.at(0, () => {}); },
      final: () => { e.classList.remove('mo-rv', 'mo-in'); },
    });
  });
}

/* ---------- 有先後順序的步驟：捲到畫面時依序亮起一次（全站規則 2） ---------- */
// 播放前 root 加上 mo-pre（各元件的 CSS 把還沒 .lit 的步驟變成次要文字色、連接線變灰）；
// 每一步把 .lit 加到那一步的元素上；全部亮完拿掉 mo-pre 與 .lit，回到原本的畫面（＝全部亮起的狀態）。
// order 在開始播放時才計算，可以依當下版面（例如手機版改成直式）決定順序。

export function seqLight(root: HTMLElement, order: () => Element[][], stepMs = 150) {
  const n = order().length;
  let lit: Element[] = [];
  const clear = () => { lit.forEach((e) => e.classList.remove('lit')); lit = []; };
  once({
    root,
    dur: n * stepMs + 250,
    pre: () => { clear(); root.classList.add('mo-pre'); },
    play: (c) => order().forEach((grp, i) => c.at(i * stepMs, () => grp.forEach((e) => { e.classList.add('lit'); lit.push(e); }))),
    final: () => { root.classList.remove('mo-pre'); clear(); },
  });
}

/* 等寬流程文字（Pipeline.astro）：每一步連同後面的箭頭一起亮起，每步 0.15 秒 */
export function pipeSeq(el: HTMLElement) {
  seqLight(el, () => [...el.querySelectorAll('.st')].map((s) => [s]));
}

/* ---------- 數字從 0 跑到目標值（0.8 秒，只播一次）；「+」「%」一直顯示 ---------- */

export function countUp(el: HTMLElement, dur = 800) {
  const tx = numText(el);
  if (!tx) return;
  const n = counters([tx]);
  once({
    root: el,
    dur: dur + 50,
    // 先固定寬度，數字變長時旁邊的單位不會被推動
    pre: () => { el.style.minWidth = `${Math.ceil(el.getBoundingClientRect().width)}px`; n.pre(); },
    play: (c) => n.run(c, dur),
    final: () => { n.final(); el.style.minWidth = ''; },
  });
}
