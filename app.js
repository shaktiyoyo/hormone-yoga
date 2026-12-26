{
const KEY = 'shiri-hormone-yoga-v1';
const PREVIEW = !!window.PREVIEW;
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 紀錄（只存在這支手機） ---------- */
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const arr = v => Array.isArray(v) ? v : [];
const strs = v => arr(v).filter(x => typeof x === 'string');
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const feel = v => ({ body: strs(obj(v).body), mood: strs(obj(v).mood) });
const KINDNAME = { class: '跟宥妤上課', self: '自主練習' };
const session = v => { v = obj(v); return { moves: strs(v.moves), before: feel(v.before), after: feel(v.after), note: typeof v.note === 'string' ? v.note : '',
  kind: KINDNAME[v.kind] ? v.kind : null, week: WEEKS[v.week - 1] ? v.week : null, date: /^\d{4}-\d\d-\d\d$/.test(v.date) ? v.date : null }; };
function clean(raw) {
  raw = obj(raw);
  const answers = {}, letters = {};
  for (const w of WEEKS) {
    const a = obj(raw.answers)[w.n]; if (typeof a === 'string') answers[w.n] = a;
    const l = obj(raw.letters)[w.n]; if (typeof l === 'string' && w.letter) letters[w.n] = l;
  }
  // 舊版只有一封信，放進第 1 週
  if (typeof raw.letter === 'string' && raw.letter && !letters[1]) letters[1] = raw.letter;
  const d = obj(raw.draft);
  return {
    answers, letters,
    custom: strs(raw.custom), draft: { ...session(d), ask: typeof d.ask === 'string' ? d.ask : '', id: Number.isFinite(d.id) ? d.id : null },
    asks: arr(raw.asks).filter(a => a && Number.isFinite(a.id) && typeof a.text === 'string').map(a => ({ id: a.id, week: WEEKS[a.week - 1] ? a.week : 1, text: a.text,
      log: Number.isFinite(a.log) ? a.log : null, done: a.done === true, reply: typeof a.reply === 'string' ? a.reply : '' })),
    logs: arr(raw.logs).filter(l => l && Number.isFinite(l.id)).map(l => { const s = session(l); return { ...s, id: l.id, kind: s.kind || 'self', week: s.week || 1, date: s.date || iso(new Date(l.id)) }; }),
    sits: arr(raw.sits).filter(s => s && Number.isFinite(s.id) && s.min > 0).map(s => ({ id: s.id, min: Number(s.min) })),
    min: MINS.includes(raw.min) ? raw.min : MINS[0],
  };
}
function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return clean(null); } }
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch (e) { toast('這個瀏覽器無法保存紀錄，請改用 Safari 或 Chrome 開啟'); return false; }
}
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }

/* ---------- 日期與週次 ---------- */
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
const openAll = () => PREVIEW || Date.now() < day(OPEN_ALL_BEFORE); // 八週都打開時，紀錄歸在她選的那一週
const isOpen = w => openAll() || Date.now() >= day(w.date);
let peekClosed = false; // 試用版用來預覽結業後的畫面
const closed = () => PREVIEW ? peekClosed : Date.now() >= day(CLOSE.date);
const nowWeek = () => Math.max(1, ...WEEKS.filter(w => Date.now() >= day(w.date)).map(w => w.n));
const inBreak = () => { const b = day(BREAK.date), next = WEEKS.find(w => day(w.date) > b); return Date.now() >= b && Date.now() < day(next.date); };
const W = n => WEEKS[n - 1];
const weekOf = date => Math.max(1, ...WEEKS.filter(w => date >= w.date).map(w => w.n));

/* ---------- 一週的練習：上課一次、自主練習兩次，之後都是多陪自己的 ---------- */
const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id;
function weekLogs(n) {
  const logs = S.logs.filter(l => l.week === n).sort(byDate), cls = logs.filter(l => l.kind === 'class'), self = logs.filter(l => l.kind === 'self');
  const slots = [['class', '跟宥妤上課', cls[0]], ['self', '自主練習 1', self[0]], ['self', '自主練習 2', self[1]]];
  const extra = [...cls.slice(1), ...self.slice(2)].sort(byDate);
  // 花：0 還沒長出來、1 花苞、2 半開、3 盛開
  return { slots, extra, level: self.length >= 2 ? 3 : self.length ? 2 : cls.length ? 1 : 0 };
}
const level = n => weekLogs(n).level;
const LEVELS = ['第一次練習後，會長出小小的花苞。', '花苞長出來了。', '花，開了一半。', '這一週的花，為妳盛開了。'];
// 沒有特別選擇時，依當下的日期與紀錄決定
function draftInfo() {
  const d = S.draft, week = d.week || (openAll() ? sel : nowWeek()), w = W(week), next = W(week + 1), today = iso(new Date());
  const inside = !PREVIEW && openAll() || (week === 1 && !PREVIEW || today >= w.date) && (!next || today < next.date);
  return { week, kind: d.kind || (weekLogs(week).slots[0][2] ? 'self' : 'class'), date: d.date || (inside ? today : w.date) };
}

// 靜心這一組隨週次更換，以這筆紀錄所屬的那一週為準
function moveGroups() {
  const w = W(draftInfo().week);
  const own = isOpen(w) && w.calm.length;
  const arrow = (isOpen(w) ? w : W(1)).arrow.map(m => [m]), poses = isOpen(w) && w.poses || [];
  return [...MOVES.map(g => g.title === '體位法' ? { ...g, items: [...g.items, ...arrow, ...poses] } : g), { title: own ? `第 ${w.n} 週的靜心` : '靜心', items: own ? w.calm : CALM }];
}

let tab = 'week', sel = nowWeek();

