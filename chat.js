// chat.js — 「のとんと話す」の窓（画面の下から出るチャット）。
// 返事の中身は chat-brain.js、文章とリンクは chat-settings.js、見た目は chat.css。
// 入力した文字はこの端末の中だけで使い、どこにも送らない（作品データ works.json を読みに行くだけ）
import { createBrain, pad, day } from './chat-brain.js';

// のとんの顔（3Dモデル chara.glb を正面から写した画像）
const FACE = '<img src="noton-face.webp" alt="" width="34" height="34">';

const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// openers＝チャットを開くボタン、onOpen/onClose＝開いた・閉じたときにページ側ですること
export function setupChat({ openers = [], onOpen = () => {}, onClose = () => {} } = {}) {
  const panel = make('section');
  panel.id = 'chat';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'のとんと話す');
  panel.innerHTML = `
    <header><span class="face">${FACE}</span><b>のとん</b>
      <button type="button" class="close" aria-label="閉じる">×</button></header>
    <nav class="links"><a class="cta ig" target="_blank" rel="noopener">Instagramをフォロー</a>
      <a class="cta site" target="_blank" rel="noopener">美術館のサイト</a></nav>
    <div class="log" aria-live="polite"></div>
    <form><input type="text" enterkeyhint="send" autocomplete="off" maxlength="80"
      placeholder="例：輪島の作品、12、モネ" aria-label="のとんへの質問"><button type="submit">送る</button></form>
    <p class="note">入力した文字は、この端末の中だけで使い、どこにも送りません</p>`;
  document.body.append(panel);
  const $ = selector => panel.querySelector(selector);
  const log = $('.log'), input = $('input'), igLink = $('.links .ig'), siteLink = $('.links .site');
  let C = null, brain = null, loading = false;

  // ================= 吹き出し・作品カード =================
  function row(who) {
    const r = make('div', `row ${who}`);
    if (who === 'noton') r.innerHTML = `<span class="face">${FACE}</span>`;
    log.append(r);
    return r;
  }
  function bubble(who, lines) {
    const r = row(who);
    r.append(make('div', 'msg', lines.join('\n')));
    return r;
  }
  function link(text, href, className) {
    const a = make('a', className, text);
    Object.assign(a, { href, target: '_blank', rel: 'noopener' });
    return a;
  }
  function card(w) {
    const box = make('article', 'work');
    box.append(make('p', 'no', `Archive ${pad(w.no)}`), make('h3', '', w.title || '（タイトルなし）'));
    if (w.en) box.append(make('p', 'en', w.en));
    if (w.caption) box.append(make('blockquote', '', w.caption));
    const list = make('dl');
    const item = (name, value, sub) => {
      const dd = make('dd', '', value);
      if (sub) dd.append(make('small', '', sub));
      list.append(make('dt', '', name), dd);
    };
    const areas = w.areas.join('・');
    const place = w.spot ? (areas ? `${w.spot}（${areas}）` : w.spot) : (areas || w.place);
    if (place) item('場所', place, place !== w.place ? w.place : '');
    if (w.artists.length) item('影響元', w.artists.map(a => a[0]).join('、'));
    item('投稿日', day(w.date));
    box.append(list, link('Instagramで見る', w.url, 'go'));
    log.append(box);
  }
  function links(kinds) {
    const r = make('div', 'linkrow');
    for (const kind of kinds) {
      r.append(kind === 'instagram' ? link('Instagramをフォロー', C.instagramUrl, 'cta ig')
        : link('美術館のサイト', C.siteUrl, 'cta site'));
    }
    log.append(r);
  }
  function chips(list) {
    const r = make('div', 'chips');
    for (const c of list) {
      const b = make('button', '', c.label);
      b.type = 'button';
      b.addEventListener('click', () => ask(c.label, c.send ?? c.label));
      r.append(b);
    }
    log.append(r);
  }
  function show(answer) {  // のとんの返事を出して、返事のはじめが見えるところまで送る
    const first = bubble('noton', answer.say);
    answer.works.forEach(card);
    if (answer.after?.length) bubble('noton', answer.after);
    if (answer.links.length) links(answer.links);
    chips(answer.chips);
    log.scrollTo({ top: first.offsetTop - 8, behavior: 'smooth' });
  }
  function ask(label, send = label) {
    const text = label.trim();
    if (!brain || !text) return;
    log.querySelectorAll('.chips').forEach(c => c.remove());  // 前の質問ボタンは消す
    bubble('me', [text]);
    const typing = row('noton');
    typing.append(make('div', 'msg typing'));
    typing.lastChild.innerHTML = '<i></i><i></i><i></i>';
    log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
    setTimeout(() => { typing.remove(); show(brain.reply(send)); }, 450);
  }

  // ================= 読み込み・開く・閉じる =================
  async function load() {
    loading = true;
    const wait = bubble('noton', ['作品のノートを開いているのと…']);
    try {
      C = (await import(`./chat-settings.js?t=${Date.now()}`)).default;  // 書きかえた設定がすぐ効くように
      const response = await fetch('works.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`works.json ${response.status}`);
      brain = createBrain(await response.json(), C);
      igLink.href = C.instagramUrl;
      siteLink.href = C.siteUrl;
      wait.remove();
      show(brain.start());
    } catch (error) {
      console.warn(error);
      wait.remove();
      bubble('noton', C?.loadError ?? ['ごめんのと、作品のノートが開けなかったのと…', 'もう一度ひらいてほしいのと。']);
    }
    loading = false;
  }
  function open() {
    if (!panel.hidden) return;
    panel.hidden = false;
    fitKeyboard();
    onOpen();
    if (!brain && !loading) load();
  }
  function close() {
    if (panel.hidden) return;
    input.blur();
    panel.hidden = true;
    onClose();
  }
  $('.close').addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  $('form').addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    input.blur();  // キーボードを閉じて、返事を読みやすくする
    ask(text);
  });
  for (const button of openers) {
    if (button.classList.contains('talk-button')) button.insertAdjacentHTML('afterbegin', `<span class="face">${FACE}</span>`);
    button.addEventListener('click', open);
  }

  // スマホのキーボードが出たら、窓をキーボードの上に乗せる
  const vv = window.visualViewport;
  function fitKeyboard() {
    if (!vv || panel.hidden) return;
    panel.style.bottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`;
    panel.style.maxHeight = `${vv.height - 8}px`;
  }
  vv?.addEventListener('resize', fitKeyboard);
  vv?.addEventListener('scroll', fitKeyboard);

  return {
    open, close, ask,
    get isOpen() { return !panel.hidden; },
    get top() { return panel.hidden ? window.innerHeight : panel.getBoundingClientRect().top; },  // 窓の上の端
  };
}
