// =====================================================================
// 手势控制：用摄像头识别手势，驱动圣诞树
// 识别库是 vendor/mediapipe-hands 里的 MediaPipe Hands，点按钮后才加载
// 想改手势对应的效果，改下面 ACTIONS 区域；识别规则在 classify 里
// =====================================================================
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const LIB = 'vendor/mediapipe-hands/';
  const MOBILE = Math.min(innerWidth, innerHeight) < 700 || /Mobi|Android|iPhone/i.test(navigator.userAgent);
  const WECHAT = /MicroMessenger/i.test(navigator.userAgent);
  const NAMES = { open: '张开手掌', fist: '握拳', point: '伸出食指', pinch: '捏合', victory: '比耶', none: '没认出手势', nohand: '没看到手' };
  const EFFECTS = { open: '星光绽放', fist: '收回树形', point: '指尖画星尘', pinch: '松开放烟花', victory: '召唤圣诞老人', none: '', nohand: '把手放到镜头前' };

  const btn = $('#bGesture'), panel = $('#gpanel'), video = $('#gvideo'), stat = $('#gstat'), cursor = $('#hand');
  let on = false, loading = false, hands = null, stream = null, busy = false;
  let label = 'nohand', cand = 'nohand', candN = 0, pinchFrames = 0, lastSanta = 0, lastPalmX = null;
  let tip = [0, 0], palm = [0, 0];

  const api = () => window.treeAPI;
  const toast = (s, ms) => { if (api() && api().toast) api().toast(s, ms); };
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ---------- 识别规则：输入 21 个手部关键点，输出手势名
  function classify(lm) {
    const scale = d2(lm[0], lm[9]) || 1e-6;
    const ext = (t, p) => d2(lm[t], lm[0]) > d2(lm[p], lm[0]) * 1.12;
    const idx = ext(8, 6), mid = ext(12, 10), ring = ext(16, 14), pinky = ext(20, 18);
    const pinchD = d2(lm[4], lm[8]) / scale;
    if (pinchD < 0.3 && d2(lm[8], lm[0]) / scale > 0.95) return 'pinch';
    const n = idx + mid + ring + pinky;
    if (n >= 4) return 'open';
    if (n === 0) return 'fist';
    if (idx && !mid && !ring && !pinky) return 'point';
    if (idx && mid && !ring && !pinky) return 'victory';
    return 'none';
  }

  // 摄像头画面是镜像的；稍微放大中间区域，手不用伸到画面边缘
  function toScreen(p) {
    const x = Math.min(1, Math.max(0, (0.5 - p.x) * 1.4 + 0.5));
    const y = Math.min(1, Math.max(0, (p.y - 0.5) * 1.4 + 0.5));
    return [x * innerWidth, y * innerHeight];
  }

  // ---------- ACTIONS：手势对应的效果
  function onEnter(g) {
    const t = api(); if (!t) return;
    if (g === 'victory' && performance.now() - lastSanta > 4000) { lastSanta = performance.now(); t.santa(); }
  }
  function onFrame(g) {
    const t = api(); if (!t) return;
    t.setBloom(g === 'open');
    if (g === 'point') t.trailAt(tip[0], tip[1]);
    if (g === 'open' || g === 'fist') {
      if (lastPalmX !== null) { const dx = palm[0] - lastPalmX; if (Math.abs(dx) > 3) t.rotate(dx * 0.006); }
      lastPalmX = palm[0];
    } else lastPalmX = null;
    if (g === 'pinch') pinchFrames++;
    else { if (pinchFrames >= 2) t.burstAt(tip[0], tip[1]); pinchFrames = 0; }
  }

  // ---------- 每帧结果
  function feed(lm) {
    let g = 'nohand';
    if (lm) { g = classify(lm); tip = toScreen(lm[8]); palm = toScreen(lm[9]); }
    if (g === cand) candN++; else { cand = g; candN = 1; }
    if (candN >= 3 && label !== cand) { label = cand; onEnter(label); }
    onFrame(label);
    const pos = (label === 'point' || label === 'pinch') ? tip : palm;
    cursor.style.opacity = lm ? 1 : 0;
    cursor.style.transform = 'translate(' + (pos[0] - 22) + 'px,' + (pos[1] - 22) + 'px) scale(' + (label === 'pinch' ? 0.6 : label === 'open' ? 1.3 : 1) + ')';
    stat.textContent = NAMES[label] + (EFFECTS[label] ? ' · ' + EFFECTS[label] : '');
    return label;
  }

  function loadScript(src) {
    return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('load ' + src)); document.head.appendChild(s); });
  }

  async function start() {
    if (loading) return;
    if (!window.isSecureContext) { toast('要用 https 链接或本地预览打开，才能使用摄像头', 4200); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast(WECHAT ? '微信里调不起摄像头，请点右上角，选在浏览器打开' : '这个浏览器不支持摄像头，请换 Chrome 或 Safari', 4500); return;
    }
    loading = true; btn.textContent = '✋ 手势加载中…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      video.srcObject = stream; await video.play();
      if (!hands) {
        if (!window.Hands) await loadScript(LIB + 'hands.js');
        hands = new window.Hands({ locateFile: f => LIB + f });
        hands.setOptions({ maxNumHands: 1, modelComplexity: MOBILE ? 0 : 1, minDetectionConfidence: 0.6, minTrackingConfidence: 0.5 });
        hands.onResults(r => feed(r.multiHandLandmarks && r.multiHandLandmarks[0]));
        await hands.initialize();
      }
      on = true; document.body.classList.add('gesture-on'); btn.textContent = '✋ 关闭手势';
      toast('手势已开启，对着镜头张开手掌试试', 3000);
      loop();
    } catch (e) {
      console.warn('gesture', e);
      stopCam();
      const n = e && e.name;
      if (n === 'NotAllowedError' || n === 'SecurityError') toast(WECHAT ? '微信里调不起摄像头，请点右上角，选在浏览器打开' : '摄像头权限被拒绝，可在地址栏左侧重新允许', 4500);
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') toast('没有找到可用的摄像头', 3500);
      else if (n === 'NotReadableError') toast('摄像头被别的软件占用了，关掉它再试', 3500);
      else toast('手势引擎加载失败，刷新页面再试', 3500);
      btn.textContent = '✋ 手势控制';
    } finally { loading = false; }
  }

  async function loop() {
    if (!on) return;
    if (!busy && video.readyState >= 2) {
      busy = true;
      try { await hands.send({ image: video }); } catch (e) { console.warn('gesture frame', e); }
      busy = false;
    }
    requestAnimationFrame(loop);
  }

  function stopCam() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } video.srcObject = null; }
  function stop() {
    on = false; stopCam(); document.body.classList.remove('gesture-on'); btn.textContent = '✋ 手势控制';
    cursor.style.opacity = 0; label = cand = 'nohand'; candN = 0; lastPalmX = null; if (api()) api().setBloom(false);
  }

  btn.addEventListener('click', () => { if (on) stop(); else start(); });
  $('#gfold').addEventListener('click', () => panel.classList.toggle('fold'));

  // 测试用：不开摄像头，直接喂关键点
  window.__gesture = { classify, feed, isOn: () => on };
})();