/* ---------- 花：每週一種 ---------- */
const KINDS = [
  { p: 5, w: 15, h: 34, c: ['#f7c4b4', '#e58f86'] }, { p: 8, w: 9, h: 36, c: ['#fbdcd6', '#e6a0a6'] },
  { p: 6, w: 13, h: 37, c: ['#fbd3b0', '#e99f74'] }, { p: 12, w: 7, h: 37, c: ['#fbe0a9', '#e5ab56'] },
  { p: 5, w: 18, h: 32, c: ['#eccbe0', '#bd84ac'] }, { p: 7, w: 12, h: 35, c: ['#fff0ec', '#eab5ad'] },
  { p: 10, w: 10, h: 38, c: ['#f4aeb4', '#c65f73'] }, { p: 14, w: 9, h: 40, c: ['#fbcdbf', '#c9586b'] },
];
let gid = 0;
// lv：0 線稿、1 花苞、2 半開、3 盛開；open 0–1 是靜坐時盛開的程度
function flower(n, lv, open = 1) {
  const k = KINDS[n - 1], id = 'g' + (++gid), s = .3 + .7 * open;
  const petal = (h, w) => `M0 0C${-w * 1.3} ${-h * .4} ${-w} ${-h} 0 ${-h}C${w} ${-h} ${w * 1.3} ${-h * .4} 0 0Z`;
  const ring = (h, w, off, extra) => Array.from({ length: k.p }, (_, i) =>
    `<path d="${petal(h, w)}" transform="rotate(${(360 / k.p) * i + off})" ${extra}/>`).join('');
  if (!lv) return `<g fill="#fffaf8" stroke="#d8b7a6" stroke-width="1.6">${ring(k.h * .72, k.w * .72, 0, '')}<circle r="5"/></g>`;
  const grad = `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" r="${k.h}"><stop offset=".1" stop-color="${k.c[1]}"/><stop offset="1" stop-color="${k.c[0]}"/></radialGradient></defs>`;
  if (lv < 3) {
    const [angles, h, w] = lv === 1 ? [[-13, 13, 0], 30, 9] : [[-62, 62, -38, 38, -16, 16, 0], 38, Math.max(9, k.w * .8)];
    return `${grad}<g transform="translate(0 ${lv === 1 ? 14 : 16})"><g fill="url(#${id})" stroke="${k.c[1]}" stroke-opacity=".6" stroke-width=".8">${angles.map(a => `<path d="${petal(h, w)}" transform="rotate(${a})"/>`).join('')}</g><path d="M-9 -7Q-6 4 0 5Q6 4 9 -7Q4 -3 0 -8Q-4 -3 -9 -7Z" fill="#8a9a6b"/></g>`;
  }
  return `${grad}
    <g transform="scale(${s})"><g fill="url(#${id})" stroke="${k.c[1]}" stroke-opacity=".45" stroke-width=".7">${ring(k.h, k.w, 0, '')}${ring(k.h * .66, k.w * .75, 180 / k.p, '')}</g>
    <circle r="6" fill="#e3a94f"/>${Array.from({ length: 7 }, (_, i) => `<circle r="1.7" cx="0" cy="-6.5" fill="#f8dc8e" transform="rotate(${i * 51.4})"/>`).join('')}</g>`;
}

