// のとんの体と「自分で行動を決める仕組み」。島のページ（free.html）とカメラのページ（ar.html）で共通。
// 行き先を選ぶ → 歩く・走る・跳ねる → 向きを変える → 何かする → ひと休み、をくり返す
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 設定は、書き換えがすぐ反映されるように毎回読み直す
export async function loadSettings() {
  await import(`./free-settings.js?t=${Date.now()}`);
  return window.SETTINGS;
}

const LABELS = { stand: 'ぼんやりしています', wave: '手を振っています', jump: 'ジャンプしています', bow: 'おじぎしています',
  banzai: 'ばんざいしています', spin: 'くるっと回っています', fan: 'すずんでいます', tilt: '首をかしげています',
  dance: 'おどっています' };
const TIMES = { wave: 2, banzai: 2, fan: 2, dance: 2 };  // くり返す回数（書いていないものは1回）

const pick = list => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

function makeShadow() {  // 足元の影
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(20,35,20,0.45)');
  gradient.addColorStop(1, 'rgba(20,35,20,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/**
 * places    行き先の一覧（free-settings.js）
 * area      歩ける範囲 { x: [左, 右], z: [奥, 手前], radius: 中心からの最大 }
 * obstacles 通り抜けないもの [右, 手前, 半径]
 * start     最初に立つ位置 [右, 手前]
 * viewerYaw 見ている人の方向（角度・ラジアン）を返す関数
 */
export async function createNoton({ S, places, area, obstacles = [], start = [0, 0], viewerYaw }) {
  const gltf = await new GLTFLoader().loadAsync('chara.glb');
  const object = new THREE.Group();  // 置き場所ぜんたい
  const hero = new THREE.Group();    // 立つ位置と向き
  hero.add(gltf.scene);
  const shadow = makeShadow();
  object.add(hero, shadow);
  const body = gltf.scene.getObjectByName('chara');  // 動きの中の上下（ジャンプなど）
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const actions = Object.fromEntries(gltf.animations.map(clip => [clip.name, mixer.clipAction(clip)]));

  // 跳ねながら進むときは、ばんざいの動きを止めずにくり返す
  actions.skip = mixer.clipAction(Object.assign(gltf.animations.find(clip => clip.name === 'banzai').clone(), { name: 'skip' }));
  for (const name of Object.keys(LABELS).filter(name => name !== 'stand')) {
    actions[name].setLoop(THREE.LoopRepeat, TIMES[name] ?? 1).clampWhenFinished = true;
    actions[name].timeScale = S.tempo;
  }
  actions.skip.timeScale = S.tempo;
  actions.gait_walk.timeScale = S.walkSpeed / 0.2;  // 足の運びを、進む速さに合わせる
  actions.gait_run.timeScale = S.runSpeed / 0.55;
  const GAITS = { walk: ['gait_walk', S.walkSpeed, '歩いて'], run: ['gait_run', S.runSpeed, '走って'],
    skip: ['skip', S.skipSpeed, '跳ねて'] };

  const pos = new THREE.Vector3(start[0], 0, start[1]);
  let yaw = 0, targetYaw = 0, mode = 'idle', timer = 0, length = 0.6, speed = 0;
  let goal = null, playing = null, lastPlace = null, actsLeft = 0, lastAct = '';
  let now = 0, speech = '', speechUntil = -99, status = 'いま：ひと休み中';
  const talkGap = S.talkGap ?? [4, 6.5], talkTime = S.talkTime ?? 2.4;
  let nextTalk = between(...talkGap), recent = [];  // 次に話す時刻と、最近言ったこと
  let reach = 1;  // 歩く範囲の倍率（カメラのページで、傾きが使えないときに縮める）
  const seconds = name => actions[name].getClip().duration * (TIMES[name] ?? 1) / S.tempo;

  function play(name, fade = 0.25) {
    const next = actions[name];
    if (next === playing) { next.reset().play(); return; }
    next.reset().fadeIn(fade).play();
    playing?.fadeOut(fade);
    playing = next;
  }

  function turn(to, dt, rate) {  // 近いほうへ回る。残りの角度を返す
    const diff = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
    yaw += diff * Math.min(1, rate * dt);
    return Math.abs(diff);
  }

  // 話し終えてから talkGap の最短の秒数がたつまでは、次を話さない（タップされたときは別）
  function say(lines, force = false) {
    if (!lines?.length || (!force && now < speechUntil + talkGap[0])) return;
    const fresh = lines.filter(line => !recent.includes(line));  // 最近言ったことは、なるべく言わない
    speech = pick(fresh.length ? fresh : lines);
    recent = [speech, ...recent].slice(0, 4);
    speechUntil = now + talkTime;
    nextTalk = speechUntil + between(...talkGap);
  }

  function chatter() {  // 話し終えてから talkGap の範囲の秒数がたっても黙っていたら、いまの様子に合ったことを話す
    const own = (mode === 'move' ? S.walkLines : goal?.place.lines) ?? [];
    const lines = own.length && Math.random() < 0.5 ? own : S.chatLines ?? [];
    say(lines.length ? lines : own);
  }

  function begin(nextMode, duration = 0) {
    mode = nextMode;
    timer = 0;
    length = duration;
  }

  function freeSpot() {
    for (let i = 0; i < 50; i++) {
      const p = new THREE.Vector3(between(...area.x) * reach, 0, between(...area.z) * reach);
      if (p.length() < area.radius * reach && obstacles.every(([x, z, r]) => Math.hypot(p.x - x, p.z - z) > r + 0.03)) return p;
    }
    return new THREE.Vector3(start[0] * reach, 0, start[1] * reach);
  }

  function decide() {  // weight が大きい場所ほど選ばれる。同じ場所は続けて選ばない
    const choices = places.filter(place => place !== lastPlace);
    let roll = Math.random() * choices.reduce((sum, place) => sum + place.weight, 0);
    const place = choices.find(candidate => (roll -= candidate.weight) < 0) ?? choices[0];
    lastPlace = place;
    goal = { place, at: place.at ? new THREE.Vector3(place.at[0] * reach, 0, place.at[1] * reach) : freeSpot() };
    const dice = Math.random();
    const [clip, gaitSpeed, how] = GAITS[dice < S.runChance ? 'run' : dice < S.runChance + S.skipChance ? 'skip' : 'walk'];
    speed = gaitSpeed;
    begin('move');
    play(clip);
    status = `いま：${place.at ? place.name + 'へ' : 'ぶらぶら'}${how}います`;
    if (Math.random() < S.talkChance) say(S.walkLines);
  }

  function walkToGoal(dt) {
    const to = goal.at.clone().sub(pos);
    const left = to.length();
    if (left < 0.02 || timer > 12) { arrive(); return; }  // 12秒で着けなければ、そこでやめる
    to.normalize();
    for (const [x, z, r] of obstacles) {  // 前に物があれば、よけて回り込む
      const away = new THREE.Vector3(pos.x - x, 0, pos.z - z);
      const along = THREE.MathUtils.clamp(-away.dot(to), 0, left);
      if (Math.hypot(away.x + to.x * along, away.z + to.z * along) >= r || away.length() > r + 0.1) continue;
      away.normalize();
      const side = new THREE.Vector3(-away.z, 0, away.x);
      if (side.dot(to) < 0) side.negate();
      to.copy(side).addScaledVector(away, 0.2).normalize();
    }
    if (turn(Math.atan2(to.x, to.z), dt, 7) < 1.2) pos.addScaledVector(to, Math.min(speed * dt, left));
    for (const [x, z, r] of obstacles) {
      const d = Math.hypot(pos.x - x, pos.z - z);
      if (d > 0 && d < r) pos.set(x + (pos.x - x) / d * r, 0, z + (pos.z - z) / d * r);
    }
    if (pos.length() > area.radius * reach) pos.setLength(area.radius * reach);
  }

  function arrive() {
    targetYaw = goal.place.face === 'camera' ? viewerYaw(pos) : THREE.MathUtils.degToRad(goal.place.face);
    const [fewest, most] = S.actsPerVisit;
    actsLeft = fewest + Math.floor(Math.random() * (most - fewest + 1));
    begin('face');
    play('stand');
  }

  function act() {
    const others = goal.place.acts.filter(name => name !== lastAct);  // 同じ動作は続けない
    const name = lastAct = pick(others.length ? others : goal.place.acts);
    actsLeft -= 1;
    begin('act', name === 'stand' ? between(1, 2) : seconds(name));
    play(name, 0.2);
    status = `いま：${goal.place.at ? goal.place.name + 'で' : ''}${LABELS[name]}`;
    if (Math.random() < S.talkChance) say(goal.place.lines);
  }

  function rest() {
    begin('idle', between(...S.pause));
    play('stand');
    targetYaw = yaw + between(-0.9, 0.9);  // きょろきょろする
    status = 'いま：ひと休み中';
  }

  function greet(lines = S.tapLines) {  // lines に [] を渡すと、話さずに手をふるだけ
    const name = pick(['wave', 'jump', 'bow', 'banzai']);
    begin('greet', seconds(name));
    play(name, 0.15);
    say(lines, true);
    status = 'いま：あいさつしています';
  }

  function update(dt) {
    now += dt;
    timer += dt;
    if (now >= nextTalk && mode !== 'greet') chatter();
    if (mode === 'move') walkToGoal(dt);
    else if (mode === 'face') { if (turn(targetYaw, dt, 12) < 0.15 || timer > 1) act(); }
    else if (mode === 'act') {
      if (goal.place.face === 'camera') turn(viewerYaw(pos), dt, 2);
      if (timer >= length) { if (actsLeft > 0) act(); else rest(); }
    }
    else if (mode === 'greet') { turn(viewerYaw(pos), dt, 10); if (timer >= length) rest(); }
    else { turn(targetYaw, dt, 5); if (timer >= length) decide(); }
    hero.position.copy(pos);
    hero.rotation.y = yaw;
    mixer.update(dt);
    shadow.position.set(pos.x, 0.002, pos.z);
    shadow.scale.setScalar((1 - Math.min(0.5, body.position.y * 2.5)) * hero.scale.x);
  }

  play('stand');
  return {
    object, pos, update, greet,
    setSize: k => hero.scale.setScalar(k),  // 歩く範囲はそのままで、体の大きさだけを変える
    setReach: k => { reach = k; },          // 体の大きさはそのままで、歩く範囲だけを k 倍にする
    warp: () => { pos.set(start[0] * reach, 0, start[1] * reach); rest(); },  // 最初の位置へ戻す（呼ばれたとき）
    get size() { return hero.scale.x; },
    get lift() { return body.position.y; },
    get speech() { return now < speechUntil ? speech : ''; },
    get status() { return status; },
    get state() {
      return { mode, place: goal?.place.name, x: pos.x, z: pos.z, left: goal ? pos.distanceTo(goal.at) : 0, yaw,
        clip: playing.getClip().name, status };
    },
  };
}
