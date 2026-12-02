(function () {
  const c = document.getElementById('scene-metro');
  if (!c) return;
  const ctx = c.getContext('2d');
  let W = 0, H = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const r = c.getBoundingClientRect();
    W = r.width;
    H = r.height;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('load', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(c);

  const mouse = { x: 0, y: 0, nx: 0, ny: 0, inside: false, clicked: false };
  c.addEventListener('mousemove', e => {
    const r = c.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.nx = (mouse.x / W - 0.5) * 2;
    mouse.ny = (mouse.y / H - 0.5) * 2;
    mouse.inside = true;
  });
  c.addEventListener('mouseleave', () => { mouse.inside = false; });
  c.addEventListener('click', () => { mouse.clicked = true; });

  // Abstract research themes per dibba on hover
  const COACHES = [
    {
      badge: 'DIBBA 01',
      title: 'Cross-Lingual Reasoning',
      line1: 'How meaning & logic hold across',
      line2: 'diverse scripts, tones, and prompts.'
    },
    {
      badge: 'DIBBA 02',
      title: 'Spoken & Cultural Nuance',
      line1: 'Observing native voices, prosody,',
      line2: 'and lived context in the real world.'
    },
    {
      badge: 'DIBBA 03',
      title: 'Social Stance & Vision',
      line1: 'Studying multilingual polarization',
      line2: 'and culturally grounded datasets.'
    }
  ];

  // Starfield
  const stars = Array.from({ length: 52 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.48,
    r: 0.35 + Math.random() * 1.25,
    p: Math.random() * 6.28
  }));

  // 2-Layer Parallax City Skyline
  const farSkyline = Array.from({ length: 18 }, (_, i) => ({
    x: i * 64,
    bw: 34 + ((i * 19) % 28),
    bh: 52 + ((i * 37) % 62),
    spire: i % 4 === 0
  }));

  const nearSkyline = Array.from({ length: 22 }, (_, i) => {
    const bw = 24 + ((i * 17) % 24);
    const bh = 32 + ((i * 29) % 48);
    const wins = [];
    for (let wy = 6; wy < bh - 8; wy += 6) {
      for (let wx = 4; wx < bw - 5; wx += 5) {
        if (((wx * 7 + wy * 11 + i * 3) % 10) > 4) {
          wins.push({ wx, wy, gold: ((wx + wy + i) % 3 === 0) });
        }
      }
    }
    return { x: i * 52, bw, bh, wins };
  });

  // Train geometry — large cut-away coaches with full interior details
  const numCoaches = 3;
  const coachW = 202;
  const coachH = 64;
  const coachGap = 8;
  const trainTotalW = numCoaches * coachW + (numCoaches - 1) * coachGap;

  // Storyboard States:
  // 'arriving' -> 'doors_open' -> 'boarding' -> 'observing' -> 'departing'
  let state = 'arriving';
  let stateTime = 0;
  let trainX = -trainTotalW - 30;
  let trainV = 2.4;
  let bgScroll = 0;
  let doorOpen = 0;       // 0..1
  let anujBoarded = false;
  let anujWalkProg = 0;   // 0..1
  let activeSpeaker = 0;  // 0 = Punjabi (Dibba 1), 1 = Hindi (Dibba 2), 2 = English (Dibba 3)
  let speakerTimer = 0;

  const arcSparks = [];
  let shootStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, a: 0 };

  // Conversational exchanges inside the 3 dibbas (speaker A & listener B reply to each other!)
  const dialogues = [
    {
      coach: 0,
      spkAX: 76,
      spkBX: 100,
      lang: 'Punjabi · ਪੰਜਾਬੀ',
      color: '#f08078',
      turns: [
        { who: 'A', word: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ!', sub: 'Greeting · Prosodic warmth' },
        { who: 'B', word: 'ਹਾਂਜੀ ਵੀਰ ਜੀ!', sub: 'Honorific particle "जी"' },
        { who: 'A', word: 'ਕੀ ਹਾਲ ਚਾਲ?', sub: 'Tonal contour & gesture' }
      ]
    },
    {
      coach: 1,
      spkAX: 140,
      spkBX: 164,
      lang: 'Hindi · हिन्दी',
      color: '#e2b48a',
      turns: [
        { who: 'A', word: 'नमस्ते भाई!', sub: 'Colloquial register' },
        { who: 'B', word: 'अरे वाह, सही है!', sub: 'Discourse marker "अरे"' },
        { who: 'A', word: 'मतलब समझो...', sub: 'Pragmatic implicature' }
      ]
    },
    {
      coach: 2,
      spkAX: 66,
      spkBX: 90,
      lang: 'English · Code-Mix',
      color: '#c996b4',
      turns: [
        { who: 'A', word: 'Wait, seriously?', sub: 'Rising pitch question' },
        { who: 'B', word: 'Yeah, literally!', sub: 'Emphatic stance shift' },
        { who: 'A', word: 'Makes total sense.', sub: 'Shared context nod' }
      ]
    }
  ];

  function spawnPantographSpark(x, y) {
    for (let i = 0; i < 6; i++) {
      arcSparks.push({
        x, y,
        vx: -0.8 + (Math.random() - 0.5) * 1.6,
        vy: -0.4 - Math.random() * 1.1,
        a: 1
      });
    }
  }

  function resetCycle(t) {
    state = 'arriving';
    stateTime = t;
    trainX = -trainTotalW - 20;
    trainV = 2.4;
    doorOpen = 0;
    anujBoarded = false;
    anujWalkProg = 0;
    activeSpeaker = 0;
    speakerTimer = t;
  }

  // Simple feminine character for An�
  function drawAnu(x, footY, opts) {
    const t = opts.t || 0;
    const breath = Math.sin(t * 0.003 + (opts.seed || 0)) * 0.45;
    const dir = (opts.lookX || 1) >= 0 ? 1 : -1;
    const back = -dir;
    const headR = 4.3;
    const hx = x + dir * 0.3;
    const hy = footY - 33 + headR + breath;
    const shoulderY = hy + headR + 1.2;
    const waistY = shoulderY + 7;
    const hemY = footY - 7;
    const stride = (opts.stride || 0) * 0.6;
    const skin = '#f2bc91';
    const hair = '#2e130b';
    const dress = '#e0566b';

    // Shadow
    ctx.fillStyle = 'rgba(28, 14, 14, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, footY, 4.8, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slim legs + small shoes
    ctx.strokeStyle = skin;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 1.3, hemY);
    ctx.lineTo(x - 1.3 - stride, footY - 1);
    ctx.moveTo(x + 1.3, hemY);
    ctx.lineTo(x + 1.3 + stride, footY - 1);
    ctx.stroke();
    ctx.fillStyle = '#3a1c18';
    ctx.beginPath();
    ctx.ellipse(x - 1.3 - stride + dir * 0.6, footY - 0.7, 1.4, 0.8, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 1.3 + stride + dir * 0.6, footY - 0.7, 1.4, 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Long hair behind (both sides of the neck, to mid-back)
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(hx - 4.8, hy - 1);
    ctx.quadraticCurveTo(hx - 6.2, shoulderY + 5, hx - 4.2, waistY + 3);
    ctx.lineTo(hx + 4.2, waistY + 3);
    ctx.quadraticCurveTo(hx + 6.2, shoulderY + 5, hx + 4.8, hy - 1);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = skin;
    ctx.fillRect(x - 0.9, hy + headR - 1, 1.8, 2.4);

    // Dress: fitted bodice, narrow waist, flared skirt
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(x - 2.4, shoulderY);
    ctx.lineTo(x + 2.4, shoulderY);
    ctx.quadraticCurveTo(x + 1.8, waistY - 2, x + 1.6, waistY);
    ctx.quadraticCurveTo(x + 4, waistY + 3, x + 6.6, hemY);
    ctx.quadraticCurveTo(x, hemY + 1.6, x - 6.6, hemY);
    ctx.quadraticCurveTo(x - 4, waistY + 3, x - 1.6, waistY);
    ctx.quadraticCurveTo(x - 1.8, waistY - 2, x - 2.4, shoulderY);
    ctx.closePath();
    ctx.fill();

    // Waist sash
    ctx.strokeStyle = '#ffd1c4';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 1.7, waistY);
    ctx.lineTo(x + 1.7, waistY);
    ctx.stroke();

    // Arms
    ctx.strokeStyle = skin;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - 2.3, shoulderY + 0.6);
    ctx.lineTo(x - 3.3 + stride * 0.4, waistY + 1.5);
    ctx.moveTo(x + 2.3, shoulderY + 0.6);
    ctx.lineTo(x + 3.3 - stride * 0.4, waistY + 1.5);
    ctx.stroke();

    // Ear cup drawn BEFORE the head so the face overlaps it
    const hpX = hx - dir * 0.9;
    const hpY = hy + 0.8;
    // Ear cup over the ear
    ctx.fillStyle = '#f1eef2';
    ctx.beginPath();
    ctx.ellipse(hpX, hpY, 1.5, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0566b';
    ctx.beginPath();
    ctx.ellipse(hpX, hpY, 0.8, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(hx, hy, headR, 0, Math.PI * 2);
    ctx.fill();

    // Hair cap + side-swept bangs
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(hx, hy - 0.4, headR + 0.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - dir * 3.5, hy - 2);
    ctx.quadraticCurveTo(hx + dir * 2, hy - 5, hx + dir * 4.3, hy - 1.2);
    ctx.quadraticCurveTo(hx + dir * 1.8, hy - 2.6, hx - dir * 1.5, hy - 1.4);
    ctx.closePath();
    ctx.fill();
    // Side lock framing the cheek
    ctx.beginPath();
    ctx.moveTo(hx + back * 0.1, hy - 2.2);
    ctx.quadraticCurveTo(hx + back * 5.6, hy - 1.5, hx + back * 4.6, shoulderY + 4);
    ctx.lineTo(hx + back * 1.8, shoulderY + 3);
    ctx.quadraticCurveTo(hx + back * 0.2, hy + 3.6, hx + back * 0.1, hy + 0.2);
    ctx.quadraticCurveTo(hx + back * 0.4, hy - 1.2, hx + back * 0.1, hy - 2.2);
    ctx.closePath();
    ctx.fill();

    // Face: eye with lashes, blush, lips
    const ex = hx + dir * 2.3;
    const ey = hy + 0.2;
    ctx.fillStyle = '#1c0f0e';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.8, 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c0f0e';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 0.3, ey - 0.6);
    ctx.lineTo(ex - dir * 1.2, ey - 1.2);
    ctx.moveTo(ex + dir * 0.2, ey - 0.7);
    ctx.lineTo(ex + dir * 0.5, ey - 1.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 100, 110, 0.45)';
    ctx.beginPath();
    ctx.arc(hx + dir * 1.5, hy + 1.6, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98a6a';
    ctx.beginPath();
    ctx.ellipse(hx + dir * 3.0, hy + 2.4, 0.6, 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Simple headphones: band over the top of the head, ending at an ear cup
    ctx.strokeStyle = '#f1eef2';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hpX, hpY - 1.5);
    ctx.bezierCurveTo(hpX - dir * 0.8, hy - 9.5, hx + dir * 3.6, hy - 8.0, hx + dir * 3.4, hy - 3.6);
    ctx.stroke();
  }
  // Detailed 2D Character Renderer
  function drawPerson(x, footY, opts) {
    if (opts.isAnuj) {
      drawAnu(x, footY, opts);
      return;
    }
    const h = opts.h || 29;
    const t = opts.t || 0;
    const breath = Math.sin(t * 0.003 + (opts.seed || 0)) * 0.5;
    const headR = opts.isAnuj ? 4.2 : 4.5;
    const headY = footY - h + headR + breath;
    const torsoY = headY + headR + 1;
    const torsoH = h - headR * 2 - 8;

    // Subtle floor shadow under feet
    ctx.fillStyle = 'rgba(28, 14, 14, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, footY, opts.isAnuj ? 4.5 : 5.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Backpack (if worn)
    if (opts.backpack) {
      const bpDir = (opts.lookX || 1) >= 0 ? -1 : 1;
      ctx.fillStyle = opts.backpackColor || '#1c1110';
      ctx.beginPath();
      ctx.roundRect(x + bpDir * 3.5 - 3, torsoY + 1, 6, torsoH - 2, 2);
      ctx.fill();
    }

    // Legs & Shoes
    ctx.strokeStyle = opts.pants || '#241716';
    ctx.lineWidth = opts.isAnuj ? 1.85 : 2.6;
    ctx.lineCap = 'round';
    const stride = opts.stride || 0;
    ctx.beginPath();
    if (opts.seated) {
      ctx.moveTo(x - 1.5, torsoY + torsoH - 2);
      ctx.lineTo(x + 3.5, torsoY + torsoH + 3);
      ctx.lineTo(x + 3.5, footY - 1);
      ctx.moveTo(x + 1.5, torsoY + torsoH - 2);
      ctx.lineTo(x + 6.5, torsoY + torsoH + 3);
      ctx.lineTo(x + 6.5, footY - 1);
    } else if (opts.isAnuj) {
      ctx.moveTo(x - 1.3, torsoY + torsoH);
      ctx.lineTo(x - 1.3 - stride * 0.85, footY - 1);
      ctx.moveTo(x + 1.3, torsoY + torsoH);
      ctx.lineTo(x + 1.3 + stride * 0.85, footY - 1);
    } else {
      ctx.moveTo(x - 1.8, torsoY + torsoH);
      ctx.lineTo(x - 1.8 - stride, footY - 1);
      ctx.moveTo(x + 1.8, torsoY + torsoH);
      ctx.lineTo(x + 1.8 + stride, footY - 1);
    }
    ctx.stroke();

    // Torso / Jacket / Crimson Cloak
    if (opts.isAnuj) {
      const look = opts.lookX || 0;
      const eyeDir = opts.faceLeft ? -1 : (look < 0 ? -1 : 1);
      const backDir = -eyeDir;
      const ink = '#240d07';

      // Graceful narrow-shouldered A-line crimson cloak/coat silhouette
      ctx.fillStyle = '#c01420';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 2.9, torsoY + 0.6);
      ctx.quadraticCurveTo(x - 4.4, torsoY + torsoH * 0.52, x - 6.0, torsoY + torsoH + 1.4);
      ctx.quadraticCurveTo(x, torsoY + torsoH + 2.5, x + 6.0, torsoY + torsoH + 1.4);
      ctx.quadraticCurveTo(x + 4.4, torsoY + torsoH * 0.52, x + 2.9, torsoY + 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle darker cloak fold on the back half
      ctx.fillStyle = '#950912';
      ctx.beginPath();
      ctx.moveTo(x + backDir * 0.4, torsoY + 2.0);
      ctx.lineTo(x + backDir * 2.8, torsoY + 0.9);
      ctx.quadraticCurveTo(x + backDir * 4.3, torsoY + torsoH * 0.52, x + backDir * 5.6, torsoY + torsoH + 1.2);
      ctx.lineTo(x + backDir * 1.1, torsoY + torsoH + 1.6);
      ctx.closePath();
      ctx.fill();

      // Soft tapered cream-peach scarf drape down front of cloak
      ctx.fillStyle = '#fcd7ba';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(x + eyeDir * 0.9 - 1.1, torsoY + 2.2, 2.2, torsoH - 1.6, 1.0);
      ctx.fill();
      ctx.stroke();

      // Neat curved peach scarf collar hugging neck (not wider than shoulders)
      ctx.fillStyle = '#fcd7ba';
      ctx.beginPath();
      ctx.ellipse(x, torsoY + 0.9, 3.8, 1.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = opts.shirt || '#3d2826';
      ctx.beginPath();
      ctx.roundRect(x - 5.2, torsoY, 10.4, torsoH, 3.2);
      ctx.fill();

      // Collar / Hoodie detail
      ctx.fillStyle = 'rgba(253,246,240,0.14)';
      ctx.fillRect(x - 2.5, torsoY, 5, 2);
    }

    // Arm holding overhead grab-strap (for standing commuters minding their own business)
    if (opts.holdStrap) {
      ctx.strokeStyle = opts.shirt || '#3d2826';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, torsoY + 2);
      ctx.lineTo(x + 3, headY - 8);
      ctx.stroke();
    }

    // Head
    const look = opts.lookX || 0;
    const nod = opts.speaking ? Math.sin(t * 0.015) * 0.9 : opts.listening ? Math.sin(t * 0.008) * 0.5 : 0;
    const hx = x + look * 0.45;
    const hy = headY + nod;
    const eyeDir = opts.faceLeft ? -1 : (look < 0 ? -1 : 1);

    // Flowing wavy espresso back hair cascading down behind shoulder (behind head)
    if (opts.isAnuj) {
      const backDir = -eyeDir;
      ctx.fillStyle = '#3b180e';
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(hx + backDir * 0.8, hy - 3.6);
      ctx.bezierCurveTo(
        hx + backDir * 6.8, hy - 1.5,
        hx + backDir * 7.4, hy + 4.2,
        hx + backDir * 4.8, torsoY + 6.4
      );
      ctx.quadraticCurveTo(
        hx + backDir * 3.0, torsoY + 8.0,
        hx + backDir * 1.4, torsoY + 5.8
      );
      ctx.quadraticCurveTo(
        hx + backDir * 2.8, torsoY + 2.6,
        hx + backDir * 0.4, hy + 1.8
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Face / Skin
    ctx.fillStyle = opts.isAnuj ? '#f0b68a' : (opts.skin || '#d4a373');
    ctx.beginPath();
    ctx.arc(hx, hy, headR, 0, Math.PI * 2);
    ctx.fill();
    if (opts.isAnuj) {
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    // Hair / Turban / Bun
    if (opts.turban) {
      ctx.fillStyle = opts.turbanColor || '#c2413b';
      ctx.beginPath();
      ctx.ellipse(hx, hy - 2.2, headR + 1.4, 3.8, -0.08, Math.PI * 0.82, Math.PI * 2.18);
      ctx.fill();
      // Turban fold line
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 3, hy - 2.5);
      ctx.lineTo(x + 4, hy - 1);
      ctx.stroke();
      // Beard for turbaned speaker
      ctx.fillStyle = '#241716';
      ctx.beginPath();
      ctx.arc(hx, hy + 1.2, headR - 0.4, 0.15, Math.PI - 0.15);
      ctx.fill();
    } else if (opts.isAnuj) {
      const backDir = -eyeDir;
      ctx.fillStyle = '#3b180e';
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.6;

      // Top & back hair cap ONLY (leaves the front face completely clear!)
      ctx.beginPath();
      ctx.moveTo(hx + eyeDir * 3.2, hy - 2.6);
      ctx.quadraticCurveTo(hx + eyeDir * 1.4, hy - 5.1, hx - eyeDir * 1.6, hy - 4.7);
      ctx.quadraticCurveTo(hx + backDir * 5.2, hy - 3.6, hx + backDir * 4.5, hy + 1.4);
      ctx.quadraticCurveTo(hx + backDir * 2.0, hy + 0.5, hx + backDir * 1.0, hy - 1.2);
      ctx.quadraticCurveTo(hx + eyeDir * 0.6, hy - 2.6, hx + eyeDir * 3.2, hy - 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft curved front bangs & side lock framing cheek
      ctx.beginPath();
      ctx.moveTo(hx + eyeDir * 0.4, hy - 4.4);
      ctx.quadraticCurveTo(hx + eyeDir * 4.7, hy - 3.4, hx + eyeDir * 4.1, hy - 0.9);
      ctx.quadraticCurveTo(hx + eyeDir * 2.5, hy - 2.3, hx + eyeDir * 0.1, hy - 2.2);
      ctx.closePath();
      ctx.fill();

      // Soft round top bun on crown-back
      const bunX = hx + backDir * 2.8;
      const bunY = hy - 4.8;
      ctx.beginPath();
      ctx.arc(bunX, bunY, 2.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bunX + backDir * 1.2, bunY + 0.9, 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Crimson hair band + two coral-pink sakura cherry blossoms
      ctx.strokeStyle = '#c01420';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(bunX - backDir * 1.8, bunY + 1.1);
      ctx.lineTo(bunX + backDir * 1.3, bunY + 2.4);
      ctx.stroke();

      const drawSakura = (fx, fy, r) => {
        ctx.fillStyle = '#fe8b78';
        for (let p = 0; p < 5; p++) {
          const ang = (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(ang) * r, fy + Math.sin(ang) * r, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#c01420';
        ctx.beginPath();
        ctx.arc(fx, fy, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      };
      drawSakura(bunX - backDir * 0.2, bunY + 2.1, 0.95);
      drawSakura(bunX + backDir * 1.5, bunY + 2.9, 0.72);
    } else {
      ctx.fillStyle = '#180d0b';
      ctx.beginPath();
      ctx.arc(x + look * 0.35, hy - 1.2, headR + 0.6, Math.PI * 0.82, Math.PI * 2.18);
      ctx.fill();
    }

    // Facial Features (drawn AFTER hair cap so face, eye & glasses are crystal clear!)
    if (opts.isAnuj) {
      // Soft rosy cheek blush
      ctx.fillStyle = 'rgba(229, 114, 95, 0.5)';
      ctx.beginPath();
      ctx.arc(hx + eyeDir * 1.4, hy + 1.1, 0.95, 0, Math.PI * 2);
      ctx.fill();

      // Winged eye with feminine eyelash flick
      const ex = hx + eyeDir * 2.15;
      const ey = hy - 0.3;
      ctx.fillStyle = '#1c0f0e';
      ctx.beginPath();
      ctx.arc(ex, ey, 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c0f0e';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(ex - eyeDir * 0.3, ey - 0.4);
      ctx.lineTo(ex - eyeDir * 1.2, ey - 0.95);
      ctx.stroke();

      // Tiny red lip
      ctx.fillStyle = '#c01420';
      ctx.beginPath();
      ctx.arc(hx + eyeDir * 3.1, hy + 1.95, 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Delicate round wire-rim glasses
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex - eyeDir * 1.55, ey - 0.1);
      ctx.lineTo(hx - eyeDir * 0.7, hy - 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1c0f0e';
      ctx.beginPath();
      ctx.arc(hx + eyeDir * 2.2, hy - 0.3, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sleeping commuter Zzz (for passenger minding own business)
    if (opts.sleeping) {
      const zProg = (t * 0.0008 + (opts.seed || 0)) % 1;
      ctx.font = '700 7px Inter, sans-serif';
      ctx.fillStyle = `rgba(28, 15, 14, ${(1 - zProg) * 0.55})`;
      ctx.fillText('z', x + 4 + zProg * 4, headY - 4 - zProg * 7);
    }

    // Open book / newspaper for quiet reader passenger
    if (opts.book) {
      const bx = x + (opts.faceLeft ? -7 : 4);
      const by = torsoY + 3;
      ctx.fillStyle = '#fdf6f0';
      ctx.fillRect(bx, by, 4.5, 5);
      ctx.strokeStyle = '#85726a';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(bx, by, 4.5, 5);
    }

    // Smartphone with screen glow for commuters scrolling minding their own business
    if (opts.phone) {
      const phX = x + (opts.faceLeft ? -6.8 : 4.5);
      const phY = torsoY + 3.5;
      ctx.fillStyle = '#e5725f';
      ctx.fillRect(phX, phY, 2.6, 4.2);
      const pg = ctx.createRadialGradient(phX + 1, phY, 0.5, phX + 1, phY - 3, 9);
      pg.addColorStop(0, 'rgba(247,165,158,0.34)');
      pg.addColorStop(1, 'rgba(247,165,158,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(phX + 1, phY - 2, 9, 0, Math.PI * 2); ctx.fill();
    }

    // Anù's signature Pink & Red Over-Ear Headphones, Field Notebook & Animated Pen
    if (opts.isAnuj) {
      // Pink headband with dark ink edge + red adjuster cuff
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(hx - eyeDir * 0.3, hy - 0.2, headR + 1.1, Math.PI * 1.12, Math.PI * 1.82);
      ctx.stroke();
      ctx.strokeStyle = '#fe7b67';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx - eyeDir * 0.3, hy - 0.2, headR + 1.1, Math.PI * 1.12, Math.PI * 1.82);
      ctx.stroke();

      const earX = hx - eyeDir * 1.15;
      const earY = hy + 0.6;
      // Small red adjuster clamp above earcup
      ctx.fillStyle = '#c01420';
      ctx.fillRect(earX - 1.1, earY - 3.1, 2.2, 1.2);

      // Red outer cup + cream-pink inner face matching profile.jpg
      ctx.fillStyle = '#c01420';
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(earX, earY, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fcdcc5';
      ctx.beginPath();
      ctx.arc(earX, earY, 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Field notebook + writing hand
      const nbDir = look >= 0 ? 1 : -1;
      const nbX = x + (nbDir > 0 ? 4.4 : -9.4);
      const nbY = torsoY + 3.2;
      ctx.fillStyle = '#fff5ec';
      ctx.fillRect(nbX, nbY, 4.8, 5.8);
      ctx.strokeStyle = '#240d07';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(nbX, nbY, 4.8, 5.8);

      // Pen jotting notes in rhythm
      const jot = Math.sin(t * 0.022) * 1.2;
      ctx.strokeStyle = '#c01420';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x + nbDir * 2.5, torsoY + 4.8);
      ctx.lineTo(nbX + 2.4 + jot, nbY + 2.9);
      ctx.stroke();
    }

    // Expressive gesturing hand when actively speaking
    if (opts.speaking) {
      const wave = Math.sin(t * 0.014) * 3.2;
      const dir = opts.faceLeft ? -1 : 1;
      ctx.strokeStyle = opts.skin || '#d4a373';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + dir * 3, torsoY + 3.5);
      ctx.lineTo(x + dir * 9, torsoY + 1 + wave);
      ctx.stroke();
    }
  }

  function render(t) {
    if (!W || !H) { requestAnimationFrame(render); return; }
    if (stateTime === 0) { stateTime = t; speakerTimer = t; }
    ctx.clearRect(0, 0, W, H);

    const px = mouse.inside ? mouse.nx * 6 : Math.sin(t * 0.0004) * 2.5;
    const waterH = 26;
    const bridgeY = H - waterH - 18;
    const stationCenterX = W * 0.5;
    const stopTrainX = stationCenterX - trainTotalW * 0.5;

    // Click cycles the active observed language speaker
    if (mouse.clicked) {
      mouse.clicked = false;
      activeSpeaker = (activeSpeaker + 1) % 3;
      speakerTimer = t;
    }

    // Rotate active language group every 3.4 seconds while observing
    if (t - speakerTimer > 3400) {
      activeSpeaker = (activeSpeaker + 1) % 3;
      speakerTimer = t;
    }

    // Storyboard State Machine
    if (state === 'arriving') {
      const dist = stopTrainX - trainX;
      if (dist > 3.5) {
        trainV = Math.max(0.25, Math.min(2.6, dist * 0.032));
        trainX += trainV;
      } else {
        trainX = stopTrainX;
        trainV = 0;
        state = 'doors_open';
        stateTime = t;
      }
    } else if (state === 'doors_open') {
      doorOpen = Math.min(1, (t - stateTime) / 600);
      if (doorOpen >= 1 && t - stateTime > 750) {
        state = 'boarding';
        stateTime = t;
      }
    } else if (state === 'boarding') {
      anujWalkProg = Math.min(1, (t - stateTime) / 1150);
      if (anujWalkProg >= 1) {
        anujBoarded = true;
        state = 'observing';
        stateTime = t;
        speakerTimer = t;
        spawnPantographSpark(trainX + coachW + coachGap + coachW * 0.5, bridgeY - coachH - 14);
      }
    } else if (state === 'observing') {
      doorOpen = Math.max(0, 1 - (t - stateTime) / 600);
      if (t - stateTime > 700) {
        const cruiseSpeed = mouse.inside ? 0.35 : 0.95;
        bgScroll += cruiseSpeed;
        trainX = stopTrainX + Math.sin(t * 0.0022) * 3.5;
        if (Math.random() < 0.02) {
          spawnPantographSpark(trainX + coachW + coachGap + coachW * 0.5, bridgeY - coachH - 14);
        }
      }
      if (!mouse.inside && t - stateTime > 14500) {
        state = 'departing';
        stateTime = t;
        trainV = 0.4;
      }
    } else if (state === 'departing') {
      trainV = Math.min(3.5, trainV + 0.065);
      trainX += trainV;
      bgScroll += trainV * 0.5;
      if (trainX > W + 40) {
        resetCycle(t);
      }
    }

    // 1. Night Sky, Stars, Shooting Star & Crescent Moon
    const sky = ctx.createLinearGradient(0, 0, 0, bridgeY);
    sky.addColorStop(0, '#0a0606');
    sky.addColorStop(0.55, '#140d0c');
    sky.addColorStop(1, '#261717');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    stars.forEach(st => {
      const a = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(t * 0.002 + st.p));
      ctx.fillStyle = `rgba(253,240,232,${a})`;
      ctx.beginPath();
      ctx.arc(st.x * W - px * 0.2, st.y * H, st.r, 0, Math.PI * 2);
      ctx.fill();
    });

    if (!shootStar.active && Math.random() < 0.003) {
      shootStar = { active: true, x: W * (0.3 + Math.random() * 0.55), y: 14, vx: -4.2, vy: 1.7, a: 1 };
    }
    if (shootStar.active) {
      shootStar.x += shootStar.vx; shootStar.y += shootStar.vy; shootStar.a -= 0.025;
      if (shootStar.a <= 0) shootStar.active = false;
      const sg = ctx.createLinearGradient(shootStar.x, shootStar.y, shootStar.x - shootStar.vx * 7, shootStar.y - shootStar.vy * 7);
      sg.addColorStop(0, `rgba(240,128,120,${shootStar.a})`);
      sg.addColorStop(1, 'rgba(240,128,120,0)');
      ctx.strokeStyle = sg; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(shootStar.x, shootStar.y);
      ctx.lineTo(shootStar.x - shootStar.vx * 7, shootStar.y - shootStar.vy * 7);
      ctx.stroke();
    }

    const moonX = W - 40 - px * 0.3, moonY = 24;
    const mGlow = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, 36);
    mGlow.addColorStop(0, 'rgba(240,128,120,0.22)');
    mGlow.addColorStop(1, 'rgba(240,128,120,0)');
    ctx.fillStyle = mGlow;
    ctx.beginPath(); ctx.arc(moonX, moonY, 36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7c5b8';
    ctx.beginPath(); ctx.arc(moonX, moonY, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0e0909';
    ctx.beginPath(); ctx.arc(moonX + 3.5, moonY - 2, 7.5, 0, Math.PI * 2); ctx.fill();

    // 2. Two-Layer Parallax City Skyline
    const farTotalW = farSkyline.length * 64;
    farSkyline.forEach(b => {
      const bx = ((b.x - bgScroll * 0.22 - px * 0.35) % farTotalW + farTotalW) % farTotalW - 50;
      const by = bridgeY - b.bh;
      ctx.fillStyle = '#0e0909';
      ctx.fillRect(bx, by, b.bw, b.bh);
      if (b.spire) {
        ctx.fillRect(bx + b.bw * 0.5 - 1, by - 9, 2, 9);
        ctx.fillStyle = 'rgba(240,128,120,0.7)';
        ctx.beginPath(); ctx.arc(bx + b.bw * 0.5, by - 10, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    });

    const nearTotalW = nearSkyline.length * 52;
    nearSkyline.forEach(b => {
      const bx = ((b.x - bgScroll * 0.48 - px * 0.55) % nearTotalW + nearTotalW) % nearTotalW - 40;
      const by = bridgeY - b.bh;
      ctx.fillStyle = '#17100f';
      ctx.fillRect(bx, by, b.bw, b.bh);
      b.wins.forEach(w => {
        ctx.fillStyle = w.gold ? 'rgba(240,128,120,0.22)' : 'rgba(187,169,160,0.14)';
        ctx.fillRect(bx + w.wx, by + w.wy, 2.5, 3.2);
      });
    });

    // 3. "SCHOLARS RESIDENCE" Architectural Metro Station Platform
    const stationOffset = (state === 'observing' && t - stateTime > 700)
      ? Math.min(W + 380, (t - stateTime - 700) * 0.085)
      : 0;
    const stW = 340;
    const stX = stationCenterX - stW * 0.5 - stationOffset;
    const stTop = bridgeY - 84;

    if (stX + stW > -50) {
      // Station arched glass canopy
      const stG = ctx.createLinearGradient(stX, stTop, stX, bridgeY);
      stG.addColorStop(0, 'rgba(42, 28, 26, 0.88)');
      stG.addColorStop(1, 'rgba(24, 16, 15, 0.94)');
      ctx.fillStyle = stG;
      ctx.strokeStyle = 'rgba(240, 128, 120, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(stX, stTop, stW, 84, [12, 12, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Station architectural steel pillars & roof trusses
      ctx.strokeStyle = 'rgba(187, 169, 160, 0.16)';
      ctx.lineWidth = 1.2;
      for (let gx = stX + 28; gx < stX + stW - 20; gx += 48) {
        ctx.beginPath(); ctx.moveTo(gx, stTop + 4); ctx.lineTo(gx, bridgeY); ctx.stroke();
      }

      // Warm station lamp cones
      const lampGlow = ctx.createRadialGradient(stX + stW * 0.5, stTop + 14, 8, stX + stW * 0.5, stTop + 34, 150);
      lampGlow.addColorStop(0, 'rgba(240, 128, 120, 0.24)');
      lampGlow.addColorStop(1, 'rgba(240, 128, 120, 0)');
      ctx.fillStyle = lampGlow;
      ctx.fillRect(stX + 4, stTop + 4, stW - 8, 78);

      // Station Main Nameboard: "SCHOLARS RESIDENCE"
      const sbW = 248, sbH = 14;
      const sbX = stX + (stW - sbW) * 0.5, sbY = stTop + 5;
      ctx.fillStyle = '#100a09';
      ctx.strokeStyle = '#f08078';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(sbX, sbY, sbW, sbH, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 7.6px Inter, sans-serif';
      ctx.fillStyle = '#f7a59e';
      ctx.textAlign = 'center';
      const stBanner = "SCHOLAR'S RESIDENCE";
      ctx.fillText(stBanner, sbX + sbW * 0.5, sbY + 9.8);
    }

    // Overhead Catenary Wire & Masts
    const wireY = bridgeY - coachH - 14;
    ctx.strokeStyle = 'rgba(187,169,160,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, wireY);
    ctx.lineTo(W, wireY);
    ctx.moveTo(0, wireY - 6);
    ctx.lineTo(W, wireY - 6);
    ctx.stroke();
    for (let m = 0; m < 6; m++) {
      const mx = ((m * 155 - bgScroll * 1.1) % W + W) % W;
      ctx.strokeStyle = '#2a1d1b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx, bridgeY);
      ctx.lineTo(mx, wireY - 8);
      ctx.stroke();
    }

    // 4. Anuj Waiting on "Scholars Residence" Platform & Boarding Dibba 02
    const dibba2DoorX = stopTrainX + (coachW + coachGap) + coachW * 0.5;
    if (!anujBoarded) {
      const waitX = dibba2DoorX - 20;
      const curAnujX = waitX + (dibba2DoorX - waitX) * anujWalkProg;
      const walkStride = state === 'boarding' ? Math.sin(t * 0.022) * 3.8 : 0;

      // Warm coral spotlight around Anuj on platform
      const ag = ctx.createRadialGradient(curAnujX, bridgeY - 18, 2, curAnujX, bridgeY - 18, 28);
      ag.addColorStop(0, 'rgba(240,128,120,0.38)');
      ag.addColorStop(1, 'rgba(240,128,120,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(curAnujX, bridgeY - 18, 28, 0, Math.PI * 2); ctx.fill();

      drawPerson(curAnujX, bridgeY - 2, {
        h: 33,
        isAnuj: true,
        lookX: 1,
        stride: walkStride,
        t
      });

      ctx.font = '700 8px Inter, sans-serif';
      ctx.fillStyle = '#f7a59e';
      ctx.textAlign = 'center';
      ctx.fillText(state === 'boarding' ? 'Boarding Dibba 02...' : 'Anù', curAnujX, bridgeY - 44);
    }

    // 5. Render 3 Large Cut-Away Metro Dibbas (Detailed Interior Architecture)
    let hoveredCoach = null;
    const cy = bridgeY - coachH - 2;
    const floorY = cy + coachH - 5;

    // Inter-coach gangway bellows
    for (let c = 0; c < numCoaches - 1; c++) {
      const gx = trainX + (c + 1) * coachW + c * coachGap;
      ctx.fillStyle = '#18100f';
      ctx.fillRect(gx - 1, cy + 6, coachGap + 2, coachH - 10);
      ctx.strokeStyle = '#382826';
      ctx.lineWidth = 1;
      for (let k = 2; k < coachGap; k += 2.5) {
        ctx.beginPath(); ctx.moveTo(gx + k, cy + 6); ctx.lineTo(gx + k, cy + coachH - 4); ctx.stroke();
      }
    }

    for (let c = 0; c < numCoaches; c++) {
      const cx = trainX + c * (coachW + coachGap);
      const isCoachHov = mouse.inside && mouse.x >= cx && mouse.x <= cx + coachW && mouse.y >= cy - 12 && mouse.y <= cy + coachH + 8;
      if (isCoachHov) {
        hoveredCoach = { x: cx + coachW * 0.5, y: cy, info: COACHES[c], index: c };
        activeSpeaker = c;
      }

      // Undercarriage bogies & rotating wheels
      ctx.fillStyle = '#140c0b';
      ctx.fillRect(cx + 18, cy + coachH - 2, 34, 4);
      ctx.fillRect(cx + coachW - 52, cy + coachH - 2, 34, 4);
      ctx.fillStyle = '#5c4743';
      [cx + 24, cx + 44, cx + coachW - 44, cx + coachW - 24].forEach(wx => {
        ctx.beginPath(); ctx.arc(wx, cy + coachH + 1, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      // Outer Metallic Coach Shell
      const shellG = ctx.createLinearGradient(cx, cy, cx, cy + coachH);
      shellG.addColorStop(0, isCoachHov ? '#57423e' : '#453330');
      shellG.addColorStop(0.16, '#332422');
      shellG.addColorStop(0.86, '#241918');
      shellG.addColorStop(1, '#170f0e');
      ctx.fillStyle = shellG;
      ctx.strokeStyle = isCoachHov ? '#f08078' : 'rgba(240,128,120,0.52)';
      ctx.lineWidth = isCoachHov ? 1.9 : 1.2;

      const radii = c === numCoaches - 1 ? [4, 16, 4, 4] : c === 0 ? [14, 4, 4, 4] : 4;
      ctx.beginPath();
      ctx.roundRect(cx, cy, coachW, coachH, radii);
      ctx.fill();
      ctx.stroke();

      // Middle coach Diamond Pantograph
      if (c === 1) {
        const px = cx + coachW * 0.5;
        ctx.strokeStyle = '#d6c3ba';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(px - 12, cy);
        ctx.lineTo(px - 18, cy - 6);
        ctx.lineTo(px, cy - 12);
        ctx.lineTo(px + 18, cy - 6);
        ctx.lineTo(px + 12, cy);
        ctx.moveTo(px - 12, cy - 12);
        ctx.lineTo(px + 12, cy - 12);
        ctx.stroke();
      }

      // Cut-Away Panoramic Interior Cabin
      const inX = cx + 7;
      const inY = cy + 7;
      const inW = coachW - 14;
      const inH = coachH - 14;

      // Warm peach-blossom lit interior wall gradient
      const intG = ctx.createLinearGradient(inX, inY, inX, inY + inH);
      intG.addColorStop(0, '#fde8da');
      intG.addColorStop(0.4, '#f7c5b4');
      intG.addColorStop(0.88, '#e8917e');
      intG.addColorStop(1, '#a84a42');
      ctx.fillStyle = intG;
      ctx.beginPath();
      ctx.roundRect(inX, inY, inW, inH, 4);
      ctx.fill();

      // Interior back-wall windows (showing dark night sky passing behind the passengers!)
      ctx.fillStyle = 'rgba(24, 15, 14, 0.24)';
      [inX + 10, inX + 52, inX + 114, inX + 150].forEach(bwX => {
        ctx.beginPath();
        ctx.roundRect(bwX, inY + 11, 26, 14, 2);
        ctx.fill();
      });

      // Interior LED Route Map Strip above back windows (with glowing station dots!)
      ctx.fillStyle = '#18100f';
      ctx.fillRect(inX + 12, inY + 5.5, inW - 24, 3);
      for (let sd = 0; sd < 7; sd++) {
        const dotX = inX + 20 + sd * ((inW - 40) / 6);
        ctx.fillStyle = sd === 3 ? '#7fa886' : '#f08078';
        ctx.beginPath(); ctx.arc(dotX, inY + 7, 1, 0, Math.PI * 2); ctx.fill();
      }

      // Overhead grab rail & swaying straps
      ctx.strokeStyle = 'rgba(28,15,14,0.35)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(inX + 6, inY + 9.5);
      ctx.lineTo(inX + inW - 6, inY + 9.5);
      ctx.stroke();
      const strapSway = Math.sin(t * 0.004) * 0.8;
      for (let s = 18; s < inW - 14; s += 20) {
        ctx.beginPath();
        ctx.moveTo(inX + s, inY + 9.5);
        ctx.lineTo(inX + s + strapSway, inY + 14.5);
        ctx.stroke();
        ctx.strokeRect(inX + s - 1.4 + strapSway, inY + 14.5, 2.8, 2.4);
      }

      // Burgundy-plum Metro Bench Seats on left & right sides of each coach
      ctx.fillStyle = 'rgba(122, 46, 58, 0.58)';
      ctx.fillRect(inX + 5, floorY - 9, 46, 4.5);
      ctx.fillRect(inX + inW - 51, floorY - 9, 46, 4.5);

      // Stainless steel vertical grab poles
      ctx.strokeStyle = 'rgba(28,15,14,0.45)';
      ctx.lineWidth = 1.4;
      [inX + 56, inX + inW - 56].forEach(poleX => {
        ctx.beginPath();
        ctx.moveTo(poleX, inY + 5);
        ctx.lineTo(poleX, floorY);
        ctx.stroke();
      });

      // Exterior Coral-Blossom Metro Ribbon
      ctx.fillStyle = '#f08078';
      ctx.fillRect(cx + 4, cy + coachH - 6, coachW - 8, 2.2);

      // Turn-taking state for the active conversation in this coach
      const turnIdx = Math.floor(t / 1100) % 3;
      const curTurn = dialogues[c].turns[turnIdx];
      const isThisCoachActive = anujBoarded && activeSpeaker === c;

      // =========================================================
      // PASSENGERS INSIDE EACH DIBBA
      // =========================================================
      if (c === 0) {
        // DIBBA 01:
        // Left bench: 1 commuter sleeping ("z"), 1 scrolling phone
        drawPerson(cx + 22, floorY, { h: 25, seated: true, shirt: '#3d2826', sleeping: true, seed: 1, t });
        drawPerson(cx + 40, floorY, { h: 25, seated: true, shirt: '#523834', phone: true, faceLeft: true, seed: 2, t });

        // Center: Punjabi Speaker A (turban & beard) + Listener B conversing back & forth
        drawPerson(cx + dialogues[0].spkAX, floorY, {
          h: 30,
          turban: true,
          turbanColor: '#c2413b',
          shirt: '#2b1c1b',
          speaking: isThisCoachActive && curTurn.who === 'A',
          listening: isThisCoachActive && curTurn.who === 'B',
          t, seed: 3
        });
        drawPerson(cx + dialogues[0].spkBX, floorY, {
          h: 29,
          shirt: '#3d2826',
          faceLeft: true,
          lookX: -1,
          speaking: isThisCoachActive && curTurn.who === 'B',
          listening: isThisCoachActive && curTurn.who === 'A',
          t, seed: 4
        });

        // Right: 1 standing commuter holding strap, 1 seated reading book
        drawPerson(cx + 140, floorY, { h: 29, shirt: '#523834', holdStrap: true, phone: true, faceLeft: true, seed: 5, t });
        drawPerson(cx + 166, floorY, { h: 25, seated: true, shirt: '#2b1c1b', book: true, faceLeft: true, seed: 6, t });
      }

      if (c === 1) {
        // DIBBA 02 (Center Coach where Anuj stands & observes):
        // Left bench: quiet commuters minding their own business
        drawPerson(cx + 22, floorY, { h: 25, seated: true, shirt: '#523834', book: true, seed: 7, t });
        drawPerson(cx + 44, floorY, { h: 29, shirt: '#3d2826', holdStrap: true, phone: true, faceLeft: true, seed: 8, t });

        // Center Doorway: ANUJ observing & jotting notes in his field notebook!
        if (anujBoarded) {
          const anujX = cx + 92;
          const targetLook = activeSpeaker === 0 ? -3.8 : 3.8;

          // Subtle coral-peach researcher focus aura around Anuj
          const obsGlow = ctx.createRadialGradient(anujX, floorY - 16, 2, anujX, floorY - 16, 24);
          obsGlow.addColorStop(0, 'rgba(240, 128, 120, 0.38)');
          obsGlow.addColorStop(1, 'rgba(240, 128, 120, 0)');
          ctx.fillStyle = obsGlow;
          ctx.beginPath(); ctx.arc(anujX, floorY - 16, 24, 0, Math.PI * 2); ctx.fill();

          drawPerson(anujX, floorY, {
            h: 33,
            isAnuj: true,
            lookX: targetLook,
            t, seed: 9
          });

          // Tiny 'Anù' pill above head
          ctx.fillStyle = 'rgba(20, 13, 12, 0.88)';
          ctx.beginPath(); ctx.roundRect(anujX - 13, floorY - 47, 26, 9, 4); ctx.fill();
          ctx.font = '700 6.5px Inter, sans-serif';
          ctx.fillStyle = '#f7a59e';
          ctx.textAlign = 'center';
          ctx.fillText('Anù', anujX, floorY - 40.2);
        }

        // Right: Hindi Speaker A + Listener B conversing
        drawPerson(cx + dialogues[1].spkAX, floorY, {
          h: 30,
          shirt: '#7a2e2e',
          speaking: isThisCoachActive && curTurn.who === 'A',
          listening: isThisCoachActive && curTurn.who === 'B',
          t, seed: 10
        });
        drawPerson(cx + dialogues[1].spkBX, floorY, {
          h: 29,
          shirt: '#2b1c1b',
          faceLeft: true,
          lookX: -1,
          speaking: isThisCoachActive && curTurn.who === 'B',
          listening: isThisCoachActive && curTurn.who === 'A',
          t, seed: 11
        });
      }

      if (c === 2) {
        // DIBBA 03:
        // Left: quiet seated commuter
        drawPerson(cx + 24, floorY, { h: 25, seated: true, shirt: '#3d2826', phone: true, seed: 12, t });

        // Center-Left: English Speaker A + Listener B conversing
        drawPerson(cx + dialogues[2].spkAX, floorY, {
          h: 30,
          shirt: '#5e3c4c',
          speaking: isThisCoachActive && curTurn.who === 'A',
          listening: isThisCoachActive && curTurn.who === 'B',
          t, seed: 13
        });
        drawPerson(cx + dialogues[2].spkBX, floorY, {
          h: 29,
          shirt: '#3d2826',
          faceLeft: true,
          lookX: -1,
          speaking: isThisCoachActive && curTurn.who === 'B',
          listening: isThisCoachActive && curTurn.who === 'A',
          t, seed: 14
        });

        // Right: 3 commuters minding their own business (holding strap, sleeping, reading phone)
        drawPerson(cx + 132, floorY, { h: 29, shirt: '#523834', holdStrap: true, phone: true, seed: 15, t });
        drawPerson(cx + 154, floorY, { h: 25, seated: true, shirt: '#2b1c1b', sleeping: true, seed: 16, t });
        drawPerson(cx + 174, floorY, { h: 25, seated: true, shirt: '#3d2826', phone: true, faceLeft: true, seed: 17, t });
      }

      // Sliding Glass Doors overlay
      const doorCenter = cx + coachW * 0.5;
      const leafW = 12;
      const slide = doorOpen * 11;
      ctx.strokeStyle = 'rgba(28, 15, 14, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(doorCenter - leafW - slide, inY, leafW, inH);
      ctx.strokeRect(doorCenter + slide, inY, leafW, inH);
    }

    // 6. Electric Pantograph Sparks
    for (let i = arcSparks.length - 1; i >= 0; i--) {
      const sp = arcSparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.a -= 0.04;
      if (sp.a <= 0) { arcSparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(247, 197, 184, ${sp.a})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 1.6, 0, Math.PI * 2); ctx.fill();
    }

    // 7. Pulsating Turn-Taking Speech Waves & Anuj's Live Observation Stream
    if (anujBoarded) {
      const anujWorldX = trainX + (coachW + coachGap) + 92;
      const anujNotebookY = cy + coachH - 22;

      dialogues.forEach((d, idx) => {
        const turnIdx = Math.floor(t / 1100) % d.turns.length;
        const turn = d.turns[turnIdx];
        const spkX = trainX + d.coach * (coachW + coachGap) + (turn.who === 'A' ? d.spkAX : d.spkBX);
        const midPairX = trainX + d.coach * (coachW + coachGap) + (d.spkAX + d.spkBX) * 0.5;
        const spkY = cy + 20;
        const isActive = activeSpeaker === idx;

        if (isActive) {
          // Concentric acoustic voice rings pulsing from the currently speaking person (A or B)
          for (let r = 0; r < 2; r++) {
            const prog = ((t * 0.0018 + r * 0.5) % 1);
            const rad = 5 + prog * 22;
            ctx.strokeStyle = `rgba(43, 18, 16, ${(1 - prog) * 0.55})`;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(spkX, spkY + 6, rad, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Observation Arc from active speaker into Anuj's Field Notebook
          ctx.strokeStyle = d.color;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(spkX, spkY + 4);
          ctx.quadraticCurveTo((spkX + anujWorldX) * 0.5, cy - 16, anujWorldX, anujNotebookY);
          ctx.stroke();
          ctx.setLineDash([]);

          // 2 Semantic Data Packets streaming along the curve into Anuj's notebook
          for (let pk = 0; pk < 2; pk++) {
            const p = ((t * 0.0011 + pk * 0.5) % 1);
            const qx = (1 - p) * (1 - p) * spkX + 2 * (1 - p) * p * ((spkX + anujWorldX) * 0.5) + p * p * anujWorldX;
            const qy = (1 - p) * (1 - p) * (spkY + 4) + 2 * (1 - p) * p * (cy - 16) + p * p * anujNotebookY;
            ctx.fillStyle = d.color;
            ctx.beginPath(); ctx.arc(qx, qy, 2.3, 0, Math.PI * 2); ctx.fill();
          }

          // Floating Dialogue Pill above the conversing pair (shows utterance + linguistic cue + waveform)
          const pulse = 1 + Math.sin(t * 0.008) * 0.03;
          const bw = 138 * pulse, bh = 30;
          const bx = Math.min(W - bw - 6, Math.max(6, midPairX - bw * 0.5));
          const by = cy - 36 + Math.sin(t * 0.005) * 1.5;

          ctx.fillStyle = 'rgba(18, 12, 12, 0.95)';
          ctx.strokeStyle = d.color;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 8);
          ctx.fill();
          ctx.stroke();

          // Tail pointing specifically to Speaker A or Speaker B depending on whose turn it is!
          ctx.fillStyle = d.color;
          ctx.beginPath();
          const tailX = Math.min(bx + bw - 10, Math.max(bx + 10, spkX));
          ctx.moveTo(tailX - 4, by + bh);
          ctx.lineTo(tailX + 4, by + bh);
          ctx.lineTo(tailX, by + bh + 5);
          ctx.closePath();
          ctx.fill();

          ctx.textAlign = 'left';
          ctx.font = '700 9.8px Inter, sans-serif';
          ctx.fillStyle = '#fdf6f0';
          ctx.fillText(turn.word, bx + 9, by + 13);

          ctx.font = '500 8px Inter, sans-serif';
          ctx.fillStyle = d.color;
          ctx.fillText(turn.sub, bx + 9, by + 24);

          // Live voice waveform bars on right side of bubble
          for (let k = 0; k < 4; k++) {
            const barH = 3 + Math.abs(Math.sin(t * 0.018 + k * 1.1)) * 9;
            ctx.fillStyle = d.color;
            ctx.fillRect(bx + bw - 20 + k * 3.3, by + 12 - barH * 0.5, 1.8, barH);
          }
        } else {
          // Muted label above inactive language groups
          ctx.font = '600 7.5px Inter, sans-serif';
          ctx.fillStyle = 'rgba(212, 188, 178, 0.55)';
          ctx.textAlign = 'center';
          ctx.fillText(d.lang, midPairX, cy - 7);
        }
      });
    }

    // Front Headlight Beam
    const noseX = trainX + trainTotalW;
    const beam = ctx.createLinearGradient(noseX, 0, noseX + 95, 0);
    beam.addColorStop(0, 'rgba(247,197,184,0.45)');
    beam.addColorStop(1, 'rgba(240,128,120,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(noseX, cy + coachH - 14);
    ctx.lineTo(noseX + 95, cy + 4);
    ctx.lineTo(noseX + 95, cy + coachH + 4);
    ctx.closePath();
    ctx.fill();

    // 8. Viaduct Bridge Deck & Yamuna River Reflection
    ctx.fillStyle = '#291c1a';
    ctx.fillRect(0, bridgeY, W, 7);
    ctx.fillStyle = 'rgba(240,128,120,0.36)';
    ctx.fillRect(0, bridgeY, W, 1.3);

    for (let p = 0; p < 7; p++) {
      const px = ((p * 130 - bgScroll * 0.9) % W + W) % W;
      ctx.fillStyle = '#170f0e';
      ctx.fillRect(px, bridgeY + 7, 14, H - waterH - (bridgeY + 7));
    }

    const waterY = H - waterH;
    const waterG = ctx.createLinearGradient(0, waterY, 0, H);
    waterG.addColorStop(0, '#120b0b');
    waterG.addColorStop(1, '#090505');
    ctx.fillStyle = waterG;
    ctx.fillRect(0, waterY, W, waterH);

    for (let c = 0; c < numCoaches; c++) {
      const rcx = trainX + c * (coachW + coachGap);
      for (let rRow = 2; rRow < waterH - 2; rRow += 3.4) {
        const shift = Math.sin(t * 0.008 + rRow + c) * 4;
        const alpha = (1 - rRow / waterH) * 0.25;
        ctx.fillStyle = `rgba(240,128,120,${alpha})`;
        ctx.fillRect(rcx + 12 + shift, waterY + rRow, coachW - 24, 1.6);
      }
    }

    // 9. Hover Abstract Research Theme Card per Dibba
    if (hoveredCoach) {
      const { x, y, info } = hoveredCoach;
      const tw = 228, th = 50;
      const tx = Math.min(W - tw - 8, Math.max(8, x - tw * 0.5));
      const ty = Math.max(4, y - th - 8);

      ctx.fillStyle = 'rgba(18, 12, 12, 0.96)';
      ctx.strokeStyle = '#f08078';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 7);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '700 8px Inter, sans-serif';
      ctx.fillStyle = 'rgba(247, 165, 158, 0.9)';
      ctx.fillText(info.badge, tx + 10, ty + 14);

      ctx.font = '700 10.8px Inter, sans-serif';
      ctx.fillStyle = '#fdf6f0';
      ctx.fillText(info.title, tx + 58, ty + 14);

      ctx.font = '450 9.5px Inter, sans-serif';
      ctx.fillStyle = '#bba9a0';
      ctx.fillText(info.line1, tx + 10, ty + 28);
      ctx.fillText(info.line2, tx + 10, ty + 41);
    }

    ctx.textAlign = 'left';
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
})();