/* ---------- 各頁 ---------- */
const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const inLine = /\bLine\//i.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const weekStrip = () => `<div class="weeks pad" role="group" aria-label="選擇週次">${WEEKS.map(w =>
  `<button type="button" data-sel="${w.n}" aria-current="${w.n === sel}" aria-label="第 ${w.n} 週 ${w.theme}，${LEVELS[level(w.n)]}"><svg viewBox="-42 -42 84 84" aria-hidden="true">${flower(w.n, level(w.n))}</svg><b>${w.n}</b></button>`).join('')}</div>`;

function openNote() {
  if (PREVIEW || standalone) return '';
  if (inLine) { const u = new URL(location.href); u.hash = ''; u.searchParams.set('openExternalBrowser', '1');
    return `<div class="note pad small">妳正在 LINE 裡開啟。為了讓紀錄好好留著，請<a href="${esc(u.href)}">改用手機瀏覽器開啟</a>，再加到主畫面。<br>如果沒有反應，請點畫面右上角的選單，選擇用瀏覽器開啟。</div>`; }
  return `<div class="note small">開始記錄之前，請先把這一頁加到手機主畫面，之後都從主畫面打開，紀錄才會留在同一個地方。<br><button type="button" class="link" data-go="garden" data-open="install">看看怎麼加</button></div>`;
}

const pages = {
  week() {
    const w = W(sel), open = isOpen(w), d = day(w.date);
    return `<header class="hero pad"><div class="brand">蒔日大地女人　荷爾蒙瑜伽</div>
      <div><p>第 ${w.n} 週　${md(d)}（三）</p><h1>${w.theme}</h1><p class="sub">${w.sub}</p></div></header>
      ${weekStrip()}<div class="pad">${openNote()}
      ${inBreak() ? `<section><h2>${BREAK.title}</h2><p>${BREAK.text}</p><div class="sutra"><q>${BREAK.sutra}</q><cite>${BREAK.ref}</cite></div></section>` : ''}
      ${open ? `<article class="sutra"><q>${w.sutra}</q><cite>${w.ref}<br><i lang="sa-Latn">${w.sans}</i></cite></article>
      ${weekPractice(w)}
      <section><h2>帶著這句經文，看看自己</h2><p>${w.ask}</p>
      <div class="btns"><button type="button" class="btn line" data-go="write">${S.answers[w.n] ? '繼續書寫' : '開始書寫'}</button><button type="button" class="btn line" data-go="write" data-open="letters">${w.letter ? `寫第 ${w.n} 封信給自己` : '重讀寫給自己的信'}</button></div></section>`
      : `<div class="sutra"><q>這張智慧卡，會在 ${md(d)} 為妳打開。</q></div><section><p class="soft">在那之前，隨時都可以靜靜坐一會兒。</p><div class="btns"><button type="button" class="btn line" data-go="sit">去靜坐</button></div></section>`}
      </div>`;
  },

  practice() {
    if (closed()) return `<div class="pad top"><div class="sutra rest"><svg viewBox="-42 -42 84 84" aria-hidden="true">${flower(8, 3)}</svg><h1>${CLOSE.title}</h1><p>${CLOSE.text}</p></div>
      <section><p>${CLOSE.invite}</p><div class="btns"><button type="button" class="btn" data-go="sit">靜靜坐一會兒</button><button type="button" class="btn line" data-go="garden">看看我的足跡</button></div></section>${askPart()}</div>`;
    const d = S.draft, info = draftInfo(), groups = moveGroups(), known = groups.flatMap(g => g.items.map(i => i[0]));
    const own = [...new Set([...S.custom, ...d.moves])].filter(m => !known.includes(m));
    const item = ([m, tip]) => `<li><button type="button" class="m" data-move="${esc(m)}" aria-pressed="${d.moves.includes(m)}"><span class="tick">${check}</span><span>${esc(m)}${tip ? `<small>${esc(tip)}</small>` : ''}</span></button>${S.custom.includes(m) ? `<button type="button" class="x" data-rm="${esc(m)}" aria-label="移除 ${esc(m)}">移除</button>` : ''}</li>`;
    const group = (g, i) => `<div class="ghead"><h3>${g.title}</h3>${g.items.length && i >= 0 ? `<button type="button" class="link" data-group="${i}" aria-label="${g.title}全部勾選">${g.items.every(x => d.moves.includes(x[0])) ? '全部取消' : '全部勾選'}</button>` : ''}</div><ul class="moves">${g.items.map(item).join('')}</ul>`;
    const feelings = (when, title) => `<section><h2>${title}</h2>
      <p class="lab" id="l-${when}-b">身體</p><div class="chips" role="group" aria-labelledby="l-${when}-b">${BODY.map(x => chip(when, 'body', x)).join('')}</div>
      <p class="lab" id="l-${when}-m">心情</p><div class="chips" role="group" aria-labelledby="l-${when}-m">${MOOD.map(x => chip(when, 'mood', x)).join('')}</div></section>`;
    const chip = (when, k, x) => `<button type="button" data-feel="${when}.${k}" data-v="${x}" aria-pressed="${d[when][k].includes(x)}">${x}</button>`;
    return `<div class="pad top"><header class="head"><h1>${d.id ? '修改這次練習' : '記錄一次練習'}</h1><p>第 ${info.week} 週　${W(info.week).theme}</p></header>
      <section style="margin-top:20px"><p class="lab" id="l-kind">這次是</p><div class="chips" role="group" aria-labelledby="l-kind">${Object.entries(KINDNAME).map(([k, t]) => `<button type="button" data-kind="${k}" aria-pressed="${k === info.kind}">${t}</button>`).join('')}</div>
      <label class="lab" for="date">練習日期</label><input type="date" id="date" value="${info.date}" ${PREVIEW ? '' : `max="${iso(new Date())}"`}></section>
      ${feelings('before', '練習前，我感覺')}
      <section><h2>這次練習了</h2>${groups.map(group).join('')}${own.length ? group({ title: '我加入的動作', items: own.map(m => [m]) }, -1) : ''}
      <form class="add" id="addform"><input type="text" id="addmove" maxlength="30" aria-label="加入動作名稱" placeholder="加入我練習的動作" enterkeyhint="done"><button>加入</button></form></section>
      ${feelings('after', '練習後，我感覺')}
      <section><h2><label for="note">練習心得</label></h2><textarea id="note" placeholder="今天，身體想對我說的話">${esc(d.note)}</textarea></section>
      <section><h2><label for="ask">想問宥妤的問題</label></h2><p class="small soft">沒有問題可以空著。收進紀錄後，會列在這一頁的最下面，方便妳貼到課程群組。</p><textarea id="ask" style="min-height:96px" placeholder="例如：做橋式的時候，我的下背有點緊，可以怎麼調整？">${esc(d.ask)}</textarea></section>
      <div class="btns"><button type="button" class="btn" data-savelog>${d.id ? '存好修改' : '收進我的紀錄'}</button>${d.id ? '<button type="button" class="link" data-cancel>不改了</button>' : ''}</div>
      <p class="small soft" style="margin-top:18px">若感到不適，請停下來休息。</p>
      ${askPart()}</div>`;
  },

  write() {
    const w = W(sel), open = isOpen(w);
    return `<div class="pad top"><header class="head"><h1>書寫空間</h1><p>寫給自己看的，怎麼寫都可以。</p></header></div>
      <div style="height:52px"></div>${weekStrip()}
      <div class="pad"><section><p class="soft small">第 ${w.n} 週　${w.theme}</p>
      ${open ? `<blockquote><q>${w.sutra}</q><cite>${w.ref}</cite></blockquote><p><label for="answer">${w.ask}</label></p><textarea id="answer" style="min-height:220px" placeholder="慢慢寫，不急">${esc(S.answers[w.n])}</textarea><p class="saved small soft" id="saved"></p>`
      : `<h2>這一週的提問，會在 ${md(day(w.date))} 打開。</h2>`}</section>
      ${open ? letterPart(w) : ''}</div>`;
  },

  sit() {
    return `<div class="pad top sit"><header class="head"><h1>靜靜坐一會兒</h1><p id="sitsub">選一段時間，陪自己坐下來。</p></header>
      <svg class="bloom" viewBox="-46 -46 92 92" aria-hidden="true" id="bloom"></svg>
      <div class="time" id="time" role="timer"></div>
      <div id="sitctl"></div>
      <p class="small soft" style="margin-top:22px">開始與結束時會有頌缽聲，請打開手機音量。</p></div>`;
  },

  garden() {
    const n = WEEKS.filter(w => level(w.n) === 3).length, mins = S.sits.reduce((a, s) => a + s.min, 0);
    const all = [...S.logs.map(l => ({ ...l, t: 'log' })), ...S.sits.map(s => ({ ...s, date: iso(new Date(s.id)), t: 'sit' }))].sort((a, b) => byDate(b, a));
    return `<div class="pad top"><header class="head"><h1>我的練習護照</h1><p>${n === 8 ? '八朵花都開了。謝謝妳，一路陪著自己。' : S.logs.length ? '每一次練習，花都會再打開一點。' : '每完成一週，就點亮一朵花。'}</p></header></div>
      <div class="garden">${garden()}</div>
      <div class="pad"><div class="stats"><div><b>${n}</b>朵盛開</div><div><b>${S.logs.length}</b>次練習</div><div><b>${mins}</b>分鐘靜坐</div></div>
      <section><h2>我的足跡</h2>${all.length ? all.map(logItem).join('') : '<p class="soft">第一次練習之後，足跡會出現在這裡。</p>'}</section>
      <section><h2>保存與說明</h2>
      <details id="install"><summary>加到手機主畫面</summary><div class="small"><b>iPhone</b><ol><li>用 Safari 開啟這一頁</li><li>點「分享」圖示</li><li>選「加入主畫面」</li></ol><b>Android</b><ol><li>用 Chrome 開啟這一頁</li><li>點右上角的選單</li><li>選「加到主畫面」</li></ol><p>加好之後，請都從主畫面的圖示打開。</p></div></details>
      <details id="backup"><summary>備份我的紀錄</summary><div><p class="small">紀錄只存在這支手機裡，只有妳自己看得到。換手機或清除瀏覽資料之前，請先備份。</p>
      <div class="btns">${PREVIEW ? '' : '<button type="button" class="btn line" data-file>存成備份檔</button>'}<button type="button" class="btn line" data-copy="backup">複製備份碼</button><button type="button" class="btn line" data-copy="text">複製成文字，自己收藏</button></div><textarea id="copybox" readonly hidden aria-label="要複製的內容"></textarea></div></details>
      <details><summary>從備份找回紀錄</summary><div><p class="small">選擇備份檔，或貼上備份碼。這支手機上原有的紀錄會保留，並加入備份裡的內容。</p>
      <div class="btns"><button type="button" class="btn line" data-pick>選擇備份檔</button></div><input type="file" id="file" accept=".json,application/json" hidden>
      <textarea id="paste" style="min-height:96px" aria-label="貼上備份碼" placeholder="把備份碼貼在這裡"></textarea><div class="btns"><button type="button" class="btn line" data-restore>找回紀錄</button></div></div></details>
      <details><summary>練習前請先確認</summary><div class="small"><p>若有以下情況，請先不要練習荷爾蒙瑜伽：</p><ul><li>嚴重的子宮內膜異位症、子宮肌瘤，或雌激素敏感型乳癌：建議改上一般瑜伽</li><li>任何與荷爾蒙相關的癌症：請先諮詢醫師</li><li>手術後，傷口尚未癒合</li><li>懷孕期間</li><li>急性精神病</li></ul></div></details>
      </section></div>`;
  },
};

/* ---------- 問過的問題：在「練習」頁填寫，也列在那一頁的最下面。只有這裡的文字會被複製到群組 ---------- */
let askEdit = null;
const justDone = new Set(); // 剛標記已解答的先留在原位，才能寫下回答
const asksBy = done => S.asks.filter(a => done === (a.done && !justDone.has(a.id)) && !(S.draft.id && a.log === S.draft.id)).sort((a, b) => a.week - b.week || a.id - b.id);
const askText = () => `我的練習提問\n${asksBy(false).filter(a => !a.done).map((a, i) => `${i + 1}. （第 ${a.week} 週）${a.text}`).join('\n')}`;
function askPart() {
  const open = asksBy(false), past = asksBy(true);
  if (!open.length && !past.length) return '';
  if (closed()) return `<section id="asks"><h2>問過的問題</h2>${[...open, ...past].map(a => `<article class="ask"><p>${esc(a.text)}</p>${a.reply ? `<p class="soft">${esc(a.reply)}</p>` : ''}</article>`).join('')}</section>`;
  const item = a => a.id === askEdit
    ? `<article class="ask"><textarea id="editask" aria-label="修改問題">${esc(a.text)}</textarea><div class="acts"><button type="button" class="link" data-asksave="${a.id}">存好修改</button><button type="button" class="link" data-askcancel>不改了</button></div></article>`
    : `<article class="ask"><p>${esc(a.text)}</p><p class="small soft">第 ${a.week} 週${a.done ? '　已解答' : ''}</p>
      ${a.done ? `<label class="lab" for="r-${a.id}">宥妤的回答</label><textarea id="r-${a.id}" data-reply="${a.id}" placeholder="把聽到的提醒記下來">${esc(a.reply)}</textarea>` : ''}
      <div class="acts"><button type="button" class="link" data-askdone="${a.id}">${a.done ? '還想再問' : '標記已解答'}</button><button type="button" class="link" data-askedit="${a.id}">修改</button><button type="button" class="link" data-askdel="${a.id}">刪除</button></div></article>`;
  return `<section id="asks" tabindex="-1"><h2>問過的問題</h2>${open.map(item).join('')}
    ${open.some(a => !a.done) ? '<div class="btns"><button type="button" class="btn line" data-askcopy>複製問題，貼到群組</button></div>' : ''}<textarea id="askbox" readonly hidden aria-label="要複製的問題"></textarea>
    ${past.length ? `<details id="pastasks" style="margin-top:20px"${past.some(a => a.id === askEdit) ? ' open' : ''}><summary>已解答的問題（${past.length}）</summary><div>${past.map(item).join('')}</div></details>` : ''}</section>`;
}

const DEAR = '親愛的自己：';
const written = () => WEEKS.filter(w => w.letter && S.letters[w.n]?.trim());
function letterPart(w) {
  const backup = '<button type="button" class="link" data-go="garden" data-open="backup">備份我的紀錄</button>';
  if (w.letter) return `<section class="letter" id="letters"><h2><label for="letter">第 ${w.n} 封信</label></h2><p>寫給自己，幾行就好。第八週的女人圈，我們會一起重讀。</p>
    <p class="dear">${DEAR}<br>${w.letter}</p><textarea id="letter" placeholder="想說的話">${esc(S.letters[w.n])}</textarea><p class="saved small soft" id="saved2"></p></section>
    ${w.n === 7 ? `<div class="note small">下週就是女人圈了。信只存在這支手機裡，先備份一次，讓它們安心陪妳到最後。<br>${backup}</div>` : ''}`;
  const list = written();
  return `<section id="letters"><h2>重讀，寫給自己的信</h2><p>${list.length ? `這一路上，妳為自己寫下了 ${list.length} 封信。慢慢讀，看見自己的成長與蛻變。` : '現在想寫也可以。點上面的任何一週，寫一封信給自己。'}</p></section>
    ${list.map(x => `<article class="letter"><h2>第 ${x.n} 封信</h2><p class="small soft">${x.theme}　${x.sub}</p><p class="dear">${DEAR}<br>${x.letter}</p><p class="body">${esc(S.letters[x.n])}</p></article>`).join('')}`;
}
const lastDay = () => { const d = day(CLOSE.date); d.setDate(d.getDate() - 1); return md(d); };
function weekPractice(w) {
  const { slots, extra, level: lv } = weekLogs(w.n);
  if (closed()) { // 結業後只留下回顧
    const done = S.logs.filter(l => l.week === w.n).sort(byDate);
    return done.length ? `<section><div class="grow"><svg viewBox="-42 -42 84 84" aria-hidden="true">${flower(w.n, lv)}</svg><div><h2>這週走過的練習</h2><p class="soft">${LEVELS[lv]}</p></div></div>
      <ul class="moves">${done.map(l => `<li class="past">${KINDNAME[l.kind]}<small>${[dayText(l.date), ...feelList(l.after)].slice(0, 4).map(esc).join('　')}</small></li>`).join('')}</ul></section>` : '';
  }
  const row = (kind, name, l) => `<li><button type="button" class="m" ${l ? `data-edit="${l.id}"` : `data-new="${kind}"`} ${l ? 'data-done' : ''}><span class="tick">${check}</span><span>${name}<small>${l ? [dayText(l.date), ...feelList(l.after)].slice(0, 4).map(esc).join('　') : '點這裡記錄'}</small></span></button></li>`;
  return `<section><div class="grow"><svg viewBox="-42 -42 84 84" aria-hidden="true">${flower(w.n, lv)}</svg><div><h2>這週的練習</h2><p class="soft">${LEVELS[lv]}${extra.length ? `還多陪了自己 ${extra.length} 次。` : ''}</p></div></div>
    <ul class="moves">${slots.map(s => row(...s)).join('')}${extra.map(l => row(l.kind, KINDNAME[l.kind], l)).join('')}</ul>
    <div class="btns"><button type="button" class="btn" data-new="${slots[0][2] ? 'self' : slots[1][2] ? 'self' : 'class'}">${slots.every(s => s[2]) ? '再記一次練習' : '記錄一次練習'}</button></div>
    ${w.n === 8 ? `<p class="small soft" style="margin-top:14px">動作與呼吸的練習內容會開放到 ${lastDay()}。之後，讓身體自己記得。</p>` : ''}</section>`;
}

function garden() {
  const xs = [30, 74, 118, 162, 206, 250, 294, 334], ys = [128, 82, 140, 70, 118, 64, 134, 88];
  return `<svg viewBox="0 0 364 250" role="group" aria-label="八週花園"><path d="M0 214Q90 196 182 212T364 206V250H0Z" fill="#e9c9b8"/>
    ${WEEKS.map((w, i) => { const x = xs[i], y = ys[i], lv = level(w.n), on = lv > 0, g = on ? '#8a9a6b' : '#d8c3b0';
      return `<g data-week="${w.n}" tabindex="0" role="button" aria-label="第 ${w.n} 週 ${w.theme}，${LEVELS[lv]}"><rect x="${x - 22}" y="${y - 36}" width="44" height="${250 - y + 36}" fill="none" pointer-events="all"/>
      <path d="M${x} ${y}Q${x + (i % 2 ? 7 : -7)} ${(y + 216) / 2} ${x} 216" fill="none" stroke="${g}" stroke-width="2.4"/><path d="M${x} 190q${i % 2 ? 16 : -16} -4 ${i % 2 ? 18 : -18} -20q${i % 2 ? -16 : 16} 2 ${i % 2 ? -18 : 18} 20" fill="${g}"/>
      <g transform="translate(${x} ${y}) scale(${on ? .74 : .6})">${flower(w.n, lv)}</g><text x="${x}" y="238" text-anchor="middle" font-size="13" fill="#6b4a40">${w.theme}</text></g>`; }).join('')}</svg>`;
}

const dayText = s => { const d = day(s); return `${md(d)}（${'日一二三四五六'[d.getDay()]}）`; };
const feelList = f => [...f.body, ...f.mood];
const feelText = f => feelList(f).join('、');
function logItem(l) {
  if (l.t === 'sit') return `<article class="log"><h3>${dayText(l.date)}</h3><p>靜坐 ${l.min} 分鐘</p></article>`;
  const b = feelText(l.before), a = feelText(l.after);
  return `<article class="log"><h3>${dayText(l.date)}　${KINDNAME[l.kind]}</h3><p class="small soft">第 ${l.week} 週　${W(l.week).theme}</p>${l.moves.length && !closed() ? `<p>${esc(l.moves.join('、'))}</p>` : ''}
    ${b ? `<p class="small soft">練習前　${esc(b)}</p>` : ''}${a ? `<p class="small soft">練習後　${esc(a)}</p>` : ''}${l.note ? `<p>${esc(l.note)}</p>` : ''}
    <div class="acts">${closed() ? '' : `<button type="button" class="link" data-edit="${l.id}">修改</button>`}<button type="button" class="link" data-del="${l.id}">刪除</button></div></article>`;
}

/* ---------- 導覽 ---------- */
const ico = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS = [
  ['week', '本週', '<rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M9 9h6M9 13h4"/>'],
  ['practice', '練習', '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.4l2.8 2.8L16 9.6"/>'],
  ['write', '書寫', '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/><path d="M13 20h6"/>'],
  ['sit', '靜坐', '<circle cx="12" cy="6" r="2.6"/><path d="M12 10c-3 0-4 3-4.6 6M12 10c3 0 4 3 4.6 6M4 18.5c3-3 13-3 16 0-3 2-13 2-16 0z"/>'],
  ['garden', '護照', '<circle cx="12" cy="9" r="2"/><path d="M12 7c-3-6 3-6 0 0zM14 9c6-3 6 3 0 0zM12 11c3 6-3 6 0 0zM10 9c-6 3-6-3 0 0zM12 14v7"/>'],
];
function render(top) {
  app.innerHTML = (PREVIEW ? `<div class="try">試用版：${closed() ? '這是結業後的畫面' : '八週內容都先打開給妳看'}<button type="button" data-peek>${closed() ? '回到課程中' : '看結業後的畫面'}</button></div>` : '') + pages[tab]();
  $('#nav').innerHTML = TABS.map(([k, t, d]) => `<button type="button" data-go="${k}" ${k === tab ? 'aria-current="page"' : ''}>${ico(d)}${t}</button>`).join('');
  if (tab === 'sit') drawSit();
  if (top) scrollTo(0, 0);
}
function go(t) { tab = t; render(true); try { history.replaceState(null, '', '#' + t); } catch (e) {} }

/* ---------- 冥想計時器 ---------- */
const T = { state: 'idle', left: 0, end: 0, total: 0, tick: null, lock: null, audio: null };
// 整段靜坐是同一個音檔：開始的頌缽、完全無聲的中間、結束的頌缽。這樣手機鎖屏後，系統仍會把它播完。
const RATE = 8000;
// 頌缽：每個泛音由兩個極接近的音組成，聽起來會緩緩起伏；低音留得最久
const BOWL = [[196, .09, 7, .5], [531, .05, 4.5, .8], [995, .01, 2, 1.2]]; // 頻率、音量、餘音秒數、起伏
const BOWL_SEC = 20;
function bowl() {
  return Int16Array.from({ length: BOWL_SEC * RATE }, (_, i) => {
    const t = i / RATE, fade = Math.sin(Math.PI / 2 * Math.min(1, t / .6)) ** 2 * Math.min(1, (BOWL_SEC - t) / 3); // 聲音緩緩浮現，不突然
    return 32767 * fade * BOWL.reduce((s, [f, g, d, beat]) => s + g * Math.exp(-t / d) * (.6 * Math.sin(2 * Math.PI * f * t) + .4 * Math.sin(2 * Math.PI * (f + beat) * t)), 0);
  });
}
function track(min) {
  const ring = bowl(), quiet = new Int16Array(20 * RATE); // 中間完全無聲
  const parts = [ring, ...Array(min * 3 - 1).fill(quiet), ring];
  const size = parts.reduce((s, p) => s + p.byteLength, 0), h = new DataView(new ArrayBuffer(44));
  const str = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); h.setUint32(4, 36 + size, true); str(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, RATE, true); h.setUint32(28, RATE * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, size, true);
  return new Blob([h, ...parts], { type: 'audio/wav' });
}
function silence() { if (T.audio) { T.audio.pause(); URL.revokeObjectURL(T.audio.src); T.audio = null; } }
const play = () => T.audio?.play().catch(() => {});
function lockScreen() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: `靜坐 ${T.total} 分鐘`, artist: '荷爾蒙瑜伽' });
    const on = (name, state, f) => navigator.mediaSession.setActionHandler(name, () => { if (T.state === state) { f(); if (tab === 'sit') drawSit(); } });
    on('pause', 'run', sit.pause); on('play', 'pause', sit.resume);
  } catch (e) {}
}
// 來電等情況會中斷聲音，回到這一頁時接回正確的位置
function resync() { const a = T.audio; if (a?.paused && !a.ended) { a.currentTime = T.total * 60 - secs(); play(); } }
async function wake(on) {
  try {
    if (on) { const l = await navigator.wakeLock.request('screen'); if (T.state === 'run') T.lock = l; else l.release(); }
    else { T.lock?.release(); T.lock = null; }
  } catch (e) {}
}
const secs = () => T.state === 'idle' ? S.min * 60 : Math.max(0, Math.ceil((T.state === 'run' ? T.end - Date.now() : T.left) / 1000));
function drawTime() {
  if (tab !== 'sit') return;
  const s = secs(), prog = T.state === 'idle' || T.state === 'done' ? 1 : 1 - s / (T.total * 60);
  $('#time').textContent = T.state === 'done' ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('#bloom').innerHTML = flower(sel, 3, prog);
}
function drawSit() {
  drawTime();
  $('#sitsub').textContent = { idle: '選一段時間，陪自己坐下來。', run: '花會隨著時間，慢慢打開。', pause: '沒關係，停一下。', done: `謝謝妳，為自己坐了 ${T.total} 分鐘。` }[T.state];
  $('#sitctl').innerHTML = {
    idle: () => `<div class="mins" role="group" aria-label="選擇分鐘">${MINS.map(m => `<button type="button" data-min="${m}" aria-pressed="${m === S.min}" >${m} 分鐘</button>`).join('')}</div><div class="btns"><button type="button" class="btn" data-t="start">開始</button></div>`,
    run: () => '<div class="btns"><button type="button" class="btn line" data-t="pause">暫停</button><button type="button" class="link" data-t="stop">先到這裡</button></div>',
    pause: () => '<div class="btns"><button type="button" class="btn" data-t="resume">繼續</button><button type="button" class="link" data-t="stop">先到這裡</button></div>',
    done: () => `<div class="btns"><button type="button" class="btn" data-go="${closed() ? 'write' : 'practice'}">記下現在的感受</button><button type="button" class="link" data-t="reset">再坐一次</button></div>`,
  }[T.state]();
}
function run() { T.state = 'run'; T.end = Date.now() + T.left; clearInterval(T.tick); T.tick = setInterval(tickSit, 500); wake(true); }
function finish(min) { clearInterval(T.tick); wake(false); T.total = min; T.state = 'done'; S.sits.push({ id: Date.now(), min }); save(); }
function tickSit() {
  if (T.state !== 'run') return;
  if (Date.now() >= T.end) { resync(); finish(T.total); if (tab === 'sit') drawSit(); else toast('靜坐時間到了'); }
  else drawTime();
}
const sit = {
  start() { silence(); T.total = S.min; T.left = S.min * 60000; try { T.audio = new Audio(URL.createObjectURL(track(S.min))); } catch (e) {} play(); lockScreen(); run(); },
  pause() { T.left = Math.max(0, T.end - Date.now()); T.state = 'pause'; clearInterval(T.tick); T.audio?.pause(); wake(false); },
  resume() { play(); run(); },
  stop() { const left = T.state === 'run' ? T.end - Date.now() : T.left, m = Math.floor((T.total * 60000 - left) / 60000); clearInterval(T.tick); silence(); if (m >= 1) finish(m); else { T.state = 'idle'; wake(false); } },
  reset() { T.state = 'idle'; },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && T.state === 'run') { if (Date.now() < T.end) resync(); tickSit(); if (T.state === 'run') wake(true); } });

/* ---------- 備份 ---------- */
function asText() {
  const out = ['荷爾蒙瑜伽　我的練習紀錄', ''];
  WEEKS.forEach(w => S.answers[w.n] && out.push(`【第 ${w.n} 週　${w.theme}】`, `${w.sutra}${w.ref}`, w.ask, S.answers[w.n], ''));
  written().forEach(w => out.push(`【第 ${w.n} 封信　${w.theme}】`, DEAR, w.letter, S.letters[w.n], ''));
  S.asks.forEach(a => out.push(`【第 ${a.week} 週的提問】`, a.text, a.reply && '宥妤的回答：' + a.reply, ''));
  [...S.logs].sort(byDate).forEach(l => out.push(`${dayText(l.date)}　第 ${l.week} 週　${KINDNAME[l.kind]}`, !closed() && l.moves.join('、'), feelText(l.before) && '練習前：' + feelText(l.before), feelText(l.after) && '練習後：' + feelText(l.after), l.note, ''));
  const m = S.sits.reduce((a, s) => a + s.min, 0); if (m) out.push(`靜坐共 ${m} 分鐘`);
  return out.filter((x, i) => x || out[i - 1]).join('\n');
}
async function copy(t, box, done) {
  try { await navigator.clipboard.writeText(t); toast(done); }
  catch (e) { box.hidden = false; box.value = t; box.focus(); box.select(); toast('請長按選取，再複製'); }
}
async function file() {
  const d = new Date(), name = `hormone-yoga-backup-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.json`;
  const f = new File([JSON.stringify(S)], name, { type: 'application/json' });
  if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function restore(text) {
  let b; try { const raw = JSON.parse(text); if (!raw || !Array.isArray(raw.logs)) throw 0; b = clean(raw); } catch (e) { toast('這份備份讀不出來，請確認是否完整'); return; }
  const both = (x, y) => !x || x === y || y?.includes(x) ? y || x : !y || x.includes(y) ? x : `${x}\n\n${y}`;
  const byId = (x, y) => [...new Map([...y, ...x].map(i => [i.id, i])).values()].sort((p, q) => p.id - q.id);
  WEEKS.forEach(w => { const t = both(S.answers[w.n], b.answers[w.n]); if (t) S.answers[w.n] = t; const l = both(S.letters[w.n], b.letters[w.n]); if (l) S.letters[w.n] = l; });
  S.custom = [...new Set([...S.custom, ...b.custom])];
  S.logs = byId(S.logs, b.logs); S.sits = byId(S.sits, b.sits); S.asks = byId(S.asks, b.asks);
  if (save()) { render(true); toast('紀錄都回來了'); }
}

/* ---------- 操作 ---------- */
const flip = (a, v) => { const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); };
const redraw = f => { const y = scrollY; render(); scrollTo(0, y); $(f)?.focus({ preventScroll: true }); };
const press = (b, on) => b.setAttribute('aria-pressed', on);
const hasContent = d => !!(d.moves.length || feelText(d.before) || feelText(d.after) || d.note.trim());
const newDraft = () => { S.draft = { ...session(), ask: '', id: null }; };
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-week]'); if (!b) return;
  const D = b.dataset;
  if (D.go || D.sel) askEdit = null;
  if (D.go) { if (D.go === 'practice' && !S.draft.id && !hasContent(S.draft)) newDraft(); go(D.go); if (D.open) { const el = $('#' + D.open); if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView(); } }
  else if ('peek' in D) { peekClosed = !peekClosed; go(peekClosed ? 'practice' : tab); }
  else if (D.sel) { sel = +D.sel; redraw(`[data-sel="${sel}"]`); }
  else if (D.week) { sel = +D.week; go('week'); }
  else if (D.new) { if (S.draft.id) newDraft(); Object.assign(S.draft, { kind: D.new, week: sel, date: null }); save(); go('practice'); }
  else if (D.kind) { S.draft.kind = D.kind; save(); redraw(`[data-kind="${D.kind}"]`); }
  else if (D.feel) { const [w, k] = D.feel.split('.'), a = S.draft[w][k]; flip(a, D.v); press(b, a.includes(D.v)); save(); }
  else if (D.move) { flip(S.draft.moves, D.move); save(); redraw(`[data-move="${CSS.escape(D.move)}"]`); }
  else if (D.group) { const n = moveGroups()[D.group].items.map(i => i[0]), all = n.every(x => S.draft.moves.includes(x)); S.draft.moves = S.draft.moves.filter(x => !n.includes(x)); if (!all) S.draft.moves.push(...n); save(); redraw(`[data-group="${D.group}"]`); }
  else if (D.rm) { S.custom = S.custom.filter(x => x !== D.rm); S.draft.moves = S.draft.moves.filter(x => x !== D.rm); save(); render(); }
  else if ('savelog' in D) saveLog();
  else if ('cancel' in D) { sel = S.draft.week || sel; newDraft(); save(); go('week'); }
  else if (D.edit) { const l = S.logs.find(x => x.id === +D.edit); S.draft = { ...session(JSON.parse(JSON.stringify(l))), ask: S.asks.find(a => a.log === l.id)?.text || '', id: l.id }; save(); go('practice'); }
  else if (D.del) { if (D.sure) { S.logs = S.logs.filter(x => x.id !== +D.del); if (S.draft.id === +D.del) newDraft(); save(); const y = scrollY; render(); scrollTo(0, y); toast('已刪除'); } else { D.sure = 1; b.textContent = '確定刪除'; } }
  else if (D.min) { S.min = +D.min; save(); drawSit(); }
  else if (D.t) { sit[D.t](); drawSit(); }
  else if (D.copy) copy(D.copy === 'text' ? asText() : JSON.stringify(S), $('#copybox'), '已複製，可以貼到備忘錄收好');
  else if ('askcopy' in D) copy(askText(), $('#askbox'), '已複製，可以貼到課程群組');
  else if (D.askdone) { const a = S.asks.find(x => x.id === +D.askdone); a.done = !a.done; if (a.done) justDone.add(a.id); else justDone.delete(a.id); save(); redraw(a.done ? `#r-${a.id}` : `[data-askdone="${a.id}"]`); }
  else if (D.askedit) { askEdit = +D.askedit; redraw('#editask'); }
  else if (D.asksave) { const text = $('#editask').value.trim(); if (!text) return toast('先寫下問題'); S.asks.find(a => a.id === +D.asksave).text = text; askEdit = null; if (save()) { redraw('#asks'); toast('改好了'); } }
  else if ('askcancel' in D) { askEdit = null; redraw('#asks'); }
  else if (D.askdel) { if (D.sure) { S.asks = S.asks.filter(x => x.id !== +D.askdel); askEdit = null; save(); redraw('#asks'); toast('已刪除'); } else { D.sure = 1; b.textContent = '確定刪除'; } }
  else if ('file' in D) file();
  else if ('pick' in D) $('#file').click();
  else if ('restore' in D) restore($('#paste').value);
});
document.addEventListener('keydown', e => { const g = e.target.closest?.('g[data-week]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = +g.dataset.week; go('week'); } });
function saveLog() {
  const d = S.draft;
  const text = d.ask.trim(), addAsk = (week, log) => S.asks.push({ id: Date.now() + 1, week, text, log, done: false, reply: '' });
  if (!hasContent(d) && text && !d.id) { sel = draftInfo().week; addAsk(sel, null); newDraft(); if (save()) { go('practice'); $('#asks').scrollIntoView(); toast('問題收好了'); } return; }
  if (!hasContent(d)) return toast('先點一個感受，或寫一句話');
  const { id, ask, ...rest } = { ...d, ...draftInfo() }, old = S.logs.find(l => l.id === id);
  const logId = old ? id : Date.now(), linked = S.asks.find(a => a.log === logId);
  if (old) Object.assign(old, rest); else S.logs.push({ ...rest, id: logId });
  if (linked && text) Object.assign(linked, { text, week: rest.week }); else if (linked) S.asks = S.asks.filter(a => a !== linked); else if (text) addAsk(rest.week, logId);
  newDraft(); sel = rest.week;
  if (save()) { const lv = level(sel); go('week'); toast(old ? '改好了' : lv === 3 && weekLogs(sel).extra.length ? '收好了，謝謝妳又多陪了自己一次' : lv ? `收好了。${LEVELS[lv]}` : '收好了，謝謝妳陪伴自己'); }
}
document.addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#addmove').value.trim(); if (!v) return;
  if (!S.custom.includes(v)) S.custom.push(v); if (!S.draft.moves.includes(v)) S.draft.moves.push(v);
  save(); const y = scrollY; render(); scrollTo(0, y);
});
document.addEventListener('input', e => {
  const { id, value } = e.target;
  if (id === 'note') S.draft.note = value; else if (id === 'ask') S.draft.ask = value; else if (e.target.dataset.reply) S.asks.find(a => a.id === +e.target.dataset.reply).reply = value; else if (id === 'answer') S.answers[sel] = value; else if (id === 'letter') S.letters[sel] = value; else return;
  if (save()) { const s = $(id === 'letter' ? '#saved2' : '#saved'); if (s) s.textContent = '已存在妳的手機裡'; }
});
document.addEventListener('change', e => {
  if (e.target.id === 'date') {
    const today = iso(new Date()); let v = e.target.value || today; if (!PREVIEW && v > today) v = today;
    S.draft.date = v; if (!openAll()) S.draft.week = weekOf(v); save(); redraw('#date');
  }
  if (e.target.id === 'file' && e.target.files[0]) e.target.files[0].text().then(restore); });
// 同時開兩個分頁時，以最新的紀錄為準
addEventListener('storage', e => { if (e.key === KEY) { S = load(); if (!/TEXTAREA|INPUT/.test(document.activeElement?.tagName)) render(); } });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (pages[h] && h !== tab) { tab = h; render(true); } });

if (pages[location.hash.slice(1)]) tab = location.hash.slice(1);
render();
if (!PREVIEW) { navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {}); }
}
