// Each 10 ms scan applies proportional position correction, limited to 80 mm/s per axis.
function newServoPair() {
  return {x:0,y:0,dx:0,dy:0,overX:0,overY:0,stable:0,waiting:0,fault:''};
}

function advanceServos(prev, point, done, jam) {
  if (prev.fault) return prev;
  const step = error => Math.max(-0.8,Math.min(0.8,0.35*error));
  const x = prev.x + (jam==='X' ? 0 : step(point.x-prev.x));
  const y = prev.y + (jam==='Y' ? 0 : step(point.y-prev.y));
  const dx = point.x-x, dy = point.y-y;
  const overX = Math.abs(dx)>2 ? prev.overX+1 : 0;
  const overY = Math.abs(dy)>2 ? prev.overY+1 : 0;
  const stable = done && Math.max(Math.abs(dx),Math.abs(dy))<=0.02 ? Math.min(3,prev.stable+1) : 0;
  const waiting = done && stable<3 ? prev.waiting+1 : 0;
  let fault = '';
  if (overX>=3 || overY>=3) {
    fault = (overX>=3 ? 'X' : '') + (overY>=3 ? 'Y' : '') + ' 轴跟随误差超限';
  } else if (waiting>=100) {
    fault = '双轴到位超时';
  }
  return {x,y,dx,dy,overX,overY,stable,waiting,fault};
}

function checkTravel(plan) {
  for (const [i,seg] of plan.segments.entries()) {
    for (const p of [seg,...(seg.extrema || [])]) {
      for (const axis of ['x','y']) {
        if (Math.abs(p[axis])>90+1e-9) {
          return '第 '+(i+1)+' 段 '+axis.toUpperCase()+(p[axis]>0?'+':'−')+' 软限位越界';
        }
      }
    }
  }
  return '';
}

// One isolated ST session per compiled trajectory. Operation 20 samples and scans once.
function createPathMotion(wasm, source, plan, period, training=false) {
  if (period !== 10 || plan.ticks > 32767) {
    throw new RangeError('ST 扫描周期固定为 10 ms，轨迹最多 32767 拍。请修改参数并重新规划。');
  }
  const core = new WebAssembly.Instance(wasm, {}).exports;
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  function dispatch(op, payload) {
    core.plc_input_clear();
    for (const b of encoder.encode(payload)) core.plc_input_byte(b);
    core.plc_dispatch(op);
    const bytes = new Uint8Array(core.memory.buffer,core.plc_result_ptr(),core.plc_result_len());
    const result = JSON.parse(decoder.decode(bytes));
    if (!result.ok) throw Error(result.error.code + ' · ' + result.error.message);
    return result.state;
  }
  dispatch(0,source);
  const softLimit = training ? checkTravel(plan) : '';
  let feedback = newServoPair();
  if (training) Object.assign(feedback,{x:4,y:6});
  let homed = !training, homing = false, stalled = 0, idle = true;
  let stalledAxis = '';
  function trip(reason) {
    feedback = {...feedback,fault:reason};
    homed = homing = false;
  }
  return ({start=false,abort=false,reset=false,jam='none',home=false,estop=false,limit=''}={}) => {
    let homeComplete = false;
    const blocked = training && (estop || !!limit);
    const accepted = reset && jam==='none' && !blocked;
    if (blocked) {
      trip(estop ? '模拟急停' : limit+' 硬限位触发');
    } else if (accepted) {
      const {x,y} = feedback;
      feedback = newServoPair();
      if (training) Object.assign(feedback,{x,y});
      homed = !training;
      homing = false;
      stalled = 0;
    } else if (training && !feedback.fault) {
      if (home && idle && !homed && !homing && !abort) homing = true;
      if (homing && abort) trip('回零中止');
      if (homing) {
        const seek = (v,axis) => jam===axis ? v : Math.abs(v)<=0.2+1e-10 ? 0 : v-Math.sign(v)*0.2;
        const x = seek(feedback.x,'X'), y = seek(feedback.y,'Y');
        feedback = {...feedback,x,y};
        const stuck = (jam==='X' && x!==0) || (jam==='Y' && y!==0);
        stalled = stuck ? (stalledAxis===jam ? stalled+1 : 1) : 0;
        stalledAxis = jam;
        if (stalled>=20) trip(jam+' 轴回零停滞');
        else if (x===0 && y===0) {
          homing = false;
          homeComplete = true;
        }
      } else if (start && homed && idle && softLimit) trip(softLimit);
    }
    // Consume start edges during the final homing scan too.
    const state = dispatch(20,['xStart='+Number(start),'xAbort='+Number(abort),
      'xHomed='+Number(homed),
      'xReset='+Number(accepted),'iLastTick='+plan.ticks,
      'xAxisFault='+Number(!!feedback.fault),'xInPosition='+Number(feedback.stable===3)].join('\n'));
    const vars = Object.fromEntries(state.variables.map(v=>[v.name.toLowerCase(),v.value]));
    const {itick:tick,xbusy:busy,xdone:done,xaborted:aborted,xerror:error} = vars;
    const verified = vars.xverified;
    if (![busy,done,aborted,error,verified].every(v=>typeof v==='boolean') || !Number.isInteger(tick)) {
      throw Error('程序需提供 iTick 和 xBusy、xDone、xAborted、xError、xVerified 输出');
    }
    if (tick<0 || tick>plan.ticks || (done && tick!==plan.ticks)) throw Error('ST 拍号越界或提前报告到位');
    if (verified && (!done || feedback.stable!==3 || feedback.fault)) throw Error('ST 提前确认双轴到位');
    const point = plan.sample(tick);
    if (training && !homed && (busy || done)) {
      throw Error(feedback.fault ? feedback.fault+'，应撤销 xBusy、xDone 并置位 xError' : '未回零时禁止运行轨迹');
    }
    if (!error && !aborted && (busy || done)) feedback = advanceServos(feedback,point,done,jam);
    if (training && feedback.fault) homed = false;
    if (homeComplete) homed = true;
    idle = !busy && !done && !error && !aborted && !homing;
    return {tick,busy,done,aborted,error,verified,point,feedback,homed,homing};
  };
}
if (typeof module !== 'undefined') module.exports = {createPathMotion,advanceServos,newServoPair};
