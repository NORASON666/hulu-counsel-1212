// 支持網 three.js 圖層：底層 #net（一般頁，畫在卡片後面）＋上層 #fx（大圖頁的光點，screen 混色）
(function () {
  if (!window.THREE) return;
  const W = 1920, H = 1080, stage = document.getElementById('stage');
  const PR = Math.min(window.devicePixelRatio || 1, 2);

  function makeCanvas(id, z, blend) {
    const c = document.createElement('canvas');
    c.id = id;
    c.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:${z};pointer-events:none;transition:opacity .8s ease;` + (blend ? `mix-blend-mode:${blend};` : '');
    stage.insertBefore(c, stage.firstChild);
    return c;
  }
  function makeRenderer(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(PR); r.setSize(W, H, false); r.setClearColor(0x000000, 0);
    return r;
  }
  // 1 單位＝1 像素的相機
  function makeCamera() {
    const fov = 35, cam = new THREE.PerspectiveCamera(fov, W / H, 1, 6000);
    cam.position.z = (H / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    return cam;
  }
  // 圓形光暈貼圖
  function glowTex(inner, outer) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, inner); gr.addColorStop(.35, outer); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // ───────── 底層：支持網 ─────────
  const netCanvas = makeCanvas('net', 0);
  const R1 = makeRenderer(netCanvas), cam1 = makeCamera(), scene = new THREE.Scene();
  const net = new THREE.Group(); scene.add(net);
  const COL = [0x12b3a6, 0x2f5bff, 0x7b3cff, 0xff7a1a];   // 家庭、教師、輔導、外部資源
  const RAD = [120, 195, 270, 345];

  // 核心（孩子）
  const core = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 32), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
  net.add(core);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,140,40,.95)', 'rgba(255,90,40,.35)'), transparent: true, depthWrite: false }));
  coreGlow.scale.set(170, 170, 1); net.add(coreGlow);

  const nodes = [];  // {mesh, ring, a, speed}
  const rings = [];
  RAD.forEach((r, k) => {
    const ring = new THREE.Group();
    ring.rotation.set(Math.PI / 2.4 + k * .18, k * .55, k * .3);
    net.add(ring); rings.push(ring);
    const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    ring.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: COL[k], transparent: true, opacity: .35 })));
    const n = 5 + k * 2;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(7 - k * .8, 16, 16), new THREE.MeshBasicMaterial({ color: COL[k] }));
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,255,255,.9)', 'rgba(140,120,255,.25)'), transparent: true, depthWrite: false, opacity: .6 }));
      g.scale.set(34, 34, 1); m.add(g);
      ring.add(m);
      nodes.push({ mesh: m, ring: k, r, a: i / n * Math.PI * 2 + k, speed: (.12 + Math.random() * .1) * (k % 2 ? -1 : 1) });
    }
  });
  // 連線：每個節點連核心＋相鄰環最近節點
  const maxSeg = nodes.length * 3;
  const segPos = new Float32Array(maxSeg * 6), segCol = new Float32Array(maxSeg * 6);
  const segGeo = new THREE.BufferGeometry();
  segGeo.setAttribute('position', new THREE.BufferAttribute(segPos, 3));
  segGeo.setAttribute('color', new THREE.BufferAttribute(segCol, 3));
  const segs = new THREE.LineSegments(segGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .28 }));
  net.add(segs);
  // 漂浮微粒
  const dustN = 260, dPos = new Float32Array(dustN * 3), dVel = [];
  for (let i = 0; i < dustN; i++) {
    dPos[i * 3] = (Math.random() - .5) * 2200; dPos[i * 3 + 1] = (Math.random() - .5) * 1300; dPos[i * 3 + 2] = (Math.random() - .5) * 600;
    dVel.push(.1 + Math.random() * .35);
  }
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: 9, map: glowTex('rgba(123,60,255,.9)', 'rgba(47,91,255,.3)'), transparent: true, depthWrite: false, opacity: .55 }));
  scene.add(dust);

  // ───────── 上層：大圖頁光點 ─────────
  const fxCanvas = makeCanvas('fx', 6, 'screen');
  const R2 = makeRenderer(fxCanvas), cam2 = makeCamera(), fxScene = new THREE.Scene();
  const spN = 140, sPos = new Float32Array(spN * 3), sCol = new Float32Array(spN * 3), sVel = [];
  const pal = [[1, .55, .15], [.55, .4, 1], [1, 1, 1], [.3, .5, 1]];
  for (let i = 0; i < spN; i++) {
    sPos[i * 3] = (Math.random() - .5) * 2000; sPos[i * 3 + 1] = (Math.random() - .5) * 1200; sPos[i * 3 + 2] = Math.random() * 300;
    const c = pal[i % 4]; sCol.set(c, i * 3); sVel.push(.4 + Math.random() * 1.1);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 22, vertexColors: true, map: glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,.25)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .85 }));
  fxScene.add(sparks);

  // ───────── 依頁面決定位置 ─────────
  const target = { x: 760, y: 360, s: 1, o: .9 }, cur = { x: 760, y: 360, s: 1 };
  function layout(slide) {
    const hero = slide.classList.contains('hero');
    const statement = !!slide.querySelector('.statement');
    const grid = !!slide.querySelector('.issues');
    if (statement) Object.assign(target, { x: 720, y: 0, s: 1.15, o: 1 });
    else if (grid) Object.assign(target, { x: 820, y: 400, s: .75, o: .8 });
    else Object.assign(target, { x: 760, y: 360, s: 1.05, o: .9 });
    netCanvas.style.opacity = hero ? 0 : target.o;
    fxCanvas.style.opacity = hero ? 1 : 0;
  }
  document.addEventListener('slidechange', e => layout(e.detail));
  const on = document.querySelector('.slide.on'); if (on) layout(on);

  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

  const clock = new THREE.Clock();
  (function tick() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    // 支持網
    if (netCanvas.style.opacity !== '0') {
      cur.x += (target.x - cur.x) * .05; cur.y += (target.y - cur.y) * .05; cur.s += (target.s - cur.s) * .05;
      net.position.set(cur.x, cur.y, 0); net.scale.setScalar(cur.s);
      net.rotation.y = t * .08 + mx * .5; net.rotation.x = -my * .4 + Math.sin(t * .3) * .08;
      core.scale.setScalar(1 + Math.sin(t * 2.2) * .08); coreGlow.scale.setScalar(170 + Math.sin(t * 2.2) * 22);
      const world = [];
      nodes.forEach(n => { n.a += n.speed * dt; n.mesh.position.set(Math.cos(n.a) * n.r, Math.sin(n.a) * n.r, 0); });
      net.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(net.matrixWorld).invert();
      nodes.forEach(n => world.push(n.mesh.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)));
      let s = 0;
      const put = (a, b, ca, cb) => { segPos.set([a.x, a.y, a.z, b.x, b.y, b.z], s * 6); segCol.set([...ca, ...cb], s * 6); s++; };
      const orange = [1, .48, .1];
      nodes.forEach((n, i) => {
        const c = new THREE.Color(COL[n.ring]); const cc = [c.r, c.g, c.b];
        put(world[i], new THREE.Vector3(0, 0, 0), cc, orange);
        // 連外一環最近的節點
        let best = -1, bd = 1e9;
        nodes.forEach((m, j) => { if (m.ring === n.ring + 1) { const d = world[i].distanceToSquared(world[j]); if (d < bd) { bd = d; best = j; } } });
        if (best >= 0) { const c2 = new THREE.Color(COL[nodes[best].ring]); put(world[i], world[best], cc, [c2.r, c2.g, c2.b]); }
      });
      segGeo.setDrawRange(0, s * 2); segGeo.attributes.position.needsUpdate = true; segGeo.attributes.color.needsUpdate = true;
      for (let i = 0; i < dustN; i++) { dPos[i * 3 + 1] += dVel[i]; if (dPos[i * 3 + 1] > 650) dPos[i * 3 + 1] = -650; }
      dGeo.attributes.position.needsUpdate = true;
      dust.rotation.y = mx * .15;
      R1.render(scene, cam1);
    }
    // 大圖頁光點
    if (fxCanvas.style.opacity !== '0') {
      for (let i = 0; i < spN; i++) {
        sPos[i * 3 + 1] += sVel[i]; sPos[i * 3] += Math.sin(t * .8 + i) * .3;
        if (sPos[i * 3 + 1] > 640) { sPos[i * 3 + 1] = -640; sPos[i * 3] = (Math.random() - .5) * 2000; }
      }
      sGeo.attributes.position.needsUpdate = true;
      sparks.material.size = 20 + Math.sin(t * 3) * 3;
      sparks.position.x = mx * 30; sparks.position.y = -my * 20;
      R2.render(fxScene, cam2);
    }
    requestAnimationFrame(tick);
  })();
})();
