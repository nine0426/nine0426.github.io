// All coordinates use a 480 × 480 playfield. The dialog runs only the selected game.
window.nineGames = (() => {
  'use strict';
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const tau = Math.PI * 2;

  function art(c) {
    function oval(x, y, rx, ry, fill, angle = 0) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, angle, 0, tau);
      c.fillStyle = fill;
      c.fill();
    }
    function rect(x, y, w, h, r, color) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = color;
      c.fill();
    }
    function path(points, color) {
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    function gradient(y, height, ...colors) {
      const paint = c.createLinearGradient(0, y, 0, y + height);
      colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
      return paint;
    }
    function star(x, y, radius, color = '#ffdf46', rotate = 0) {
      const points = [];
      for (let i=0; i<10; i++) {
        const angle = i * Math.PI / 5 - Math.PI / 2 + rotate;
        const r = radius * (i % 2 ? .54 : 1);
        points.push([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
      }
      path(points, color);
      c.strokeStyle = '#fffcee';
      c.lineWidth = Math.min(radius / 6, 2);
      c.lineJoin = 'round';
      c.stroke();
      if (radius > 10) oval(x - radius * .21, y - radius * .2, 2.3, 1.5, '#fff');
    }
    function cloud(x, y, scale, color) {
      c.beginPath();
      for (const [dx,dy,w,h] of [[0,0,54,14],[-22,-8,20,15],[2,-14,23,23],[25,-7,19,16]]) {
        c.moveTo(x+(dx+w)*scale, y+dy*scale);
        c.ellipse(x+dx*scale, y+dy*scale, w*scale, h*scale, 0, 0, tau);
      }
      c.fillStyle=color;
      c.fill();
    }
    function face(x, y, r, color = '#433152') {
      for (const d of [-1,1]) {
        oval(x + d*r, y, r*.28, r*.38, color);
        oval(x + d*r - r*.07, y - r*.14, r*.095, r*.12, '#fff');
        oval(x + d*r*1.4, y + r*.52, r*.42, r*.22, '#ff779884');
      }
      c.beginPath();
      c.arc(x, y + r*.15, r*.43, .15, Math.PI-.15);
      c.strokeStyle = color;
      c.lineWidth = Math.max(1.2,r*.18);
      c.stroke();
    }
    return {oval, rect, path, gradient, star, cloud, face};
  }

  function sparks(c) {
    const items = [];
    return {
      add(x,y,color,n=9) {
        for (let i=0; i<n; i++) {
          items.push({x, y, vx:random(-100,100), vy:random(-150,40), r:random(2,5), life:random(.18,.48), color});
        }
      },
      update(dt) {
        for (let i=items.length-1; i>=0; i--) {
          const p = items[i];
          p.life -= dt;
          if (p.life <= 0) { items.splice(i,1); continue; }
          p.x += p.vx*dt;
          p.vy += 300*dt;
          p.y += p.vy*dt;
        }
      },
      draw() {
        for (const p of items) {
          c.globalAlpha = Math.min(1, p.life*4);
          c.fillStyle = p.color;
          c.fillRect(p.x, p.y, p.r, p.r);
        }
        c.globalAlpha = 1;
      }
    };
  }

  function flight({ctx:c, keys, setScore, effect, finish, setSkill}) {
    const {oval, rect, path, gradient, star, cloud, face} = art(c);
    const fx = sparks(c);
    const sky = gradient(0,480,'#218ff4','#6bd5ff','#e2f8ff');
    const objects = [];
    const pilotX = 86;
    let y = 240, goal = y, tilt = 0, elapsed = 0, scroll = 0;
    let score = 0, lives = 3, stars = 0, immune = 0, next = 0;
    let energy=0, dash=0, combo=0, longest=0;
    function skill() {
      if (energy<6 || dash>0) return;
      energy=0;
      dash=3.5;
      immune=dash;
      effect('boost');
      hud();
    }
    function wave(x) {
      // A lightning cloud can never block the stars in its own column.
      const lane = Math.floor(random(0,5));
      const row = i => 56 + 92*i;
      const hazards = [0,1,2,3,4].filter(i => i !== lane);
      const count = elapsed > 18 && Math.random() < .55 ? 2 : 1;
      for (let i=0; i<count; i++) {
        const [index] = hazards.splice(Math.floor(random(0,hazards.length)),1);
        objects.push({x, y:row(index), base:row(index), storm:true, moving:elapsed>25&&i===0});
      }
      objects.push({x, y:row(lane)});
      if (Math.random() < .45) objects.push({x:x+43, y:row(lane)});
    }
    function hud() {
      setScore(score, '♥'.repeat(lives) + '♡'.repeat(3-lives));
      setSkill(dash>0 ? '冲刺中' : energy===6 ? '释放冲刺 · 空格' : '冲刺能量 '+energy+' / 6',energy===6 && !dash);
    }
    hud();
    objects.push({x:260,y}, {x:310,y}, {x:370,y:142,storm:true});
    function update(dt) {
      elapsed += dt;
      if (dash>0) { dash=Math.max(0,dash-dt); if (!dash) hud(); }
      const speed = dash>0 ? 434 : Math.min(325, 143 + elapsed * 3);
      scroll += speed * dt;
      next -= speed * dt;
      if (next <= 0) { wave(540); next = random(186,228); }
      fx.update(dt);
      immune = Math.max(0,immune-dt);
      const input = Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW'));
      if (input) goal = y + input * 350 * dt;
      goal = clamp(goal,28,453);
      const dy = clamp(goal-y,-440*dt,440*dt);
      y += dy;
      tilt += (dy / dt * .0006 - tilt) * dt * 11;
      for (let i=objects.length-1; i>=0; i--) {
        const item = objects[i];
        item.x -= dt*speed;
        if (item.moving) item.y=item.base+Math.sin(elapsed*3.5)*31;
        if (item.x < -50) {
          if (!item.storm) combo=0;
          objects.splice(i,1);
          continue;
        }
        if (dash>0 && !item.storm && Math.abs(item.x-pilotX)<145) item.y+=(y-item.y)*dt*16;
        const rx = item.storm ? 49 : 39, ry = item.storm ? 35 : 32;
        if (((pilotX-item.x)/rx)**2 + ((y-item.y)/ry)**2 > 1) continue;
        objects.splice(i,1);
        if (item.storm) {
          if (dash>0) {
            fx.add(item.x,item.y,'#ffe68a',18);
            score+=60;
            effect('pop');
            hud();
            continue;
          }
          if (immune > 0) continue;
          combo=0;
          lives--;
          immune = 1.7;
          effect('hit');
          fx.add(pilotX,y,'#ff665d',18);
        } else {
          stars++;
          combo++;
          longest=Math.max(longest,combo);
          score+=10*Math.min(5,1+Math.floor(combo/3));
          if (!dash && energy<6) energy++;
          effect(energy===6?'boost':'pop');
          fx.add(item.x,item.y,'#fff04c',12);
        }
        hud();
        if (!lives) { finish('收集 '+stars+' 颗星，最长连击 '+longest+' 次'); return; }
      }
    }
    function drawPlane() {
      c.save();
      c.translate(pilotX,y);
      c.rotate(tilt);
      if (immune > 0) {
        oval(0,0,50,46,'#caffff66');
        c.lineWidth = 3;
        c.strokeStyle = '#ecffff';
        c.globalAlpha = immune > .7 ? .94 : .6 + .4*Math.sin(28*immune);
        c.stroke();
      }
      for (let i=0; i<7; i++) {
        const d = (elapsed*100+i*11)%77;
        oval(-34-d,5+Math.sin(d/11)*2,7-d/12,5-d/18,'#ffffff92');
      }
      // Red scarf, pilot, helmet and goggles.
      path([[-4,-5],[-29,-12],[-40,-9],[-26,-4],[-8,-1]],'#f33d43');
      path([[-17,-14],[-18,-34],[-4,-25],[8,-27],[17,-33],[16,-9]],'#985331');
      oval(0,-14,19,17,'#ab5a32');
      oval(1,-11,17,13,'#fff8e1');
      face(3,-12,7);
      for (const x of [-7,9]) {
        oval(x,-25,9,6,'#ffa722');
        oval(x,-25,7,4,'#70e6ff');
        oval(x+1,-26,3,1,'white',-.5);
      }
      // Tail fin, fuselage, near wing and propeller.
      path([[-24,3],[-37,-12],[-44,-11],[-39,8],[1,11]],'#ffad16');
      oval(-1,7,36,13,gradient(-6,26,'#fff164','#ffb113','#ed6622'));
      oval(-7,12,19,6,'#ffca22',-.32);
      oval(-9,14,18,3,'#ff7631',-.32);
      oval(24,7,8,12,'#e94d32');
      oval(34,7,4,12+Math.cos(elapsed*47)*8,'#ffffffcb');
      oval(33,7,6,5,'#ffca3a');
      c.restore();
    }
    function draw() {
      c.fillStyle = sky; c.fillRect(0,0,480,480);
      oval(402,77,52,52,'#fff7b850');
      oval(402,77,41,41,'#fff7c2');
      for (let i=0; i<10; i++) {
        const x = 590 - ((i*223 + scroll*(.08+(i%4)*.045))%700);
        cloud(x,50+i*46,.55+(i%4)*.27,'#e3f7ff');
      }
      for (let i=0; i<7; i++) cloud(i*110 - (scroll*.45)%110,491+(i%2)*8,1.9,'#fff');
      for (const item of objects) {
        const {x,y} = item;
        if (item.storm) {
          cloud(x,y+1,.7,'#49406c');
          cloud(x,y-4,.67,'#706695');
          path([[x-4,y-6],[x+7,y-6],[x+1,y+5],[x+11,y+5],[x-8,y+29],[x-3,y+11],[x-12,y+11]],'#ffe341');
          c.strokeStyle='#443453';c.lineWidth=3;c.stroke();
          for (const d of [-1,1]) oval(x+15*d,y-6,4,2,'#ffe6a9',-.6*d);
        } else {
          oval(x,y,22,22,'#fff39f47');
          star(x,y,16+1.5*Math.sin(elapsed*5), '#ffda26',Math.sin(elapsed*3)*.18);
        }
      }
      drawPlane();
      fx.draw();
      rect(14,12,134,36,18,'#12397bb8');
      c.fillStyle='white';c.font='bold 16px sans-serif';c.textAlign='center';
      c.fillText('连击 '+combo+'   ×'+Math.min(5,1+Math.floor(combo/3)),81,35);
      if (immune > 0) rect(22,52,118*immune/3.5,6,3,'#fff');
    }
    return {update, draw, skill, point:(_,target) => { goal=target; }};
  }

  function moon({ctx:c, keys, setScore, effect, finish, setSkill}) {
    const {oval, rect, path, gradient, star, cloud, face} = art(c);
    const fx = sparks(c);
    const sky = gradient(0,480,'#201253','#5c4eba','#a77ce1','#ffc7db');
    const dust = Array.from({length:75}, () => [random(0,480),random(0,480),random(1,2)]);
    const platforms = [{x:240, y:404, w:132}, {x:300,y:311,w:106}, {x:182,y:225,w:100}];
    let x=240, feet=404, vy=-540, time=0, distance=0, target=null, count=2, facing=1;
    let gems=0, highest=0, lastScore=0, airJump=true;
    function skill() {
      if (!airJump || feet>500) return;
      vy=-485;
      airJump=false;
      setSkill('落地后恢复二段跳',false);
      fx.add(x,feet,'#ffe768',18);
      effect('boost');
    }
    setSkill('二段跳 · 空格',true);
    // Maximum rise is 146 px. Keep each mandatory gap reachable even with no boost.
    function fill() {
      while (platforms.at(-1).y > -80) {
        const last = platforms.at(-1);
        const w = Math.max(70, 105-count*.9);
        const direction = last.x < 160 ? 1 : last.x > 320 ? -1 : Math.sign(Math.random()-.5);
        const center = clamp(last.x + random(73,132)*direction, 82,398);
        count++;
        platforms.push({
          x:center, center, y:last.y-random(78,104), w, step:count,
          moving:count > 6 && count%3 === 1, star:count%3 === 0, spring:count%7 === 5
        });
      }
    }
    fill();
    setScore(0,'0 米');
    function update(dt) {
      time += dt;
      fx.update(dt);
      const dir = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
      if (dir) target = null;
      const mx = target == null ? dir * 340*dt : clamp(target-x,-360*dt,360*dt);
      if (mx) facing = Math.sign(mx);
      x = clamp(x+mx,20,460);
      const old = feet;
      vy += 1000*dt;
      feet += vy*dt;
      for (const platform of platforms) {
        if (platform.moving) platform.x = platform.center + Math.sin(time*1.8+platform.step)*28;
        if (platform.star && Math.hypot(x-platform.x,feet-21-(platform.y-34)) < 33) {
          platform.star = false;
          gems++;
          fx.add(platform.x,platform.y-34,'#ffe759');
          effect('pop');
        }
        if (vy > 0 && old <= platform.y && feet >= platform.y && Math.abs(x-platform.x) <= platform.w/2+11) {
          feet = platform.y;
          airJump=true;
          setSkill('二段跳 · 空格',true);
          vy = platform.spring ? -695 : -540;
          fx.add(x,feet,platform.spring?'#ffdf6a':'#ffe3ff');
          effect(platform.spring?'boost':'jump');
        }
      }
      if (feet < 195) {
        const rise = 195-feet;
        distance += rise;
        feet += rise;
        platforms.forEach(p => { p.y += rise; });
        while (platforms[0].y > 514) platforms.shift();
        fill();
      }
      const peak = Math.floor((404 - feet + distance)/9);
      if (peak > highest) highest = peak;
      const score = highest + gems*25;
      if (score !== lastScore) {
        lastScore = score;
        setScore(score, highest + ' 米');
      }
      if (feet > 548) { effect('hit'); finish('跳到 ' + highest + ' 米，收集了 ' + gems + ' 颗星星'); }
    }
    function drawBunny() {
      c.save();
      c.translate(x,feet);
      c.scale(facing,1);
      const bob = Math.sin(time*11);
      oval(-15,-12,7,7,'#ffedff');
      oval(-9,-39,6,17,'#fff',-.36);
      oval(-9,-39,3,13,'#ffafc3',-.36);
      oval(6,-42,6,17,'#fff',.1);
      oval(6,-42,3,13,'#ffafc3',.1);
      oval(0,-13,14,14,'#fff');
      oval(-7,-4,8,4,'#fff0fd');
      oval(8,-4,8,4,'#fff0fd');
      path([[-10,-20],[-29,-22+bob*4],[-38,-15+bob*4],[-30,-15+bob*4],[-34,-10+bob*4],[-17,-13],[-8,-15]],'#ff4d63');
      rect(-14,-21,29,8,4,'#f73f54');
      oval(0,-31,19,15,'#fffaff');
      face(3,-30,7.6);
      c.restore();
    }
    function draw() {
      c.fillStyle=sky;c.fillRect(0,0,480,480);
      for (const [u,v,r] of dust) {
        c.globalAlpha = .7 + .3*Math.sin(time*3+u);
        oval(u, (v+distance*.2)%480,r,r,'#fff');
      }
      c.globalAlpha=1;
      c.save();
      c.shadowColor='#ffda82'; c.shadowBlur=28;
      oval(385,86,43,43,'#ffea92');
      c.restore();
      oval(368,74,38,38,gradient(36,78,'#2e2068','#463492'));
      for (let i=0;i<6;i++) cloud((i*221)%540-25,((distance*.11+i*137)%570)-26,1.65,'#eee1ff32');
      for (let i=0;i<6;i++) cloud(i*110-20,484+Math.cos(i+time)*10,2,'#ecbeff99');
      for (const p of platforms) {
        const left = p.x-p.w/2;
        path([[left+4,p.y+4],[p.x-p.w*.22,p.y+24],[p.x+6,p.y+29],[p.x+p.w*.27,p.y+19],[left+p.w-5,p.y+4]],'#6951b6');
        path([[p.x-17,p.y+5],[p.x+6,p.y+29],[p.x+14,p.y+8]],'#9370d7');
        rect(left,p.y,p.w,12,6,p.spring?'#ffb132':p.moving?'#ef87d9':'#5adcca');
        rect(left,p.y,p.w,5,3,p.spring?'#fff19a':p.moving?'#ffddf9':'#c0fff4');
        if (p.spring) {
          for (const offset of [-8,8]) {
            const mid = p.x+offset;
            path([[mid-7,p.y+10],[mid,p.y+2],[mid+7,p.y+10]],'#fff');
          }
        }
        if (p.star) star(p.x,p.y-34+Math.sin(time*3)*3,14);
      }
      fx.draw();
      drawBunny();
    }
    return {update, draw, skill, point:u => { target=clamp(u,20,460); }};
  }

  function jelly({ctx:c, setScore, effect, finish, setSkill}) {
    const {oval, rect, gradient, star, face} = art(c);
    const fx = sparks(c);
    const palette = [
      ['#ffb5c3','#ff5580','#c93762'], ['#a4eaff','#45adff','#386de4'],
      ['#ffed93','#ffbd39','#e68a20'], ['#abffd8','#37d59f','#12a382'],
      ['#e6c6ff','#b084ff','#8554d9']
    ];
    const paints = palette.map(colors => gradient(-25,51,...colors));
    const bg = gradient(0,480,'#ffccde','#ffe9c8');
    const cell = 57, pad = 12;
    const col = i => i%8, row = i => Math.floor(i/8);
    const px = i => pad + cell * (i+.5);
    const tile = (offset=0) => ({kind:Math.floor(Math.random()*5),offset});
    const board = Array.from({length:64}, () => tile());
    let moves=14, score=0, cursor=0, navigation=false, time=0;
    const goals=[['粉色果冻',12],['引爆星星',3],['消除总数',110]];
    let level=0, progress=0, mixes=2;
    function hud() {
      setScore(score,'第 '+(level+1)+' 关 · '+moves+' 步');
      setSkill('重排 × '+mixes,mixes>0 && !locked && moves>0);
    }
    function skill() {
      if (locked || !mixes || !moves) return;
      mixes--;
      for (let i=63;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [board[i],board[j]]=[board[j],board[i]];
      }
      ensureMove();
      board.forEach(t=>{t.offset=-240;});
      locked=.26;
      effect('jump');
      hud();
    }
    let locked=0, hint=null, biggest=0, dirty=true;

    function neighbors(i) {
      const cells = [];
      if (row(i)>0) cells.push(i-8);
      if (row(i)<7) cells.push(i+8);
      if (col(i)>0) cells.push(i-1);
      if (col(i)<7) cells.push(i+1);
      return cells;
    }
    function ensureMove() {
      if (!board.some((piece,i) => piece.bomb || neighbors(i).some(j => board[j].kind === piece.kind))) {
        board[1].kind=board[0].kind;
      }
    }
    function group(i) {
      const result = new Set([i]);
      for (const index of result) {
        for (const n of neighbors(index)) {
          if (board[n].kind === board[i].kind) result.add(n);
        }
      }
      return result;
    }
    function refill() {
      for (let x=0; x<8; x++) {
        let dest = 7;
        for (let y=7; y>=0; y--) {
          const piece = board[y*8+x];
          if (!piece) continue;
          piece.offset = (y-dest)*cell;
          board[dest*8+x]=piece;
          dest--;
        }
        for (let y=dest; y>=0; y--) board[y*8+x]=tile(-(dest+1)*cell);
      }
      ensureMove();
    }
    function pop(i) {
      if (locked || !moves) return;
      const selected=group(i);
      const isBomb=board[i].bomb;
      const x=px(col(i)), y=px(row(i));
      if (selected.size<2 && !isBomb) {
        hint={x,y,label:'要连在一起哦',until:time+.65};
        return;
      }
      // Sets iterate over newly added entries too, so bombs can ignite their neighbors.
      const reward = selected.size >= 6 && !isBomb;
      for (const j of selected) {
        if (!board[j].bomb) continue;
        for (let k=0;k<64;k++) {
          if (Math.abs(col(j)-col(k))<=1 && Math.abs(row(j)-row(k))<=1) selected.add(k);
        }
      }
      for (const j of selected) {
        if ((level===0 && board[j].kind===0) || (level===1 && board[j].bomb) || level===2) progress++;
        fx.add(px(col(j)),px(row(j)),palette[board[j].kind][1],5);
        board[j]=null;
      }
      const count=selected.size;
      const points=count*count*5;
      biggest=Math.max(biggest,count);
      if (reward) board[i]={...tile(),bomb:true};
      score+=points;
      moves--;
      locked=.24;
      hint={x,y,label:'+'+points+(reward?'  ★':'') ,until:time+.62};
      hud();
      effect(count>=6?'boost':'pop');
      refill();
    }
    ensureMove();
    hud();
    function update(dt) {
      time+=dt;
      fx.update(dt);
      if (locked>0) {
        locked=Math.max(0,locked-dt);
        if (!locked) {
          if (progress>=goals[level][1]) {
            score+=moves*100;
            if (level===2) {
              hud();
              finish('最大连消 '+biggest+' 个，剩余步数已转为奖励分','三关全部通过！');
              return;
            }
            moves=[14,17,19][++level]+Math.min(4,moves);
            progress=0;
            hint={x:240,y:245,label:'第 '+(level+1)+' 关 · '+goals[level][0],until:time+1.1};
            effect('boost');
          } else if (!moves) {
            finish('第 '+(level+1)+' 关 · '+goals[level][0]+' '+progress+' / '+goals[level][1]);
          }
          hud();
          dirty=true;
        }
      }
    }
    function draw() {
      if (!dirty && !hint && !locked) return;
      dirty=false;
      c.fillStyle=bg;c.fillRect(0,0,480,480);
      for (let i=0;i<64;i++) {
        const piece=board[i];
        c.save();
        c.translate(px(col(i)),px(row(i))+piece.offset*(locked/.24)**2);
        rect(-26,-25,52,52,14,palette[piece.kind][2]);
        rect(-25,-25,50,48,14,paints[piece.kind]);
        rect(-21,-22,42,18,10,'#ffffff31');
        oval(-13,-17,7,3,'#ffffffcb',-.3);
        oval(-3,-18,2,2,'#ffffffb5');
        face(0,2,9);
        // Small embossed shapes distinguish pieces without relying on hue alone.
        c.fillStyle='#ffffffba';
        c.font='bold 12px sans-serif';
        c.textAlign='center';
        c.fillText(['♥','◆','●','▲','✦'][piece.kind],12,-10);
        if (piece.bomb) {
          star(13,-13,15,'#ffdc30');
          c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.roundRect(-24,-23,48,48,13);c.stroke();
        }
        if (navigation && i===cursor) {
          c.lineWidth=4;c.strokeStyle='#243258';c.beginPath();c.roundRect(-26,-26,52,53,15);c.stroke();
        }
        c.restore();
      }
      fx.draw();
      if (hint) {
        const x=clamp(hint.x,84,396), y=clamp(hint.y-40+38*(hint.until-time),30,454);
        c.font='bold 19px "Microsoft YaHei", sans-serif';
        c.textAlign='center';
        const width=c.measureText(hint.label).width+26;
        rect(x-width/2,y-22,width,34,17,'#4c285ed9');
        c.fillStyle='#fff';
        c.fillText(hint.label,x,y+2);
        if (time>=hint.until) { hint=null; dirty=true; }
      }
    }
    function key(code,repeat) {
      navigation=true;
      dirty=true;
      if (code==='ArrowLeft' && col(cursor)>0) cursor--;
      if (code==='ArrowRight' && col(cursor)<7) cursor++;
      if (code==='ArrowUp' && row(cursor)>0) cursor-=8;
      if (code==='ArrowDown' && row(cursor)<7) cursor+=8;
      if ((code==='Enter'||code==='Space') && !repeat) pop(cursor);
    }
    function point(x,y,first) {
      if (!first || Math.min(x,y)<pad || Math.max(x,y)>=480-pad) return;
      navigation=false;
      cursor=Math.floor((y-pad)/cell)*8+Math.floor((x-pad)/cell);
      pop(cursor);
    }
    return {update,draw,point,key,skill, objective:()=>goals[level][0]+' '+Math.min(progress,goals[level][1])+' / '+goals[level][1]};
  }

  return {
    flight: {
      create: flight, skill:true, title: '飞过雷云，收集星星',
      rules: '连续摘星最高 5 倍得分。攒够 6 颗星后，按空格或点冲刺，能吸星并撞碎雷云。',
      help: '上下拖动或点击目标高度，也可以用 ↑ ↓ 或 W / S 控制飞机。'
    },
    moon: {
      create: moon, skill:true, title: '向月亮出发',
      rules: '月兔自动起跳。每次离地可再跳一次，留着救险或跨过浮岛。金色浮岛能弹得更高，粉色浮岛会移动。',
      help: '左右滑动或点击落点，也可以用 ← → 或 A / D 移动。'
    },
    jelly: {
      create: jelly, skill:true, title: '三关果冻挑战',
      rules: '先消除 12 个粉色果冻，再引爆 3 颗星星，最后消除 110 个。每关最多保留 4 步，全程能重排两次。',
      help: '消除相邻同色果冻，6 个以上产生星星，点星星引爆周围一圈。方向键选择，空格消除。'
    }
  };
})();
