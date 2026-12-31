/* Rust owns all motion, sensing and faults. This module reads snapshots. */
(function(root){
'use strict';
const parameters={
 photoMm:{id:'sensor-photo-mm',label:'光电位置 mm',value:500,min:400,max:600,sensing:true},
 proximityMm:{id:'sensor-proximity-mm',label:'接近位置 mm',value:600,min:500,max:700,sensing:true},
 hysteresisTenths:{id:'sensor-hysteresis-tenths',label:'释放迟滞 ×0.1 mm',value:0,min:0,max:200,sensing:true},
 bounceMs:{id:'sensor-bounce-ms',label:'边沿抖动 ms',value:0,min:0,max:100,sensing:true},
 falsePerMille:{id:'sensor-false-per-mille',label:'误触发概率 ‰',value:0,min:0,max:1000,sensing:true},
 missPerMille:{id:'sensor-miss-per-mille',label:'漏检概率 ‰',value:0,min:0,max:1000,sensing:true},
 windowMs:{id:'sensor-window-ms',label:'干扰窗口 ms',value:10,min:1,max:1000,sensing:true},
 noiseSeed:{id:'sensor-seed',label:'干扰种子',value:1,min:1,max:1000000,sensing:true},
 motorEnabled:{id:'motor-enabled',label:'启用输送带负载模型',value:false,motor:true},
 massKg:{id:'motor-mass-kg',label:'等效质量 kg',value:20,min:1,max:10000,motor:true},
 radiusMm:{id:'motor-radius-mm',label:'滚筒半径 mm',value:50,min:1,max:1000,motor:true},
 frictionN:{id:'motor-friction-n',label:'运行阻力 N',value:5,min:0,max:10000,motor:true},
 staticN:{id:'motor-static-n',label:'启动阻力 N',value:8,min:0,max:10000,motor:true},
 ratedMnm:{id:'motor-rated-mnm',label:'额定转矩 mN·m',value:600,min:1,max:1000000,motor:true},
 peakMnm:{id:'motor-peak-mnm',label:'峰值转矩 mN·m',value:1000,min:1,max:1000000,motor:true},
 tripMs:{id:'motor-trip-ms',label:'过载延时 ms',value:1000,min:1,max:60000,motor:true},
 targetSpeed:{id:'target-speed',label:'速度 mm/s（机械臂 °/s）',value:200,min:0,max:2000},
 acceleration:{id:'acceleration',label:'加速度 mm/s²（机械臂 °/s²）',value:500,min:1,max:100000},
 deceleration:{id:'deceleration',label:'减速度 mm/s²（机械臂 °/s²）',value:500,min:1,max:100000},
 sensorResponse:{id:'sensor-response',label:'光电 / 接近响应 ms',value:2,min:0,max:1000},
 inputFilter:{id:'input-filter',label:'光电 / 接近输入滤波 ms',value:3,min:0,max:1000},
 stroke:{id:'stroke',label:'气缸 / 伺服行程 mm',value:100,min:1,max:2000},
 pressureKpa:{id:'pressure-kpa',label:'供气表压 kPa',value:600,min:0,max:1000,pneumatic:true},
 boreMm:{id:'bore-mm',label:'缸径 mm',value:32,min:2,max:250,pneumatic:true},
 rodMm:{id:'rod-mm',label:'杆径 mm',value:12,min:1,max:249,pneumatic:true},
 resistanceN:{id:'resistance-n',label:'双向阻力 N',value:0,min:0,max:50000,pneumatic:true},
 extendFlow:{id:'extend-flow',label:'伸出流量 %',value:100,min:0,max:100,pneumatic:true},
 retractFlow:{id:'retract-flow',label:'回缩流量 %',value:100,min:0,max:100,pneumatic:true},
 parcelLength:{id:'parcel-length',label:'物料长度 mm',value:60,min:1,max:200},
 stepsPerRev:{id:'steps-per-rev',label:'步进整步 / 转',value:200,min:1,max:10000},
 microsteps:{id:'microsteps',label:'步进细分数',value:16,min:1,max:256},
 metalTarget:{id:'metal-target',label:'物料带金属靶标',value:true}
};
function normalized(data){
 if(data!==undefined&&(!data||typeof data!=='object'||Array.isArray(data)))throw new Error('设备参数格式错误');
 const result={};
 for(const [key,spec]of Object.entries(parameters)){
  const value=data?.[key]??spec.value;
  if(typeof spec.value==='boolean'?typeof value!=='boolean':!Number.isInteger(value)||value<spec.min||value>spec.max)throw new Error(spec.label+' 超出范围');
  result[key]=value;
 }
 if(result.rodMm>=result.boreMm)throw new Error('气缸杆径必须小于缸径');
 if(result.staticN<result.frictionN)throw new Error('启动阻力不能小于运行阻力');
 if(result.peakMnm<result.ratedMnm)throw new Error('峰值转矩不能小于额定转矩');
 return result;
}
const lessons={
 servo:{title:'伺服定位与到位',chapter:'ch13',plant:'servo',settings:{targetSpeed:50},guide:'使能伺服，修改 iTarget（0.1 mm，800 = 80 mm）。观察加减速、编码器位置与到位。卡住超过 1 s 触发跟随报警；清除卡住后用 xReset 复位。',source:[
 'PROGRAM ServoPosition','VAR_INPUT','  xEnable : BOOL;','  xReset : BOOL;','// 单位是 0.1 mm，800 表示 80 mm。','  iTarget : INT := 800;','  xAxisReady : BOOL;','// 目标写入后先观察实际位置，进入容差范围才会到位。','  xInPosition : BOOL;','  xAxisFault : BOOL;','  iActualPosition : INT;','  xProximity : BOOL;','END_VAR','VAR_OUTPUT','  xAxisEnable : BOOL;','  xAxisReset : BOOL;','  iTargetPosition : INT;','END_VAR','xAxisEnable := xEnable;','xAxisReset := xReset;','// 刷新时送出目标，下一次采样才读到新的位置反馈。','iTargetPosition := iTarget;','END_PROGRAM'].join('\n')},
 stepper:{title:'步进脉冲与丢步',chapter:'ch13',plant:'stepper',guide:'使能就绪后，每次把 xPulse 从 0 改到 1 并完成扫描，产生一个 STEP 上升沿；保持 1 不重复走步。xForward 改变方向。卡住时命令脉冲累计，实际转角不变；恢复不会自动补步。默认 200 整步 × 16 细分 / 转。',source:[
 'PROGRAM StepDirection','VAR_INPUT','  xEnable : BOOL;','  xPulse : BOOL;','  xForward : BOOL := TRUE;','  xAxisReady : BOOL;','  iActualPosition : INT;','  xProximity : BOOL;','END_VAR','VAR_OUTPUT','  xStepEnable : BOOL;','  xStep : BOOL;','  xDirection : BOOL;','END_VAR','// 等轴就绪再发脉冲，过早发送可能丢步。','xStepEnable := xEnable;','// 只有 0 变 1 才走一步。再走一步前，先让 0 刷新一次。','xStep := xPulse;','// 改变方向本身不会产生脉冲。','xDirection := xForward;','END_PROGRAM'].join('\n')},
 arm:{title:'六轴机械臂与夹爪',chapter:'ch13',plant:'arm',settings:{targetSpeed:30,acceleration:90,deceleration:90},guide:'使能后六个关节分别前往目标角度（0.1°）。修改 iJ1…iJ6，用 xCloseGrip 控制夹爪。越过关节限位会报警；修正目标并用 xReset 复位。末端坐标由实际关节角正向运动学计算。',source:[
 'PROGRAM SixAxisArm','VAR_INPUT','  xEnable : BOOL;','  xReset : BOOL;','  xCloseGrip : BOOL;','// 六个关节都用 0.1°，300 表示正向 30°。','  iJ1 : INT := 300;','  iJ2 : INT := -350;','  iJ3 : INT := 650;','  iJ4 : INT;','  iJ5 : INT := -300;','  iJ6 : INT;','  xAxisReady : BOOL;','// 目标写入后先观察实际位置，进入容差范围才会到位。','  xInPosition : BOOL;','  xAxisFault : BOOL;','  xGripperClosed : BOOL;','// 对照目标与实际角度，观察关节逐渐靠近目标。','  iActualJoint1 : INT;','  iActualJoint2 : INT;','  iActualJoint3 : INT;','  iActualJoint4 : INT;','  iActualJoint5 : INT;','  iActualJoint6 : INT;','END_VAR','VAR_OUTPUT','  xAxisEnable : BOOL;','  xAxisReset : BOOL;','  xGrip : BOOL;','  iJoint1 : INT;','  iJoint2 : INT;','  iJoint3 : INT;','  iJoint4 : INT;','  iJoint5 : INT;','  iJoint6 : INT;','END_VAR','xAxisEnable := xEnable;','xAxisReset := xReset;','// 这是夹爪命令，闭合结果要看 xGripperClosed。','xGrip := xCloseGrip;','// 本例直接下发六轴目标。越限后先修正目标再复位。','iJoint1 := iJ1;','iJoint2 := iJ2;','iJoint3 := iJ3;','iJoint4 := iJ4;','iJoint5 := iJ5;','iJoint6 := iJ6;','END_PROGRAM'].join('\n')},
 sensors:{title:'光电与接近开关',chapter:'ch03',plant:'conveyor',guide:'开启输送带，比较 500 mm 处光电与 600 mm 处电感接近开关。去掉金属靶标再重置应用参数：光电仍有遮挡，接近开关不动作。监视几何遮挡 → 传感器响应 → 输入滤波 → PLC 采样。',source:[
 'PROGRAM SensorLab','VAR_INPUT','  xEnable : BOOL;','// 输入模块滤波后的电平，短遮挡可能在采样前结束。','  xPhotoBlocked : BOOL;','// 两次采样间有上升沿就为真，多个沿也只显示一个真值。','  xPhotoPulse : BOOL;','// 滤波前逐沿计数，32767 后回到 0，干扰也可能被计入。','  iPhotoCount : INT;','  xProximity : BOOL;','  xFeedback : BOOL;','END_VAR','VAR_OUTPUT','  xMotor : BOOL;','  xPhotoLamp : BOOL;','  xMetalLamp : BOOL;','END_VAR','xMotor := xEnable;','// 比较灯和脉冲捕获值，试着把扫描周期调长。','xPhotoLamp := xPhotoBlocked;','// 去掉金属靶标后，光电仍能检测物料，接近开关不能。','xMetalLamp := xProximity;','END_PROGRAM'].join('\n')},
 pto:{title:'高速脉冲定位与计数',chapter:'ch13',plant:'stepper',guide:'打开 xEnable 和 xStart，连续运行约 1 秒。观察频率曲线和 iHscCount。默认 1600 脉冲转半圈。关闭 xStart 扫描一次，再切换 xForward 并重新启动。试着注入卡住，对比发完和到位。',source:`PROGRAM PulsePosition
VAR_INPUT
    xEnable, xStart, xStop, xZero : BOOL;
    xForward : BOOL := TRUE;
    iDistance : INT := 1600;
    iFrequency : INT := 4000;
    iAccel, iDecel : INT := 20000;
    // 设备反馈，每次采样更新一次。
    xAxisReady, xPtoBusy, xPtoDone, xPtoError : BOOL;
    xInPosition, xHscOverflow : BOOL;
    iActualHz, iPtoSent, iHscCount : INT;
END_VAR
VAR_OUTPUT
    xStepEnable, xDirection, xPtoStart, xPtoStop, xHscReset : BOOL;
    iPtoSteps, iPtoHz, iPtoAccel, iPtoDecel : INT;
    xVerified : BOOL;
END_VAR

// 启动上升沿锁存本次相对位移、方向和频率参数。
xStepEnable := xEnable;
xDirection := xForward;
xPtoStart := xStart;
xPtoStop := xStop;
xHscReset := xZero;
iPtoSteps := iDistance;
iPtoHz := iFrequency;
iPtoAccel := iAccel;
iPtoDecel := iDecel;
// 命令脉冲已发完，还要核对模拟轴的位置。
xVerified := xPtoDone AND xInPosition;
END_PROGRAM`}
};
const names={line:'自动分拣线 · 输送带与推杆',none:'手动输入',conveyor:'输送带 + 光电 / 接近',cylinder:'单电控气缸',servo:'伺服定位轴',stepper:'步进电机 · STEP / DIR',arm:'六轴机械臂 + 夹爪'};
const bindings={
 none:'选择设备后，约定名称的程序输入与输出自动绑定虚拟端子。',
 line:'xMotor 送料，xStopped 确认停稳，xExtend 推料。iSorted 为设备累计移出数。',
 conveyor:'输出 xForward / xMotor / xRun → 正转，xReverse → 反转；输入 xFeedback、xPhotoBlocked、xPhotoPulse、iPhotoCount、xProximity。双命令同时得电时电气互锁阻止驱动。',
 cylinder:'输出 xExtend → 单电控阀；输入 xExtended、xRetracted、xProximity。失电回缩；行程与动作时间可调。',
 servo:'输出 xAxisEnable、xAxisReset、iTargetPosition（0.1 mm）；输入 xAxisReady、xInPosition、xAxisFault、iActualPosition（0.1 mm）和两端限位。',
 stepper:'输出 xStepEnable、xStep（上升沿）、xDirection（1 正向）；输入 xAxisReady、iActualPosition（0.1°）、xProximity（零位）。实际角度为仿真测量，开环驱动器本身没有编码器反馈。',
 arm:'输出 xAxisEnable、xAxisReset、iJoint1…6（0.1°）、xGrip；输入 xAxisReady、xInPosition、xAxisFault、iActualJoint1…6、xGripperClosed。关节限位 ±180/90/135/180/120/180°。'
};
function mount(){
 const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
 const el=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
 const svg=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 for(const [value,label]of Object.entries(names))if(!$('plant').querySelector('option[value="'+value+'"]'))$('plant').add(new Option(label,value));
 Object.entries(lessons).forEach(([id,lesson],i)=>$('lesson').add(new Option('0'+(i+5)+' '+lesson.title,id)));
 const params=el('div',undefined,{class:'equipment-parameters'});
 const air=el('details'),airGrid=el('div',undefined,{class:'equipment-parameters'});
 air.append(el('summary','气缸供气、负载与节流'),airGrid);
 const driveSettings=el('details'),motorGrid=el('div',undefined,{class:'equipment-parameters'});
 driveSettings.append(el('summary','输送带惯量、摩擦与过载保护'),motorGrid);
 const sensing=el('details'),sensorGrid=el('div',undefined,{class:'equipment-parameters'});
 sensing.append(el('summary','开关位置、迟滞与干扰'),sensorGrid,el('p','两路开关独立判定，每个虚拟时间窗口抽样一次。概率设为 0 关闭随机干扰。',{class:'hint'}));
 for(const spec of Object.values(parameters)){
  const label=el('label',spec.label),input=el('input',undefined,{id:spec.id,type:typeof spec.value==='boolean'?'checkbox':'number'});
  if(input.type==='checkbox'){input.checked=spec.value;label.className='check';}else{input.value=spec.value;input.min=spec.min;input.max=spec.max;input.step='1';input.required=true;}
  const grid=spec.sensing?sensorGrid:spec.pneumatic?airGrid:spec.motor?motorGrid:params;
  label.append(input);grid.append(label);
 }
 $('configure').before(params,sensing,air,driveSettings);
 const failure=el('label','接触器 / 驱动器失效',{class:'check'});failure.append(el('input',undefined,{id:'drive-failure',type:'checkbox'}));$('sensor').parentElement.after(failure);
 const panel=el('div',undefined,{class:'equipment-status'}),status=el('p',undefined,{id:'equipment-state',role:'status'}),chain=el('dl',undefined,{id:'equipment-chain'}),binding=el('p',undefined,{id:'equipment-binding',class:'hint'}),detail=el('p',undefined,{id:'equipment-detail',class:'hint'});
 const notes=el('details',undefined,{class:'equipment-notes'});
 notes.append(el('summary','绑定与模型边界'),binding,detail,el('p','教学运动学模型 · 1 ms 固定步长。伺服 / 机械臂含速度斜坡、限位和受阻 1 s 报警；不计算转矩、碰撞、气压或厂商控制算法。步进按输出刷新后的 STEP 沿计步；10 ms 扫描时交替脉冲最高 50 Hz。',{class:'hint'}));
 panel.append(el('h3','机构与传感器 · 同一虚拟时刻'),status,chain,notes);
 document.querySelector('.plant-explanation').before(panel);
 const motor=svg('g',{id:'motor-scene',hidden:''});motor.append(svg('rect',{x:80,y:115,width:165,height:110,rx:14,fill:'url(#steel)',stroke:'#a6b7ce'}));
 for(let x=95;x<225;x+=18)motor.append(svg('line',{x1:x,x2:x,y1:125,y2:215,stroke:'#18283c','stroke-width':7}));
 motor.append(svg('circle',{cx:250,cy:170,r:60,fill:'#243952',stroke:'#90a4ba','stroke-width':8}));
 const rotor=svg('g',{id:'motor-rotor'});rotor.append(svg('path',{d:'M250 125V215M205 170H295',stroke:'#57dbb2','stroke-width':6}),svg('circle',{cx:250,cy:170,r:12,fill:'#f0b65b'}));motor.append(rotor);
 motor.append(svg('rect',{x:375,y:120,width:240,height:90,rx:8,fill:'url(#steel)',stroke:'#91a6c0'}),svg('path',{d:'M385 164H605M385 180H605',stroke:'#152439','stroke-width':5}),svg('rect',{id:'servo-carriage',x:390,y:140,width:45,height:55,rx:4,fill:'#f0b65b'}),svg('text',{id:'motor-title',x:90,y:270,class:'svg-label'}),svg('text',{id:'axis-position-label',x:375,y:245,class:'svg-label'}),svg('circle',{id:'home-switch',cx:385,cy:105,r:7}),svg('circle',{id:'end-switch',cx:605,cy:105,r:7}));
 const arm=svg('g',{id:'arm-scene',hidden:''});arm.append(svg('path',{d:'M80 300L350 210L625 300M155 325L425 235M225 345L495 255',fill:'none',stroke:'#40546c'}),svg('ellipse',{id:'arm-base',cx:350,cy:272,rx:46,ry:16,fill:'url(#steel)'}));
 const links=svg('g',{id:'arm-links'});arm.append(links,svg('path',{id:'arm-grip',fill:'none',stroke:'#f0b65b','stroke-width':5}),svg('text',{id:'arm-tool-label',x:80,y:370,class:'svg-label'}));$('scene').append(motor,arm);
 const photo=svg('g',{id:'photo-switch'}),beam=$('beam'),housing=beam.previousElementSibling;
 const bracket=housing.previousElementSibling;
 bracket.setAttribute('d','M-32 175V80H3');housing.setAttribute('x',-17);
 beam.setAttribute('d','M0 104V178');$('sensor-led').setAttribute('cx',9);
 photo.append(bracket,housing,beam,$('sensor-led'),svg('text',{x:-25,y:65,class:'svg-label'},'B1 光电'));
 const near=svg('g',{id:'proximity-switch'});
 near.append(svg('rect',{x:-9,y:239,width:18,height:25,rx:3,fill:'#38536d',stroke:'#9ab0c9'}),svg('circle',{id:'proximity-led',cx:0,cy:248,r:4}),svg('text',{x:-30,y:285,class:'svg-label'},'B2 接近'));
 const pusher=svg('g',{id:'line-pusher'});
 pusher.append(svg('rect',{x:-13,y:242,width:26,height:48,rx:5,fill:'url(#steel)'}),
  svg('rect',{id:'line-rod',x:-5,y:225,width:10,height:17,fill:'#94a3b8'}),
  svg('rect',{id:'line-head',x:-18,y:218,width:36,height:8,rx:2,fill:'#eaa745'}),
  svg('text',{id:'line-count',x:0,y:320,'text-anchor':'middle',class:'svg-label'}));
 $('conveyor').append(photo,near,pusher);
 const bit=v=>v?'1 · 有效':'0 · 无效';
 function read(){const result={};for(const [key,spec]of Object.entries(parameters)){const input=$(spec.id);if(!input.checkValidity())throw new Error(spec.label+' 超出范围');result[key]=input.type==='checkbox'?input.checked:Number(input.value);}return normalized(result);}
 function apply(data){for(const [key,value]of Object.entries(normalized(data))){const input=$(parameters[key].id);if(input.type==='checkbox')input.checked=value;else input.value=value;}}
 function render(state){
  const p=state.plant,kind=p.kind,lit='#57dbb2',off='#566175';
  for(const [id,show]of [['conveyor',['conveyor','line'].includes(kind)],['cylinder-scene',kind==='cylinder'],['motor-scene',['servo','stepper'].includes(kind)],['arm-scene',kind==='arm']])$(id).toggleAttribute('hidden',!show||!p.enabled);
  pusher.toggleAttribute('hidden',kind!=='line');
  if(kind==='line'){
   const rise=72*p.position/(p.stroke*10);
   pusher.setAttribute('transform','translate('+(58+p.photoMm/850*584)+' 0)');
   $('line-head').setAttribute('y',218-rise);
   $('line-rod').setAttribute('y',225-rise);
   $('line-rod').setAttribute('height',17+rise);
   $('line-count').textContent='Y1 推杆 · 已移出 '+p.sorted+' 件';
  }
  $('scene-empty').toggleAttribute('hidden',kind!=='none');
  $('plant-caption').textContent=p.enabled?names[kind]:'手动输入 · 设备未联动';
  $('command-led').style.fill=p.command||p.reverseCommand?lit:off;$('feedback-led').style.fill=p.feedback?lit:off;
  $('sensor-led').style.fill=p.sensorOutput?lit:off;$('proximity-led').style.fill=p.proximity?lit:off;$('beam').style.opacity=p.rawSensor?'.2':'.9';
  if(['conveyor','line'].includes(kind)){
   photo.setAttribute('transform','translate('+(58+p.photoMm/850*584)+' 0)');
   near.setAttribute('transform','translate('+(58+p.proximityMm/850*584)+' 0)');
   $('proximity-led').style.fill=p.proximityOutput?lit:off;
  }
  $('velocity').textContent=['cylinder','servo'].includes(kind)?(p.position/10).toFixed(1)+' mm':kind==='arm'?p.axes[0].velocity+' °/s':kind==='stepper'?(p.axes[0].position/10).toFixed(1)+'°':p.speed+' mm/s';
  $('parcels').replaceChildren(...p.parcels.map(position=>{const x=58+position/8500*584,width=p.parcelLength/850*584,g=svg('g',{'data-position':position});g.append(svg('rect',{x,y:137,width,height:44,rx:3,fill:'#c49960',stroke:'#f0c589'}),svg('path',{d:'M'+(x+width/2)+' 137V181M'+x+' 148H'+(x+width),stroke:'#85633c',fill:'none'}));if(p.metalTarget)g.append(svg('rect',{x:x+width*.3,y:158,width:Math.max(2,width*.4),height:15,fill:'#d3dde7'}));return g;}));
  $('rollers').setAttribute('data-travel',p.beltTravel);$('rollers').replaceChildren(...[85,615].map(x=>{const g=svg('g',{transform:'rotate('+(p.beltTravel/10/17*180/Math.PI)+' '+x+' 208)'});g.append(svg('circle',{cx:x,cy:208,r:17}),svg('path',{d:'M'+x+' 191V225M'+(x-17)+' 208H'+(x+17)}));return g;}));
  const extension=p.position/(p.stroke*10)*220;$('piston').setAttribute('width',Math.max(0,extension));$('piston-head').setAttribute('x',345+extension);
  $('motor-title').textContent=kind==='stepper'?'M2 · STEP / DIR 开环步进':'M2 · 编码器反馈伺服定位';
  const angle=kind==='stepper'?p.axes[0].position/10:p.position/(p.stroke*10)*720;$('motor-rotor').setAttribute('transform','rotate('+angle+' 250 170)');
  $('servo-carriage').toggleAttribute('hidden',kind==='stepper');$('servo-carriage').setAttribute('x',390+p.position/(p.stroke*10)*170);
  $('axis-position-label').textContent=kind==='stepper'?'实际 '+p.actualSteps+' / 命令 '+p.pulseCount+' 微步':(p.position/10).toFixed(1)+' / '+(p.axes[0].target/10).toFixed(1)+' mm';
  $('home-switch').style.fill=(kind==='stepper'?p.proximity:p.retracted)?lit:off;$('end-switch').style.fill=p.extended?lit:off;
  const raw=v=>[v[0]-v[1],-v[2]+(v[0]+v[1])*.35],bounds=p.joints.concat(p.toolFrame).map(raw);
  const minX=Math.min(...bounds.map(v=>v[0])),maxX=Math.max(...bounds.map(v=>v[0])),minY=Math.min(...bounds.map(v=>v[1])),maxY=Math.max(...bounds.map(v=>v[1]));
  const scale=Math.min(.13,500/Math.max(1,maxX-minX),215/Math.max(1,maxY-minY));
  const project=v=>{const a=raw(v);return[100+(500-(maxX-minX)*scale)/2+(a[0]-minX)*scale,115+(215-(maxY-minY)*scale)/2+(a[1]-minY)*scale];};
  const points=p.joints.map(project);links.replaceChildren();$('arm-base').setAttribute('cx',points[0][0]);$('arm-base').setAttribute('cy',points[0][1]+3);
  points.forEach((point,i)=>{if(i)links.append(svg('line',{x1:points[i-1][0],y1:points[i-1][1],x2:point[0],y2:point[1],stroke:i%2?'#e9a75a':'#b9c8d9','stroke-width':i<4?17:11,'stroke-linecap':'round'}));links.append(svg('circle',{cx:point[0],cy:point[1],r:i<4?11:8,fill:'#243952',stroke:lit,'stroke-width':3}));if(i)links.append(svg('text',{x:point[0]+12,y:point[1]-9,class:'svg-label'},'J'+i));});
  const end=points.at(-1),tx=project(p.toolFrame[1]),ty=project(p.toolFrame[2]),gap=p.gripperClosed?.2:.65;
  const finger=sign=>{const start=[end[0]+sign*gap*(ty[0]-end[0]),end[1]+sign*gap*(ty[1]-end[1])],tip=[start[0]+tx[0]-end[0],start[1]+tx[1]-end[1]];return'M'+start[0]+' '+start[1]+'L'+tip[0]+' '+tip[1];};
  $('arm-grip').setAttribute('d',finger(-1)+finger(1));
  const tool=p.joints.at(-1);$('arm-tool-label').textContent='TCP X '+(tool[0]/10).toFixed(1)+'  Y '+(tool[1]/10).toFixed(1)+'  Z '+(tool[2]/10).toFixed(1)+' mm';
  const moving=kind==='arm'?p.axes.some(a=>a.velocity!==0):kind==='stepper'?p.ptoHz>0:p.speed!==0;
  const extending=p.driveDirection!==0;
  const stalled=kind==='cylinder'&&p.stalled;
  const reason=stalled?(p.forceN<=p.resistanceN?'气缸出力不足 · 检查供气和阻力':'节流关闭 · 检查'+(extending?'伸出':'回缩')+'流量'):'';
  status.textContent=!p.enabled?'设备未联动':p.interlock?'双向命令冲突 · 电气互锁已阻止驱动':p.axisAlarm?'轴报警 · 修正目标 / 清除卡住后复位':p.driveFailure?'驱动器 / 接触器失效':p.jam?'机械受阻 / 物料卡住':reason?reason:moving?'机构运动中':p.feedback?'驱动已就绪 · 静止':'驱动未就绪 / 已释放';
  status.classList.toggle('equipment-alarm',stalled||p.interlock||p.axisAlarm||p.driveFailure||p.jam);binding.textContent=bindings[kind];
  const sample=name=>{const v=state.variables.find(v=>v.name===name);return v?bit(v.value):'未声明 / 未绑定';};let rows=[];
  if(['conveyor','line'].includes(kind)){
   const causes={stuck:'强制常通',miss:'漏检',false:'误触发',bounce:'抖动',hold:'迟滞保持'};
   const signal=(value,cause)=>bit(value)+(cause?' · '+causes[cause]:'');
   rows=[['驱动方向',p.driveDirection===1?'正转':p.driveDirection===-1?'反转':'释放'],['实际带速',p.speed+' mm/s'],
    ['光电几何遮挡',bit(p.rawSensor)],['光电检测',signal(p.photoDetected,p.photoCause)],['光电输出',bit(p.sensorOutput)],['模块滤波后',bit(p.sensor)],['PLC 输入映像',sample('xPhotoBlocked')],['光电累计上升沿',String(p.photoEdges)],
    ['金属靶进入检测区',bit(p.rawProximity)],['接近检测',signal(p.proximityDetected,p.proximityCause)],['接近开关输出',bit(p.proximityOutput)],['接近滤波后',bit(p.proximity)],['PLC 接近输入',sample('xProximity')]];
  }
  else if(kind==='cylinder')rows=[['阀线圈命令',bit(p.command)],['阀实际吸合',bit(p.driveDirection!==0)],['气缸位置',(p.position/10).toFixed(1)+' / '+p.stroke+' mm'],['供气表压',p.pressureKpa+' kPa'],[extending?'理论推力 / 阻力':'理论拉力 / 阻力',p.forceN.toFixed(1)+' / '+p.resistanceN+' N'],['活塞排量流量',Number(p.flowLpm.toPrecision(4))+' L/min'],['活塞速度',Number(p.speed.toFixed(3))+' mm/s'],['原位 / 到位',Number(p.retracted)+' / '+Number(p.extended)]];
  else if(kind==='servo')rows=[['驱动就绪',bit(p.feedback)],['目标 / 实际',(p.axes[0].target/10).toFixed(1)+' / '+(p.position/10).toFixed(1)+' mm'],['实际速度',p.speed+' mm/s'],['定位完成',bit(p.inPosition)],['跟随误差',((p.axes[0].target-p.position)/10).toFixed(1)+' mm'],['原位 / 到位',Number(p.retracted)+' / '+Number(p.extended)]];
  else if(kind==='stepper')rows=[['命令微步累计',p.pulseCount],['实际微步累计',p.actualSteps],['丢失微步',p.missedSteps],['实际角度',(p.axes[0].position/10).toFixed(1)+'°'],['零位接近开关',bit(p.proximity)]];
  else if(kind==='arm')rows=p.axes.map((a,i)=>['J'+(i+1)+' 实际 / 目标',(a.position/10).toFixed(1)+' / '+(a.target/10).toFixed(1)+'°']).concat([['全部到位',bit(p.inPosition)],['夹爪闭合',bit(p.gripperClosed)]]);
  if(kind==='stepper'&&state.variables.some(v=>v.scope==='output'&&v.name.toLowerCase()==='xptostart')){
   binding.textContent='PTO · 启动上升沿锁存方向、脉冲数、频率和加减速度。HSC 按模拟轴实际微步正反计数，xZero 上升沿清零。';
   rows.unshift(['脉冲频率',p.ptoHz+' Hz'],['本次已发',p.ptoSent+' 脉冲'],['目标位置',p.ptoTarget+' 微步'],['高速计数 HSC',p.hsc+(p.hscOverflow?' · 超出 INT':'')],['发完 / 到位',Number(p.ptoDone)+' / '+Number(p.inPosition)]);
   if(p.ptoError){status.textContent=p.driveFailure?'驱动失效 · 已中止':'定位错误 · 检查驱动及四个正整数参数，重新触发启动';status.classList.add('equipment-alarm');}
   else if(!p.jam&&!p.driveFailure&&p.enabled){
    if(p.ptoBusy)status.textContent=!p.feedback?'等待驱动就绪':(p.ptoForward?'正向':'反向')+'定位中';
    if(p.ptoDone)status.textContent=p.inPosition?'脉冲发完 · 已到位':'脉冲发完 · 未到位';
   }
  }
  if(kind==='line')rows.unshift(['输送带停稳',bit(p.stopped)],['推杆命令',bit(p.pushCommand)],['推杆位置',(p.position/10).toFixed(1)+' mm'],['原位 / 到位',Number(p.retracted)+' / '+Number(p.extended)],['实际移出',p.sorted+' 件']);
  if(p.motorEnabled){
   rows.splice(2,0,['滚筒转矩 / 额定',Number(p.torqueMnm.toFixed(3))+' / '+p.ratedMnm+' mN·m'],['连续过载',p.overloadMs+' / '+p.tripMs+' ms'],['过载跳闸',bit(p.overload)]);
   binding.textContent+=' 过载输入 xOverload，撤销正反转命令并等待接触器释放后，输出 xMotorReset 上升沿复位。';
   if(p.overload){status.textContent='过载跳闸 · '+(moving?'输送带滑行中':'等待复位');status.classList.add('equipment-alarm');}
   else if(p.overloadMs>0)status.textContent+=' · 转矩超过额定值';
   else if(!p.driveDirection&&moving)status.textContent+=' · 断电滑行';
  }
  chain.replaceChildren(...rows.flatMap(([label,value])=>[el('dt',label),el('dd',value)]));
  detail.textContent=['conveyor','line'].includes(kind)?'光电 '+p.photoMm+' mm，接近 '+p.proximityMm+' mm ±5 mm。释放迟滞 '+p.hysteresisTenths/10+' mm。响应 '+p.sensorResponse+' ms + 输入滤波 '+p.inputFilter+' ms，随后由 PLC 采样。':kind==='cylinder'?'额定全行程 '+p.stroke+' mm / '+p.travelMs+' ms。伸出 / 回缩流量 '+p.extendFlow+'% / '+p.retractFlow+'%。两端限位区各 1 mm。':kind==='stepper'?'每脉冲 '+(360/(p.stepsPerRev*p.microsteps)).toFixed(4)+'°；没有脉冲沿就不走步。':kind==='arm'?'六轴独立关节定位；等轴投影。当前支持关节空间运动，不含直线插补和碰撞检测。':'实际状态来自 Rust；暂停和历史回看恢复对应快照。';
 }
 return{read,apply,render,parameterIds:Object.values(parameters).map(p=>p.id)};
}
const api={parameters,normalized,lessons,names,mount};root.PlcEquipment=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
