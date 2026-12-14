// chat-brain.js — のとんの答え方（AIは使わない）。
// 質問の文字を読んで、作品データ（works.json）と chat-settings.js の文章から返事を組み立てる。
// 画面は持たない（画面に出すのは chat.js）。返事の形：
//   { say: [文…], works: [作品…], after: [文…], links: ['instagram' | 'site'], chips: [{ label, send }] }
//   say＝のとんの返事、works＝作品カード、after＝カードのあとのひとこと、links＝リンクのボタン、chips＝次に押せる質問

const CLEAN = /[\s・=\-‐–—_.,、。!?「」『』()[\]【】"'“”‘’~〜♪…:;/]/g;
export const norm = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(CLEAN, '');
export const pad = k => String(k).padStart(3, '0');
export const day = s => s.replace(/^(\d+)-0?(\d+)-0?(\d+).*/, '$1年$2月$3日');
const PAGE = 3;  // 作品カードを一度に見せる数

// 探すときに無視する言葉（どの作品にも当てはまる・質問の決まり文句）
const STOP = new Set(['作品', '美術館', '美術', '能登', '解説', '説明', '紹介', '場所', '意図', '意味', '作者', '投稿',
  '写真', '画家', '作家', '影響', '影響元', 'テーマ', 'タイトル', '番号', '一番', '最近', '最新', '全部', '一覧', '情報',
  '日本', '日本語', '英語', '質問', '感想', '本当', '今日', 'アーカイブ', 'インスタ', 'サイト', '特徴', '傾向', '頻度',
  '座標', '地図', '値段', '価格', '販売', '人気', '違', 'archive', 'the', 'and',
  'about', 'what', 'which', 'works', 'work', 'art', 'artwork', 'show', 'tell', 'please', 'noto', 'museum', 'with',
  'from', 'that', 'this', 'there', 'any', 'some', 'like', 'want', 'see']);
// 1文字でも探す漢字
const ONE = new Set([...'海花雪夜月星空雲雨山川森島橋駅道寺滝桜灯火光影春夏秋冬朝夕猫犬鳥魚船港浜岩石城祭窓湯風波虹霧']);
// 市町を探す言葉（「中能登」を先に見る。「能登町」の中の「能登」とまちがえないため）
const AREA_WORDS = [
  ['中能登町', ['中能登', 'nakanoto']], ['能登町', ['能登町', 'のとちょう', 'notocho', 'nototown']],
  ['輪島市', ['輪島', 'わじま', 'wajima']], ['七尾市', ['七尾', 'ななお', 'nanao']], ['穴水町', ['穴水', 'あなみず', 'anamizu']],
  ['珠洲市', ['珠洲', 'suzu']], ['志賀町', ['志賀', 'shika']], ['羽咋市', ['羽咋', 'はくい', 'hakui']],
  ['宝達志水町', ['宝達', 'hodatsu']], ['かほく市', ['かほく', 'kahoku']], ['内灘町', ['内灘', 'うちなだ', 'uchinada']],
  ['津幡町', ['津幡', 'つばた', 'tsubata']], ['金沢市', ['金沢', 'かなざわ', 'kanazawa']], ['氷見市', ['氷見', 'himi']],
];

// 質問の種類（上から順に調べる）
const MORE = /^(もっと|ほかにも|他にも|つづき|続き|次|つぎ|more|next)|ほかの作品も見|他の作品も見|もっと見|つづきを見|続きを見/;
const PRICE = /いくら|値段|価格|金額|買え|買う|購入|販売|売って|売り物|price|buy|sale|purchase/;
const POPULAR = /人気|いちばん見られ|一番見られ|よく見られ|どちらが見られ|どっちが見られ|閲覧|再生数|いいね|views?\b|likes?\b|popular|ランキング|順位/;
const INTENT = /意図|伝えたい|込め|こめた|こめられ|(思い|想い|気持ち)を|作者の(思い|想い|気持ち)|メッセージ|狙い|ねらい|意味|intent|meaning/;
const CREATOR = /作者|つくった人|作った人|撮った人|描いた人|作り手|制作者|who (made|took|created)/;
const THIS = /この|その|これ|それ|this|that/;
const LATEST = /最新|新しい|最近の作品|最近は|latest|newest|recent/;
const NEWEST = /最新|いちばん新|一番新|latest|newest/;
const FIRST = /最初の作品|はじめの作品|初めの作品|一番古|いちばん古|最初に投稿|first work|oldest/;
const RECOMMEND = /おすすめ|オススメ|お勧め|お薦め|すすめて|選んで|えらんで|どれがいい|どれを見|何を見|なにを見|好きな作品|迷って|まよって|recommend|suggest/;
const BEGINNER = /はじめて|初めて|初心者|first time|beginner/;
const RANDOM = /ランダム|おまかせ|お任せ|なんでも|何でも|適当|random|surprise/;
const FEATURES = /特徴|作風|どんな作品|スタイル|コンセプト|style|feature/;
const TOP_ARTISTS = /影響元|よく出て|多い(画家|作家)|どの画家|どんな画家|誰の影響|だれの影響|(画家|作家)は(誰|だれ)/;
const TOP_AREAS = /どこ(が|の作品が)多|どの(町|市|地域)|地域|エリア|市町/;
const COUNT = /頻度|ペース|いつから|何件|何作品|いくつ|何個|どれくらい|どのくらい|how many|how often/;
const MAP = /座標|地図|マップ|行ける|行き方|アクセス|行ってみ|どうやって行|map\b|how to get/;
const INSTAGRAM = /インスタ|instagram|フォロー|follow/;
const SITE = /サイト|ホームページ|hp\b|ウェブ|web|url|リンク/;
const MUSEUM = /美術館|のとのおと|notonooto|ミュージアム|museum|プロジェクト/;
const LIKES = /好きなこと|好きなもの|趣味|何が好き|なにが好き|好きなの/;
const SELF = /のとん(って|は|とは|のこと|について)|自己紹介|あなた|きみは|君は|だれ|誰|名前|何者|なにもの|キャラ|マスコット|who are you|your name|introduce/;
const THANKS = /ありがと|サンキュー|thank/;
const BYE = /ばいばい|バイバイ|さようなら|さよなら|またね|じゃあね|bye/;
const HELLO = /^(こんにちは|こんばんは|おはよう|はじめまして|やあ|ハロー|hello|hi\b|hey)/;
const HELP = /使い方|何ができ|なにができ|何を聞|なにを聞|何が聞|さがし方|探し方|help|ヘルプ/;

// 質問の中の Archive 番号。「3作品」「2つ」「12月」などの数は、番号とみなさない
export function numbers(text) {
  const t = String(text ?? '').normalize('NFKC').toLowerCase().trim();
  const explicit = /archive|アーカイブ|作品番号|番号|no\.|#\s*\d/.test(t);
  const alone = /^\D{0,6}\d{1,3}\D{0,8}$/.test(t);  // 「12」「12は？」「168について教えて」
  const found = [];
  for (const m of t.matchAll(/(\d{1,4})\s*(番目|番)?/g)) {
    const after = t.slice(m.index + m[0].length);
    if (!m[2] && /^\s*(年|月|日|時|分|秒|作品|作|つ|個|こ|件|回|人|枚|点|歳|才|%|cm|mm|km|m\b|円|位)/.test(after)) continue;
    if (explicit || m[2] || /^0\d\d$/.test(m[1]) || alone) found.push(+m[1]);
  }
  return [...new Set(found)];
}

const runs = s => (s.match(/[\p{Script=Han}々]+|[\p{Script=Katakana}ー]+|[a-z][a-z0-9]*/gu) ?? [])
  .filter(k => !STOP.has(k) && (/^[a-z]/.test(k) ? k.length >= 3 : k.length >= 2 || ONE.has(k)));
// 作品に、その言葉が出てくるか。英語は単語ごとに見る（「Japanese Abstraction」の中の sea を海とまちがえないため）。
// skip は、まぎらわしい言葉（「空港」の中の「港」など）。先に消してから探す
const LATIN = /^[a-z0-9]+$/;
function has(w, k, skip = []) {
  if (LATIN.test(k)) return [k, `${k}s`, `${k}es`].some(x => w.latin.includes(` ${x} `));
  return skip.reduce((s, x) => s.split(x).join('|'), w.find).includes(k);
}

export function createBrain(data, C, random = Math.random) {
  const works = data.works;
  const byNo = new Map(works.map(w => [w.no, w]));
  const newest = [...works].sort((a, b) => b.no - a.no);
  for (const w of works) {
    // 画家の名前は入れない（「香月泰男」の「月」、「デ・キリコ」の「キリコ」で当たらないように。画家は下の people で探す）
    const text = [w.title, w.en, w.caption, w.place, w.spot, ...w.areas, ...w.spots, ...w.tags].join(' ');
    w.find = norm(text);
    w.latin = ` ${text.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  }
  const titled = works.filter(w => norm(w.title).length >= 2).sort((a, b) => b.title.length - a.title.length);
  // 影響元：呼び方 → 代表の名前、代表の名前 → 作品（同じ人の別の書き方をまとめる。例：ピカソ・PabloPicasso・青の時代）
  const people = new Map(), aliasTo = new Map();
  for (const w of works) for (const a of w.artists) {
    const label = a[0].replace(/（.*?）/, '');
    if (!people.has(label)) people.set(label, new Set());
    people.get(label).add(w);
    for (const name of a) { const k = norm(name); if (k.length >= 2 && !aliasTo.has(k)) aliasTo.set(k, label); }
  }
  const aliasKeys = [...aliasTo.keys()].sort((a, b) => b.length - a.length);

  let results = [], shown = 0, current = null;  // 最後に探した作品の並び・見せた数・最後に1つだけ見せた作品
  let cards = 0, nextNudge = C.nudge?.firstAt ?? 3, nudgeIndex = 0;

  const chip = (label, send) => ({ label, send });
  const MAIN = ['おすすめを教えて', '輪島の作品', 'モネの作品', '最新の作品', '作品のさがし方'].map(l => chip(l));
  const MOOD = [...(C.themes ?? []).map(t => chip(t.label, `${t.label}のおすすめ`)),
    chip('おまかせ', 'おまかせでおすすめ'), chip('はじめての人向け', 'はじめての人へのおすすめ')];
  const next = () => [...(shown < results.length ? [chip('ほかの作品も見る')] : []), chip('おすすめを教えて'), chip('作品のさがし方')];
  const shuffle = list => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // 返事の仕上げ：作品カードを数えて、決まった枚数ごとに、フォロー・サイトの案内をつける
  function finish(a) {
    a.say ??= []; a.works ??= []; a.links ??= []; a.chips ??= MAIN;
    if (a.works.length) {
      current = a.works.length === 1 ? a.works[0] : null;
      cards += a.works.length;
      if (cards >= nextNudge && C.nudges?.length) {
        const n = C.nudges[nudgeIndex++ % C.nudges.length];
        a.after = n.say;
        if (!a.links.includes(n.link)) a.links.push(n.link);
        nextNudge = cards + (C.nudge?.every ?? 6);
      }
    }
    return a;
  }
  function list(items, say, count = PAGE) {  // 並びを覚えて、はじめの count 件を見せる
    results = items; shown = Math.min(count, items.length);
    return finish({ say, works: items.slice(0, shown), chips: next() });
  }

  // 質問の言葉で作品を探す。当てはまる条件（タイトル・影響元・市町・気分・言葉）を集め、全部に合う作品を優先する
  function search(n) {
    let rest = n;
    const crit = [];
    const take = word => { rest = rest.split(word).join('|'); };  // 使った言葉は消して、ほかの探し方で二重に数えない
    const add = (kind, label, set, score) => { if (set.size) crit.push({ kind, label, set, score }); };
    for (const w of titled) {
      const k = norm(w.title);
      if (rest.includes(k)) { add('title', w.title, new Set([w]), 100); take(k); }
    }
    for (const k of aliasKeys) {
      if (!rest.includes(k)) continue;
      const label = aliasTo.get(k);
      if (!crit.some(c => c.kind === 'artist' && c.label === label)) add('artist', label, people.get(label), 60);
      take(k);
    }
    for (const [label, words] of AREA_WORDS) {
      if (!words.some(k => rest.includes(k))) continue;
      add('area', label, new Set(works.filter(w => w.areas.includes(label))), 40);
      words.forEach(take);
    }
    const month = rest.match(/(?:(\d{4})年)?(\d{1,2})月/);  // 「2026年5月の作品」＝その月に投稿された作品
    if (month) {
      const [, y, m] = month;
      add('month', `${y ? `${y}年` : ''}${+m}月`, new Set(works.filter(w => {
        const [wy, wm] = w.date.split('-');
        return +wm === +m && (!y || wy === y);
      })), 30);
      take(month[0]);
    }
    for (const th of C.themes ?? []) {  // 気分のボタンの言葉（「海」「お祭り」など）は、関係する言葉までまとめて探す
      const label = norm(th.label);
      if (!rest.includes(label)) continue;
      const ws = th.words.map(norm).filter(Boolean), skip = (th.not ?? []).map(norm).filter(Boolean);
      add('theme', th.label, new Set(works.filter(w => ws.some(k => has(w, k, skip)))), 20);
      take(label);
    }
    for (const k of runs(rest)) {
      add('word', k, new Set(works.filter(w => has(w, k))), 10);
      take(k);
    }
    if (!crit.length) return null;
    const score = w => crit.reduce((s, c) => s + (c.set.has(w) ? c.score : 0), 0);
    const all = works.filter(w => crit.every(c => c.set.has(w)));
    const exact = all.length > 0;
    return { crit, exact, list: (exact ? all : works.filter(w => crit.some(c => c.set.has(w))))
      .sort((a, b) => score(b) - score(a) || b.no - a.no) };
  }
  function phrase({ crit }) {  // 探した条件を、ことばにする
    if (crit.length > 1) return `${crit.map(c => (c.kind === 'word' || c.kind === 'theme') ? `「${c.label}」` : c.label).join('・')}にあう作品`;
    const { kind, label } = crit[0];
    return kind === 'artist' ? `${label}に影響を受けた作品` : kind === 'area' ? `${label}の作品`
      : kind === 'month' ? `${label}に投稿された作品` : kind === 'theme' ? `「${label}」にまつわる作品`
      : kind === 'title' ? `「${label}」` : `「${label}」が出てくる作品`;
  }
  function found(r) {
    if (r.crit.every(c => c.kind === 'title')) {
      return list(r.list, [r.list.length === 1 ? `「${r.list[0].title}」は、これなのと！` : `${r.list.length}つ見つけたのと！`]);
    }
    const say = r.exact ? [`${phrase(r)}は、${r.list.length}こあるのと！`]
      : ['ぴったりの作品はなかったのと…', `${phrase(r).replace(/にあう作品$/, '')}のどれかにあう作品を見せるのと。`];
    if (r.exact && r.list.length > PAGE) say.push(`新しいものから${PAGE}つ見せるのと。`);
    return list(r.list, say);
  }
  function recommend(r) {
    const picked = shuffle(r.exact ? r.list : r.list.slice(0, 12));
    const k = Math.min(3, picked.length);
    return list(picked, [`${phrase(r)}から、のとんが${k}つ選んだのと！`], k);
  }
  function beginner() {  // はじめての人へ：いちばん最初・いちばん新しい・のとんのきまぐれ
    const first = byNo.get(1), last = newest[0];
    const extra = shuffle(works.filter(w => w !== first && w !== last && w.title && w.caption.length > 8))[0];
    return list([first, last, extra], ['はじめての人には、この3つをおすすめするのと！',
      `Archive ${pad(first.no)}は美術館のいちばん最初の作品、Archive ${pad(last.no)}はいちばん新しい作品なのと。もう1つは、のとんのきまぐれなのと♪`]);
  }
  function byNumbers(nums, intent) {
    const have = nums.map(k => byNo.get(k)).filter(Boolean);
    const missing = nums.filter(k => !byNo.has(k));
    const say = [];
    if (missing.length) say.push(`Archive ${missing.map(pad).join('・')}は、のとんのノートにはないのと。いまはArchive ${pad(data.maxNo)}までなのと。`);
    if (have.length === 1) {
      const w = have[0];
      say.push(w.title ? `Archive ${pad(w.no)}「${w.title}」なのと！` : `Archive ${pad(w.no)}なのと。`);
      if (!w.title) say.push(...C.untitled);
    } else if (have.length > 1) {
      say.push(`${have.map(w => `Archive ${pad(w.no)}`).join('と')}を並べたのと。くらべてみてほしいのと♪`);
    }
    // タイトルのない作品は、読みとれるキャプションもないので、「キャプションを読んで」の一言は付けない
    if (intent && have.length) say.push(...(have.every(w => !w.title) ? C.intention.slice(0, 1) : C.intention));
    results = have; shown = have.length;
    return finish({ say, works: have, chips: have.length ? next() : MAIN });
  }
  function grouped(pairs, unit) {  // [[名前, 数], …] → 「Aで5作品なのと。次はBとCで4作品ずつなのと。」
    const groups = [];
    for (const [name, count] of pairs) {
      const g = groups.find(x => x.count === count);
      g ? g.names.push(name) : groups.push({ count, names: [name] });
    }
    const each = g => `${g.count}${unit}${g.names.length > 1 ? 'ずつ' : ''}`;
    return [`いちばん多いのは${groups[0].names.join('と')}で、${each(groups[0])}なのと。`,
      ...(groups[1] ? [`次は${groups[1].names.join('と')}で、${each(groups[1])}なのと。`] : [])];
  }
  function about(w) {  // 「この作品の場所は？」など、最後に見せた作品について
    const place = [w.spot, w.areas.join('・')].filter(Boolean).join('（') + (w.spot && w.areas.length ? '）' : '') || w.place;
    const name = w.title ? `「${w.title}」` : `Archive ${pad(w.no)}`;
    return {
      place: place ? `${name}の場所は、${place}なのと。` : `${name}の場所は、投稿のデータにはないのと。`,
      artist: w.artists.length ? `${name}の影響元は、${w.artists.map(a => a[0]).join('、')}なのと。` : `${name}の影響元は、投稿のデータにはないのと。`,
      date: `${name}は、${day(w.date)}に投稿されたのと。`,
    };
  }

  function reply(text) {
    const t = String(text ?? '').normalize('NFKC').toLowerCase().trim();
    const n = norm(t);
    const is = re => re.test(t);
    if (!n) return finish({ say: C.help });
    const r = search(n);
    if (MORE.test(n) && !r) {  // 「ほかの作品も見る」：前に探した作品のつづき
      if (!results.length) return finish({ say: C.help });
      const more = results.slice(shown, shown + PAGE);
      if (!more.length) return finish({ say: C.moreNone, chips: [chip('おすすめを教えて'), chip('作品のさがし方')] });
      shown += more.length;
      return finish({ say: ['つづきなのと！'], works: more, chips: next() });
    }
    if (is(PRICE)) return finish({ say: C.price, links: ['instagram', 'site'] });
    if (is(POPULAR)) return finish({ say: C.popular, chips: MOOD });
    const nums = numbers(t);
    if (nums.length) return byNumbers(nums, is(INTENT));
    if (is(INTENT)) {
      const w = r?.crit.every(c => c.kind === 'title') && r.list.length === 1 ? r.list[0] : current;
      return w ? finish({ say: w.title ? C.intention : C.intention.slice(0, 1), works: [w] })
        : finish({ say: [...C.intention, '作品の番号やタイトルで聞いてくれたら、その作品のことばを見せるのと！'] });
    }
    if (is(CREATOR)) return finish({ say: C.creator });
    if (is(THIS) && !r && /場所|どこ|where|影響|画家|作家|inspired|いつ|日付|投稿日|when/.test(t)) {  // 「この作品の場所は？」
      if (!current) return finish({ say: ['どの作品のことか、番号かタイトルで教えてほしいのと！'] });
      const a = about(current);
      if (/場所|どこ|where/.test(t)) return finish({ say: [a.place] });
      if (/影響|画家|作家|inspired/.test(t)) return finish({ say: [a.artist] });
      return finish({ say: [a.date] });
    }
    if (is(LATEST) && !r) {
      if (is(NEWEST)) {
        return list(newest, [`のとんのノートにある、いちばん新しい作品は、Archive ${pad(newest[0].no)}「${newest[0].title}」なのと！`,
          `ノートは${day(data.lastDate)}の投稿までなので、Instagramにはもっと新しい作品があるかもしれないのと。`], 1);
      }
      return list(newest, ['最近の作品を、新しいものから3つ見せるのと！']);
    }
    if (is(FIRST) && !r) return list([...newest].reverse(), [`美術館のいちばん最初の作品は、Archive 001「${byNo.get(1).title}」なのと！`], 1);
    if (is(RECOMMEND) || (is(RANDOM) && !r)) {
      if (r) return recommend(r);
      if (is(BEGINNER)) return beginner();
      if (is(RANDOM)) {
        const picked = shuffle(works.filter(w => w.title && w.caption.length > 8));
        return list(picked, ['のとんのきまぐれで、2つ選んだのと♪'], 2);
      }
      return finish({ say: C.askMood, chips: MOOD });
    }
    if (is(FEATURES) && !r) return finish({ say: C.features });
    if (is(TOP_ARTISTS) && !r?.crit.some(c => c.kind === 'artist')) {
      return finish({ say: grouped(data.topArtists.slice(0, 5), '作品'),
        chips: data.topArtists.slice(0, 3).map(([name]) => chip(`${name}の作品`)) });
    }
    if (is(TOP_AREAS) && !r?.crit.some(c => c.kind === 'area')) {
      return finish({ say: grouped(data.areaCounts.slice(0, 3), 'こ'),
        chips: data.areaCounts.slice(0, 3).map(([name]) => chip(`${name}の作品`)) });
    }
    if (is(COUNT) && !r) {
      return finish({ say: [`${day(data.firstDate)}から${day(data.lastDate)}までに、${data.posts}回の投稿があるのと。作品はArchive ${pad(data.maxNo)}まであるのと！`] });
    }
    if (is(MAP)) return finish({ say: C.map, links: ['site'] });
    if (is(INSTAGRAM)) return finish({ say: C.instagram, links: ['instagram'] });
    if (is(SITE)) return finish({ say: C.site, links: ['site'] });
    if (is(MUSEUM) && !r) return finish({ say: C.museum, links: ['instagram'] });
    if (is(LIKES) && !r) return finish({ say: C.likes });
    if (is(SELF) && !r) return finish({ say: C.self, chips: C.introChips.map(l => chip(l)) });
    if (is(THANKS)) return finish({ say: C.thanks });
    if (is(BYE)) return finish({ say: C.bye, links: ['instagram'] });
    if (is(HELLO) && !r) return finish({ say: C.hello, chips: C.introChips.map(l => chip(l)) });
    if (is(HELP)) return finish({ say: C.help });
    if (r) return found(r);
    return finish({ say: C.fallback });
  }

  return {
    reply,
    start: () => finish({ say: C.intro, chips: C.introChips.map(l => chip(l)) }),
    get current() { return current; },
  };
}
