const byId = id => document.getElementById(id);
const form = byId('params');
const cursor = byId('tick');
const path = (id, d) => byId(id).setAttribute('d', d);
function dot(id, x, y) {
  byId(id).setAttribute('cx', x);
  byId(id).setAttribute('cy', y);
}
const mode = byId('mode');
const examples = {
  ccw: 'CCW 20 20 0 20',
  cw: 'CW 20 20 0 20',
  blend: 'L 40 0\nCCW 60 20 40 20\nL 60 60',
  corner: 'L 40 0\nL 40 40'
};
mode.onchange = () => {
  const single = mode.value === 'line';
  byId('editor').hidden = single;
  for (const input of Array.from(form.querySelectorAll('input')).slice(0,2)) {
    input.disabled = !single;
    input.parentElement.hidden = !single;
  }
  byId('commands').value = examples[mode.value] || '';
  if (form.reportValidity()) replan();
  else form.oninput();
};

// Split arcs into two SVG arcs so full circles also have distinct endpoints.
function drawGeometry(segments) {
  const points = [{x:0,y:0}];
  if (byId('training').checked) points.push({x:4,y:6});
  for (const seg of segments) {
    const n = seg.radius ? 128 : 1;
    for (let i=1;i<=n;i++) points.push(seg.at(i/n));
  }
  const xs = points.map(p=>p.x), ys = points.map(p=>p.y);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  const scale = Math.min(310/(xmax-xmin),144/(ymax-ymin));
  const ox = 200-(xmin+xmax)*scale/2, oy = 110+(ymin+ymax)*scale/2;
  const xy = p => [ox+p.x*scale,oy-p.y*scale];
  path('axes', 'M20 ' + oy + 'H380M' + ox + ' 28V200');
  byId('xlabel').setAttribute('y', oy - 5);
  byId('ylabel').setAttribute('x', ox - 5);
  let d = 'M' + ox + ' ' + oy;
  for (const seg of segments) {
    if (seg.radius) {
      const r = seg.radius*scale;
      const arc = 'A'+r+' '+r+' 0 0 '+(seg.kind==='CW'?1:0)+' ';
      d += arc + xy(seg.at(0.5)) + arc + xy(seg);
    } else d += 'L' + xy(seg);
  }
  path('target',d);
  path('travel',d);
  return xy;
}

function replan() {
  motionPanel.clear();
  const [x, y, feed, a, period] = Array.from(form.querySelectorAll('input'), input => input.valueAsNumber);
  let plan;
  try {
    const commands = mode.value === 'line' ? [{kind:'L',x,y}] : parsePath(byId('commands').value);
    plan = planPath(commands,feed,a,period,byId('join').value === 'stop');
  } catch (error) {
    byId('summary').textContent = error.message;
    byId('result').hidden = true;
    return;
  }
  byId('result').hidden = false;
  const {length, peak, duration, ticks, groups} = plan;
  const last = ticks * period;
  byId('summary').textContent = (groups.length > 1 ? '中途停车 ' + (groups.length-1) + ' 次' : groups[0].cruise > 0 ? '梯形' : '三角形') + ' · 行程 ' + length.toFixed(2) +
    ' mm · 峰值 ' + peak.toFixed(2) + ' mm/s · 理论到达 ' + (duration * 1000).toFixed(2) + ' ms · 首次采到终点 ' + last + ' ms';
  const xy = drawGeometry(plan.segments);
  const timeX = ms => 24 + 356 * ms / last;
  path('profile','M'+plan.profile.map(([t,v])=>[timeX(t*1000),184-136*v/peak]).join('L')+'H380');
  cursor.max = ticks;
  function show(i) {
    cursor.value = i;
    const s = plan.sample(i);
    byId('values').textContent = '段 ' + (s.index+1) + '/' + plan.segments.length + ' ' + plan.segments[s.index].kind + ' · 第 ' + i + ' / ' + ticks + ' 拍 · ' + s.ms + ' ms · ' + s.phase + ' · ' + s.speed.toFixed(2) +
      ' mm/s\n位置 (X, Y) = (' + s.x.toFixed(3) + ', ' + s.y.toFixed(3) + ') mm\n分速度 (Vx, Vy) = (' + s.vx.toFixed(2) + ', ' + s.vy.toFixed(2) + ') mm/s';
    byId('travel').setAttribute('stroke-dasharray', (s.distance/length)+' 2');
    dot('point', ...xy(s));
    path('marker', 'M' + timeX(s.ms) + ' 40V184');
    dot('speed', timeX(s.ms), 184 - 136 * s.speed / peak);
    byId('back').disabled = cursor.disabled || i === 0;
    byId('next').disabled = cursor.disabled || i === ticks;
  }
  cursor.oninput = () => show(cursor.valueAsNumber);
  byId('start').onclick = () => show(0);
  byId('end').onclick = () => show(ticks);
  byId('back').onclick = () => show(cursor.valueAsNumber - 1);
  byId('next').onclick = () => show(cursor.valueAsNumber + 1);
  show(0);
  motionPanel.bind(plan,period,show,xy);
}
byId('training').onchange = () => {
  byId('interlocks').hidden = !byId('training').checked;
  if (form.reportValidity()) replan();
  else form.oninput();
};
form.oninput = () => {
  motionPanel.clear();
  byId('result').hidden = true;
  byId('summary').textContent = '参数已变更，请重新规划。';
};
form.onsubmit = event => { event.preventDefault(); replan(); };
replan();
