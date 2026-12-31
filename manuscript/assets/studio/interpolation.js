// Absolute XY coordinates in mm. Tangents point in the direction of travel.
function parsePath(source) {
  return source.trim().split(/\r?\n/).map((line, i) => {
    const [kind, ...fields] = line.trim().toUpperCase().split(/\s+/);
    const count = {L:2, CW:4, CCW:4}[kind];
    if (fields.length !== count || fields.some(v => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v))) {
      throw new RangeError('第 ' + (i+1) + ' 行应为 L X Y 或 CW / CCW X Y 圆心X 圆心Y');
    }
    const [x,y,cx,cy] = fields.map(Number);
    return {kind,x,y,cx,cy};
  });
}

function segment(x0, y0, {kind,x,y,cx,cy}, index) {
  const fail = msg => { throw new RangeError('第 ' + (index+1) + ' 段' + msg); };
  const coords = kind === 'L' ? [x,y] : [x,y,cx,cy];
  if (coords.some(n => !Number.isFinite(n) || Math.abs(n)>10000)) fail('坐标应在 ±10000 mm 内');
  if (kind === 'L') {
    const dx = x-x0, dy = y-y0, length = Math.hypot(dx,dy);
    if (length < 0.01-1e-12) fail('直线长度至少 0.01 mm');
    return {kind,x,y,length, at: f => ({x:x0+dx*f,y:y0+dy*f,tx:dx/length,ty:dy/length})};
  }
  if (kind !== 'CW' && kind !== 'CCW') fail('类型无效');
  const radius = Math.hypot(x0-cx,y0-cy);
  if (radius < 0.01-1e-12) fail('半径至少 0.01 mm');
  if (Math.abs(Math.hypot(x-cx,y-cy)-radius)>1e-8) fail('起点与终点到圆心的距离不同');
  const start = Math.atan2(y0-cy,x0-cx);
  const sign = kind === 'CW' ? -1 : 1;
  let sweep = Math.atan2(y-cy,x-cx)-start;
  if (sweep*sign <= 0) sweep += sign*2*Math.PI;
  const length = radius*Math.abs(sweep);
  if (length < 0.01-1e-12) fail('弧长至少 0.01 mm');
  function at(f) {
    const angle = start + sweep*f;
    const c = Math.cos(angle), s = Math.sin(angle);
    return {x:cx+radius*c, y:cy+radius*s, tx:-sign*s, ty:sign*c};
  }
  // Endpoints alone miss an arc that leaves the travel envelope and returns.
  const extrema = [];
  for (let k=-6;k<=6;k++) {
    const f = (k*Math.PI/2-start)/sweep;
    if (f>0 && f<1) extrema.push(at(f));
  }
  return {kind,x,y,length,radius,at,extrema};
}

// Merge tangent segments before timing. A sharp corner requires zero speed.
function planPath(commands, feed, acceleration, periodMs, stopEach=false) {
  if (![feed,acceleration,periodMs].every(Number.isFinite) || feed<1 || feed>1000 ||
      acceleration<1 || acceleration>10000 || !Number.isInteger(periodMs) ||
      periodMs<1 || periodMs>1000) throw new RangeError('参数超出实验范围');
  if (!commands.length || commands.length>32) throw new RangeError('请输入 1～32 段轨迹');
  const segments = [], groups = [];
  let length = 0, previous;
  commands.forEach((cmd,i) => {
    const seg = segment(previous?.x ?? 0, previous?.y ?? 0, cmd,i);
    const end = previous?.at(1), start = seg.at(0);
    if (!end || stopEach || Math.hypot(end.tx-start.tx,end.ty-start.ty)>1e-9) {
      groups.push({offset:length,length:0,segments:[]});
    }
    const group = groups.at(-1);
    seg.offset = group.length;
    group.segments.push(seg);
    group.length += seg.length;
    length += seg.length;
    segments.push(seg);
    previous = seg;
  });
  let duration = 0, peak = 0;
  const profile = [[0,0]];
  for (const g of groups) {
    g.start = duration;
    g.peak = Math.min(feed,Math.sqrt(acceleration*g.length));
    peak = Math.max(peak,g.peak);
    g.ramp = g.peak/acceleration;
    g.cruise = g.peak < feed ? 0 : Math.max(0,g.length/g.peak-g.ramp);
    duration += 2*g.ramp + g.cruise;
    g.end = duration;
    profile.push([g.start+g.ramp,g.peak],[g.end-g.ramp,g.peak],[g.end,0]);
  }
  const ticks = Math.ceil(duration*1000/periodMs-1e-10);
  function sample(tick) {
    if (!Number.isInteger(tick) || tick<0 || tick>ticks) throw new RangeError('无效拍号');
    const ms = tick*periodMs;
    if (tick === ticks) return {ms,x:previous.x,y:previous.y,vx:0,vy:0,speed:0,phase:'到位',distance:length,index:segments.length-1};
    const g = groups.find(group => ms/1000 < group.end) || groups.at(-1);
    const t = ms/1000-g.start;
    let distance, speed, phase;
    if (t < g.ramp) {
      phase = t === 0 && tick ? '段间停车' : '加速';
      speed = acceleration*t;
      distance = speed*t/2;
    } else if (t < g.ramp+g.cruise) {
      phase = '匀速';
      speed = g.peak;
      distance = speed*(t-g.ramp/2);
    } else {
      phase = '减速';
      const left = Math.max(0,g.end-ms/1000);
      speed = acceleration*left;
      distance = g.length-speed*left/2;
    }
    const seg = g.segments.find(s => distance<s.offset+s.length) || g.segments.at(-1);
    const p = seg.at((distance-seg.offset)/seg.length);
    return {ms,x:p.x,y:p.y,vx:p.tx*speed,vy:p.ty*speed,speed,phase,
      distance:g.offset+distance,index:segments.indexOf(seg)};
  }
  return {length,peak,duration,ticks,profile,segments,groups,sample};
}

function planLine(x,y,feed,acceleration,periodMs) {
  const plan = planPath([{kind:'L',x,y}],feed,acceleration,periodMs);
  function sample(tick) {
    const {index,distance,...state} = plan.sample(tick);
    return state;
  }
  return {...plan,cruise:plan.groups[0].cruise,sample};
}

if (typeof module !== 'undefined') module.exports = {planLine,planPath,parsePath};
