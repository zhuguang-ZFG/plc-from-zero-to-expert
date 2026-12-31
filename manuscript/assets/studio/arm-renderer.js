// Offline WebGL renderer. Geometry uses millimetres in the native Z-up frame.
function createArmRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
  if(!gl) return null;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1)), mm=a=>mul(a,.1);
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1], identity=[X,Y,Z];
  const program=gl.createProgram();
  const vertex=`
    attribute vec3 point, normal;
    uniform mat4 model;
    uniform mat3 normals, camera;
    uniform highp vec3 eye;
    uniform vec2 scale;
    uniform float perspective;
    varying mediump vec3 world, n;
    void main(){
      world=(model*vec4(point,1.)).xyz;
      n=normals*normal;
      vec3 view=camera*(world-eye);
      float w=mix(1.,-view.z/1000.,perspective);
      // Near and far planes at 50 and 2350 mm. Perspective depth is divided by w.
      float depth=mix((-view.z-1200.)/1150.,(-view.z*2400.-235000.)/2300000.,perspective);
      gl_Position=vec4(view.xy/scale,depth,w);
    }`;
  const fragment=`
    precision mediump float;
    uniform vec3 color;
    uniform highp vec3 eye;
    uniform float shine, floorMaterial;
    varying mediump vec3 world, n;
    void main(){
      vec3 N=normalize(n), L=normalize(vec3(-.55,-.4,1.));
      vec3 V=normalize(eye-world);
      float light=.38+.59*max(dot(N,L),0.)+.18*max(dot(N,vec3(.1,.8,.5)),0.);
      float spec=shine*pow(max(dot(N,normalize(L+V)),0.),22.);
      float rim=.12*pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec3 c=color*light+spec*vec3(1.,.89,.73)+rim*vec3(.33,.52,.68);
      if(floorMaterial>.5){
        vec2 g=abs(mod(world.xy+50.,100.)-50.);
        vec2 tile=floor(world.xy/100.);
        float line=1.-smoothstep(1.,3.,min(g.x,g.y));
        float fade=1.-smoothstep(370.,950.,length(world.xy-vec2(180.,0.)));
        c=(color+mod(tile.x+tile.y,2.)*.012+line*vec3(.065,.093,.114))*fade;
        c+=vec3(.047,.071,.101)*(1.-fade);
      }
      gl_FragColor=vec4(c,1.);
    }`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      console.warn('Arm WebGL shader:',gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);gl.deleteProgram(program);return null;
    }
    gl.attachShader(program,shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    console.warn('Arm WebGL program:',gl.getProgramInfoLog(program));
    gl.deleteProgram(program);return null;
  }
  gl.useProgram(program);
  const loc=Object.fromEntries('model normals camera eye scale perspective color shine floorMaterial'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
  const attributes=['point','normal'].map(k=>gl.getAttribLocation(program,k));
  attributes.forEach(i=>gl.enableVertexAttribArray(i));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.047,.071,.101,1);
  const geometry=()=>{
    const vertices=[];
    const emit=(p,n)=>vertices.push(...p,...n);
    const tri=(a,b,c,n)=>{emit(a,n);emit(b,n);emit(c,n);};
    const quad=(a,b,c,d,n)=>{tri(a,b,c,n);tri(a,c,d,n);};
    return {emit,tri,quad,buffer(){
      const buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
      return {buffer,count:vertices.length/6};
    }};
  };
  const box=geometry();
  identity.forEach((_,i)=>{
    for(const side of [-1,1]){
      const face=(x,y)=>Array.from({length:3},(_,j)=>j===i?side*.5:j===(i+1)%3?x:y);
      box.quad(face(-.5,-.5),face(.5,-.5),face(.5,.5),face(-.5,.5),mul(identity[i],side));
    }
  });
  const cylinder=geometry(), ball=geometry();
  const sides=24;
  const circle=i=>[Math.cos(i*2*Math.PI/sides),Math.sin(i*2*Math.PI/sides)];
  for(let i=0;i<sides;i++){
    const a=circle(i),b=circle(i+1);
    const p=[[...a,0],[...b,0],[...b,1],[...a,1]];
    for(const index of [0,1,2,0,2,3]) cylinder.emit(p[index],[...p[index].slice(0,2),0]);
    cylinder.tri([0,0,0],p[0],p[1],[0,0,-1]);
    cylinder.tri([0,0,1],p[2],p[3],Z);
    for(let j=0;j<12;j++){
      const at=([x,y],row)=>{const t=Math.PI*row/12;return [x*Math.sin(t),y*Math.sin(t),Math.cos(t)];};
      const q=[at(a,j),at(b,j),at(b,j+1),at(a,j+1)];
      for(const index of [0,1,2,0,2,3]) ball.emit(q[index],q[index]);
    }
  }
  const meshes={box:box.buffer(),tube:cylinder.buffer(),ball:ball.buffer()};
  let bound;
  function mesh(shape,pos,basis,size,color,shine=.15,floorMaterial=0){
    const {buffer,count}=meshes[shape];
    if(bound!==buffer){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      attributes.forEach((i,j)=>gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,j*12));
      bound=buffer;
    }
    gl.uniformMatrix4fv(loc.model,false,[...basis.flatMap((v,i)=>[...mul(v,size[i]),0]),...pos,1]);
    gl.uniformMatrix3fv(loc.normals,false,basis.flatMap((v,i)=>mul(v,1/size[i])));
    gl.uniform3fv(loc.color,color); gl.uniform1f(loc.shine,shine); gl.uniform1f(loc.floorMaterial,floorMaterial);
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
  function tube(a,b,r,color,shine){
    const d=sub(b,a), length=Math.hypot(...d);
    if(length<.01) return;
    const z=unit(d),x=unit(cross(Math.abs(z[2])>.9?Y:Z,z));
    mesh('tube',a,[x,cross(z,x),z],[r,r,length],color,shine);
  }
  const cube=(p,b,s,c,k)=>mesh('box',p,b,s,c,k);
  const sphere=(p,r,c,k)=>mesh('ball',p,identity,[r,r,r],c,k);
  const alloy=[.52,.62,.68], iron=[.13,.18,.23], orange=[.95,.40,.075];
  const safety=[.90,.63,.10], red=[1,.22,.09], mint=[.18,.84,.67], blue=[.29,.56,.73];
  const axisColors=[red,mint,blue];
  function render(p,view){
    if(gl.isContextLost()) return null;
    const cell=p.armCell, joints=p.joints.map(mm), position=mm(cell.position);
    const workpieceContact=cell.contactPart==='workpiece'||cell.contactPart==='工件'||
      cell.contactWith==='workpiece'||cell.contact==='workpiece';
    const fixtures=cell.blocks.map(({id,min,max})=>({id,min:mm(min),max:mm(max)}));
    const w=684,h=279;
    const rect=canvas.getBoundingClientRect();
    const pixelRatio=Math.min(2, window.devicePixelRatio||1);
    const width=Math.max(1,Math.min(1600,Math.round(rect.width*pixelRatio)));
    const height=Math.max(1,Math.min(1000,Math.round(rect.height*pixelRatio)));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    gl.viewport(0,0,width,height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const {yaw,pitch,perspective,zoom}=view;
    const toward=[Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
    const right=[Math.cos(yaw),Math.sin(yaw),0], up=cross(toward,right);
    const center=[200,0,pitch>.95?30:140], eye=add(center,mul(toward,1000));
    const corners=fixtures.flatMap(({min,max})=>Array.from({length:8},(_,i)=>min.map((v,j)=>i&(1<<j)?max[j]:v)));
    function cameraCoords(p){
      const d=sub(p,eye), depth=-dot(d,toward);
      return [dot(d,right),dot(d,up),perspective?Math.max(.2,depth/1000):1];
    }
    let half=185;
    for(const point of [...joints,...corners,position]){
      const [x,y,z]=cameraCoords(point);
      half=Math.max(half,(Math.abs(x)/z+53)*h/w,(Math.abs(y)/z+47));
    }
    const sy=half/zoom,sx=sy*w/h;
    const project=p=>{const [x,y,z]=cameraCoords(p);return [8+w*(.5+x/(2*sx*z)),51+h*(.5-y/(2*sy*z))];};
    gl.uniformMatrix3fv(loc.camera,false,X.map((_,i)=>[right[i],up[i],toward[i]]).flat());
    gl.uniform3fv(loc.eye,eye); gl.uniform2f(loc.scale,sx,sy); gl.uniform1f(loc.perspective,+perspective);
    mesh('box',[200,0,-2],identity,[1840,1840,4],[.085,.13,.17],0,1);
    // Ground projections communicate height even when the arm occludes a fixture.
    const shadow=[.062,.087,.108];
    for(let i=0;i<6;i++){
      const projectDown=([x,y,z])=>[x+z*.25,y+z*.20,1+i*.015];
      tube(projectDown(joints[i]),projectDown(joints[i+1]),cell.linkRadii[i]*.063,shadow,0);
    }
    tube([position[0],position[1],.6],[position[0],position[1],.95],cell.radius*.12,shadow,0);
    for(const {id,min,max} of fixtures){
      const size=sub(max,min), x=(min[0]+max[0])/2, y=(min[1]+max[1])/2;
      const obstacle=id==='obstacle', active=cell.contact===id;
      cube([x,y,3],identity,[size[0]+12,size[1]+12,6],iron);
      cube(mul(add(min,max),.5),identity,size,active?red:obstacle?[.39,.31,.19]:blue);
      cube([x,y,max[2]-3.5],identity,[size[0]+.5,size[1]+.5,7],active?red:obstacle?iron:alloy);
      if(obstacle){
        for(let z=18;z<max[2]-9;z+=24) for(const side of [-1,1]){
          cube([x,y+side*(size[1]/2+.24),z],identity,[size[0],.5,9],active?red:safety);
          cube([x+side*(size[0]/2+.24),y,z],identity,[.5,size[1],9],active?red:safety);
        }
      }else{
        tube([x,y,max[2]],[x,y,max[2]+.35],22,iron);
        tube([x,y,max[2]+.35],[x,y,max[2]+.7],17,id==='pickup'?safety:mint);
      }
    }
    tube([0,0,0],[0,0,3],52,iron); tube([0,0,3],[0,0,9],49,iron);
    tube([0,0,9],[0,0,18],41,alloy);
    tube([0,0,18],[0,0,33],33,iron);
    for(let i=0;i<8;i++){
      const [x,y]=circle(i*3); tube([42*x,42*y,8],[42*x,42*y,12],3.4,alloy,.3);
    }
    const frame=p.toolFrame.map(mm), origin=frame[0];
    const forward=unit(sub(frame[1],origin)), upTool=unit(cross(forward,sub(frame[2],origin)));
    const side=cross(upTool,forward), basis=[forward,side,upTool];
    const tool=(x,y,z)=>add(origin,add(mul(forward,x),add(mul(side,y),mul(upTool,z))));
    const radians=(p.axes[0].position/10)*Math.PI/180;
    const hinge=[-Math.sin(radians),Math.cos(radians),0];
    for(let i=0;i<6;i++){
      const a=joints[i],b=joints[i+1],d=sub(b,a),r=cell.linkRadii[i]*.1;
      const along=unit(d), across=Math.abs(dot(along,hinge))<.96?unit(cross(along,hinge)):unit(cross(along,Z));
      const local=[along,unit(cross(across,along)),across];
      const on=t=>add(a,mul(d,t));
      const joint=i===0?[0,0,34]:a;
      const jointRadius=Math.max(r,i?cell.linkRadii[i-1]*.1:r);
      const hit=cell.contactPart===`J${i+1}`||cell.contactWith===`J${i+1}`;
      const body=hit?red:i<3?orange:alloy;
      tube(a,b,r*.90,body);
      sphere(joint,jointRadius*.82,body,.2);
      if(i===1||i===2){
        const offset=mul(local[2],r*.43);
        cube(add(on(.51),offset),local,[Math.hypot(...d)*.65,r*1.18,r*.96],orange,.23);
        cube(add(on(.50),mul(local[2],r*.94)),local,[Math.hypot(...d)*.44,r*.46,r*.12],iron);
      }else if(i>2){
        tube(on(.25),on(.48),r*.88,iron);
        tube(on(.50),on(.68),r*.93,alloy,.36);
      }
      const axis=i===0?Z:i<3?hinge:i===4?side:along;
      tube(add(joint,mul(axis,-jointRadius*.68)),add(joint,mul(axis,jointRadius*.68)),jointRadius*1.04,iron);
      for(const sign of [-1,1]){
        tube(add(joint,mul(axis,sign*jointRadius*.66)),add(joint,mul(axis,sign*jointRadius*.86)),jointRadius*.86,alloy,.31);
        tube(add(joint,mul(axis,sign*jointRadius*.86)),add(joint,mul(axis,sign*jointRadius*.93)),jointRadius*.49,p.axes[i].velocity?mint:iron);
      }
    }
    const gap=cell.jawGap/10, length=cell.jawLength/10;
    const toolHit=cell.contactPart==='夹爪座'||cell.contactWith==='夹爪座';
    tube(tool(-9,0,0),tool(1,0,0),11,toolHit?red:iron);
    cube(tool(0,0,0),basis,[7,gap*2+7,11],toolHit?red:alloy,.28);
    for(const sign of [-1,1]){
      const finger=sign<0?'左指':'右指',hit=cell.contactPart===finger||cell.contactWith===finger;
      cube(tool(length/2,sign*gap,0),basis,[length,6,8],hit?red:alloy,.35);
      cube(tool(length-6,sign*(gap-1),0),basis,[10,4,8],hit?red:iron);
    }
    sphere(position,cell.radius/10,workpieceContact?red:cell.holding?mint:safety,.42);
    for(let i=0;i<3;i++){
      tube(origin,add(origin,mul(basis[i],43)),1.3,axisColors[i]);
    }
    if(cell.contact==='floor'){
      const link=/^J([1-6])$/.exec(cell.contactPart);
      let foot=position, radius=cell.radius/10;
      if(link){
        const i=Number(link[1])-1, ends=[joints[i],joints[i+1]];
        foot=ends[ends[0][2]<=ends[1][2]?0:1];
        radius=cell.linkRadii[i]*.1;
      }else if(cell.contactPart==='夹爪座'){
        const ends=[tool(0,-gap,0),tool(0,gap,0)];
        foot=ends[ends[0][2]<=ends[1][2]?0:1];
      }else if(cell.contactPart==='左指'||cell.contactPart==='右指'){
        const side=cell.contactPart==='左指'?-gap:gap, ends=[tool(0,side,0),tool(length,side,0)];
        foot=ends[ends[0][2]<=ends[1][2]?0:1];
      }
      tube([foot[0],foot[1],.3],[foot[0],foot[1],2],Math.max(18,radius*1.4),red,0);
    }
    return {project,position,fixtures,origin,basis};
  }
  return {render};
}
