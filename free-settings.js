// のとんが自由に動くときの設定。ここを書き換えて保存し、ページを再読み込みすると変わります。
window.SETTINGS = {
  tempo: 1.2,            // 動作の早回し（1=ふつう、大きいほどきびきび）
  walkSpeed: 0.27,       // 歩く速さ（1秒に進むメートル）
  runSpeed: 0.55,        // 走る速さ
  skipSpeed: 0.32,       // 跳ねながら進む速さ
  runChance: 0.45,       // 走って行く割合（0〜1）
  skipChance: 0.25,      // 跳ねながら行く割合（0〜1）
  actsPerVisit: [1, 2],  // 着いた先で続けてすることの数 [最少, 最多]
  talkChance: 0.5,       // 着いた先で話す割合（0〜1）
  pause: [0.1, 0.5],     // 次へ向かう前に立ち止まる秒数 [最短, 最長]

  // 行き先
  //   weight … 大きいほど、よく行く
  //   at     … 立つ位置 [右, 手前]（メートル）。null なら、気の向いた場所へ
  //   face   … 着いたら向く方向。'camera' は見ている人。数字は角度（0=手前、180=後ろ）
  //   acts   … そこですること（wave jump bow banzai spin fan tilt dance stand から選ぶ）
  //   lines  … 話すことば
  places: [
    { name: '広場', weight: 3, at: [0, 0.35], face: 'camera',
      acts: ['wave', 'dance', 'banzai', 'spin', 'jump', 'bow'], lines: ['見て見て！', 'こんにちは！', 'ふんふ〜ん♪'] },
    { name: '花畑', weight: 2, at: [-0.33, 0.08], face: -50,
      acts: ['jump', 'tilt', 'spin'], lines: ['お花、かわいいね', 'いいにおい…'] },
    { name: '木かげ', weight: 2, at: [0.34, -0.2], face: 'camera',
      acts: ['fan', 'jump', 'dance'], lines: ['ここ、すずしいね', 'まだまだ元気！'] },
    { name: '灯台', weight: 1.5, at: [0, -0.45], face: 180,
      acts: ['wave', 'banzai', 'jump'], lines: ['おーい！', '海、ひろいなあ'] },
    { name: 'さんぽ', weight: 2, at: null, face: 'camera',
      acts: ['jump', 'spin', 'banzai', 'tilt'], lines: ['いい天気だね', 'どこ行こうかな'] },
  ],
  // ---- ここからカメラのページ（ar.html） ----
  arDistance: 1.6,       // のとんが出る、スマホからの距離（メートル）
  arSize: 1,             // 大きさ（1=高さ40cm。2本指でも変えられる）
  arFov: 62,             // 画角。スマホを回したとき、のとんが背景からずれるなら調整
  arPlaces: [
    { name: 'まんなか', weight: 3, at: [0, 0.1], face: 'camera',
      acts: ['wave', 'dance', 'banzai', 'spin', 'jump', 'bow'], lines: ['見て見て！', 'こんにちは！', 'ふんふ〜ん♪'] },
    { name: '左のほう', weight: 2, at: [-0.19, -0.12], face: 'camera',
      acts: ['jump', 'fan', 'tilt', 'spin'], lines: ['こっちこっち！', 'まだまだ元気！'] },
    { name: '右のほう', weight: 2, at: [0.19, -0.12], face: 'camera',
      acts: ['spin', 'jump', 'banzai', 'tilt'], lines: ['ここだよ〜', 'いい感じ♪'] },
    { name: 'おく', weight: 1.5, at: [0, -0.35], face: 'camera',
      acts: ['wave', 'jump', 'dance'], lines: ['おーい！'] },
    { name: 'さんぽ', weight: 2, at: null, face: 'camera',
      acts: ['jump', 'spin', 'banzai'], lines: ['どこ行こうかな'] },
  ],

  walkLines: ['てくてく…', '♪', 'いそげ〜'],             // 移動しながら
  tapLines: ['こんにちは！', 'なあに？', 'あそぼう！'],  // タップされたとき
};
