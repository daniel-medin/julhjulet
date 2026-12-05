const ink = '#243c30';
const wood = '#c3915e';
const red = '#a64436';
const green = '#376c53';
const gold = '#c28822';
const pale = '#f9f1dd';
const muted = '#786f5d';

export function drawDiagram(canvas, [scene, phase, detail, extra]) {
  const c = canvas.getContext('2d');
  if (!c) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 400 * ratio;
  canvas.height = 210 * ratio;
  c.scale(ratio, ratio);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  function box(x, y, w, h, fill, border = ink, radius = 4) {
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fillStyle = fill;
    c.fill();
    if (border) { c.strokeStyle = border; c.lineWidth = 1.4; c.stroke(); }
  }
  function line(points, color = ink, width = 2, dash = []) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }
  function circle(x, y, radius, fill, border = ink, width = 2) {
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (border) { c.strokeStyle = border; c.lineWidth = width; c.stroke(); }
  }
  function text(value, x, y, { color = ink, size = 14, align = 'center', mono = false } = {}) {
    c.fillStyle = color;
    c.textAlign = align;
    c.font = `700 ${size}px ${mono ? 'monospace' : 'system-ui'}`;
    c.fillText(value, x, y, align === 'center' ? 350 : 320);
  }
  function mark(x, y) {
    line([[x - 6, y], [x + 6, y]], red, 2);
    line([[x, y - 6], [x, y + 6]], red, 2);
  }
  function measure(x1, y1, x2, y2, label) {
    line([[x1, y1], [x2, y2]], red, 1.5, [3, 3]);
    circle(x1, y1, 3, red, null);
    circle(x2, y2, 3, red, null);
    text(label, (x1 + x2) / 2 + (x1 === x2 ? 27 : 0), (y1 + y2) / 2 - 7, { color: red, size: 12 });
  }

  box(0, 0, 400, 210, '#eee6d4', null, 0);

  if (scene === 'plan') {
    if (phase === 'edge') {
      box(78, 70, 244, 62, wood);
      for (const y of [83, 96, 109, 122]) line([[84, y], [316, y]], '#805f42', 1);
      line([[77, 69], [87, 79]], red, 5);
      line([[77, 132], [87, 122]], red, 5);
      text('Runda fram- och bakkant', 200, 168);
      measure(343, 71, 343, 131, '18 mm');
      return;
    }

    const diskOnly = ['finish', 'sand'].includes(phase);
    if (!diskOnly) box(116, 22, 168, 168, '#d7b487');
    if (phase === 'square') {
      measure(116, 199, 284, 199, '40 cm');
      measure(301, 22, 301, 190, '40 cm');
      return;
    }
    if (phase === 'center') {
      line([[116, 22], [284, 190]], muted);
      line([[284, 22], [116, 190]], muted);
    }
    if (phase !== 'center') circle(200, 106, 74, diskOnly ? wood : null, phase === 'finish' ? green : ink);
    mark(200, 106);
    if (phase === 'radius') measure(200, 106, 274, 106, '18 cm');
    if (phase === 'circle') measure(126, 106, 274, 106, 'Ø 36 cm');
    if (phase === 'clamp') {
      for (const x of [126, 274]) {
        box(x - 9, 18, 18, 28, red);
        line([[x - 13, 30], [x + 13, 30]], ink);
      }
      text('Tvingar', 200, 203, { size: 12 });
    }
    if (phase === 'blade') {
      box(249, 121, 55, 27, green);
      line([[240, 150], [306, 150]], ink, 5);
      line([[252, 152], [252, 175]], red, 3);
      text('Sågfot', 335, 151, { size: 12 });
    }
    if (phase === 'lead') {
      line([[296, 184], [271, 157], [261, 143]], red, 3, [5, 4]);
      line([[271, 147], [261, 143], [264, 154]], red, 2);
    }
    if (phase === 'finish') text('Utsågad skiva', 200, 200);
    if (phase === 'sand') {
      box(266, 91, 47, 30, gold);
      line([[327, 78], [327, 131]], red, 2, [4, 3]);
      text('Slipa kanten', 296, 151, { size: 12 });
    }
    return;
  }

  if (scene === 'disk') {
    if (phase === 'pin') {
      box(75, 96, 235, 57, wood);
      for (const y of [114, 131, 146]) line([[81, y], [305, y]], '#805f42', 1);
      line([[191, 74], [191, 136], [186, 128], [186, 74]], ink, 3);
      for (const y of [103, 111, 119, 127]) line([[183, y + 3], [195, y]], ink, 1.5);
      box(173, 64, 32, 12, '#aeb8ac', ink, 4);
      measure(239, 76, 239, 96, '4–6 mm');
      measure(322, 96, 322, 153, '18 mm');
      text('Kullrigt skruvhuvud', 191, 49, { size: 13 });
      text('Spetsen stannar i plywooden', 193, 177, { size: 13 });
      return;
    }
    const cx = 183, cy = 105, radius = 83;
    const angleAt = i => i * Math.PI / 6 - Math.PI / 2;
    const pointAt = (angle, distance) => [cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance];
    const painted = phase === 'paint';
    circle(cx, cy, radius, '#d7b487');
    for (let i = 0; i < 12; i++) {
      const angle = angleAt(i);
      if (painted) {
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, radius - 3, angle, angleAt(i + 1));
        c.fillStyle = i === 11 ? ink : ['#d3a840', '#4b7552', '#a8483a'][i % 3];
        c.fill();
      } else if (['rays', 'ring', 'hole', 'number', 'tape'].includes(phase) || i === 0) {
        line([[cx, cy], pointAt(angle, radius)], i === 0 ? red : muted, 1.5);
      }
      if (phase === 'angle') circle(...pointAt(angle, radius - 4), 3, red, null);
      if (phase === 'hole') circle(...pointAt(angle, 76), 2.7, ink);
      if (['number', 'paint'].includes(phase)) text(String(i + 1), ...pointAt(angle + Math.PI / 12, 57), { color: painted ? '#fff7df' : ink, size: 11 });
    }
    if (phase === 'ring') circle(cx, cy, 76, null, red, 1.5);
    if (phase === 'tape') {
      for (const i of [1, 2]) line([[cx, cy], pointAt(angleAt(i), 79)], '#f8ebbb', 8);
    }
    if (phase === 'hub') {
      circle(cx, cy, 6, '#eee6d4', red, 2);
      line([[cx + 8, cy], [264, cy], [288, 81]], red, 1.5);
      text('Ø 8 mm', 317, 84, { size: 12 });
    } else {
      mark(cx, cy);
    }
    if (phase === 'angle') text('30°', 232, 46, { color: red, size: 12 });
    if (phase === 'hole') {
      text('12 hål', 314, 88);
      text('Ø 2 mm', 314, 112, { size: 12 });
      text('10–12 mm djup', 314, 129, { size: 12 });
    }
    return;
  }

  if (scene === 'stand') {
    if (phase === 'foot') {
      text('H-fot ovanifrån', 200, 21, { size: 13 });
      box(117, 121, 186, 25, wood);
      box(92, 40, 25, 148, wood);
      box(303, 40, 25, 148, wood);
      text('Fram', 210, 54, { size: 12 });
      text('Tvärregel · 33 cm', 210, 114, { size: 12 });
      line([[93, 134], [136, 134]], red, 2);
      line([[327, 134], [284, 134]], red, 2);
      text('Skruva från utsidorna', 210, 161, { size: 12 });
      measure(92, 200, 328, 200, '42 cm');
      measure(345, 40, 345, 188, '28 cm');
      return;
    }

    if (phase === 'flap-top') {
      text('Rakt ovanifrån', 19, 23, { size: 13, align: 'left' });
      text('Hjulets framsida', 320, 24, { size: 12 });
      box(115, 128, 195, 27, '#e3cfad', muted);
      box(88, 34, 27, 166, '#e3cfad', muted);
      box(310, 34, 27, 166, '#e3cfad', muted);
      box(105, 105, 224, 25, wood);
      box(174, 133, 80, 18, wood);
      box(201, 72, 32, 61, '#d7b487');
      line([[198, 40], [198, 132]], muted, 1, [4, 4]);
      line([[198, 85], [198, 103]], red, 4);
      line([[196, 86], [178, 69], [163, 69]], red, 1.4);
      text('Flärp vid kl. 12', 124, 65, { size: 12 });
      for (const x of [115, 275]) {
        line([[x, 89], [x, 105]], ink, 3);
        box(x - 7, 83, 14, 6, '#aeb8ac', ink, 2);
      }

      measure(201, 57, 233, 57, '21 mm');
      line([[42, 72], [195, 72]], muted, 1, [2, 4]);
      line([[42, 133], [169, 133]], muted, 1, [2, 4]);
      measure(42, 72, 42, 133, 'ca 10–12 cm');
      line([[123, 89], [140, 89]], muted, 1);
      measure(140, 89, 140, 105, '4–6 mm');
      measure(345, 105, 345, 130, '18 mm');
      line([[232, 93], [243, 93]], muted, 1);
      text('Träarm', 271, 97, { size: 11 });
      text('Stolpe', 214, 146, { size: 11 });
      text('Tvärregel', 210, 173, { size: 12 });
      text('H-fot 42 × 28 cm', 210, 194, { size: 12 });
      text('Skivans överkant', 269, 119, { size: 9 });
      return;
    }

    if (['bore', 'hub', 'lock'].includes(phase)) {
      box(64, 54, 18, 116, wood);
      line([[48, 110], [331, 110]], ink, 8);
      for (let x = 50; x < 330; x += 8) line([[x, 113], [x + 4, 107]], '#aeb8ac', 1);
      box(166, 54, 43, 50, wood);
      box(166, 116, 43, 55, wood);
      if (phase === 'hub' || phase === 'lock') {
        for (const x of [59, 82]) box(x, 91, 5, 38, '#c6cbbd', ink, 1);
        for (const x of [51, 87]) box(x, 100, 8, 20, '#aeb8ac', phase === 'hub' ? red : ink, 2);
      }
      if (phase === 'lock') {
        for (const x of [161, 210]) box(x, 94, 5, 32, '#c6cbbd', ink, 1);
        box(218, 98, 13, 24, gold, red);
        measure(233, 150, 331, 150, 'Fri ände för magneten');
        text('Stoppmutter', 258, 94, { size: 12 });
      }
      if (phase === 'bore') {
        line([[189, 104], [224, 82], [252, 82]], red, 1.5);
        text('Ø 8,5 mm', 283, 86, { size: 12, color: red });
      }
      text('Skiva', 64, 41);
      text('Trästolpe', 187, 41);
      if (phase === 'hub') text('Mutter + bricka på varje sida', 124, 191, { size: 12 });
      return;
    }
    box(94, 177, 212, 18, wood);
    box(66, 177, 28, 18, '#d7b487');
    box(306, 177, 28, 18, '#d7b487');
    if (phase === 'post') {
      box(185, 35, 30, 142, wood);
      line([[162, 175], [184, 175], [184, 154]], muted, 4);
      line([[238, 175], [216, 175], [216, 154]], muted, 4);
      measure(185, 24, 215, 24, '70 mm');
      measure(263, 35, 263, 177, '45 cm');
      text('Ovanifrån', 101, 69, { size: 12 });
      box(71, 79, 58, 28, wood);
      text('34 mm djup', 100, 126, { size: 12 });
      return;
    }
    box(188, 19, 24, 158, wood);
    line([[140, 176], [188, 135], [188, 176]], muted, 4);
    circle(200, 98, 68, '#d7b487');
    circle(200, 98, 7, ink);
    if (phase === 'height') measure(290, 98, 290, 177, '22 cm');
    if (phase === 'clearance') measure(200, 165, 200, 177, '≈ 4 cm');
    if (['arm', 'flap', 'click'].includes(phase)) box(172, 14, 56, 14, wood, phase === 'arm' ? red : ink);
    if (['flap', 'click'].includes(phase)) {
      circle(179, 36, 4, '#697971');
      circle(221, 36, 4, '#697971');
      line([[200, 18], [200, 45]], phase === 'flap' ? red : '#586861', 6);
      if (phase === 'click') text('Klick', 261, 49, { color: red });
    }
    return;
  }

  if (scene === 'sensor') {
    if (phase === 'type') {
      for (const [label, color, start] of [['N', red, Math.PI / 2], ['S', green, -Math.PI / 2]]) {
        c.beginPath(); c.arc(113, 99, 40, start, start + Math.PI); c.closePath();
        c.fillStyle = color; c.fill();
        text(label, label === 'N' ? 95 : 132, 104, { color: pale });
      }
      box(246, 64, 77, 70, green);
      box(268, 83, 27, 24, ink, pale);
      for (const x of [257, 272, 287, 302]) circle(x, 123, 3, gold, null);
      text('Rund skivmagnet', 113, 165);
      text('AS5600-kort', 285, 165);
      return;
    }

    text('Mot hjulet ←', 16, 25, { align: 'left', size: 12 });
    text('Bakom stativet', 320, 25, { size: 12 });
    line([[18, 99], [363, 99]], muted, 1, [5, 4]);
    box(26, 53, 12, 103, wood);
    box(68, 51, 24, 115, wood);
    line([[32, 99], [184, 99]], ink, 8);
    for (let x = 96; x < 179; x += 8) line([[x, 102], [x + 4, 96]], '#aeb8ac', 1);
    box(94, 86, 5, 26, '#c6cbbd', ink, 1);
    box(100, 89, 15, 20, '#aeb8ac', ink, 2);
    text('Stoppmutter', 105, 72, { size: 12 });
    text('Stolpe', 76, 182, { size: 12 });

    box(170, 81, 35, 36, '#d7b487', phase === 'axis' || phase === 'mount' ? red : ink);
    box(170, 94, 16, 10, ink, null, 0);
    line([[168, 99], [183, 99]], '#aeb8ac', 3);
    if (phase === 'axis') {
      line([[185, 104], [197, 138], [242, 138]], red, 1.5);
      text('Grunt hål för M8', 253, 159, { size: 13 });
    }
    text('Träkloss', 183, 143, { size: 12 });

    if (phase !== 'axis') {
      box(205, 86, 11, 26, red);
      line([[211, 85], [225, 59]], red, 1.4);
      text('Magnet', 223, 53, { size: 12 });
    }
    if (phase === 'mount') {
      line([[217, 122], [244, 122], [238, 117]], red, 1.7);
      text('Sidan mot givaren', 255, 143, { size: 12 });
    }

    if (['chip', 'bracket', 'align', 'gap'].includes(phase)) {
      const chipX = 247;
      box(chipX + 8, 74, 12, 55, green);
      box(chipX, 92, 8, 14, '#202d29', phase === 'chip' ? red : null);
      text('AS5600', 283, 66, { size: 12 });
      if (phase === 'chip') {
        line([[249, 112], [270, 142], [290, 142]], red, 1.4);
        text('Svarta chipet', 313, 151, { size: 12 });
      }
      if (phase !== 'chip') {
        const outline = phase === 'bracket' ? red : ink;
        box(91, 154, 199, 13, wood, outline);
        box(279, 76, 11, 91, wood, outline);
        for (const y of [81, 119]) box(267, y, 12, 6, '#bac6b9', ink, 1);
        text('Fast trästöd', 226, 187, { size: 13 });
        if (phase === 'bracket') text('Platta', 320, 121, { size: 12 });
      }
    }
    if (phase === 'align') {
      line([[130, 99], [302, 99]], red, 1.4, [4, 3]);
      mark(211, 99);
      mark(251, 99);
    }
    if (phase === 'gap') {
      line([[216, 111], [216, 129]], red, 1);
      line([[247, 107], [247, 129]], red, 1);
      measure(216, 127, 247, 127, '≈ 2 mm');
    }
    return;
  }

  if (scene === 'mounting') {
    text('Från sidan', 19, 22, { size: 12, align: 'left' });
    box(23, 173, 352, 15, '#e3cfad', muted);
    box(78, 173, 49, 15, wood);
    box(89, 39, 23, 134, wood);
    box(112, 167, 228, 6, '#d7b487');
    box(46, 37, 12, 118, wood);
    line([[52, 80], [171, 80]], ink, 5);
    box(170, 72, 12, 16, red);
    box(112, 115, 110, 11, wood);
    box(212, 65, 10, 61, wood);
    box(201, 66, 6, 37, green);
    box(197, 77, 4, 7, ink);
    line([[201, 103], [196, 110], [125, 110], [121, 119], [121, 145], [153, 145], [161, 156]], green, 3);
    box(114, 118, 13, 7, '#c6cbbd', ink, 2);
    box(151, 155, 75, 12, pale);
    line([[209, 157], [218, 147], [276, 147], [283, 155]], green, 2);
    box(265, 163, 62, 4, '#aeb8ac', null, 0);
    box(265, 154, 62, 9, green);
    line([[327, 158], [348, 158], [358, 167], [387, 167]], ink, 2);
    box(353, 162, 8, 8, '#c6cbbd', ink, 2);
    text('Hjul', 52, 195, { size: 12 });
    text('Fast trästöd', 276, 117, { size: 12 });
    text('AS5600 mot magneten', 212, 54, { size: 12 });
    text('Kopplingsdäck', 189, 201, { size: 12 });
    text('ESP32 + USB-C', 302, 201, { size: 12 });
    text('Hylla', 346, 147, { size: 11 });
    text('Kabelhållare', 75, 134, { size: 11 });
    return;
  }

  if (scene === 'wire') {
    const groupNumbers = [8, 12, 16, 20];
    if (phase === 'holes' || phase === 'groups') {
      const preparing = phase === 'groups';
      box(40, 33, 275, 144, '#fffaf0');
      box(172, 40, 15, 127, '#e0d6bb', null);
      const positions = [77, 95, 113, 131, 149, 209, 227, 245, 263, 281];
      const labels = [['3,3 V', red], ['Jord', ink], ['SDA', green], ['SCL', '#946416']];
      for (const [i, letter] of [...'ABCDEFGHIJ'].entries()) text(letter, positions[i], 57, { size: 12 });
      for (const [i, number] of (preparing ? groupNumbers : [7, 8, 9, 10]).entries()) {
        const y = 77 + i * 25;
        text(String(number), 56, y + 4, { size: 12 });
        if (preparing) {
          const [name, color] = labels[i];
          box(325, y - 9, 58, 18, color, null, 3);
          text(name, 354, y + 4, { color: pale, size: 12 });
        } else if (number === 8) {
          box(69, y - 8, 88, 16, '#f2dfb6', null);
          box(201, y - 8, 88, 16, '#d6e5d6', null);
          line([[77, y], [149, y]], muted, 2, [3, 3]);
          line([[209, y], [281, y]], muted, 2, [3, 3]);
        }
        for (const x of positions) circle(x, y, 3, pale, ink, 1);
      }
      if (preparing) text('Bara de fyra valda raderna visas', 207, 196, { size: 13 });
      else {
        text('Streckat = metallkontakt under plasten', 180, 196, { size: 12 });
      }
      text('Mittspår', 180, 21, { size: 12 });
      return;
    }
    const connections = [
      ['3V3', 'VCC', red], ['GND', 'GND', ink], ['GPIO 4', 'SDA', green], ['GPIO 5', 'SCL', '#946416']
    ];
    const rowY = i => 64 + i * 36;
    box(117, 34, 166, 158, '#fffaf0');
    box(15, 39, 84, 145, green);
    box(302, 39, 83, 145, '#316663');
    text('ESP32-C3', 57, 26);
    text('AS5600', 344, 26);
    if (phase === 'unplugged') {
      box(41, 183, 31, 9, '#b6bdb2');
      line([[56, 199], [56, 207]], red, 3, [3, 3]);
      text('USB urkopplad', 200, 208, { color: red, size: 12 });
    }
    for (const [column, name] of ['F', 'G', 'H', 'I', 'J'].entries()) text(name, 155 + column * 23, 50, { size: 12 });
    for (const [i, [source, target, color]] of connections.entries()) {
      const y = rowY(i);
      const left = [155, y], right = [247, y];
      text(source, 54, y + 4, { color: pale, size: 12 });
      text(target, 345, y + 4, { color: pale, size: 12 });
      text(String(groupNumbers[i]), 131, y - 6, { size: 12 });
      const order = [2, 0, 4, 6][i];
      const last = typeof phase === 'number' ? phase : ['audit', 'pullups'].includes(phase) ? 8 : -1;
      if (last >= order) line([left, right], muted, 2, [3, 3]);
      if (last >= order) line([[98, y], left], color, last === order ? 5 : 3);
      if (last >= order + 1) line([right, [302, y]], color, last === order + 1 ? 5 : 3);
      for (let x = 155; x <= 247; x += 23) circle(x, y, 3, pale, ink, 1);
      if (last === order) circle(...left, 8, null, color, 2);
      if (last === order + 1) circle(...right, 8, null, color, 2);
    }
    if (phase === 'pullups') {
      line([[178, rowY(0)], [165, 80], [165, 123], [178, rowY(2)]], '#825328', 2);
      line([[201, rowY(0)], [269, 79], [269, 156], [178, rowY(3)]], '#825328', 2);
      box(160, 94, 10, 24, gold, ink, 2);
      box(264, 96, 10, 24, gold, ink, 2);
      text('4,7 kΩ', 213, 208, { size: 12 });
    } else if (phase !== 'unplugged') {
      line([[52, 204], [77, 204]], muted, 2, [3, 3]);
      text('Metall under plasten', 84, 208, { align: 'left', size: 12 });
      line([[246, 204], [271, 204]], green, 3);
      text('Kabel du sätter dit', 279, 208, { align: 'left', size: 12 });
    }
    return;
  }

  box(42, 34, 316, 134, '#263e33', ink, 7);
  box(43, 35, 314, 31, '#d8d1b3', null, 6);
  for (const x of [55, 65, 75]) circle(x, 50, 2.5, '#817761', null);
  text(phase, 87, 55, { align: 'left', size: 14 });
  text(detail, 62, 103, { align: 'left', color: pale, mono: true, size: 15 });
  text(extra, 62, 135, { align: 'left', color: '#f0ce84', mono: true, size: 15 });
  line([[175, 168], [172, 185], [229, 185], [224, 168]], ink, 2);
}
