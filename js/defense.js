// 防线计划 — distances and hit tests use the same 480-unit board as the canvas.
window.nineGames.defense = (() => {
  'use strict';

  const route = [[-12,65],[146,65],[146,195],[54,195],[54,364],[238,364],
    [238,116],[416,116],[416,278],[333,278],[333,411],[456,411]];
  const pads = [[72,126],[200,83],[104,253],[173,299],[142,423],
    [307,64],[334,179],[280,242],[281,348],[397,345]];
  const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
  const path = [];
  let length = 0;
  route.slice(1).forEach(([x,y],i) => {
    const [sx,sy] = route[i];
    const size = Math.hypot(x-sx, y-sy);
    path.push({x:sx,y:sy,dx:(x-sx)/size,dy:(y-sy)/size,start:length});
    length += size;
  });
  const types = {
    rapid: {name:'速射', cost:60, range:111, hit:8, delay:.23, color:'#43e7d2', text:'快攻单体'},
    cannon:{name:'榴弹', cost:90, range:128, hit:35, delay:1.24, color:'#ffb758', text:'破甲群伤'},
    ice:   {name:'冰棱', cost:65, range:102, hit:11, delay:.66, color:'#92b6ff', text:'范围减速'}
  };
  const perks = [
    ['过载','全塔伤害提升 23%'], ['扩频','全塔射程增加 22%'],
    ['复苏','核心恢复 4 点，脉冲冷却减半'], ['回收','获得 95 金币，每波额外获得 15'],
    ['霜裂','减速中的敌人额外承受 55% 伤害'], ['连发','全塔攻击间隔缩短 20%']
  ];
  const enemies = {
    normal: {speed:57,hp:1,r:10,loot:5,harm:1,color:'#fb6d93'},
    rush: {speed:100,hp:.66,r:9,loot:5,harm:1,color:'#ffbc68'},
    armor: {speed:43,hp:1.7,r:13,loot:9,harm:2,color:'#bf99ff'},
    boss: {speed:37,hp:6.5,r:19,loot:40,harm:5,color:'#ff5368'}
  };
  const labels = ['侦察小队','高速突袭','重甲先锋','首领降临','蜂群夹击','装甲纵队',
    '高速突袭','首领降临','密集攻势','钢铁洪流','混合突击','最终首领'];
  const slot = 'nine.arcade.defense.run.1';

  function wavePlan(wave) {
    const queue = [];
    for (let i=0; i<6+wave; i++) {
      let type = 'normal';
      if (wave>=2 && (i%4===1 || [2,7,11].includes(wave) && i%2===0)) type='rush';
      if (wave>=3 && (i%5===3 || [3,6,10,12].includes(wave) && i%3===0)) type='armor';
      queue.push(type);
    }
    if (wave%4===0) queue.splice(Math.floor(queue.length*.63),0,'boss');
    return queue;
  }

  function create({ctx:c, panel, setScore, effect, finish, fresh}) {
    let money=150, hp=10, wave=1, points=0, perksOwned=[], draft=[];
    let selected=0, speed=1, pulse=0, flash=0, phase='build', time=0, nextSpawn=0;
    let towers=pads.map(() => null), units=[], queue=[], shots=[], debris=[];
    let resume='';
    try {
      if (fresh) localStorage.removeItem(slot);
      const saved=JSON.parse(localStorage.getItem(slot));
      if (saved && Number.isInteger(saved.wave) && saved.wave>=1 && saved.wave<=12 &&
          Array.isArray(saved.towers) && saved.towers.length===pads.length &&
          saved.towers.every(t => !t || (Object.hasOwn(types,t.type) && [1,2,3].includes(t.level))) &&
          [saved.money,saved.hp,saved.points].every(Number.isFinite) && saved.hp>0 &&
          [saved.draft,saved.perksOwned].every(list=>Array.isArray(list) && list.every(n=>perks[n]))) {
        ({money,hp,wave,points,towers,perksOwned,draft}=saved);
        resume='已保存至第 '+wave+' 波。核心耐久 '+hp+'，剩余 '+money+' 金币。';
      }
    } catch {}

    // Reopening a run restores the last build phase, never a half-simulated wave.
    function checkpoint() {
      if (phase!=='build') return;
      try { localStorage.setItem(slot, JSON.stringify({money,hp,wave,points,towers,perksOwned,draft})); } catch {}
    }
    function end(won) {
      phase='end';
      try { localStorage.removeItem(slot); } catch {}
      if (won) points+=hp*125;
      sync();
      finish(won ? '守住了全部 12 波，剩余耐久 '+hp : '守住了 '+(wave-1)+' 波进攻',won?'防守成功！':'核心失守');
    }
    const has = n => perksOwned.includes(n);
    const range = t => (types[t.type].range + (t.level-1)*9) * (has(1)?1.22:1);
    const damage = t => types[t.type].hit * [0,1,1.84,3.15][t.level] * (has(0)?1.23:1);
    const upgrade = t => Math.ceil(types[t.type].cost * (t.level===1 ? 1.05 : 1.6));
    const refund = t => Math.floor(t.paid*.78);
    const node = i => ({x:pads[i][0],y:pads[i][1]});
    const btn = (action, label, locked=false, cls='') =>
      '<button type="button" data-act="'+action+'" class="'+cls+'" '+(locked?'disabled':'')+'>'+label+'</button>';

    function sync() {
      setScore(points,'第 '+wave+' / 12 波');
      const t=towers[selected];
      const building=phase==='build';
      const heading='<div class="reserves"><b>金币 '+money+'</b><b>核心 '+hp+'/10</b></div>';
      const buffs=perksOwned.map(i=>perks[i][0]).join(' · ');
      if (draft.length) {
        panel.innerHTML=heading+'<strong>选一项永久强化</strong><div class="draft">'+draft.map((id,i)=>
          btn('perk'+i,perks[id][0]+'<small>'+perks[id][1]+'</small>')).join('')+'</div>';
        return;
      }
      const towerLabel=t? types[t.type].name+'塔 · '+t.level+' 级' : '选择炮塔';
      let options='';
      if (t) {
        options=btn('up',t.level===3?'已满级':'升级 '+upgrade(t), t.level>=3||money<upgrade(t))+
          btn('aim',t.strong?'优先重甲':'优先前排')+btn('sell','出售 +'+refund(t));
      } else {
        options=Object.entries(types).map(([id,spec])=>btn(id,spec.name+' '+spec.cost+
          '<small>'+spec.text+'</small>',money<spec.cost)).join('');
      }
      const waveText=building ? labels[wave-1] : '剩余 '+(queue.length+units.length)+' 个敌人';
      const tip = t ? '伤害 '+Math.round(damage(t))+' · 射程 '+Math.round(range(t)) : '点击地图上的＋选择位置';
      const focus=panel.contains(document.activeElement) ? document.activeElement.dataset.act : '';
      panel.innerHTML=heading+
        '<div class="wave-title"><b>'+waveText+'</b><small>'+buffs+'</small></div>'+
        '<div class="pad-title"><b>'+(selected+1)+' 号位 · '+towerLabel+'</b><small>'+tip+'</small></div>'+
        '<div class="tower-actions">'+options+'</div>'+
        '<div class="command">'+btn('pulse',pulse>0?'冷却 '+Math.ceil(pulse)+'s':'冰冻脉冲',building||pulse>0||!units.length)+
        btn('speed',speed+'× 速度')+
        btn('wave',building?'迎战第 '+wave+' 波':'交战中',!building||!towers.some(Boolean),'wave-button')+'</div>';
      if (focus) panel.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true});
    }
    function execute(action) {
      if (phase==='end') return;
      const t=towers[selected];
      if (draft.length) {
        const pick=draft[Number(action.slice(4))];
        if (!action.startsWith('perk') || pick===undefined) return;
        perksOwned.push(pick);
        if (pick===2) hp=Math.min(10,hp+4);
        if (pick===3) money+=95;
        draft=[];
        effect('boost');
      } else if (action==='wave' && phase==='build' && towers.some(Boolean)) {
        checkpoint();
        phase='fight';
        queue=wavePlan(wave);
        nextSpawn=0;
      } else if (action==='speed') {
        speed=speed===1?2:1;
      } else if (action==='pulse' && phase==='fight' && pulse<=0 && units.length) {
        pulse=has(2)?9:18;
        flash=.35;
        for (const u of units) {
          u.frozen=u.type==='boss'?1.25:2.6;
          u.chill=3.2;
          u.hp-=u.maxHp*.11;
        }
        effect('boost');
      } else if (!t && Object.hasOwn(types,action) && money>=types[action].cost) {
        const paid=types[action].cost;
        money-=paid;
        towers[selected]={type:action,level:1,paid,angle:-Math.PI/2,cd:0,strong:false};
        effect('pop');
      } else if (t && action==='up' && t.level<3 && money>=upgrade(t)) {
        money-=upgrade(t);
        t.paid+=upgrade(t);
        t.level++;
        effect('boost');
      } else if (t && action==='sell') {
        money+=refund(t);
        towers[selected]=null;
      } else if (t && action==='aim') {
        t.strong=!t.strong;
      } else return;
      if (action!=='speed') checkpoint();
      sync();
    }
    panel.onclick=event=>{
      const button=event.target.closest('[data-act]');
      if (button && !button.disabled) execute(button.dataset.act);
    };

    function point(x,y,first) {
      if (!first || draft.length) return;
      const index=pads.findIndex(([u,v])=>Math.hypot(u-x,v-y)<=28);
      if (index!==-1) { selected=index; sync(); }
    }
    function key(code,repeat) {
      if (draft.length) return;
      if (code==='Space' && !repeat) execute(phase==='build'?'wave':'pulse');
      else if (code.startsWith('Arrow')) {
        const delta=['ArrowLeft','ArrowUp'].includes(code)?-1:1;
        selected=(selected+pads.length+delta)%pads.length;
        sync();
      }
    }

    function spawn(type) {
      const spec=enemies[type];
      const health=Math.round((40+wave*10)*1.19**(wave-1)*spec.hp);
      units.push({...spec,type,hp:health,maxHp:health,x:-12,y:65,travel:0,frozen:0,chill:0,hurt:0});
    }
    function shoot(t,i) {
      const p=node(i);
      const spec=types[t.type];
      let target=null;
      for (const u of units) {
        if (u.hp<=0 || distance(p,u)>range(t)) continue;
        if (!target || (t.strong ? u.maxHp>target.maxHp : u.travel>target.travel)) target=u;
      }
      if (!target) return;
      t.angle=Math.atan2(target.y-p.y,target.x-p.x);
      t.cd=spec.delay*(has(5) ? .8 : 1);
      const radius=t.type==='cannon'?57:t.type==='ice'?43:0;
      shots.push({from:p,x:target.x,y:target.y,ttl:.15,radius,color:spec.color});
      for (const u of units) {
        if (target!==u && (!radius || distance(target,u)>radius)) continue;
        if (t.type==='ice') u.chill=1.65;
        const armor=u.type==='armor' && t.type==='rapid' ? .43 : 1;
        u.hp-=damage(t)*armor*(u.chill>0&&has(4)?1.55:1);
        u.hurt=.075;
      }
    }
    function advance(dt) {
      time+=dt;
      const oldPulse=Math.ceil(pulse);
      pulse=Math.max(0,pulse-dt);
      let dirty=oldPulse!==Math.ceil(pulse);
      flash=Math.max(0,flash-dt);
      shots=shots.filter(s=>(s.ttl-=dt)>0);
      debris=debris.filter(d=>(d.ttl-=dt)>0);
      if (phase!=='fight') return;
      nextSpawn-=dt;
      if (queue.length && nextSpawn<=0) {
        spawn(queue.shift());
        nextSpawn=Math.max(.49,1.02-wave*.045);
        dirty=true;
      }
      for (const u of units) {
        u.frozen-=dt;
        u.chill-=dt;
        u.hurt-=dt;
        if (u.frozen<=0) u.travel+=dt*u.speed*(u.chill>0?(u.type==='boss' ? .8 : .53):1);
        const line=path.findLast(s=>s.start<=u.travel);
        u.x=line.x+(u.travel-line.start)*line.dx;
        u.y=line.y+(u.travel-line.start)*line.dy;
      }
      towers.forEach((t,i)=>{ if(t && (t.cd-=dt)<=0) shoot(t,i); });
      for (let i=units.length-1;i>=0;i--) {
        const u=units[i];
        if (u.hp>0 && u.travel<length) continue;
        units.splice(i,1);
        dirty=true;
        if (u.hp<=0) {
          points+=u.loot*wave;
          money+=u.loot;
          debris.push({x:u.x,y:u.y,color:u.color,ttl:.32,loot:u.loot});
        } else {
          hp=Math.max(0,hp-u.harm);
          effect('hit');
          if (!hp) { end(false);return; }
        }
      }
      if (!units.length && !queue.length) {
        points+=wave*45;
        effect('boost');
        if (wave===12) { end(true);return; }
        money+=27+(has(3)?15:0);
        if (wave%3===0) {
          const candidates=perks.map((_,i)=>i).filter(i=>!has(i));
          while(draft.length<3) draft.push(...candidates.splice(Math.floor(Math.random()*candidates.length),1));
        }
        wave++;
        pulse=0;
        phase='build';
        towers.forEach(t=>{ if(t) t.cd=0; });
        checkpoint();
        dirty=true;
      }
      if (dirty) sync();
    }

    function circle(x,y,r,fill,border,width=2) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
      if (fill) { c.fillStyle=fill;c.fill(); }
      if (border) { c.lineWidth=width;c.strokeStyle=border;c.stroke(); }
    }
    function poly(x,y,sides,r,color,angle=0) {
      c.beginPath();
      for (let i=0;i<sides;i++) {
        const a=angle+i*Math.PI*2/sides;
        c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
      }
      c.closePath();c.fillStyle=color;c.fill();
    }
    function line(ax,ay,bx,by,color,width) {
      c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
    }
    function text(str,x,y,size,color) {
      c.font='700 '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.fillText(str,x,y);
    }
    function drawMap() {
      c.fillStyle='#0b1933';c.fillRect(0,0,480,480);
      c.lineJoin='round';
      for(let v=16;v<480;v+=32) {
        line(0,v,480,v,'#182c46',1);
        line(v,0,v,480,'#182c46',1);
      }
      c.beginPath();
      for (const [x,y] of route) c.lineTo(x,y);
      c.lineWidth=38;c.strokeStyle='#304867';c.stroke();
      c.lineWidth=34;c.strokeStyle='#203756';c.stroke();
      c.setLineDash([5,13]); c.lineDashOffset=-time*23;
      c.lineWidth=2;c.strokeStyle='#6394bb';c.stroke();
      c.setLineDash([]);
      for (const s of path) {
        c.save();c.translate(s.x+s.dx*44,s.y+s.dy*44); c.rotate(Math.atan2(s.dy,s.dx));
        line(-5,-6,2,0,'#9fc5e4',2);line(-5,6,2,0,'#9fc5e4',2);c.restore();
      }
      text('入口',32,22,14,'#ff8cab');
      text('核心',449,450,14,'#6bf8df');
      poly(452,411,6,22,'#16a29c');
      poly(452,411,6,16,'#0c404a');
      text(hp,452,411,17,'#aefff3');
      text('WAVE  '+String(wave).padStart(2,'0'),420,24,16,'#95bde7');
    }
    function drawPad([x,y],i) {
      const tower=towers[i];
      const color=tower?types[tower.type].color:'#6a90b5';
      if (selected===i) circle(x,y,25,null,'#edff9e',2.5);
      poly(x,y,6,22,'#14283f');
      circle(x,y,18,'#16304d',color,2);
      if (!tower) {
        text('+',x,y-1,24,i===selected?'#efffa5':'#a0c1de');
        return;
      }
      c.save();c.translate(x,y);c.rotate(tower.angle);
      if(tower.type==='ice') {
        for(let j=0;j<3;j++) { c.rotate(Math.PI/3); line(0,-13,0,13,color,4); }
        circle(0,0,5,'#e0f4ff');
      } else {
        const w=tower.type==='rapid'?3:10;
        if (w===3) line(0,-5,20,-5,color,w);
        line(0,w===3?4:0,22,w===3?4:0,color,w);
        poly(0,0,6,11,color);
        circle(0,0,6,'#163651');
      }
      c.restore();
      for(let j=0;j<tower.level;j++) circle(x+(j-(tower.level-1)/2)*8,y+16,3.5,'#fff6aa','#193354',1);
    }
    function drawUnit(u) {
      const {x,y,r,color}=u;
      if (u.chill>0) circle(x,y,r+3,'#7bbaff33','#8bd1ff');
      if (u.type==='boss') circle(x,y,r+3,null,'#ff8597');
      poly(x,y,{armor:6,normal:4,boss:8,rush:3}[u.type],r,u.hurt>0?'white':color,time*1.6);
      circle(x,y,r*.52,'#2a203a');
      if(u.type==='armor'||u.type==='boss') poly(x,y,4,r*.34,color);
      line(x-r,y-r-6,x+r,y-r-6,'#090f21',4);
      line(x-r,y-r-6,x-r+2*r*u.hp/u.maxHp,y-r-6,'#90f6a8',3);
    }
    function draw() {
      c.save();
      drawMap();
      const t=towers[selected], [sx,sy]=pads[selected];
      if(t) circle(sx,sy,range(t),types[t.type].color+'10',types[t.type].color+'66',1);
      pads.forEach(drawPad);
      units.forEach(drawUnit);
      for(const s of shots) {
        c.globalAlpha=Math.min(1,s.ttl*10);
        line(s.from.x,s.from.y,s.x,s.y,s.color,3);
        if (s.radius) circle(s.x,s.y,s.radius*(1-s.ttl*5),s.color+'22',s.color);
      }
      for(const d of debris) {
        c.globalAlpha=Math.min(1,d.ttl*6);
        for(let j=0;j<7;j++) {
          const r=32-85*d.ttl;
          circle(d.x+r*Math.cos(j*2),d.y+r*Math.sin(j*2),2.4,d.color);
        }
        text('+'+d.loot,d.x,d.y-30+55*d.ttl,15,'#ffe48c');
      }
      if (flash>0) {
        c.globalAlpha=flash;
        c.fillStyle='#92e3ff';c.fillRect(0,0,480,480);
      }
      c.restore();
    }
    sync();
    return {update:dt=>advance(dt*speed),draw,point,key,resume};
  }
  return {
    title:'守住最后的核心',create,
    rules:'点地图上的＋建塔，再迎战 12 波敌人。每 3 波选一次强化。精英首领会扣 5 点耐久。',
    help:'冰棱减速，榴弹克制重甲。空格开波或释放冰冻脉冲。每波开始前自动存档。'
  };
})();
