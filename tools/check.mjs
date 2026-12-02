// 自查脚本：在项目根目录运行 node tools/check.mjs
// 检查 js/themes.js 的每套配色格式是否正确、所有 js 是否有语法错误、手势库文件是否齐全
// 全部通过会打印「全部通过」，否则逐条列出问题，按提示改完再跑一次
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const err = m => errs.push(m);

// 1. 语法检查
for (const f of ['js/themes.js', 'js/engine.js', 'js/gesture.js']) {
  try { new vm.Script(readFileSync(join(root, f), 'utf8'), { filename: f }); }
  catch (e) { err(`${f} 有语法错误：${e.message}`); }
}

// 2. 读取配色
let themes = [];
try {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(root, 'js/themes.js'), 'utf8'), ctx);
  themes = ctx.window.THEMES;
  if (!Array.isArray(themes) || !themes.length) err('js/themes.js 里没有 window.THEMES 数组，或者数组是空的');
} catch (e) { err('js/themes.js 运行出错：' + e.message); themes = []; }

const HEX = /^#[0-9a-fA-F]{6}$/;
const COLOR = v => HEX.test(v) || /^rgba?\(/.test(v);
const ids = new Set();
for (const [i, t] of (themes || []).entries()) {
  const at = `第 ${i + 1} 套配色${t && t.name ? '「' + t.name + '」' : ''}`;
  if (!t || typeof t !== 'object') { err(`${at} 不是 { } 对象`); continue; }
  const hex = (k, v) => { if (!HEX.test(v)) err(`${at} 的 ${k} 应该是 #RRGGBB 六位颜色，现在是 ${JSON.stringify(v)}`); };
  const hexList = (k, min) => {
    const v = t[k];
    if (!Array.isArray(v) || v.length < min) return err(`${at} 的 ${k} 应该是至少 ${min} 个颜色的数组`);
    v.forEach((c, j) => hex(`${k}[${j}]`, c));
  };
  if (!/^[a-z0-9-]+$/.test(t.id || '')) err(`${at} 的 id 只能用小写字母、数字和连字符，现在是 ${JSON.stringify(t.id)}`);
  else if (ids.has(t.id)) err(`${at} 的 id「${t.id}」和前面的重复了`);
  ids.add(t.id);
  if (!t.name) err(`${at} 缺少 name`);
  ['acc', 'acc2', 'bg', 'moon', 'star', 'snow'].forEach(k => hex(k, t[k]));
  hexList('sky', 3); hexList('ground', 2); hexList('pine', 2);
  ['leaf', 'garland', 'orn', 'fx'].forEach(k => hexList(k, 1));
  if (!Array.isArray(t.aur) || t.aur.length !== 3) err(`${at} 的 aur 应该写成 [颜色1, 颜色2, 亮度]`);
  else { hex('aur[0]', t.aur[0]); hex('aur[1]', t.aur[1]); if (typeof t.aur[2] !== 'number' || t.aur[2] < 0 || t.aur[2] > 1.5) err(`${at} 的极光亮度 aur[2] 应该是 0 到 1.5 之间的数字`); }
  if (t.gain !== undefined && (typeof t.gain !== 'number' || t.gain <= 0 || t.gain > 2)) err(`${at} 的 gain 应该是 0 到 2 之间的数字`);
  if (!['snow', 'heart', 'star'].includes(t.shape)) err(`${at} 的 shape 只能是 'snow'、'heart'、'star'`);
  if (![0, 1, 3, 4].includes(t.kind)) err(`${at} 的 kind 只能是 0、1、3、4`);
  if (typeof t.meteor !== 'number' || t.meteor <= 0) err(`${at} 的 meteor 应该是大于 0 的数字`);
  if (!t.rise || ![0, 1, 3, 4].includes(t.rise.kind) || typeof t.rise.rate !== 'number' || typeof t.rise.size !== 'number') err(`${at} 的 rise 应该写成 { kind: 0/1/3/4, rate: 数字, size: 数字 }`);
  const group = (k, keys) => {
    if (!t[k]) return err(`${at} 缺少 ${k}`);
    keys.forEach(x => { if (!COLOR(t[k][x])) err(`${at} 的 ${k}.${x} 缺失或不是颜色`); });
  };
  group('deer', ['body', 'dark', 'light', 'antler', 'scarf', 'nose', 'hoof', 'glow']);
  group('sleigh', ['sleigh', 'trim', 'suit', 'sack', 'mitten', 'gift1', 'gift2']);
  if (!Array.isArray(t.gifts) || !t.gifts.length) err(`${at} 的 gifts 至少要有一个礼物`);
  else t.gifts.forEach((g, j) => { if (!Array.isArray(g) || g.length !== 3) err(`${at} 的 gifts[${j}] 应该是 [盒身, 盒盖, 丝带] 三个颜色`); else g.forEach((c, n) => hex(`gifts[${j}][${n}]`, c)); });
  if (!['silent', 'jingle', 'wish'].includes(t.song)) err(`${at} 的 song 只能是 'silent'、'jingle'、'wish'`);
}

// 3. 手势库文件
const LIB = 'vendor/mediapipe-hands/';
['hands.js', 'hands.binarypb', 'hand_landmark_full.tflite', 'hand_landmark_lite.tflite', 'hands_solution_packed_assets.data',
  'hands_solution_packed_assets_loader.js', 'hands_solution_simd_wasm_bin.data', 'hands_solution_simd_wasm_bin.js',
  'hands_solution_simd_wasm_bin.wasm', 'hands_solution_wasm_bin.js', 'hands_solution_wasm_bin.wasm']
  .forEach(f => { const p = join(root, LIB, f); if (!existsSync(p)) err(`缺少手势库文件 ${LIB}${f}`); else if (!f.endsWith('simd_wasm_bin.data') && statSync(p).size === 0) err(`手势库文件 ${LIB}${f} 是空的`); });

// 4. 页面引用
const html = readFileSync(join(root, 'index.html'), 'utf8');
['js/themes.js', 'js/engine.js', 'js/gesture.js'].forEach(f => { if (!html.includes(`src="${f}"`)) err(`index.html 没有引用 ${f}`); });

if (errs.length) { console.log(`发现 ${errs.length} 个问题：`); errs.forEach((m, i) => console.log(`${i + 1}. ${m}`)); process.exit(1); }
console.log(`全部通过：${themes.length} 套配色 ${themes.map(t => t.id).join('、')}`);
