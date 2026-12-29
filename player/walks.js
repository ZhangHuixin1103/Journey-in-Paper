'use strict';
window.PaperWalks.stage=function(canvas,key,doll) {
  const T=window.THREE, river=key==='river', snow=key==='orlando';
  const world=new T.Scene(), camera=new T.PerspectiveCamera(32,16/9,.38,108);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const low=matchMedia('(pointer:coarse)').matches;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const bg=river?0xcdb39b:snow?0x253453:0x18213e;
  world.background=new T.Color(bg);
  world.fog=new T.Fog(bg,19,river?43:50);
  const sky=new T.HemisphereLight(river?0xfff4e2:0xc7dcff,river?0xd4ae9e:0xb593b8,river?1.84:snow?1.56:1.18);
  const keyLight=new T.DirectionalLight(river?0xffe2ad:snow?0xe0edff:0xffe2bb,river?2.12:snow?1.85:1.08);
  keyLight.castShadow=true;
  const shadow=keyLight.shadow, side=low?1024:2048;
  Object.assign(shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.35,far:56});
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.set(side,side);shadow.bias=-.00026;shadow.normalBias=.018;
  const edge=new T.DirectionalLight(river?0xffd597:0x98cfff,river?.77:snow?1.22:1.52);
  edge.position.set(4,3,-5);
  world.add(sky,keyLight,keyLight.target,edge);
  const tabs=[],actions=[],halos=[],mats=new Map(),geos=new Map(),maps=new Set();
  const paper=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const neon=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  function texture(w,h,draw) {
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    draw(cv.getContext('2d'),w,h);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());maps.add(map);
    return map;
  }
  const stock=texture(512,512,(c,w,h)=>{
    let seed=7;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tone=(a,b)=>rand()<.51?'rgba(43,28,17,'+a+')':'rgba(255,250,236,'+b+')';
    c.fillStyle='#bdbdbd';c.fillRect(0,0,w,h);
    for(let i=0;i<2100;i++){
      c.fillStyle=tone(.044,.083);
      c.beginPath();c.ellipse(w*rand(),h*rand(),2+14*rand(),2+7*rand(),3*rand(),0,6.29);c.fill()
    }
    for(let i=0;i<94000;i++){
      c.fillStyle=tone(.33,.71);
      c.fillRect(rand()*w,rand()*h,.86+rand()*1.46,.73+rand()*1.24);
    }
    for(let i=0;i<5600;i++){
      const x=rand()*w,y=rand()*h,angle=rand()*6.283,d=rand()**2*12+1;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+.4*d*Math.cos(angle)-1,y+.4*d*Math.sin(angle),x+d*Math.cos(angle),y+d*Math.sin(angle));
      c.strokeStyle=tone(.29,.6);c.lineWidth=.55+rand()*.68;c.stroke()
    }
  });
  stock.colorSpace=T.NoColorSpace;
  stock.wrapS=stock.wrapT=T.RepeatWrapping;
  const softShadow=T.ShaderChunk.shadowmap_pars_fragment.replace('return shadow;',`
    vec2 margin = min(shadowCoord.xy,1.-shadowCoord.xy);
    float inside = smoothstep(.006,.127,min(margin.x,margin.y));
    return mix(1., shadow, .94*inside);`);
  function fibre(s){
    s.uniforms.pulp={value:stock};
    s.vertexShader='varying vec2 paperUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npaperUV=vec2(position.x+.675*position.z,position.y+.867*position.z-.147*position.x)*.185;');
    s.fragmentShader='varying vec2 paperUV; uniform sampler2D pulp;\n'+s.fragmentShader
      .replace('#include <shadowmap_pars_fragment>',softShadow)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float fleck=texture2D(pulp,paperUV).r-.704;
        float tooth=texture2D(pulp,paperUV.yx*.326).r-.704;
        float tint=clamp(.74*fleck+.405*tooth,-.32,.25);
        diffuseColor.rgb*=1.+tint;
        diffuseColor.rgb+=vec3(1.,.91,.76)*(.003+.046*max(0.,tint));`);
  }
  paper.onBeforeCompile=fibre;
  function bindery(){
    if(!renderer.capabilities.isWebGL2)return null;
    const rt=new T.WebGLRenderTarget(16,9,{
      samples:Math.min(renderer.capabilities.maxSamples,low?2:4),
      depthTexture:new T.DepthTexture(16,9,T.UnsignedIntType),
      colorSpace:T.SRGBColorSpace
    });
    const scene=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const uniforms={paperColor:{value:rt.texture},paperDepth:{value:rt.depthTexture},
      pixel:{value:new T.Vector2()},planes:{value:new T.Vector2()},mist:{value:new T.Vector2()}};
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthWrite:false,depthTest:false,uniforms,
      vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;
      uniform sampler2D paperColor,paperDepth;
      uniform vec2 pixel, planes,mist;
      float dist(vec2 p){
        float z=texture2D(paperDepth,p).x;
        return planes.x/(1.-z*(1.-planes.x/planes.y));
      }
      vec2 cut(vec2 offset,float z,float scale){
        float a=dist(v-offset)/z-1., b=dist(v+offset)/z-1.;
        float kink=smoothstep(.003*scale,.021*scale,abs(a+b));
        return vec2(smoothstep(.004*scale,.029*scale,a)+.23*smoothstep(.006*scale,.04*scale,b),
          smoothstep(.003*scale,.031*scale,-a)+.58*smoothstep(.005*scale,.046*scale,-b))*kink;
      }
      void main(){
        vec3 c=texture2D(paperColor,v).rgb;
        float z=dist(v);
        vec2 edges=cut(vec2(pixel.x,0.),z,1.)+cut(vec2(0.,-pixel.y),z,1.);
        vec2 seam=cut(pixel*vec2(3.,-2.),z,2.)+cut(pixel*vec2(-2.,-3.),z,2.);
        float valid=1.-smoothstep(mist.x*.58,mist.y*.94,z);
        float relief=valid*(.15*min(1.,edges.y)+.095*min(1.,seam.y));
        c*=1.-vec3(.86,1.,1.09)*relief;
        float lip=valid*min(1.,edges.x)*(.019+.086*sqrt(max(c.r,max(c.g,c.b))));
        c=mix(c,vec3(1.,.916,.743),lip);
        c*=1.038-.19*dot(v-.5,v-.5);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
    }));
    scene.add(quad);
    return {
      print(){
        rt.setSize(canvas.width,canvas.height);
        uniforms.pixel.value.set(1/canvas.width,1/canvas.height);
        uniforms.planes.value.set(camera.near,camera.far);
        uniforms.mist.value.set(world.fog.near,world.fog.far);
        renderer.setRenderTarget(rt);renderWorld();
        renderer.setRenderTarget(null);renderer.render(scene,lens)
      },
      dispose(){quad.geometry.dispose();quad.material.dispose();rt.dispose()}
    }
  }
  let warmTraffic=key==='vegas';
  function renderWorld(){
    if(warmTraffic){
      warmTraffic=false;
      const samples=new T.Group();
      const stocks=new Set([paper,neon]);
      world.traverse(part=>{
        if(!part.isMesh||!stocks.delete(part.material))return;
        const fade=part.material.clone();
        fade.onBeforeCompile=part.material.onBeforeCompile;
        fade.transparent=true;
        samples.add(new T.Mesh(part.geometry,fade))
      });
      samples.visible=false;
      world.add(samples);
      renderer.compile(world,camera)
    }
    renderer.render(world,camera)
  }
  const press=bindery();
  function group(g,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);g.add(a);return a}
  function flat(geo,x,y,z,g,color) {
    let m=mats.get(color);
    if(!m){
      const bright=String(color).startsWith('!');
      m={ink:new T.Color(bright?color.slice(1):color),bright};
      mats.set(color,m);
    }
    const a=new T.Mesh(geo,m.bright?neon:paper);
    a.userData.ink=m;a.position.set(x,y,z);g.add(a);return a;
  }
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
  function box(g,x,y,z,w,h,d,c){
    const a=flat(cube,x,y,z,g,c);a.scale.set(w,h,d);return a;
  }
  function poly(g,points,z,c,d=.04){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});
    return flat(geo,0,0,z-d,g,c);
  }
  function cyl(g,x,y,z,rt,rb,h,c,n=12) {
    const r=rt||rb||.01, k=[rt/r,rb/r,n].join(':');
    if(!geos.has(k))geos.set(k,new T.CylinderGeometry(rt/r,rb/r,1,n));
    const a=flat(geos.get(k),x,y,z,g,c);a.scale.set(r,h,r);return a;
  }
  function disc(g,x,y,z,r,c,n=24){
    const a=cyl(g,x,y,z-.0175,r,r,.035,c,n);a.rotation.x=Math.PI/2;return a;
  }
  const up=new T.Vector3(0,1,0);
  function beam(g,x,y,z,X,Y,Z,r,c,n=6) {
    const v=new T.Vector3(X-x,Y-y,Z-z);
    const a=cyl(g,(x+X)/2,(y+Y)/2,(z+Z)/2,r,r,Math.max(.0001,v.length()),c,n);
    if(v.lengthSq()>0)a.quaternion.setFromUnitVectors(up,v.normalize());return a;
  }
  function print(g,x,y,z,w,h,draw,res=512,lit=false){
    const ratio=h/w,ww=Math.min(res,Math.round(2048/ratio));
    const map=texture(ww,Math.max(2,Math.round(ww*ratio)),draw);
    const M=lit?T.MeshBasicMaterial:T.MeshLambertMaterial;
    const a=new T.Mesh(plane,new M({map,alphaTest:.265,side:T.DoubleSide,alphaToCoverage:true}));
    if(!lit)a.material.onBeforeCompile=fibre;
    a.position.set(x,y,z);a.scale.set(w,h,1);a.receiveShadow=!lit;g.add(a);return a;
  }
  function overprint(mesh){
    const m=mesh.material;
    m.alphaToCoverage=false;m.alphaTest=0;m.transparent=true;m.depthWrite=false;
    m.forceSinglePass=true;m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    mesh.renderOrder=1;
    return mesh;
  }
  function label(g,text,x,y,z,w,h,c,font='bold serif',bg=null){
    const bright=String(c).startsWith('!');
    const fine=key==='disney'&&!bg&&/^(Honk Honkers|SNEETCHES|IN|The High in the Sky|Seuss Trolley|Train Ride!|All the Books|You Can Read|HOP ON POP|WAIT TIME|075|MINUTES|WARNING!|Attraction|Entrance|One Fish|Two Fish|Red Fish|Blue Fish)$/.test(text);
    const mesh=print(g,x,y,z,w,h,(ctx,W,H)=>{
      if(bg){ctx.fillStyle=typeof bg==='string'?bg.replace(/^!/,''):'#'+bg.toString(16).padStart(6,'0');ctx.fillRect(0,0,W,H)}
      ctx.fillStyle=typeof c==='string'?c.replace(/^!/,''):'#'+c.toString(16).padStart(6,'0');ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.font=font.replace(/^(bold |italic |[1-9]00 )?/,(v)=>v+Math.ceil(H*.91)+'px ');
      ctx.fillText(text,W/2,H*.54,W*.94);
    },fine?Math.max(384,Math.ceil(w*488)):Math.max(128,Math.min(768,Math.ceil(w*157))),bright);
    return fine?overprint(mesh):mesh;
  }
  const soft=texture(96,96,c=>{
    const r=c.createRadialGradient(48,48,0,48,48,48);
    for(const [at,a] of [[0,1],[.17,.51],[.46,.16],[1,0]])r.addColorStop(at,'rgba(255,255,255,'+a+')');
    c.fillStyle=r;c.fillRect(0,0,96,96)
  });
  function glow(g,x,y,z,size,c,opacity=.55) {
    const a=new T.Sprite(new T.SpriteMaterial({map:soft,color:typeof c==='string'?c.replace(/^!/,''):c,opacity,
      blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
    a.position.set(x,y,z);a.scale.setScalar(size);g.add(a);
    a.material.userData.tint=a.material.color.clone();
    for(let p=g;p;p=p.parent)if(p.userData.fold){halos.push([a.material,p.userData.fold]);break}
    return a;
  }
  function tab(x,y,z,at,duration=1.15,sign=-1,parent=world){
    const a=group(parent,x,y,z);
    a.userData.dynamic=true;
    const fold={a,at,duration,sign,base:y,end:at+duration};
    for(let p=parent;p;p=p.parent)if(p.userData.fold)fold.end=Math.max(fold.end,p.userData.fold.end);
    a.userData.fold=fold;tabs.push(fold);return a;
  }
  function animate(a,fn){
    a.userData.dynamic=true;
    let fold;
    for(let p=a;p;p=p.parent)if(p.userData.fold){fold=p.userData.fold;break}
    actions.push({fn,fold});return a
  }
  function bake(){
    world.updateMatrixWorld(true);
    const bins=new Map(),trash=[];
    function collect(obj,root,inv) {
      if(obj.userData.dynamic && !obj.userData.ink){
        root=obj;inv=obj.matrixWorld.clone().invert();
      }
      if(obj.userData.ink){
        const {ink,bright}=obj.userData.ink;
        if(obj.userData.dynamic){
          obj.material=new (bright?T.MeshBasicMaterial:T.MeshLambertMaterial)({color:ink,side:T.DoubleSide});
          if(!bright)obj.material.onBeforeCompile=fibre;
          obj.castShadow=obj.receiveShadow=!bright;
        } else {
          const tr=new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld);
          const k=root.id+':'+bright+':'+(root===world?Math.floor(tr.elements[12]/9):'');
          if(!bins.has(k))bins.set(k,{root,bright,parts:[],n:0,m:0});
          const bin=bins.get(k),geo=obj.geometry;
          bin.parts.push({geo,ink,tr});bin.n+=geo.attributes.position.count;
          bin.m+=geo.index?geo.index.count:geo.attributes.position.count;
          trash.push(obj)
        }
      }
      for(const child of obj.children)collect(child,root,inv);
    }
    collect(world,world,new T.Matrix4());
    for(const obj of trash)obj.removeFromParent();
    const v=new T.Vector3(),nm=new T.Matrix3();
    for(const {root,parts,n,m,bright} of bins.values()){
      let count=0,index=0;
      const pos=new Float32Array(3*n),nor=new Float32Array(3*n),col=new Float32Array(3*n);
      const indices=new (n>65534?Uint32Array:Uint16Array)(m);
      for(const {geo,tr,ink} of parts){
        const {position,normal}=geo.attributes;nm.getNormalMatrix(tr);
        const start=count;
        for(let i=0;i<position.count;i++,count++){
          v.fromBufferAttribute(position,i).applyMatrix4(tr).toArray(pos,3*count);
          v.fromBufferAttribute(normal,i).applyNormalMatrix(nm).toArray(nor,3*count);
          ink.toArray(col,3*count);
        }
        if(geo.index){for(const i of geo.index.array)indices[index++]=i+start}
        else for(let i=start;i<count;i++)indices[index++]=i;
      }
      const geo=new T.BufferGeometry();
      for(const [key,a] of [['position',pos],['normal',nor],['color',col]])geo.setAttribute(key,new T.BufferAttribute(a,3));
      geo.setIndex(new T.BufferAttribute(indices,1));
      const mesh=new T.Mesh(geo,bright?neon:paper);
      mesh.castShadow=mesh.receiveShadow=!bright;root.add(mesh);
    }
    function prune(g){
      for(const ch of [...g.children]){
        prune(ch);if(ch.isGroup&&!ch.children.length&&!ch.userData.dynamic)g.remove(ch);
      }
    }
    prune(world);
  }
  const k={key,overprint,T,world,camera,group,box,beam,poly,cyl,disc,label,print,glow,animate,tab,doll,sky,keyLight,edge};
  const story=window.PaperWalks[key](k);
  const traveler=window.PaperWalks.traveler(k,story,camera);
  const contact=new T.Mesh(plane,new T.MeshBasicMaterial({map:soft,transparent:true,
    depthWrite:false,color:0x2d1720,opacity:.65}));
  contact.rotation.x=-Math.PI/2;contact.scale.set(1.32,.65,1);world.add(contact);
  bake();
  function impose(){
    world.updateMatrixWorld(true);
    const tmp=new T.Matrix4(),delta=new T.Vector3();
    for(const f of tabs){
      const root=f.a,inv=root.matrixWorld.clone().invert(),bounds=new T.Box3();
      function add(o){
        if(o!==root&&o.userData.fold)return;
        if(o.isMesh){
          const g=o.geometry;
          if(!g.boundingBox)g.computeBoundingBox();
          bounds.union(g.boundingBox.clone().applyMatrix4(tmp.multiplyMatrices(inv,o.matrixWorld)));
        }
        for(const child of o.children)add(child)
      }
      add(root);
      if(bounds.isEmpty())bounds.expandByPoint(new T.Vector3());
      const mid=bounds.getCenter(new T.Vector3()),scale=root.getWorldScale(new T.Vector3());
      f.o=root.getWorldPosition(new T.Vector3());
      f.side=new T.Vector3(1,0,0).transformDirection(root.matrixWorld);
      f.face=new T.Vector3(0,0,-f.sign).transformDirection(root.matrixWorld);
      f.x=mid.x*scale.x;
      f.w=Math.max(.01,(bounds.max.x-bounds.min.x)*scale.x*.5);
      f.height=Math.max(.1,bounds.max.y*scale.y);
      f.forward=Math.max(0,(f.sign<0?bounds.max.z:-bounds.min.z)*scale.z);
      f.behind=Math.max(0,(f.sign<0?-bounds.min.z:bounds.max.z)*scale.z);
      f.thin=Math.min(.044,.058/Math.max(.001,f.forward+f.behind));
      f.lift=.045+f.behind*f.thin;
      f.limit=Math.min(1,(root.userData.sweep??5.6)/f.height);
      f.start=f.at;
      f.under=[];
    }
    for(const a of tabs)for(const b of tabs){
      if(a===b||a.face.dot(b.face)<.87)continue;
      delta.subVectors(a.o,b.o);
      const gap=delta.dot(a.face),cross=Math.abs(a.side.dot(b.face));
      if(gap<.065||gap>a.height+.26+cross*b.w||Math.abs(delta.y)>.48)continue;
      const dx=Math.abs(delta.dot(a.side)+a.x-b.x*a.side.dot(b.side));
      if(dx>=a.w+b.w+.046)continue;
      const room=gap-cross*Math.min(b.w,2)-b.forward*.54;
      if(room<a.height+.06){
        a.under.push(b);
        const lead=b.start-a.start;
        const reach=lead>1.05?gap:Math.max(.25,room*.81);
        a.limit=Math.min(a.limit,Math.max(.068,reach/a.height));
      }
    }
    for(let i=0;i<5;i++)for(const a of tabs)for(const b of a.under){
      if(Math.abs(a.o.y-b.o.y)<.14)
        a.lift=Math.min(.175,Math.max(a.lift,b.lift+b.forward*b.thin+a.behind*a.thin+.009+b.o.y-a.o.y));
      if(a.start>=0&&b.start>=0&&Math.abs(a.start-b.start)<1.65){
        const lead=Math.max(.18,.44*a.duration-.23*b.duration);
        a.at=Math.max(a.start-.8,Math.min(a.at,b.at-lead))
      }
    }
    for(const f of tabs){
      f.end=f.at+f.duration;
      for(let p=f.a.parent;p;p=p.parent)if(p.userData.fold)f.end=Math.max(f.end,p.userData.fold.end);
      f.a.matrixAutoUpdate=false;
      delete f.under;
    }
  }
  impose();
  story.cuts=tabs.map(f=>f.at+.15).filter(t=>t>0).sort((a,b)=>a-b).reduce((q,t)=>{if(!q.length||t-q.at(-1)>.56)q.push(t);return q},[]);

  const clamp=x=>Math.max(0,Math.min(1,x));
  const sun=new T.Vector3(-11,17,8),W=sun.clone().normalize(),
    U=up.clone().cross(W).normalize(),V=W.clone().cross(U),anchor=new T.Vector3();
  function draw(t) {
    const p=story.route(t),lens=story.camera(t,p);
    const width=Math.round(Math.min(low?1440:2240,Math.max(640,canvas.clientWidth*devicePixelRatio))/16)*16;
    if(canvas.width!==width)renderer.setSize(width,width*9/16,false);
    camera.position.fromArray(lens.eye);camera.fov=lens.fov||32;camera.lookAt(...lens.aim);
    camera.near=lens.near??.38;
    if(lens.roll)camera.rotateZ(lens.roll);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    anchor.set((p.lightX??p.x)+1,1+(p.lightY||0),(p.lightZ??p.z)-2);
    const u=Math.round(anchor.dot(U)*side/26)*26/side,vv=Math.round(anchor.dot(V)*side/24)*24/side;
    keyLight.target.position.copy(U).multiplyScalar(u).addScaledVector(V,vv).addScaledVector(W,Math.round(anchor.dot(W)));
    keyLight.position.copy(keyLight.target.position).add(sun);
    for(const f of tabs) {
      const q=clamp((t-f.at)/f.duration),v=q*q*(3-2*q);
      f.progress=q;
      const bend=(1-v)*Math.cos(1.77*v);
      f.a.rotation.x=f.sign*Math.PI*.5*bend;
      const d=clamp((v-.31)/.64);
      f.a.scale.z=f.thin+(1-f.thin)*d*d*(3-2*d);
      f.a.position.y=f.base+f.lift*(1-v)**2;
    }
    for(const [mat,fold] of halos){
      const q=clamp((fold.progress-.73)/.27);
      mat.color.copy(mat.userData.tint).multiplyScalar(q*q*(3-2*q));
    }
    for(const a of actions)a.fn(Math.max(0,t-(a.fold?.end||0)),t,a.fold?.progress??1);
    for(const f of tabs){
      const a=f.a;a.updateMatrix();
      if(f.progress<1&&f.limit<1){
        const m=a.matrix.elements,r=Math.abs(m[6])/f.limit;
        if(r>.72)m[6]*=(.72+.28*Math.tanh((r-.72)/.28))/r;
      }
    }
    traveler(p,t);
    const foot=p.contact||p;
    contact.position.set(foot.x,(p.groundY??foot.y)+.014,foot.z);
    contact.material.opacity=.65*(p.contactOpacity??1);
    contact.visible=p.pose!=='ride'&&p.pose!=='pov'&&p.visible!==false&&!(p.jump>0);
    if(press)press.print();else renderWorld();
  }
  function dispose(){
    world.traverse(obj=>{
      obj.geometry?.dispose();
      if(obj.material)for(const m of [].concat(obj.material)){m.map?.dispose();m.dispose()}
    });
    for(const m of maps)m.dispose();
    press?.dispose();shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  }
  return {draw,dispose,story};
};

'use strict';

window.PaperWalks.traveler = function (k, story, camera) {
  const {T, world, group, print, doll} = k;
  const {sin, cos, PI, hypot, atan2, min, max} = Math;
  const unit = 1.46 / 974, width = 960, height = 1392, bottom = 1172;
  const hinge = group(world);
  hinge.userData.dynamic = true;
  let card;
  const sheet = print(hinge, 0, (bottom-height/2)*unit, 0, width*unit, height*unit,
    ctx => { card = ctx; }, width/2, true);
  sheet.castShadow = true;
  sheet.material.shadowSide = T.DoubleSide;
  sheet.material.toneMapped = false;
  sheet.material.map.anisotropy = 1;

  function layer(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c.getContext('2d');
  }
  const art = {};
  for (const name of ['backhead','head','blink']) {
    const src=layer(768,1024);
    src.drawImage(doll.images[name],0,0,768,1024);
    art[name]=src.canvas;
  }
  const ink = layer(card.canvas.width,card.canvas.height);
  const clamp = a => max(0,min(1,a));
  function ease(v) { const a=clamp(v); return a*a*(3-2*a); }

  const mix=(a,b,v)=>a+(b-a)*v;
  for(const name of ['head','blink','backhead']){
    const back=name==='backhead';
    const c=art[name].getContext('2d');
    c.globalCompositeOperation='destination-out';
    c.fill(new Path2D(back?
      'M0 0H768V223L711 222C737 339 70 355 55 205L0 205Z':
      'M0 0H768V200L720 200C741 309 588 324 581 310Q388 193 192 344Q61 325 57 234L0 234Z'));
    if(back){
      c.globalCompositeOperation='destination-over';
      c.fillStyle='#272031';
      c.fill(new Path2D('M153 218H589L599 328Q387 365 151 330Z'));
    }
    c.globalCompositeOperation='source-over';
  }
  function oval(x,y,w,h,c){
    ink.fillStyle=c;ink.beginPath();ink.ellipse(x,y,w,h,0,0,2*PI);ink.fill();
  }
  function hat(q,side){
    const r=mix(203,220,q),l=mix(234,204,q);
    function fill(c){ink.fillStyle=c;ink.closePath();ink.fill()}
    function seam(c,w){ink.strokeStyle=c;ink.lineWidth=w;ink.stroke()}
    ink.beginPath(); ink.moveTo(57,l);
    ink.bezierCurveTo(45,91,709,69,715,r);
    ink.bezierCurveTo(735,308,588,322,581,mix(308,298,q));
    ink.quadraticCurveTo(388,mix(191,335,q),192,mix(342,300,q));
    ink.quadraticCurveTo(62,322,57,l);fill('#1b1a2a');
    ink.beginPath();ink.moveTo(170,177);
    ink.bezierCurveTo(171,52,253,11,350,36);
    ink.bezierCurveTo(437,47,557,-23,606,158+q*19);
    ink.quadraticCurveTo(461,207,169,177);fill('#202939');
    ink.fillStyle='#394253';ink.fill(new Path2D('M182 154 Q212 20 328 45 Q416 61 469 38 Q408 79 357 69 Q238 62 216 151Z'));
    ink.beginPath();ink.moveTo(171,132);
    ink.quadraticCurveTo(381,mix(88,181,q),595,mix(121,133,q));
    ink.lineTo(607,161+14*q);ink.quadraticCurveTo(357,mix(126,230,q),167,181);fill('#ce472e');
    ink.beginPath();ink.moveTo(176,148-5*q);
    ink.quadraticCurveTo(373,mix(103,198,q),598,136+13*q);seam('#ffbd50',6);
    ink.beginPath();ink.moveTo(57,l);
    ink.bezierCurveTo(100,132,638,mix(98,226,q),715,r);
    ink.bezierCurveTo(646,239+45*q,214,221+98*q,101,286-40*q);fill('#424b61');
    ink.beginPath();ink.moveTo(57,l);ink.quadraticCurveTo(324,mix(161,301,q),715,r);
    ink.bezierCurveTo(647,245+38*q,218,224+84*q,101,286-40*q);fill('#292c40');
    ink.beginPath();ink.moveTo(78,249-24*q);ink.quadraticCurveTo(366,mix(180,296,q),697,216+15*q);
    ink.setLineDash([6,9]);seam('#b18b6d',4);ink.setLineDash([]);
    const angle=q*PI,bend=sin(angle),x=384-185*cos(angle)+side*91*bend;
    const radius=1-.78*bend*Math.max(0,-side);
    ink.save();ink.translate(x,172+22*bend);ink.scale(radius,radius);ink.rotate(-.24+.45*q);
    oval(-29,-34,17,31,'#73917b');oval(8,-36,12,28,'#73917b');
    for(let i=0;i<9;i++){ink.rotate(2*PI/9);oval(0,-22,11,21,i%2?'#ffebae':'#fff6da')}
    oval(0,0,17,17,'#c65f32');oval(-1,-3,15,15,'#ffbd50');oval(-5,-7,6,6,'#ffdfa3');
    ink.restore();
  }
  function head(face,q,dir,tilt,side){
    ink.save();ink.translate(388,480);ink.rotate(tilt);ink.translate(-388,-480);
    if(q>=.85){
      ink.drawImage(art.backhead,0,0);hat(q,dir);ink.restore();return
    }
    const across=ease((q-.015)/.89);
    const shrink=(1-across*.55)*(1-.72*ease((q-.63)/.19));
    ink.save();
    ink.beginPath();ink.roundRect(145,200,470,324,103);ink.clip();
    oval(384,337,205,146,'#292331');
    ink.translate(384+dir*114*across+min(side,0)*75*(1-across),0);
    ink.scale(shrink,1); ink.drawImage(face,-384,0);
    ink.restore();
    if(q>0){
      const cover=ease(q/.85);
      const x=dir>0?57+565*cover:710-632*cover;
      ink.save();ink.beginPath();
      ink.moveTo(dir>0?0:768,126);ink.lineTo(x+dir*13,126);
      ink.bezierCurveTo(x+dir*96,314,x-dir*53,439,x+dir*25,652);
      ink.lineTo(dir>0?0:768,652);ink.closePath();ink.clip();
      ink.drawImage(art.backhead,0,0);ink.restore();
    }
    hat(q,dir);ink.restore();
  }
  const {key}=k, winter=key==='rocky', dress=key==='disney'||key==='vegas';
  const [fabric,shade,light,pant,shadow,shoe,rim]={
    orlando:  ['#fffef7','#607f5d','#fcfff9','#4a4354','#2e273c','#176454','#dcb560'],
    hollywood:['#71a6c5','#3a5e7f','#bcd8df','#f7e2b7','#c38d67','#cd4730','#ffe7bf'],
    river:    ['#11898a','#104958','#70cbc4','#fbefd6','#ae977e','#a3abb6','#e9f4ff'],
    vegas:    ['#b42c51','#67213b','#ffbc78','#c43557','#871e40','#f5bd54','#af3a42'],
    disney:   ['#896d5c','#553938','#c19f81','#b94e2b','#853622','#ffe6bb','#915337'],
    rocky:    ['#6b7949','#364031','#a8af72','#364456','#1d2839','#67452f','#f1ac4e']
  }[key];
  const ice={boot:'#98aec5',rim:'#eaf5ff'};
  function gingham(c,path,sleeve=false){
    c.save();
    c.clip(new Path2D(path));
    const h=sleeve?20:24,w=24;
    c.translate(sleeve?6:0,sleeve?-1:562);
    for(let i=-6;i<6;i++)for(let j=-3;j<9;j++){
      if(!(i&1)&&!(j&1))continue;
      c.fillStyle=(i&1)&&(j&1)?'#94b97e':'#c0dda9';
      c.fillRect(i*w,j*h,w,h);
    }
    c.restore();
  }
  const skin='#ffcca2',milk='#fff4de';
  function brush(c){
    c.lineJoin='round';c.lineCap='round';
    function paint(color,d){c.fillStyle=color;c.fill(new Path2D(d))}
    function line(color,w,d){c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d))}
    function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()}
    function flower(x,y,r){
      for(let j=0;j<5;j++)dot(x+cos(j*PI*.4)*r,y+sin(j*PI*.4)*r,r*.8,milk);
      dot(x,y,r*.73,'#f7ad45');
    }
    return {paint,line,dot,flower};
  }
  const shell=new Path2D('M-42 495Q-125 498 -134 570L-123 685L-132 733Q-39 758 129 733L120 692L134 570Q126 511 43 495Z');
  function tailor(cold){
    const base=cold?'#283757':fabric,lo=cold?'#131d34':shade,hi=cold?'#60729a':light;
    const parts={};
    {
      const c=layer(768,1024),{paint,line,dot,flower}=brush(c);
      c.translate(384,0);
      if(!dress){
        paint(shadow,'M-105 690H105L113 762Q58 790 0 766Q-48 790 -113 764Z');
        paint(pant,'M-98 696H97L102 750Q68 775 4 758L0 719L-5 758Q-75 775 -104 752Z');
        line(shadow,13,'M-99 703H100');
      }
      c.fillStyle=lo;c.fill(shell);c.save();c.clip(shell);
      const lining='M-127 560Q-98 501 -42 506H50Q118 526 124 576L111 692L116 725Q5 745 -119 727L-112 680Z';
      paint(base,lining);
      if(key==='orlando')gingham(c,lining);
      line(hi,6,'M-108 554Q-119 585 -104 683L-111 720');
      if(winter){
        for(let i=0;i<5;i++){
          c.save();c.translate(0,560+i*38);
          line(lo,7,'M-145 0Q0 29 145 0');line(hi,4,'M-137 7Q0 36 137 7');c.restore();
        }
      }
      c.restore();
      parts.body=c.canvas;
    }
    if(dress){
      const c=layer(768,1024),{paint,line,flower}=brush(c);
      c.translate(384,0);
      const end=key==='vegas'?894:809;
      c.save();c.translate(0,691);c.scale(1,(end-691)/200);
      const skirt='M-103 3H102L158 183Q1 218 -158 183Z';
      paint(shadow,skirt);c.clip(new Path2D(skirt));
      for(let i=-4;i<4;i++){
        const l=i*39;
        paint(i%2?pant:key==='vegas'?'#ab2d4f':'#ce6635','M'+(25*i)+' 0h23L'+(l+34)+' 185L'+l+' 191Z');
        flower(l+17,148+18*cos(i*4),7);flower(30*i+12,61+14*sin(i*2),6);
      }
      line(light,7,'M-161 168Q0 204 161 168');c.restore();
      line(shadow,22,'M-103 696Q0 707 103 696');
      parts.skirt=c.canvas;
    }
    for(const reverse of [false,true]){
      const c=layer(768,1024),{paint,line,dot,flower}=brush(c);
      c.translate(384,0);c.save();c.clip(shell);
      paint(skin,'M-47 481H47V532Q4 567 -47 529Z');
      if(winter){
        if(reverse){
          paint(lo,'M-95 490H98L89 583Q0 644 -90 583Z');
          paint(hi,'M-86 508H89L76 579Q0 614 -76 579Z');
          paint(base,'M-79 502H82L74 569Q0 604 -69 573Z');
        }else{
          line(lo,20,'M-85 522Q0 580 85 522M0 553V748');
          line(hi,6,'M0 554V747');line(milk,10,'M50 597H81');dot(0,571,9,'#eba751');
          for(let j of [-1,1])line(lo,10,'M'+j*63+' 701l'+j*36+' -41');
        }
      }else if(key==='vegas'){
        if(reverse){
          line(lo,7,'M-54 525Q0 556 54 525');
        }else{
          paint(skin,'M-55 526L0 603L55 526Z');
          line(hi,9,'M-54 529L0 607L49 531M0 609L-87 691');
        }
        for(const x of [-73,-33,58,89])flower(x,595+26*cos(x),7);
      }else if(key==='disney'){
        line(lo,24,'M-119 710Q0 737 119 710M-68 525Q0 589 68 525');
        line(hi,6,'M-115 705Q0 730 115 705M-63 530Q0 596 63 530');
        for(let j=-9;j<=9;j++)line(hi,3,'M'+j*11+' 714v20');
        paint('#f6d4aa','M-76 592Q-8 576 76 592V623Q0 606 -76 623Z');
        if(!reverse){flower(0,603,12);dot(0,603,11,'#e09244')}
      }else{
        if(reverse){
          line(lo,10,'M-129 578Q0 646 129 578');
          line(hi,4,'M-130 588Q0 656 130 588M0 623V717');
        }else{
          paint(key==='river'?'#d3eee6':key==='orlando'?'#f4f7e5':milk,'M-57 540Q0 589 60 533L28 736H-33Z');
          for(let j of [-1,1]){
            c.save();c.scale(j,1);
            paint(hi,'M49 514L98 546L73 561L90 580L26 638L34 555Z');
            if(key==='orlando'){
              line(lo,5,'M49 514L98 546L73 561L90 580L26 638L34 555Z');
              line(lo,4,'M26 638L31 737');
            }
            if(key==='hollywood'){
              paint(lo,'M48 630H101V673L73 681L48 673Z');
              paint(hi,'M47 627H100V642L74 652L47 642Z');dot(74,642,5,'#f4c05c');
            }
            if(key==='river')for(let m=0;m<6;m++)line(hi,3,'M'+(45+11*m)+' 616v92');
            c.restore();
          }
          for(let i=0;i<3;i++)dot(-40,642+i*33,5,'#ffbc69');
        }
      }
      c.restore();parts[reverse?'backInk':'frontInk']=c.canvas;
    }
    for(const j of [-1,1]){
      const c=layer(120,260),{paint,line,dot}=brush(c);
      c.translate(60,60);c.scale(j,1);
      paint('#e59674','M-24 60H27L33 155Q29 195 4 187Q-18 183 -19 162Q-41 158 -25 108Z');
      paint(skin,'M-18 63H22L27 155Q27 183 6 182Q-12 177 -14 155Q-37 153 -20 118Z');
      const short=key==='vegas',h=short?54:131;
      c.save();c.scale(1,h/131);
      paint(lo,'M-43 15Q-37 -43 0 -43Q43 -42 46 23L39 131Q0 142 -38 131Z');
      const panel='M-28 3Q-30 -33 4 -34Q35 -26 39 19L33 122H-25Z';
      paint(base,panel);
      if(key==='orlando')gingham(c,panel,true);
      if(winter)for(let y=24;y<129;y+=42){
        line(lo,6,'M-35 '+y+'q36 11 74 0');line(hi,3,'M-35 '+(y+6)+'q36 10 74 0');
      }
      if(key==='river'||key==='disney')for(let i=-3;i<=3;i++)line(hi,2.5,'M'+i*10+' 7v105');
      line(hi,25,'M-33 119Q1 126 35 119');line(lo,5,'M-35 105Q0 112 36 105');
      if(key==='hollywood'||key==='orlando')dot(16,122,5,key==='orlando'?'#b2873d':'#ffce6e');
      c.restore();parts[j<0?'leftarm':'rightarm']=c.canvas;
    }
    parts.elbow=key==='vegas'?skin:base;
    return parts;
  }
  const jacket=tailor(false),padded=winter?tailor(true):null;
  let frost=0;
  function season(summer,snow){
    if(frost===0)return summer;
    if(frost===1)return snow;
    const a=parseInt(summer.slice(1),16),b=parseInt(snow.slice(1),16);
    const channel=i=>Math.round(mix((a>>i)&255,(b>>i)&255,frost));
    return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')';
  }
  function wear(part,...coords){
    if(frost<1)ink.drawImage(jacket[part],...coords);
    if(frost>0){ink.save();ink.globalAlpha*=frost;ink.drawImage(padded[part],...coords);ink.restore()}
  }
  function arm(j,reach,wave,t,steady,turn,side,jump,seat){
    const sleeve=j<0?'leftarm':'rightarm';
    const swivel=sin(turn*PI);
    const shoulder=.316-.193*reach*side+.014*sin(3.24*t+j)*(1-steady)+1.25*wave+.34*jump-.21*seat;
    const bend=.04+.06*j*reach+.022*sin(t*2.78)*(1-steady)+wave*(1.23+.45*sin(t*10))+.16*jump+.32*seat;
    ink.save();
    ink.translate(384+107*j*(1-.44*swivel),573);
    ink.rotate(-j*shoulder-.13*side*seat);ink.translate(0,91);
    oval(0,0,43,43,jacket.elbow);
    if(frost>0){ink.save();ink.globalAlpha=frost;oval(0,0,43,43,padded.elbow);ink.restore()}
    wear(sleeve,0,0,120,141,-60,-138*91/78,120,141*91/78);
    ink.rotate(-j*bend);
    wear(sleeve,0,135,120,125,-60,-3*91/78,120,125*91/78);
    ink.restore();
  }
  function leg(j,hipX,hipY,footX,footY,roll,bend,kneeLift,turn,side,stair){
    const drop=footY-hipY;
    const kneeX=.46*hipX+.54*footX+bend*min(1,drop/82),kneeY=.48*hipY+.52*footY-kneeLift;
    const {paint,line,dot}=brush(ink);
    const short=key==='hollywood',exposed=dress||short,wide=key==='river';
    const fill=exposed?skin:pant,r=wide?50-8*stair:exposed?31:40;
    const edge=exposed?'#ec9d7e':shadow;
    const leather=season(shoe,ice.boot),welt=season(rim,ice.rim);
    const cut=new Path2D();
    const forward=(a,b)=>mix(a,b,.64);
    cut.moveTo(hipX,hipY);
    cut.lineTo(forward(hipX,kneeX),forward(hipY,kneeY));
    cut.quadraticCurveTo(kneeX,kneeY,forward(footX,kneeX),forward(footY,kneeY));
    cut.quadraticCurveTo(footX,footY-min(32,drop*.18),footX,footY);
    function stitch(offset,width,color){
      ink.save();ink.translate(offset,0);ink.strokeStyle=color;
      ink.lineWidth=width;ink.stroke(cut);ink.restore();
    }
    ink.save();
    ink.lineJoin='round';ink.lineCap='round';
    ink.translate(footX,footY);ink.rotate(roll);
    ink.beginPath();ink.rect(-600,-540,1200,wide?554:544);ink.clip();
    ink.rotate(-roll);ink.translate(-footX,-footY);
    stitch(0,r*2,edge);
    stitch(3,r*2-10,fill);
    if(wide&&j===1&&stair>0){
      ink.save();ink.globalAlpha=.18*stair;stitch(3,r*2-10,shadow);ink.restore();
    }
    if(!exposed){
      stitch(13-r,4,wide?'#fffdf4':'#8991a5');
      if(wide)stitch(7,5,'#cdb496');
    }
    if(short){
      ink.lineCap='butt';
      const length=max(22,min(54,hypot(kneeX-hipX,kneeY-hipY)*.61));
      ink.translate(hipX,hipY);ink.rotate(-atan2(kneeX-hipX,kneeY-hipY)*.52);
      paint(shadow,'M-49 -22H48L46 '+length+'H-48Z');
      paint(pant,'M-43 -22H42V'+(length-6)+'H-43Z');
      line(milk,5,'M-46 '+(length-8)+'h89');
    }
    ink.restore();
    ink.save();ink.translate(footX,footY);ink.rotate(roll);
    const toe=side*(1-turn)+.2*j*(1-Math.abs(side))*(1-turn);
    const x=toe*15,rx=40+(wide?12:14)*Math.abs(toe),deep=key==='disney'||winter||key==='orlando';
    const low=wide||key==='vegas';
    if(exposed&&key!=='vegas'){
      paint(milk,'M-30 -30H30V3H-30Z');line(rim,6,'M-29 -30H29');
    }
    if(deep){
      paint(leather,'M-38 -22H38L35 56H-38Z');
      line(welt,10,'M-36 -17Q0 -10 36 -17');
      if(winter){line(season('#f9ebce','#fafcff'),13,'M-36 -23Q0 -14 36 -23');line(season('#3a302e','#50677d'),11,'M-27 -8V54')}
    }else if(wide){
      paint(shadow,'M-25 0H25L26 42H-26Z');
      line(shadow,11,'M-'+(r-4)+' 11H'+(r-4));
    }else{
      line(low?fill:shoe,58,'M0 0V43');
      if(key==='vegas')line(shoe,10,'M-24 14H25');
    }
    ink.save();ink.beginPath();ink.rect(x-rx-1,7,2*rx+2,59);ink.clip();
    oval(x,49,rx,low?23:33,leather);ink.restore();
    line(wide?'#3b4559':low?'#493138':key==='hollywood'?milk:season('#412934','#23374b'),13,'M'+(x-rx+4)+' 66h'+(2*rx-8));
    line(welt,5,'M'+(x-rx+4)+' 58h'+(2*rx-8));
    ink.save();ink.translate(x,0);
    if(!low){
      ink.globalAlpha=1-turn;
      for(let i=0;i<3;i++)line(key==='disney'?'#c19069':milk,5,'M'+(toe*(i*9+3)-13)+' '+(16+i*11)+'l25 -2');
      ink.globalAlpha=turn;line(welt,14,'M0 10V46');
    }else if(wide){
      ink.translate(8*toe,38);
      line('#e9f4ff',4,'M-26 -2L-18 -5');
      paint('#644c2e','M-14 -10H14V11H-14Z');
      line('#ffce69',5,'M-10 -6H10V7H-10Z');
    }else dot(8*toe,38,8,rim);
    ink.restore();ink.restore();
  }

  const n=Math.ceil(60*story.duration),rate=n/story.duration;
  const path=Array.from({length:n+1},(_,i)=>story.route(i/rate));
  const gait=new Float64Array(n+1);
  const strideLength=stairs=>mix(.443,5.52/18,stairs);
  const ride=p=>p.pose==='ride'||p.pose==='pov'||p.visible===false;
  for(let i=1;i<=n;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
    const step=(!ride(a)&&!ride(b))?hypot(dx,dz):0;
    gait[i]=gait[i-1]+step/strideLength((a.stair||0)*.5+(b.stair||0)*.5);
  }
  const start=path.findIndex(p=>p.tread!=null);
  const offset=start<0?0:path[start].tread-gait[start];
  if(story.printStep)for(let i=1;i<=n;i++){
    const a=gait[i-1]+offset,b=gait[i]+offset,hit=Math.floor(b);
    if(hit>Math.floor(a))story.printStep((i-1+(hit-a)/(b-a))/rate,hit%2);
  }
  const motion=path.map((p,i)=>{
    const l=max(0,i-6),r=min(n,i+6),a=path[l],b=path[r];
    const dx=b.x-a.x,dz=b.z-a.z,step=hypot(dx,dz),v=max(.032,step);
    const eye=story.camera(i/rate,p).eye,yaw=atan2(eye[0]-p.x,eye[2]-p.z);
    const side=(dx*cos(yaw)-dz*sin(yaw))/v;
    const away=-(dx*sin(yaw)+dz*cos(yaw))/v;
    let sitting=0,look=0;
    for(let j=-14;j<=14;j++){
      const sample=path[max(0,min(n,i+j))],w=(15-Math.abs(j))/225;
      if(ride(sample))sitting+=w;
      if(sample.pose==='look')look+=w
    }
    return {side,away,sitting,look,speed:step*rate/(r-l),slope:(b.y-a.y)/v,
      turn:p.face??max(look,ease((away-.65)/.3)),steps:gait[i]+offset};
  });
  for(let i=0;i<=n;i++){
    const p=motion[i];
    const l=max(0,i-20),r=min(n,i+20);
    let d=0;for(let u=l;u<=r;u++)d+=motion[u].side;
    p.direction=d<0?-1:1;
  }
  for(let i=0;i<=n;){
    if(motion[i].turn<=.015||motion[i].turn>=.985){i++;continue}
    let r=i,dx=0;
    while(r<=n&&motion[r].turn>.015&&motion[r].turn<.985){dx+=motion[r++].side}
    const dir=dx<0?-1:1;
    for(;i<r;i++)motion[i].direction=dir;
  }
  return (p,t)=>{
    const f=clamp(t/story.duration)*n,i=min(n-1,Math.floor(f));
    const at=k=>mix(motion[i][k],motion[i+1][k],f-i);
    const seat=p.seat??p.saddle??0,jump=p.jump||0,stair=p.stair||0;
    const steady=max(p.steady||0,seat,jump);
    const riding=at('sitting'),look=at('look');
    const gaitStep=at('steps'),steps=mix(gaitStep,p.tread??gaitStep,stair);
    const walking=mix(ease(at('speed')/.88),1,stair)*(1-riding)*(1-max(seat,jump));
    const yaw=atan2(camera.position.x-p.x,camera.position.z-p.z);
    const pitch=atan2(camera.position.y-p.y,hypot(camera.position.x-p.x,camera.position.z-p.z));
    const side=mix(at('side'),1,stair);
    const dir=motion[i].direction,turn=clamp((at('turn')-.075)/.85);
    const phase=steps*PI,stride=sin(phase)*walking;
    const reach=cos(phase)*walking;
    story.footstep=steps;
    hinge.visible=p.pose!=='pov'&&p.visible!==false;
    if(!hinge.visible)return;
    if(winter)frost=ease((t-63)/11)*(1-ease((t-110)/10));
    const size=p.size??1;
    hinge.scale.setScalar(size);hinge.position.set(p.x,p.y,p.z);
    let angle=yaw+.12*side+.12*dir*sin(PI*turn)+.018*reach+.014*sin(1.63*t)*(1-steady);
    const align=max(p.align||0,stair);
    angle+=align*atan2(sin((p.saddleYaw||0)-angle),cos((p.saddleYaw||0)-angle));
    hinge.rotation.set(-.42*pitch*(1-align),angle,0,'YXZ');
    const salute=max(ease((t-story.duration+2.6)*2.4),
      (1-walking)*ease((sin(1.44*t)-.12)*2),riding*ease((cos(1.22*t)-.32)*2));
    const wave=p.wave??ease(t/.7)*salute*(1-steady)*(1-4*turn*(1-turn));
    const sway=8*stride+3*riding*sin(t*2.6)*(1-steady);
    const bob=11*stride*stride+2.5*sin(3.21*t)*(1-steady)-17*walking-stair*(12-12*stride*stride)-12*jump;
    const lean=.004*stride+.027*side*walking-.009*sin(3*t)*(1-steady)+.07*stair+.048*jump;
    const tilt=-.04*sin(2.42*t)-.058*wave-.065*look+.018*stride-.14*lean;
    const blink=(t+.52)%3.19<.121||(t+.2)%8.37<.092;
    ink.setTransform(1,0,0,1,0,0);
    ink.clearRect(0,0,ink.canvas.width,ink.canvas.height);
    ink.setTransform(.5,0,0,.5,(width-768)/4,(bottom-987)/2);
    function torso(){
      ink.save();ink.translate(384+sway,744-bob);ink.rotate(lean);ink.translate(-384,-744);
    }
    torso();ink.translate(388,480);ink.rotate(tilt);
    ink.drawImage(art.backhead,-388,-480);ink.restore();
    const profile=Math.abs(side)*walking*(1-turn);
    const near=side<0?1:-1;
    const stance=70-4*profile;
    const lane=stair>0?ease((p.tread+1.82)/.68)*(1-ease((p.tread-18.01)/.59)):0;
    const ramp=key==='vegas'||(key==='river'&&t>29&&t<41);
    let grade=min(.44,max(-.44,at('slope')))*side*walking,soleAngle=0;
    if(ramp){
      const slope=at('slope')*walking,a=angle-yaw,b=hinge.rotation.x;
      const across=side*cos(a)+at('away')*sin(a);
      const depth=at('away')*cos(a)-side*sin(a);
      grade=max(-.8,min(.8,slope*across/max(.72,cos(b)+slope*depth*sin(b))));
      soleAngle=-atan2(grade,1);
    }
    for(const j of [-near,near]){
      const u=((steps+(j<0?1:0))%2+2)%2,v=clamp(u-1);
      const lift=sin(v*PI)**2*walking;
      const fore=(.5-u+2*ease(v))*walking;
      const gaitLength=strideLength(stair);
      const travel=fore*gaitLength/(unit*max(.84,size));
      const swing=travel*side*mix(.33,.085,turn);
      const limit=stance-mix(55,56,turn);
      const arc=j*swing<0?limit*Math.tanh(swing/limit):swing;
      let footX=384+stance*j+arc;
      let footY=min(ramp?1000:965,914-(footX-384)*grade-lift*(56+8*turn)-73*(1/cos(soleAngle)-1));
      if(stair>0){
        const from=steps+.5-u;
        const level=h=>h<=0?3.253:h>=18?.024:3.24-.18*h;
        const rise=mix(level(from),level(from+2),ease((v-.29)/.71));
        const targetX=384+(.5-u+2*ease(v/.86))*(5.52/18)/unit;
        footX=mix(footX,targetX,lane);
        const height=.028+.052*(1-ease((from+1.65)/1.15));
        footY=mix(footY,914-(rise+.02-p.y+height*lift)/unit,stair)
      }
      footX=mix(footX,384+j*97+side*30,seat)+jump*(53*j-22*side);
      footY=mix(footY,847,seat)-jump*(j>0?84:53);
      const hip=384+sway+j*mix(55-6*profile,14+16*stride*stride,max(lane,stair));
      const bend=lift*(7+13*profile)*side+stair*(23+lift*18)+j*seat*24+jump*25;
      const roll=soleAngle+.17*sin(2*phase)*lift*side+.095*jump*dir;
      leg(j,hip,744-bob,footX,footY,roll,bend,seat*24+jump*10,turn,side,stair)
    }
    torso();
    const swivel=sin(turn*PI);
    ink.save();ink.translate(384,0);ink.scale(1-.226*swivel,1);
    wear('body',-384,0);
    ink.save();ink.clip(shell);
    if(dress){ink.beginPath();ink.rect(-150,470,300,215);ink.clip()}
    function turnPanel(name,q,sign){
      if(q>=.665)return;
      ink.save();
      ink.translate(sign*99*q,0);ink.scale(1-.72*q,1);
      ink.globalAlpha=1-ease((q-.335)/.33);
      wear(name,-384,0);ink.restore();
    }
    turnPanel('backInk',1-turn,-dir);
    turnPanel('frontInk',turn,dir);
    ink.restore();
    if(dress){
      ink.save();
      if(key==='vegas'){
        ink.translate(0,696);
        ink.transform(1,.069*stride-.17*grade,-.021*stride,
          1-.121*stride*stride-.224*Math.abs(grade),0,0);
        ink.translate(0,-696);
      }
      wear('skirt',-384,0);ink.restore();
    }
    ink.restore();
    arm(-1,reach,0,t,steady,turn,side,jump,seat);
    arm(1,reach,wave,t,steady,turn,side,jump,seat);
    head(blink?art.blink:art.head,turn,dir,tilt,side);
    ink.restore();
    const c=ink.canvas;
    card.clearRect(0,0,c.width,c.height);
    card.drawImage(c,0,-3);card.drawImage(c,0,4);
    card.drawImage(c,-3,0);card.drawImage(c,3,0);
    card.globalCompositeOperation='source-in';
    card.fillStyle='#fff3d5';card.fillRect(0,0,c.width,c.height);
    card.globalCompositeOperation='source-over';
    card.drawImage(c,0,0);
    sheet.material.map.needsUpdate=true;
  };
};

'use strict';

window.PaperWalks.orlando = function (k) {
  const {T,world,group,box,poly,disc,beam,cyl,label,print,tab,animate}=k;
  const glow=(g,x,y,z,r,c,opacity=.55)=>{
    const light=k.glow(g,x,y,z,r,c,opacity);
    animate(light,(_,t)=>{ light.material.opacity=opacity*(.105+.895*ramp(72,80,t)) });
    return light;
  };
  const {sin,cos,PI,min,max,sqrt,atan2}=Math;
  const snow=0xfff8e3, ice=0xbdd9ea, blue=0x7899bc, slate=0x3b485c, ink=0x202c42,
    pine=0x184743, fir=0x317067, bark=0x512f2b, oak=0x86513a, brick=0xa0503c,
    red=0xc53337, brass=0xcf9040, gold=0xffd381, cream=0xffe5b6,
    light='!#ffd47f', flame='!#fff1ac', frost='!#a3ecff';
  const rnd=i=>{let q=sin(6573.441*i+21.63)*5445.332;return q-Math.floor(q)};
  const ramp=(a,b,t)=>{let q=max(0,min(1,(t-a)/(b-a)));return q*q*(3-2*q)};
  const hinge=(x,z,at,yaw=0,time=1.25)=>{const h=group(world,x,0,z);h.rotation.y=yaw;return tab(0,0,0,at,time,-1,h)};
  const cruise=(81.38-10.21)/60;
  const integral=u=>u*u*u*(1-.5*u);
  const browse=t=>-1.85+1.34*min(10,t)+2*(cruise-1.34)*integral(max(0,min(1,(t-8)/2)))+
    cruise*max(0,min(t,72)-10)-6*cruise*integral(max(0,min(1,(t-66)/6)));
  const when=x=>x<10.21?(x+1.85)/1.34:9+(x-10.21)/cruise;
  const start=x=>min(63.45,max(.05,when(x-8.41)));
  const beyond=27;
  const bar=(g,x,y,X,Y,z,width,color)=>beam(g,x,y,z,X,Y,z,.5*width,color,6);
  const loop=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
  const sides=[-1,1];
  const shape=(g,x,y,z,pts,c,d=.04)=>poly(g,pts.map(([u,v])=>[x+u,y+v]),z,c,d);
  const oval=(g,x,y,z,r,h,c,n=18)=>{const p=group(g,x,y,z);p.scale.y=h/r;disc(p,0,0,0,r,c,n);return p};

  const bend=x=>.58*sin(.338*x-.45)+.32*cos(.566*x)-.91*ramp(66,81,x);
  box(world,42,-.27,-47,188,.46,170,0x829fb4);
  let ground=group(world,42,-.038,-29);
  ground.rotation.x=-PI/2;
  print(ground,0,0,0,172,118,(c,w,h)=>{
    let g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#18283f');g.addColorStop(.58,'#354d6c');
    g.addColorStop(.678,'#6c8293');g.addColorStop(.746,'#827c7c');
    g.addColorStop(.796,'#9a9285');g.addColorStop(1,'#748197');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    loop(3200,i=>{
      let u=rnd(i+2)*w,v=(.63+.25*rnd(i+48))*h;
      c.fillStyle=i%2?'#f4f5f51e':'#1734590c';
      c.beginPath();c.ellipse(u,v,2+11*rnd(-i),.75+rnd(i),0,0,7);c.fill();
    });
  },1536);
  let sky=print(world,40,9,-20.81,172,20,(c,w,h)=>{
    let gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#152137');gradient.addColorStop(.42,'#223e62');
    gradient.addColorStop(.73,'#466985');gradient.addColorStop(1,'#405577');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    let amber=c.createRadialGradient(.724*w,h*.577,0,.724*w,h*.577,h*.929);
    amber.addColorStop(0,'#e5b68f77');amber.addColorStop(1,'#eeaf8800');
    c.fillStyle=amber;c.fillRect(0,0,w,h);
    loop(90,j=>{
      let x=rnd(57*j)*w,y=(.31+.364*rnd(j))*h;
      c.fillStyle=x>.57*w?'#ffd4a020':'#baceec16';
      c.beginPath();c.moveTo(x-.147*h,y);
      for(let i=0;i<9;i++)c.lineTo(x+(.028*i-.113)*h,y-h*.026*(1+.77*sin(j+i)));
      c.lineTo(x+.233*h,y);c.closePath();c.fill();
    });
    loop(1000,j=>{
      c.fillStyle=j%4?'#ddd6ab88':'#fff0b9dd';
      c.fillRect(rnd(j+63)*w,rnd(-j)*h*.751,1+rnd(j)*1.8,1+rnd(j)*1.8);
    });
    for(let d=0;d<3;d++){
      c.beginPath();c.moveTo(0,h);
      loop(220,i=>c.lineTo(i*w/219,h*(.716+.084*d+.039*sin(i*.396+d)+.073*rnd(i-d))));
      c.lineTo(w,h);c.closePath();c.fillStyle=['#445774','#354760','#2c3f5b'][d];c.fill();
    }
  },3072,true);
  sky.material.fog=false;
  function daylight(sunset){
    const sheet=print(world,40,9,sunset?-20.78:-20.74,172,20,(ctx,w,h)=>{
      const gradient=ctx.createLinearGradient(0,0,0,h);
      let colors=sunset?['#6a668f','#c98c96','#ffb46b','#ffe2aa']:['#3b95d1','#6bb9eb','#a1d6ed','#e6e9d5'];
      colors.forEach((c,i)=>gradient.addColorStop([0,.419,.684,1][i],c));
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      loop(42,j=>{
        const x=rnd(881+j)*w,y=(.155+.644*rnd(j-421))*h;
        const r=(.055+.118*rnd(73*j))*h;
        ctx.beginPath();ctx.moveTo(x-r,y);
        ctx.bezierCurveTo(x-r,y-r*.24,x-r*.76,y-r*.31,x-r*.57,y-r*.274);
        ctx.bezierCurveTo(x-r*.25,y-r*.71,x+r*.07,y-r*.52,x+r*.242,y-r*.338);
        ctx.bezierCurveTo(x+r*.57,y-r*.415,x+r*.62,y-r*.217,x+r*.646,y-r*.224);
        ctx.bezierCurveTo(x+r*.87,y-r*.26,x+r,y-.11*r,x+r,y);
        ctx.closePath();
        ctx.fillStyle=sunset?'#ffeab960':'#fffff7bc';ctx.fill();
        ctx.beginPath();ctx.moveTo(x-r,y);
        ctx.lineTo(x-.117*r,y-.158*r);ctx.lineTo(x+.189*r,y-.096*r);
        ctx.lineTo(x+.381*r,y-.166*r);ctx.lineTo(x+r,y);
        ctx.fillStyle=sunset?'#e4695577':'#c0d9ed99';ctx.fill();
      });
      loop(17000,i=>{
        ctx.fillStyle=i%2?'#48667612':'#f7efa91a';
        ctx.fillRect(rnd(111*i)*w,rnd(i)*h,1.4,1.2);
      });
    },3584,true);
    Object.assign(sheet.material,{transparent:true,depthWrite:false,alphaTest:0,alphaToCoverage:false,fog:false});
    sheet.renderOrder=sunset?-8:-7;
    return sheet;
  }
  const noon=daylight(false),twilight=daylight(true);
  const palette=(a,b,c)=>[a,b,c].map(v=>new T.Color(v));
  const heavens=palette(0xfff8ee,0xffccaf,0xe0edff);
  const haze=palette(0xaed5e4,0xc59e8a,0x253453);
  const skylight=palette(0xfff8ed,0xffd9be,0xc7dcff);
  const bounce=palette(0xd8c4ae,0xbd8481,0xb593b8);
  const rim=palette(0xa3dcff,0xffab83,0x98cfff);
  const lampInk=box(world,0,-.551,0,.01,.01,.01,light).material;
  animate(sky,(_,t)=>{
    const eve=ramp(72,75.8,t),night=ramp(75.8,81.1,t);
    noon.material.opacity=1-eve;twilight.material.opacity=1-night;
    noon.visible=eve<1;twilight.visible=eve>0&&night<1;
    const tint=(target,p)=>target.copy(p[0]).lerp(p[1],eve).lerp(p[2],night);
    tint(world.background,haze);tint(world.fog.color,haze);
    tint(k.sky.color,skylight);tint(k.sky.groundColor,bounce);
    tint(k.keyLight.color,heavens);tint(k.edge.color,rim);
    k.sky.intensity=2.051-.431*eve-.06*night;
    k.keyLight.intensity=2.253-.36*eve-.043*night;
    k.edge.intensity=.874+.34*eve+.006*night;
    lampInk.color.setScalar(.43+.32*eve+.25*night);
  });
  loop(3,j=>{
    let rim=[[-24,-.21],[113,-.21]];
    loop(72,i=>{
      let x=113-1.925*i;
      rim.push([x,2.63-.711*j+1.257*sin(.51*x+j)+1.743*rnd(13*i+j)]);
    });
    poly(world,rim,-19.287+j*1.143,[0x273c58,0x293952,0x16283f][j],.033);
  });
  const flat=group(world);flat.rotation.x=-PI/2;
  function border(x,d){
    return bend(x)+d*(1.91+.089*sin(x*2.7)+.18*sin(x*1.21)+.66*ramp(64,70,x));
  }
  function ribbon(offset,z,c){
    let pts=[];
    for(const s of sides)loop(226,i=>{
       let x=-12+(s<0?i:225-i)*.52;
       pts.push([x,-border(x,s)-s*offset]);
    });
    poly(flat,pts,z,c,.006);
  }
  ribbon(.4,-.024,0xb4a394);ribbon(.085,-.013,0x61555a);ribbon(0,-.005,0x796f75);
  loop(5,j=>loop(119,i=>{
    let x=-8+i*.912+.44*(j%2),z=bend(x)+(j-2)*.654;
    let g=group(flat,x,-z,-.002+.0002*j);
    g.rotation.z=-.14*cos(.338*x-.45)+.135*sin(.566*x);
    let w=.395+.039*rnd(17*i+j),h=.251+.045*rnd(i-j);
    poly(g,[[-w,-h*.73],[-w+.1,-h],[w*.77,-h],[w,-h*.44],[w-.026,h*.73],[w-.142,h],[-w+.076,h],[-w,h*.63]],0,
        [0x9e9690,0xac9b8e,0x897f80,0xaea29c,0x95898a][Math.floor(5*rnd(67*j+i))],.008);
  }));
  function pool(x,z,r,c){
    let p=group(flat,x,-z,.008);
    let pool=print(p,0,0,0,r*2,r*1.3,(ctx,w,h)=>{
       ctx.scale(w,h);let g=ctx.createRadialGradient(.5,.5,0,.5,.5,.475);
       g.addColorStop(0,c);g.addColorStop(1,'#a6bfc800');
       ctx.fillStyle=g;ctx.fillRect(0,0,1,1);
    },128,true);
    Object.assign(pool.material,{transparent:true,depthWrite:false,alphaTest:.004,opacity:.32});
  }

  function wreath(g,x,y,z,r){
    let q=group(g,x,y,z);q.scale.setScalar(r);
    loop(15,i=>{
      let a=i*PI*2/15,t=group(q,.79*sin(a),.79*cos(a),i*.006);
      t.rotation.z=-a+.84;
      poly(t,[[0,-.47],[-.22,.018],[-.139,.312],[0,.491],[.218,.039]],0,i%2?pine:fir,.066);
      if(i%3===0)disc(t,.04,.09,.109,.124,red,7);
    });
    for(let d of sides)poly(q,[[0,.774],[d*.407,1.021],[d*.431,.547]],.264,red,.039);
    disc(q,0,.777,.28,.158,brass,8);
  }
  function tree(x,z,h,i,early=false){
    let dark=z< -10;
    let at=early?-1.4:start(x)-.53;
    if(!early){
      if(x>-6&&x<0)at=1.23;
      if(x>4&&x<11)at=x<7?2.64:2.91;
      if(x>12&&x<16)at=z<-6?6.92:5.12;
      if(x>20&&x<30)at=x<25?8.57:13.29;
      if(x>34&&x<36)at=19.61;
      if(x>63&&x<70)at=x<67?53.58:54.01;
      if(x>70&&x<73)at=54.86;
      if(x>87)at=60.49+(x-87)*.337;
    }
    let p=hinge(x,z,at,.071*sin(i),1.04);
    let f=group(p);f.scale.setScalar(h);
    box(f,0,.118,-.031,.038,.236,.047,dark?0x23364a:bark);
    loop(dark?3:4,j=>{
      const w=.273-j*(dark?.065:.049),y=.131+j*(dark?.223:.169);
      let cut=group(f,0,y,.025*j);
      for(let d of sides){
        const wing=group(cut);wing.rotation.y=d*.38;
        let points=[[0,.366],[d*w*.726,.131],[d*w*.653,.137],[d*w,.001],[d*w*.58,.051],[d*w*.61,.023],[0,.079]];
        poly(wing,points,0,dark?(d<0?0x28445b:0x182c3d):(d<0?fir:pine),.009);
        if(!dark){
          poly(wing,[[0,.369],[d*w*.627,.163],[d*w*.56,.166],[d*w*.909,.067],[d*w*.633,.091],[d*w*.392,.086],[0,.127]],
               .009,d<0?snow:ice,.008);
          poly(wing,[[0,.126],[d*w*.392,.085],[d*w*.633,.09],[d*w*.909,.066],
                     [d*w*.627,.078],[d*w*.395,.073],[0,.114]],.012,d<0?ice:blue,.005);
          if(d<0)poly(wing,[[0,.354],[-.01,.129],[-.001,.128]],.014,0xfffdf3,.005);
        }
      }
    });
  }
  loop(31,i=>tree(-8+i*3.65,-14.24-1.21*rnd(i),3.9+4*rnd(22-i),i,true));
  for(let [x,z,h] of [[-8.74,-3.14,5],[-5.17,-11.26,6.3],[2.71,-10.1,4.9],[5.5,-11.63,6.1],[9.1,-11.39,7],[13.42,-10.32,4],
      [14.84,-2.17,2.58],[21.72,-1.67,2.11],[27.21,-1.86,2.185],[35.4,-1.84,2.621],
      [37,-11.38,5.1],[42,-11.39,4.5],
      [46.36,-5.59,4.97],[47.44,-2.86,4.06],[49.07,-4.18,4.2],
      [61.68,-3.33,4.82],[64.27,-4.337,6.3],[65.59,-5.96,7.6],
      [68.32,-9.41,4.5],[69.42,-7.26,6.2],[71.56,-9.37,7.4],[73.84,-10.73,5.08]]){
      tree(x>=37?x+beyond:x,z,h,Math.floor(9*x));
  }
  function lamp(x,z,i,at){
    let p=hinge(x,z,at,0,.94);
    cyl(p,0,.155,0,.138,.242,.31,ink,8);
    cyl(p,0,1.234,0,.044,.079,1.96,ink,8);
    for(let y of [.341,1.862,2.094])cyl(p,0,y,0,.102,.102,.051,brass,8);
    let housing=group(p,0,2.147,0);housing.rotation.y=PI/4;
    cyl(housing,0,-.027,0,.184,.072,.141,ink,8);
    cyl(housing,0,.005,0,.209,.207,.069,ink,4);
    cyl(housing,0,.048,0,.195,.194,.034,brass,4);
    cyl(housing,0,.25,0,.241,.164,.453,flame,4);
    for(let a=0;a<2*PI-.1;a+=PI/2)
        beam(housing,.18*cos(a),0,.18*sin(a),.258*cos(a),.489,.258*sin(a),.023,ink);
    cyl(housing,0,.455,0,.286,.285,.038,brass,4);
    cyl(housing,0,.5,0,.317,.317,.081,ink,4);
    cyl(housing,0,.636,0,.045,.363,.212,snow,4);
    cyl(housing,0,.759,0,.023,.063,.11,brass,6);
    glow(p,0,2.388,.211,2.31,0xff982a,.51);
    if(i%2===0)wreath(p,0,1.672,.132,.343);
    pool(x,z,1.19,'#ffce88');
  }
  [[3.08,-1.59,-.99],[13.44,-1.89,4.86],[20.88,-1.17,8.19],[28.065,-1.493,13.53],
   [36.38,-1.63,19.98],[40.9,-1.52,25.31],[46.41,-1.43,29.89],[51.66,-1.84,34.19],
   [57.16,-1.49,38.93],[62.56,-1.45,43.53],[70.64,-2.62,50.68],[76.89,-2.14,57.88],
   [84.89,-3.4,60.44]].forEach(([x,z,at],i)=>lamp(x,z,i,at));
  loop(53,i=>{
    let x=-4+1.795*i,z=border(x,1)+1.67+.29*cos(i);
    if([1,4,5,8,10,11,14,15,18,19,22,24,26,29,32,35,37,39,41,44,47,50,52].includes(i))return;
    if(i===6||i===7||i===12||i===13||i===20||i===40){
      const a=hinge(x,border(x,1)+.87,start(x)+1.35,.28*sin(i),1.05);
      if(i<10){
        const w=i===6?1.31:.941,h=i===6?.64:.53;
        box(a,0,h*.5,0,w,h,.642,i===6?0x904025:0x1f695b);
        for(const s of sides){
          box(a,s*w*.37,h*.5,.002,.069,h+.039,.697,0x51291d);
          box(a,s*w*.37,h*.57,.355,.117,.115,.044,gold);
          if(s>0)box(a,0,h*.48,.331,w+.03,.027,.012,brass);
          box(a,s*.133,h+.09,0,.044,.167,.08,oak)
        }
        box(a,0,h+.16,0,.309,.044,.081,oak);
        const tag=group(a,.104,h*.68,.357);
        tag.rotation.z=-.34;box(tag,0,0,0,.227,.151,.029,cream);
        for(let r=0;r<3;r++)box(tag,0,r*.026-.023,.02,.14,.009,.011,red)
      }else if(i<16){
        const gift=(x,z,h,w,c,d)=>{
          const f=group(a,x,0,z);
          box(f,0,h/2,0,w,h,w*.69,c);
          box(f,0,h-.052,0,w+.071,.136,w*.69+.067,c);
          box(f,0,h/2+.015,0,.083,h+.053,w*.69+.097,d);
          box(f,0,h/2+.015,0,w+.096,h+.038,.087,d);
          disc(f,0,h+.078,.096,.062,d,8);
          for(const q of sides){
            const v=group(f);v.rotation.y=q*.17;
            poly(v,[[0,h],[q*w*.21,h+.161],[q*w*.313,h+.05],[q*w*.25,h]],.071,d);
          }
        };
        gift(-.348,.11,.487,.687,i===12?0xff9899:0x1b8568,cream);
        gift(.418,-.112,.681,.526,i===12?0x2e826b:0xaf395e,gold);
      }else{
        cyl(a,0,.202,0,.36,.309,.404,oak,12);
        cyl(a,0,.609,0,.309,.36,.411,oak,12);
        for(const y of [.14,.648])cyl(a,0,y,0,.356,.356,.049,slate,12);
        cyl(a,0,.815,0,.326,.329,.045,brass,12);
        cyl(a,0,.843,0,.287,.287,.024,0xd69a68,12)
      }
      return;
    }
    let p=hinge(x,z,start(x)+1.79,.32*sin(i),.88);
    let w=.24+.41*rnd(123-i),h=.119+.212*rnd(17*i);
    poly(p,[[-w,0],[-w*.81,h*.73],[-w*.25,h],[w*.47,h*.91],[w,0]],0,i%3?blue:slate,.167);
    poly(p,[[-w*.97,h*.28],[-w*.679,h*.962],[-w*.27,h*1.14],[w*.437,h*1.024],[w*.982,.216*h],[.131*w,h*.452]],.039,0x91a493,.201);
    if(i%4!==1)for(let d of sides){
       let sprig=group(p,.37*w*d,.016,.091);sprig.rotation.z=-d*(.441+.511*rnd(i));
       sprig.scale.setScalar(.73+.535*rnd(71*i+d));
       for(let j=-2;j<=2;j++){
         let leaf=group(sprig,0,0,.024*j);leaf.rotation.z=.434*j;
         let len=.326+.198*rnd(23*i+j);
         poly(leaf,[[0,0],[-.087,.21],[-.048,.234],[-.071,len*.687],[0,len],[.093,.219]],0,j%2?pine:fir,.021);
         bar(leaf,0,.04,0,len*.795,.012,.012,0x86b59a);
       }
       for(let j=0;j<3;j++)disc(sprig,.091*sin(j*2.094),.144+.073*cos(j*2.094),.112+.006*j,.063,j?red:0xef6945,7);
    }
  });

  function arch(p,x,y,z,r,w,depth,n,stone,cap,pointed=false){
    const pt=(a,h)=>[x+h*cos(a),y+h*(pointed?1.27*sqrt(1-Math.abs(cos(a))):sin(a))];
    loop(n,j=>{
      let a=j*PI/n,b=(j+1)*PI/n,middle=j===(n-1)/2;
      poly(p,[pt(a,r),pt(a,r+w),pt(b,r+w),pt(b,r)],z,stone[j%stone.length],depth);
      if(middle)poly(p,[pt(a+.003,r-.093),pt(a+.003,r+w+.081),pt(b-.003,r+w+.081),pt(b-.003,r-.093)],z+.038,cap,.081);
      if(!pointed&&a>.19&&b<PI-.19)poly(p,[pt(a,r+w),pt(a,r+w+.114),pt(b,r+w+.114),pt(b,r+w)],z+.025,snow,depth+.06);
    });
  }
  function pedestal(g,x,h,w,z){
    let n=Math.ceil(h/.31);
    loop(n,i=>{
      box(g,x,(i+.5)*h/n,z,w,h/n-.006,.768,[0x857a76,0x78685f,0x978579,0x9e9385][i%4]);
      box(g,x+(i%2?-.134:.153),(i+.5)*h/n,z+.391,.023,h/n,.024,slate);
    });
    box(g,x,h,z,w+.179,.166,.967,0xb99f82);
    box(g,x,h+.108,z,w+.222,.088,1.004,snow);
    box(g,x,.139,z,w+.138,.278,.973,slate);
  }
  {
    let p=hinge(.07,-2.64,-.54,.059,1.27);
    for(let d of sides)loop(4,i=>{
      let x=d*(1.62-.411*i),h=4.379+.355*i;
      box(p,x,(h+3.953)/2,-.058,.41,h-3.953,.652,i%2?0x857368:0x948374);
      box(p,x,h,-.058,.5,.089,.725,0xb6a493);
    });
    box(p,0,5.369,-.056,.426,.964,.682,0x948374);
    box(p,0,5.876,-.056,.498,.086,.763,0xb6a493);
    arch(p,0,2.595,.3,1.721,.647,.804,24,[0x857368,0xa18a75,0x766859,0x948374],cream,true);
    poly(p,[[-.438,4.49],[0,4.806],[.438,4.49],[.438,3.613],[-.438,3.613]],.272,0x8b7665,.343);
    for(let d of sides){
      pedestal(p,d*2.093,3.384,.737,0);
      box(p,d*2.093,3.632,-.061,.72,.602,.649,0x948374);
      box(p,d*2.093,3.973,-.061,.767,.082,.762,0xb6a493);
      beam(p,d*.623,4.477,.216,d*.623,4.477,.685,.032,ink);
      bar(p,d*.623,4.477,d*.623,4.089,.685,.053,ink);
      loop(16,i=>{
        const x=2.275*(1-((i+.45)/16)**1.36),y=2.595+2.963*sqrt(1-x/2.336);
        oval(p,d*x,y,.412+.005*i,.242,.112,i%2?0x1d5041:0x254234,9).rotation.z=-d*(.483+.762*x/2.336);
        if(i%2===0)disc(p,d*x,y,.503,.037,red,7);
      });
    }
    const sign=group(p,0,4.177,.604);
    box(sign,0,-.207,.082,3.049,.476,.105,0x153137);
    label(sign,'Hogsmeade',0,-.213,.16,2.981,.529,'#ffe096','bold Georgia');
    print(sign,0,-1.017,.085,2.568,1.22,(c,w,h)=>{
      c.scale(w/400,h/240);
      c.fillStyle='#183137';c.fillRect(0,0,400,240);
      c.globalCompositeOperation='destination-out';
      c.beginPath();c.moveTo(13,118);c.bezierCurveTo(50,-21,344,-28,387,109);
      for(const [x,y] of [[369,109],[369,87],[362,87],[362,110],[337,114],[318,94],[302,110],[302,69],
         [295,69],[295,112],[273,105],[271,84],[263,84],[263,105],[221,105],[212,73],[202,72],[200,37],
         [195,72],[187,73],[181,106],[155,103],[155,91],[146,91],[146,106],[125,100],[116,81],[112,97],
         [91,93],[91,59],[78,59],[78,93],[56,88],[56,68],[47,68],[47,91],[29,97]])c.lineTo(x,y);
      c.closePath();c.fill();
      c.beginPath();c.moveTo(105,167);c.bezierCurveTo(137,125,230,117,269,132);
      for(const [x,y] of [[291,124],[294,139],[310,147],[338,143],[328,157],[315,161],[323,165],
        [297,169],[273,167],[260,179],[269,196],[278,192],[286,203],[257,208],[239,184],[222,184],
        [229,204],[241,212],[217,217],[200,186],[164,183],[149,197],[157,207],[136,209],[127,195],
        [133,181],[117,181],[106,207],[120,214],[93,215],[88,198],[99,180],[80,166],[73,177],
        [65,168],[72,151],[88,157]])c.lineTo(x,y);
      c.closePath();c.fill();
      for(let x of [39,360]){
        c.beginPath();
        loop(12,i=>{
          const r=i%2?4:17;c.lineTo(x+r*cos(i*PI/6),202+r*sin(i*PI/6));
        });
        c.closePath();c.fill();
      }
      c.globalCompositeOperation='source-over';c.strokeStyle='#183137';c.lineWidth=4;
      c.beginPath();c.arc(191,163,14,0,2*PI);c.stroke();
      c.fillRect(189,127,4,57);c.fillRect(176,140,31,4);c.fillRect(180,132,22,4);
    },1024);
    box(sign,0,-1.754,.078,2.569,.294,.082,0x183137);
    label(sign,'PLEASE RESPECT THE SPELL LIMITS',0,-1.754,.129,2.532,.243,0xffe9bf);
    animate(sign,a=>{sign.rotation.x=.069*sin(1.87*a)});
  }

  function steam(g,x,y,z,size,n=6){
    loop(n,i=>{
      const p=group(g,x,y,z);
      const c=i%2?ice:snow;
      oval(p,-.12,.079,.015,.32,.243,c,11);
      disc(p,.12,.087,.032,.302,c,11);
      disc(p,.074,.226,.038,.242,c,11);
      animate(p,age=>{
        let u=(age*.379+i/n)%1;
        let f=ramp(0,.32,age)*ramp(0,.156,u)*ramp(1,.726,u);
        p.visible=f>.002;
        p.position.set(x+size*(1.34*u*u+.142*u*sin(u*11+i)),y+size*2.095*u,z+.039*i);
        p.scale.setScalar(max(.001,size*f*(.33+u)));
        p.rotation.z=.31*sin(6*u+i);
      });
    });
  }
  {
    let p=hinge(8.025,-3.772,.79,-.158,1.572);
    p.scale.x=-1;
    for(let d of sides)box(p,0,.121,.596*d,9.783,.092,.091,ink);
    loop(18,i=>box(p,(i-8.5)*.531,.052,0,.193,.09,1.739,oak));
    box(p,0,1.148,0,8.936,.382,1.376,0x471f2a);
    box(p,0,1.346,0,9.042,.132,1.523,ink);
    box(p,0,1.442,0,9.011,.077,1.467,brass);
    for(let [x,r] of [[-3.984,.348],[-3.206,.348],[-2.025,.749],[-.386,.749],[1.266,.749],[2.748,.486],[3.881,.486]]){
      let w=group(p,x,.171+r,.778);
      disc(w,0,0,.057,r,ink);
      disc(w,0,0,.086,r*.916,0xa97450);
      disc(w,0,0,.123,r*.82,0x351e29);
      loop(12,i=>{
        let a=i*PI/6;
        bar(w,0,0,.855*r*cos(a),.855*r*sin(a),.146,r*.09,red);
      });
      disc(w,0,0,.183,r*.257,red,14);
      disc(w,0,0,.204,r*.111,brass,9);
    }
    bar(p,-2.027,.71,1.268,.71,1.021,.144,0x8997a1);
    bar(p,-3.831,1.01,-.386,.71,1.041,.102,0xdcc4a0);
    for(let x of [-2.025,-.386,1.266])disc(p,x,.71,1.096,.095,ink,9);
    const barrel=group(p,-.996,2.274,0);
    barrel.rotation.z=PI/2;
    cyl(barrel,0,0,0,.842,.842,5.78,red,24);
    cyl(barrel,0,2.491,0,.862,.862,1.119,ink,24);
    for(let y of [-2.43,-1.295,-.16,.975,2.034,2.961]){
      cyl(barrel,0,y,0,.875,.875,.09,0x5e2631,24);
      cyl(barrel,0,y+.019,0,.886,.886,.028,brass,24);
    }
    let face=group(p,-4.074,2.274,0);face.rotation.y=-PI/2;
    disc(face,0,0,0,.867,ink,28);
    disc(face,0,0,.027,.771,brass,28);
    disc(face,0,0,.061,.723,0x243042,28);
    loop(12,i=>disc(face,.638*sin(i*PI/6),.638*cos(i*PI/6),.102,.041,0x76828b,7));
    disc(face,0,0,.138,.341,ink);
    bar(face,-.221,.144,.221,-.144,.152,.037,0x414956);
    bar(face,-.22,-.144,.22,.144,.157,.037,0x414956);
    disc(face,0,-.858,.184,.232,ink,18);
    disc(face,0,-.858,.215,.169,flame,18);
    glow(face,0,-.858,.276,1.086,0xffb152,.476);
    const headboard=group(face,0,0,.199);headboard.scale.x=-1;
    label(headboard,'5972',0,.392,.037,.691,.216,snow);
    print(headboard,0,.753,.042,1.664,.581,(c,w,h)=>{
      c.translate(w/2,h*1.927);
      c.fillStyle='#812031';c.strokeStyle='#d5a76e';c.lineWidth=w*.011;
      c.beginPath();c.arc(0,0,h*1.87,-PI/2-.838,-PI/2+.838);
      c.arc(0,0,h*1.321,-PI/2+.838,-PI/2-.838,true);c.closePath();c.fill();c.stroke();
      for(const [text,r] of [['HOGWARTS',1.716],['EXPRESS',1.447]]){
        c.font='bold '+h*.238+'px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffdeb4';
        [...text].forEach((letter,j)=>{
          c.save();c.rotate((j-.5*(text.length-1))*.143);c.fillText(letter,0,-h*r);c.restore();
        });
      }
    },384);
    box(p,-4.53,1.09,0,.291,.352,1.839,red);
    for(let d of sides){
      let q=group(p,-4.689,1.061,d*.653);q.rotation.z=PI/2;
      cyl(q,0,0,0,.158,.158,.219,slate,12);
    }
    cyl(p,-3.438,3.482,0,.285,.194,.859,ink,12);
    cyl(p,-3.438,3.901,0,.358,.34,.165,brass,12);
    cyl(p,-3.438,3.997,0,.308,.292,.062,0x302738,12);
    steam(p,-3.438,4.022,0,1.307,8);
    for(let x of [-1.78,.511]){
      cyl(p,x,3.196,0,.202,.389,.548,brass);
      cyl(p,x,3.515,0,.113,.213,.143,0xeab567);
    }
    for(let d of sides){
      beam(p,-3.655,2.436,.916*d,1.861,2.436,.916*d,.036,brass);
      for(let j=0;j<6;j++)beam(p,j-3.428,2.436,.736*d,j-3.428,2.436,.943*d,.037,brass);
    }
    for(let x of [-3.486,1.456]){
      disc(p,x,1.717,.882,.161,ink,14);disc(p,x,1.717,.918,.112,flame,12);
      glow(p,x,1.72,.964,1.27,0xffaf47,.78);
    }
    box(p,3.192,2.583,0,2.481,2.229,1.583,0x9f2432);
    box(p,3.194,3.73,0,2.64,.138,1.812,ink);
    box(p,3.194,3.85,0,2.738,.117,1.882,0x2d2b31);
    for(let i of [-1,0,1]){
      const x=3.186+.699*i;
      box(p,x,2.934,.817,.593,1.166,.089,ink);
      box(p,x,2.997,.878,.484,.93,.049,light);
      box(p,x,3.089,.919,.499,.067,.044,oak);
      box(p,x,2.999,.917,.043,.94,.041,oak);
      box(p,x,2.351,.901,.609,.104,.21,brass);
    }
    box(p,3.19,1.911,.836,2.24,.591,.098,0x771c25);
    box(p,3.19,1.911,.899,2.154,.513,.047,0x95232d);
  }

  function windowPane(p,x,y,z,w,h,trim,c=light,lead=true){
    box(p,x,y,z,w+.155,h+.176,.149,trim);
    box(p,x,y,z+.086,w,h,.043,c);
    if(lead){
      let pane=group(p,x,y,z+.127);
      pane.scale.set(w,h,1);
      for(let d of sides)for(let i=-2;i<=2;i++){
        let x1=max(-.5,-.5+.333*i),x2=min(.5,.5+.333*i);
        bar(pane,x1,d*(x1-.333*i),x2,d*(x2-.333*i),.007*d,.027,trim);
      }
    }
    box(p,x,y,z+.145,.052,h+.012,.048,trim);
    box(p,x,y+.16*h,z+.149,w+.018,.062,.038,trim);
    box(p,x,y-.5*h-.096,z+.103,w+.247,.139,.293,trim);
    box(p,x,y-.5*h-.024,z+.162,w+.229,.063,.24,snow);
  }
  function chimney(p,x,y,z,h,w=.547){
    box(p,x,y+h/2,z,w,h,w,brick);
    let n=Math.floor(h/.213);
    loop(n,i=>{
      box(p,x,y+.213*i,z+w*.5+.009,w+.014,.029,.026,0xd1916a);
      box(p,x+.089*(i%2?1:-1),y+.213*i+.103,z+w*.5+.019,.028,.179,.023,0x703932);
    });
    box(p,x,y+h,z,w+.188,.169,w+.183,oak);
    box(p,x,y+h+.107,z,w+.213,.106,w+.216,snow);
    for(let d of sides)cyl(p,x+.136*d,y+h+.242,z,.123,.102,.284,brick,7);
  }
  function gable(p,x,y,z,w,h,depth,wall,trim,dormer=false){
    const r=w*.5;
    let t=group(p,x,y,z);
    poly(t,[[-r,0],[0,h],[r,0]],0,wall,depth);
    const small=dormer?.57:1,e=.088*small;
    box(t,0,e*.49,.077,w-.018,e*1.43,.156,trim);
    box(t,0,.451*h,.101,.096*small,.875*h,.104,trim);
    const band=(lo,hi,z,d,c)=>{
      const edge=r+.018*z;
      poly(t,[[-edge,lo],[0,h+lo],[edge,lo],[edge,hi],[0,h+hi],[-edge,hi]],z,c,d);
    };
    const lip=dormer?.219:.405;
    band(-e,.41*e,lip,depth+lip+.082,slate);
    band(.41*e,2.51*e,lip+.024,depth+lip+.133,snow);
    band(-1.23*e,.01*e,lip+.056,.069,trim);
    band(.03*e,.59*e,lip+.071,.057,ice);
    for(let d of sides){
      const n=dormer?3:8;
      loop(n,j=>{
        let u=(j+.139)/n,v=(j+.812)/n;
        const y=(u,j)=>h*(1-u)+e*j;
        poly(t,[[d*r*u,y(u,.54)],[d*r*v,y(v,.54)],[d*r*v,y(v,.72)],
          [d*r*(u+v)*.5,y((u+v)*.5,.886+.478*rnd(j+h))],[d*r*u,y(u,.76)]],
          lip+.052,ice,.034);
      });
      if(!dormer){
        bar(t,d*.089*r,.127*h,d*.607*r,.382*h,.132,.086,trim);
        bar(t,d*.286*r,.041,d*.286*r,h*.678,.116,.06,trim);
      }
    }
    if(!dormer)windowPane(t,0,h*.39,.171,min(.734,r*.59),h*.442,trim,light,false);
  }
  function blade(p,x,y,z){
    const porch=group(p,x,y,z);
    poly(porch,[[-1.017,0],[0,2.463],[1.017,0]],.043,0x231c21,.867);
    for(let d of sides){
      bar(porch,d*1.112,-.093,0,2.486,.123,.168,0x382b28);
      bar(porch,d*1.196,-.127,d*.028,2.558,.049,.117,snow);
      bar(porch,d*.847,0,-d*.513,.976,.137,.094,oak);
    }
    let t=group(porch,0,1.513,.343);
    animate(t,a=>{t.rotation.z=.057*sin(a*2.46);t.rotation.y=.186+.109*sin(a*1.51)});
    for(let i of [-1,0,1]){
      let broom=group(t,0,-.523,.089+.021*i);broom.rotation.z=.597*i;
      box(broom,0,.063,0,.047,1.015,.021,0xb97b4b);
      poly(broom,[[-.022,-.173],[-.134,-.561],[.134,-.561],[.022,-.173]],.025,0xa9673b,.029);
      box(broom,0,-.267,.043,.175,.046,.025,brass);
      for(let d of sides)bar(broom,d*.033,-.304,d*.079,-.543,.048,.014,0xd5924d);
    }
  }

  function bay(p,x,z,width,trim,candy){
    const q=group(p,x,0,z);
    for(let j of [-1,0,1]){
      const pane=group(q,j*width*.348,0,j?.24:.43);
      pane.rotation.y=j*.65;
      const w=j?width*.363:width*.442;
      box(pane,0,1.27,0,w,2.524,.105,trim);
      box(pane,0,1.496,.083,w-.078,1.567,.063,light);
      if(candy)confectionery(pane,w,j===0,x>0);
      for(let k of sides)box(pane,w*.469*k,1.49,.16,.051,1.604,.083,trim);
      if(!candy){
        box(pane,0,1.49,.16,.051,1.604,.083,trim);
        for(const d of sides){
          const x=d*w*.224;
          poly(pane,[[x-w*.179,.755],[x+w*.181,.755],[x+w*.181,2.04],[x-w*.179,1.551]],.126,0xedac54,.015);
          poly(pane,[[x-w*.158,1.45],[x-w*.098,1.45],[x+w*.14,1.973],[x+w*.14,2.014]],.136,0xffdd91,.009);
          box(pane,x,.815,.151,w*.283,.055,.028,brass);
        }
      }
      for(let y of (candy?[.702,2.094,2.271]:[.702,1.396,2.094,2.271]))
        box(pane,0,y,.163,w,.058,.093,trim);
      box(pane,0,.413,.073,w*.841,.386,.044,brass);
      box(pane,0,.413,.109,w*.78,.312,.037,trim);
      box(pane,0,.667,.117,w+.035,.103,.197,brass);
      box(pane,0,2.421,.096,w+.039,.185,.328,trim);
      box(pane,0,2.537,.132,w+.051,.089,.291,snow);
    }
    glow(q,0,1.4,.693,1.944,0xffbe6b,.34);
  }
  function confectionery(pane,w,center,tree){
    print(pane,0,1.49,.127,w-.077,1.531,(c,W,H)=>{
      const colors=['#f16c83','#ffc748','#8b3b63','#78ccbc','#fffcdf','#b6dffa'];
      c.scale(W,H);
      c.fillStyle='#0a5044';c.fillRect(0,0,1,1);
      if(center&&tree)return;
      if(center){
        c.fillStyle='#fff9b9';
        c.beginPath();c.moveTo(.12,.98);c.lineTo(.12,.32);c.lineTo(.5,.064);c.lineTo(.88,.32);c.lineTo(.88,.98);c.fill();
        c.save();c.clip();c.fillStyle='#df3344';
        loop(5,i=>c.fillRect(.135+i*.171,.05,.073,.95));
        c.fillStyle='#572332';c.beginPath();c.roundRect(.238,.412,.524,.718,.173);c.fill();c.clip();
        loop(12,i=>{
          c.fillStyle=colors[i%6];c.beginPath();c.ellipse(.33+.312*(i%2),.47+.103*Math.floor(i/2),.141,.062,.41*(i%3-1),0,7);c.fill();
        });
        c.restore();
        c.fillStyle='#fff5b2';c.beginPath();c.ellipse(.5,.32,.306,.077,0,0,7);c.fill();
      }else for(let i=0;i<2;i++)loop(2,j=>{
        c.save();c.translate(.065+j*.489,.068+i*.489);
        c.fillStyle='#39a48e';c.fillRect(-.065,.384,.52,.057);
        c.fillStyle='#def5f2';c.beginPath();c.ellipse(.187,.03,.044,.024,0,0,7);c.fill();
        c.beginPath();c.ellipse(.187,.096,.18,.048,0,0,7);c.fill();
        c.fillStyle='#ffeed6';c.beginPath();c.roundRect(0,.098,.378,.284,.061);c.fill();c.clip();
        loop(59,n=>{
          c.fillStyle=colors[(n+j*3+i+Math.floor(rnd(22*n)*6))%6];
          c.beginPath();c.ellipse(.38*rnd(113*n),.14+.25*rnd(9*n),.048,.021,0,0,7);c.fill();
        });
        c.fillStyle='#ffffffad';c.fillRect(.04,.104,.041,.27);c.restore();
      });
    },192);
    if(center&&tree){
      box(pane,0,1.37,.168,.068,1.198,.041,0xfc97aa);
      for(let [x,y,r] of [[0,1.864,.252],[-.231,1.497,.174],[.233,1.423,.187],[-.207,1.076,.158],[.186,.967,.153]]){
        bar(pane,0,y-.262,x,y,.176,.044,cream);
        let pop=group(pane,x,y,.214);
        disc(pop,0,0,0,r,cream,22);
        print(pop,0,0,.009,2*r,2*r,(c,W,H)=>{
          c.translate(W/2,H/2);c.scale(W/2,H/2);c.lineWidth=.152;
          ['#d53246','#f19333','#2fbea8','#9e405c'].forEach((clr,i)=>{
            c.rotate(PI/2);c.strokeStyle=clr;c.beginPath();
            loop(48,j=>c.lineTo(.019*j*cos(.091*j),.019*j*sin(.091*j)));c.stroke();
          });
        },88);
        animate(pop,a=>{pop.rotation.z=(x>0?-1:1)*a*(.57+2*r)});
      }
    }
  }
  function door(p,x,z,trim){
    let a=group(p,x,0,z);
    box(a,0,1.306,0,1.343,2.612,.164,trim);
    box(a,0,1.251,.104,1.085,2.466,.13,0x392e32);
    loop(6,i=>box(a,(i-2.5)*.159,1.236,.182,.146,2.347,.078,i%2?oak:0x734636));
    windowPane(a,0,1.733,.273,.698,.796,trim,light,true);
    box(a,0,.61,.254,.787,.677,.113,trim);
    box(a,0,.61,.33,.643,.549,.051,oak);
    disc(a,.423,1.097,.363,.093,brass,11);
    wreath(a,0,2.348,.421,.312);
  }
  function icicles(p,y,z,w,n){
    loop(n,j=>{
      let x=(j+.5)*w/n-w*.5,h=.111+.226*rnd(j+7*y);
      shape(p,x,y,z,[[-.067,0],[.046,0],[.021,-h]],ice,.053);
    });
  }
  function stone(p,x,y,z,w,h){
    print(p,x,y,z,w,h,(c,W,H)=>{
      c.fillStyle='#907d6f';c.fillRect(0,0,W,H);
      let n=Math.floor(h/.286),rows=Math.floor(w/.61);
      for(let i=0;i<n;i++)for(let j=-1;j<=rows;j++){
        let d=H/n,r=W/rows,u=(j+.5*(i%2))*r;
        c.fillStyle=['#a29284','#ae9e8e','#c1ac92','#907e74','#978d84'][Math.floor(5*rnd(i*953+j))];
        c.beginPath();c.roundRect(u+1,d*i+1,r-2,d-2,d*.119);c.fill();
        c.fillStyle='#ffe9bd41';c.fillRect(u+.093*r,d*i+2,r*.74,d*.049);
      }
    },512);
  }
  function dial(p,x,y,z,r,offset=0,large=false){
    const dial=group(p,x,y,z);dial.scale.setScalar(r);
    disc(dial,0,0,.033,1.099,0x3b2321);
    disc(dial,0,0,.074,1.026,brass);
    disc(dial,0,0,.117,.934,large?0x42251e:cream);
    loop(12,i=>{
      let g=group(dial);g.rotation.z=i*PI/6;
      box(g,0,.821,.144,i%3?.029:.061,i%3?.112:.194,.033,large?gold:bark);
    });
    if(large){
      disc(dial,0,0,.151,.624,0xe5a449);
      disc(dial,0,0,.174,.554,0xf7c962);
      print(dial,0,0,.181,1.716,1.716,(c,w,h)=>{
        c.fillStyle='#ffe5a1';c.textAlign='center';c.textBaseline='middle';
        c.font='bold '+(h*.078)+'px Georgia';
        ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>
           c.fillText(n,w*(.5+.402*sin(i*PI/6)),h*(.5-.402*cos(i*PI/6))));
      },256);
    }
    for(let i of [0,1]){
      const hand=group(dial,0,0,.222+i*.053),len=i?.793:.526;
      poly(hand,[[-.059,-.201],[.049,-.201],[.031,len*.712],[.069,len*.798],[0,len],[-.073,len*.798],[-.029,len*.714]],0,ink,.029);
      animate(hand,age=>{ hand.rotation.z=offset+(i?-.873:1.194)-age*(large?.811:.421)/(i?1:12) });
    }
    disc(dial,0,0,.372,.094,0xbf4c31,10);
  }
  function bracket(p,x,y,z,side=1){
    let arm=group(p,x,y,z);arm.scale.x=side;
    beam(arm,0,0,-z,0,0,.012,.044,ink);
    bar(arm,0,0,1.237,0,0,.084,ink);
    bar(arm,0,.116,0,-.417,0,.093,ink);
    loop(21,i=>{
      const point=j=>[.362+.294*(1-j/31)*cos(.341*j),-.256+.294*(1-j/31)*sin(.341*j)];
      bar(arm,...point(i),...point(i+1),.037,.051,ink);
    });
    for(let a of [.594,1.137])bar(arm,a,.014,a,-.366,.021,.043,ink);
    let sign=group(arm,.867,-.282,.037);
    sign.scale.x=side;
    animate(sign,age=>{sign.rotation.x=.069*sin(2.652*age);sign.rotation.z=.054*sin(1.735*age)});
    return sign;
  }
  function fascia(p,x,y,z,w,name,tint,letters=cream){
    let q=group(p,x,y,z);
    box(q,0,0,0,w,.664,.246,tint);
    for(let d of sides){
      box(q,0,d*.26,.144,w-.082,.041,.055,brass);
      box(q,(w*.5-.104)*d,0,.154,.042,.523,.048,brass);
      box(q,(w*.5-.314)*d,0,.153,.109,.109,.063,letters).rotation.z=PI/4;
    }
    label(q,name,0,0,.193,w-.879,.461,letters,'bold Georgia');
  }
  function casement(p,x,y,z,w,h,tint,lining){
    const q=group(p,x,y,z);
    box(q,0,0,-.133,w+.193,h+.174,.347,tint);
    box(q,0,0,.069,w,h,.071,lining);
    for(let d of sides){
      box(q,d*(w/2+.039),0,.253,.099,h+.192,.47,tint);
      box(q,d*(w/2+.018),0,.495,.026,h+.105,.035,brass);
      box(q,0,d*(h/2+.049),.245,w+.337,.133,.57,tint);
      box(q,0,d*(h/2+.083),.536,w+.267,.036,.037,brass);
    }
    box(q,0,h*.5+.149,.279,w+.298,.086,.552,snow);
    return q;
  }
  function bough(g,x,y,z,w,berry=red){
    const n=Math.round(w*5.4);
    loop(n,i=>{
      const u=(i+.5)/n-.5;
      const leaf=group(g,x+w*u,y+.144*u*u,z+.011*(i%4));
      leaf.rotation.z=.62*sin(i*2.93)+.36;
      poly(leaf,[[-.118,.079],[-.173,-.062],[-.103,-.043],[-.12,-.192],
            [-.048,-.106],[.03,-.236],[.038,-.048],[.131,-.112],[.119,.086]],0,i%2?pine:fir,.058);
      disc(leaf,.064,-.078,.046,i%3?.026:.055,i%3?flame:berry,7);
    });
  }
  function shop(x,z,yaw,width,height,peaks,trim){
    const p=hinge(x,z,start(x),yaw*.22,1.397);
    p.scale.x=.957;
    box(p,0,height/2,-.931,width,height,1.86,0x958576);
    stone(p,0,height/2,.012,width,height);
    for(let side of sides)box(p,side*(width*.5-.094),height*.5+.004,.067,.156,height-.016,.137,trim);
    box(p,0,.203,.079,width+.016,.382,.272,trim);
    let left=-width*.5;
    peaks.forEach(([u,w,h],i)=>{
      const right=i===peaks.length-1?width*.5:u+w*.5;
      gable(p,(left+right)*.5,height,.154,right-left-.022,h,2.17,0xd2c4af,trim);
      left=right;
    });
    return p;
  }
  function rail(g,x0,x1,h,z,trim){
    for(let side of sides)box(g,side*x0,0,z,.052,h,.056,trim);
    for(let side of sides)box(g,0,side*h*.405,z+.017,x1,.044,.043,trim);
  }
  {
    let p=hinge(8.01,-7.39,1.757,.033,1.579);
    box(p,0,1.84,-.907,8.349,3.68,1.814,0x897364);
    stone(p,0,1.84,.013,8.349,3.68);
    for(let x of [-3.321,-2.162,1.976,3.199])windowPane(p,x,2.999,.137,.773,1.127,oak);
    box(p,0,3.712,0,8.56,.233,2.46,slate);
    box(p,0,3.867,0,8.68,.12,2.52,snow);
    icicles(p,3.89,1.283,8.511,22);
    loop(4,i=>{
      let w=3.833-.782*i;
      box(p,0,4.033+i*.327,.049,w,.329,1.287,0x9b7962);
      box(p,0,4.204+i*.327,.049,w+.091,.075,1.434,snow);
    });
    chimney(p,2.658,3.793,-.494,1.59);
    poly(p,[[-1.22,0],[-1.22,3.283],[-.934,3.967],[0,4.969],[.934,3.967],[1.22,3.283],[1.22,0]],1.32,0x734b39,.741);
    poly(p,[[-1.05,.006],[-1.05,3.275],[-.807,3.858],[0,4.738],[.807,3.858],[1.05,3.275],[1.05,.006]],1.367,0x242733,.063);
    for(let d of sides){
      bar(p,d*1.015,3.327,d*.821,3.833,1.391,.113,pine);
      bar(p,d*.821,3.833,0,4.76,1.389,.133,pine);
      box(p,d*1.339,3.655,1.417,.271,.437,.281,ink);
      cyl(p,d*1.339,3.964,1.417,.063,.226,.228,ink,4);
    }
  }
  for(let [x,w,h,tint,at] of [[-5.45,4.36,3.42,0x744031,.06],[14.169,2.581,3.08,0x932733,5.68]]){
    let p=hinge(x,-4.387,at,.033*sin(x));
    box(p,0,h/2,-.78,w,h,1.56,0x948473);stone(p,0,h/2,.016,w,h);
    gable(p,0,h,.193,w+.125,2.955,1.988,0xd4ba99,tint);
    chimney(p,w*.359,h+.243,-.641,2.98,.372);
    bay(p,0,.188,w-.489,tint,false);
    for(let d of sides)box(p,d*(w/2-.113),h/2,.124,.197,h,.233,tint);
    bough(p,0,2.484,.898,w-.579);
  }
  {
    const p=hinge(18.634,-3.227,8.88,.01,1.463);
    p.scale.x=.954;
    const green=0x176953,pink=0xeaa4aa;
    box(p,0,2.144,-.953,6.092,4.288,1.902,0xb69880);
    stone(p,0,2.141,.014,6.081,4.281);
    box(p,0,1.49,.075,6.194,2.978,.254,green);
    gable(p,-1.35,4.275,.267,3.375,2.587,2.433,0xf6d7b7,green);
    gable(p,1.7,4.275,.267,2.692,2.207,2.306,0xf8cbb4,green);
    chimney(p,.316,4.216,-.971,2.661);
    steam(p,.469,7.063,-.929,.593,5);
    door(p,0,.263,green);
    for(let d of sides){
      bay(p,1.871*d,.233,2.102,green,true);
      const turret=group(p,d*1.616,3.251,.269);
      cyl(turret,0,.499,0,.406,.419,.993,green,8);
      for(let i=-1;i<=1;i++){
        const pane=group(turret);pane.rotation.y=i*PI/4+PI/8;
        box(pane,0,.507,.38,.239,.804,.037,0xc1cebf);
      }
      cyl(turret,0,1.398,0,.041,.519,.863,slate,8);
      bough(turret,0,.107,.441,.87);
    }
    box(p,0,2.906,.384,6.372,.641,.587,green);
    box(p,0,2.907,.707,5.96,.532,.112,pink);
    for(let d of sides)box(p,0,2.905+d*.274,.785,6.059,.05,.074,gold);
    label(p,'HONEYDUKES',0,2.892,.795,2.566,.368,0x154539,'bold Georgia');
    for(let d of sides){
      label(p,'HOMEMADE',d*2.094,3.014,.8,1.326,.196,0x153e31);
      label(p,'SWEETS',d*2.094,2.801,.8,1.326,.229,0x153e31);
    }
    for(let d of sides)bough(p,1.871*d,2.505,.949,2.097);
    const pennant=bracket(p,.997,4.524,1.123);
    const diamond=[[-1.17,-.418],[0,.048],[1.17,-.418],[0,-.883]];
    poly(pennant,diamond,.045,bark,.101);
    poly(pennant,diamond.map(([u,v])=>[u*.926,v*.877-.05]),.067,pink,.025);
    label(pennant,'HONEYDUKES',0,-.419,.082,1.637,.268,0x134437);
    icicles(p,4.241,.579,6.023,17);
    pool(18.5,-1.724,2.872,'#fab990');
  }
  {
    const green=0x104e41,violet=0x694d7a;
    const p=shop(24.558,-3.263,.034,5.737,3.609,[[-1.967,1.934,2.316],[.895,3.834,3.599]],green);
    chimney(p,-.603,3.593,-.734,3.128,.436);
    door(p,-1.97,.124,violet);
    const museum=bracket(p,-2.685,3.949,.848);
    oval(museum,0,-.497,.029,.637,.723,0x493b45,24);
    oval(museum,0,-.497,.07,.589,.683,0x94bf7b,24);
    for(const [text,y,w,h,ink] of [['MUSEUM',-.156,.893,.201,0x352942],['OF',-.335,.412,.173,0x352942],
        ['MUGGLE',-.519,1.081,.232,0x953d2d],['CURIOSITIES',-.731,1.02,.181,0x352942]]){
      label(museum,text,0,y,.086,w,h,ink,'bold Georgia');
    }
    box(p,.695,2.819,.319,4.148,.133,.575,green);
    const q=casement(p,.681,1.511,.173,3.842,2.076,green,0x7f4731);
    loop(18,i=>box(q,(i-8.5)*.215,0,.122,.017,2.071,.027,0xb9814e));
    dial(q,.093,-.071,.142,.881,.371,true);
    for(let d of sides){
      for(let i of [0,1]){
        let hand=group(q,d*(1.217+.422*i),1.044,.216);
        const length=1.217+.392*i+.161*d;
        bar(hand,0,0,0,-length,.044,.035,gold);
        disc(hand,0,-length,.061,.161,brass,16);disc(hand,0,-length,.095,.104,gold,12);
        animate(hand,a=>{hand.rotation.z=d*(.087+.114*sin((3.72-.745*i)*a+2*i))});
      }
      for(let j of [.383,.767,1.151,1.534])box(q,d*j,0,.468,.038,2.082,.037,green);
    }
    box(q,0,0,.468,.038,2.082,.037,green);
    for(let y of [-.519,0,.519])box(q,0,y,.484,3.841,.034,.041,green);
    bough(q,0,1.073,.582,4.071,brass);
  }
  {
    let p=hinge(31.49,-3.526,20.161,-.012,1.62);
    p.scale.x=.947;
    p.scale.y=.869;
    box(p,0,1.703,-1.441,7.955,3.406,2.881,0x827667);stone(p,0,1.707,.008,7.946,3.405);
    let slope=group(p,0,3.297,.349);slope.rotation.x=-.667;
    box(slope,0,2.286,0,8.374,4.567,.221,slate);
    box(slope,0,2.271,.173,8.398,4.621,.15,snow);
    for(let row=0;row<3;row++)for(let j=0;j<5-row;j++){
      let u=.29+1.383*row,x=(j-2+row*.5)*1.576;
      let a=group(p,x,3.31+.786*u,.873-.619*u);
      box(a,0,.361,-.382,.827,.722,.785,0xbca083);
      windowPane(a,0,.389,.049,.483,.5,bark,light,false);
      gable(a,0,.728,.103,.986,.681,.983,0xd2bc99,bark,true);
    }
    for(let d of sides){
      let ch=group(p,d*3.411,3.213,-1.957);ch.rotation.z=d*.049;
      chimney(ch,0,0,0,4.614+.275*d,.512);
      if(d<0)steam(ch,0,4.934,0,.67,5);
    }
    loop(23,j=>oval(p,-3.967+.361*j,3.302,.653+.004*(j%2),.231,.082+.071*rnd(j),snow,9));
    icicles(p,3.246,.679,8.034,28);
    box(p,0,2.897,.34,8.217,.587,.532,bark);
    for(let d of sides){
      for(let x of [.817,2.46,3.906])box(p,x*d,1.281,.584,.173,2.559,.212,oak);
      for(let x of [1.569,3.183])windowPane(p,x*d,1.479,.137,1.159,1.559,0x382632);
      for(let i=0;i<8;i++)oval(p,d*(2.514+i*.162),2.822-.127*sin(i*.44),.717+.019*i,.174,.104,i%2?fir:pine,8);
      wreath(p,d*2.469,2.538,.901,.337);
    }
    door(p,0,.312,0x39262a);
    blade(p,0,2.536,1.184);
    let hall=casement(p,-2.319,1.473,.263,2.731,1.924,bark,0x251e24);
    for(let d of sides)bar(hall,d*1.255,.054,d*.371,.96,.17,.143,oak);
    const lights=group(hall,0,.996,.277);
    for(let d of sides)bar(lights,d*.643,-.873,0,0,0,.032,brass);
    oval(lights,0,-.87,.057,.883,.162,brass);oval(lights,0,-.852,.073,.784,.098,0x34222a);
    for(let i=-2;i<=2;i++){
      const y=-.87+.027*i*i;
      box(lights,i*.393,y,.115,.049,.26,.046,cream);
      oval(lights,i*.393,y+.159,.118,.043,.083,flame,8);
    }
    animate(lights,a=>{lights.rotation.z=.063*sin(a*2.109)});
    box(hall,0,-.679,.254,2.493,.161,.357,oak);
    for(let i=0;i<4;i++){
      const x=-.781+.533*i;
      oval(hall,x,-.552,.345,.264,.084,cream,10);
      oval(hall,x,-.481,.374,.214,.101,i%2?0xc35430:0xfdb82e,11);
      for(let j=-1;j<=1;j++)bar(hall,x+j*.09,-.553,x+j*.09,-.422,.381,.031,i%2?brass:cream);
    }
  }

  function broom(p,x,y,z,length,tilt){
    const q=group(p,x,y,z);q.scale.setScalar(length);
    poly(q,[[-.037,-.576],[-.056,-.187],[-.003,.145],[-.086,.554],[-.031,.921],
      [.065,.912],[.011,.57],[.082,.134],[.023,-.216],[.062,-.575]],.017,0x653621,.046);
    bar(q,-.014,.016,.017,.239,.022,.021,0xf3c071);
    poly(q,[[-.088,-.298],[-.203,-.698],[-.177,-.965],[.137,-.889],[.204,-.697],[.092,-.298]],
      .026,0x5b3223,.113);
    loop(8,j=>{
      let u=j/7-.5;
      bar(q,u*.118,-.349,u*.368,-.811-.133*rnd(j),.034,.018,j%2?0xf2bc67:oak);
    });
    for(let d of sides){
      box(q,0,-.357+d*.046,.081,.243,.042,.046,gold);
      bar(q,d*.101,-.366,d*.236,-.566,.057,.037,brass);
      bar(q,d*.227,-.563,d*.351,-.541,.062,.033,gold);
      disc(q,d*.35,-.541,.079,.029,brass,8);
    }
    animate(q,a=>{
      let bob=(.5+.5*sin(2.11*a-2))**3;
      q.rotation.z=tilt+.07*bob;q.position.y=y+.127*bob;
    });
  }
  {
    const frame=0x29282a;
    const p=shop(38.232,-3.298,.064,5.34,3.59,[[0,5.511,3.129]],frame);
    chimney(p,2.032,3.579,-1.027,3.083);
    const q=casement(p,0,1.503,.211,4.758,2.118,frame,0xcdb891);
    rail(q,1.301,4.771,2.106,.512,frame);
    const kit=group(q,-.292,0,.017);
    poly(kit,[[-.121,.771],[-.443,.641],[-.667,-.026],[-.43,-.114],[-.257,.226],
      [-.429,-.857],[.438,-.857],[.272,.275],[.417,-.128],[.635,-.026],[.429,.651],[.109,.77]],.208,ink,.08);
    for(let d of sides){
      poly(kit,[[0,.324],[d*.097,.551],[d*.342,.671],[d*.101,.825]],.235,cream,.024);
      bar(kit,d*.177,.43,d*.287,-.817,.235,.023,slate);
    }
    for(let i=0;i<4;i++)bar(kit,-.098,.297-.105*i,.098,.297-.105*i,.232,.028,gold);
    disc(kit,-.437,-.264,.293,.19,brick);disc(kit,-.372,-.224,.318,.09,bark);
    broom(q,.507,-.054,.392,1,-.29);
    for(let d of sides){
      bar(q,d*1.366,.696,d*2.365,.696,.264,.056,ink);
      for(let i=0;i<3;i++){
        const robe=group(q,d*(1.566+.326*i),.491,.219+.053*i);
        bar(robe,0,.023,0,.204,.036,.023,brass);
        poly(robe,[[-.168,-.051],[0,.036],[.162,-.051],[.176,-1.322],[-.174,-1.322]],.069,i%2?0x34363d:ink);
        box(robe,0,-.549,.091,.335,.093,.026,d<0?brass:red);
        box(robe,0,-.639,.091,.333,.042,.026,cream);
      }
    }
  }
  {
    const indigo=0x232d45;
    const p=shop(43.661,-3.628,-.056,5.452,4.442,[[-1.372,2.723,2.417],[1.385,2.791,2.852]],indigo);
    chimney(p,-.226,4.464,-.822,2.812,.405);
    for(let x of [-1.73,0,1.73])windowPane(p,x,3.889,.174,.898,.745,indigo);
    door(p,1.726,.216,indigo);
    const q=casement(p,-.803,1.507,.228,3.251,2.101,indigo,0x261a23);
    print(q,0,0,.129,3.242,2.075,(c,w,h)=>{
      const colors=['#883045','#253f68','#716389','#bf8743','#645040','#dcb7a1'];
      const W=w/8,H=h/13;
      loop(8,i=>loop(13,j=>{
        c.save();c.translate((i+.5)*W,(j+.5)*H);c.rotate((rnd(71*i+j)-.5)*.071);
        c.fillStyle=colors[(j<7?i%3:(i+3+j%2)%6)];
        c.fillRect(-W*.481,-H*.453,W*.969,H*.92);
        c.strokeStyle='#e5c490';c.lineWidth=1.243;
        c.beginPath();c.roundRect(-.363*W,-.312*H,.726*W,.624*H,5);c.stroke();
        c.fillStyle='#ffe3af';c.beginPath();c.ellipse(0,0,.23*W,.177*H,0,0,7);c.fill();
        c.restore();
      }));
    },608);
    box(q,0,-.113,.169,3.244,.066,.089,bark);
    box(q,0,.013,.211,1.39,2.038,.115,0x3c1b30);
    for(let d of sides){
      box(q,.691*d,0,.248,.051,2.013,.164,brass);
      box(q,0,.971*d,.291,1.389,.041,.083,gold);
    }
    for(let j of [-1,0,1]){
      const wand=group(q,j*.318,-.036,.354);
      cyl(wand,0,.161,0,.014,.041,1.024,j===0?gold:0xe7a469,7);
      cyl(wand,0,-.489,0,.056,.079,.347,j===1?red:oak,8);
      for(let y of [-.669,-.611,-.437,-.364])cyl(wand,0,y,0,.084,.081,.033,gold,8);
      const star=group(wand,0,.667,0);
      poly(star,[[0,.174],[.041,.047],[.137,0],[.043,-.041],[0,-.173],[-.041,-.044],[-.133,0],[-.039,.042]],.049,flame);
      const glint=a=>(.5+.5*cos(a*2.342+j*2.08))**4;
      animate(wand,a=>{
        wand.position.y=-.113+glint(a)*.207;wand.rotation.z=-j*.159+.065*sin(a*2.342);
      });
      animate(star,a=>{
        const u=glint(a);
        star.scale.setScalar(.083+.978*u);star.rotation.z=u*PI/2;
      });
    }
    icicles(p,4.471,.56,5.322,11);
  }

  function owl(p,x,y,z,r){
    const bird=group(p,x,y,z);bird.scale.setScalar(r);
    oval(bird,0,0,.032,.429,.537,ice);
    oval(bird,0,-.056,.083,.324,.381,snow);
    for(let j=-1;j<=1;j++)for(let row of [0,1]){
      const feather=group(bird,j*.151,-.183+.137*row,.112);
      poly(feather,[[-.058,.034],[0,-.039],[.058,.034],[0,.008]],.024,ice,.017);
    }
    for(let d of sides){
      poly(bird,[[d*.304,.267],[d*.446,.126],[d*.494,-.346],[d*.377,-.23],[d*.297,-.343],[d*.238,.095]],.164,snow);
      poly(bird,[[d*.316,.172],[d*.411,.087],[d*.443,-.146],[d*.33,-.073]],.181,ice);
      oval(bird,d*.17,-.491,.138,.114,.069,slate,9);
    }
    const face=group(bird,0,.395,.176);
    oval(face,0,0,.043,.517,.435,snow);
    const eyes=group(face,0,.031,.17);
    for(let d of sides){
      oval(face,d*.188,0,.11,.247,.268,0xf8faff);
      disc(eyes,d*.179,0,.064,.083,ink,13);
      disc(eyes,d*.179-.028,.026,.086,.019,snow,8);
    }
    poly(face,[[-.067,-.041],[0,-.183],[.067,-.041],[0,.023]],.259,ink);
    animate(face,a=>{
      face.rotation.z=.258*sin(a*1.77)*cos(a*.865);
      face.rotation.y=.224*sin(.971*a);
    });
    animate(eyes,a=>{eyes.scale.y=1-.947*max(0,cos(2.49*a-.612))**77});
  }
  {
    const p=shop(49.04,-3.305,.02,5.231,3.721,[[0,5.322,4.243]],0x423330);
    chimney(p,1.981,3.689,-.796,2.846,.387);
    box(p,0,7.197,-.417,.927,2.456,.879,0x51423d);
    windowPane(p,0,7.821,.096,.616,.91,bark,light,false);
    cyl(p,0,9.16,-.417,.019,.812,1.643,slate,4).rotation.y=PI/4;
    cyl(p,0,10.065,-.417,.032,.061,.41,brass,6);
    door(p,0,.311,0x973929);
    const q=casement(p,1.573,1.413,.291,1.608,2.144,oak,0x45312c);
    const mail=casement(p,-1.57,1.411,.289,1.638,2.145,oak,0x352326);
    for(let j=0;j<4;j++){
      box(mail,0,.535*j-1.047,.245,1.64,.067,.449,oak);
      for(let i=-1;i<=1;i++){
        let u=.527*i,v=.535*j-.792,f=group(mail,u,v,.322);
        if(i<1)box(f,.265,0,-.036,.044,.521,.293,oak);
        const parcel=group(f,-.011,-.035,.04);parcel.rotation.z=.292*sin(4*i+3*j);
        if((i+j)%3){
          box(parcel,0,0,.016,.372,.285,.118,(i+j)%2?cream:0xc88855);
          box(parcel,0,0,.083,.018,.286,.016,bark);
          box(parcel,0,-.023,.083,.373,.017,.017,bark);
        }else{
          bar(parcel,-.094,-.102,.074,.126,.042,.213,cream);
          bar(parcel,-.018,-.011,.013,.031,.042,.227,red);
        }
      }
    }
    box(q,0,-.524,.265,1.479,.096,.148,brass);
    owl(q,0,-.042,.16,.935);
    for(let i=0;i<3;i++){
      const letter=group(q,(i-1)*.376,-.79,.286+.041*i);letter.rotation.z=.13*(i-1);
      box(letter,0,0,0,.514,.323,.032,snow);
      poly(letter,[[-.261,.161],[0,-.013],[.261,.161]],.036,cream,.019);
      disc(letter,0,-.01,.051,.056,red,9);
    }
    box(p,0,3.056,.409,5.261,.779,.667,bark);
    box(p,0,3.508,.417,5.332,.13,.836,snow);
    box(p,0,2.973,.763,1.457,.34,.063,0xbd785c);
    label(p,'OWL POST',0,2.968,.803,1.369,.237,0x382631);
    for(let d of sides)bough(p,1.572*d,2.56,.936,1.897);
    const sig=bracket(p,2.424,4.984,.911,-1);
    sig.scale.multiplyScalar(1.142);
    const frame=0x803933;
    loop(24,j=>{
      const a=j*PI/12,b=(j+1)*PI/12;
      bar(sig,.532*sin(a),-.553+.532*cos(a),.532*sin(b),-.553+.532*cos(b),.039,.104,frame);
    });
    oval(sig,0,-.618,.093,.239,.362,frame,14);
    oval(sig,0,-.328,.121,.288,.217,frame,13);
    for(let d of sides){
      disc(sig,d*.113,-.319,.147,.069,ink,9);
      bar(sig,0,-.746,d*.268,-.963,.093,.069,frame);
    }
    poly(sig,[[-.054,-.364],[.054,-.364],[0,-.451]],.163,ink);
    print(sig,0,-.965,.194,1.104,.481,(c,w,h)=>{
      c.translate(w/2,-.572*h);
      c.beginPath();c.arc(0,0,h*1.495,.762,PI-.762);
      c.arc(0,0,h*1.035,PI-.762,.762,true);c.closePath();
      c.fillStyle='#b66449';c.fill();c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#241e20';c.font='bold '+.271*h+'px Georgia';
      [...'OWL POST'].forEach((s,i)=>{
        c.save();c.rotate((3.5-i)*.178);c.fillText(s,0,h*1.252);c.restore();
      });
    },256);
  }
  {
    const rose=0x904c60,teal=0x187174;
    const p=shop(54.407,-3.329,-.079,5.45,4.57,[[-1.158,3.229,3.196],[1.609,2.291,2.491]],rose);
    chimney(p,.308,4.544,-1.252,2.552,.442);
    for(let x of [-1.836,-.593,.616,1.82])windowPane(p,x,3.904,.17,.822,.933,rose,light,false);
    door(p,1.669,.239,rose);
    const q=casement(p,-.8,1.467,.232,3.21,2.163,rose,0x511e39);
    rail(q,1.184,3.212,2.163,.457,rose);
    box(q,0,0,.154,.058,1.96,.072,brass);
    box(q,0,-.967,.182,.619,.084,.245,brass);
    const dress=group(q,0,.852,.211);dress.scale.set(.951,.91,1);
    poly(dress,[[-.389,-.16],[-.26,-.044],[-.089,-.011],[.024,-.136],[.206,-.045],[.347,-.142],
      [.24,-.309],[.172,-.559],[-.219,-.572],[-.257,-.317]],.066,0xf7adbe,.068);
    for(let j=0;j<5;j++){
      let h=1.621-j*.237,w=.736-.094*j;
      let hem=[[.136,-.339+.006*j],[-.129,-.363+.006*j],[-w,-h+.17]];
      for(let i=1;i<=12;i++)hem.push([w*(i/6-1),-h+.17*(i/6-1)**2-.063*(i%2)]);
      poly(dress,hem,.081+.019*j,[0xd26491,0xe67aa5,0xf599b9,0xffbed0,0xffd7d5][j],.024);
    }
    bar(dress,-.237,-.475,.235,-.457,.201,.052,0xd85579);
    disc(dress,0,-.466,.256,.055,cream,8);
    for(let d of sides)poly(dress,[[.03,-.476],[.17*d,-.447],[.133*d,-.591]],.212,0xa83055);
    animate(dress,a=>{dress.rotation.z=.055*sin(a*1.892)});
    let tape=group(q,.872,.892,.417);
    box(tape,0,-.816,0,.107,1.635,.022,0xffd16e);
    loop(21,j=>box(tape,-.017,-j*.078-.028,.024,j%4?.036:.068,.016,.015,bark));
    animate(tape,a=>{tape.scale.y=.695+.276*sin(a*2.21);tape.rotation.z=.081*cos(a*2.21)});
    for(let j=0;j<3;j++){
      let u=(j-1)*.613,v=-.889;
      box(q,u,v,.312,.26,.217,.199,[fir,red,cream][j]);
      for(let d of sides)box(q,u,v+.094*d,.321,.309,.036,.231,gold);
    }
    oval(q,-.986,-.81,.404,.212,.123,0xed8592,11);
    for(let j=-2;j<=2;j++){
      bar(q,-.978,-.807,-.978+j*.096,-.57+.032*sin(j),.408,.014,gold);
      disc(q,-.978+j*.096,-.57+.032*sin(j),.425,.037,cream,7);
    }
    fascia(p,0,3.063,.503,5.357,'GLADRAGS',teal,gold);
    bough(p,-.769,2.651,.816,3.486,0xcb8ada);
    const sig=bracket(p,2.515,4.585,.848,-1);
    box(sig,0,-.313,0,2.103,.673,.127,brass);
    box(sig,0,-.313,.071,2.032,.604,.036,teal);
    label(sig,'GLADRAGS',0,-.202,.098,1.935,.292,gold);
    label(sig,'WIZARDWEAR',0,-.441,.098,1.906,.209,cream);
  }
  {
    const green=0x174939;
    const p=shop(59.858,-3.23,.042,5.307,3.878,[[-.481,4.488,3.683],[2.158,1.074,1.379]],green);
    chimney(p,1.326,3.84,-1.241,3.528,.427);
    door(p,0,.197,bark);
    for(let d of sides){
      const q=casement(p,d*1.625,1.421,.211,1.562,2.061,green,0x331f24);
      box(q,0,-.076,.263,1.554,.078,.356,oak);
      for(let i=-3;i<=3;i++){
        let h=.428+.368*rnd(i+7*d),x=i*.201;
        const book=group(q,x,h*.5-.028,.317);
        box(book,0,0,0,.183,h,.181,[0x7d4a3b,fir,0xcb934b,0x79304d,blue][(i+3)%5]);
        for(let j of sides)box(book,0,.347*h*j,.095,.177,.033,.017,gold);
        disc(book,0,0,.119,.043,cream,7);
      }
      for(let i=0;i<4;i++){
        const book=group(q,-.221*d,-.92+.17*i,.312);
        book.rotation.z=.025*sin(i+d);
        box(book,0,0,.012*i,.893,.154,.125,i%2?red:fir);
        box(book,0,0,.076+.012*i,.819,.078,.046,cream);
      }
      for(let i=0;i<2;i++){
        const scroll=group(q,d*(.334+.212*i),-.631,.349);
        scroll.rotation.z=d*(.411-.187*i);
        box(scroll,0,0,0,.18,.749,.144,snow);box(scroll,0,0,.02,.211,.067,.161,brass);
        oval(scroll,0,.367,.088,.091,.043,oak,11);
      }
      bough(q,0,1.043,.576,1.804,brass);
    }
    const sig=bracket(p,-.863,3.882,1.319);
    beam(p,-.863,3.882,.08,-.863,3.882,1.34,.058,ink);
    const shape=[[-1.73,-.388],[-1.55,.031],[1.695,.114],[1.59,-.268],[1.745,-.324],[1.611,-.798],[-1.587,-.865]];
    poly(sig,shape,.064,ink,.108);
    poly(sig,shape.map(([x,y])=>[.964*x,.879*y-.045]),.106,0xf6d198,.057);
    poly(sig,[[.92,-.708],[1.661,-.364],[1.554,-.736]],.135,0xb67b4c);
    poly(sig,[[-1.651,-.336],[-1.501,-.043],[-1.163,-.046]],.135,0xb67b4c);
    label(sig,"SCRIVENSHAFT'S",0,-.213,.172,3.094,.389,0x402729,'Georgia');
    label(sig,'Finest Parchments, Inks & Quills',-.082,-.541,.172,2.931,.224,0x482e24,'Georgia');
  }

  {
    let p=hinge(41.049+beyond,-7.87,52.39,-.023,1.502);
    for(let i=-2;i<=2;i++){
      arch(p,2.116*i,2.26,0,.799,.258,.482,13,[0x9c8b76,0xa6917c,0xc0ab90],cream);
    }
    for(let i=-2;i<=3;i++)pedestal(p,2.116*i-1.058,2.23,.515,-.174);
    box(p,0,3.558,-.16,11.473,.482,.681,oak);
    box(p,0,3.838,-.16,11.671,.181,.794,snow);
    for(let d of sides){
      const x=40.552+beyond+d*3.114;
      let parasol=hinge(x,-5.06,d<0?51.422:51.83,.043*d);
      cyl(parasol,0,1.938,0,.039,.061,3.756,oak);
      cyl(parasol,0,.144,0,.209,.388,.288,slate);
      cyl(parasol,0,3.159,0,.045,1.542,1.474,cream,10);
      cyl(parasol,0,3.99,0,.027,.073,.272,brass,8);
      loop(10,j=>{
        let a=group(parasol);a.rotation.y=j*PI/5;
        beam(a,0,2.431,1.545,0,3.893,.047,.021,oak);
        let b=group(parasol);b.rotation.y=(j+.5)*PI/5;
        for(let row=0;row<2;row++)for(let i=0;i<5;i++)
           box(b,.184*(i-2),2.383-.098*row,1.449,.184,.098,.049,(j+i+row)%2?cream:ink);
      });
    }
    let cart=hinge(40.548+beyond,-2.944,50.981,.034,1.39),wine=0x7e2439;
    box(cart,0,.889,0,3.541,1.276,1.246,wine);
    for(let y of [.391,1.405])box(cart,0,y,0,3.569,.062,1.282,brass);
    box(cart,0,1.602,0,3.764,.164,1.449,oak);
    for(let d of sides){
      let q=group(cart,d*1.358,.485,.764);
      disc(q,0,0,0,.482,bark,20);disc(q,0,0,.023,.428,brass,20);
      disc(q,0,0,.059,.394,wine,20);
      loop(10,j=>bar(q,0,0,.399*cos(j*PI/5),.399*sin(j*PI/5),.092,.039,gold));
      disc(q,0,0,.111,.107,brass,11);
      cyl(cart,d*1.652,2.211,-.226,.061,.079,1.158,brass,8);
      beam(cart,d*1.652,2.614,-.226,d*1.652,2.635,.149,.049,brass);
      cyl(cart,d*1.652,2.454,.161,.034,.04,.255,ink,8);
      box(cart,d*1.652,2.143,.161,.269,.418,.213,light);
      box(cart,d*1.652,1.926,.161,.294,.055,.255,ink);
      for(const s of sides)box(cart,d*1.652+s*.132,2.143,.264,.029,.426,.034,ink);
      box(cart,d*1.652,2.369,.161,.335,.063,.279,ink);
      glow(cart,d*1.652,2.154,.297,1.122,0xff9c38);
    }
    let plaque=[[-1.108,.153],[-.946,.364],[.946,.364],[1.108,.153],[1.108,-.153],[.946,-.364],[-.946,-.364],[-1.108,-.153]];
    shape(cart,0,.943,.654,plaque,brass,.05);shape(cart,0,.943,.692,plaque.map(([x,y])=>[.942*x,.857*y]),wine);
    for(const d of sides){
      bar(cart,d*.19,.945,d*.834,.945,.714,.024,brass);
      disc(cart,d*.84,.945,.728,.039,gold,8);
      poly(cart,[[0,.965],[d*.151,1.043],[d*.131,.924],[0,.865]],.735,brass,.035);
    }
    disc(cart,0,1.015,.748,.07,cream,10);
    let crown=[[-1.914,2.546],[1.914,2.546],[1.719,2.902],[1.047,3.12],[.412,3.238],[-.412,3.238],[-1.047,3.12],[-1.719,2.902]];
    poly(cart,crown,.192,brass,.769);poly(cart,crown.map(([x,y])=>[x*.971,2.84+(y-2.84)*.87]),.23,cream,.048);
    label(cart,'BUTTERBEER',0,2.849,.249,3.131,.391,0xac6f31,'Georgia');
    loop(5,j=>{
       let x=(j-2)*.487;
       cyl(cart,x,1.862,.17,.153,.152,.373,0xdb8032,9);
       cyl(cart,x,2.067,.17,.157,.159,.111,cream,9);
       oval(cart,x+.168,1.882,.197,.084,.119,gold,9);
       oval(cart,x+.168,1.882,.218,.051,.081,oak,9);
       for(let i of [-1,0,1])oval(cart,x+.097*i,2.112+.026*(i===0),.251+.005*i,.073,.056,snow,9);
       const fizz=group(cart,x,2.128,.244);
       disc(fizz,0,0,.101,.041,flame,8);
       animate(fizz,a=>{
         let u=(a*.712+j*.396)%1;
         fizz.position.y=2.106+.421*u;
         fizz.position.x=x+.054*sin(u*6.28);
         fizz.scale.setScalar(.014+sin(PI*u));
       });
    });
  }
  {
    const figure=hinge(72.135,-2.894,53.593,-.13);
    const wool=0x342f36;
    box(figure,0,.232,-.06,2.066,.455,.892,0x8b7770);
    box(figure,0,.515,-.06,2.19,.152,.977,0xc4b6a5);
    oval(figure,0,.594,.063,.904,.142,snow);
    poly(figure,[[-.061,2.104],[-.506,1.94],[-.64,1.17],[-.806,.673],
        [-.658,.552],[.511,.592],[.391,1.941]],.077,ink,.24);
    oval(figure,.127,1.224,.15,.499,.686,snow);
    disc(figure,.106,2.117,.181,.389,snow);
    for(let x of [.153,.347])disc(figure,x,2.162,.223,.036,ink,9);
    poly(figure,[[.225,2.158],[.744,2.135],[.244,2.046]],.268,0xd9652a);
    for(let j=0;j<4;j++)disc(figure,.161+.052*j,1.971+.008*j*j,.217,.017,ink,7);
    const hat=group(figure,.076,2.416,.253);hat.rotation.z=.077;
    oval(hat,0,0,.035,.616,.121,ink);
    poly(hat,[[-.419,-.002],[-.189,.453],[.072,.593],[.188,.452],[.346,.025]],.051,ink);
    bar(hat,-.32,.189,.287,.219,.078,.097,slate);
    for(let j=0;j<3;j++)disc(figure,.261,1.52-.239*j,.168,.049,ink,9);
    const fringe=group(figure,.208,1.806,.289);
    loop(8,i=>box(fringe,0,-.055-i*.109,.009*i,.195,.109,.052,i%2?brass:wool));
    animate(fringe,a=>{fringe.rotation.z=.216+.094*sin(2.12*a)});
    oval(figure,.113,1.83,.372,.459,.137,wool);
    for(let d of sides)bar(figure,d*.139+.113,1.719,d*.139+.113,1.941,.403,.049,brass);
    owl(figure,-.451,1.709,.301,.54);
  }

  function rock(x,z,at,w,h,yaw){
    let g=hinge(x+beyond,z,at,yaw,1.882);
    let palette=[0x344364,0x48618a,0x426488,0x33436a,0x54749a];
    poly(g,[[-w*.513,0],[-w*.488,h*.73],[-w*.483,h],[w*.487,h],[w*.493,h*.637],[w*.514,.001]],.284,0x3a4867,2.196);
    for(let j=0;j<9;j++){
      let u=w*(j/9-.51),v=u+w*.1111,a=rnd(j*23+x);
      let y=h*(.57+.298*a),off=.374+j*.028;
      let crest=u*.818-.248*a;
      poly(g,[[u,0],[v,0],[v*.843,y*.619],[crest+.17,y],[crest-.052,y*.884]],off,palette[j%5],.618);
      poly(g,[[u,0],[crest-.052,y*.884],[crest+.17,y],[u+.175,.318*h]],off+.018,j%2?0x709ec1:0x5786b6,.017);
      if(j%3===0)poly(g,[[v-.26,.244*h],[v*.841,y*.607],[crest+.152,y*.907]],off+.033,0x96cbe0,.013);
    }
    const wash=glow(g,0,.37*h,.964,w*.893,0x4cbaff,.04);
    animate(wash,(age,t)=>{
       wash.material.opacity=ramp(0,1.07,age)*.44*ramp(75+.22*(x-51),81.1,t);
    });
    return g;
  }
  function turret(p,x,y,z,r,height,spire){
    let a=group(p,x,y,z);
    cyl(a,0,height*.5,0,r,r*1.041,height,0x8097b4,16);
    cyl(a,0,-.041,0,r*1.066,r*1.09,.157,0x7086a1,16);
    cyl(a,0,-.277,0,r*1.073,r*.823,.35,0x556e91,16);
    cyl(a,0,-.496,0,r*.836,r*.798,.103,0x879fb2,16);
    cyl(a,0,-(y+.53)*.5,0,r*.798,r*1.148,y-.499,0x405677,12);
    let ledge=r*1.169;
    for(let level of [.09,.577,.903,.991])cyl(a,0,height*level,0,r*1.083,r*1.071,.081,0xb0c4d5,16);
    let width=min(.203,r*.219);
    for(let i=-3;i<=3;i++){
      let w=group(a);w.rotation.y=i*PI/7;
      box(w,r*.21,height*.508,r*.998,r*.066,height*.836,r*.072,0x5d779a);
      for(let j of [.371,.756]){
         box(w,0,height*j,r+.034,width+.034,height*.166,.056,ink);
         box(w,0,height*j,r+.075,width*.69,height*.143,.041,(i%3===0&&j<.5)?light:frost);
      }
      box(w,0,height*.955,r+.054,r*.159,height*.092,r*.166,0xb4cedd);
    }
    cyl(a,0,height+.067,0,ledge,ledge,.136,0x567695,16);
    for(let j=0;j<5;j++){
      let u=j/5,v=(j+1)/5;
      cyl(a,0,height+.122+spire*(u+.1),0,ledge*(1-v),ledge*(1-u)+.058,spire*.2,
          [0x263555,0x33466d,0x2d4068,0x263c60,0x243a58][j],16);
      cyl(a,0,height+.122+spire*u,0,ledge*(1-u)+.036,ledge*(1-u)+.07,.037,0x84afce,16);
    }
    cyl(a,0,height+spire+.254,0,.019,.071,.513,brass,8);
    glow(a,0,height*.581,r+.188,r*3.314,0x68bdff,.47);
  }
  function greatHall(p,x,y,z,w,h,shortWing=false){
    let f=group(p,x,y,z);
    box(f,0,h*.5,-1.005,w,h,2.01,0x768baa);
    for(let level of [.167,.352,.907,.986])box(f,0,h*level,0,w+.136,.099,.201,0xa3bdd8);
    for(let d of sides){
       let slope=group(f,0,h,-1.005+d*1.113);slope.rotation.x=-.682*d;
       box(slope,0,.881,0,w+.226,1.767,.128,slate);
       for(let j=1;j<5;j++)box(slope,0,.317*j,.071*d,w+.246,.034,.045,0x567698);
    }
    box(f,0,h+1.401,-1.005,w+.288,.108,.126,0x9cbddc);
    loop(23,i=>box(f,(i-11)*w/23,h-.192,.111,.081,.165,.108,0x9db7cf));
    let n=Math.ceil(w/.719);
    loop(n,i=>{
       let u=((i+.5)/n-.5)*w;
       let win=group(f,u,h*.602,.137);
       poly(win,[[-.234,-.786],[.234,-.786],[.234,.519],[0,.899],[-.234,.519]],0,ink,.163);
       for(let d of sides){
         let t=group(win,.103*d,0,.041);
         poly(t,[[-.072,-.689],[.072,-.689],[.072,.459],[0,.643],[-.072,.459]],0,
              i%4===1?light:frost,.03);
       }
       box(win,0,-.017,.076,.464,.046,.039,slate);
       box(win,.311,-.243,.039,.114,2.312,.261,0x9fc0dd);
       if(i%2===0)glow(win,0,.095,.214,1.696,0x79ccff,.431);
       if(i%2===1&&(!shortWing||i===3)){
          let g=group(f,u,h+.058,.196);
          gable(g,0,0,.071,.721,.591,.739,0x9bb5d0,slate,true);
          box(g,0,.217,.229,.157,.291,.097,light);
          box(g,0,.109,.043,.723,.429,.369,slate);
          box(g,0,.243,.289,.026,.271,.029,slate);
       }
    });
  }
  function gallery(p,x,y,z,n){
    const bridge=group(p,x,y,z),w=.469*n;
    box(bridge,0,0,0,w,.857,.746,0x8caac0);
    box(bridge,0,-.523,-.104,w-.061,.127,.801,0x57718f);
    loop(n,i=>{
      const x=.469*(i-.5*(n-1));
      poly(bridge,[[x-.153,-.553],[x-.069,-.807],[x+.049,-.769],[x+.163,-.553]],.238,0x6885a6,.678);
    });
    for(let d of sides)box(bridge,0,.435*d,.284,w+.094,.097,.461,0xb8d3e0);
    loop(n,i=>{
      const a=group(bridge,.469*(i-.5*(n-1)),.007,.431);
      poly(a,[[-.177,-.399],[.177,-.399],[.177,.137],[.106,.281],[0,.335],[-.106,.281],[-.177,.137]],0,ink);
      for(let d of sides){
        bar(a,d*.163,.108,0,.287,.029,.034,0x759cb4);
        box(a,d*.201,-.059,.062,.062,.681,.118,0xb1c9d9);
      }
      box(a,0,.519,.018,.232,.156,.182,0x9bb7ca);
      if(i%3===0)box(a,0,-.067,.061,.049,.336,.027,frost);
    });
  }
  function bellTower(p,x,y,z){
    const a=group(p,x,y,z),w=1.217,h=6.247;
    box(a,0,h*.5,-.685,w,h,1.372,0x8493ae);
    poly(a,[[-w*.5,h],[0,h+1.523],[w*.5,h]],0,0x8493ae,1.372);
    for(let d of sides){
      bar(a,d*w*.514,h-.03,0,h+1.553,.157,.123,slate);
      box(a,d*w*.449,h*.501,.078,.151,h,.173,0xadc7d7);
      for(let j=0;j<3;j++){
        let win=group(a,d*.204,h*(.155+.256*j),.073);
        poly(win,[[-.127,-.636],[.127,-.636],[.127,.412],[0,.601],[-.127,.412]],0,ink);
        box(win,0,-.069,.018,.091,1.024,.029,j===0?light:frost);
      }
    }
    for(let j=0;j<4;j++)box(a,0,h*(.025+.26*j),.09,w+.103,.084,.259,0xaec5da);
    disc(a,0,h-.351,.115,.409,0x65809b,18);
    disc(a,0,h-.351,.137,.33,ink,18);
    disc(a,0,h-.351,.159,.27,frost,18);
    for(let i=0;i<4;i++)box(a,0,h-.351,.188,.041,.559,.018,ink).rotation.z=i*PI/4;
    disc(a,0,h-.351,.201,.14,ink,12);
    cyl(a,0,h+1.688,-.017,.013,.048,.321,brass,7);
  }
  function portal(p){
    const gate=group(p,1.583,0,.949);
    for(let d of sides){
      const pillar=group(gate,d*1.131,0,.164);
      box(pillar,0,.518,0,.571,1.036,.482,0x736860);
      box(pillar,0,.541,.239,.376,.746,.116,0x574c48);
      for(let [u,w] of [[.078,.702],[1.04,.658],[1.161,.802]])
        box(pillar,0,u,0,w,.132,.594,0xa19886);
      box(pillar,0,1.288,0,.541,.127,.511,slate);
      const statue=group(pillar,0,1.794,.113);
      for(let s of sides){
        let wing=group(statue);wing.scale.x=s;
        poly(wing,[[.04,-.234],[.247,-.063],[.394,.279],[.529,.792],
          [.388,.622],[.249,.376],[.128,.243],[.041,.157]],.068,0x263638,.146);
        for(let j=0;j<3;j++)bar(wing,.129,.021-j*.087,.443-j*.04,.542-j*.147,.082,.043,0x455552);
      }
      oval(statue,0,-.117,.134,.183,.342,0x344847);
      disc(statue,0,.186,.191,.139,0x283d40,11);
      poly(statue,[[0,.223],[-d*.224,.141],[-d*.073,.076]],.205,0x536362);
      for(let s of sides)bar(statue,.061*s,-.261,.165*s,-.478,.152,.074,slate);
    }
  }
  {
    let flank=rock(49.397,-9.68,60.843,4.29,2.887,.071);
    turret(flank,-1.114,2.282,-.314,.738,3.558,2.139);
    turret(flank,1.019,2.376,-.921,.473,4.423,2.607);
    let hall=rock(52.715,-5.992,59.373,6.044,2.792,.079);
    greatHall(hall,0,2.579,.159,5.729,3.764);
    turret(hall,-2.941,2.041,.192,.576,4.566,1.863);
    gallery(hall,-.234,2.719,.597,11);
    portal(hall);
    let keep=rock(54.808,-10.414,62.267,5.452,3.782,-.041);
    keep.scale.y=.883;
    turret(keep,-1.826,3.134,-1.523,.764,5.829,2.678);
    turret(keep,.071,3.061,-.287,1.527,6.133,4.309);
    turret(keep,1.811,3.166,-1.347,.474,5.719,2.534);
    let wing=rock(59.175,-5.541,60.976,5.605,3.373,-.127);
    greatHall(wing,.127,3.021,.096,5.839,2.804,true);
    bellTower(wing,1.237,3.364,.471);
    gallery(wing,.469,3.094,.699,8);
    turret(wing,-1.956,2.612,.118,.873,4.761,3.01);
    turret(wing,2.496,2.866,.106,.624,5.478,3.163);
    let ridge=rock(64.2,-9.326,63.592,4.924,3.656,-.145);
    turret(ridge,-.876,2.411,-.373,.604,4.674,2.711);
    turret(ridge,.559,2.51,-.262,.892,3.041,2.459);
  }
  for(let i=0;i<5;i++){
    const f=group(world,81.38,.016,-2.16-i*.59);f.rotation.x=-PI/2;
    for(let j=-1;j<=1;j++){
      const r=1-.044*i;
      box(f,r*j,0,.011,r-.051,.546,.021,i%2?0x939198:0x889196);
      box(f,r*j,-.216,.034,r-.092,.025,.018,0xc8bdad);
    }
  }
  const chapters=[[0,'Village Gate'],[4,'Steam Engine'],[12,'Honeydukes'],
    [18,'Clock Window'],[23,'Three Broomsticks'],[29,'Brooms & Robes'],[34,'Wand Boxes'],
    [39,'Owl Post'],[43,'Gladrags'],[48,"Scrivenshaft's"],[53,'Butterbeer'],
    [59,'Castle'],[72,'Dusk'],[80,'Nightfall']];
  return {
    duration:84,chapters,
    route(t){
      if(t<3.6){
        const s=t/3.6,a=s*s*(3-2*s);
        const x=.07+2.904*s**1.66;
        const z=-4.62+4.89*s+4.89*s*s*(1-s);
        return {x,y:0,z:z+(bend(x)+.295*sin(.579*t)-.27)*a};
      }
      const x=browse(t),u=ramp(66,72,t);
      const z=bend(x)+.295*sin(.579*t)*(1-u);
      return {x,y:.046*ramp(68.46,69,t),z:z+(-3.557-z)*u,
        face:ramp(66.71,68.26,t),pose:t>67.45?'look':undefined};
    },
    camera(t,p){
      let pull=ramp(57.82,62.327,t),street=ramp(8.4,12,t)*ramp(56.599,53.728,t),swivel=sin(.302*t-.65),station=ramp(2,6,t)*ramp(12,8,t);
      let center=p.x+1.233+pull*.355,arrival=ramp(66.3,75,t),gate=1-ramp(0,3.8,t);
      const close=ramp(10,14,t)*ramp(25.7,21,t)+ramp(26.5,30,t)*ramp(59.42,56.375,t);
      center-=.97*gate;
      return {near:3,eye:[center+(1.311+2.871*swivel)*(1-.572*close)+station*2.68,
                   6.266+pull*3.142+.327*sin(t*.42)-.77*gate-.64*arrival-2.678*close,
                   13.599+.113*p.z+pull*7.37-1.22*arrival-2.4*gate-(5.517-.205*p.z)*close],
              aim:[center,2.283+street*.457+pull*2.953-.133*ramp(56,58,t)*ramp(62,59,t)+.123*cos(t*.37)+.31*arrival-(.924+.214*p.z)*close,
                   -.846-1.473*pull-1.56*arrival-1.35*gate-1.016*close],
              fov:34.095+street*2.493+pull*2.31};
    }
  };
};

'use strict';

window.PaperWalks.disney = function(k) {
  const {T,world,group,box,poly,disc,beam,cyl,label,print,glow,tab} = k;
  function setAt(x,delay) {
    const g=group(world,x,0,0);
    g.userData.delay=delay;
    return g;
  }
  const extraTime=37.8,extraStreet=45.2;
  const mainStreet=setAt(0,0),lagoon=setAt(-49,-37),villageHaus=setAt(33,32),
    sweetShops=setAt(65,55.27),arcade=setAt(44.12,38.67),towers=setAt(84.78,64.47),
    landing=setAt(71.51,60.1),grotto=setAt(42.7+extraStreet,39.85+extraTime),
    studios=setAt(43+extraStreet,41.45+extraTime),palace=setAt(98+extraStreet,83.55+extraTime);
  let site=mainStreet;
  function animate(obj,fn){
    const dt=site.userData.delay;
    return k.animate(obj,(age,time,q)=>fn(age,time-dt,q,time));
  }
  const duration=106.5+extraTime,finale=94+extraTime,coasterPeak=studios.userData.delay+45.2;
  const fireworks=Array.from({length:6},(_,i)=>99.44+extraTime+i*1.186);
  const {sin,cos,PI,sqrt,min,max,abs,atan2} = Math, TAU=2*PI;
  const side=[-1,1], loop=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
  const rnd=i=>{let q=sin(i*361.987+5.12)*43758.545;return q-Math.floor(q)};
  const clamp=u=>max(0,min(1,u));
  const smooth=(a,b,t)=>{let u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
  const arc=(a,b,t,r=1)=>{let q=u=>u<-r?0:u>r?u:(u+r)**2/(4*r);return (q(t-a)-q(t-b))/(b-a)};
  const rose='#ed5d88',red='#bd294a',wine='rgb(125,33,67)',plum='#542852',pink='#f9afbe',
        paper='#fff1cd',cream='#ffd78f',gold='#ea9a35',bronze='#aa5c36',brown='#592e39',
        mint='#70dec5',green='#23746c',pine='#174156',aqua='#36b6c5',sky='#74bce4',
        blue='#3363b2',indigo='#343884',violet='#8951b0',lilac='#c695dc',ink='#24264f',
        bulb='!#fff4bc',amber='!#ffd269',ice='!#7dffff',peach='!#ffa06d',sugar='!#ff72bd';
  function spin(g,x,y,z,angle) {
    const a=group(g,x,y,z);a.rotation.y=angle;return a;
  }
  function fold(x,z,at,seconds=1.21,angle=0) {
    return tab(0,0,0,at+site.userData.delay,seconds,-1,spin(site,x,0,z,angle));
  }
  const line=(g,x,y,X,Y,z,r,c)=>beam(g,x,y,z,X,Y,z,r,c,5);
  function plate(g,x,y,z,pts,c,d=.04) {
    return poly(g,pts.map(([a,b])=>[x+a,y+b]),z,c,d);
  }
  function oval(g,x,y,z,w,h,c,n=12) {
    const f=group(g,x,y,z);f.scale.x=w;f.scale.y=h;
    disc(f,0,0,0,1,c,n);return f;
  }
  function jewel(g,x,y,z,r,c,count=4,mid=.34,start=0) {
    let pts=[];
    loop(2*count,i=>{
      let a=i*PI/count+start,d=i%2?r*mid:r;
      pts.push([d*sin(a),d*cos(a)]);
    });
    return plate(g,x,y,z,pts,c,.022);
  }
  function dome(g,x,y,z,r,h,c,d=.06) {
    let pts=[[-r,0],[r,0]];
    loop(11,i=>pts.push([r*cos(i*PI/10),h-r+r*sin(i*PI/10)]));
    plate(g,x,y,z,pts,c,d);
  }
  function trim(g,x,y,z,w,n,c=bulb,r=.042) {
    loop(n,i=>disc(g,x-w/2+w*i/(n-1),y,z,r,c,7));
  }
  function crown(g,x,y,z,w,c) {
    plate(g,x,y,z,[[-.45,.01],[-.57,.49],[-.2,.24],[0,.68],[.21,.24],[.57,.49],[.45,.01]].map(([x,y])=>[x*w,y*w]),c);
    box(g,x,y-.05*w,z,w,.09*w,.05,c);
  }
  function pool(g,x,y,z,w,h,color,opacity=.4) {
    let spot=print(g,x,y,z,w,h,(ctx,W,H)=>{
      ctx.scale(W,H);
      const light=ctx.createRadialGradient(.5,.5,0,.5,.5,.492);
      light.addColorStop(0,color);light.addColorStop(1,color+'00');
      ctx.fillStyle=light;ctx.fillRect(0,0,1,1);
    },96,true);
    spot.rotation.x=-PI/2;
    Object.assign(spot.material,{opacity,transparent:true,depthWrite:false,alphaTest:.002,blending:T.AdditiveBlending});
  }

  const dock=70,castOff=57.5;
  function boat(t) {
    const run=arc(castOff+.84,79.24,t,1.03);
    const approach=q=>{
      const z=-.78+1.11*sin(q*TAU*1.36)*smooth(0,.21,q);
      return z+(-.158-z)*smooth(.69,.846,q)
    };
    const angle=run<.69?-.303*cos(run*TAU*1.36)*smooth(0,.18,run):
      -Math.atan((approach(run+.002)-approach(run-.002))/.1212);
    return {x:dock+30.3*run,z:approach(run),y:.065+.018*sin(t*2.8),angle};
  }
  const boardLights=93.4,leaveLights=102.4,saddleHeight=.84;
  const centerLights=landing.position.x+47.7,turnRadius=3.595,hop=.88;
  const takeOff=boardLights-hop,touchDown=leaveLights+hop;
  function lightRide(t) {
    const run=arc(boardLights+.58,leaveLights-.58,t,.58);
    const tail=d=>d<=0?0:d<1?.5*d*d:d-.5;
    const angle=.914*(2*run-1)-.653*tail(takeOff-.21-t)+.689*tail(t-touchDown-.21);
    const running=1-smooth(takeOff-.98,takeOff-.2,t)+smooth(boardLights,boardLights+.68,t)
      -smooth(leaveLights-.68,leaveLights,t)+smooth(touchDown+.2,touchDown+.98,t);
    const settle=smooth(boardLights,boardLights+.093,t)-smooth(boardLights+.093,boardLights+.36,t);
    const bob=.064*sin(2.653*t)*running-.036*settle;
    return {angle,bob}
  }
  function saddle(t,u=1) {
    const {angle,bob}=lightRide(t),r=turnRadius+.218+.937*(1-smooth(0,1,u)),x=-.171;
    const v=u-u*max(0,1-u/.112)**2+(1-u)*max(0,1-(1-u)/.112)**2;
    return {x:centerLights+r*sin(angle)+x*cos(angle),z:-1.74+r*cos(angle)-x*sin(angle),
      y:(saddleHeight-.047+bob)*v+3.92*v*(1-v),saddleYaw:angle,
      wave:.86*(smooth(95.57,96.19,t)-smooth(97.2,97.91,t)),
      face:0,align:smooth(0,.31,u),jump:u===1?0:sin(PI*u),seat:smooth(.56,.96,u),pose:'ride'}
  }
  const approach=saddle(takeOff,0),depart=saddle(touchDown,0);
  function brake(q,start,end,v) {
    return start+(end-start)*q*q*(3-2*q)+v*q*(1-q)*(1-q)
  }
  function route(t) {
    const f=boat(t+37),boatX=f.x-49,deck=f.y-.03,plankTop=.0575;
    if(t<20.5){
      const x=-.45+21.45*arc(-.38,18.81,t,.52);
      const board=smooth(18.35,20.5,t);
      const z=.02+.22*sin(.49*x)+1.32*smooth(12,16.5,t);
      const plank=smooth(19.12,19.32,t),aboard=smooth(19.78,20,t);
      return {x:x+(boatX-x)*board,z:z+(f.z-z)*board,
        y:.005*smooth(17.32,18,t)+(plankTop-.005)*plank+(deck-plankTop)*aboard,face:smooth(18,19.13,t),steady:smooth(18,18.6,t)};
    }
    if(t<=43.48)return {x:boatX,z:f.z,y:deck,pose:'ride',face:1-smooth(20.58,21.88,t),steady:1-smooth(21.88,22.43,t)+smooth(42.36,43.17,t)};
    if(t<takeOff){
      const leave=smooth(43.48,45.35,t),entry=90.33,shop=centerLights+turnRadius*sin(-1.083);
      const street=t=>boatX+(shop-boatX)*arc(45.15,boardLights-.48,t,.48);
      const q=smooth(entry,takeOff,t);
      const x=t<entry?street(t):brake((t-entry)/(takeOff-entry),street(entry),approach.x,(takeOff-entry)*(shop-boatX)/(boardLights-.48-45.15));
      const bank=1.61-.49*smooth(46,51,t)+.39*sin(.389*(t-45))+.39*smooth(69,73,t);
      const z=f.z+(bank-f.z)*leave+(approach.z-bank)*q;
      const y=deck+(plankTop-deck)*smooth(44.1,44.21,t)-plankTop*smooth(44.605,44.82,t);
      return {x,z,y,face:0,steady:1-smooth(44.97,45.39,t)+smooth(takeOff-.58,takeOff-.19,t)}
    }
    if(t<=touchDown)return saddle(t,clamp(min(t-takeOff,touchDown-t)/hop));
    const start=centerLights+turnRadius*sin(1.083),end=120.163+extraStreet,u=t-extraTime;
    const join=105.91,finish=99.61+extraTime,walk=leaveLights+.48;
    const street=t=>start+(end-start)*arc(walk,finish,t,.46);
    const watch=smooth(135.43,136.91,t),turn=130.75,arrival=136.82;
    const speed=(end-start)/(finish-walk);
    const x=t<join?brake((join-t)/(join-touchDown),street(join),depart.x,-(join-touchDown)*speed):
      t<turn?street(t):brake(clamp((t-turn)/(arrival-turn)),street(turn),end,(arrival-turn)*speed);
    const bank=-1.74+turnRadius*cos(1.083)+1.33+.61*sin((u-63)*.437)+.41*smooth(83,87,u);
    const z=depart.z+(bank-depart.z)*smooth(touchDown,join,t);
    return {x,z:z*(1-smooth(134.72,137.84,t)),y:0,face:smooth(134.83,136.57,t),size:1+.067*watch,steady:1-smooth(touchDown+.16,touchDown+.53,t)};
  }
  function camera(t,p) {
    const band=(a,b,c,d)=>smooth(a,b,t)-smooth(c,d,t);
    const port=band(10,17,20,24),ride=band(20,26,41,47);
    const village=band(43,48,52,56),u=t-extraTime;
    const sea=smooth(70,74,u)-smooth(79,82,u),toys=smooth(80,84,u)-smooth(89,94,u);
    const street=band(52,56,85,89),rail=band(69,73,83,87);
    const whorl=band(87.2,93.3,102.1,107.1);
    const towers=band(82.4,86.65,92.19,96.73)+band(98.42,102.93,105.02,108.41);
    const castle=smooth(89.7,98.96,u),final=smooth(98,106.5,u);
    const march=1-smooth(9,13,t);
    const orbit=lightRide(max(boardLights,min(leaveLights,t))).angle;
    const a=(.213*sin(.261*t+.57)+.078*cos(.37*t)+.35*port+.13*ride-.25*village-.12*sea+.15*toys)*(1-castle)*(1-whorl)+.59*orbit*whorl;
    const dist=12.31+2.04*port-.83*ride+1.41*village+3.48*towers-.73*sea+1.41*march+4.69*castle-1.1*final-.51*street+1.78*rail+.24*whorl;
    const height=6.33+.814*port+.71*village+.3*cos(.352*t)*(1-castle)-.67*sea-.51*castle-1.51*street-1.71*whorl+.38*rail+1.18*towers;
    const center=1.97+.96*port+.201*ride+.78*village+1.916*towers+.09*sea+.35*toys+.501*march+.681*street+.596*rail+.731*whorl;
    const lead=(1.38+.64*village-1.2*whorl)*(1-castle);
    return {near:5.2,eye:[p.x+sin(a)*dist,height,p.z+cos(a)*dist],
      aim:[p.x+lead-.84*sin(a),center+(4.59-center)*castle,p.z-1.23*cos(a)-3.9*castle-2.41*towers],fov:34.1+2.37*castle+3.55*towers};
  }
  const lighting=group(world);
  const blend=(a,b,v)=>new T.Color(a).lerp(new T.Color(b),v);
  animate(lighting,(_,t)=>{
    const u=t-extraTime,sea=smooth(69,73,u)-smooth(78,82,u);
    const dusk=smooth(49,65,t)-smooth(103,110,t);
    const day=1-smooth(11,16,t)+smooth(42,47,t)-smooth(102,110,t);
    daylight.visible=day>0;
    daylight.material.opacity=day;
    const blue=smooth(32,43,t);
    const skyColor=blend('#dde6ee','#92c9ff',blue).lerp(new T.Color('#466ecb'),dusk);
    daylight.material.color.copy(skyColor);
    night.visible=day<1;
    const glow=smooth(95,98.8,u);
    world.background.set('#18213e').lerp(skyColor,day);
    world.fog.color.copy(world.background);
    k.sky.color.copy(blend('#ffedd8','#9fc8ff',sea)).lerp(new T.Color('#e4efff'),day);
    k.sky.color.lerp(new T.Color('#ebccff'),.63*dusk);
    k.sky.intensity=1.43+.2*sea+.52*day+.22*glow+.24*dusk;
    k.keyLight.color.copy(blend('#ffe2ca','#6beaff',sea)).lerp(new T.Color('#fffbef'),day);
    k.keyLight.color.lerp(blend('#91aaff','#ffc878',smooth(101,103,u)-smooth(104,106,u)),glow);
    k.keyLight.intensity=1.64-.2*sea+.21*day+.83*glow+.29*dusk;
    k.edge.color.copy(blend('#d4bdff','#a47afa',sea));
    k.edge.intensity=1.35-.53*day+glow;
  });

  let night=print(world,90,11,-19,268,25,(c,w,h)=>{
    let g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#131735');g.addColorStop(.5,'#1c2450');
    g.addColorStop(.77,'#493679');g.addColorStop(1,'#8d5a94');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    loop(1800,i=>{
      let x=w*rnd(i),y=h*rnd(2*i+1),r=.5+rnd(i-211)*1.45;
      c.fillStyle=i%3?'#f5dbb59a':'#b2bdffbc';
      c.fillRect(x-r,y-r,2*r,2*r);
      if(i%13===0){c.fillRect(x-r*2.8,y-.56,5.6*r,1.1);c.fillRect(x-.56,y-r*2.8,1.1,5.6*r);}
    });
  },4096,true);
  night.material.fog=false;
  const daylight=print(world,90,11,-18.94,268,25,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#a6bbcd');sky.addColorStop(1,'#fffffa');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.scale(1,.31);
    for(let i=0;i<680;i++){
      const x=w*rnd(i+47),y=3.24*h*rnd(i+484),r=9+68*rnd(i*11);
      const cloud=c.createRadialGradient(x,y,0,x,y,r);
      cloud.addColorStop(0,'#fffef9ab');cloud.addColorStop(1,'#ffffff00');
      c.fillStyle=cloud;c.fillRect(x-r,y-r,r*2,r*2);
    }
  },3072,true);
  Object.assign(daylight.material,{fog:false,transparent:true,alphaTest:0,depthWrite:false});
  daylight.renderOrder=-10;
  for(let j=0;j<3;j++){
    let pts=[[-37,-1],[218,-1]];
    loop(335,i=>pts.push([218-.76*i,1.45+.66*rnd(93*i+j)+.4*sin(.53*i)+.24*cos(.79*i)-j*.36]));
    poly(world,pts,-17+j*1.28,['#393763','#20365d','#15294e'][j],.06);
  }
  box(world,85,-.74,-12,275,.47,100,ink);
  box(world,1,-.21,-10,34,.405,65,'#594460');
  box(world,37,-.21,-12.83,38,.405,17,'#55416b');
  box(world,37,-.21,10.85,38,.405,16,'#583f72');
  box(world,142,-.21,-10,172,.405,65,'#594460');

  function paving(x,z,width,depth,parade) {
    let g=group(world,x,-.002,z);
    g.rotation.x=-PI/2;
    print(g,0,0,0,width,depth,(c,w,h)=>{
      c.scale(w/width,h/depth);c.translate(width/2,depth/2);
      const row=.405;
      c.fillStyle='#443954';c.fillRect(-width/2,-depth/2,width,depth);
      for(let j=0;j<depth/row+1;j++){
        let y=j*row-depth/2;
        for(let m=0;m<width/.75+1;m++){
          let u=m*.75-width/2-.34*(j%2),v=Math.floor(rnd(j*81+m)*5);
          c.fillStyle=['#76597a','#936a83','#95677a','#9c737e','#855e73'][v];
          c.fillRect(u+.012,y+.01,.723,row-.025);
          c.fillStyle='#f597912e';c.fillRect(u+.02,y+.014,.72,.035);
        }
      }
      if (parade) {
        c.fillStyle='#6d5d70';c.fillRect(-width/2,-6.5,width,5.8);
        for(let j=-6;j<-1;j++) {
          c.fillStyle='#62556b';
          c.fillRect(-width/2,j,width,.023);
        }
        for(let z of [-5.99,-.83]){
          c.fillStyle='#ffba80';c.fillRect(-width/2,z,width,.08);
          c.fillStyle='#372e54';c.fillRect(-width/2,z+.084,width,.08);
        }
        for(let z of [-4.22,-2.92]){
          c.fillStyle='#383143';c.fillRect(-width/2,z,width,.103);
          c.fillStyle='#a59caf';c.fillRect(-width/2,z+.008,width,.042);
        }
      } else {
        c.lineWidth=.08;
        side.forEach(d=>{
          c.strokeStyle='#dea675';c.beginPath();c.moveTo(-width/2,1+d*2.28);
          c.lineTo(width/2,1+d*2.28);c.stroke();
          c.strokeStyle='#6e4561';c.lineWidth=.17;c.beginPath();c.moveTo(-width/2,1+d*2.51);
          c.lineTo(width/2,1+d*2.51);c.stroke();
        });
      }
    },1536);
  }
  paving(3,-.1,30,20,true);
  for(let i=0;i<6;i++)paving(68+24*i,-.1,24,20,false);

  function lamp(x,z,at,sign=1) {
    let p=fold(x,z,at,.81);
    cyl(p,0,.16,0,.111,.23,.32,pine,8);
    cyl(p,0,1.055,0,.056,.094,1.661,pine,8);
    cyl(p,0,1.9,0,.147,.128,.14,gold,8);
    cyl(p,0,2.22,0,.243,.176,.572,bulb,6);
    cyl(p,0,2.542,0,.085,.304,.153,pine,6);
    cyl(p,0,2.71,0,.014,.074,.191,gold,6);
    for(let d of side)beam(p,d*.126,1.957,.114,d*.193,2.49,.126,.017,pine,5);
    glow(p,0,2.26,.196,1.8,'#ffcf6f',.66);
    pool(site,x,.009,z,3.64,3.06,'#f7ae5d',.44);
    if (sign) {
      box(p,.34*sign,1.798,0,.739,.051,.053,gold);
      plate(p,0,0,.034,[[.167*sign,1.754],[.659*sign,1.754],[.659*sign,.922],[.408*sign,1.088],[.167*sign,.922]],sign===1?wine:blue);
      crown(p,.414*sign,1.31,.075,.29,amber);
    }
  }
  function garden(x,z,at,w=3.45) {
    let s=fold(x,z,at,.88);
    box(s,0,.182,0,w,.338,.76,bronze);
    box(s,0,.345,0,w+.126,.123,.8,cream);
    box(s,0,.406,0,w-.061,.042,.668,green);
    box(s,0,.067,.384,w-.067,.05,.029,'#de9a56');
    loop(12,i=>{
      const u=(w-.418)*(i/11-.5),v=.545+.104*sin(i*x+3),z=-.149+i*.024;
      oval(s,u,v,z,.29,.174+v*.138,i%2?green:'#438363',7);
      const twig=group(s,u,v,z+.018);
      twig.rotation.z=.54*sin(i*1.94+x);
      for(let d of side){
        const leaf=group(twig,0,0,.009);
        leaf.rotation.y=d*.55;
        plate(leaf,0,0,0,[[0,-.069],[.088*d,.065],[0,.218]],d>0?'#6b996b':'#9bb977',.011);
      }
      if (i%2)jewel(s,u-.113,v+.076,.186,.148,i%3?pink:amber,6,.62);
      jewel(s,u,v-.04,.254,.106,i%2?rose:cream,5,.67);
      disc(s,u,v-.04,.279,.039,i%2?cream:gold,7);
    });
  }
  function tree(x,z,at,h=3) {
    const p=fold(x,z,at,1.07);
    p.scale.y=h/3;
    cyl(p,0,.67,0,.061,.147,1.37,brown,6);
    side.forEach(s=>line(p,0,.837,.488*s,1.622,.038,.063,bronze));
    for(let j=0;j<3;j++){
      const leaf=group(p,(j-1)*.044,.085*j,-.18+.207*j);
      const n=9-j,r=.596-.103*j;
      loop(n,i=>{
        const a=TAU*i/n+j*.62,d=.454+.077*rnd(j*47+i+x);
        oval(leaf,r*cos(a),2.017+.912*r*sin(a),.016*i,d,d*.956,
          [['#103f46',pine],['#116057',green],['#276a63','#3d7a61']][j][i%2],9);
      });
    }
    oval(p,0,2.134,.386,.564,.527,'#387560',10);
    loop(17,i=>{
      const a=i*2.4,r=.22+.703*sqrt(i/16);
      const s=group(p,r*cos(a),2.103+.824*r*sin(a),.428);
      s.rotation.z=-a+1.067;
      for(const d of side){
        const fold=group(s);fold.rotation.y=d*.58;
        plate(fold,0,0,0,[[0,-.068],[d*.079,.039],[0,.188]],d>0?'#235f53':'#63906a',.012);
      }
      disc(s,0,-.067,.033,.032,i%3?amber:ice,7);
    });
  }
  site=mainStreet;
  for(const [x,z,at] of [[-4,3.32,-1],[5,3.42,.1],[13,3.42,4],[17.25,4.022,7.75]])garden(x,z,at);
  for(const [x,z,at] of [[-5.12,-5.91,-2],[4.27,-5.93,.31],[10.5,-5.91,1.998],[16.49,-5.79,5.69]])lamp(x,z,at,x>11?-1:1);
  tree(-6.58,-5.37,-1);tree(17.08,-8.625,6.7,4);

  function bow(g,x,y,z,r) {
    for(let d of side) {
      let p=group(g,x,y,z);p.scale.set(r*d,r,r);
      plate(p,0,0,.02,[[0,0],[.671,.41],[.761,.357],[.698,-.25],[.369,-.274]],red);
      plate(p,0,0,.013,[[0,0],[.46,-1.046],[.257,-.932],[.143,-1.182],[-.09,-.166]],wine);
      line(p,.05,.018,.543,.126,.056,.038,rose);
    }
    disc(g,x,y,z+.066,.18*r,'#ec494d',8);
  }
  function wreath(g,x,y,z,r) {
    loop(15,i=>{
      let a=TAU*i/15,u=x+r*sin(a),v=y+r*cos(a);
      disc(g,u,v,z+.003*i,r*.324,i%2?pine:green,8);
      if(i%2)disc(g,u,v,z+.067,r*.113,i%3?bulb:red,6);
    });
    bow(g,x,y-.73*r,z+.097,r*.915);
  }
  function windowPane(g,x,y,z,w,h,shutter) {
    const frame=shutter?cream:paper;
    box(g,x,y,z,w+.134,h+.146,.096,frame);
    box(g,x,y,z+.048,w+.048,h+.056,.084,brown);
    box(g,x,y,z+.096,w,h,.046,shutter?amber:bulb);
    box(g,x,y,z+.13,.033,h,.031,frame);box(g,x,y+.15*h,z+.123,w,.037,.03,brown);
    if (shutter) for (let d of side) {
      box(g,x+d*(w/2+.14),y,z+.024,.139,h+.084,.14,green);
      loop(4,i=>box(g,x+d*(w/2+.14),y+h*(i*.214-.333),z+.117,.137,.031,.032,mint));
    }
    box(g,x,y-h/2-.064,z+.08,w+.256,.087,.248,frame);
    glow(g,x,y,z+.129,1.57*w,amber,.264);
  }
  function victorian(x,z,w,h,color,accent,text,style) {
    let g=fold(x,z,max(.22+.073*(x+5.67),(x-6)/1.33),1.243);
    box(g,0,h/2,-1.19,w,h,2.369,color);
    for(let y of [.198,2.72,2.944,h-.31,h-.183,h]) {
      box(g,0,y,-1.064,w+.016,.119,2.626,y===h?paper:cream);
    }
    for(let d of side) {
      box(g,d*(w*.5-.128),h/2,.141,.223,h,.21,paper);
      box(g,d*(w*.5-.147),1.155,.349,.207,2.257,.498,accent);
      box(g,d*(w*.5-.179),.16,.355,.267,.283,.549,cream);
    }
    let zRoof=style===1?.37:.242;
    if (style===1) {
      plate(g,0,h,zRoof,[[-w*.501,0],[-w*.398,.848],[w*.398,.848],[w*.501,0]],pine,2.64);
      box(g,0,h+.86,-.96,w*.827,.149,2.69,accent);
      loop(3,i=>{
        let a=(i-1)*w*.29;
        dome(g,a,h-.014,zRoof+.04,.448,.84,cream);
        dome(g,a,h-.012,zRoof+.07,.315,.71,amber);
        box(g,a,h+.286,zRoof+.103,.036,.53,.031,brown);
      });
    } else {
      plate(g,0,h,.084,[[-.376*w,0],[0,.932],[.376*w,0]],accent,1.23);
      for(let d of side)line(g,d*w*.401,h-.069,0,h+.93,.134,.069,paper);
      disc(g,0,h+.29,.154,.268,cream,16);disc(g,0,h+.29,.193,.182,color,16);
      if(style===2){
        cyl(g,0,h+.982,-.148,.729,.716,.77,paper,8);
        cyl(g,0,h+1.752,-.148,.02,.962,1.003,red,8);
        cyl(g,0,h+2.473,-.148,.029,.029,.617,gold,7);
        dome(g,0,h+.675,.574,.173,.467,amber);
      }
    }
    trim(g,0,h-.2,.314,w-.16,18,bulb,.04);
    for(let i of [-1,0,1]){
      let u=i*w*.293;
      windowPane(g,u,3.027+(h-3.18)*.517,.112,.644,(h-3.497)*.758,true);
      windowPane(g,u,1.101,.169,w*.218,1.444,false);
      if(i===0) {
        box(g,u,1.04,.323,w*.191,1.912,.127,accent);
        box(g,u,1.327,.407,w*.148,.814,.073,amber);
        disc(g,u+.263,.852,.465,.045,gold,6);
      }
    }
    loop(13,i=>{
      let u=(i-6)*(w-.33)/13,sw=(w-.33)/13-.002;
      box(g,u,2.097,.536,sw,.089,.771,i%2?paper:accent).rotation.x=.375;
      box(g,u,1.881,.884,sw,.149,.081,i%2?paper:accent);
    });
    box(g,0,2.506,.295,w-.34,.588,.133,bronze);
    box(g,0,2.506,.374,w-.436,.498,.106,accent);
    label(g,text,0,2.509,.447,w-.526,.43,bulb,'bold Georgia');
    for(let d of side) {
      loop(11,i=>{
        let x=w*.45*d*i/10,y=3.181-.302*sin(i*PI/10);
        disc(g,x,y,.467+.003*i,.147,i%2?pine:green,6);
        if(i%2)disc(g,x,y,.524,.048,bulb,7);
      });
      bow(g,w*.431*d,3.18,.566,.353);
    }
    wreath(g,0,3.178,.612,.312);
    pool(site,x,.005,z+.9,w*1.51,3.759,'#ed985d',.37);
  }
  const stores=[
    [-5.67,5.467,4.61,'#e5e0d3',wine,'CONFECTIONERY',0],
    [-.459,4.896,5.37,'#dfceb5',wine,'MAIN ST. CINEMA',1],
    [4.232,4.419,4.733,'#c4ad8c',brown,'CRYSTAL ARTS',2],
    [9,5.093,5.279,'#cf8c76',wine,'ICE CREAM PARLOR',0],
    [13.885,4.558,4.707,'#c97967',pine,'Main Street FASHIONS',1]
  ];
  stores.forEach(([x,w,h,c,accent,text,style],i)=>victorian(x,-7.384-.145*(i%2),w,h,c,accent,text,style));
  {
    let g=fold(-3.21,-5.382,-.126,1.366);
    cyl(g,0,.273,0,.774,.864,.56,bronze,10);
    loop(5,i=>{
      const r=1.452-i*.226,y=.551+i*.881;
      cyl(g,0,y+.677,0,.07,r,1.568,i%2?'#186357':'#125847',13);
      loop(18,j=>{
        let p=spin(g,0,0,0,TAU*j/18);
        const name=j%4?bulb:j%3?red:amber;
        disc(p,0,y+.086+.085*sin(PI*j/3),r*.894,.056,name,7);
        disc(p,0,y+.372,r*.729,.102,j%3?red:amber,8);
        if(j%5===0)glow(p,0,y+.144,r*.895,.75,amber,.59);
      });
      if(!(i%2))bow(g,0,y+.52,r*.626,.359);
    });
    jewel(g,0,5.663,0,.476,amber,5,.49);glow(g,0,5.653,.13,2.22,amber,.68);
    loop(8,i=>{
      let p=spin(g,0,0,0,i*TAU/8);
      const h=.34+.45*rnd(i);
      box(p,0,h*.5,1.197,.699,h,.61,[wine,mint,violet][i%3]);
      box(p,0,h*.5,1.197,.109,h+.023,.633,gold);
      bow(p,0,h,1.322,.264);
    });
  }


  function paradeFloat(i) {
    const g=group(world);
    g.scale.z=i===2?.722:.889;
    animate(g,(_,t)=>{
      const x=3.61+7.38*i-1.347*t;
      g.position.set(x,.009*sin(4.52*t+1.78*i),-3.142+.62*smooth(.8,-1.51,x));
      g.visible=t<12+i*3.5;
    });
    return g;
  }
  const ginger='#aa7159',snow='#fffdf9',saffron='#edbc54',berry='#b72b35',leafCandy='#4e964a';
  function heart(g,x,y,z,r,c) {
    const path=[];
    loop(20,i=>{
      const a=TAU*i/20;
      path.push([r*sin(a)**3,r*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16]);
    });
    plate(g,x,y,z,path,c);
  }
  function icing(g,x,y,z,w,n,r,c) {
    loop(n,i=>{
      let q=i/(n-1);
      oval(g,x+w*(q-.5),y+.017*sin(i*1.652),z+.023*cos(i),r,r*(.689+.906*rnd(i+123)),c,8);
    });
  }
  {
    const g=paradeFloat(0);
    box(g,0,.239,0,4.574,.367,2.203,'#42774d');
    for(let i=0;i<32;i++) {
      const x=4.37*i/32-2.18,u=x+.14;
      line(g,x,.231+.084*sin(i*1.483),u,.231+.084*sin((i+1)*1.483),1.127,.053,
        i<8?'#ff971c':i<17?'#ffe040':i<27?violet:red);
    }
    box(g,.053,1.194,0,3.253,1.576,1.864,ginger);
    for(let d of side) {
      const end=spin(g,.053+d*1.629,0,0,d*PI/2);
      plate(end,0,1.962,.015,[[-.957,0],[0,1.426],[.954,0]],ginger);
      box(end,0,1.049,.042,.791,1.233,.069,'#8e533f');
      box(end,0,1.316,.081,.526,.482,.026,'#4b5362');
      box(end,0,1.704,.122,.853,.118,.166,pink);
      for(let n=-2;n<=2;n++)heart(end,n*.173,2.441,.072,.081,berry);
      for(let s of side) {
        const x=.053+d*1.602;
        cyl(g,x,1.197,s*.961,.102,.102,1.523,snow,9);
        for(let i=0;i<24;i++) {
          let a=TAU*i/6,b=TAU*(i+1)/6;
          beam(g,x+.09*cos(a),.497+.061*i,s*.961+.09*sin(a),x+.09*cos(b),.558+.061*i,s*.961+.09*sin(b),.053,berry,6);
        }
      }
      let roof=group(g,.041,3.519,0);
      roof.rotation.x=d*.881;
      box(roof,0,0,d*1.077,3.966,.136,2.184,snow);
      const candies=['#9dc961','#cf6764','#f2e14d','#9572ae','#ffa750'];
      loop(6,j=>loop(10,i=>{
        const x=(i-4.5)*.388,z=d*(.193+j*.356);
        let tile=box(roof,x,.102,z,.369,.154,.323,candies[(3*i+2*j+(i%3))%5]);
        tile.rotation.y=.044*sin(i*9+j);
        if (!j || (i===5 && j===2))box(roof,x,.19,z-.089*d,.402,.067,.178,snow);
      }));
      icing(g,0,1.887,d*1.356,3.851,23,.127,snow);
      const crest=group(g,d*1.607,3.734,.015);crest.rotation.z=d*.188;
      heart(crest,0,0,0,.198,snow);heart(crest,0,0,.038,.168,berry);
      heart(crest,-.317*d,-.048,.064,.129,berry);
    }
    box(g,.036,1.211,.984,1.261,.776,.06,brown);
    box(g,.036,1.211,1.022,1.178,.685,.066,'#657a84');
    loop(4,i=>{
      let x=-.406+i*.298;
      box(g,x-.141,1.199,1.067,.031,.68,.037,brown);
      heart(g,x,1.347,1.099,.109,paper);heart(g,x,1.347,1.132,.087,berry);
      line(g,x,1.226,x,.881,1.096,.014,pine);
    });
    box(g,.027,1.613,1.049,1.28,.094,.102,saffron);
    for(let d of side) {
      box(g,.017+d*.993,1.218,1.068,.556,.732,.201,'#29794c');
      for(let s of side)box(g,.009+d*1.213,1.219+s*.298,1.18,.143,.141,.08,'#8ad35d');
      heart(g,d*.992,1.254,1.184,.185,snow);heart(g,d*.992,1.254,1.217,.154,berry);
      loop(4,i=>box(g,1.513*d,.468+.269*i,1.039,.127,.209,.128,[pink,cream,lilac,red][i]));
    }
    box(g,1.079,3.373,-.293,.334,.662,.297,ginger);
    box(g,1.079,3.72,-.293,.47,.084,.388,snow);
    icing(g,0,3.563,.152,3.821,19,.137,snow);
  }

  {
    const g=paradeFloat(1),lime='#93bc35',metal='#eccb7b';
    box(g,0,.441,0,4.653,.751,1.795,lime);
    box(g,-1.252,1.252,-.052,1.706,.878,1.373,cream);
    for(let i=0;i<7;i++){
      let p=group(g,-1.908+i*.238,1.282,.671);
      box(p,0,0,0,.113,.791,.072,berry).rotation.z=-.378;
    }
    for(let d of side) {
      disc(g,1.714*d,.264,.961,.273,brown,13);
      oval(g,1.714*d,.342,.992,.386,.286,'#dc5c47',11);
      disc(g,1.714*d,.312,1.037,.183,rose,12);
      disc(g,1.714*d,.312,1.074,.091,amber,8);
    }
    function gear(x,y,r,color,index) {
      const q=group(g,x,y,1.051+.07*index);
      const path=[];
      loop(14,i=>{for(let j=0;j<4;j++){
        let a=TAU*(i*4+j)/56,d=r*(j===1||j===2?1:.846);
        path.push([d*cos(a),d*sin(a)]);
      }});
      plate(q,0,0,0,path,color,.074);
      disc(q,0,0,.054,.679*r,index%2?lime:snow,14);
      if (index%2) {
        for(let a of [0,PI/2])box(q,0,0,.082,.079,r*1.36,.065,berry).rotation.z=a;
        disc(q,0,0,.128,r*.218,cream);
      } else {
        loop(6,i=>{
          let p=group(q);p.rotation.z=TAU*i/6;
          plate(p,0,0,.097,[[0,0],[-.24*r,.38*r],[-.21*r,.61*r],[.116*r,.603*r],[-.043*r,.273*r]],berry);
        });
      }
      animate(q,(_,t)=>{q.rotation.z=(index%2?-1:1)*t*.757/r});
    }
    gear(-.665,.491,.476,'#e78628',0);gear(.123,.661,.384,berry,1);gear(.932,.448,.481,'#96c8d6',2);
    box(g,.935,1.339,0,1.318,1.047,1.32,paper);
    loop(4,i=>{
      let x=.574+.221*i;
      let a=group(g,x,1.804,-.025);
      a.rotation.z=-.276-.208*i;
      cyl(a,0,.55,0,.103,.064,1.174,metal,8);
      cyl(a,0,1.091,0,.132,.081,.213,metal,8);
      cyl(a,0,1.202,0,.091,.091,.01,brown,8);
    });
    for(let i=0;i<4;i++){
      let h=[2.322,2.781,2.506,2.131][i],x=[-1.893,-1.156,-.499,.194][i];
      let p=group(g,x,h-1.076,.604);
      cyl(p,0,.052,0,.211,.092,.242,metal,8);
      cyl(p,0,.361,0,.264,.172,.441,'#b2caca',9);
      cyl(p,0,.792,0,.187,.263,.419,'#c3d9e2',9);
      cyl(p,0,1.027,0,.119,.266,.169,metal,8);
      disc(p,0,1.178,.038,.071,metal,8);
      loop(5,j=>disc(p,.093*sin(j*3.83),.268+.124*j,.289+.009*j,.106,[violet,leafCandy,'#ab71c6',red][i],9));
      line(p,-.194,.331,-.194,.785,.335,.027,snow);
    }
    const globe=group(g,.49,3.003,0);
    cyl(globe,0,-.914,0,.512,.233,.376,metal,14);
    const radius=.923;
    disc(globe,0,0,.038,radius,'#e2d7bc',38);
    print(globe,0,0,.087,1.847,1.847,(c,w,h)=>{
      c.translate(w/2,h/2);c.scale(w/2,h/2);
      c.beginPath();c.arc(0,0,.983,0,TAU);c.clip();
      c.fillStyle='#755746';c.fillRect(-1,-1,2,2);
      const colors=['#e6cc3f','#ba342b','#58b75e','#ef7344','#4289b6','#995789','#df80a4'];
      loop(18,j=>loop(16,i=>{
        let x=(i-7.646)*.133+(j%2)*.063,y=(j-8.45)*.116;
        let r=.067+.012*rnd(j*6+i);
        c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=colors[Math.floor(7*rnd(i+j*16))];c.fill();
        c.beginPath();c.arc(x-r*.246,y-.34*r,r*.278,0,TAU);c.fillStyle='#ffffff7d';c.fill();
      }));
      let t=c.createRadialGradient(-.32,-.42,.039,0,0,.989);
      t.addColorStop(0,'#ffffffbc');t.addColorStop(.33,'#ffffff22');
      t.addColorStop(.738,'#34204b08');t.addColorStop(1,'#2a1e37a7');
      c.fillStyle=t;c.fillRect(-1,-1,2,2);
    },256);
    cyl(globe,0,.893,0,.325,.518,.148,metal,16);
    const bird=group(globe,0,.999,0);
    oval(bird,0,.197,0,.207,.141,'#e99847');
    disc(bird,-.162,.374,.058,.103,green);
    plate(bird,0,0,.068,[[-.245,.405],[-.349,.368],[-.239,.342]],gold);
    plate(bird,0,0,.087,[[-.01,.216],[.173,.089],[.306,.409]],cream);
    loop(3,i=>line(bird,.16,.157,.397,.123+i*.068,.072,.017,metal));
    animate(bird,(_,t)=>{bird.rotation.y=1.248*sin(t*2.406)});
  }

  {
    const g=paradeFloat(2),brass='#dbc27c',periwinkle='#7c80b9';
    const stage=group(g);
    stage.rotation.y=PI/8;
    cyl(stage,0,.375,0,2.124,2.081,.644,snow,8);
    cyl(stage,0,.764,0,2.171,2.168,.184,periwinkle,8);
    cyl(stage,0,.813,0,2.183,2.184,.073,snow,8);
    cyl(stage,0,3.402,0,2.218,2.218,.336,periwinkle,8);
    cyl(stage,0,3.607,0,.09,2.269,.133,brass,8);
    cyl(stage,0,3.694,0,.166,.211,.122,brass,8);
    crown(stage,0,3.759,.092,.507,brass);
    loop(8,i=>{
      let p=spin(stage,0,0,0,TAU*i/8+PI/8);
      box(p,0,.414,1.947,1.442,.427,.074,brass);
      for(let d of side){
        disc(p,d*.282,.436,1.997,.18,cream,10);
        disc(p,d*.282,.436,2.036,.125,brass,10);
      }
      box(p,0,.898,1.944,1.649,.062,.11,brass);
      box(p,0,1.695,1.944,1.642,.059,.113,brass);
      loop(9,j=>box(p,(j-4)*.166,1.291,1.94,.038,.771,.054,snow));
      box(p,.811,1.266,1.939,.135,.941,.147,snow);
      cyl(p,.811,2.473,1.94,.086,.076,1.501,snow,8);
      cyl(p,.811,1.903,1.94,.112,.054,.287,snow,8);
      cyl(p,.811,2.061,1.94,.091,.112,.081,brass,8);
      box(p,0,3.565,2.072,1.779,.051,.079,brass);
      loop(6,j=>{
        const x=.292*(j-2.5);
        plate(p,x,3.24,2.075,[[-.15,.077],[0,-.171],[.151,.077]],periwinkle);
        for(let d of side)line(p,x,3.066,x+.143*d,3.294,2.106,.021,brass);
      });
      const flag=group(p,.812,3.59,1.937);
      cyl(flag,0,.262,0,.016,.016,.545,brass,6);
      plate(flag,0,0,.033,[[0,.528],[.321,.426],[.291,.363],[.617,.317],[.486,.268],[.232,.319],[.226,.354],[0,.343]],brass);
      animate(flag,(_,t)=>{flag.rotation.y=.319*sin(t*3.175+i)});
      for(let dy of [0,-2.791]){
        const corsage=group(p,.817,3.103+dy,2.019);
        loop(8,j=>disc(corsage,.164*sin(j*PI/4),.21*cos(j*PI/4),.031+.006*(j%2),.083,j%2?brass:'#ced4d5',8));
        jewel(corsage,0,0,.074,.215,snow,6,.55);
        disc(corsage,0,0,.111,.063,brass,9);
        box(corsage,.033,-.216,.119,.045,.307,.041,brass).rotation.z=.221;
      }
    });
  }

  {
    const g=paradeFloat(3),frost='#cce5ec',gilt='#dfb05d',crimson='#b51e35';
    box(g,0,.308,0,4.972,.478,2.083,snow);
    plate(g,0,0,1.117,[[-2.526,.149],[-2.598,.612],[-2.176,.904],[-.223,1.172],[.331,1.477],[1.446,1.834],[2.429,1.641],[2.542,.114]],snow,2.244);
    function spiral(p,x,y,z,r,c,d=1) {
      let prev;
      loop(19,i=>{
        let a=TAU*i/13,rad=r*(1-i/21);
        const v=[x+rad*cos(a)*d,y+rad*sin(a)];
        if(prev)line(p,...prev,...v,z,.026,c);prev=v;
      });
    }
    for(let i=0;i<3;i++){
      let p=spin(g,-1.942+.664*i,.29+.269*i,.592-i*.268,-.14*i);
      box(p,0,.351,0,.764,.836,.794,'#885f60');
      plate(p,0,.764,.402,[[-.422,0],[0,.501],[.423,0]],'#795548',.838);
      for(let d of side){
        let f=group(p,0,1.319,0);
        f.rotation.z=d*.873;
        box(f,-d*.344,0,0,.82,.152,1.132,snow);
        line(p,0,1.316,d*.456,.763,.559,.062,snow);
        oval(p,.415*d,.701,.538,.091,.224,snow,8);
      }
      box(p,0,.323,.428,.299,.56,.093,wine);
      box(p,0,.861,.434,.241,.218,.089,amber);
      box(p,.219,1.319,-.191,.18,.338,.21,'#956d67');
      box(p,.219,1.489,-.19,.253,.071,.281,snow);
    }
    for(let i=0;i<5;i++){
      let x=-2.163+i*1.061,y=.262+.158*i;
      oval(g,x,y,1.177,.433,.267,frost,16);
      oval(g,x+.277,y+.04,1.199,.317,.18,frost,14);
      spiral(g,x-.133,y,1.24,.176,'#8faebf');
      jewel(g,x+.141,y+.026,1.244,.138,snow,6,.28);
    }
    const s=group(g,.291,1.573,.304);
    for(let d of side) {
      let p=group(s,0,0,d*.669);
      const bowl=[[-1.614,1.008],[-1.486,.739],[-1.235,.593],[-.914,.509],[-.279,.462],[.443,.511],[1.148,.73],[1.47,1.014],[1.653,1.485],[1.513,1.632],[1.294,1.581],[1.045,1.351],[.867,1.182],[.596,1.153],[.432,1.302],[.28,1.298],[.073,1.165],[-.24,1.033],[-.531,1.04],[-.907,1.329],[-1.217,1.461],[-1.444,1.392]];
      plate(p,0,0,0,bowl,crimson,.167);
      loop(bowl.length,i=>line(p,...bowl[i],...bowl[(i+1)%bowl.length],.032,.035,gilt));
      line(p,-1.317,.066,1.543,.258,.023,.051,gilt);
      spiral(p,-1.328,.352,.077,.38,gilt,-1);
      spiral(p,-1.221,1.503,.094,.264,gilt,1);
      spiral(p,-.533,.32,.092,.231,gilt);
      spiral(p,.351,.343,.091,.218,gilt,-1);
      spiral(p,1.172,.523,.086,.307,gilt);
      line(p,.828,.224,1.246,.788,.029,.041,gilt);
    }
    oval(s,1.043,1.99,.214,.834,.663,'#24714d',22);
    oval(s,1.102,2.367,.249,.784,.248,'#328957',20);
    loop(4,i=>{
      let q=group(s,.616+i*.317,2.478,.197+.006*i);
      q.rotation.z=.213*sin(i*2.374);
      box(q,0,.18,0,.326,.338,.346,[red,sky,cream,green][i]);
      box(q,0,.196,0,.047,.371,.36,cream);
    });
    const santa=group(s,-.327,.925,.32);
    oval(santa,0,.455,.024,.404,.585,crimson,14);
    box(santa,0,.347,.054,.75,.104,.078,brown);
    disc(santa,-.071,1.057,.12,.289,snow);
    oval(santa,-.118,1.14,.151,.211,.207,'#ffca97');
    oval(santa,-.126,.946,.195,.215,.238,snow);
    disc(santa,-.215,1.163,.196,.033,brown,8);
    oval(santa,-.28,1.103,.244,.071,.058,'#ef9477');
    plate(santa,0,1.264,.146,[[-.339,0],[-.247,.293],[.016,.407],[.298,.277],[.39,.041],[.148,.141],[.207,0]],crimson);
    oval(santa,-.037,1.292,.188,.352,.083,snow);
    disc(santa,.359,1.277,.193,.085,snow,9);
    const hand=group(santa,-.225,.672,.197);
    line(hand,0,0,-.506,.091,.087,.137,crimson);
    line(hand,-.486,.088,-.576,.109,.105,.158,snow);
    oval(hand,-.72,.158,.112,.136,.104,snow);
    disc(hand,-.719,.237,.116,.066,snow,8);
    animate(hand,(_,t)=>{hand.rotation.z=-.563-.391*sin(t*3.772)});
    for(let i=0;i<4;i++){
      let p=group(g,2.015+.364*sin(2*i),1.322+.429*i,1.119);
      jewel(p,0,0,.053,.384,'#a4c7d9',6,.212);
      jewel(p,0,0,.086,.316,snow,6,.246);
    }
  }

  function palaceTurret(parent,x,y,z,h,r,wall,roof,lit=false) {
    const g=group(parent,x,y,z),top=h*.644,cap=h-top;
    const stone=lit?lilac:'#e9aec4';
    cyl(g,0,top/2,0,r*.915,r,top,wall,12);
    for(let fraction of [.091,.65,.84,.98]){
      cyl(g,0,top*fraction,0,r*1.096,r*.997,r*.125,fraction===.84?gold:stone,12);
    }
    cyl(g,0,top+r*.097,0,1.185*r,1.131*r,.207*r,cream,12);
    cyl(g,0,top+cap*.478,0,.013,1.243*r,cap,roof,12);
    for(let n=1;n<=3;n++){
      let d=n*.164,rad=(1-d)*1.257*r;
      cyl(g,0,top+cap*d,0,rad,rad+.009,.029,n===3?gold:blue,12);
    }
    cyl(g,0,h,0,.023,.059,.361,amber,7);
    jewel(g,0,h+.226,.036,.136,bulb);
    if(r>.409) {
      for(let j=-1;j<=1;j++) {
        const q=spin(g,0,0,0,j*1.095);
        let wy=top*.704,wh=top*.252;
        dome(q,0,wy-wh*.402,r*.961,.263*r,wh,indigo);
        dome(q,0,wy-wh*.362,r*.99,.175*r,wh*.823,lit?ice:amber);
        box(q,0,wy-wh*.411,r*.982,.544*r,.053,.136,cream);
        if (j===0) {
          dome(q,0,top*.298,r*1.014,.257*r,wh,ink);
          dome(q,0,top*.318,r*1.039,.178*r,wh*.787,lit?sugar:bulb);
        }
      }
    }
  }
  {
    site=palace;
    const px=22.163;
    const upper=fold(px,-8.836,11.296,2.19);
    palaceTurret(upper,.246,0,0,10.43,.978,'#b192df',indigo,true);
    palaceTurret(upper,-1.087,0,.204,7.951,.614,lilac,blue,true);
    palaceTurret(upper,1.481,0,.435,7.333,.628,pink,blue);
    for(let d of side) {
      let a=fold(px+3.86*d,-7.014,9.497+d*1.252,1.766,-d*.049);
      box(a,0,1.248,-.636,3.471,2.454,1.392,sky);
      box(a,0,2.502,-.611,3.461,.159,1.509,cream);
      loop(10,i=>box(a,i*.346-1.57,2.695,.057,.194,.302,.159,lilac));
      loop(5,i=>{
        dome(a,i*.642-1.298,.669,.129,.187,1.243,indigo);
        dome(a,i*.642-1.298,.702,.179,.118,1.113,i%2?sugar:ice);
      });
      palaceTurret(a,-.367*d,0,.227,d===1?6.613:7.283,.776,'#c2a7e8',indigo,true);
      palaceTurret(a,1.526*d,0,.31,4.527,.584,'#827bd1',blue);
      palaceTurret(a,-1.324*d,2.21,-.871,3.943,.375,sky,indigo);
      box(a,.827*d,2.159,.337,.397,1.652,.078,blue);
      jewel(a,.827*d,2.533,.387,.194,amber,4);
      pool(site,px+3.8*d,.014,-6.11,7.046,6.49,'#7d62ed',.619);
    }
    const front=fold(px,-5.62,10.862,1.915);
    box(front,0,1.952,-1.17,4.416,3.887,2.391,'#d89ac5');
    plate(front,0,3.77,.116,[[-2.174,0],[0,2.447],[2.174,0]],pink,.658);
    for(let d of side) {
      line(front,0,6.256,d*2.232,3.804,.228,.074,cream);
      line(front,0,5.973,d*1.891,3.842,.228,.047,bronze);
      palaceTurret(front,1.881*d,0,.431,5.492,.483,'#937cc3',indigo,true);
      palaceTurret(front,1.28*d,2.74,.226,3.478,.216,cream,blue);
      dome(front,1.319*d,.738,.157,.213,1.162,wine);
      dome(front,1.319*d,.808,.21,.143,1.012,amber);
      box(front,d*1.157,3.05,.238,.486,1.417,.091,blue);
      plate(front,d*1.157,2.346,.31,[[-.244,.018],[0,-.281],[.243,.018]],blue);
      crown(front,d*1.157,3.049,.311,.339,amber);
    }
    for(let i=0;i<4;i++)dome(front,0,.011,.148+i*.053,1.087-i*.112,3.244-.139*i,[cream,bronze,lilac,ink][i]);
    loop(12,i=>box(front,0,2.498-.091*i,.427,1.41,.031,.077,gold).scale.x*=.72+.041*i);
    for (let d of side) {
      box(front,.712*d,1.218,.47,.05,2.36,.068,bronze);
      box(front,.626*d,2.348,.468,.05,.809,.068,gold);
    }
    loop(7,i=>box(front,(i-3)*.177,2.186,.485,.031,.742,.057,gold));
    box(front,0,3.685,.296,2.982,.151,.357,cream);
    trim(front,0,3.689,.489,2.761,14);
    disc(front,0,4.582,.238,.643,blue);
    disc(front,0,4.582,.273,.552,gold);
    disc(front,0,4.582,.308,.484,bulb);
    loop(12,i=>disc(front,.406*sin(i*PI/6),4.582+.406*cos(i*PI/6),.363,.029,bronze,6));
    line(front,0,4.582,-.211,4.777,.391,.036,indigo);
    line(front,0,4.582,.287,4.8,.391,.028,indigo);
    disc(front,0,4.582,.428,.059,red,8);
    crown(front,0,5.358,.44,.419,amber);
    for(let j=0;j<4;j++)box(front,0,.039*(4-j),.548+.186*j,3.027+.29*j,.074*(4-j),.25,j%2?sky:lilac);
    for(let i=0;i<8;i++){
      let x=(i%2?-1:1)*(.68+.672*(i>>1));
      let col=[sugar,ice,amber,'!#998aff'][i%4],flare=glow(front,x,1.061+.634*(i>>1),1.055,4.7,col,.42);
      animate(flare,(age,t,fold,time)=>{flare.material.opacity=time>=finale?.19+.151*sin(2.314*t+i*.45):0});
    }
    pool(site,px,.027,-3.302,12,9.78,'#fa57b7',.477);
    for(let j=0;j<6;j++){
      const t0=fireworks[j];
      let x=px+(j%2?-1:1)*(4.52+3.173*rnd(6*j+3)),y=7.69+1.563*rnd(3*j);
      let c=[bulb,'!#ff8685','!#edf5ff',amber,'!#fffdf2','!#ffcf8a'][j];
      let q=group(site,x,y,-11.147-j*.31);
      let burst=group(q),halo=glow(q,0,0,.113,7.72,c);
      const count=49, length=8;
      const sparks=new T.BufferGeometry(),rays=new T.BufferGeometry();
      const points=new Float32Array(count*length*3),ends=new Float32Array(6*count);
      sparks.setAttribute('position',new T.BufferAttribute(points,3));
      rays.setAttribute('position',new T.BufferAttribute(ends,3));
      const base={color:c.slice(1),transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false};
      const flare=new T.Points(sparks,new T.PointsMaterial({...base,size:.192}));
      const tails=new T.LineSegments(rays,new T.LineBasicMaterial(base));
      flare.frustumCulled=tails.frustumCulled=false;
      burst.add(flare,tails);
      const heart=group(burst);
      heart.userData.dynamic=true;
      jewel(heart,0,0,.042,.424,c,9,.34);
      animate(q,(_,t,fold,time)=>{
        let a=time-t0;
        q.visible=a>=0&&a<=2.32;
        if(!q.visible)return;
        halo.material.opacity=.93*(1-smooth(0,1.73,a));
        const fade=1-smooth(1.338,2.3,a);
        heart.scale.setScalar(max(.001,fade));
        flare.material.opacity=fade*(.85+.129*sin(21*a));
        tails.material.opacity=.635*(1-smooth(.216,1.488,a));
        burst.scale.setScalar(.015+smooth(0,.212,a)*(.986-.19*(1-fade)));
        loop(count,i=>{
          let angle=TAU*i/count,r=(i%3?2.764:1.575)+.593*rnd(i*13+j);
          let vx=sin(angle)*r,vy=cos(angle)*r;
          loop(length,m=>{
            const h=max(0,a-m*.044);
            const u=1-Math.exp(-1.954*h);
            const s=3*(length*i+m);
            points[s]=vx*u;
            points[s+1]=vy*u-.433*h*h;
            points[s+2]=.037*i-.663;
            if(m===0||m===length-1)ends.set(points.subarray(s,s+3),i*6+(m===0?0:3));
          });
        });
        sparks.attributes.position.needsUpdate=rays.attributes.position.needsUpdate=true;
      });
    }
  }



  {
    const walk=print(site,22.134,.011,-1.607,3.943,5.726,(c,w,h)=>{
      c.fillStyle='#8f5884';c.fillRect(0,0,w,h);
      c.fillStyle='#edc588';for(let d of side) {
        c.fillRect(w*(.5+d*.474),0,w*.013,h);
        c.fillRect(w*(.5+d*.446),0,w*.006,h);
      }
      loop(6,i=>loop(9,j=>{
        let x=w*(.153+i*.14),y=h*(.066+j*.109);
        c.beginPath();c.moveTo(x-.068*w,y);c.lineTo(x,y-.052*h);c.lineTo(x+.068*w,y);c.lineTo(x,y+.052*h);c.closePath();
        c.fillStyle=(i+j)%2?'#a05979':'#7b527e';c.fill();
      }));
    },224);
    walk.rotation.x=-PI/2;
    for(let d of side) {
      const g=fold(22.158+d*3.687,-3.843,9.994+d*1.482,.996);
      box(g,0,.292,0,2.711,.543,.618,sky);
      box(g,0,.574,0,2.873,.089,.681,cream);
      loop(9,i=>{
        const x=.312*i-1.25;
        box(g,x,.285,.311,.089,.54,.063,blue);
        oval(g,x,.721,.196+.026*(i%3),.254,.22+.055*sin(i),i%2?green:pine,9);
        jewel(g,x,.755,.31,.127,i%3?pink:cream,6,.53);
      });
      for(let e of side) {
        cyl(g,e*1.372,.366,0,.154,.221,.73,indigo,8);
        disc(g,e*1.372,.863,.054,.151,bulb,10);
        glow(g,e*1.372,.842,.177,1.216,amber,.51);
      }
    }
  }
  site=towers;
  {
    const granite='#748599',ashlar='#99a7b8',chalk='#ffefd7',limestone='#e6d7c8',
      shell='#e7c6bb',shade='#b19c9a',lapis='#194d97',slate='#1b335c',glass='#34608a',gilt='#dbad58';
    const court=fold(36.8,-11.8,19.63,1.94);
    function lancet(p,x,y,z,r,h,c){
      plate(p,x,y,z,[[-r,0],[r,0],[r,h*.689],[.846*r,.803*h],[.518*r,.91*h],[0,h],
        [-.518*r,.91*h],[-.846*r,.803*h],[-r,.689*h]],c,.037);
    }
    function battlements(p,x,y,z,r,h,wall,n=12){
      const d=group(p,x,y,z);
      cyl(d,0,.49*h,0,r*.97,r,h,wall,n);
      for(let i=0;i<3;i++)cyl(d,0,h-.288+.112*i,0,r*(1.03+i*.056),r*(.985+i*.056),.109,wall,n);
      cyl(d,0,h+.074,0,r*1.151,r*1.151,.187,wall,n);
      loop(n,j=>{
        let a=spin(d,0,0,0,TAU*j/n);
        box(a,0,h+.239,r*1.036,r*3.14/n,.17,.159,wall);
        box(a,0,h-.366,r*.967,r*.156,.237,.087,wall===granite?ashlar:limestone);
      });
    }
    function finial(p,x,y,z,h,r,c,pennant=false){
      const f=group(p,x,y,z),filigree=c===gilt;
      cyl(f,0,.079,0,r*.967,r*1.063,.152,c,12);
      cyl(f,0,.216*h,0,.648*r,r,.432*h,c,12);
      cyl(f,0,.716*h,0,.014,.648*r,.572*h,c,12);
      loop(filigree?9:3,i=>{
        const v=filigree?.058+.109*i:.058+.082*i,s=r*(1-v)*(v<.431?1.048:1.174);
        cyl(f,0,h*v,0,s,s+.009,.035,filigree?cream:slate,12);
      });
      cyl(f,0,h+.121,0,.014,.04,.28,gilt,7);
      disc(f,0,h+.234,.024,.05,gilt,8);
      if(pennant)plate(f,0,h+.177,.013,[[0,0],[-.306,-.092],[-.242,.007],[-.317,.062],[0,.092]],pennant,.022);
    }
    function tower(x,z,y,r,h,cap,roof,flag){
      const t=group(court,x,y,z);
      cyl(t,0,h*.5,0,r*.968,r,h,shell,8);
      for(let a of [h*.37,h-.086]){
        cyl(t,0,a-.112,0,r*1.108,r,.164,shade,8);
        cyl(t,0,a,0,r*1.185,r*1.184,.103,limestone,8);
      }
      for(let i=-1;i<=1;i++){
        const u=spin(t,0,0,0,i*PI*.25);
        lancet(u,0,h*.542,r,.144*r,.287*h,slate);
        box(u,.341*r,.695*h,.91*r,.048,h*.546,.065,chalk);
        for(let j of [-1,0,1])box(u,.201*j*r,h*.348,r*1.042,.042,.19,.061,limestone);
      }
      finial(t,0,h,0,cap,r*1.14,roof,flag);
    }
    box(court,0,3.79,-.964,4.922,6.977,1.917,shell);
    box(court,-.214,7.35,-.82,2.174,1.194,1.512,shell);
    for(let y of [6.238,6.922,7.817]){
      const w=y<6.96?4.97:2.397;
      box(court,-.115,y,.072,w,.147,.344,limestone);
      loop(19,i=>box(court,-.115+w*(i-9)/19,y-.14,.163,.104,.174,.138,shade));
    }
    tower(-.222,-1.189,7.611,.391,2.062,1.94,gilt,false);
    tower(.524,-.263,6.444,.416,3.186,1.813,lapis,wine);
    tower(-1.436,-.537,6.727,.42,2.009,2.069,lapis,wine);
    tower(1.666,-1.139,6.532,.394,1.724,1.917,gilt,false);
    tower(2.212,-.153,5.812,.339,1.753,1.494,lapis,false);
    tower(-.511,.194,5.794,.483,1.813,1.442,lapis,false);
    for(let d of side){
      battlements(court,d*3.427,0,-.408,.544,4.632,shell,10);
      battlements(court,d*2.967,0,-.114,.412,5.122,limestone,9);
      tower(d*2.168,.296,3.66,.466,1.697,1.684,lapis,false);
    }
    box(court,0,.933,.231,8,1.866,1.793,granite);
    print(court,0,.939,1.137,7.992,1.844,(c,W,H)=>{
      c.fillStyle=granite;c.fillRect(0,0,W,H);
      loop(12,i=>loop(26,j=>{
        const x=(j-(i%2)*.48)*W/25,y=H*i/12;
        c.fillStyle=['#7c8998','#8293a6','#8b99a9','#748497'][Math.floor(rnd(i*947+j)*4)];
        c.fillRect(x+1,y+1,W/25-2,H/12-2);
        c.fillStyle='#c8d4ea61';c.fillRect(x+2,y+1,W/25-4,1.2);
      }));
    },672);
    for(const [x,r,h] of [[-3.57,.362,1.059],[-2.616,.491,1.18],[-1.584,.451,1.06],[-.682,.369,.928],[.652,.831,1.698],[2.315,.491,1.171],[3.389,.452,1.058]]){
      lancet(court,x,0,1.175,r,h,limestone);lancet(court,x,0,1.211,r*.897,h*.941,slate);
      lancet(court,x,0,1.246,r*.818,h*.88,'#192238');
    }
    disc(court,-.817,1.419,1.222,.259,ashlar,16);
    loop(4,i=>disc(court,-.817+.091*cos(i*PI/2),1.419+.091*sin(i*PI/2),1.26,.091,slate,9));
    box(court,0,1.96,1.083,8.025,.262,.394,limestone);
    box(court,0,2.103,1.236,8.114,.072,.177,chalk);
    for(let i=-3;i<=3;i++){
      const a=i*.206,h=abs(i)%2?1.831:2.076,arc=spin(court,4.007*sin(a),2.117,4.007*cos(a)-2.52,a);
      box(arc,0,1.031,-.39,.847,2.14,.761,limestone);
      plate(arc,0,2.028,.017,[[-.446,0],[-.411,.452],[0,i===0?1.87:1.476],[.411,.452],[.446,0]],lapis,.856);
      plate(arc,0,1.494,.046,[[-.424,0],[0,h-.857],[.424,0]],limestone,.046);
      lancet(arc,0,.018,.077,.367,h,slate);
      lancet(arc,0,.024,.109,.317,h*.95,glass);
      const n=i%2===0?3:2;
      loop(n,j=>{
        const x=.619*((j+.5)/n-.5);
        lancet(arc,x,.019,.144,.316/n,h*.723,chalk);lancet(arc,x,.019,.173,.277/n,h*.707,glass);
      });
      disc(arc,0,h*.796,.148,.134,limestone,12);disc(arc,0,h*.796,.176,.103,glass,10);
      for(const d of side)line(arc,d*.409,h*.668,0,h+.351,.159,.035,chalk);
      box(arc,-.407,1.067,.189,.074,2.164,.138,chalk);
      cyl(arc,-.398,2.372,.156,.015,.092,.527,limestone,6);
      cyl(arc,0,h+.431,.173,.017,.058,.384,gilt,6);
    }
    for(const x of [-3.613,-1.909,0,1.909,3.613]){
      cyl(court,x,1.654,1.386,.319,.089,.613,ashlar,10);
      cyl(court,x,1.966,1.381,.339,.338,.306,limestone,10);
    }
    for(let j=-2;j<2;j++)loop(12,i=>{
      const u=(i+.37)/12;
      oval(court,(j+u)*1.828,2.087-.233*sin(u*PI),1.739+.013*(i%2),.124,.063,i%2?green:pine,8);
      if(i%3===0)disc(court,(j+u)*1.828,2.076-.233*sin(u*PI),1.758,.04,cream,8);
    });
    plate(court,0,1.979,1.798,[[-.166,.166],[.166,.166],[.146,-.089],[0,-.211],[-.146,-.089]],gilt);
    jewel(court,0,1.992,1.823,.114,bronze,6,.656);
    const left=fold(31.966,-11.16,19.548,1.462,.057);
    battlements(left,.136,0,0,.818,3.528,granite);
    finial(left,.127,3.843,0,1.869,.807,lapis,gold);
    cyl(left,-.652,1.986,.593,.304,.363,3.971,chalk,8);
    for(let j of [-1,0,1]){
      const a=spin(left,-.652,0,.593,j*.79);
      lancet(a,0,2.116,.314,.104,1.397,slate);
      disc(a,0,3.761,.318,.082,shade,9);
    }
    finial(left,-.652,3.997,.593,1.948,.433,lapis,false);
    const right=fold(42.225,-11.256,20.538,1.573,-.07);
    battlements(right,-.382,0,0,.899,3.582,granite);
    cyl(right,-.382,4.159,0,.682,.731,.942,granite,12);
    cyl(right,-.382,3.953,0,.638,.992,.461,lapis,12);
    loop(12,i=>{
      const p=spin(right,-.382,0,0,i*PI/6);
      box(p,0,4.377,.681,.132,.299,.106,limestone);
      box(p,0,4.377,.74,.085,.235,.036,slate);
    });
    finial(right,-.382,4.594,0,1.861,.822,lapis,gold);
    box(right,.891,1.211,-.313,1.124,2.422,1.241,ashlar);
    loop(4,i=>box(right,.45+.289*i,2.496,.217,.161,.211,.242,limestone));
    const tent=fold(30.914,-9.351,20.91,1.392,.037);
    box(tent,0,1.178,-.252,3.869,2.344,.407,slate);
    box(tent,0,2.213,.29,3.946,.538,1.019,lapis);
    for(const y of [1.955,2.474])box(tent,0,y,.804,3.948,.053,.053,gilt);
    for(let i=-3;i<=3;i++){
      cyl(tent,i*.627,.944,.684,.073,.086,1.891,slate,7);
      cyl(tent,i*.627,1.892,.684,.119,.085,.147,gilt,7);
    }
    for(const [x,r,h] of [[-1.229,.938,2.152],[.008,.627,.886],[1.112,1.091,1.344]]){
      const roof=group(tent,x,2.498,.037);
      cyl(roof,0,h*.5,0,.052,r,h,wine,4).rotation.y=PI/4;
      cyl(roof,0,.076,0,r*.932,r,.152,gilt,4).rotation.y=PI/4;
      const w=.471*r;
      for(let i=-1;i<=1;i++){
        plate(roof,w*i,.074,r*.713,[[-w/2,0],[0,.302],[w/2,0]],gilt);
        jewel(roof,w*i,.163,r*.734,.054,slate);
      }
      if(h>1)crown(roof,0,h+.017,.052,.281,cream);
      else cyl(roof,0,h+.08,0,.018,.043,.288,gilt,6);
    }
    for(let x of [-1.781,-.532,.332,1.856]){
      let h=4.206+.679*sin(4.22*x);
      cyl(tent,x,h*.5,.858,.021,.037,h,gilt,6);
      plate(tent,x,h-.048,.874,[[0,0],[-.071,-.02],[-.159,-.796],[-.046,-.606]],red);
    }
    box(tent,-.617,2.197,.878,2.499,.623,.042,slate);
    label(tent,'PhilharMagic',-.617,2.218,.916,2.294,.384,cream,'bold Georgia');
  }

  site=arcade;
  {
    const hall=fold(41.89,-4.84,25.5,1.56),stone='#ecd6bc',oak='#774143',slate='#356a61';
    const masonry=['#c8a28c','#c8ae9b','#b0998e','#bca89a','#ae9185','#c9a79d'];
    box(hall,0,1.89,-2.178,6.015,3.78,.426,'#736553');
    box(hall,0,2.884,-1.144,6.012,1.796,2.241,'#877a6f');
    for(const s of side)box(hall,s*2.844,1.134,-1.072,.292,2.25,2.081,'#917c6d');
    box(hall,0,.064,-.871,6.179,.124,2.257,stone);
    loop(15,j=>loop(12,i=>{
      const x=(i-5.5)*.534+.267*(j%2),l=max(x-.264,-3.03),r=min(3.03,x+.264);
      if(r<=l)return;
      const y=.128+j*.25,dx=abs(x-1.784*Math.round(x/1.784));
      if(j<8&&abs(x)<2.71&&dx<.96-.13*max(0,j-5))return;
      box(hall,(l+r)/2,y,-.015,r-l,.243,.091,masonry[Math.floor(6*rnd(i+39*j))]);
    }));
    for(const x of [-1.784,0,1.784]){
      const bay=group(hall,x,0,0);
      const arch=r=>[[-r,0],[r,0],[r,1.248],[.932*r,1.504],[.756*r,1.748],[.458*r,1.97],[0,2.189],[-.458*r,1.97],[-.756*r,1.748],[-.932*r,1.504],[-r,1.248]];
      plate(bay,0,0,-1.917,arch(.81),'rgb(42,32,48)');
      for(const s of side){
        box(bay,s*.391,1,-1.867,.695,1.829,.094,oak);
        box(bay,s*.391,1.249,-1.801,.535,.91,.031,'#b96b37');
        loop(3,i=>box(bay,s*.391,.952+.301*i,-1.766,.57,.035,.037,oak));
        box(bay,s*.391,1.249,-1.752,.032,.941,.037,oak);
        box(bay,s*.829,1.065,-.795,.126,2.104,1.677,'#826852');
        for(const [y,w] of [[.165,.219],[1.212,.211]])box(bay,s*.821,y,.082,w,.202,.254,stone);
        const p=arch(.889).slice(2,7).map(([x,y])=>[s*x,y]);
        poly(bay,[...p,[0,2.407],[s*.89,2.407]],.039,'#a99787',1.867);
        for(const [r,z,c] of [[.123,.076,stone],[.077,.159,'#908373'],[.049,.218,'#ece0cb']]){
          let prev=[s*.772,.243];
          for(const [X,Y] of p){const v=[X*.869,Y];line(bay,...prev,...v,z,r,c);prev=v}
        }
      }
      jewel(bay,0,2.219,.25,.132,stone);
      const loft=group(bay,0,3.647,.082);
      box(loft,0,.537,-.42,.866,1.344,.858,oak);
      box(loft,0,.567,.037,.683,.987,.067,'#e5cda7');
      for(const s of side){
        box(loft,s*.349,.49,.088,.089,1.014,.109,oak);
        box(loft,s*.118,.568,.087,.033,.951,.064,oak);
        plate(loft,.342*s,-.076,.159,[[-.067,0],[.067,0],[.063,-.256],[.04,-.638],[-.055,-.638],[-.081,-.394]],oak,.183);
        beam(loft,.332*s,-.416,.039,.332*s,-.102,.257,.063,oak);
        beam(loft,.419*s,.654,.124,.419*s,1.076,.399,.069,oak);
      }
      loop(3,i=>box(loft,0,.309+.257*i,.119,.72,.039,.052,oak));
      box(loft,0,-.047,.113,.961,.228,.252,'#754837');
      box(loft,0,1.069,-.236,1.397,.108,1.425,oak);
      loop(6,j=>box(loft,0,1.133+.075*j,-.237-.044*j,1.477-.218*j,.098,1.493-.108*j,j%2?slate:'#426c5e'));
    }
    for(const s of side){
      const x=s*.892;
      disc(hall,x,2.618,.112,.358,stone,18);
      disc(hall,x,2.618,.141,.287,'#766b61',18);
      loop(4,j=>disc(hall,x+.111*sin(j*PI/2),2.618+.111*cos(j*PI/2),.166,.102,'#2f3042',9));
      const lamp=group(hall,s*2.839,1.813,.326);
      box(lamp,0,0,-.146,.069,.086,.291,ink);
      cyl(lamp,0,0,0,.132,.081,.281,amber,5);
      cyl(lamp,0,.212,0,.009,.178,.174,ink,5);
      cyl(lamp,0,-.196,0,.099,.022,.116,ink,5);
      for(const d of side)beam(lamp,d*.072,-.139,.079,d*.098,.141,.079,.013,ink);
      glow(lamp,0,0,.172,.708,0xffa347,.483);
    }
    for(const s of side){
      const roof=group(hall,0,5.276,-1.113);roof.rotation.x=.898*s;
      loop(10,j=>{
        const w=5.584+.076*j,z=s*(j+.5)*.198;
        box(roof,0,-.003*j,z,w,.139,.214,j%2?slate:'#3b6658');
        loop(16,i=>box(roof,(i-7.5+.43*(j%2))*w/16,.072-.003*j,z,.009,.009,.192,'#274639'));
      });
    }
    loop(17,i=>box(hall,(i-8)*.367,3.642,.109,.17,.097,.452,oak));
    box(hall,-2.529,4.659,-.966,.661,1.722,.72,'#9d9182');
    box(hall,-2.529,5.502,-.966,.765,.144,.807,stone);
    cyl(hall,-2.971,5.838,-1.618,.019,.027,1.942,cream,6);
    disc(hall,-2.971,6.834,-1.618,.039,gold,7);
    plate(hall,-2.971,6.776,-1.608,[[0,0],[.167,-.479],[.086,-.531],[.155,-.897],[.024,-1.032]],'#e5b526');
    function stalk(pts,z,r){
      pts.forEach(([x,y],j)=>{
        if(!j)return;
        const w=r*(1.09-.82*j/pts.length),[u,v]=pts[j-1];
        line(hall,u,v,x,y,z,w,'#548135');disc(hall,x,y,z+w,w,'#548135',9);
        line(hall,u-.26*w,v+.05*w,x-.26*w,y+.05*w,z+.94*w,w*.22,'#a8b944');
      });
    }
    stalk([[-3.01,.148],[-2.814,1.031],[-3.013,1.968],[-2.913,3.232],[-2.687,4.036],[-2.507,4.529],[-2.134,4.878],[-2.221,5.347],[-2.592,5.616],[-2.614,5.941],[-2.203,6.232],[-2.466,6.491],[-2.36,6.726]],.307,.181);
    stalk([[-2.87,4.108],[-2.411,4.531],[-2.643,5.115],[-2.323,5.493],[-1.959,5.659],[-1.748,5.566],[-1.564,5.518]],.483,.143);
    stalk([[2.407,4.239],[2.171,4.502],[1.654,4.547],[1.192,4.327],[.987,3.967],[1.184,3.671],[1.561,3.629],[1.764,3.918],[1.612,4.231],[1.353,4.198],[1.223,3.982],[1.421,3.901]],.614,.135);
    for(const [x,y,a] of [[-2.916,1.294,-.803],[-2.974,2.681,-1.187],[-2.843,3.303,.673],[-2.569,4.521,-.437],[-2.518,5.098,2.686],[-2.448,5.589,2.931],[-2.218,5.327,.881],[-1.931,5.603,-.532],[1.391,4.449,.758],[1.874,4.512,-.459],[2.146,4.433,-1.198]]){
      const leaf=group(hall,x,y,.793);leaf.rotation.z=a;
      poly(leaf,[[0,0],[.139,.162],[.393,.196],[.672,.077],[.471,-.108],[.204,-.139]],0,'#3b733c');
      poly(leaf,[[0,0],[.139,.162],[.393,.196],[.672,.077],[.287,.059]],.016,'#76a747',.018);
      line(leaf,0,0,.581,.077,.035,.016,'#a3be5f');
    }
    const shield=spin(hall,2.464,3.163,.538,-.274);
    beam(shield,0,.497,-.532,0,.497,.198,.032,ink);
    box(shield,0,.359,.016,.046,.309,.047,ink);
    poly(shield,[[-.453,.312],[0,.426],[.453,.312],[.402,-.199],[0,-.499],[-.402,-.199]],.113,'#282136',.121);
    label(shield,'SIR',0,.211,.134,.422,.163,cream,'bold Georgia');
    label(shield,"MICKEY'S",0,.052,.134,.789,.176,cream,'bold Georgia');
    oval(shield,0,-.188,.138,.107,.137,gold);
  }

  site=villageHaus;
  {
    const oak='#71403a', dark='#43283b', post='#8a5142', plaster='#ffdf9a', ochre='#e6ba77', slate='#154861', verdigris='#408997', brick='#ad5334', lead='#393845', sandstone='#c7ae8b';
    const wing=(x,t)=>{const g=fold(26.91+.925*(x-26.91),-4.35-(x-21.87)*.232,t,1.45,.243);g.scale.x=.93;return g};
    function plank(g,x,y,X,Y,z,r=.069,c=oak) {
      box(g,(x+X)/2,(y+Y)/2,z,Math.hypot(x-X,y-Y)+.036,r,.08,c).rotation.z=atan2(Y-y,X-x);
    }
    function sash(g,x,y,z,w,h,frame=oak,tint='#8d947d') {
      box(g,x,y,z,w+.113,h+.126,.116,frame);box(g,x,y,z+.068,w,h,.044,tint);
      loop(3,i=>box(g,x+(i-1)*w*.252,y,z+.1,.022,h,.029,frame));
      for(let j of side)box(g,x,y+j*h*.162,z+.104,w,.023,.033,frame);
      box(g,x,y-h/2-.064,z+.086,w+.184,.071,.201,post);
    }
    function blooms(g,x,y,z,w) {
      box(g,x,y,z,w,.177,.249,oak);
      loop(12,i=>box(g,x+w*(i/12-.457),y,z+.137,w*.056,.171,.026,post));
      for(let s of side)box(g,x+w*.397*s,y-.165,z-.035,.091,.212,.173,oak).rotation.x=.41;
      loop(17,i=>{
        let X=x+w*(i/17-.479),Y=y+.104+.084*rnd(i+8);
        disc(g,X,Y,z+.139+.006*(i%3),.079,i%3?'#254b27':'#587433',7);
        if(i%3===0)disc(g,X-.031,Y+.047,z+.173,.049,i%2?'#af204b':'#f6b4b3',7);
      });
    }
    function tiles(g,x,y,z,w,rise,run,round=true,terra=false,taper=0) {
      const h=Math.hypot(rise,run),p=group(g,x,y,z);
      p.rotation.x=-atan2(run,rise);
      plate(p,0,0,-.007,[[-w/2,0],[w/2,0],[w*(.5-taper),h],[-w*(.5-taper),h]],terra?brick:slate,.147);
      print(p,0,h/2,.006,w,h,(c,W,H)=>{
        if(taper){c.beginPath();c.moveTo(taper*W,0);c.lineTo(W*(1-taper),0);c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.clip()}
        const hues=terra?['#b5573b','#d3724e','#c56943','#cb6145']:['#09677d','#196284','#1c7d8f','#257794','#125878'];
        const a=W/Math.max(5,Math.round(w/.131)),b=a*.775;
        c.fillStyle=terra?'#582821':'#103144';c.fillRect(0,0,W,H);
        c.lineWidth=1.55;c.strokeStyle=terra?'#71391e':'#14384e';
        for(let j=0;j<H/b+2;j++)for(let i=-1;i<W/a+1;i++){
          let u=(i+.49*(j%2))*a,v=H-j*b;
          c.fillStyle=hues[Math.floor(rnd(31*j+i)*hues.length)];
          c.beginPath();c.moveTo(u,v-b*1.61);c.lineTo(u+a,v-b*1.61);
          if(round)c.arc(u+a/2,v-a/2,a/2,0,PI);else{c.lineTo(u+a,v);c.lineTo(u,v)}
          c.closePath();c.fill();c.stroke();
        }
      },512);
      box(p,0,.013,-.069,w+.036,.08,.147,dark);
      box(p,0,h,-.054,w*(1-2*taper)+.022,.105,.145,terra?brick:post);
    }
    function spire(g,x,y,z,r,h) {
      cyl(g,x,y+h*.473,z,.055,r,h*.946,slate,8);
      loop(4,j=>{
        let d=r*(1-j*.19);
        cyl(g,x,y+h*(.021+.166*j),z,d*.914,d,.071,verdigris,8);
      });
      loop(8,i=>{
        let a=i*PI/4,dx=cos(a),dz=sin(a);
        beam(g,x+dx*r,y,z+dz*r,x+.043*dx,y+h*.95,z+.043*dz,.043,brick,7);
      });
      cyl(g,x,y+h,z,.019,.103,.227,oak,8);disc(g,x,y+h+.125,z+.035,.044,gold,8);
    }
    function bay(g,x,y,z,r,h,top,glazed) {
      const q=spin(g,x,y,z,PI/8);
      cyl(q,0,-.232,0,r*1.012,r*.613,.44,sandstone,8);
      cyl(q,0,h/2,0,r,r,h,oak,8);
      for(let a of [-.03,.08,h-.094,h])cyl(q,0,a,0,1.128*r,1.128*r,.078,a<0?sandstone:post,8);
      for(let i=-2;i<=1;i++){
        let s=spin(q,0,0,0,(i+.5)*PI/4);
        const w=.567*r,b=.513*h;
        box(s,0,h*.58,r*.944,w,b,.049,glazed?'#ffd780':'#98897c');
        print(s,0,h*.58,r*.944+.033,w,b,(c,W,H)=>{
          c.strokeStyle='#775847';c.lineWidth=2.4;
          for(let d of side)for(let i=-11;i<12;i++){
            c.beginPath();c.moveTo(0,i*W*.48);c.lineTo(W,(i*.48+d)*W);c.stroke();
          }
        },64);
        if(glazed){box(s,0,h*.56,r*.959+.041,.092,.092,.036,'#9d563f').rotation.z=.785}
        else box(s,0,h*.195,r*.948,w,h*.18,.04,plaster);
        for(let d of side)box(s,d*w*.586,h*.583,r*.91,.049,b+.061,.086,glazed?verdigris:post);
      }
      spire(g,x,y+h+.073,z,r*1.254,top);
    }
    function eaves(g,x,y,z,w,rise,depth) {
      plate(g,x,y,z,[[-w/2,0],[0,rise],[w/2,0]],plaster,depth);
      plank(g,x-w/2,y,x+w/2,y,z+.038,.109);
      plank(g,x,y,x,y+rise,z+.043,.079);
      for(let d of side){
        let px=x+d*w*.5;
        plank(g,x+d*w*.22,y,x+d*w*.22,y+.54*rise,z+.04);
        plank(g,x,y,x+d*w*.22,y+.51*rise,z+.047);
        plank(g,x+d*w*.22,y,x+d*w*.34,y+.267*rise,z+.046);
        let slope=group(g,x,y+rise,z-.5*depth+.071);slope.rotation.z=-d*atan2(rise,w/2);
        box(slope,d*Math.hypot(w/2,rise)*.503,.072,0,Math.hypot(w/2,rise)+.182,.163,depth+.392,slate);
        plank(g,px,y,x,y+rise,z+.299,.165,oak);
      }
    }
    const haus=wing(24.04,11.54);haus.userData.sweep=1.93;
    box(haus,0,1.932,-.788,4.081,3.863,1.576,plaster);
    for(let d of side){
      dome(haus,1.353*d,.041,.053,.533,1.678,post);
      dome(haus,1.353*d,.041,.102,.454,1.598,dark);
      sash(haus,1.198*d,3.031,.024,.721,.728,'#64713a','#eee9cd');
    }
    box(haus,0,.863,.047,1.172,1.726,.168,oak);
    box(haus,0,2.932,.038,.683,1.24,.127,post);
    for(let x of [-1.877,-.703,.701,1.877])box(haus,x,2.982,.052,.092,1.577,.112,oak);
    for(let y of [1.801,2.493,3.599,3.848])box(haus,0,y,.082,4.126,.11,.203,oak);
    eaves(haus,0,3.857,.09,4.104,2.844,1.767);
    for(let d of side){
      let x=.789*d;
      plank(haus,x-.581,4.657,x+.583,4.657,.153);
      plank(haus,x-.383,4.72,x+.122,5.352,.147);plank(haus,x+.122,4.72,x-.383,5.352,.154);
      blooms(haus,x,4.642,.294,1.056);
    }
    sash(haus,0,5.734,.198,.342,.359,'#4c683c','#614137');
    box(haus,0,6.096,.268,.806,.086,.634,oak);
    const rail=group(haus,0,2.213,.369);
    box(rail,0,0,0,3.739,.172,.763,oak);box(rail,0,.468,.334,3.727,.066,.103,dark);
    loop(29,i=>{
      const x=(i-14)*.126;
      box(rail,x,.268,.334,.062,.36,.068,post);
      plate(rail,x,.266,.391,[[-.052,0],[0,.111],[.052,0],[0,-.11]],oak);
      if(i%2===0)jewel(rail,x,.27,.406,.033,cream,5);
    });
    for(let d of side)box(haus,d*1.681,1.122,.471,.157,2.183,.194,oak);
    box(haus,-.436,2.979,.208,.117,.217,.141,'#f1e2bf');
    for(let y of [2.843,3.114])cyl(haus,-.436,y,.207,.088,.094,.056,dark,8);
    const sign=group(haus,0,2.073,.819);
    box(sign,0,0,0,3.472,.592,.094,'#ddac58');
    print(sign,0,0,.066,3.432,.552,(c,w,h)=>{
      c.fillStyle='#fff1d3';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
      c.font='bold '+Math.floor(h*.421)+'px "Old English Text MT",Georgia,serif';
      const name='The Pinocchio Village Haus';let x=0;
      c.save();c.translate(.061*w,.389*h);c.scale(.878*w/c.measureText(name).width,1);
      for(const ch of name){
        let a=c.measureText(ch).width;c.fillStyle=/[TPVH]/.test(ch)?'#af2e28':'#331d26';c.fillText(ch,x+a/2,0);x+=a;
      }
      c.restore();c.font='bold '+Math.floor(h*.223)+'px Georgia';c.fillStyle='#a42920';c.fillText('restaurant',w*.5,h*.753);
    },896);
    for(let d of side){
      disc(sign,1.721*d,0,.027,.315,'#d4a150',16);
      for(let j=-1;j<=1;j++)oval(sign,1.702*d,j*.147,.109,.058,.102,'#f7ce74');
      for(let j of side)loop(5,i=>disc(sign,d*(.073+.078*i),j*(.302+.049*cos(.86*i)),.098,.066,'#e3af53',8));
      for(let j of side)loop(4,i=>disc(sign,d*(1.43+.081*i),j*(.318-.052*i),.091,.072,'#e8b35f',8));
    }
    bay(haus,1.849,1.04,.194,.416,3.259,1.311,false);
    const aquaWing=wing(27.726,14.417);
    box(aquaWing,0,.964,-1.119,3.426,1.919,2.223,ochre);
    const cheek=spin(aquaWing,1.7,0,0,PI/2);
    plate(cheek,0,1.901,0,[[0,0],[2.192,0],[2.192,3.564]],plaster,3.379);
    tiles(aquaWing,0,1.932,.184,3.487,3.677,2.464);
    bay(aquaWing,-1.09,1.636,.289,.318,1.343,1.133,true);
    bay(aquaWing,1.56,1.427,.298,.377,1.461,1.533,true);
    const cup=group(aquaWing,-1.395,5.291,-2.127);
    cyl(cup,0,.48,0,.267,.284,.937,oak,8);
    loop(8,i=>{const p=spin(cup,0,0,0,i*PI/4);dome(p,0,.491,.273,.064,.316,dark)});
    cyl(cup,0,.972,0,.329,.401,.102,dark,8);cyl(cup,0,1.193,0,.092,.344,.408,lead,8);
    cyl(cup,0,1.541,0,.014,.02,.362,post,7);disc(cup,0,1.739,0,.042,gold,8);
    const loft=group(aquaWing,.209,3.775,-.608);
    eaves(loft,0,0,0,2.14,2.058,1.886);
    sash(loft,0,.748,.112,.821,.641,dark,'#594148');blooms(loft,0,.431,.345,1.102);
    for(let d of side)loop(9,i=>{
      const x=(.133+.112*i)*d;
      oval(loft,x,2.056-1.919*abs(x)-.108,.303,.069,.074,oak,9);
      if(i%3===0)disc(loft,x,2.056-1.919*abs(x)-.108,.337,.032,mint,8);
    });
    const porch=group(aquaWing,.212,0,.193);
    cyl(porch,0,.808,0,.976,.978,1.625,oak,10);
    for(let j=-2;j<=1;j++){const p=spin(porch,0,0,0,(j+.5)*PI/5);dome(p,0,.011,.947,.228,1.466,dark)}
    cyl(porch,0,1.686,0,1.106,1.079,.157,dark,10);
    const radii=[1.123,1.031,.944,.884,.855,.807,.695,.517,.257];
    loop(8,i=>cyl(porch,0,1.83+i*.137,0,radii[i+1],radii[i],.139,lead,10));
    cyl(porch,0,2.964,0,.078,.258,.272,post,10);cyl(porch,0,3.306,0,.016,.048,.467,post,7);
    disc(porch,0,3.552,0,.058,gold,8);
    const end=wing(30.652,16.732);
    box(end,0,1.163,-.983,2.574,2.306,2.003,ochre);
    for(let x of [-.561,.454]){dome(end,x,.037,.072,.428,1.594,oak);dome(end,x,.027,.124,.36,1.498,dark)}
    tiles(end,0,1.843,.236,2.602,1.176,.912,false);
    box(end,0,3.119,-1.174,2.549,.614,1.092,plaster);tiles(end,0,2.978,-.451,2.578,1.624,1.321,false);
    for(let x of [-.721,.153]){
      box(end,x,3.706,-1.065,.541,.556,.522,post);sash(end,x,3.676,-.775,.327,.361,post,'#b0b5ae');
      box(end,x,4.016,-1.109,.669,.077,.855,slate).rotation.x=-.198;
    }
    const back=group(end,.089,0,-1.846);
    box(back,0,2.415,-.6,1.645,4.836,1.248,oak);tiles(back,0,4.738,.243,1.793,1.768,1.029,false,true,.231);
    for(let d of side){
      const hip=spin(back,.884*d,4.718,.203,d*PI/2);
      plate(hip,0,0,0,[[0,0],[d*1.799,0],[d*1.166,1.772],[d*.963,1.772]],brick,.379);
      box(back,.444*d,6.626,-.777,.035,.426,.037,post);disc(back,.444*d,6.862,-.776,.042,gold,8)}
    const peak=group(back,0,5.289,.045);box(peak,0,.29,-.235,.537,.584,.476,plaster);
    dome(peak,0,.054,.022,.167,.424,post);dome(peak,0,.109,.061,.121,.339,cream);
    eaves(peak,0,.549,.051,.531,.338,.469);
    const balcony=group(end,.709,0,.339);
    box(balcony,0,2.398,0,1.012,1.143,.823,oak);sash(balcony,0,2.512,.448,.664,.577,post,'#77614e');
    blooms(balcony,0,2.135,.646,.997);eaves(balcony,0,2.978,.454,1.114,1.088,1.075);
    cyl(balcony,0,4.248,.223,.014,.039,.416,post,7);disc(balcony,0,4.493,.244,.048,gold,8);
  }



  site=sweetShops;
  {
    const chain=['!#fff3bb','!#e2a6fc','!#ff6fa0','!#78f1e6'];
    for(const [i,x] of [-1.014,4.204,13.51,17.739,23.86,33.335,39.552].entries()){
      const z=i%2?-2.01:-1.564;
      const g=fold(x,z,x/1.35-4.49,1.136);
      const h=2.73+.133*cos(i*2.14),cap=i%2?'#3a7655':'#395b6b';
      cyl(g,0,.216,0,.162,.27,.411,cap,9);
      cyl(g,0,h/2,0,.062,.113,h,cap,10);
      cyl(g,0,h-.123,0,.198,.106,.243,bronze,12);
      cyl(g,0,h,0,.227,.192,.123,gold,12);
      oval(g,0,h+.231,.048,.231,.294,bulb,20);
      cyl(g,0,h+.496,0,.038,.181,.094,cap,10);
      disc(g,0,h+.597,.028,.051,i%2?cream:gold,9);
      for(let j=0;j<26;j++){
        const a=.703*j+i,y=.37+j*(h-.53)/26;
        oval(g,.136*sin(a),y,.136*cos(a),.124,.139,j%3?pine:green,8);
        if(j%3!==0)disc(g,.163*sin(a),y,.091+.154*cos(a),.041,chain[(i+j)%4],7);
      }
      bow(g,0,h-.38,.267,.284);
      glow(g,0,h+.223,.231,2.22,'#ffb45d',.61);
      glow(g,0,h+.228,.232,.931,bulb,.74);
      pool(site,x,.018,z+.357,3.96,4.719,'#ffc059',.419);
    }
    const boxwood=fold(9.637,-1.634,3.185,1.122,.047);
    cyl(boxwood,0,.19,0,1.306,1.128,.347,'#71c8d3',24).scale.z=.481;
    cyl(boxwood,0,.361,0,1.33,1.304,.083,cream,24).scale.z=.493;
    for(let j=0;j<24;j++){
      const x=1.072*sin(j*2.4)*sqrt(j/24),z=.459*cos(j*2.4)*sqrt(j/24);
      const petal=group(boxwood,x,.546+.108*rnd(j*9),z);
      petal.rotation.x=-.82-.25*sin(j);
      for(let k=0;k<6;k++){
        const g=group(petal);g.rotation.z=k*TAU/6+.443*j;
        oval(g,0,.144,.002*k,.086,.179,j%2?pine:green,7);
        plate(g,0,0,.082+.003*k,[[-.061,.107],[0,.211],[.067,.117],[0,0]],j%7===1?paper:k%2?rose:red,.018);
      }
      disc(petal,0,0,.132,.041,amber);
    }
    for(const x of [.96,6.28,11.422,16.119]){
      pool(site,x,.021,-2.761,5.315,5.92,'#ffb377',.365);
    }
  }
  {
    const jade='#43b390',poolBlue='#268fbc',tangerine='#e88958',marsh='#ffe2ab',gilt='#d69649',grape='#732e6e',shell='#ff9cb7';
    const bulbs=[amber,'!#ff6578',bulb,ice,'!#ae78fc'],sweets=[red,gold,rose,mint,sky,lilac];
    const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    function ribbon(g,x,z,w,low,high,c,d=.135) {
      const edge=(u,y)=>[x+w*(u-.5),typeof y==='number'?y:y(u)];
      poly(g,points(28,u=>edge(u,low)).concat(points(28,u=>edge(1-u,high))),z,c,d);
    }
    function bulbsAlong(g,x,w,y,z,n) {
      loop(n,i=>{let u=i/(n-1);disc(g,x+w*(u-.5),y(u)+.046,z,.04,bulbs[(3*i)%5],7)});
    }
    function swag(g,x,w,y,z,n=29) {
      loop(n,i=>{
        const u=i/(n-1),a=x+w*(u-.5),b=y(u),r=.122+.047*rnd(i+64);
        disc(g,a,b,z+.003*(i%7),r,i%2?'#154638':'#193638',9);
        disc(g,a+.033,b+.044*sin(3.71*i),z+.049,.059,[grape,gold,blue,rose,violet][i%5],8);
        disc(g,a-.024,b-.055*cos(i*.746),z+.093,.024,bulbs[i%5],6);
        if(i%6===1)glow(g,a,b,z+.122,.614,bulbs[i%5],.41);
      });
    }
    function bowTie(g,x,y,z,c) {
      for(let d of side)oval(g,x+d*.106,y+.023,z+.012*d,.141,.106,c).rotation.z=d*.487;
      disc(g,x,y,z+.063,.072,gold,8);
    }
    function store(x,z,w,c) {
      const g=fold(x,z,x/1.35-4.25,1.38);
      g.scale.x=.953;
      box(g,0,1.939,-1.142,w,3.86,1.274,c);
      box(g,0,1.419,-.459,w-.188,2.727,.081,'!#ffbe65');
      box(g,0,1.052,-.39,w-.268,2.061,.074,'#88504f');
      box(g,0,.081,-.027,w,.135,.964,c);
      return g;
    }
    function shelf(g,x,z,y,w,n,drink=false) {
      box(g,x,y,z,w,.084,.237,marsh);
      loop(n,i=>{
        let a=x+w*(i/n-.5+.5/n),h=drink?.234+.079*sin(i):.217,w0=w/n*.337;
        cyl(g,a,y+.04+h/2,z+.016,w0*.87,w0,h,sweets[(3*i+Math.round(10*y))%6],7);
        cyl(g,a,y+h+.058,z+.016,drink?w0*.47:w0,drink?w0*.47:w0,.064,paper,7);
        box(g,a,y+.137,z+w0+.028,w0*1.19,.063,.018,bulb);
      });
    }
    function sign(g,x,y,z,w,h,draw) {
      k.overprint(print(g,x,y,z,w,h,(c,W,H)=>{
        c.scale(W/1000,H/600);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
        function word(s,x,y,size,maxW,fill,edge=ink,thick=6) {
          c.font='900 '+size+'px "Arial Black","Arial Rounded MT Bold",sans-serif';
          c.strokeStyle=edge;c.lineWidth=thick;c.strokeText(s,x,y,maxW);c.fillStyle=fill;c.fillText(s,x,y,maxW);
        }
        draw(c,word);
      },Math.max(640,Math.round(525*w)),true));
    }
    function reveal(g,x,y,z,w,h,c) {
      const path=[[-.427*w,0],[-.495*w,.55*h],[-.468*w,.78*h],[-.404*w,.89*h],[-.185*w,.959*h],[0,h],[.187*w,.964*h],[.385*w,.899*h],[.464*w,.794*h],[.492*w,.468*h],[.426*w,0]];
      plate(g,x,y,z,path,c,.227);
      plate(g,x,y+.091,z+.039,path.map(([a,b])=>[a*.887,b*.896]),'!#ffd482');
    }
    {
      const g=store(2.02,-3.862,4.015,jade),top=u=>4.972+.366*cos(2*PI*u+.09)+.226*sin(PI*u);
      const arch=u=>1.658+1.281*Math.pow(max(0,sin(PI*u)),.453);
      ribbon(g,0,.066,4.041,arch,top,jade,.752);bulbsAlong(g,0,4.013,top,.07,20);
      ribbon(g,0,.108,4.024,u=>arch(u)-.109,arch,'#c9dfc2');
      for(let j=0;j<3;j++)ribbon(g,.493,.122,1.212-.159*j,u=>4.636-.126*j+.136*(u-.5)**2,u=>4.636-.126*j+.136*(u-.5)**2+.032*sin(PI*u)+.002,green,.03);
      for(let d of side) {
        let x=1.72*d;
        cyl(g,x,.183,.069,.391,.209,.28,'#247e83',12);cyl(g,x,.899,.049,.193,.117,1.306,'#74d4a3',10);
        cyl(g,x,1.518,.051,.238,.199,.157,jade,10);swag(g,x,.351,()=>1.621,.311,5);
      }
      box(g,0,.492,.047,3.171,.671,.373,'#3e2555');box(g,0,.829,.071,3.221,.084,.453,cream);
      loop(17,i=>box(g,(i-8)*.179,.294+.317*(i%2),.244,.234,.234,.031,'#fcca70').rotation.z=PI/4);
      box(g,-.47,1.527,-.285,1.344,1.272,.144,ink);
      for(let i=0;i<3;i++)shelf(g,-.474,-.191,.921+.337*i,1.218,8,true);
      for(let j=0;j<2;j++){let x=.516+j*.517;cyl(g,x,1.163,.077,.165,.129,.601,j?gold:green,9);disc(g,x,1.423,.106,.184,j?tangerine:jade);disc(g,x,1.168,.231,.104,cream)}
      plate(g,0,0,-.061,[[-1.461,2.205],[1.479,2.205],[1.419,2.537],[.763,2.911],[-.682,2.904],[-1.43,2.572]],ink);
      disc(g,-.297,2.545,-.009,.188,amber);disc(g,-.229,2.598,.033,.166,ink);
      swag(g,-.318,3.036,u=>4.821-.912*sin(PI*u),.198);bowTie(g,-1.477,4.435,.352,violet);
      beam(g,1.234,4.498,.096,1.472,4.719,.391,.096,'#acc5de');cyl(g,1.459,4.499,.413,.104,.089,.471,'#acc5de',9);
      const shape=points(69,u=>{let a=u*TAU,r=.799+.051*cos(10*a);return [r*cos(a),1.033*r*sin(a)]}).slice(0,-1);
      plate(g,1.069,3.525,.416,shape,'#2b5591',.212);plate(g,1.069,3.525,.451,shape.map(([x,y])=>[x*.932,y*.935]),'!#17df83');
      sign(g,1.062,3.532,.492,1.524,1.388,(c,w)=>{
        w('GOOSE',465,151,135,723,'#ed262c','#f6f48b',15);w('JUICE',631,289,114,483,'#d81e33','#f7f0ad',13);
        c.fillStyle='#fffbd5';c.beginPath();c.ellipse(246,312,102,61,-.46,0,TAU);c.fill();
        c.fillStyle='#d01665';c.beginPath();c.ellipse(413,476,209,58,.073,0,TAU);c.fill();
        c.lineWidth=41;c.strokeStyle='#ffde56';c.beginPath();c.moveTo(486,482);c.bezierCurveTo(737,566,631,392,803,407);c.stroke();
      });
      glow(g,1.109,3.579,.643,2.551,'#56ff9e',.334);
    }
    {
      const g=store(6.457,-4.053,4.818,'#efa389');
      cyl(g,-1.461,4.574,-.371,.442,.693,1.046,poolBlue,12);
      cyl(g,-1.461,5.246,-.371,.871,.637,.552,blue,16);cyl(g,-1.461,5.662,-.371,.237,.864,.322,poolBlue,16);
      cyl(g,-1.461,6.097,-.371,.041,.213,.589,blue,10);swag(g,-1.46,1.166,u=>4.836-.117*sin(PI*u),.353,12);
      plate(g,-1.457,6.286,-.282,[[0,0],[-.558,-.214],[-.321,-.214],[-.268,-.438],[-.024,-.251]],red);
      reveal(g,-1.724,.29,.134,1.18,1.759,grape);shelf(g,-1.714,.246,.437,.802,4);
      box(g,-.078,1.474,-.234,1.68,2.77,.076,'!#f9bb64');
      for(let d of side) {
        const x=-.044+.966*d;cyl(g,x,1.291,.011,.23,.122,2.465,tangerine,10);cyl(g,x,.329,.011,.197,.208,.191,cream,9);
        const q=group(g,-.053+.483*d,.064,-.15);
        loop(3,i=>{let p=group(q,.036*i,.087*i,.039*i);plate(p,0,0,.113,[[-.31,1.136],[-.218,1.458],[-.091,1.48],[0,1.413],[.091,1.48],[.218,1.458],[.31,1.136],[.204,1.097],[.175,.681],[-.18,.687],[-.217,1.117]],['#7f9536','#a1b83f','#e2cd52'][i])});
      }
      cyl(g,1.811,1.874,-.124,.639,.748,3.661,'#62c7c4',15);
      reveal(g,1.773,.031,.576,.997,1.566,rose);disc(g,1.768,1.621,.611,.186,rose);
      cyl(g,1.691,4.179,-.155,.712,.668,.423,'#76cfcc',16);
      swag(g,1.718,1.186,u=>3.983-.124*sin(PI*u),.642,11);
      for(let j=0;j<2;j++) {
        const n=group(g,.011+.708*j,3.784,-.277);n.rotation.z=-.35-.052*j;let h=1.577+j*.344;
        cyl(n,0,h/2,0,.078,.159,h,'#f9c44a',10);
        loop(4,i=>disc(n,-.038+.056*(i%2),.422+i*.294,.13,.056,'#ba8842',8));
        oval(n,.043,h,.161,.216,.181,'#fbce5d');oval(n,.242,h,.213,.182,.11,'#ffdb68');
        for(let d of side){line(n,.058*d,h+.089,.082*d,h+.326,.081,.023,gilt);disc(n,.08*d,h+.325,.102,.041,gilt);disc(n,.063*d,h+.033,.21,.028,ink)}
        swag(n,0,.226,()=>h-.28,.159,4);bowTie(n,-.073,h-.274,.306,j?rose:jade);
      }
      const slope=u=>2.496+.191*abs(sin(TAU*u))-.078*cos(TAU*u);
      ribbon(g,0,.496,4.789,slope,u=>slope(u)+1.381,'#dfa657',.452);
      ribbon(g,0,.543,4.734,u=>slope(u)+.07,u=>slope(u)+1.293,'#ffe1b0');
      for(let k=0;k<2;k++){
        const p=group(g,-1.186+k*2.371,3.308,.608);p.rotation.z=k?-.064:.064;
        sign(p,0,0,.027,2.24,1.028,(c,w)=>{
          w(k?'STORE':'MULBERRY',500,k?176:134,211,965,'#0d82db','#172459',24);
          if(!k)w('STREET',545,311,174,793,'#198def','#172459',19);
          w(k?'Goodies Galore':'Gizmos, Gadgets,',500,k?422:495,145,921,'#bc203a','#78223a',13);
        });
      }
      const bun=u=>1.913+.11*sin(PI*u);
      ribbon(g,1.781,.748,1.098,bun,u=>bun(u)+.429,marsh,.074);
      sign(g,1.779,2.221,.807,1.025,.337,(c,w)=>{w('MULBERRY STREET',500,164,159,941,'#ac2441');w('STORE',500,413,224,631,'#ac2441')});
      swag(g,1.752,1.252,u=>2.376+.271*sin(PI*u),.779,14);
      swag(g,-.551,2.179,u=>2.492-.375*sin(PI*u),.567,17);bowTie(g,-.234,2.146,.692,rose);
    }
    {
      const g=store(11.228,-4.157,4.659,marsh),film='#6bbba7',wave=u=>2.339+.157*cos(3*PI*u+.731);
      function candyMark(p,x,y,z,w,h,small=false){
        sign(p,x,y,z,w,h,(c,f)=>{
          f('Snookers & Snookers',500,77,79,961,'#263976',cream,4);
          f('SWEET',485,196,106,471,small?'#e7313e':'#2d3c79',ink,4);
          f('CANDY',500,345,234,941,small?'#fff9d0':'#d83a45','#6c2528',16);
          f('COOKERS',500,516,121,691,'rgb(33,102,169)',ink,7);
        });
      }
      function filmstrip(x,z,w,y,h,n) {
        ribbon(g,x,z,w,y,u=>y(u)+h,film,.23);
        loop(n,i=>{let u=(i+.5)/n;box(g,x+w*(u-.5),y(u)+h/2,z+.038,w/n*.564,h*.493,.073,'#ffde97').rotation.z=.133*cos(3*PI*u)});
        bulbsAlong(g,x,w,u=>y(u)+h,z+.052,n*2);
      }
      box(g,-1.312,4.98,-.47,1.467,1.015,.409,'#ffac7e');
      filmstrip(-1.307,-.226,1.72,u=>4.949+.171*u,.357,4);
      filmstrip(-1.353,-.207,1.47,u=>5.678-.28*u,.358,3);
      disc(g,1.563,4.904,-.073,.721,'#49acd5',20);disc(g,1.563,4.904,-.01,.563,cream,18);
      loop(12,i=>disc(g,1.563+.462*cos(i*PI/6),4.904+.462*sin(i*PI/6),.037,.034,grape,6));
      line(g,1.563,4.904,1.327,5.11,.073,.034,grape);line(g,1.563,4.904,1.899,4.766,.072,.034,grape);
      cyl(g,1.561,5.909,-.126,.026,.093,.729,gilt,8);line(g,1.243,6.071,1.919,6.071,-.035,.028,gilt);
      ribbon(g,0,.119,4.692,wave,u=>wave(u)+2.218,'#ffba8d',.413);
      filmstrip(0,.238,4.729,wave,.402,13);filmstrip(0,.242,4.729,u=>wave(u)+1.824,.396,13);
      for(let x of [-1.364,-.21,.939,1.815])box(g,x,3.483,.168,.041,1.539,.043,film);
      candyMark(g,-.793,3.292,.253,1.074,.897);
      for(let [x,h,c] of [[.101,.574,'#edc65b'],[.574,.587,'#eed374'],[1.096,.542,sky],[1.365,.864,red],[1.667,.483,blue]]){
        oval(g,x,3.027+h*.39,.211,h*.176,h*.333,c);disc(g,x,3.027+h*.81,.217,h*.139,cream,9);
        for(let d of side){line(g,x,3.027+h*.227,x+.079*d,2.949,.213,.015,ink);line(g,x,3.027+h*.535,x+.143*d,3.027+h*.296,.213,.017,ink)}
      }
      swag(g,0,4.478,u=>3.993+.159*cos(PI*4*u),.345,37);
      for(let d of side){
        let x=1.136*d;
        box(g,x,1.42,-.311,1.763,1.788,.061,'!#ffcf6c');
        for(let i=0;i<4;i++)shelf(g,x,-.196,.312+.392*i,1.796,9);
        glow(g,x,1.741,.036,2.032,amber,.376);
      }
      for(let x of [-2.008,.212,2.08]){
        cyl(g,x,.511,.165,.154,.221,.872,'#f19b75',10);cyl(g,x,1.591,.166,.36,.151,1.552,sky,10);cyl(g,x,.156,.165,.271,.336,.158,cream,12);
      }
      let q=group(g,-1.57,.069,.624);
      cyl(q,0,.787,0,.069,.116,1.533,rose,8);oval(q,0,1.435,.098,.679,.539,'#318f53',14);
      oval(q,0,1.923,.136,.633,.13,cream,14);candyMark(q,0,1.552,.193,1.209,.952,true);
      box(q,.086,.162,.11,1.439,.289,.542,poolBlue);
      loop(15,i=>jewel(q,i*.095-.566,.342+.059*sin(i),.295+.012*i,.127,i%3?'#d14266':cream,6,.546));
      for(let i=0;i<9;i++)disc(q,-.589,.472+.095*i,.268+.006*(i%2),.074,i%2?paper:red,7);
    }
    {
      const g=store(15.659,-3.836,4.157,'#6897d7'),cap=u=>4.769+.21*cos(u*PI*2+.31);
      loop(8,i=>disc(g,-1.638+i*.456,4.723+.398*sin(i*.814),-.278,.429,'#e9e6df',15));
      ribbon(g,0,.081,4.163,2.349,cap,'#729cdb',.777);ribbon(g,0,.176,4.178,u=>cap(u)-.161,cap,'#705d9d');bulbsAlong(g,0,4.144,cap,.183,22);
      ribbon(g,-.948,.242,2.229,u=>2.084+.161*cos(4*PI*u),u=>4.426-.943*u*u,'#6fcbb4');
      for(let x of [-1.533,-.526]){
        reveal(g,x,.427,.251,1.07,1.752,'#366fab');shelf(g,x,.388,.517,.714,4);
        box(g,x,.291,.217,1.082,.264,.389,'#8277be');
      }
      cyl(g,-.987,1.302,.502,.097,.106,2.433,green,9);
      loop(14,i=>disc(g,-.989+.061*sin(1.492*i),.467+.131*i,.614+.006*(i%3),.111,i%3?green:violet,9));
      swag(g,-1.464,1.091,u=>2.546-.091*sin(PI*u),.653,11);bowTie(g,-.946,2.507,.79,rose);
      box(g,1.007,1.177,.118,1.691,2.032,.276,'#ffcd81');box(g,1.007,1.175,.293,1.411,1.685,.125,'!#fff1b7');
      for(let x of [.715,1.341])box(g,x,1.175,.381,.028,1.71,.058,grape);
      const hem=u=>3.846-.062*sin(PI*u);
      ribbon(g,1.027,.661,2.041,hem,u=>3.936+1.244*(1-Math.sqrt(abs(2*u-1))),cream,.714);
      ribbon(g,1.027,.688,2.041,u=>hem(u)-.094*abs(sin(10*PI*u)),hem,marsh,.074);
      box(g,1.029,2.123,.466,1.954,.196,.581,cream);
      for(let i=0;i<3;i++){
        let x=.403+i*.602;
        for(let j of side)disc(g,x+.061*j,2.999,.541,.019,ink,7);
        plate(g,x,2.776,.512,[[-.118,.046],[0,0],[.121,.046],[.114,-.061],[0,-.023],[-.12,-.061]],red);
        oval(g,x,2.586,.409,.294,.443,i===1?ink:grape);disc(g,x,2.983,.459,.179,'#f3b576',12);
        if(i!==1){box(g,x,3.164,.486,.292,.201,.158,ink);box(g,x,3.077,.492,.429,.056,.177,ink)}
        oval(g,x,2.051,.826,.364,.192,poolBlue);oval(g,x-.297,2.148,.886,.103,.118,paper);
      }
      for(let d of side){
        line(g,1.028+.641*d,2.309,1.028+.452*d,3.711,.596,.026,wine);
        plate(g,1.028+.452*d,3.682,.604,[[0,0],[.594*d,-.093],[.733*d,-.049],[.593*d,-.249],[.715*d,-.396],[0,-.303]],paper);
        for(let j of side)line(g,1.028+.493*d,3.52+.063*j,1.028+.956*d,3.417+.089*j,.644,.034,j<0?blue:red);
      }
      line(g,1.132,2.688,1.244,3.261,.551,.064,ink);disc(g,1.218,3.314,.573,.134,ink,12);
      box(g,1.218,3.448,.55,.291,.083,.095,ink).rotation.z=.321;
      for(let d of side)oval(g,1.047+d*.34,.917,.383,.186,.335,d>0?gold:red);
      glow(g,1.053,3.278,.551,2.041,'#ffdb8f',.427);
    }
  }

  site=landing;
  {
    const hinge=(x,z,d=1.45,a=0)=>fold(x,z,x/1.35-4.25,d,a);
    const vanilla='#ffe5a8',apricot='#db8458',berry='#ac2952',poolBlue='#68d5ea',lime='!#bdff31';
    const canvas=hinge(38.1,-6.8,1.84);
    box(canvas,0,1.65,-1.33,8.56,3.29,2.38,'#743d58');
    for(let j=0;j<6;j++){
      const bay=group(canvas,(j-2.5)*1.415,0,.098-.021*(j-3)**2);
      box(bay,0,1.742,-.103,1.42,3.463,.226,vanilla);
      poly(bay,[[-.66,0],[-.218,3.498],[.398,3.498],[.106,0]],.044,apricot);
      dome(bay,0,0,.099,.618,1.775,'#663149');
      dome(bay,0,.034,.132,.564,1.671,'#391e41');
      for(const s of side)box(bay,s*.241,.64,.156,.441,1.27,.054,s===1?berry:'#ae4261');
      jewel(bay,.228,1.046,.202,.176,amber,5,.54);
      disc(bay,0,1.539,.203,.068,bulb);glow(bay,0,1.526,.24,.806,0xffab34,.834);
    }
    for(const s of side){
      const peak=group(canvas,s*2.14,3.355,-1.962),h=s<0?1.984:1.762;
      for(let j=0;j<24;j++){
        const gore=spin(peak,0,0,0,TAU*j/24);
        for(let m=0;m<5;m++){
          const u=m/5,v=(m+1)/5,r=2.143*(1-u),R=2.143*(1-v),y=h*(1-cos(PI*u))/2,Y=h*(1-cos(PI*v))/2;
          const panel=group(gore,0,y,r);panel.rotation.x=-atan2(r-R,Y-y);
          const w=.1338*r,W=.1338*R+.009,L=Math.hypot(r-R,Y-y)+.027;
          poly(panel,[[-w,0],[w,0],[W,L],[-W,L]],.024,j%2?apricot:vanilla,.046);
        }
      }
      cyl(peak,0,h,0,.118,.194,.094,berry);
      loop(8,i=>beam(peak,.108*sin(i*.44),h+i*.144,0,.108*sin((i+1)*.44),h+(i+1)*.144,0,.043,i%2?pink:gold));
      disc(peak,-.037,h+1.161,.061,.089,gold);
    }
    for(let j=0;j<19;j++){
      const x=-4.116+.457*j,y=3.37-.067*cos(x*1.54),p=group(canvas,x,y,.263-.012*x*x);
      plate(p,0,0,.068,[[-.235,.247],[-.08,.311],[.125,.273],[.235,.217],[.232,-.188],[.118,-.259],[-.078,-.286],[-.235,-.217]],'#8fdff3',.246);
      poly(p,[[-.161,.271],[.033,.311],[.117,-.26],[-.082,-.287]],.086,j%2?'#828ad9':'#be9de2');
    }
    for(const s of [-3,-1,1])loop(12,i=>{
      const flagPt=n=>[s*2.156+n*.354,6.4-.122*(s+1)-.643*sin(PI*n/12)-.019*n,-1.911+1.239*sin(PI*n/12)];
      const a=flagPt(i),b=flagPt(i+1);
      if(a[0]>4.06||a[0]<-4.38)return;
      beam(canvas,...a,...b,.012,ink,4);
      const f=group(canvas,...a);f.rotation.z=atan2(b[1]-a[1],.354);
      poly(f,[[.032,0],[.297,0],[.106,-.229]],.011,[rose,cream,blue,red,sky][(i+3)%5]);
      animate(f,age=>{f.rotation.x=.314*sin(2.831*age-.741*i)});
    });
    const sign=hinge(38.425,-6.122,1.287,-.074);
    box(sign,0,1.987,-.164,2.908,3.948,.277,berry);
    loop(45,j=>jewel(sign,(j%9-4)*.316,.336+.696*Math.floor(j/9)+.195*rnd(36+j),.015,.093,paper,5,.44,j));
    const crest=group(sign,0,3.028,.119);
    poly(crest,[[-1.546,1.567],[-.907,1.346],[-.482,1.506],[.083,2.134],[.491,1.575],[.921,1.369],[1.563,1.626],[1.218,.233],[1.379,-1.676],[.64,-1.351],[0,-1.121],[-.692,-1.353],[-1.406,-1.634],[-1.257,.101]],.166,'#dff4ff',.259);
    for(const s of side)loop(5,i=>oval(crest,s*(.19+i*.251),-1.133-.098*i,.182,.225,.327,'#c5e9ff'));
    for(const j of [-1,0,1]){
      const f=group(crest,j*1.382,j?1.328:1.877,.183);f.rotation.z=-.351*j;
      loop(5,i=>beam(f,0,.111*i,0,0,.111*(i+1),0,.044,i%2?paper:wine));
      for(const s of side){
        oval(f,s*.139,.399,.074,.155,.122,j?violet:'#8ac357');
        plate(f,0,0,.084,[[0,.371],[s*.214,.162],[s*.113,.188],[s*.079,.076]],j?indigo:green);
      }
      jewel(f,0,.632,.099,.152,j?gold:'#a6c958',5,.57);
    }
    function curved(words,x,y,w,h,lift,c){
      k.overprint(print(crest,x,y,.239,w,h+lift+.185,(ctx,W,H)=>{
        const d=W/words.length,s=H/(h+lift+.185);
        ctx.font='900 '+Math.floor(h*s)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
        [...words].forEach((letter,j)=>{
          const u=(j+.5)/words.length,q=2*u-1;
          ctx.save();ctx.translate(d*(.5+j),H*.526+s*lift*(q*q-.5));ctx.rotate(atan2(4*q*lift,w));
          ctx.lineWidth=.113*s*h;ctx.strokeStyle='#502344';ctx.strokeText(letter,0,0,d*1.08);
          ctx.fillStyle=c;ctx.fillText(letter,0,0,d*1.08);ctx.restore();
        });
      },Math.max(576,Math.ceil(w*520)),true));
    }
    curved('THE',-.942,.934,.55,.251,.048,'#ff233d');
    curved('CIRCUS',.317,1.086,1.885,.518,.19,'#ff233d');
    curved('McGURKUS',0,.409,2.423,.572,.198,'#ff213c');
    curved('CAFE',0,-.308,1.833,.674,.156,'#237bff');
    curved('STOO-PENDOUS!',0,-.912,2.024,.304,.227,'#ffef41');
    for(const [x,y] of [[.376,.828],[1.156,.741],[-1.051,-.497],[1.061,-.449],[-.987,-1.234],[.904,-1.231]])jewel(crest,x,y,.253,.123,lime,5,.521,.28);
    glow(crest,.165,.619,.324,3.08,0xff133d,.263);
    for(const [x,z,h,lean,base,tip] of [[34.298,-5.513,3.636,.163,'#df7a9d','#ffa4cf'],[34.982,-5.127,4.662,-.378,'#eca753','#ffe89a'],[35.326,-4.719,3.816,.421,'#bb648d','#fd9abc']]){
      const tree=hinge(x,z,1.368),tuft=group(tree,lean,h,0);
      loop(22,i=>{
        const y=i*h/22,u=lean*i/22;
        beam(tree,u,y,0,lean*(i+1)/22,y+h/22,0,.093,i%4?gold:ink,7);
        disc(tree,u+.103*cos(1.77*i),y,.112,.029,[sugar,amber,ice][i%3],6);
        if(i%3===0)glow(tree,u,y,.134,.321,0xff88cc,.66);
      });
      oval(tuft,0,0,0,.599,.731,base);
      loop(15,i=>{
        const a=group(tuft,0,0,.085+i*.007);a.rotation.z=i*2.4;a.scale.setScalar(1-i*.041);
        poly(a,[[-.018,.01],[-.326,.237],[-.307,.461],[-.024,.794],[-.081,.501],[.034,.274],[.159,.097]],0,i%2?base:tip);
        line(a,-.174,.311,-.113,.548,.026,.025,tip);
      });
      animate(tuft,age=>{tuft.rotation.z=.077*sin(1.713*age+x)});
    }
    const fish=hinge(41.367,-6.06,1.172,-.174);
    fish.userData.sweep=.24; // Stay in front of the circus doors throughout the lift.
    cyl(fish,0,.693,-.046,.061,.086,1.374,pine);
    ['One Fish','Two Fish','Red Fish','Blue Fish'].forEach((text,i)=>{
      const a=group(fish,.098*cos(i*3.246),2.039-.283*i,.019+i*.025);
      a.rotation.z=-.068+.113*sin(i*3.72);
      oval(a,0,0,.008,.714,.203,indigo);
      label(a,text,0,0,.038,1.199,.294,'!#fff339','bold Arial');
      for(const s of side)disc(a,.618*s,0,.046,.025,ice,7);
    });
    const arch=hinge(40.973,-3.194,1.419,-.158);
    const ribbon=[[-1.573,1.946],[-1.596,3.2],[-1.407,4.116],[-.81,4.958],[-.212,5.217],[.36,5.029],[.984,4.208],[1.299,2.826],[1.293,0],[.411,0],[.832,1.883],[.612,3.153],[.263,3.586],[-.184,3.713],[-.615,3.432],[-.782,2.894],[-.723,2.117]];
    poly(arch,ribbon,.064,cream,.477);poly(arch,ribbon,.131,poolBlue,.067);
    for(let j=0;j<18;j++){
      const arcPt=n=>[1.331*cos(n*PI/18),4.246+2.042*sin(n*PI/18),-.736];
      beam(arch,...arcPt(j),...arcPt(j+1),.185,lilac,8);
    }
    loop(7,i=>beam(arch,-.72-.066*i,.312*i,0,-.786-.066*i,.312*(i+1),0,.227,i%2?pink:red,8));
    const post=group(arch,-1.222,0,.303);
    cyl(post,0,.919,0,.058,.094,1.812,aqua);
    for(let j=0;j<2;j++)disc(post,0,1.867+j*.175,.075+.006*j,.137,j?lilac:poolBlue);
    const plaque=[[-.719,.589],[-.363,.467],[.151,.446],[.72,.596],[.659,.072],[.71,-.527],[.018,-.472],[-.704,-.569],[-.624,.034]];
    plate(post,0,1.084,.173,plaque,sky,.161);plate(post,0,1.101,.202,plaque,cream);
    label(post,'Attraction',0,1.296,.236,1.312,.321,berry,'bold Georgia');
    label(post,'Entrance',0,.914,.236,1.321,.342,berry,'bold Georgia');
  }

  {
    const pavilion=fold(47.7,-1.74,28.24,2.09);
    const platform=group(pavilion), hub=group(pavilion);
    const lacquer='#cb4962',sherbet='#ff9569',sakura='#ffb1b0',aubergine='#64315c',
      brass='#eaa337',custard='#ffe778',orchid='#bc87c5',jade='#59c8b1',coral='#ff7655',
      apricot='#f7b17b',porcelain='#fff2d7',violetInk='#59418c',luminous='!#fff7c9';
    animate(platform,(age,t,q,time)=>{
      platform.rotation.y=lightRide(max(time,landing.userData.delay+30.33)).angle;
    });
    cyl(hub,0,.077,0,4.319,4.421,.156,aubergine,56);
    cyl(platform,0,.159,0,4.252,4.307,.136,cream,56);
    cyl(platform,0,.213,0,4.24,4.252,.057,apricot,56);
    loop(24,j=>{
      const r=spin(platform,0,0,0,j*TAU/24);
      box(r,0,.247,2.53,.054,.014,3.119,gold);
      disc(r,0,.173,4.292,.043,luminous,7);
    });
    cyl(platform,0,2.11,0,1.046,1.186,3.74,'#674571',24);
    for(const y of [.33,.51,3.47,3.76])cyl(platform,0,y,0,1.23,1.23,.115,brass,28);
    loop(10,j=>{
      const r=spin(platform,0,0,0,j*TAU/10);
      dome(r,0,.473,1.156,.356,2.671,j%2?gold:orchid);
      dome(r,0,.545,1.204,.293,2.521,j%2?rose:jade);
      oval(r,0,1.774,1.25,.203,.755,pink,12);
      jewel(r,0,1.821,1.3,.157,bulb,5);
    });
    for(const d of side){
      const r=group(hub,d*4.76,0,-.38);
      cyl(r,0,.242,0,.329,.477,.47,coral,14);
      cyl(r,0,1.867,0,.258,.297,3.102,sakura,18);
      for(let j=0;j<3;j++){
        let last;
        loop(35,i=>{
          const a=j*TAU/3+.293*i,p=[.274*cos(a),.39+i*.087,.274*sin(a)];
          if(last)beam(r,...last,...p,.085,j%2?orchid:rose,7);
          last=p;
        });
      }
      loop(8,j=>oval(r,.245*cos(j*PI/4),3.415,.245*sin(j*PI/4),.178,.252,j%2?gold:custard));
      beam(r,0,3.49,0,-.33*d,4.44,0,.127,rose);
    }
    cyl(hub,0,4.28,0,4.996,4.584,.59,'#415144',36);
    cyl(hub,0,4.59,0,5.168,5.281,.28,rose,36);
    cyl(hub,0,5.442,0,1.04,5.266,1.501,cream,36);
    loop(18,j=>{
      const roof=spin(hub,0,0,0,TAU*j/18);
      let panel=group(roof,0,4.681,5.317);
      panel.rotation.x=-atan2(4.23,1.57);
      plate(panel,0,0,.056,[[-.94,0],[.94,0],[.186,4.56],[-.186,4.56]],j%2?sakura:porcelain,.06);
      for(const d of side){
        line(panel,d*.933,0,d*.189,4.56,.116,.032,gold);
        plate(panel,0,0,.134,[[.057*d,.436],[.438*d,1.318],[.087*d,2.791]],j%2?paper:'#8bbde2',.014);
        let x=.047*d,y=.311;
        loop(12,i=>{
          const a=i*.696,X=d*(.417+.352*cos(a)*(1-i/14)),Y=.631+.254*sin(a)*(1-i/13);
          line(panel,x,y,X,Y,.166,.021,bronze);x=X;y=Y;
        });
      }
      plate(roof,0,4.595,5.213,[[-.928,.19],[.929,.19],[.925,-.08],[.66,-.238],[.38,-.295],[0,-.33],[-.38,-.295],[-.66,-.238],[-.928,-.081]],j%2?rose:coral);
      line(roof,-.928,4.488,.928,4.488,5.257,.03,custard);
      oval(roof,0,4.511,5.288,.172,.19,gold);
      oval(roof,0,4.511,5.327,.129,.15,j%2?violetInk:blue);
      jewel(roof,0,4.511,5.374,.106,bulb,5);
      trim(roof,0,4.697,5.352,1.72,9,bulb,.033);
      beam(roof,0,4.015,.68,0,3.987,4.084,.056,brass);
    });
    cyl(hub,0,6.237,0,.238,1.241,.287,rose,26);
    cyl(hub,0,6.461,0,.092,.18,.405,brass,12);
    cyl(hub,0,6.891,0,.026,.034,1.069,gold,7);
    const flag=group(hub,0,7.287,0);
    plate(flag,0,0,.036,[[0,.187],[.863,.184],[.546,-.048],[.816,-.229],[0,-.187]],red);
    jewel(flag,.272,0,.076,.129,bulb,5);
    animate(flag,age=>{flag.rotation.y=.284*sin(4.63*age)});
    loop(15,j=>{
      const g=spin(platform,0,0,0,j*TAU/15);
      const y=3.642+.094*cos(1.26*j);
      let prev;
      loop(21,i=>{
        const x=.079*i-.79,h=y+.246*sin(x*5.94+.35);
        if(prev)line(g,...prev,x,h,4.165,.176,j%2?'#e8adc2':'#f4cad2');
        if(!(i%2))disc(g,x,h,4.376,.056,luminous,8);
        if(i===6||i===14)glow(g,x,h,4.397,.722,'#ffbc4a',.637);
        prev=[x,h];
      });
      const cog=group(g,.093,y+.044,4.397);
      loop(j%2?8:7,i=>{
        const h=spin(cog,0,0,0,0);h.rotation.z=TAU*i/(j%2?8:7);
        box(h,0,.289,.132,.131,.143,.074,custard);
      });
      disc(cog,0,0,.058,.269,brass,16);
      disc(cog,0,0,.111,.183,'#b76335',14);
      disc(cog,0,0,.154,.088,amber,10);
      animate(cog,age=>{cog.rotation.z=(j%2?-1:1)*age*.472});
      let a;
      loop(13,i=>{
        const v=[.523+.046*sin(i*2),y+.13+i*.032,4.216+.046*cos(i*2)];
        if(a)beam(g,...a,...v,.018,brass,5);a=v;
      });
    });
    function horse(g,i,r) {
      const paint=[blue,green,red,violet][i%4],pelt=i%4?paper:'#ffb56c';
      const h=group(g,0,1.06,r);
      animate(h,age=>{
        h.position.y=1.062+.204*sin(2.76*age+1.24*i);
        h.rotation.z=.057*sin(2.76*age+1.24*i+.8);
      });
      plate(h,0,0,.037,[[-.45,.18],[-.7,.26],[-.82,.12],[-.84,-.11],[-.99,-.23],[-.73,-.21],[-.6,-.04],[-.44,-.052]],gold,.1);
      for(let d of side) {
        plate(h,0,0,.055*d,[[.17,.058],[.48,.026],[.684,.124],[.827,.018],[.661,-.149],[.551,-.081],[.624,-.017],[.377,-.138],[.19,-.144]],
          d===1?pelt:cream,.054);
        plate(h,0,0,.052*d,[[-.235,.086],[-.197,-.103],[-.367,-.319],[-.277,-.517],[-.413,-.524],[-.53,-.312],[-.434,-.053]],
          d===1?pelt:cream,.057);
        box(h,-.353,-.51,.063*d,.162,.086,.066,bronze);
        box(h,.628,-.134,.066*d,.126,.069,.062,bronze).rotation.z=-.45;
      }
      plate(h,0,0,.084,[[-.54,-.013],[-.452,.183],[-.248,.22],[.13,.175],[.365,.48],[.466,.615],[.54,.478],[.78,.277],[.754,.137],[.604,.112],[.502,.186],[.42,-.036],[.258,-.157],[-.145,-.186],[-.387,-.168]],pelt,.178);
      plate(h,0,0,.131,[[.384,.495],[.215,.487],[.143,.403],[.176,.364],[-.003,.22],[.052,.118],[.174,.09]],gold);
      plate(h,0,0,.126,[[-.312,.209],[.134,.169],[.14,-.081],[-.069,-.222],[-.3,-.109]],paint);
      line(h,-.304,-.11,-.069,-.222,.161,.023,gold);
      line(h,.144,-.08,-.069,-.222,.161,.023,gold);
      jewel(h,-.079,.003,.163,.087,amber,5);
      line(h,.563,.423,.489,.171,.121,.022,paint);
      line(h,.69,.318,.623,.142,.116,.021,paint);
      line(h,.61,.134,.204,.023,.121,.013,paint);
      disc(h,.579,.322,.129,.023,ink,8);
      plate(h,0,0,.124,[[.418,.566],[.342,.676],[.218,.746],[.141,.626],[.298,.622],[.351,.491]],paint);
    }
    function creature(g,i) {
      const body=[orchid,coral,jade,custard,pink,sky,'#c7cf77',coral,mint,'#eba86f'][i],
        coat=[lilac,cream,sherbet,jade,sky,cream,pink,pink,apricot,orchid][i],
        tuft=[plum,coral,'#b6579a',coral,violetInk,rose,blue,mint,coral,rose][i];
      const bird=i%3===1,antler=i%3===2;
      const flank=group(g,0,saddleHeight,.028);
      oval(flank,-.082,0,0,.651,.351,body,18);
      oval(flank,-.022,-.101,.046,.51,.221,coat,17);
      for(const d of side){
        const x=d*.319;
        plate(flank,x,-.241,-.032,[[-.117,.164],[.099,.093],[.079,-.087],[.223*d,-.166],[.129*d,-.282],[-.076,-.212]],body);
        oval(flank,x+d*.142,-.269,.07,.166,.071,tuft);
      }
      for(let j=0;j<4;j++){
        const l=group(flank,-.57-.061*j,.163+.042*j,.029*j);
        l.rotation.z=.27+j*.374;
        oval(l,0,.253,.04,.106,.297,j%2?tuft:coat);
        oval(l,0,.483,.066,.069,.115,body);
      }
      const head=group(flank,.59,i?.53:.368,.127);
      plate(head,0,0,-.062,[[-.391,-.51],[-.141,.079],[.147,0],[-.011,-.587]],body);
      oval(head,0,0,.027,.337,.362,coat,16);
      oval(head,.266,-.047,.106,bird?.313:.284,bird?.099:.194,bird?gold:coat,14);
      oval(head,.039,.072,.141,.104,.136,porcelain);
      disc(head,.067,.076,.181,.053,ink,10);
      disc(head,.081,.096,.232,.019,bulb,7);
      oval(head,-.117,-.093,.136,.086,.043,rose);
      line(head,.161,-.131,.371,-.141,.171,.016,brown);
      for(let j=0;j<3;j++){
        const feather=group(head,-.203+.121*j,.245,.023);
        feather.rotation.z=(i===0?.57:.911)-.365*j;
        oval(feather,0,.142,.013*j,.074,.218,j%2?tuft:body);
        if(antler)line(feather,0,.289,.133,.401,.041,.028,tuft);
      }
      if(bird){
        for(let j=0;j<3;j++)oval(flank,-.281+.091*j,.078*j,.139+.022*j,.304,.105,j===1?gold:tuft).rotation.z=-.231*j;
      }
      if(i===0){
        for(let j=0;j<7;j++)oval(flank,-.543+j*.166,.058+.078*sin(j*1.14),.338+.014*j,.144,.196,j%2?orchid:lilac).rotation.z=.308*(3-j);
        disc(flank,0,.06,.472,.138,cream);
        jewel(flank,0,.06,.507,.093,rose,6);
      }
    }
    loop(10,i=>{
      const slot=spin(platform,0,0,0,TAU*i/10);
      const mount=group(slot,0,0,turnRadius);
      animate(mount,(age,t,q,time)=>{
        mount.position.y=i===0?lightRide(max(time,landing.userData.delay+30.33)).bob:.124*sin(2.49*age+i);
      });
      if(i%2)horse(slot,i,turnRadius);
      else creature(mount,i);
      let last;
      loop(24,j=>{
        const p=[-.273+.176*sin(j*.368+i),.241+.149*j,3.333];
        if(last)beam(slot,...last,...p,.046,j%8<2?sakura:j%8<4?orchid:custard,7);
        last=p;
      });
    });
    let prev;
    loop(31,i=>{
      const a=PI/2+i*PI/30,v=[4.76*sin(a),.884,4.76*cos(a)];
      if(prev)beam(pavilion,...prev,...v,.048,plum);
      if(!(i%2))cyl(pavilion,v[0],.441,v[2],.041,.046,.882,gold,7);
      prev=v;
    });
    pool(landing,47.7,.009,-1.74,12.54,10.37,'#ff9876',.571);
  }

  {
    const lemon='#ffea83',crimson='#de2c41', coral='#f98478',berry='#b64870',lagoonBlue='#127e99',
      grape='#875baa',lilacBulb='!#bd65ff',powder='#a2def2',vanilla='#ffedbb',cherry='#a51939';
    const station=(x,z,t)=>{
      const g=fold(x,z,t,1.955);
      return group(g,-x,0,-z);
    };
    const west=station(20.132,-2.486,8.419),east=station(26.031,-2.414,13.534);
    function ribbon(g,pts,z,r,c){for(let i=1;i<pts.length;i++)line(g,...pts[i-1],...pts[i],z,r,c)}
    function festoon(g,x,y,z,w,sag,n,colors=[lilacBulb,bulb,lilacBulb]){
      const path=Array.from({length:n+1},(_,i)=>[x+w*i/n,y-sag*sin(PI*i/n)]);
      ribbon(g,path,z,.076,'#134f46');
      path.forEach(([u,v],i)=>{disc(g,u,v+.026*sin(9*i),z+.08,i%3?.04:.052,i%3?pine:gold,7);
        disc(g,u-.027,v-.029*cos(i*4),z+.103+(w/n<.058?.005*(i%3):0),.029,colors[i%colors.length],8)});
    }
    function lamp(g,x,y,z,r=.119){
      line(g,x,y-.32,x,y,z,.04,bronze);disc(g,x,y,z+.08,r,bulb);
      glow(g,x,y,z+.14,1.49,peach,.64);glow(g,x,y,z+.15,.69,amber,.79);
    }
    function pane(g,x,y,z,w,h,edge,inside){
      dome(g,x,y,z,w*.5,h,edge,.167);dome(g,x,y+.016,z+.026,w*.434,h-.093,inside);
      box(g,x,y+h*.48,z+.062,w*.853,.034,.05,edge);
      for(const d of side)box(g,x+d*w*.146,y+h*.466,z+.061,.033,h*.884,.05,edge);
    }
    function portal(g,x,w,c,frame){
      const z=-4.482,r=.759,f=.201;
      box(g,x,3.18,z-.743,2*w,.802,1.48,c);
      box(g,x,6.192,z-.749,2*w,.426,1.497,c);
      for(const d of side)box(g,x+d*(w+r)*.5,4.781,z-.74,w-r,2.4,1.478,c);
      const rim=(a,b)=>Array.from({length:36},(_,i)=>{
        const t=TAU*i/36,p=k=>Math.sign(k)*Math.pow(abs(k),.504);
        return [a*p(cos(t)),b*p(sin(t))];
      });
      const inner=rim(r,1.204),outer=rim(r+f,1.204+f);
      plate(g,x,4.78,z+.057,[...outer,[r+f,-.001],[r,-.001],...inner.reverse()],frame,.247);
      box(g,x,4.732,-6.798,2*w,3.207,.091,'#311d4b');
      for(let d of side)box(g,x+d*(r+.101),4.782,-5.626,.173,2.406,2.215,plum);
      trim(g,x,5.831,-5.516,1.132,6,peach,.046);glow(g,x,5.61,-5.485,1.337,sugar,.6);
      cyl(g,x,3.48,-4.341,.148,.094,.192,gold,9);
    }
    const honk=west;
    portal(honk,18.99,1.134,vanilla,vanilla);
    box(honk,18.99,1.441,-5.079,2.238,2.882,1.341,green);
    loop(15,i=>{let x=17.91+.156*i;ribbon(honk,[[x,0],[x+.093,1.191],[x-.062,2.861]],-4.377,.045,mint)});
    for(let i=-1;i<=1;i++)pane(honk,18.99+.681*i,.094,-4.214,.692,2.034,red,i===0?pine:cream);
    plate(honk,18.99,6.126,-4.032,[[-1.128,-.07],[-1.049,.382],[-.393,.345],[0,.513],[.962,.404],[1.124,.248],[1.124,-.07]],vanilla,.591);
    for(const [z,r,c] of [[-3.976,.685,vanilla],[-3.92,.411,plum],[-3.882,.322,lilac]])jewel(honk,18.99,6.573,z,r,c,5,.66);
    box(honk,18.99,2.931,-4.163,2.274,.434,.864,vanilla);
    for(const d of side){
      festoon(honk,18.99+(d-1)*.532,3.093,-3.702,1.063,.236,10,[sugar,amber,ice,lilacBulb]);
      plate(honk,18.99,3.067,-3.589,[[0,0],[d*.267,.203],[d*.292,-.18],[0,-.064]],blue);
    }
    disc(honk,18.99,3.061,-3.548,.103,sky);oval(honk,18.99,2.386,-3.897,.694,.33,cherry);
    oval(honk,18.99,2.39,-3.851,.602,.295,green);label(honk,'Honk Honkers',18.99,2.392,-3.806,1.037,.201,amber,'bold Georgia');
    const entry=west;
    portal(entry,22.33,1.388,'#c098cd',vanilla);
    box(entry,20.564,3.012,-5.19,.823,6.014,1.348,lilac);
    plate(entry,22.33,6.345,-4.398,[[-1.394,-.041],[-1.329,.285],[-.872,.442],[.175,.407],[1.256,.219],[1.394,-.063]],lilac,.99);
    box(entry,22.063,1.435,-5.097,3.163,2.87,1.433,berry);
    for(const [z,r,c] of [[-4.21,1.209,'#ffbfd2'],[-4.005,1.057,lemon],[-3.969,.881,'#66314b'],[-3.921,.759,'#ff9950']]){
      dome(entry,22.439,0,z,r,1.641+r,c,.264);
    }
    for(const d of side)line(entry,22.439+d*.492,.064,22.439+d*.647,1.966,-3.875,.039,wine);
    glow(entry,22.437,1.374,-3.84,2.265,peach,.56);
    pool(entry,22.487,.018,-3.185,2.623,1.368,'#f79346',.43);
    oval(entry,22.467,2.642,-3.791,.636,.349,lemon);
    label(entry,'SNEETCHES',22.467,2.754,-3.731,1.057,.228,wine,'bold Georgia');
    label(entry,'IN',22.467,2.531,-3.716,.593,.342,cherry,'italic Georgia');
    plate(entry,20.072,0,-3.58,[[-.271,0],[-.206,.476],[-.187,2.011],[-.024,2.958],[.264,3.467],[.664,3.692],[1.102,3.631],[1.27,3.469],[1.02,3.422],[.931,3.246],[1.246,2.844],[.887,2.982],[.632,2.747],[.487,2.041],[.456,.612],[.603,0]],crimson,.886);
    for(let i=0;i<4;i++)jewel(entry,21.167+.122*i,3.336-.075*i,-3.541,.082,i%2?green:pine,5,.493);
    ribbon(entry,[[21.302,3.506],[21.097,3.391],[21.096,3.182],[21.319,2.885]],-3.543,.039,wine);
    for(const [a,b,X,Y] of [[20.009,.411,20.247,.826],[20.406,1.232,20.873,1.467],[20.54,2.105,20.973,1.799],[20.873,1.467,21.238,2.94]]){
      disc(entry,a,b,-3.523,.134,lemon);ribbon(entry,[[a,b],[X-.094,(Y+b)*.517],[X,Y]],-3.439,.058,mint);disc(entry,X,Y,-3.366,.079,lemon);
    }
    jewel(entry,20.247,2.838,-3.528,.256,indigo,8,.591);disc(entry,20.247,2.838,-3.484,.112,lemon);disc(entry,20.247,2.838,-3.441,.064,indigo);
    jewel(entry,20.573,3.406,-3.49,.144,lemon,5,.478);
    line(entry,21.174,3.351,21.384,3.549,-3.494,.025,lemon);
    const vane=group(entry,21.429,3.537,-3.472);vane.rotation.z=-.271;label(vane,'OUT',0,0,.021,.482,.217,ink,'bold Georgia',lemon);
    const sign=group(entry,20.872,0,-3.097);
    sign.scale.x=.94;
    plate(sign,0,.05,0,[[-.618,0],[-.523,.271],[-.28,1.187],[.327,1.211],[.465,.741],[.57,.608],[.631,.15],[.566,0]],crimson,.464);
    for(let y of [.102,1.225]){box(sign,0,y,.052,y<1?1.434:1.054,.161,.22,lemon);trim(sign,0,y+.049,.182,y<1?1.308:.956,9,red,.028)}
    plate(sign,0,1.246,.071,[[-.094,0],[-.253,.444],[.281,.491],[.114,0]],coral);
    for(const [z,r,c] of [[.062,.267,lemon],[.114,.196,green],[.167,.128,blue],[.21,.053,cream]])disc(sign,-.091,.773,z,r,c,8);
    box(sign,0,2.145,-.113,.112,.996,.194,bronze);
    const fascia=group(sign,-.007,2.594,.132);fascia.rotation.z=-.093;
    plate(fascia,0,0,.023,[[-.966,.296],[-.983,.416],[-.829,.399],[-.391,.49],[.422,.441],[.932,.364],[.921,.036],[1.023,-.404],[.411,-.349],[-.216,-.38],[-.864,-.462],[-.836,-.193]],berry,.214);
    label(fascia,'The High in the Sky',0,.259,.072,1.765,.232,amber,'bold Georgia');
    label(fascia,'Seuss Trolley',0,.031,.079,1.624,.264,bulb,'bold Georgia');label(fascia,'Train Ride!',.124,-.211,.081,1.39,.261,bulb,'bold Georgia');
    const inset=group(sign,0,1.923,.131);inset.rotation.z=.215;
    box(inset,0,0,0,1.09,.364,.162,grape);for(let d of side)jewel(inset,d*.578,0,.129,.138,amber,5,.47);
    loop(3,j=>{let u=(j-1)*.305;box(inset,u,-.045,.11,.251,.112,.045,[peach,'!#8cf894',ice][j]);trim(inset,u,.057,.121,.231,4,bulb,.039)});
    const books=east;
    portal(books,25.12,1.401,'#da83a5',vanilla);
    box(books,25.072,1.426,-5.236,2.719,2.854,1.542,'#f4b274');
    for(let i=0;i<4;i++)cyl(books,25.164,6.454+i*.184,-4.957,.472-.098*i,.473-.087*i,.247,i%2?pink:coral,12);
    jewel(books,25.17,7.288,-4.698,.232,lemon,5,.586);
    pane(books,25.47,0,-4.18,1.437,2.252,cream,amber);
    for(const d of side)box(books,25.473+d*.649,.786,-4.012,.285,1.572,.14,lemon).rotation.y=d*.895;
    box(books,25.487,.777,-3.893,.942,.101,.359,cream);
    loop(8,j=>box(books,25.085+.113*j,.97,-3.831,.096,.315+.071*sin(j*7),.141,[rose,blue,green,gold][j%4]));
    glow(books,25.48,1.28,-3.795,2.408,peach,.46);
    plate(books,25.47,2.517,-3.94,[[-.729,.258],[.699,.251],[.596,-.259],[-.647,-.194]],paper,.194);
    label(books,'All the Books',25.49,2.596,-3.896,1.21,.207,green,'bold Georgia');label(books,'You Can Read',25.49,2.419,-3.892,1.091,.191,berry,'bold Georgia');
    const wait=group(books,23.992,0,-3.422);
    cyl(wait,0,.982,0,.053,.149,1.964,cream,8);box(wait,0,1.039,.069,.743,1.221,.217,coral);
    box(wait,0,1.029,.21,.622,1.067,.092,wine);label(wait,'WARNING!',0,1.46,.284,.551,.139,bulb,'bold Georgia');
    loop(8,j=>box(wait,0,1.293-.096*j,.276,j%2?.422:.536,j%3?.022:.043,.026,j%3?cream:gold));
    oval(wait,0,1.936,.118,.406,.301,indigo);label(wait,'WAIT TIME',0,2.072,.157,.535,.122,paper);label(wait,'075',0,1.94,.157,.453,.191,amber);label(wait,'MINUTES',0,1.794,.158,.441,.116,paper);
    const cane=Array.from({length:15},(_,i)=>{
      const a=PI*i/14;
      return [24.648-.217*cos(a),1.138+.27*sin(a)];
    });
    ribbon(books,[[24.431,.136],...cane],-3.962,.084,crimson);
    for(let i=0;i<5;i++)line(books,24.431,.214+.207*i,24.431,.31+.207*i,-3.962,.091,paper);
    for(let i=1;i<14;i+=4)ribbon(books,cane.slice(i,i+3),-3.956,.091,paper);
    const accordion=east;
    box(accordion,27.417,1.538,-4.916,1.934,3.076,1.347,'#eda388');
    pane(accordion,27.482,.336,-4.039,1.46,2.018,wine,amber);lamp(accordion,28.199,2.284,-3.913);
    plate(accordion,26.897,0,-4.147,[[-.383,2.968],[-.391,6.227],[-.239,6.272],[.509,6.037],[.606,5.554],[.552,3.087],[.274,2.928]],crimson,1.663);
    print(accordion,26.927,4.864,-4.061,1.046,1.258,(ctx,W,H)=>{
      ctx.scale(W,H);ctx.lineCap='round';
      for(let j=0;j<3;j++){ctx.beginPath();loop(165,i=>{let a=.126*i,r=.004+.00256*i;ctx.lineTo(.47+r*cos(a),.501+r*sin(a)*.85)});
        ctx.lineWidth=[.107,.071,.073][j];ctx.strokeStyle=[wine,'#fffad4',pine][j];if(j===2)ctx.setLineDash([.019,.099]);ctx.stroke()}
    },224);
    for(let i=0;i<6;i++){
      let x=27.47+.19*i,h=5.566-.25*i,z=-4.258+.121*sin(i*4);
      plate(accordion,x,0,z,[[-.117,3.147],[-.174,h],[.138,h+.052],[.121,3.04]],i%2?cherry:crimson,.914);
      line(accordion,x-.108,3.137,x-.157,h,z+.039,.045,powder);
    }
    plate(accordion,27.891,3.096,-3.934,[[-.438,.018],[-.392,.434],[-.286,.604],[.263,.671],[.429,.446],[.316,.036],[.191,-.086],[-.307,-.089]],coral,.262);
    oval(accordion,27.931,3.414,-3.889,.328,.251,wine);
    ribbon(accordion,[[27.761,3.718],[27.677,4.182],[27.764,4.356],[28.028,4.406],[28.139,4.207],[28.098,3.721]],-3.821,.064,'#aff06b');
    ribbon(accordion,[[27.676,4.199],[27.757,4.348],[28.015,4.391],[28.128,4.235]],-3.819,.112,crimson);
    for(const x of [26.536,28.337]){loop(12,i=>box(accordion,x+.051*sin(i*4),1.415+i*.14,-3.921+.006*(i%2),.39,.118,.19,[vanilla,sky,pink][i%3]).rotation.z=.149*cos(i*3));festoon(accordion,x-.176,3.139,-3.754,.367,1.563,19,[ice,bulb])}
    const shop=east;
    box(shop,29.98,1.543,-5.131,3.145,3.086,1.373,coral);
    dome(shop,30.54,2.93,-4.307,.882,1.183,pink,.745);
    for(let i=0;i<6;i++)box(shop,30.54,3.136+.089*i,-4.25,.791-i*.065,.057,.093,wine);
    for(let x of [29.293,30.692])pane(shop,x,.59,-4.253,1.361,1.703,cream,amber);
    box(shop,29.968,.621,-4.087,2.901,.152,.408,vanilla);lamp(shop,28.622,2.18,-4.112);lamp(shop,31.371,2.18,-4.112);
    loop(11,i=>{let x=28.541+.286*i,c=i%2?lemon:sky;box(shop,x,2.712,-3.868,.284,.097,1.468,c).rotation.x=.216;oval(shop,x,2.562,-3.12,.143,.137,c)});
    for(const x of [28.641,31.291]){cyl(shop,x,1.269,-3.263,.065,.092,2.535,blue);loop(17,i=>{let x1=x+.091*sin(1.237*i);disc(shop,x1,.157+.14*i,-3.128,.104,pine,9);disc(shop,x1,.157+.14*i,-3.086,.031,i%4?lilacBulb:amber,8)})}
    for(let j=0;j<2;j++)festoon(shop,28.64+j*1.326,2.693,-3.075,1.326,.263,13);
    box(shop,29.963,2.644,-2.999,2.254,.314,.055,vanilla);
    label(shop,'HOP ON POP',29.963,2.644,-2.946,2.146,.31,grape,'bold Georgia');
    pool(shop,29.896,.021,-3.296,3.727,1.725,'#f79846',.412);
    for(const x of [29.293,30.692]){
      box(shop,x,1.005,-3.99,.998,.052,.186,cream);
      for(let i=0;i<5;i++)cyl(shop,x+.178*(i-2),1.103,-3.937,.065,.042,.146,i%2?berry:paper,7);
    }
    function sundae(g,x,y,z,r){
      cyl(g,x,y,z,.802*r,.178*r,1.656*r,gold,9);
      for(let j=-2;j<=2;j++)line(g,x+.097*j*r,y-.671*r,x+.327*j*r,y+.781*r,z+.604*r,.031*r,bronze);
      for(const [dy,s,c] of [[1.988,.717,'#56d296'],[1.271,1,rose]]){
        oval(g,x,y+dy*r,z+(.45-.07*dy)*r,r*s,r*s*.91,c,16);
        loop(8,i=>{let a=PI*(i+.25)/7.5;disc(g,x+s*r*.86*cos(a),y+dy*r-s*r*.72*sin(a),z+(.521-.07*dy)*r+.025*(i%2),.258*r*s,c,11)});
      }
      disc(g,x+.131*r,y+2.693*r,z+.534*r,.169*r,cherry);line(g,x+.127*r,y+2.78*r,x+.234*r,y+3.064*r,z+.527*r,.022*r,brown);
    }
    sundae(shop,29.113,3.813,-5.046,1.073);sundae(shop,30.54,4.209,-4.691,.328);sundae(shop,31.221,3.713,-4.694,.279);
    const bridge=east;
    plate(bridge,32.436,0,-4.68,[[-.986,0],[-.781,3.16],[-1.009,5.044],[-.892,5.779],[-.624,6.277],[-.136,6.624],[.451,6.575],[.835,6.142],[1.021,5.529],[.959,0],[.654,0],[.717,5.365],[.542,5.937],[.277,6.212],[-.083,6.272],[-.411,6.139],[-.665,5.791],[-.751,5.193],[-.464,3.074],[-.532,0]],lilac,.375);
    plate(bridge,32.42,0,-4.368,[[-1.048,0],[-.874,2.769],[-.557,3.461],[.241,3.893],[.853,3.061],[1.052,0],[.592,0],[.524,2.576],[.274,3.074],[-.103,3.145],[-.384,2.966],[-.583,2.392],[-.634,0]],sky,.384);
    ribbon(bridge,[[31.766,.042],[31.886,2.453],[32.058,2.952],[32.295,3.094],[32.553,3.039]],-4.316,.088,lemon);
    for(let i=0;i<9;i++)beam(bridge,31.709+.016*i,.326*i,-4.119,31.725+.016*i,.326*(i+1),-4.119,.158,i%2?red:pink,9);
    function viaduct(viaduct,x1,x2,r,front,start,speed,paint){
      const turn=r*PI/2,straight=x2-x1-2*r,len=2*turn+straight;
      const point=s=>{
        let t=s>len/2?len-s:s,a=clamp(t/turn)*PI/2;
        const dx=r*(1-cos(a))+max(0,t-turn),z=front-r*(1-sin(a))+min(0,t);
        return {x:s>len/2?x2-dx:x1+dx,z,yaw:(s>len/2?1:-1)*(PI/2-a)};
      };
      const n=Math.ceil((len+4.8)/.224),step=(len+4.8)/n;
      loop(n,i=>{
        let s=step*(i+.5)-2.4,{x,z,yaw}=point(s),p=spin(viaduct,x,0,z,yaw);
        box(p,0,3.836,0,step+.018,.252,.173,paint);
        box(p,0,3.979,0,step+.008,.049,.294,paint);
        box(p,0,4.056,0,.053,.097,.588,paint);
        for(let d of side){
          const a=point(s-step*.5),b=point(s+step*.5),u=.231*d;
          beam(viaduct,a.x+u*sin(a.yaw),4.113,a.z+u*cos(a.yaw),b.x+u*sin(b.yaw),4.113,b.z+u*cos(b.yaw),.037,powder,7);
        }
      });
      if(x1>23){
        const post=group(viaduct,28.237,0,front);
        cyl(post,0,.951,0,.152,.19,1.902,lagoonBlue);cyl(post,0,2.791,0,.152,.153,1.882,powder);
        for(let d of side)ribbon(post,[[0,3.076],[d*.152,3.374],[d*.421,3.571],[d*.972,3.707]],0,.052,powder);
        for(let y of [1.759,2.844,3.623])cyl(post,0,y,0,.199,.197,.086,y>3?lagoonBlue:pine);
        for(let i=0;i<8;i++)disc(post,.164*cos(i*.77),1.769+.056*sin(i*.77),.181+.017*(i%2),.036,i%2?gold:cream);
        line(post,.077,2.563,.268,2.447,.173,.051,bronze);lamp(post,.267,2.524,.197,.144);
        dome(viaduct,x2,0,-6.814,.996,5.944,sky,.459);
        dome(viaduct,x2,.156,-6.719,.824,5.507,indigo,.152);
        dome(viaduct,x2,.191,-6.647,.711,5.262,ink,.119);
      }
      const colors=[['#169b92','#93e297'],[crimson,lemon],[aqua,powder],[gold,cream],[green,mint],[rose,lemon]];
      colors.forEach(([c,b],j)=>{
        const car=group(viaduct,x1,4.145,front-r-1);
        car.scale.x=.938;
        box(car,0,.195,0,.952,.082,.509,ink);box(car,0,.307,0,.869,.132,.486,c);
        for(let d of side){
          for(let e of side){
            let w=spin(car,d*.271,0,0,e<0?PI:0);
            disc(w,0,.116,.263,.101,ink,13);disc(w,0,.116,.283,.068,grape,9);disc(w,0,.116,.308,.028,cream,7);
            beam(car,d*.431,.341,e*.235,d*.423,1.031,e*.251,.018,indigo);
          }
          const sideWall=spin(car,0,0,0,d<0?PI:0);
          plate(sideWall,0,0,.294,[[-.448,.484],[-.411,.244],[-.213,.199],[.091,.193],[.413,.252],[.454,.479],[.281,.414],[0,.394],[-.322,.432]],c,.071);
          plate(sideWall,0,0,.271,[[-.454,.316],[-.451,.623],[-.378,.628],[-.332,.482],[-.234,.454],[-.111,.493],[-.079,.619],[.081,.612],[.126,.476],[.216,.448],[.335,.476],[.387,.616],[.456,.631],[.45,.354]],b,.074);
          jewel(sideWall,.014,.321,.334,.128,j%2?paper:lemon,5,.489,.275);
          for(let i of [-2,-1,1,2])disc(sideWall,i*.173,.258+.016*i*i,.331,.031,i%2?amber:bulb,8);
          for(let i=0;i<6;i++)disc(sideWall,-.396+.069*cos(i*PI/3),.519+.063*sin(i*PI/3),.31+.006*i,.044,vanilla,8);
          const p=group(car,d*.227,0,.061);
          box(p,-.056,.533,0,.087,.246,.371,indigo);box(p,.014,.591,.067,.163,.197,.204,[pine,red,grape][(j+d+1)%3]);
          disc(p,.03,.743,.152,.077,'#efa06f',11);oval(p,.008,.79,.17,.078,.055,j%2?brown:ink);
        }
        for(let i=-4;i<=4;i++){
          const tilt=-i*.061;
          box(car,.107*i,1.054-.00322*i*i,0,.111,.045,.625,i%2?vanilla:c).rotation.z=tilt;
        }
        const lamp=glow(car,0,.319,.335,.531,amber,.299);
        const shade=new T.Color('#311d4b');
        let lastLight=1;
        animate(car,(age,t,q)=>{
          const s=(t-start)*speed-1.117*j;
          const depth=min(s,len-s);
          car.visible=q>=1&&depth>-3.48;
          if(!car.visible)return;
          const p=point(s);car.position.set(p.x,4.145,p.z);car.rotation.y=p.yaw;
          const light=smooth(-2.27,-.43,depth);
          if(lastLight===light)return;
          lastLight=light;
          lamp.material.opacity=.299*light;
          for(const part of car.children)if(part.isMesh){
            const colors=part.geometry.getAttribute('color');
            const day=part.userData.day??=colors.array.slice();
            if(light===1)colors.array.set(day);
            else for(let i=0;i<day.length;i+=3){
              colors.array[i]=shade.r+(day[i]-shade.r)*light;
              colors.array[i+1]=shade.g+(day[i+1]-shade.g)*light;
              colors.array[i+2]=shade.b+(day[i+2]-shade.b)*light
            }
            colors.needsUpdate=true
          }
        });
      });
    }
    viaduct(west,18.99,22.33,1.613,-2.486,12.794,2.269,'#7060ae');
    viaduct(east,25.12,32.42,1.844,-2.414,17.417,2.156,lagoonBlue);
  }


  site=grotto;
  {
    const main=fold(45.95,-7.525,30.207,1.64);
    const water=print(main,0,3.64,0,13.42,7.28,(c,w,h)=>{
      let blue=c.createLinearGradient(0,0,0,h);
      blue.addColorStop(0,'#1794ae');blue.addColorStop(.44,'#164274');blue.addColorStop(1,'#18204d');
      c.fillStyle=blue;c.fillRect(0,0,w,h);
      loop(18,i=>{
        let x=w*rnd(6*i+1),dx=-.31*h-.35*h*rnd(i*9+2);
        c.fillStyle=i%2?'#66f3ff16':'#7eddfc0c';c.beginPath();c.moveTo(x,0);c.lineTo(x+.052*w,0);
        c.lineTo(x+dx+.123*w,h);c.lineTo(x+dx,h);c.fill();
      });
      loop(205,i=>{
        let x=w*rnd(i+141),y=h*rnd(12*i+21);
        c.beginPath();c.arc(x,y,1+3*rnd(i),0,TAU);c.fillStyle='#8ec7fd9e';c.fill();
      });
    },1080,true);
    water.material.fog=false;
    const wall=[[-7.064,0],[-7.057,7.739],[-5.243,7.439],[-3.026,7.703],[-1.491,7.632],[.963,7.932],[3.413,7.613],[6.839,7.761],[7.075,0],[5.433,0]];
    loop(23,i=>{
      let a=i*PI/22,d=.095*sin(8.151*i);
      wall.push([(5.751+d)*cos(a),.164+(6.462+d)*sin(a)]);
    });
    wall.push([-5.88,0]);
    poly(main,wall,1.873,indigo,.168);
    const arch=fold(45.858,-3.078,28.421,1.584);
    arch.userData.sweep=1.49;
    for(let d of side) {
      box(main,6.803*d,3.686,.861,.116,7.372,1.776,indigo);
      const coral=spin(arch,d*5.72,0,0,-d*.21);
      for(let i=0;i<7;i++) {
        let a=PI*i/13.6,x=-d*5.796*(1-cos(a)),y=.237+6.61*sin(a);
        let p=group(coral,x,y,-.724+i*.071);
        p.rotation.z=d*a;
        plate(p,0,0,.084,[[-.858,-.97],[-.944,.189],[-.52,1.193],[.38,1.346],[.9,.742],[.813,-.881],[.22,-1.112]],['#8e516e','#774d7a','#795884'][i%3],1.147);
        plate(p,0,0,.137,[[-.857,-.943],[-.933,.192],[-.521,1.165],[.356,1.324],[-.182,.191]],['#b27076','#735dad','#9977a5'][i%3]);
        plate(p,0,0,.148,[[.069,-.738],[.429,.497],[.886,.701],[.797,-.903]],'#564480');
      }
      jewel(coral,-d*.476,2.21,-.134,.654,rose,5,.463,d*.532);
      jewel(coral,-d*.476,2.21,-.09,.373,amber,5,.389,d*.532);
      glow(coral,0,1.298,.131,2.57,'#ff768d',.321);
    }
    const fronds=(g,x,z,h,c)=>{
      const p=group(g,x,.061,z);p.scale.y=h;
      for(let d of [-1,0,1]) {
        let a=group(p,d*.16,0,d*.043);a.rotation.z=-d*.175;
        plate(a,0,0,.052,[[-.136,0],[-.176,.35],[-.055,.583],[-.131,.826],[-.016,1],[.02,.869],[.155,.614],[.055,.382],[.189,.006]],c);
        line(a,0,.018,-.028,.64,.078,.01,mint);
      }
      animate(p,age=>{p.rotation.z=.076*sin(age*1.75+x)});
    };
    for (let j=0;j<22;j++) {
      let u=-5.592+j*.536;
      fronds(main,u,1.224+.146*(j%3),.662+rnd(j+142)*1.574,[aqua,green,mint,rose][j%4]);
      oval(main,u,.196,1.638+.024*(j%3),.564,.263,[indigo,violet,lilac][j%3],7);
    }
    for (let i=0;i<13;i++) {
      let g=group(main,-5.631+i*.932,0,.164);
      loop(4,j=>{
        let x=.163*sin(1.832*j),y=.42*j,r=.07+.071*rnd(j*i+7);
        disc(g,x,y,.024,r,ice,12);disc(g,x,y,.059,r*.839,'#1d6d96',12);
        disc(g,x-r*.38,y+r*.44,.094,r*.247,bulb,7);
      });
      animate(g,age=>{
        let u=(age*.176+i*.228)%1;
        g.position.y=.46+4.167*u;g.position.x=-5.631+i*.932+.14*sin(3.14*age+4*i);
        g.scale.setScalar(smooth(0,.16,u)*(1-smooth(.729,1,u))+.003);
      });
    }
    function fish(g,j) {
      const color=[amber,'!#ff6079',ice,'!#ea8afa'][j%4];
      const q=group(g);
      oval(q,0,0,0,.373,.214,color,10);
      plate(q,0,0,.031,[[-.298,0],[-.513,.211],[-.566,-.156]],color);
      plate(q,0,0,.045,[[-.227,.016],[.044,.067],[.096,-.013],[-.084,-.099]],paper);
      plate(q,0,0,.043,[[-.198,.168],[.017,.283],[.153,.167]],rose);
      for(let d of side){
        disc(q,.212,.039,.072*d,.063,ink,8);disc(q,.234,.062,.118*d,.024,bulb,6);
      }
      return q;
    }
    loop(3,j=>{
      let g=group(main);
      loop(5,i=>{
        let p=fish(g,i+j);
        p.position.set(-.886*i,.293*(i%2)-.114*i,.021*i);
        p.scale.setScalar(1-.097*i);
      });
      animate(g,age=>{
        const dir=j%2?-1:1;
        let a=(.148*age+.31*j)%1;
        g.position.set(dir*(-5.16+10.513*a),3.032+.835*j+.626*sin(4.39*a+j),.441+.286*j);
        g.rotation.z=.126*dir*cos(age*4.2+j);
        const scale=.001+smooth(0,.24,a)*(1-smooth(.834,1,a));
        g.scale.set(dir*scale,scale,scale);
      });
    });
    function shell(i) {
      const q=group(grotto);
      for(let j=-4;j<=4;j++){
        let f=group(q,0,.104,-.266-.063*abs(j)+.006*j); f.rotation.z=.294*j;
        let h=1.631-.099*abs(j);
        oval(f,0,h*.5,0,.273,h*.529,i?pink:cream,12);
        oval(f,0,h*.476,.042,.147,h*.498,i?rose:peach,12);
      }
      oval(q,0,.378,-.144,.941,.436,wine);
      plate(q,0,0,.438,[[-1.058,.541],[-.797,.07],[-.491,-.019],[.578,-.019],[.84,.131],[1.062,.526],[0,.287]],i?pink:cream,.539);
      for(let j=-4;j<=4;j++)line(q,.118*j,.008,.232*j,.259+abs(j)*.049,.476,.034,i?rose:'#dd8165');
      for(const d of side)line(q,.78*d,.39,.78*d,.796,.548,.041,'#362737');
      line(q,-.78,.796,.78,.796,.548,.041,'#362737');
      animate(q,(_,t)=>{
        const a=(.097*(t-31)+.511*i+3)%1;
        const x=41.467+8.868*a;
        q.position.set(x,.371+.095*sin(a*TAU*2),-1.876-.572*cos(a*TAU));
        q.rotation.y=-.284*sin(a*TAU);
        q.scale.setScalar(.001+smooth(0,.155,a)*(1-smooth(.874,1,a))*smooth(33,33.919,t));
        q.visible=t>33&&t<50;
      });
    }
    shell(0);shell(1);
    const track=fold(45.915,-2.206,29.985,.952);
    let prev;
    loop(27,i=>{
      let a=i/26, v=[-4.472+8.868*a,.333+.095*sin(a*TAU*2),.33-.572*cos(a*TAU)];
      if(prev)beam(track,...prev,...v,.072,ice,6);
      if(i%2===1)cyl(track,v[0],v[1]/2,v[2],.065,.12,v[1],indigo,6);
      prev=v;
    });
    for(let i of [-1,1]){
      fronds(track,4.493*i,.79,1.66,aqua);
      fronds(track,4.172*i,.997,1.198,rose);
      pool(grotto,45.68+2.941*i,.013,-1.46,9.81,8.82,'#00a9ef',.467);
      glow(main,i*2.583,3.81,1.796,6.92,'#38d9fc',.272);
    }
  }


  site=studios;
  {
    const bridge=fold(60.129,-4.501,38.816,1.929);
    bridge.scale.x=.88;
    const colors=[red,green,blue,rose,gold];
    function block(g,x,y,z,s,c,letter) {
      box(g,x,y+s/2,z,s,s,s,c);
      box(g,x,y+s/2,z+s*.503,s*.819,s*.819,.056,cream);
      box(g,x,y+s/2,z+s*.532,s*.716,s*.716,.052,c);
      label(g,letter,x,y+s*.508,z+s*.581,.612*s,.617*s,bulb,'bold Georgia');
    }
    for (let i=0;i<14;i++) {
      let s=.685+rnd(i)*.504;
      let g=fold(52.969+.976*i,-7.341-.54*sin(i),39.362+i*.376);
      for(let j=0;j<2+(i%3);j++) {
        let q=spin(g,0,s*j,0,.126*cos(i+j));
        const card=colors[(j+i)%5];
        box(q,0,.5*s,0,.854,s,.892,card);
        box(q,0,.106*s,.451,.807,.063*s,.022,[wine,pine,indigo,red,bronze][(j+i)%5]);
        plate(q,0,s,.462,[[-.423,-.019],[-.219,-.019],[-.423,-.236]],[rose,mint,sky,pink,cream][(j+i)%5],.022);
        side.forEach(d=>cyl(q,.236*d,s,0,.171,.171,.128,card,8));
      }
    }
    const span=5.872;
    for(let d of side) {
      const x=span*d;
      box(bridge,x,2.353,-1.437,.209,4.704,.237,bronze);
      disc(bridge,x,4.699,-1.27,.601,red,12);
      disc(bridge,x,4.699,-1.211,.36,amber,12);
      box(bridge,x,4.699,-1.149,.357,.05,.074,bronze);
      box(bridge,x,4.699,-1.136,.05,.357,.074,bronze);
    }
    const string=group(bridge,0,0,-1.39);
    function cord(a){return [span*(2*a-1),4.694+1.807*(a-.5)**2*4-1.795,0]}
    let old;
    loop(23,i=>{
      let v=cord(i/22);
      if(old)beam(string,...old,...v,.019,green,5);
      old=v;
      if(i%2===1) {
        cyl(string,v[0],v[1]-.092,0,.07,.077,.168,pine,6);
        oval(string,v[0],v[1]-.289,0,.131,.207,[amber,ice,sugar,peach][(i>>1)%4],10);
        glow(string,v[0],v[1]-.295,.095,.85,[amber,ice,sugar,peach][(i>>1)%4],.59);
      }
    });
    function track(u) {
      return new T.Vector3(-7.314+14.586*u,2.994+1.544*cos(u*TAU*1.211+.02)+.756*sin(u*PI),.587+.59*sin(u*TAU-.07));
    }
    const distances=[0],nodes=[track(0)];
    for(let i=1;i<=144;i++){
      let v=track(i/144);distances.push(distances[i-1]+v.distanceTo(nodes[i-1]));nodes.push(v);
    }
    const total=distances.at(-1);
    function point(s) {
      let a=0,b=144;
      while(b-a>1){let i=(a+b)>>1;if(distances[i]<s)a=i;else b=i}
      return nodes[a].clone().lerp(nodes[b],(s-distances[a])/(distances[b]-distances[a]));
    }
    const move=[0];
    for(let j=1;j<nodes.length;j++)move[j]=move[j-1]+(distances[j]-distances[j-1])/sqrt(max(2.25,3.61+4.29*(5.61-nodes[j].y)));
    function along(t) {
      let a=0,b=144;
      while(b-a>1){let i=(a+b)>>1;if(move[i]<t)a=i;else b=i}
      return distances[a]+(distances[b]-distances[a])*(t-move[a])/(move[b]-move[a]);
    }
    for(let i=0;i<=48;i++) {
      let a=track(i/48);
      if(i>0) {
        let prev=track((i-1)/48);
        side.forEach(d=>beam(bridge,a.x,a.y,a.z+d*.262,prev.x,prev.y,prev.z+d*.262,.078,'#fa3933',7));
      }
      beam(bridge,a.x,a.y-.051,a.z-.416,a.x,a.y-.051,a.z+.414,.056,gold,5);
      if(i%4===0){
        let feet=max(.244,a.y*.193);
        for(let d of side)beam(bridge,a.x+d*feet,.037,a.z-.257,a.x,a.y-.143,a.z-.15,.079,'#e68c23',7);
        cyl(bridge,a.x,a.y/2,a.z,.081,.109,a.y-.092,bronze,8);
        disc(bridge,a.x,a.y-.12,a.z+.49,.093,amber,7);
      }
    }
    const cars=[];
    for (let i=0;i<6;i++) {
      let car=group(bridge);
      cars.push(car);
      plate(car,0,0,.381,[[-.382,.114],[-.528,.698],[-.339,.718],[-.171,.438],[.168,.438],[.365,.692],[.481,.469],[.369,.141]],i%2?'#ed832f':gold,.779);
      box(car,0,.398,0,.696,.177,.847,red);
      box(car,-.364,.612,0,.187,.503,.694,'#ffb331').rotation.z=.178;
      side.forEach(d=>{
        disc(car,d*.261,.15,.43,.136,ink,9);disc(car,d*.261,.15,.479,.065,bulb,7);
      });
      jewel(car,0,.391,.532,.118,bulb,5);
      animate(car,(age,t)=>{
        let elapsed=(t-40.743+23.829)%7.943,s=along(elapsed)-i*1.222;
        let pos=point(s),tan=point(s+.058).sub(point(s-.058));
        car.position.copy(pos);
        car.rotation.set(0,-atan2(tan.z,tan.x),atan2(tan.y,Math.hypot(tan.x,tan.z)),'YXZ');
        car.visible=s>-.136&&s<total+.174&&age>0;
        car.scale.setScalar(max(.002,smooth(-.136,.725,s)*(1-smooth(total-.542,total+.174,s))));
      });
    }
    const axis=new T.Vector3(1,0,0);
    for(let i=1;i<cars.length;i++){
      const spring=group(bridge),a=cars[i-1],b=cars[i];
      const pa=new T.Vector3(),pb=new T.Vector3();
      let old;
      loop(22,m=>{
        const ang=m*TAU/7,v=[m/21,.226*sin(ang),.226*cos(ang)];
        if(old)beam(spring,...old,...v,.029,paper,5);
        old=v;
      });
      animate(spring,()=>{
        const q=min(a.scale.x,b.scale.x);
        spring.visible=a.visible&&b.visible&&q>.014;
        if(!spring.visible)return;
        pa.set(-.413,.441,0).multiplyScalar(a.scale.x).applyQuaternion(a.quaternion).add(a.position);
        pb.set(.357,.441,0).multiplyScalar(b.scale.x).applyQuaternion(b.quaternion).add(b.position);
        if(a.scale.x<b.scale.x)pa.lerp(pb,1-q);else pb.lerp(pa,1-q);
        spring.position.copy(pb);
        const delta=pa.sub(pb);
        spring.scale.set(delta.length(),q,q);
        spring.quaternion.setFromUnitVectors(axis,delta.normalize());
      });
    }
    const toys=fold(55.36,-1.64,38.477,1.217);
    disc(toys,0,1.954,0,1.176,red,36);
    disc(toys,0,1.954,.058,1.102,'#ffca3a',36);
    label(toys,'TOY',0,2.335,.107,1.44,.646,blue,'900 Arial');
    label(toys,'STORY',0,1.73,.114,1.782,.484,amber,'900 Arial',red);
    for(let i=0;i<4;i++) {
      let s=1.045,g=spin(toys,i*1.082-1.623,.023,.088*sin(i),.044*cos(i));
      block(g,0,0,0,s,[blue,green,wine,red][i],'LAND'[i]);
    }
    for(let d of side) {
      let arch=spin(bridge,d*4.25,0,.156,d*.654);
      let prev;
      for(let j=0;j<17;j++){
        let a=PI*j/16,v=[1.412*cos(a),.29+1.391*sin(a),0];
        if(prev)beam(arch,...prev,...v,.139,red,7);
        disc(arch,v[0],v[1],.163,.089,j%2?bulb:amber,8);prev=v;
      }
    }
    pool(studios,59.433,.014,-1.906,11.2,6.44,'#ff8242',.265);
  }


  site=lagoon;
  {
    const start=67,back=-4.33,front=2.873;
    const water=print(lagoon,86,-.319,-.721,38,7.269,(c,w,h)=>{
      let g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#35689c');g.addColorStop(.37,'#183872');
      g.addColorStop(.77,'#256997');g.addColorStop(1,'#234474');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      const colors=['#ffca87','#53cfe5','#fab7d7','#cc66bf','#849df9','#fede9e','#57b5cb'];
      loop(1550,i=>{
        let a=rnd(i-33),x=rnd(i*7+8)*w,y=h*(1-a*a);
        c.fillStyle=colors[Math.floor(7*rnd(33*Math.floor(x*.014)+1))]+(i%4?'5c':'92');
        c.fillRect(x,y,2+26*rnd(403*i),.6+3*rnd(13*i));
      });
    },2784,true);
    water.rotation.x=-PI/2;
    for(let d of side){
      const z=d<0?back:front;
      box(lagoon,86,-.235,z,38,.537,.172,ink);
      box(lagoon,86,.007,z,38.024,.077,.208,cream);
      for(let i=0;i<33;i++)box(lagoon,start+.52+i*1.127,-.097,z-.124*d,1.01,.102,.096,i%2?amber:sky);
    }
    loop(15,j=>{
      let p=group(lagoon,68.427+j*2.538,-.302,-2.932+2.179*(j%3));
      let c=[amber,ice,sugar,sky][j%4];
      loop(8,i=>box(p,.568*sin(j*4+i),i*.0017,(i-4)*.346,.235+.719*rnd(i+j*2),.012,.053*rnd(i+35)+.02,c));
      animate(p,(_,t)=>{p.position.x=68.427+j*2.538+.248*sin(t*1.47-j);p.scale.x=.803+.311*sin(t*1.968+j)});
    });
    box(lagoon,67.98,-.114,1.641,2.04,.182,2.803,bronze);
    let pier=group(lagoon,68.916,0,1.641);
    box(pier,0,-.124,0,3.922,.199,2.803,bronze);
    loop(12,i=>box(pier,-1.805+.329*i,-.039,0,.313,.084,2.828,i%2?cream:'#d88b67'));
    for (let x of [-1.751,.248,1.808]) {
      cyl(pier,x,.076,-1.322,.127,.127,.696,bronze,8);
      cyl(pier,x,.356,-1.322,.137,.137,.064,bulb,8);
      cyl(pier,x,.197,-1.322,.136,.136,.068,paper,8);
    }
    const crossing=(t,a,b,c,d)=>smooth(a,b,t)-smooth(c,d,t);
    for(const [x,z,width,extend] of [
      [dock,.31,.607,t=>crossing(t,17.81,18.52,20.19,20.64)],
      [100.3,.94,.525,t=>crossing(t,43.36,44.02,45.13,45.82)]
    ]){
      const plank=group(lagoon,x,.028,z);
      box(plank,0,0,-width*.5,1.061,.049,width,cream);
      animate(plank,(_,local,q,t)=>{plank.scale.z=.003+.997*extend(t)});
    }
    const quay=group(lagoon,102.77,-.047,1.98);
    box(quay,0,-.16,0,4.54,.262,2.14,bronze);
    loop(15,i=>box(quay,-2.148+i*.306,0,0,.297,.089,2.29,i%2?cream:'#d88b67'));
    const gangway=group(lagoon,100.33,-.04,1.79);
    box(gangway,0,-.04,0,1.56,.12,2.01,bronze);
    loop(6,i=>box(gangway,0,0,.78-.31*i,1.64,.064,.289,cream));
    const hull=group(lagoon);
    for(let d of side) {
      let f=group(hull,0,0,.674*d);f.scale.z=d;
      const gate=d>0?group(f):f;
      const panels=d>0?[[f,-2.299,-.574],[gate,-.573,.573],[f,.574,1.815]]:[[f,-2.299,1.815]];
      for(const [part,l,r] of panels){
        plate(part,0,0,.018,[[l<-2?-2.184:l,-.316],
          ...(r>1?[[1.695,-.316],[2.148,-.182],[2.542,.342],[2.529,.454],[1.774,.352]]:[[r,-.316],[r,.352]]),
          [l<-2?-2.241:l,.352]],'#fa9278',.076);
        plate(part,0,0,.051,[[l<-2?-2.19:l,-.128],
          ...(r>1?[[1.792,-.128],[2.166,.009],[2.363,.261],[1.756,.176]]:[[r,-.128],[r,.176]]),
          [l<-2?-2.197:l,.176]],red,.054);
        box(part,(l+r)/2,.34,.03,r-l,.049,.118,gold);
      }
      if(d>0)animate(gate,(_,local,q,t)=>{
        gate.position.y=-.411*(crossing(t,17,17.79,20.65,21.26)+crossing(t,42.57,43.35,45.83,46.57));
      });
      for(let j=-2;j<=2;j++){
        const x=.747*j,wall=j===0?gate:f;
        disc(wall,x,.016,.079,.143,amber,10);disc(wall,x,.016,.111,.112,blue,10);
        jewel(wall,x,.016,.146,.081,bulb,4);
      }
    }
    box(hull,-.183,-.085,0,4.034,.16,1.312,'#89565a');
    box(hull,-2.204,.069,0,.109,.541,1.342,paper);
    box(hull,2.341,.203,0,.125,.486,1.316,paper).rotation.z=-.505;
    box(hull,1.919,.306,0,.977,.132,1.291,cream);
    for(let j of [-1,1]) {
      let x=j*1.137;
      box(hull,x,.141,0,.61,.261,1.312,rose);
      box(hull,x-.303,.439,0,.127,.731,1.24,'#ed7059').rotation.z=.139;
    }
    const wake=group(hull,0,-.317,0);
    loop(26,i=>{
      let d=i%2?1:-1,u=4.774*i/26;
      beam(wake,1.342-u,.021,d*(.643+.165*u),.994-u,.031,d*(.707+.175*u),.012+.021*rnd(i),i%3?mint:ice,5);
    });
    animate(hull,(_,t)=>{
      const b=boat(t);hull.position.set(b.x,b.y-.031,b.z);hull.rotation.y=b.angle;
      wake.position.y=-.27-b.y;wake.position.x=.111*sin(6*t);
      wake.scale.z=.007+smooth(58,59.717,t);
    });
  }

  function smallTower(g,x,w,h,wall,paint,roof) {
    const base=group(g,x,0,.096*sin(x*2.31));
    box(base,0,h/2,-.637,w,h,1.241,wall);
    box(base,0,h-.08,.038,w+.061,.118,.18,cream);
    if(roof===0){
      plate(base,0,h,.148,[[-w*.55,.013],[0,w*1.182],[w*.55,.013]],paint,1.449);
      for(let d of side)line(base,d*.586*w,h,0,h+1.213*w,.163,.037,gold);
    }else if(roof===1) {
      cyl(base,0,h+.675*w,-.532,.011,.766*w,w*1.454,paint,8);
      cyl(base,0,h+1.432*w,-.532,.04,.04,.328,amber,7);
      jewel(base,0,h+1.655*w,-.457,.153,bulb);
    }else{
      disc(base,0,h,.054,w*.477,paint,20);
      jewel(base,0,h,.114,.416*w,cream,8,.51);
    }
    loop(2,j=>{
      let y=h*(j*.33+.133),wh=min(1.361,h*.27);
      dome(base,0,y,.116,w*.302,wh,paint);
      dome(base,0,y+.08,.155,w*.232,wh-.117,wall===paper?cream:bulb);
      if(w>.904)box(base,0,y+.49*wh,.195,.044,wh-.166,.064,paint);
    });
    if(roof===2) {
      plate(base,0,.719*h,.13,[[0,-.23*w],[.206*w,0],[0,.23*w],[-.206*w,0]],paint);
    } else {
      loop(3,i=>disc(base,(i-1)*w*.238,h-.354,.155,.077,paint,8));
    }
  }
  function pinwheel(g,x,y,z,r,c,n=8) {
    let a=group(g,x,y,z);
    loop(n,i=>{
      let p=group(a);p.rotation.z=TAU*i/n;
      oval(p,0,.581*r,.012*(i%2),.184*r,.41*r,i%2?paper:c,10);
      oval(p,0,.72*r,.048,.086*r,.162*r,i%2?c:cream,8);
    });
    disc(a,0,0,.08,r*.263,gold,14);disc(a,0,0,.117,r*.174,bulb,12);
    animate(a,age=>{a.rotation.z=age*(.225+.245*rnd(x))});
  }
  {
    const gate=fold(71.756,-5.117,48.016,1.615);
    let j=0;
    for(let d of side) {
      const towers=fold(71.756+3.952*d,-6.187,47.45+d*1.62,1.334,-.094*d);
      for(let [x,h] of [[-1.442,4.2],[-.114,3.494],[1.242,4.73]]) {
        smallTower(towers,x*d,1.324,h,[pink,paper,sky,cream,mint,paper][j],[rose,sky,blue,aqua,rose,gold][j],j%3);j++;
      }
      for(let i=0;i<3;i++)cyl(gate,d*(1.212+i*.196),2.651,-.35,.064,.054,5.324-i*.526,i%2?gold:cream,7);
      palaceTurret(gate,1.548*d,2.581,-.71,3.331,.347,paper,d===1?aqua:rose);
    }
    const porcelain='#fff9eb',azure='#4195b9',steel='#2c6385';
    box(gate,0,2.93,-.563,2.512,5.86,1.061,porcelain);
    for(const d of side){
      const x=.612*d;
      box(gate,x,1.616,.029,1.194,3.178,.094,steel);
      plate(gate,x,1.64,.12,[[-.581,0],[0,1.533],[.581,0],[0,-1.533]],'#a6deef');
      for(const y of [.124,3.237,5.804])box(gate,x,y,.132,1.222,.08,.086,cream);
      box(gate,x,4.557,.063,1.184,2.43,.095,ink);
      for(let i=0;i<9;i++)box(gate,x+(i-4)*.123,4.51,.15,.033,2.313,.042,azure);
      dome(gate,x,4.593,.174,.524,1.136,wine);
      plate(gate,x,5.878,.142,[[-.604,0],[0,1.17],[.604,0]],d>0?azure:porcelain,.167);
      for(const j of side)loop(11,i=>disc(gate,x+j*.6*i/11,7.04-i*.106,.183,.031,bulb,6));
      box(gate,1.68*d,2.061,-.02,.832,4.101,.58,d>0?steel:sky);
    }
    const clock=group(gate,0,4.365,.327);
    disc(clock,0,0,0,1.162,gold,42);disc(clock,0,0,.061,1.128,porcelain,42);
    loop(30,i=>disc(clock,1.081*sin(i*TAU/30),1.081*cos(i*TAU/30),.098,.028,amber,7));
    for(const d of side){
      const x=d*.389;
      oval(clock,x,.268,.12,.218,.288,cream,18);
      oval(clock,x,.265,.177,.169,.238,porcelain,18);
      disc(clock,x,.262,.216,.073,gold,12);
      line(clock,x-.243,.621,x+.238,.614,.225,.035,bronze);
      loop(7,i=>disc(clock,.637*d+.123*sin(i*TAU/7),-.318+.123*cos(i*TAU/7),.202,.086,cream,8));
      disc(clock,.637*d,-.318,.241,.09,gold);
    }
    plate(clock,0,0,.242,[[-.058,.62],[.061,.62],[.111,-.371],[-.09,-.371]],gold);
    for(let i=-6;i<6;i++)line(clock,.091*i,-.584+.0047*i*i,.091*(i+1),-.584+.0047*(i+1)**2,.287,.023,bronze);
    animate(clock,age=>{clock.rotation.z=.249*sin(age*2.098)});
    for(const [i,txt] of ['2','519','70','4','68'].entries())label(gate,txt,1.68,3.616-i*.771,.334,.785,.791,cream,'Georgia');
    for(let j=0;j<5;j++){
      const wheel=group(gate,-1.679+.156*sin(3*j),.475+j*.745,.351);
      for(let i=0;i<8;i++){const q=group(wheel);q.rotation.z=i*PI/4;box(q,0,.23,0,.098,.162,.063,j%2?gold:azure)}
      disc(wheel,0,0,.037,.218,j%2?cream:steel);disc(wheel,0,0,.084,.071,bulb);
      animate(wheel,u=>{wheel.rotation.z=u*(j%2?-1.11:1.11)});
    }
    const portal=fold(77.437,-4.63,52.513,1.271);
    dome(portal,0,0,.107,2.849,4.667,'#ce6747');
    dome(portal,0,0,.163,2.372,3.621,cream);
    dome(portal,0,0,.229,2.308,3.54,'#291c38');
    for(const d of side){
      for(let j=0;j<3;j++){
        const x=d*(.483+j*.946);
        box(portal,x,4.98,-.102,.945,1.59,.33,cream);
        plate(portal,x,4.212,.11,[[-.462,0],[.449,1.51],[.456,0]],bronze);
        plate(portal,x,5.79,.133,[[-.473,0],[0,.72],[.471,0]],porcelain);
        loop(13,i=>disc(portal,x-.473,4.17+i*.127,.178,.029,bulb,7));
      }
      const ribbon=group(portal,1.524*d,3.92,.398);ribbon.rotation.z=-d*.269;
      box(ribbon,0,0,0,2.336,.749,.146,lilac);
      box(ribbon,0,0,.095,2.339,.634,.069,'#ffec93');
      label(ribbon,d>0?'cruise that ever sailed':'welcome to the happiest',.107*d,0,.153,1.976,.258,wine,'bold Georgia');
    }
    disc(portal,0,4.246,.579,.603,cream,24);
    plate(portal,0,4.218,.68,[[-.494,-.038],[-.257,-.397],[.265,-.397],[.493,-.038],[0,.094]],ink);
    for(let i=-1;i<=1;i++){
      const y=4.959+.132*cos(i*PI);
      box(portal,i*.267,y-.282,.701,.035,.767,.04,bronze);
      box(portal,i*.267+.116,y,.751,.256,.225,.051,i===0?sky:red);
      disc(portal,i*.229,4.367,.795,.131,paper);
    }
  }

  {
    const town=fold(81.396,-5.737,55.283,1.606);
    for(let x of [-2.188,-.866,2.757,4.012])smallTower(town,x,1.256,2.69+rnd(x),x>0?pink:cream,x>0?red:green,x>0?2:0);
    const mill=group(town,.751,0,.541);
    plate(mill,0,0,.014,[[-1.175,0],[-.71,3.144],[.721,3.144],[1.219,0]],'#ecb878',1.36);
    plate(mill,0,3.098,.048,[[-.932,0],[0,1.306],[.941,0]],red,1.42);
    dome(mill,0,0,.093,.347,1.154,green);
    const sails=group(mill,0,2.978,.277);
    loop(4,i=>{
      let p=group(sails);p.rotation.z=PI*i/2;
      box(p,0,1.213,0,.106,2.458,.067,brown);
      box(p,.277,1.564,-.022,.493,1.747,.054,paper);
      loop(5,j=>box(p,.288,.829+j*.363,.032,.497,.029,.043,bronze));
      box(p,.492,1.554,.039,.041,1.737,.039,bronze);
    });
    disc(sails,0,0,.115,.291,red);disc(sails,0,0,.16,.161,amber);
    animate(sails,age=>{sails.rotation.z=age*-.9});
    for(let i=0;i<19;i++){
      let x=i*.448-3.978,h=.728+.421*sin(i*5.17);
      line(town,x,0,x,h,.88,.036,green);
      oval(town,x-.098,h*.443,.921,.173,.113,mint,8);
      if(i%2)plate(town,x,h,.956,[[-.214,.216],[-.124,.033],[0,.21],[.115,.024],[.211,.241],[.188,-.154],[0,-.261],[-.184,-.157]],i%3?rose:amber);
      else pinwheel(town,x,h,.951,.279,sky,6);
    }
    for(let i=0;i<4;i++) {
      let x=77.698+i*2.399,z=-7.714,y=4.93+sin(i*2.136)*.782;
      const a=fold(x,z,54.417+i*1.255,.96);
      const balloon=group(a,0,y,0);
      oval(balloon,0,0,0,.537,.638,i%2?red:blue,16);
      oval(balloon,0,0,.04,.23,.635,i%2?pink:cream,16);
      for(let d of side)line(balloon,.294*d,-.473,.11*d,-.806,.07,.015,gold);
      box(balloon,0,-.896,.044,.286,.204,.163,gold);
      animate(balloon,age=>{balloon.position.y=y+.254*sin(age*1.82+2*i);balloon.rotation.z=.14*sin(age+i)});
    }
  }
  {
    const jungle=fold(89.996,-6.56,62.22,1.655);
    disc(jungle,.151,3.844,-.549,1.576,peach,32);
    loop(15,i=>{
      let g=group(jungle,.151,3.844,-.55);g.rotation.z=i*TAU/15;
      plate(g,0,1.646,0,[[-.194,0],[0,.559],[.183,0]],amber);
    });
    loop(17,i=>{
      let x=-4.329+.542*i,h=1.45+2.106*rnd(i);
      let f=group(jungle,x,0,.184+.038*i);
      f.rotation.z=.416*sin(i*8);
      plate(f,0,0,0,[[-.357,.197],[-.485,h*.553],[-.223,h*.761],[0,h],[.325,h*.697],[.487,h*.587],[.256,0]],[mint,green,pine,aqua][i%4]);
      line(f,0,0,0,h-.19,.053,.031,cream);
      for(let d of side)for(let j=0;j<3;j++)line(f,0,h*(.139+j*.16),.321*d,h*(.277+j*.159),.051,.029,cream);
    });
    for(let d of side) {
      const palm=group(jungle,3.237*d,0,.876);
      palm.rotation.z=.068*d;
      cyl(palm,0,2.257,0,.138,.237,4.56,bronze,9);
      loop(9,i=>cyl(palm,0,.351+.451*i,0,.21,.229,.068,gold,7));
      let top=group(palm,0,4.491,0);
      for(let j=-3;j<=3;j++){
        const q=group(top);q.rotation.z=j*.594;
        plate(q,0,0,.035*j,[[0,0],[-.326,.717],[-.225,.771],[-.316,.902],[-.193,1.281],[0,1.581],[.216,1.167],[.331,.823],[.179,.766],[.303,.632]],j%2?green:mint);
        line(q,0,0,0,1.255,.034*j+.042,.023,pine);
      }
      animate(top,age=>{top.rotation.z=.09*sin(age*2+d)});
      for(let i of [0,1,2])disc(palm,(i-1)*.221,4.493-.137*(i%2),.213,.148,gold,9);
    }
    for(let i=0;i<8;i++)pinwheel(jungle,-3.33+i*1.05,.833+.241*sin(i),1.183,.523,i%3?rose:gold,6);
    loop(5,i=>{
      let g=group(jungle,-2.69+i*1.363,3.15,1.218);
      let wings=side.map(d=>{
        let f=group(g);
        oval(f,d*.161,.101,0,.177,.234,i%2?rose:amber);
        oval(f,d*.167,-.133,.042,.126,.107,i%2?pink:peach);
        disc(f,.166*d,.13,.038,.079,paper,8);
        return f;
      });
      box(g,0,0,.022,.069,.397,.076,ink);
      animate(g,age=>{
        g.position.y=2.791+.556*sin(i*5.128+age*1.602);g.rotation.z=.321*cos(age*3.23+i);
        wings.forEach((f,j)=>{f.rotation.y=(j?1:-1)*.817*sin(10.712*age+i)});
      });
    });
  }
  {
    const fair=fold(98.846,-9.045,71.445,1.731);
    loop(12,i=>smallTower(fair,(i-5)*1.272,1.263,2.513+1.881*rnd(i+222),i%2?paper:sky,i%3?blue:gold,i%3));
    const pavilion=fold(99.157,-5.938,70.253,1.863);
    const roof=group(pavilion,0,3.316,0);
    loop(12,i=>{
      const f=spin(roof,0,0,0,TAU*i/12);
      const cap=group(f,0,0,2.197);
      cap.rotation.x=-atan2(2.202,2.343);
      plate(cap,0,0,.044,[[-.612,0],[.612,0],[0,3.234]],i%2?paper:sky,.054);
      box(f,0,-.087,2.203,1.22,.218,.092,cream);
      trim(f,0,-.061,2.273,.961,6);
      cyl(f,.573,-1.713,2.137,.051,.062,3.376,cream,7);
      jewel(f,0,-.378,2.226,.293,ice,6,.51);
    });
    animate(roof,age=>{roof.rotation.y=.211*age});
    cyl(pavilion,0,.214,0,2.41,2.53,.428,blue,24);
    cyl(pavilion,0,.519,0,2.43,2.39,.178,cream,24);
    cyl(pavilion,0,1.827,0,.862,.879,2.419,aqua,12);
    jewel(pavilion,0,5.832,0,.581,amber,7,.494);
    glow(pavilion,0,5.832,.23,2.894,amber,.612);
    for(let d of side){
      let arch=fold(99.19+d*3.955,-4.652,70.172+d*1.372,1.227);
      if(d===1){arch.position.x=-.255;arch.scale.x=.89}
      dome(arch,0,.083,0,1.284,3.495,paper,.821);
      dome(arch,0,.096,.081,1.131,3.334,sky);
      dome(arch,0,.109,.124,.968,3.117,blue);
      pinwheel(arch,0,1.758,.217,.824,gold,10);
      for(let j=-1;j<=1;j++){
        let p=group(arch,j*.836,3.418+.324*(1-abs(j)),0);
        pinwheel(p,0,0,.124,.494,mint,6);
      }
    }
    for(let i=0;i<16;i++){
      const p=group(fair,i*.874-6.277,4.248+1.816*rnd(i+81),.232+i*.053);
      const radius=.254+.225*rnd(i);
      pinwheel(p,0,0,0,radius,i%2?cream:sky,6);
      animate(p,age=>{p.rotation.y=.668*sin(1.418*age+i)});
    }
    for(let j=0;j<3;j++){
      loop(26,i=>{
        let x=-5.693+4.764*j+i*.183,y=5.703-.932*sin(i*PI/25);
        disc(fair,x,y,1.394,.064,i%2?amber:bulb,7);
        if(i%5===0)glow(fair,x,y,1.508,.684,amber,.512);
      });
    }
    const blooms=[
      [92.86,2.52,.81,'ADIOS','#db4142','#ffe13f',wine,9],
      [94.26,3.58,.74,'STO KALO','#fff1b3','#efc653',brown,4],
      [94.13,1.49,1.14,'Vaarwel','#94bf3c','#d84436',cream,4],
      [95.95,2.08,.79,'AU|REVOIR','#ed875d','#f29e65',wine,11],
      [96.66,1.02,.73,'GOOD|BYE','#ffd43d','#ffc635',wine,8],
      [97.23,3.34,.91,'CIAO','#bb3838','#bc3731',cream,9],
      [97.94,1.89,.891,'FARVEL','#f09eaf','#fff2df',wine,10],
      [98.81,4.19,.753,'ADEUS','#fdde44','#d74639',paper,5],
      [99.12,2.927,.897,'SHALOM','#87b649','#fd9dbe',wine,4],
      [100.01,1.491,.937,'ZAI JIAN','#ec6531','#ff9b40',paper,14],
      [102.01,1.01,.947,'KWAHERI','#7ebc3d','#417839',cream,4]];
    for(const [i,[x,y,r,txt,outer,inner,inkColor,petals]] of blooms.entries()){
      const tier=[1,2,0,1,0,2,1,3,2,1,0][i];
      const f=fold(x,-2.65-.183*tier,70.091+(x-92.86)*.55+.294*tier,.983);
      if(i===7)f.userData.sweep=.245;
      const stalk=i%2?'#518746':'#97b546';
      line(f,0,-.351,0,y,-.052,.049,stalk);
      cyl(f,0,-.264,-.052,.213,.245,.061,green,9);
      cyl(f,0,-.222,-.052,.082,.141,.063,stalk,7);
      for(const d of side)oval(f,d*.241,y*.37,0,.31,.094,stalk).rotation.z=d*.43;
      const flower=group(f,0,y,.021);
      if(petals===4){
        plate(flower,0,0,0,[[-r,0],[0,r],[r,0],[0,-r]],outer);
      }else if(petals===14)jewel(flower,0,0,0,r,outer,petals,.657);
      else loop(petals,j=>disc(flower,.684*r*sin(j*TAU/petals),.684*r*cos(j*TAU/petals),.006*j,.321*r,outer,13));
      oval(flower,0,0,.089,.797*r,.566*r,inner,24);
      const rows=txt.split('|');
      rows.forEach((word,j)=>label(flower,word,0,((rows.length-1)*.5-j)*r*.339,.152,1.44*r,.383*r,inkColor,i===2?'italic Georgia':'bold Georgia'));
    }
  }

  for(let i=0;i<17;i++){
    const x=73.423+i*1.522;
    let g=fold(x,3.761+sin(i)*.184,53.619+i*.995,.821);
    for(let j=0;j<3;j++) {
      let p=spin(g,(j-1)*.457,0,.116*j,.093*sin(i+j));
      oval(p,0,.19,0,.419,.311+.058*j,j===1?pine:green,8);
      jewel(p,.106,.347,.168,.152,j%2?cream:rose,6,.476);
      disc(p,.106,.347,.216,.046,amber,7);
    }
  }
  for (let j=0;j<6;j++){
    let p=group(lagoon,73.736+j*5.192,-.286,-3.667+.114*cos(j));
    loop(4,i=>{
      let x=i*.383;
      cyl(p,x,.003*i,.136*sin(i),.272,.226,.021,green,8);
      if(i%2===0){
        for(let d of side)oval(p,x+d*.098,.136,.09+.018*d,.132,.116,i===0?pink:lilac,8).rotation.z=-.389*d;
        disc(p,x,.142,.154,.066,bulb,8);
      }
    });
    animate(p,(_,t)=>{p.position.y=-.278+.022*sin(2*t+j);p.rotation.y=.147*sin(1.115*t+j)});
  }


  site=studios;
  for(const [x0,z,width,tint] of [[50.677,-10.12,15.34,amber]]) {
    for(let j=0;j<3;j++){
      const a=group(site,x0+width*j/3,0,z);
      const w=width/3,h=3.293+.276*cos(x0);
      cyl(a,0,h/2,0,.043,.074,h,pine,6);
      jewel(a,0,h+.064,.083,.214,tint,5);
      let prev;
      loop(17,i=>{
        let u=i/16,v=[w*u,h-.21-.837*4*u*(1-u),0];
        if(prev)beam(a,...prev,...v,.023,pine,5);
        if(i%2){
          disc(a,v[0],v[1]-.087,.038,.071,i%4===1?bulb:tint,7);
          if(i%4===1)glow(a,v[0],v[1]-.082,.121,.86,tint,.41);
        }
        prev=v;
      });
      loop(10,i=>{
        const x=w*i/10,y=.979+.82*rnd(i+x0);
        oval(a,x,y*.401,.133+i*.033,.722,y*.683,i%3?pine:green,9);
        disc(a,x,y*.759,.545,.036,amber,6);
      });
    }
    const h=3.293+.276*cos(x0);
    cyl(site,x0+width,h/2,z,.043,.074,h,pine,6);
    jewel(site,x0+width,h+.064,z+.083,.214,tint,5);
  }

  site=palace;
  for(const d of side) {
    tree(22.163+d*7.376,-5.556,9.113+d,5.1);
    tree(22.163+d*9.108,-7.272,10.412+d,4.41);
    lamp(22.163+d*5.69,-1.93,9.103+d,-d);
    garden(22.163+d*6.82,3.997,11.77+d);
  }
  const chapters=[[0,'Holiday Parade'],[12,'It’s a Small World'],[45.6,'Fantasyland'],
    [54,'Seuss Landing'],[72.4,'High in the Sky'],[84.3,'Circus McGurkus'],
    [90.2,'Carousel'],[71+extraTime,'Under the Sea'],[80.8+extraTime,'Slinky Dog Dash'],
    [finale,'Castle Fireworks']];
  return {duration,route,camera,chapters,fireworks,coasterPeak};
};

'use strict';
window.PaperWalks.hollywood=function(k){
  const {T,world,group,tab,animate,box,cyl,beam,disc,poly,label,glow,print}=k;
  const {sin,cos,PI,abs,max,min,atan2}=Math, TAU=2*PI, both=[-1,1];
  const clamp=x=>min(1,max(x,0)),lerp=(a,b,u)=>a+(b-a)*u;
  const ease=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q)};
  const band=(t,a,b,d=1)=>ease(a-d,a+d,t)-ease(b-d,b+d,t);
  const ramp=(x,w=.64)=>x< -w?0:x>w?x:(x+w)**2/(4*w);
  const sun='#ffc044',ivory='#fff0c6',bulb='!#ffe89e',pink='#ef6681',red='#ce303b',teal='#116177',navy='#183951',blue='#619bc2',silver='#aac9d2',iron='#233342',char='#232836',water='#268f93';
  let seed=74;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=p=>p[Math.floor(rand()*p.length)];
  function ring(g,x,y,z,r,width,c,n=32,start=0,end=TAU){
    const p=[];
    for(let i=0;i<=n;i++){const a=lerp(start,end,i/n);p.push([x+r*cos(a),y+r*sin(a)])}
    for(let i=n;i>=0;i--){const a=lerp(start,end,i/n);p.push([x+(r-width)*cos(a),y+(r-width)*sin(a)])}
    poly(g,p,z,c,.036)
  }
  function star(g,x,y,z,r,c,n=5){
    poly(g,Array.from({length:2*n},(_,j)=>{const a=PI/2+j*PI/n,d=r*(j%2?.48:1);return [x+d*cos(a),y+d*sin(a)]}),z,c,.022)
  }
  const arc=(g,x,y,z,rx,ry,c,n=22)=>{const m=group(g,x,y,z);m.scale.set(rx,ry,1);disc(m,0,0,0,1,c,n);return m};
  const high=5.5;
  function stageTab(x,y,z,at,angle=-PI/2,sign=-1,span=1.26){
    const hinge=group(world,x,y,z);hinge.rotation.y=angle;
    return tab(0,0,0,at,span,sign,hinge)
  }
  const H=x=>3.36*ease(44,53,x)+4.65*ease(97,106,x)-8.01*ease(114.6,127,x);
  const Z=x=>-3.1*ease(66,77,x)+5.9*ease(78,91,x)-3.7*ease(91,101,x)+3*ease(129,145,x);
  const gradient=x=>atan2(H(x+.6)-H(x-.6),1.2);
  const heading=x=>atan2(Z(x+.6)-Z(x-.6),1.2);
  const boatX=t=>43+1.4*ramp(t-32,1.4)+2.28*ramp(t-83.1,1.16)-2.27*ramp(t-86.65,1.35)-1.41*ramp(t-92,1.2);
  const float=t=>.026*sin(t*2.62)+.023*cos(t*1.36);
  const approach=t=>1.4*t+.12*ramp(t-15)-.12*ramp(t-22);
  function route(t){
    if(t>=31.36){const x=boatX(t);return {x,y:H(x)+.12+float(t),z:Z(x),lightY:H(x),pose:'pov'}}
    const x=approach(t)-1.4*ramp(t-30.12,.6)+(boatX(t)-43);
    const y=high*(1-clamp((x-21)/10.64)),z=.32*sin(x*.48)*(1-ease(17,20,x));
    const hop=clamp((t-29.06)/.53),air=4*hop*(1-hop);
    const deckY=y+.02+(.272+float(t))*ease(29.06,29.59,t);
    const ride=t>=15&&t<=22||t>=30.52;
    return {x,y:deckY+.189*air,z,lightY:y,face:ease(9.38,11.41,t),
      jump:air,groundY:x<boatX(t)-1.043?y+.02:.29+float(t),
      steady:max(band(t,14.56,22.38,.45),ease(28.56,29.02,t)),pose:ride?'ride':'walk'}
  }
  function camera(t,p){
    const aft=ease(8.7,15.5,t),ladder=band(t,15.9,21.6,1.35),dock=ease(28.57,31.41,t);
    const side=1.4+.29*sin(t*.47)*(1-aft)-1.39*aft;
    const d=9.4-3.6*aft-2.1*ladder-.37*band(t,22.66,25.47,1.45);
    const followY=p.lightY+.02+.26*ease(29.28,29.82,t);
    const chase=[p.x-d*cos(side),followY+3.25+.46*sin(.68*t)+1.31*ladder-.57*band(t,22.1,25.85,1.34),p.z+d*sin(side)];
    const focus=[p.x+1.35+1.45*aft,followY+2.35-.67*aft-2.17*ladder+1.12*band(t,21.85,25.45,1.64)-.62*band(t,29,30.9,1.47),p.z-1.29*(1-aft)];
    const x=boatX(t),y=H(x)+1.16+float(t),z=Z(x);
    const turn=-.96*band(t,42.4,45.4,1.15)+1.21*band(t,46.3,48,1.19)
       +.92*band(t,53.3,55.6,1.31)-1.19*band(t,57.1,59.4,1.29)
       -1.49*band(t,61,63.17,1.22)+1.12*band(t,68.1,70.18,1.18)
       -.48*band(t,75,78.14,1.5)+.2*band(t,79.61,81.34,1.17)+.04*sin(t*2);
    const yaw=heading(x+1.13)+turn;
    const pitch=.97*gradient(x+.77)+.055+.014*sin(t*2.11)+.12*band(t,38,40.6)+.16*band(t,49,51)+.146*band(t,53,56)+.102*band(t,57,59.37)+.19*band(t,74.85,82.16)+.09*band(t,86.5,87,.42);
    const board=1-ease(31.1,32.63,t),lift=.99*band(t,31.16,31.68,.72);
    const eye=[x,y+.87*board+lift,z],aim=[x+4.8*cos(yaw),y+4.8*Math.tan(pitch)-1.06*board+lift,z+4.8*sin(yaw)];
    return {eye:eye.map((a,i)=>lerp(chase[i],a,dock)),aim:aim.map((a,i)=>lerp(focus[i],a,dock)),
      roll:dock*(.012*sin(2*t)+.038*turn+.035*band(t,85.7,87,.65)*sin(t*9)),near:.225,
      fov:38+13*aft+7*ladder+12*band(t,21.85,25.4,1.53)+11*dock+9*band(t,83,87,1.5)}
  }
  const light=group(world),tint=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u);
  animate(light,(_,t)=>{
    const night=band(t,68.5,82.7,1.82),tank=band(t,40.2,49.6,1.62),shade=night+.48*tank;
    world.fog.near=12-6*night;world.fog.far=39-20*night-10*band(t,29,67,3);
    world.background.copy(tint(0x96d2ed,0x111832,night));world.fog.color.copy(world.background);
    k.sky.color.copy(tint(0xffefd5,0x8bc9f3,shade));k.sky.intensity=1.85-1.19*shade;
    k.keyLight.color.copy(tint(0xffe4b4,0x98c8ff,shade));k.keyLight.intensity=2.18-1.35*shade;
    k.edge.intensity=.85+.34*night;k.edge.color.copy(tint(0xffcd91,0x558cff,shade))
  });
  for(const [x,y,z,r,angle] of [[1,13,-13,1.42,.19],[16,11.33,-12,.91,-.41],[29,13.71,-11,1.27,-.77],[42,12.53,7,1.34,-1.54],[56,9.45,-6,.83,-1.49],[144,14.22,-3,1.16,-1.78]]){
    const g=group(world,x,y,z);g.rotation.y=angle;
    for(let i=0;i<6;i++){
      const d=.67+rand()*.75;
      arc(g,(i-2.5)*r*.87,.49*r*d,i*.025,r*d*1.43,r*.66*d,'!#fff4d8',11)
    }
    box(g,0,-.067,.19,5.86*r,.184,.06,'!#fff4d8')
  }
  box(world,6,high-.39,0,30,.78,18,'#d79775');
  for(let i=-8;i<21;i++)for(let j=-3;j<4;j++)box(world,i+.5,high+.004,j,.983,.014,.978,pick(['#ebbc8d','#ebc096','#ffd19c','#f3c190']));
  for(let i=0;i<21;i++)for(const j of both)box(world,i+.49,high+.024,j*1.43,.96,.02,.08,ivory);
  {
    const g=tab(2,high,-2.19,-1.8);
    for(const s of both){
      box(g,s*2.36,1.66,0,1.16,3.32,.49,pink);
      box(g,s*2.36,.18,.046,1.24,.36,.52,red);
      for(const y of [.351,2.478,3.294])box(g,s*2.36,y,.289,1.196,.041,.051,'#ffb48e');
      box(g,s*2.886,1.419,.254,.069,2.047,.043,'#ca4051');
      box(g,s*1.831,1.419,.258,.047,2.047,.041,'#ff9d85');
      for(let j=0;j<5;j++)disc(g,s*2.687,.65+j*.354,.278,.033,ivory,10);
      box(g,s*2.34,2.04,.3,.16,.37,.12,bulb);
      glow(g,s*2.34,2.06,.43,.76,'#ffd55d');
      for(let i=0;i<4;i++)box(g,s*(.6+i*.66),3.68,.05,.36,.46,.39,pink)
    }
    poly(g,[[-3,3.64],[3,3.64],[3,2.4],[1.74,2.4],[1,2.62],[0,2.7],[-1,2.62],[-1.74,2.4],[-3,2.4]],.22,pink,.4);
    for(const s of [-1,0,1]){
      const h=s?4.49:5.15;
      cyl(g,s*.88,(h+3.5)/2,0,.42,.42,h-3.5,'#ff9b80',10);
      cyl(g,s*.88,h+.51,0,.03,.54,1.09,teal,10);
      box(g,s*.88,h-.38,.43,.23,.41,.07,navy);
      beam(g,s*.88,h+1,0,s*.88,h+1.34,0,.021,navy);
      poly(g,[[s*.88,h+1.17],[s*.88+.34,h+1.24],[s*.88,h+1.34]],.03,s?sun:red)
    }
    arc(g,0,3.37,.44,1.986,.707,sun,40);
    arc(g,0,3.38,.49,1.91,.62,red);
    label(g,'SUPER SILLY',0,3.65,.56,1.89,.29,ivory,'bold Arial');
    label(g,'FUN LAND',0,3.24,.56,2.88,.55,bulb,'bold Georgia');
    for(let i=0;i<14;i++)disc(g,(i-6.5)*.25,2.56-.15*((i-6.5)/7)**2,.14,.037,bulb);
    const ride=tab(6.145,high,-4.135,-.13,1.55);
    ride.scale.x=.785;
    cyl(ride,0,.123,0,1.974,2.064,.24,teal,32);
    cyl(ride,0,.265,0,1.945,1.947,.058,sun,32);
    cyl(ride,0,1.2,0,.33,.5,2.4,'#ffd851',12);
    const wheel=group(ride,0,1.69,0);
    for(let i=0;i<8;i++){
      const arm=group(wheel);arm.rotation.y=i*PI/4;
      const strut=group(arm);
      beam(strut,0,0,0,1.55,0,0,.048,sun);
      const pot=group(arm,1.55,.29,0);
      const hue=[pink,blue,red,'#a0c036'][i%4];
      cyl(pot,0,0,0,.396,.249,.42,hue,9);
      for(const j of both)beam(pot,.18*j,.1,0,.18*j,.72,0,.018,ivory);
      cyl(pot,0,.81,0,.04,.49,.28,hue,10);
      for(let j=-1;j<=1;j++)disc(pot,.146*j,0,.371,.051,bulb);
      animate(pot,u=>{
        const y=.29+.42*sin(u*1.48+i);
        strut.rotation.z=atan2(y,1.55);strut.scale.x=Math.hypot(y,1.55)/1.55;
        pot.position.y=y
      })
    }
    animate(wheel,u=>{wheel.rotation.y=u*.77});
    cyl(ride,0,2.96,0,.061,.085,1.26,teal);
    arc(ride,-.13,3.38,.16,1.23,.52,'#d37a25');label(ride,'Silly Swirly',-.13,3.38,.212,2.19,.49,bulb,'italic Georgia');
  }
  {
    const g=tab(12.52,high,-3.127,3.84,1.7);
    box(g,0,1.79,-.76,9.1,3.58,1.35,blue);
    for(const s of both){
      const n=group(g,s*3.17,0,0);
      poly(n,[[-1.48,3.47],[0,5.42],[1.48,3.47]],.06,ivory);
      for(let i=-3;i<=3;i++){
        box(n,.364*i,1.19,.12,.35,2.17,.17,i%2?'#ba423a':'#f99447');
        box(n,.364*i,2.41,.47,.361,.16,.89,i%2?red:ivory).rotation.x=.41;
        disc(n,.364*i,2.24,.886,.179,i%2?red:ivory)
      }
      box(n,0,1.23,.23,2.47,1.21,.09,navy);
      for(let j=0;j<12;j++)disc(n,(j%6-2.5)*.36,1.01+Math.floor(j/6)*.36,.32,.152,[sun,pink,blue,'#97c978'][(j+1)%4]);
      for(let j=0;j<16;j++)disc(n,(j-7.5)*.17,3.45,.17,.055,bulb);
      ring(n,0,3.52,.28,1.28,.075,'#bc3e40',28,0,PI);
      for(let j=0;j<11;j++)beam(n,0,3.53,.23,1.24*cos(j*PI/10),3.53+1.24*sin(j*PI/10),.23,.023,sun)
    }
    arc(g,0,3.95,.17,2,.71,red);
    label(g,'KRUSTYLAND',0,4.16,.24,3.65,.51,bulb,'bold Georgia');
    arc(g,0,2.38,.31,1.39,1.47,'#ffdf64');
    for(const s of both){
      for(let j=0;j<7;j++)disc(g,s*(1.22+.27*sin(j*4.8)),2.68+.41*cos(j*3.2),.39+j*.035,.36,'#168d85',11);
      arc(g,s*.378,2.61,.66,.399,.49,ivory);
      disc(g,s*.317,2.58,.75,.099,char);
      box(g,s*1.1,.87,.53,.33,1.74,.72,'#f3a265');
      box(g,s*1.02,.83,.95,.2,1.66,.17,'#e0665a')
    }
    arc(g,0,1.89,.81,1.33,.49,'#f79067');
    box(g,0,.845,.69,1.88,1.69,.19,char);
    for(let j=-2;j<=2;j++)disc(g,.34*j,1.62,.98,.166,ivory,12);
    disc(g,0,2.17,1.09,.34,'#f04643');
    const sign=tab(9.32,high,-1.425,2.99,1.26);
    cyl(sign,0,1.354,-.124,.069,.109,2.708,navy);
    box(sign,0,2.41,-.087,.15,.29,.176,navy);
    cyl(sign,0,.092,-.124,.181,.236,.184,navy);
    arc(sign,0,3.19,0,1.25,1.04,red);
    for(let i=0;i<20;i++)disc(sign,1.165*cos(i*PI/10),3.19+.95*sin(i*PI/10),.093,.057,bulb);
    const enamel=print(sign,0,3.19,.06,2.16,1.76,(c,W,H)=>{
      c.fillStyle=ivory;c.fillRect(0,0,W,H);
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#b42029';c.font='bold '+(.328*H/1.74)+'px Arial';
      c.fillText('THE SIMPSONS',W/2,H*(.5-.286/1.74),W*1.683/2.14);
      c.fillStyle=navy;c.font='bold '+(.564*H/1.74)+'px Georgia';
      c.fillText('RIDE',W/2,H*(.5+.225/1.74),W*1.532/2.14)
    },1728);
    enamel.geometry=new T.CircleGeometry(1,56);enamel.scale.set(1.08,.88,1);
    const spring=tab(15.64,high,-1.432,3.42,1.23);
    for(let i=0;i<11;i++){const a=cyl(spring,0,.094+i*.112,0,.312,.312,.08,iron,16);a.rotation.z=.14}
    const car=group(spring,0,1.27,0);
    poly(car,[[-1,.51],[-.84,0],[.63,-.13],[.94,.06],[.87,.72],[.29,.38],[-.49,.73]],.11,'#1776b1',.57);
    poly(car,[[-1,.51],[-.85,.041],[.64,-.092],[.89,.059],[.39,.165],[.31,.302],[-.12,.26],[-.57,.51]],.139,sun);
    star(car,-.49,.32,.19,.25,red);star(car,.44,.18,.19,.124,ivory);
    animate(car,u=>{car.rotation.z=.23*sin(3.4*u)});
  }
  function palm(x,y,z,h,at){
    const g=tab(x,y,z,at,1.33,z<0?-1:1);
    if(x>128&&x<129)g.userData.sweep=.32;
    for(let j=0;j<11;j++)cyl(g,.17*sin(j*.16),h*(j+.5)/11,0,.098+.03*cos(j*.18),.148+.035*cos(j*.18),h/11+.02,j%2?'#996144':'#ac7648',8);
    for(let i=0;i<12;i++){
      const a=group(g,.17,h,0);a.rotation.y=i*2.399;
      a.rotation.z=.33-.91*(i%4)/3;
      const l=h*(.34+.09*rand())*(y===high?.81:1);
      const leaf=group(a);leaf.scale.set(l,l,l);
      const cut=[[0,0],[.26,.19],[.5,.19],[.92,-.02],[1,-.15],[.71,-.05],[.63,.07],[.65,-.025],[.49,.042],[.41,.127],[.44,.05],[.31,.087]];
      poly(leaf,cut,0,pick(['#458448','#83a443','#216649','#448354']),.018);
      const fold=group(leaf);fold.rotation.x=-1.15;
      poly(fold,cut,.012,pick(['#44792f','#a2b343','#8db443','#76a743']),.012)
    }
    for(let i=0;i<4;i++)disc(g,.13+.18*cos(i*1.63),h-.2+.19*sin(i*1.63),.24,.124,'#835134',7)
  }
  function fern(x,y,z,r,at){
    const g=tab(x,y,z,at,.98,z<0?-1:1);
    g.scale.x=r;
    for(let j=0;j<13;j++){
      const a=group(g);a.rotation.y=2.398*j;
      const h=r*(.48+rand()*.66),d=.68+rand()*.37;
      poly(a,[[0,0],[.15,d*.45*h],[d*.53,h*.91],[d,h],[.68*d,h*.66],[.52*d,h*.57],[.42*d,h*.54],[.39*d,h*.36]],.014,pick(['#22614a','#418943','#94bc38','#639839']),.026);
      poly(a,[[0,0],[.44*d,h*.69],[d,h],[.54*d,h*.68]],.029,'#b2c855',.011);
    }
    for(let j=0;j<3;j++){
      const a=group(g,(j-1)*.29,0,.16);
      beam(a,0,0,0,0,r*.78,0,.018,'#478441');
      for(let i=0;i<4;i++)cyl(a,.03*(i%2),r*(.67+.08*i),0,.032,.096,.157,i%2?sun:'#f76927',5)
    }
  }
  for(const x of [-2,3.832,8.91,15.8,19.951])palm(x,high,x>19?-8.46:-6.594,x===15.8?5.3:6.1,x/1.4-5.65);
  for(let i=0;i<18;i++){
    const x=i*5-12,h=3+rand()*5;
    const g=group(world,x,-1,-16-rand()*5);
    poly(g,[[-5,0],[-4,h*.54],[-1,h],[.6,h*.87],[1.79,h*.92],[3,h*.5],[6,0]],0,pick(['#79889a','#ac9b98','#858696']),.26);
    for(let j=-2;j<=2;j++)box(g,j,1,1,.976,1.36+rand()*3,1.3,pick(['#d7cfbc',silver,'#bcc7c3']));
  }
  const grade=atan2(high,10.64),length=Math.hypot(high,10.64);
  {
    const run=group(world,21,high,0);run.rotation.z=-grade;
    box(run,length/2,-.39,0,length,.59,6.84,iron);
    const pitch=10.64/32;
    for(let j=0;j<32;j++)for(const s of both){
      box(world,21+(j+.5)*pitch,high*(1-(j+.5)/32)-.125,s*2.25,.331,.246,2.28,j%2?'#546575':'#4c525c');
      box(world,21+(j+.92)*pitch,high*(1-j/32)-.082,s*2.25,.029,.052,2.244,sun)
    }
    for(let j=0;j<34;j++){
      const step=group(world);
      box(step,0,-.125,0,pitch-.001,.246,2.123,j%2?'#546575':'#4c525c');
      box(step,.42*pitch,.004,0,.029,.052,2.095,sun);
      animate(step,(_,t)=>{
        const mid=((j+68.5+(approach(t)-21)/pitch)%34-.5)*pitch;
        const a=max(0,mid-pitch/2),b=min(10.64,mid+pitch/2);
        step.visible=b>a;
        if(!step.visible)return;
        step.position.set(21+(a+b)/2,high*(1-clamp(mid/10.64)),0);
        step.scale.x=(b-a)/pitch
      })
    }
    for(let j=-3;j<=3;j+=2){
      box(run,length/2,.36,j*1.08,length,.78,.125,silver);
      box(run,length/2,.814,j*1.08,length,.09,.146,iron);
      for(let i=0;i<29;i++)box(run,i*length/29,.399,j*1.08,.068,.705,.171,'#e9eeeb')
    }
    const pane=new T.MeshLambertMaterial({transparent:true,depthWrite:false,opacity:.16,color:0x64c4e6,side:T.DoubleSide});
    for(let i=0;i<=7;i++){
      const x=i*length/8;
      for(let s of both)beam(run,x,0,s*3.55,x,1.89,s*3.55,.082,ivory);
      for(let j=0;j<14;j++){
        const a=j*PI/14,b=(j+1)*PI/14,y=1.89+3.06*sin(a),z=3.55*cos(a),Y=1.89+3.06*sin(b),zz=3.55*cos(b);
        beam(run,x,y,z,x,Y,zz,.072,ivory);
        if(i===0)beam(run,0,y,z,length*7/8,y,z,.047,silver);
        if(i<7){
          const m=new T.Mesh(new T.PlaneGeometry(length/8,Math.hypot(y-Y,z-zz)),pane);
          m.position.set(x+length/16,(y+Y)/2,(z+zz)/2);m.rotation.x=atan2(zz-z,Y-y);run.add(m)
        }
      }
    }
  }
  for(const s of both){
    box(world,27,-.51,8*s,24,.84,9.1,'#497847');
    for(let j=0;j<6;j++)palm(21+j*2.7,0,(s<0&&j>=4?8.8:5.2)*s,5+rand()*3.3,10+j*1.35)
  }
  box(world,36.8,-.327,0,10.5,.61,13,'#c8a377');
  for(let j=0;j<20;j++)box(world,31.89+j*.51,0,0,.49,.017,4.86,j%2?'#dec297':'#eac99a');
  {
    const gate=stageTab(36.39,0,0,19.65,-PI/2,-1,1.84);
    for(const s of both){
      poly(gate,[[s*2.41,0],[s*2.41,5.41],[s*3.21,5.41],[s*3.84,0]],.51,'#836956',1.26);
      poly(gate,[[s*2.46,.046],[s*2.46,5.33],[s*2.77,5.33],[s*2.98,.046]],.561,'#a58669');
      box(gate,2.98*s,2.29,.71,.64,.85,.5,'#82604a');
      box(gate,2.98*s,2.74,.77,.73,.13,.62,'#ab8764');
      const cup=group(gate,2.98*s,2.802,.824);
      cyl(cup,0,.034,0,.249,.182,.071,'#4e3630',10);
      cyl(cup,0,.079,0,.272,.259,.047,'#c99950',10);
      cyl(cup,0,.106,0,.241,.241,.011,'#4c3026',10);
      const fire=group(cup,0,.099,0);
      const ember=glow(fire,0,.41,.115,1.67,'#ff7925',.72);
      for(let j=0;j<3;j++){
        const tongue=group(fire,0,0,.071*j);
        poly(tongue,[[-.168,.001],[-.273,.188],[-.268,.387],[-.337,.659],[-.139,.527],[-.124,.727],[.052,1.097],[.045,.789],[.179,.602],[.154,.371],[.283,.552],[.271,.278],[.218,.134],[.115,.015]],
          .018,['!#ff641c','!#ffb418','!#fff5a2'][j],.019);
        animate(tongue,u=>{
          const p=7.41*u+2.34*j+1.7*s;
          tongue.scale.set((1-.23*j)*(1+.054*sin(p)),(1-.207*j)*(1+.083*cos(p)+.051*sin(1.7*p)),1);
          tongue.rotation.z=.147*sin(p)+.051*cos(p*1.8)
        })
      }
      for(let j=0;j<5;j++){
        const mote=group(fire);
        poly(mote,[[0,0],[-.025,.044],[.009,.123],[.023,.043]],0,'!#ffd576',.012);
        animate(mote,u=>{
          const a=(u*(1.21+.27*cos(j))+.23*j+.19*s+2)%1;
          mote.position.set(.178*sin(j*2.36)+.118*sin(5*a+j),.52+.79*a,.061);
          mote.scale.setScalar(max(.001,sin(PI*a)*(.8+.25*sin(j))))
        })
      }
      animate(fire,u=>{
        const lit=ease(0,.295,u);
        fire.visible=lit>0;fire.scale.y=max(.001,lit);
        ember.material.opacity=lit*(.68+.07*sin(u*9.12+s))
      });
      for(let j=0;j<3;j++)fern(32.8+j*3,0,(j===1?4.358:3.67)*s,1.27+j*.27,19.05+j*1.42);
    }
    poly(gate,[[-2.47,3.97],[0,4.24],[2.47,3.97],[2.47,4.95],[0,5.19],[-2.47,4.95]],.16,'#8e7361',.47);
    for(const [word,w,y] of [['JURASSIC',3.6,5.09],['WORLD',2.78,4.38]]){
      print(gate,0,y,.38,w,.84,(ctx,W,H)=>{
        ctx.font='900 '+Math.floor(.93*H)+'px Arial';
        ctx.lineWidth=.152*H;ctx.lineJoin='bevel';ctx.strokeStyle='#f5f6f1';
        ctx.fillStyle='#143e58';ctx.textBaseline='middle';ctx.textAlign='center';
        ctx.strokeText(word,W/2,.527*H,.94*W);
        ctx.fillText(word,W/2,.527*H,.94*W);
      },640,true);
    }
    const m=tab(35,0,-6.15,18.3);
    box(m,0,2.33,0,7.4,4.66,.56,'#d19b67');box(m,0,1.4,.36,3.2,2.86,.2,char);
    for(let s of both){
      box(m,s*2.14,2.04,.43,.38,4.15,.24,red);
      cyl(m,s*2.72,1.5,.66,.43,.25,3,char,8);disc(m,s*2.72,3.23,.93,.41,char);
      for(let j=0;j<6;j++)box(m,s*2.72,2.1+j*.15,1.07,.58,.078,.067,sun)
    }
    box(m,0,3.59,.367,3.78,1.38,.122,char);
    label(m,'REVENGE OF THE',0,4.03,.446,3.49,.296,ivory,'bold Georgia');
    label(m,'M U M M Y',0,3.597,.447,3.51,.592,sun,'Georgia');
    label(m,'THE RIDE',0,3.112,.448,2.13,.298,ivory,'Georgia');
  }
  function ribbonPiece(g,x,X,a,b,height,ink){
    const v=(u,p)=>[u,H(u)+height,Z(u)+p];
    const sheet=box(g,0,0,0,1,1,1,ink),geo=new T.BufferGeometry();
    const points=[v(x,a),v(X,a),v(X,b),v(x,b)];
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    geo.setIndex([0,2,1,0,3,2]);geo.computeVertexNormals();sheet.geometry=geo
  }
  for(let j=0;j<332;j++){
    const x=40+j*.33,X=x+.33,y=H(x),Y=H(X),z=Z(x),zz=Z(X);
    const g=group(world,(x+X)/2,(y+Y)/2,(z+zz)/2);
    g.rotation.order='YZX';g.rotation.y=-atan2(zz-z,X-x);g.rotation.z=atan2(Y-y,Math.hypot(zz-z,X-x));
    const len=Math.hypot(X-x,Y-y,zz-z);
    ribbonPiece(world,x,X,-4.82,4.82,-.004,j%3?water:'#288c91');
    for(const s of both){
      ribbonPiece(world,x,X,4.62*s-1.305,4.62*s+1.305,.251,'#6d7666');
      if(x>=66-.33&&x<91){
        const lip=box(world,0,0,0,1,1,1,'#6d7666'),mesh=new T.BufferGeometry();
        const point=(u,v)=>[u,H(u)+v,Z(u)+3.315*s];
        mesh.setAttribute('position',new T.Float32BufferAttribute([point(x,-.26),point(X,-.26),point(X,.251),point(x,.251)].flat(),3));
        mesh.setIndex([0,1,2,0,2,3]);mesh.computeVertexNormals();lip.geometry=mesh
      }else box(g,0,-.123,s*4.62,len+.01,.648,2.57,'#6d7666');
      if(x<53||x>96&&x<106||x>114&&x<127){
        const z0=s*1.55;
        ribbonPiece(world,x,X,z0-.085,z0+.085,.26,silver);
        for(const end of both){
          const u=z0+end*.085,edge=box(world,0,0,0,1,1,1,end===s?iron:'#95afbf');
          const mesh=new T.BufferGeometry();
          mesh.setAttribute('position',new T.Float32BufferAttribute([x,y-.005,z+u,X,Y-.005,zz+u,X,Y+.26,zz+u,x,y+.26,z+u],3));
          mesh.setIndex([0,1,2,0,2,3]);mesh.computeVertexNormals();edge.geometry=mesh
        }
        if(j===0||x-.33<=96&&x>96||x-.33<=114&&x>114)box(world,x,y+.126,z+z0,.022,.261,.166,silver)
      }
      for(let i=0;i<2;i++){
        const dx=.082*rand(),lift=x<42?-.12:.021+.008*i,offset=.77+rand()*2.36;
        const w=.092+rand()*.125,d=.044+rand()*.103,ink=pick(['#45adaa','#86cebd','#64bcbc']);
        if(x>96&&x<101){
          const u=.5+dx/(X-x),clear=.16+d/2;
          const bank=abs(offset-1.55)<clear?1.55+(offset<1.55?-clear:clear):offset;
          const fleck=box(world,lerp(x,X,u),lerp(y,Y,u)+lift,lerp(z,zz,u)+s*bank,w,.011,d,ink);
          fleck.rotation.z=atan2(Y-y,X-x)
        }else box(g,dx,lift,s*offset,w,.011,d,ink)
      }
    }
  }
  const hull=group(world);
  box(hull,.41,.144,0,2.906,.27,2.19,'#d05828');
  for(const s of both){
    box(hull,.42,.347,1.09*s,2.94,.46,.145,'#f16b27');
    box(hull,.42,.586,1.09*s,2.954,.085,.188,'#ffb64a');
    beam(hull,.839,.344,.894*s,.839,.84,.894*s,.046,char);
    box(hull,1.33,.418,.996*s,.36,.249,.128,navy);
  }
  box(hull,1.81,.41,0,.184,.41,2.139,'#f87c32');box(hull,1.77,.645,0,.17,.055,2.29,sun);
  beam(hull,.84,.84,-.89,.84,.84,.89,.047,iron,14);
  animate(hull,(_,t)=>{
    const x=boatX(t);hull.position.set(x,H(x)+float(t),Z(x));
    hull.rotation.set(.015*sin(2*t),-heading(x),gradient(x),'YZX')
  });
  {
    for(const s of both){
      const a=tab(61,3.32,s*3.19,34.2,1.97,s);
      const g=group(a);g.rotation.y=s>0?PI:0;
      box(g,0,2.26,-.31,12.4,4.61,.6,navy);
      for(let i=0;i<3;i++){
        const w=group(g,(i-1)*4,0,0);
        box(w,0,2.06,.01,3.86,2.84,.12,'!#1170a0');
        for(let j=0;j<6;j++)box(w,0,3.31-.39*j,.104,3.8,.38,.063,['!#7fdde2','!#49bbd6','!#359dca','!#2481b6','!#1670ac','!#116697'][j]);
        for(let j=0;j<8;j++){
          const f=group(w,j*.43-1.53,.78+rand()*.23,.21);
          const ink=pick([pink,'#fa9266','#a6de73']);
          for(let m=-2;m<=2;m++)beam(f,0,-.18,0,.09*m,.36*rand(),.055,.039,ink);
          disc(f,0,-.064,.049,.12,ink,6)
        }
        for(let j=0;j<12;j++){
          const f=group(w,-1.42+rand()*2.84,1.36+1.72*rand(),.28);
          f.scale.setScalar(.42+rand()*.64);
          arc(f,0,0,.023,.146,.081,j%2?bulb:'!#95eff1',8);
          poly(f,[[-.089,.044],[.043,.076],[-.02,.122]],.029,'!#87d5d7',.013);
          disc(f,.077,.019,.051,.017,navy,9);
          poly(f,[[-.1,0],[-.23,.091],[-.23,-.07]],0,ivory);
          const anchor=f.position.x;
          animate(f,u=>{f.position.x=anchor+.23*sin(1.67*u+j*.39);f.rotation.z=.3*sin(u*3.1+j);f.position.z=.28+.044*sin(u*3.6+j)})
        }
        for(const y of [.52,3.64])box(w,0,y,.67,4.02,.36,.14,silver);
        for(let j=0;j<5;j++)box(w,.69*(j-2),.29,.58,.49,.14,.14,iron)
      }
      for(let i=0;i<=3;i++)box(g,-6+i*4,2,.69,.235,4.6,.23,'#ced8d0');
      for(const side of both)box(g,6*side,2,.332,.226,4.56,.544,iron);
      for(let j=0;j<5;j++){
        const bubbles=group(g,j*2.03-4,0,.417);
        for(let i=0;i<6;i++)ring(bubbles,.091*sin(i*2.36),i*.253,0,.048+.012*cos(j+i),.012,'!#9bebe5',9);
        animate(bubbles,u=>{bubbles.position.y=.79+.91*(.5+.5*sin(u*1.41+j))})
      }
      const m=group(g,0,2.22,.496);
      poly(m,[[-3.3,.44],[-2.4,.03],[-.86,-.46],[.28,-.38],[1.16,-.25],[1.94,-.26],[2.18,.01],[1.57,.25],[1.01,.29],[.26,.56],[-.65,.46],[-2.28,.15],[-3.1,.76]],0,'!#16435f');
      poly(m,[[-.91,-.34],[.37,-.41],[1.28,-.19],[2,-.22],[1.51,-.12],[.35,-.24]],.039,'!#62aeba');
      poly(m,[[-.67,.39],[-.81,.82],[.02,.478]],.021,'!#16435f');
      const fin=group(m,.22,-.15,.051);fin.userData.dynamic=true;
      poly(fin,[[0,0],[-.51,-.66],[-.86,-.81],[-.45,-.13]],0,'!#0a3756');
      poly(m,[[-2.83,.333],[-2.25,.087],[-.78,.404],[.27,.515],[1.36,.219],[1.908,.141],[1.57,.25],[.26,.56],[-.65,.46],[-2.28,.15]],.055,'!#33799a',.019);
      poly(m,[[1.08,-.09],[1.68,-.109],[2.111,-.027],[1.783,-.147]],.065,'!#102a46',.012);
      disc(m,1.14,.098,.068,.061,bulb);
      disc(m,1.154,.1,.081,.034,navy);
      animate(m,(u,t)=>{
        t=Math.max(t,36.2);
        const x=s<0?4.1*sin((t-44)*.63):1.7*(44.53-t);
        m.position.x=-2.47+ramp(x+2.47,.42)-ramp(x-3.573,.42);
        m.position.y=1.88+.16*cos(t*2.25);fin.rotation.z=.35*sin(t*2.09)
      });
    }
    for(let i=0;i<4;i++){
      const x=55+i*4;
      const a=stageTab(x,3.33,0,34.2+i*.81);
      for(const s of both){
        beam(a,2.31*s,0,0,s*2.31,3.45,0,.102,iron);
        beam(a,2.31*s,3.45,0,s*1.51,4.19,0,.128,silver)
      }
      box(a,0,4.21,0,3.12,.24,.28,iron);
      box(a,0,4.06,0,2.28,.065,.22,'!#cbefff')
    }
    for(const s of both){
      const roof=group(world,61,7.8,s*3.25);
      box(roof,0,0,-1.63*s,12.27,.186,3.29,iron);
      for(let i=0;i<=25;i++)box(roof,i*.48-6,-.107,-1.63*s,.061,.09,3.27,navy);
      animate(roof,(_,t)=>{
        const u=ease(34.5,36.17,t);
        roof.position.y=3.31+4.49*u;roof.rotation.x=-s*PI*.5*(1-u)
      })
    }
    const g=stageTab(55,3.35,0,33.3);
    for(const s of both){
      const door=group(g);
      box(door,0,1.99,0,2.59,4,.32,'#8aa4a9');
      for(let j=0;j<6;j++){
        box(door,0,.41+.56*j,.19,2.31,.31,.09,'#789297');
        beam(door,-.78*s,.28+.56*j,.26,.96*s,.56+.56*j,.26,.052,silver)
      }
      animate(door,(_,t)=>{door.position.x=s*(1.3+2.48*ease(37.78,40.13,t))})
    }
    const slab=stageTab(51.83,3.31,3.29,31.81,PI+.21);
    box(slab,0,1.873,0,6.12,3.71,.38,'#826a5b');
    label(slab,'WHEN DINOSAURS RULED THE EARTH',0,.797,.258,5.86,.458,ivory,'900 Arial');
    const bone='#d8c3a3';
    for(let i=0;i<27;i++){
      const x=-2.13+.18*i,y=2.48+.163*cos(.27*i);
      box(slab,x,y,.271,.156,.167-i*.003,.118,bone).rotation.z=-.22*sin(.27*i);
      if(i>4&&i<16)beam(slab,x,y,.29,x+.17,y-.59*sin(PI*(i-3)/14),.31,.031,bone);
    }
    poly(slab,[[-2.14,2.65],[-2.48,2.59],[-2.82,2.31],[-2.75,2.18],[-2.16,2.35]],.313,bone);
    disc(slab,-2.343,2.49,.36,.082,'#634c49',8);
  }
  for(let j=0;j<6;j++){
    const x=3.25*j,st=tab(x,high,-9.529,j<2?-2:j*.91-1,1.21);
    box(st,0,1.66,0,3.22,3.32,.36,pick(['#7ebec2','#d7754b','#dc9266','#7d96ba']));
    poly(st,[[-1.623,3.31],[0,4.87],[1.623,3.31]],.26,j%2?red:sun);
    for(let i=-2;i<=2;i++)box(st,i*.56,2.04,.33,.39,1.97,.14,i%2?teal:ivory);
    const g=tab(x,high,-5.943,j<3?-2:j*.917,1.13);
    for(let i=0;i<10;i++){
      const y=q=>4.57-.54*sin(q*PI/10);
      beam(g,.325*i,y(i),0,.325*(i+1),y(i+1),0,.019,iron);
      if(i%2)poly(g,[[i*.325,y(i)],[(i+1)*.325,y(i+1)],[(i+.5)*.325,y(i)-.41]],.035,[sun,red,blue,pink][(j+i)%4]);
      else disc(g,.325*i,y(i)-.067,.02,.063,bulb)
    }
    if(j%2===0)cyl(g,0,3.96,0,.038,.045,1.28,iron);
    if(j%2===0)beam(g,0,3.43,0,0,3.33,-3.404,.039,iron)
  }
  for(const x of [-1.8,5.69,7.28,17.18,18.81]){
    const a=tab(x,high,-1.186,Math.min(x/1.4-3.85,x<18?.16:8.18));
    cyl(a,0,.33,0,.47,.334,.66,x<4?pink:teal,9);
    cyl(a,0,.62,0,.51,.51,.098,ivory,9);
    for(let i=-3;i<=3;i++){
      const y=1.09+.39*rand(),d=.175*i;
      beam(a,0,.61,0,d,y,0,.024,'#5f932d');
      for(let j=0;j<5;j++)disc(a,d+.08*cos(j*TAU/5),y+.1*sin(j*TAU/5),.083+i*.013,.089,i%2?sun:red,7);
      disc(a,d,y,.167,.061,ivory)
    }
  }
  function stone(g,x,y,z,r,h,c,relief=false){
    const a=group(g,x,y,z);
    a.rotation.y=rand()*PI;
    const core=cyl(a,0,h*.4,0,.87*r,r,h*.8,c,7);
    core.scale.z*=.88;
    cyl(a,0,h*.875,0,.56*r,.87*r,h*.23,'#ab8662',7).scale.z*=.88;
    for(let j=0;j<5;j++){
      if(relief){
        const i=[0,1,3,4,6][j]*TAU/7,b=i+TAU/7;
        const cut=poly(a,[[.27,.24],[.45,.38],[.36,.51],[.68,.64],[.433,.44]],.009,'#634d3d',.011);
        const p=cut.geometry.attributes.position;
        for(let q=0;q<p.count;q++){
          const u=p.getX(q),v=p.getY(q),k=r*(1-.13*v/.8)+.009+p.getZ(q);
          p.setXYZ(q,k*lerp(sin(i),sin(b),u),h*v,.88*k*lerp(cos(i),cos(b),u))
        }
        cut.geometry.computeVertexNormals();
        continue
      }
      const f=group(a);f.rotation.y=TAU*j/5;
      poly(f,[[0,h*.24],[.14*r,h*.38],[.073*r,h*.51],[.31*r,h*.64],[.08*r,h*.44]],.898*r,'#634d3d')
    }
  }
  for(const s of both){
    for(let j=0;j<41;j++){
      const x=41+2.43*j,inner=Z(x)+s*4.74,h=H(x),at=(x-43)/1.4+21.5;
      const recess=x>=126?.78:x>66&&x<73?2.15:x>90&&x<101?1.76:x>53&&x<67?1.06:s>0&&x>=48&&x<=54?1.56:0;
      const g=tab(x,h-.034,inner+s*(s<0&&x>=126?0:recess)+(s<0&&x>82&&x<92?-2.83:s>0&&x>76&&x<79?1.82:0),at,1.52,s);
      const cliff=s<0&&x>=126?group(g,0,0,s*recess):g;
      stone(cliff,0,0,s*.56,1.75,1.29+rand()*2.04,pick(['#7a5347','#785947','#756253','#9a755e']),x>=66&&x<84);
      stone(cliff,-.51,0,s*3.25,2.47,4.23+rand()*3.57,'#706658',x>=66&&x<84);
      if(x<54||x>=67&&x<83||x>=126){
        const underJaw=(s>0&&j===15)||(s<0&&j===17);
        const tucked=x>66&&x<73;
        const nearLedge=(s>0&&j===14)||(s<0&&j===16);
        fern(x+(underJaw?.51:0),h+.204,inner+(tucked?1.89*s:s>0&&x>48&&x<54?2.7:underJaw?-.17*s:-1.04*s),
          (1.2+rand())*(underJaw?.43:tucked?.69:nearLedge?.57:1),at-.614);
        if(j%2===0)palm(x,h+1.63,inner+(j===36?.47:1.08+recess)*s,3.4+rand()*3.56,at+1.6)
      }
    }
  }
  {
    const wall=stageTab(70,3.32,Z(70),42.34,-PI/2,-1,2.17);
    for(const s of both){
      stone(wall,3.65*s,0,0,1.98,5.12,'#725347',true);
      for(let i=0;i<3;i++)stone(wall,(i+.42)*s,3.71,0,1.14,1.71+rand(),'#806459',true);
      const streams=Array.from({length:14},()=>Array.from({length:9},rand));
      const sheet=print(wall,0,0,0,1,3.6,(c,W,H)=>{
        const base=c.createLinearGradient(0,0,W,0);
        ['#9ed9da','#58aec4','#acdfe5','#6fbfce','#5cadc8','#90d9e4','#c2ebeb'].forEach((ink,i)=>base.addColorStop(i/6,ink));
        c.fillStyle=base;c.fillRect(0,0,W,H);
        for(let j=0;j<101;j++){
          const [a,b,r,d,e,f,h,m,n]=streams[j%14],q=j*1.671;
          const x=(j+.45+.35*sin(q))*W/101,y=((b+q)%1)*H;
          const width=(.004+.022*r)*W,run=(.061+.259*d)*H;
          c.fillStyle=['#28779967','#ffffffff','#edfdf56b','#d1fcff8b','#f9ffffac','#a5eafa86','#3874a646'][j%7];
          for(let i=-1;i<=1;i++){
            const top=y+i*H,dx=width*.59*sin(j*3.65);
            c.beginPath();c.moveTo(x,top);
            c.bezierCurveTo(x+dx+width*.4,top+run*.4,x-dx+width,top+run*.73,x+dx,top+run);
            c.bezierCurveTo(x-dx-width*.28,top+run*.71,x+dx-width*(.18+.37*a),top+run*.51,x,top);
            c.fill();
            for(let l=1;l<5;l++){
              c.beginPath();
              c.ellipse(x+width*.54*sin(l*q),top-run*.147*l*f,W*(.0015+.0027*e),H*(.002+.004*h+.007*m*n),0,0,TAU);c.fill()
            }
          }
        }
      },568);
      const geo=new T.BufferGeometry(),pos=[],uv=[],idx=[],N=56,M=30;
      for(let row=0;row<=M;row++){
        const t=row/M,dy=.193*t+.807*t*t;
        for(let col=0;col<=N;col++){
          const f=col/N;
          const rx=.51+.195*t+s*(1.61+1.41*f+(.5-f)*(.085-.24*t)+.028*sin(11*t+f*8));
          const fold=.048*cos(f*46+1.1*t)+.026*sin(f*114-t*1.9);
          const yy=4.925-4.949*dy+.15*(1-t)**5*cos(7*f);
          const zz=1.904+.726*t+fold-.037*cos(f*13);
          pos.push(rx,yy,zz);uv.push(f,1-t);
          if(row&&col){
            const i=row*(N+1)+col;
            if(s>0)idx.push(i-N-2,i-1,i,i-N-2,i,i-N-1);
            else idx.push(i-N-2,i,i-1,i-N-2,i-N-1,i)
          }
        }
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
      sheet.geometry=geo;sheet.scale.setScalar(1);sheet.receiveShadow=false;
      const flow=sheet.material.map;flow.wrapT=T.RepeatWrapping;
      sheet.material.emissiveMap=flow;
      sheet.material.emissive.setRGB(.34,.451,.434);
      animate(sheet,u=>{flow.offset.y=u*(1.041+.024*s)});
      streams.forEach(([a,b,r,d,e,f,h,m,n],j)=>{
        const v=(j+.5)/14,top=.51+s*(1.65+1.31*v);
        arc(wall,top,4.9+.15*cos(7*v),2.01+.058*b,.083+.065*a,.065+.131*b,'!#c5edec',10);
        const x=.705+s*(1.535+1.565*v),z=2.707+.088*f;
        const froth=group(wall,x,.062,z);
        arc(froth,0,0,0,.193+.071*m,.132+.131*h,'!#9ad4df',12);
        arc(froth,-.017,.021,.051,.148+.066*a,.082+.113*m,'!#d1f3ec',10);
        arc(froth,.011,.012,.088,.105,.034+.038*r,'!#fcfff3',12);
        animate(froth,u=>{froth.scale.y=1+.21*sin(j*2+u*7.7)+.13*sin(5.33*u+j)});
        for(let i=0;i<3;i++){
          const splash=group(wall);
          arc(splash,0,0,0,.013+.012*a,.022+.037*f,i?'!#d6fbfc':'!#a4e5eb',8);
          animate(splash,u=>{
            const v=(u*(1.51+.78*n+.21*i)+r+.34*i)%1;
            splash.position.set(x+(.55*d-.275)*v,.079+(1.52+1.42*a-.312*i)*v*(1-v),z+.057+.14*v);
            splash.rotation.z=(.12+.71*v)*(2*e-1);
            splash.scale.setScalar(max(.001,.99*sin(PI*v)))
          })
        }
        if(j%3===1){
          const ripple=group(wall,x,.083+.002*j,2.63);
          ripple.rotation.x=-PI/2;
          ring(ripple,0,0,0,.48,.028,'!#90dedd',22,PI*1.09,PI*1.91);
          animate(ripple,u=>{
            const v=.5+.5*sin(u*5.1+3*j);
            ripple.scale.set(.72+.29*v,.37+.23*v,.43)
          })
        }
      });
    }
    for(let i=0;i<11;i++){
      const x=i*.39-2,h=3.22+.236*rand();
      beam(wall,x,3.77,.29,x+.09,h,.32,.025,'#447940');
      poly(wall,[[x+.07,h+.1],[x-.075,h+.04],[x-.113,h-.14],[x+.087,h-.032]],.35,'#608338',.018)
    }
  }
  function dinosaur(parent,x,y,z,side,kind,begin,end){
    const a=group(parent,x,y,z),frill=kind===0,king=kind>=2;
    const upper=group(a);
    const skin=['#638867','#457772','#597983','#aa7042'][kind],scale=['#bcd397','#b5a576','#c4c7a4','#e4b87e'][kind];
    const shade=['#3e6042','#29424b','#324553','#68462c'][kind];
    const w=frill?.68:king?1.18:.91;
    a.scale.set(side*w,w,w);const head=group(upper);head.userData.dynamic=true;
    if(kind===1)head.scale.set(.91,.78,1);
    if(kind===2)head.scale.set(1.12,.87,1);
    if(kind===3)head.scale.set(.96,1.21,1);
    if(frill){
      const moss='#7e9d61',deep='#354e40',lichen='#cad18b',claw='#302d27';
      poly(a,[[-1.52,-.64],[-2.31,-.79],[-2.94,-1.07],[-3.47,-1.16],[-4.15,-1.09],[-4.71,-.93],[-4.37,-1.19],[-3.69,-1.36],[-3.21,-1.37],[-2.41,-1.21],[-1.64,-1.24]],-.089,skin,.175);
      poly(a,[[-1.65,-1.18],[-2.31,-1.14],[-3.21,-1.29],[-3.78,-1.31],[-4.41,-1.17],[-3.69,-1.36],[-3.21,-1.37],[-2.41,-1.21],[-1.64,-1.24]],-.067,moss,.023);
      for(let j=0;j<5;j++){
        const x=-2.22-.348*j,y=-1.157+.367*(1-ease(0,3,j)),len=.323-.035*j;
        poly(a,[[x,y],[x-.147,y-.022],[x+.024,y-len]],-.04,shade,.039)
      }
      poly(a,[[-2.29,-.87],[-2.11,-.66],[-1.76,-.517],[-1.25,-.494],[-.78,-.59],[-.39,-.86],[-.406,-1.13],[-.627,-1.345],[-1.01,-1.46],[-1.56,-1.39],[-1.98,-1.26],[-2.23,-1.073]],.061,skin,.311);
      poly(a,[[-1.831,-1.268],[-1.464,-1.28],[-.958,-1.305],[-.703,-1.203],[-.444,-.931],[-.406,-1.13],[-.627,-1.345],[-1.01,-1.46],[-1.56,-1.39]],.078,scale,.023);
      for(let j=0;j<6;j++){
        const x=-2.04+.178*j,y=-.626+.102*sin(j*.68);
        poly(a,[[x,y],[x+.102,y+.012],[x+.219,y-.429+.034*cos(2*j)],[x+.04,y-.207]],.093,shade,.037)
      }
      for(const n of both){
        const near=n===1,base=group(a,-1.55-.278*n,0,near?.173:-.229);
        const main=near?'#729663':'#4a7052',mid=near?moss:'#5c7559',dark=near?shade:deep;
        poly(base,[[-.432,-1.021],[-.346,-.809],[-.158,-.679],[.052,-.712],[.236,-.867],[.348,-1.164],[.553,-1.41],[.531,-1.591],[.269,-1.67],[-.079,-1.456],[-.318,-1.27]],0,main,.134);
        poly(base,[[-.436,-1.058],[-.319,-1.219],[.114,-1.379],[.428,-1.559],[.281,-1.642],[-.125,-1.437],[-.347,-1.273]],.018,dark,.026);
        poly(base,[[-.249,-.814],[-.092,-.916],[.146,-1.027],[-.039,-.845],[.092,-.91],[-.011,-.761],[-.137,-.736]],.022,mid,.026);
        for(let j=0;j<4;j++){
          const x=-.37+.128*j,y=-1.016-.106*j;
          poly(base,[[x,y],[x+.067,y+.108],[x+.292,y-.078]],.038,dark,.029);
          arc(base,x+.195,y+.082,.048,.037,.018,near?lichen:mid,7)
        }
        poly(base,[[.31,-1.445],[.495,-1.427],[.506,-1.601],[.07,-1.859],[-.129,-2.08],[-.23,-2.095],[-.25,-2.002],[-.064,-1.758],[.069,-1.557]],-.028,main,.103);
        poly(base,[[.463,-1.613],[.07,-1.859],[-.129,-2.08],[-.23,-2.095],[.037,-1.764]],-.009,dark,.027);
        poly(base,[[-.25,-2.004],[-.133,-1.956],[-.034,-2.302],[.12,-2.492],[.062,-2.572],[-.075,-2.533],[-.158,-2.33],[-.236,-2.163]],.023,mid,.107);
        for(let j=0;j<5;j++){
          const x=-.212+.042*j,y=-2.094-.079*j;
          poly(base,[[x,y],[x+.103,y+.043],[x+.123,y+.02],[x+.018,y-.034]],.045,dark,.028)
        }
        poly(base,[[-.108,-2.31],[-.274,-2.272],[-.295,-2.394],[-.22,-2.34],[-.117,-2.395]],.04,claw,.071);
        for(let j=-1;j<=1;j++){
          const digit=group(base,0,0,j*.053);digit.rotation.y=-j*.382;
          const len=j===0?.464:j<0?.364:.283;
          poly(digit,[[-.078,-2.477],[.074,-2.43],[.178,-2.5],[len,-2.503],[len+.042,-2.579],[len,-2.63],[-.018,-2.63],[-.084,-2.576]],.072,main,.085);
          poly(digit,[[len-.073,-2.54],[len+.048,-2.517],[len+.159,-2.573],[len+.189,-2.63],[len+.051,-2.604],[len-.031,-2.63]],.086,claw,.08);
          poly(digit,[[len-.016,-2.535],[len+.046,-2.521],[len+.143,-2.577]],.1,lichen,.022)
        }
      }
      for(const n of both){
        const arm=group(a,n>0?-.774:-.591,n>0?-.963:-.897,n>0?.226:-.218);
        const limb=n>0?moss:'#456043';
        poly(arm,[[-.14,.079],[-.019,.14],[.097,.114],[.163,-.098],[.066,-.383],[.431,-.476],[.487,-.61],[.241,-.62],[-.137,-.517],[-.185,-.333]],0,limb,.189);
        poly(arm,[[-.139,.073],[-.039,-.133],[-.086,-.379],[.042,-.487],[.354,-.561],[.251,-.623],[-.137,-.517],[-.185,-.333]],.017,shade,.027);
        poly(arm,[[.106,-.402],[.383,-.468],[.427,-.522],[.224,-.495]],.024,lichen,.029);
        for(let j=0;j<3;j++){
          const hand=group(arm,.323+.077*j,-.542,-.06+.039*j);
          hand.rotation.z=(j-1)*.222;
          const len=j===1?.325:j===0?.231:.254;
          poly(hand,[[-.062,.043],[.029,.075],[.101,-.047],[.07,-len+.065],[-.002,-len+.052],[.003,-.108]],.04,limb,.05);
          poly(hand,[[.014,-len+.124],[.079,-len+.089],[.018,-len-.017],[-.089,-len-.055],[-.017,-len+.019]],.056,claw,.053);
          poly(hand,[[.021,-len+.113],[.071,-len+.086],[.017,-len+.031]],.071,lichen,.029)
        }
        animate(arm,(u,t)=>{arm.rotation.z=(n<0?.27:-.19)+.071*sin(3.53*u+n)+.155*band(t,begin,end,.86)})
      }
      arc(head,-.65,.11,-.383,1.433,1.363,'#284e48',44);
      for(let i=0;i<22;i++){
        const t=TAU*i/22,p=q=>[-.65+1.44*cos(q),.11+1.37*sin(q)],b=q=>[-.65+.72*cos(q),.11+.57*sin(q)];
        poly(head,[[-.47,0],p(t),p(t+.268)],-.34,i%2?'#44a396':'#236466');
        poly(head,[b(t),p(t+.065),b(t+.22)],-.33,i%3?'#f1be81':'rgb(174,32,72)')
      }
      for(let j=0;j<2;j++)poly(head,[[-.44,.29],[-.26+.38*j,.99],[.32+.3*j,.28]],.04+j*.06,'#d69145')
    }
    if(king||kind===1){
      poly(a,[[-4.98,-3.5],[-3.85,.32],[-2.83,.83],[-1.19,.53],[-.47,-.2],[-1.15,-1.53],[-2.31,-2.79]],-.2,shade,.58);
      for(let j=0;j<7;j++)poly(a,[[-3.91+j*.41,.3],[-3.54+j*.41,1.16-.052*j],[-3.17+j*.41,.51]],-.19,skin)
    }
    if(frill){
      poly(upper,[[-1.527,-.804],[-1.294,-.091],[-1.042,.33],[-.555,.395],[-.227,.218],[.021,-.321],[-.037,-.689],[-.38,-.878],[-.486,-1.13],[-.876,-1.229],[-1.288,-1.14]],-.046,skin,.243);
      poly(upper,[[-.877,-1.225],[-.659,-.927],[-.437,-.691],[-.07,-.53],[-.037,-.689],[-.38,-.878],[-.486,-1.13]],-.027,scale,.028)
    }else{
      poly(upper,[[-2.31,-1.99],[-1.77,.13],[-1.05,.54],[-.23,.24],[.12,-.52],[-.37,-1.31],[-1,-2.23]],-.09,skin,.47);
      poly(upper,[[-1,-2.23],[-.79,-1.42],[-.11,-.63],[.12,-.52],[-.37,-1.31]],-.023,scale);
    }
    const jaw=group(head,-.36,-.18,.025);jaw.userData.dynamic=true;
    poly(jaw,[[0,.12],[2.06,.023],[1.88,-.31],[.61,-.45],[.12,-.31]],0,scale,.51);
    poly(jaw,[[0,.096],[1.94,.03],[1.74,-.053],[.27,-.17]],.044,'#933c3e');
    poly(head,[[-.78,-.38],[-1,.36],[-.49,.71],[.04,.78],[.52,.47],[1.43,.33],[1.73,.17],[1.69,-.14],[1.43,-.24],[.58,-.2],[-.03,-.11],[-.44,-.28]],.113,skin,.68);
    poly(head,[[-.42,-.172],[.66,-.139],[1.62,-.204],[1.43,-.016],[.56,.021],[-.24,.005]],.152,'#783639');
    poly(head,[[.27,.19],[.68,.34],[1.12,.22],[.71,.031]],.163,shade);
    poly(head,[[-.99,.32],[-.45,.69],[.32,.54],[-.18,.48],[-.69,.08]],.163,shade);
    for(let i=0;i<13;i++){
      const d=i*.136,len=i%3===1?.227:.128;
      poly(head,[[-.16+d,-.073],[-.049+d,-.102],[-.138+d,-.08-len]],.172,ivory);
      poly(jaw,[[.19+d,.015],[.305+d,.013],[.279+d,len*.87]],.085,ivory)
    }
    for(let i=0;i<24;i++)disc(head,-.88+.48*rand(),-.18+rand()*.51,.18+rand()*.02,.012+.038*rand(),scale,6);
    disc(head,-.17,.36,.203,.203,shade,9);disc(head,-.17,.36,.235,.131,'!#ffac33');
    arc(head,-.17,.36,.279,.036,.108,char);disc(head,-.13,.417,.302,.029,bulb);
    arc(head,1.38,.18,.19,.114,.057,shade);
    poly(head,[[-.46,.61],[.011,.431],[.17,.41],[-.07,.613]],.254,scale);
    const web=group(head,-.39,-.14,-.034);web.userData.dynamic=true;
    poly(web,[[-.11,.03],[.74,.01],[.42,-.77],[.09,-.61],[-.1,-.22]],0,'#822f37',.119);
    poly(web,[[.02,.01],[.49,-.07],[.36,-.58]],.046,'#cd7062');
    poly(jaw,[[.11,.01],[1.63,.036],[1.05,.13],[.43,.176]],-.079,'#bf645c');
    if(kind===3){
      poly(head,[[-.87,.44],[-.55,.86],[.02,.94],[.49,.48],[.08,.55],[-.34,.73]],.177,'#c99357');
      poly(head,[[.75,.23],[1.35,.43],[1.72,.23],[1.81,-.14],[1.58,-.156],[1.52,.14]],.144,skin);
      for(let j=0;j<8;j++){
        const d=j*.177;
        poly(upper,[[-1.61+d*.54,-.2-d],[-.94+d*.22,-.44-d],[-1.68+d*.48,-.41-d]],.046,shade)
      }
    }else if(kind===2){
      for(let j=0;j<12;j++){
        const d=.17*j;
        poly(head,[[-1.26+d,.41],[-1.46+d,.84+.24*sin(2.9*j)],[-.98+d,.38]],-.07,scale)
      }
      poly(head,[[-.59,.61],[-.34,.88],[.33,.49],[.21,.365]],.261,'#b4c0ae');
      poly(head,[[1,.29],[1.35,.59],[1.53,.26]],.117,skin)
    }else if(kind===1){
      poly(head,[[-1.03,.36],[-.21,.56],[.63,.29],[-.34,.38]],.179,'#5dd8e0');
      for(let j=0;j<6;j++){
        const d=.181*j;
        poly(upper,[[-1.63+.55*d,-.23-d],[-.98,-.47-d],[-1.76+.59*d,-.42-d]],.04,'#94ac83')
      }
    }
    const active=t=>band(t,begin,end,.86);
    animate(upper,(u,t)=>{
      const l=active(t)*ease(0,.34,u);
      upper.rotation.z=.077*sin(2.9*u)+.09*l;
      head.rotation.z=.092*cos(2.29*u)-.11*l;
      jaw.rotation.z=-.09-.73*l*(.8+.2*cos(u*6.4));
      web.scale.y=.14+.86*l;
      upper.position.x=(kind===1?1.44:king?1.51:.47)*l-.31;
      upper.position.y=.12*sin(2.3*u)+.09*l
    });
    if(frill){
      const jet=group(head,1.459,-.765,.005);
      for(let i=0;i<20;i++){
        const f=group(jet),speed=1.23+rand()*.52;
        disc(f,0,0,0,.047+rand()*.037,'!#c7ffff',7);
        animate(f,(u,t)=>{
          const v=(u*speed+i/20)%1;
          f.position.set(3.64*v,.064+1.09*v-2.934*v*v,1.26*v);
          const size=ease(.25,.89,active(t))*ease(0,.5,u)*sin(PI*v)**.47;
          f.visible=size>.001;f.scale.setScalar(max(.001,size))
        })
      }
    }
    return a
  }
  for(const [x,s,at,begin] of [[77,1,48,53.54],[82,-1,51.92,57.07]]){
    const g=stageTab(x,3.36,Z(x)+3.51*s,at,-PI/2-.23*s);
    stone(g,0,0,0,1.37,.551,'#836348',true);
    cyl(g,0,.491,0,1.061,1.209,.158,'#8d6b52',10).scale.z*=.79;
    cyl(g,0,.592,0,.992,1.068,.078,'#ad895f',10).scale.z*=.8;
    dinosaur(g,-s*.622,2.42,.18,-s,0,begin,begin+1.74)
  }
  {
    const gyro=stageTab(86.16,3.36,Z(86.16)-3.63,54.28,-heading(86.16));
    box(gyro,0,.39,.04,6.19,.69,.97,'#858579');
    box(gyro,0,2,-1.11,7.36,4.19,.31,'#bcb49e');
    const orb=group(gyro,-.74,1.81,0);orb.rotation.z=-.35;
    for(let i=0;i<4;i++){
      const ringPlane=group(orb);ringPlane.rotation.y=i*.69;
      ring(ringPlane,0,0,0,1.19,.12,i%2?navy:teal,31,.12,TAU-i*.41)
    }
    box(orb,.21,.072,0,.3,1.31,.53,iron);box(orb,-.26,-.5,0,.86,.22,.51,teal);
    label(gyro,'GYROSPHERE',-.92,.736,1.07,2.48,.398,ivory,'bold Georgia','#614134');
    label(gyro,'RAPTOR LOOKOUT POINT',-.92,.422,1.074,2.45,.249,ivory,'bold Arial','#876e52');
    for(let j=-1;j<=1;j++)beam(gyro,1.47+.3*j,2.02,-.851,2.21+.41*j,3.28+j*.32,-.855,.043,'#90432a');
    label(gyro,'PREDATOR',1.94,1.59,-.78,2.94,.47,teal,'900 Arial');label(gyro,'COVE',1.94,1.11,-.78,1.56,.47,teal,'900 Arial');
    const g=stageTab(92.45,3.31,Z(93.28),57.427,-PI/2,-1,1.86);
    g.userData.sweep=.29;
    for(const s of both){
      box(g,s*3.21,2.41,0,1.85,5.04,1.416,'#dfd1ae');
      for(let i=0;i<6;i++)box(g,s*3.21,i*.8,.76,1.83,.035,.036,'#aa966c');
      for(let j=0;j<4;j++)beam(g,s*(3.797-.215*j),2.2,.83,s*(3.205-.208*j),3.66,.83,.032,'#933027');
      if(s===-1){
        box(g,s*3.21,1.61,.873,1.79,.913,.06,char);
        label(g,'INDOMINUS REX',s*3.21,1.836,.927,1.49,.171,ivory,'bold Arial');
        label(g,'▲ ESCAPED ▲',s*3.21,1.464,.927,1.58,.387,'!#fff6ed','bold Arial',red);
      }
      const lamp=glow(g,3.22*s,1.62,1,2.36,'#ff391c');
      animate(lamp,u=>{lamp.material.opacity=.49+.36*sin(8.71*u)})
    }
    box(g,0,4.59,0,5.19,.89,1.49,'#e9d6ac');
    label(g,'INDOMINUS REX',0,4.57,.82,4.19,.561,'!#ffffff','bold Arial')
  }
  for(let i=0;i<22;i++){
    const x=94.31+i*.958,y=H(x)-.12,z=Z(x);
    const a=stageTab(x,y,z,58.933+i*.36,-PI/2,-1,1.73);
    const dark=x>101,h=5.74+.48*sin(i);
    a.userData.sweep=.39;
    for(const s of both){
      const breach=s===1&&(i===3||i===4||i===5);
      if(dark){
        const backing=i===7?group(a):a;
        if(i===7){backing.position.z=-.21;backing.scale.z=.30}
        stone(backing,s*4.26,-.44,0,1.73,h+1.46,'#303650');
        cyl(a,s*(.61+rand()*1.65),h+.3,0,.51,.04,1.31,'#334454',6)
      }else{
        box(a,s*3.79,2.91,0,.32,6.71,.882,iron);
        if(!breach){
          box(a,s*3.47,2.38,0,.19,2.7,.88,'#42646c');
          for(let j=0;j<6;j++)box(a,s*3.21,.25+j*.32,0,.15,.16,.857,navy)
        }
      }
      if(breach){
        beam(a,3.03,.024,0,3.03,i===4?.55:.35,0,.116,silver);
        beam(a,3.03,3.27,0,3.03,3.63,0,.116,silver)
      }else beam(a,s*3.03,.024,0,s*3.03,3.63,0,.116,dark?'#344450':silver);
      beam(a,s*3.03,3.63,0,s*2.14,5,0,.119,dark?'#475764':silver);
      if(i%3===0&&!breach){
        box(a,s*2.94,2.78,.12,.21,.47,.18,dark?'!#5acfff':'!#ff5035');
        glow(a,s*2.93,2.78,.32,1.41,dark?'#34bfff':'#ff4226')
      }
    }
    box(a,0,5.05,0,4.51,.23,.22,navy);
    box(a,0,5.86,0,8.15,.32,.88,dark?'#242736':'#65747c');
    if(i%3===0&&i<12){
      for(const x of [-.89,.89])beam(a,x,4.65,0,x,5.09,0,.031,iron);
      box(a,0,4.23,0,2.38,1.09,.22,iron);
      if(i===0){
        label(a,'TYRANNOSAURUS REX',0,4.36,.14,2.22,.313,ivory,'900 Arial');
        label(a,'K I N G D O M',0,4.029,.14,1.556,.268,ivory,'bold Arial');
      }else{
        box(a,0,4.27,.14,2.13,.77,.033,'!#503a65');
        poly(a,[[-.38,4.09],[0,4.69],[.38,4.09]],.194,'!#ff978c');
        label(a,'!',0,4.32,.244,.256,.39,char,'900 Arial');
      }
    }
  }
  {
    const g=stageTab(97.64,H(97.64),Z(97.64)+3.04,62.57,-2.16);
    const shards=group(g,0,0,-.467);
    for(let i=-5;i<=5;i++){
      const a=i*.58,q=1.32+rand()*.44;
      poly(shards,[[q*cos(a),2.22+q*sin(a)],[2.02*cos(a+.43),2.22+2.02*sin(a+.43)],[1.98*cos(a-.23),2.22+1.98*sin(a-.23)]],0,'#81bfbd');
    }
    dinosaur(g,.79,1.99,.28,-1,1,68.15,70.13)
  }
  for(const [x,s,type,start,stop] of [[109.7,-1,2,74.85,77.66],[114.16,1,3,78.91,81.64]]){
    const g=stageTab(x,H(x),Z(x)+s*2.93,start-6.31);
    dinosaur(g,0,2.35,.21,-s,type,start,stop)
  }
  {
    const g=stageTab(114.8,H(114.8),Z(114.8),58.06);
    const shutter=group(g);
    box(shutter,0,0,0,5.95,5.66,.32,'#222c3a');
    for(let j=0;j<18;j++)box(shutter,0,j*.303-2.6,.19,5.93,.071,.14,navy);
    animate(shutter,(_,t)=>{shutter.position.y=2.77+5.62*ease(81.35,83,t)});
    for(const s of both){
      const spray=group(hull);
      for(let j=0;j<8;j++){
        const a=group(spray,1.83+.16*j,0,s*(.98+j*.08));
        for(let i=0;i<18;i++)disc(a,rand()*.79,rand()*2.38,(rand()-.5)*2.54,.062+rand()*.162,i%2?'!#b9eff4':'!#efeee4',9);
        a.rotation.y=-PI/2;
        animate(a,(_,t)=>{
          const u=clamp((t-86.01-.04*j)/1.99);
          a.visible=u>0&&u<1;
          a.scale.setScalar(Math.max(.0001,sin(PI*u)));a.position.y=1.54*sin(PI*u)-u*1.29;
          a.position.x=2.62-1.94*u
        })
      }
    }
    const exit=stageTab(142,0,Z(142),79.1);
    for(const s of both)box(exit,s*3.87,2,0,2.31,4.4,1.29,'#e2d8ba');
    box(exit,0,4.05,0,10.45,1.03,1.71,'#ead9bc');
    box(exit,0,4.65,0,10.79,.23,1.83,navy);
    box(exit,0,4.19,.91,10.45,.089,.06,char);
    box(exit,0,2.13,-4.56,15.5,4.38,1.21,'#7c8274');
    for(let j=-2;j<=2;j++){
      box(exit,j*2.21,1.72,-3.86,2.18,3.43,.15,navy);
      box(exit,j*2.21,1.92,-3.76,2,2.49,.13,teal);
      for(const s of both)box(exit,j*2.21+.97*s,1.6,-3.48,.196,3.62,.56,'#d5c9b2');
      box(exit,j*2.21,3.21,-3.53,1.87,.14,.21,bulb);
      box(exit,j*2.21,.42,-3.05,2.23,.246,1.53,'#cd9563')
    }
    for(let i=-2;i<=2;i++){
      const b=group(exit,i*5,0,-8);
      const h=7+rand()*6;
      box(b,0,h*.5,0,5.05,h,1.76,'#d5bda0');
      for(let j=0;j<5;j++)box(b,0,h-.62-j*.94,.95,4.78,.51,.21,j%2?teal:'#769a9d')
    }
  }
  for(const s of both)for(let j=0;j<27;j++){
    const x=37+4*j,h=H(x),z=Z(x)+s*(7.88+rand()*1.45);
    const g=group(world,x,h,z);
    const height=6.6+rand()*6.1;
    stone(g,0,-4,0,3.15,height,'#626956');
    const b=group(g,0,height*.77-.6,0);
    for(let i=0;i<10;i++){
      const a=group(b,rand()-.5,-rand()*2,rand()-.5);a.rotation.y=i*2.399;
      const r=2.6+rand()*1.57;
      const hue=pick(['#477237','#658b49','#375e4b','#688840']);
      poly(a,[[0,0],[.28*r,r*.37],[.67*r,r*.48],[r,r*.34],[.79*r,.28*r],[.52*r,.33*r],[.74*r,.21*r],[.39*r,.23*r],[.2*r,r*.11]],0,hue);
      poly(a,[[0,0],[.28*r,.27*r],[.67*r,.44*r],[.42*r,.29*r]],.025,'#98ad5b');
    }
    if(x>119&&x<140)palm(x,1.26,s*5.98,7.5+rand()*2.2,76+j*.13)
  }
  for(const x of [93.19,100.17,105.43]){
    const a=stageTab(x,H(x),Z(x),x===93.19?53.177:54.047);
    for(const s of both){
      box(a,s*5.35,3.2,-1.05,4.61,7.47,1.7,'#888978');
      for(let j=0;j<8;j++)box(a,s*5.36,j*.78,-.17,4.55,.028,.21,'#666658')
    }
    box(a,0,6.45,-.97,11.76,2.25,1.37,'#a6a38b');
    for(let j=-7;j<=7;j++)box(a,j*.75,6.44,-.2,.66,1.29,.2,teal);
    box(a,0,7.56,-.44,11.98,.25,1.32,'#4f665f')
  }
  return {duration:93.5,chapters:[[0,'Super Silly Fun Land'],[5.8,'Springfield'],[14,'The Starway'],[22,'Jurassic World'],[30,'All aboard'],[39,'Mosasaurus Lagoon'],[49.5,'Behind the falls'],[53.5,'The jungle'],[61,'Predator Cove'],[68,'Containment'],[76,'The caverns'],[83,'The plunge']],route,camera};
};

'use strict';
window.PaperWalks.river=function(k){
  const {T,world,group,box,poly,beam,cyl,disc,glow,print,label}=k;
  const intro=15;
  const tab=(x,y,z,at,...args)=>k.tab(x,y,z,at+intro,...args);
  const animate=(a,f)=>k.animate(a,(u,t,q)=>f(u,t-intro,q));
  const pi=Math.PI, {sin,cos,abs}=Math, clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
  const ramp=(u,d=.8)=>u<-d?0:u>d?u:(u+d)**2/(4*d);
  const travel=(t,a,b,d=.8)=>(ramp(t-a,d)-ramp(t-b,d))/(b-a);
  const pick=(n,p)=>p[Math.floor(n*p.length)%p.length];
  let seed=840;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const limestone='#ffe6b7',sand='#d8ad82',edge='#ac765b',iron='#215052',glass='#578e94',wood='#82452f',jade='#236962';
  const bulb='!#ffde84',water='#207d77',tile='#b84b36',cream='#fff0cb';
  const rise=x=>Math.max(.05,(x-7.66)*.694)+4.8*smooth(23,34,x)+2.5*smooth(34,45,x);
  const deck=z=>.024+2.18*sin(pi*clamp(z/10))**1.48;
  const stopX=32;
  const riverZ=x=>-7.8*smooth(45,62,x)+5.1*smooth(66,84,x);
  const riverAngle=x=>Math.atan2(riverZ(x+.35)-riverZ(x-.35),.7);
  function boat(t){
    const depart=ramp(t-32.2,1.37)-ramp(t-66,1.94);
    const x=stopX-1.32*(ramp(29-t,1.4)-ramp(6.72-t,2.38))+1.51*depart;
    const z=riverZ(x)+5.05+.37*sin(t*.36)*(1-smooth(20,28,t))+2.54*(smooth(21.4,29,t)-smooth(32,37.2,t));
    return {x,z,y:-.05+.019*sin(t*2.6),yaw:-riverAngle(x)+.085*cos(t*.36)*(smooth(24,28,t)-1)-.31*sin(pi*smooth(20,30,t))+.49*sin(pi*smooth(32,37.2,t))};
  }
  function route(sec){
    const t=sec-intro;
    const b=boat(t),boarding=smooth(29.75,31.88,t);
    const stairs=travel(sec,7.28,14.87,.48);
    let x=-6.4*(1-stairs)+23*travel(t,0,16,.88)+9*travel(t,23.6,29.85,.8);
    let z=6.6*(1-travel(sec,1.67,7.29,.65))+.38*sin(t*.42)*sin(pi*clamp(t/15.5))+10*travel(t,16,23.6,.73);
    const tread=(x+5.62)/(5.52/18),u=clamp(tread/18);
    const stair=smooth(-1.83,-.14,tread)*(1-smooth(18.1,19.6,tread));
    const landing=Math.min(17,Math.max(0,Math.floor(tread)));
    const ground=t<0?.031+3.24*(1-u)+.009*smooth(-.9,0,t):deck(z)+.016;
    const contact=tread>=0&&tread<18?
      {x:-5.62+(landing+.5)*5.52/18,y:3.24-.18*(landing+.5),z}:undefined;
    const boardingHeight=ground+(.099-ground)*smooth(.33,.47,boarding)
      +(b.y+.13-.099)*smooth(.93,1,boarding);
    return {x:x+(b.x-x)*boarding,z:z+(b.z-z)*boarding,
      stair,tread:stair>0?tread:undefined,contact,
      contactOpacity:contact?.83*smooth(0,.15,tread-landing)*smooth(1,.85,tread-landing):1-stair,
      steady:Math.max(stair,smooth(43.7,44.5,sec)-smooth(47.2,48.4,sec)),
      y:boardingHeight,pose:t>=31.88?'ride':'walk',
      face:1-smooth(6.72,8.72,sec)+smooth(29.05,30.13,t)-smooth(44,48,t)};
  }
  function camera(sec,p){
    const t=sec-intro;
    const bend=smooth(9.3,17.5,t)-smooth(21,27.8,t);
    const early=smooth(.8,7,sec),land=smooth(6.1,11.9,sec),widen=smooth(12,16.5,sec);
    const a=.21+.08*sin(t*.21)-1.19*bend;
    const r=8.67+2.05*bend+1.58*smooth(18,22,t);
    const h=5.39+2.51*bend+.38*cos(t*.29)+.92*smooth(19,25,t);
    const forward=smooth(14,17,t)-smooth(21.5,25,t);
    const base=[p.x+sin(a)*r,p.y*.62+h,p.z+cos(a)*r];
    const aim=[p.x+1.07-.8*forward,p.y*.78+1.21,p.z-1.14+1.71*forward];
    const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
    if(sec<19)return {
      eye:mix(mix([-11.36+1.91*early,8.48-1.64*early,7.71-2.8*early],[p.x+1.14,p.y+3.28,3.48],land),base,widen),
      aim:mix(mix([4.03-9.67*early,1.33+2.1*early,5.05-5*early],[p.x+.42,p.y+.89,0],land),aim,widen),
      fov:51.8-13.43*widen
    };
    const cruise=smooth(28.7,36.2,t),outer=smooth(42,48,t);
    const sail=p.x-5.72+outer*(2.81+2.61*sin((t-47)*.297));
    const ez=5+riverZ(sail)+1.55*(1-outer)+outer*(6.88+.63*sin(t));
    const targetZ=riverZ(p.x+1.36)+5-1.21*outer;
    const finish=smooth(56,67,t);
    return {
      eye:mix(base,[sail-5.17*finish,2.94+outer*(2.13+.47*sin(t*.8)+1.73*smooth(59,66,t)),ez-2.08*finish],cruise),
      aim:mix(aim,[p.x+1.62-outer+1.83*finish,.96+outer*.37,targetZ+1.32*finish],cruise),
      fov:38.37+1.24*bend+cruise*(12-8.78*outer)
    }
  }
  const color=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
  const clock=group(world);
  animate(clock,(_,t)=>{
    const dusk=smooth(24,57,t);
    k.sky.color.copy(color('#fff4da','#a1b9ed',dusk));k.sky.intensity=1.94-.68*dusk;
    k.keyLight.color.copy(color('#ffe5ad','#c2d7ff',dusk));k.keyLight.intensity=2.03-.91*dusk;
    k.edge.color.copy(color('#ffb270','#f2996d',dusk));
    world.fog.color.copy(color('#ffddb1','#514a74',dusk));world.background.copy(world.fog.color);
    world.fog.near=13+18*(1-smooth(-12,10,t));world.fog.far=43+34*(1-smooth(-12,10,t));
    world.fog.color.lerp(new T.Color(0xa7cad0),.73*(1-smooth(-11,16,t)));
    world.background.copy(world.fog.color);
  });
  box(world,50,-.63,5,150,.46,80,water);
  for(const bank of [-1,1]){
    const z=5+bank*3.78;
    box(world,15,-.44,z+bank*15,60,.85,30,'#d4a16e');
    const page=group(world);page.rotation.x=-pi/2;
    function ribbon(a,b,u,v,y,d,c){
      const pt=(x,r)=>[x,-(z+riverZ(x)+bank*r)];
      poly(page,[pt(a,u),pt(b,u),pt(b,v),pt(a,v)],y,c,d)
    }
    ribbon(44.494,45,-.12,.12,-.016,.408,edge);
    ribbon(44.494,45,-.19,.19,.014,.082,limestone);
    for(let i=0;i<68;i++){
      const x=45+i;
      ribbon(x,x+1,.086,14,-.0155,.829,'#c4966d');
      ribbon(x,x+1,-.086,.086,-.018,.405,edge);
      ribbon(x+.006,x+.994,-.16,.16,.024,.061,i%3?limestone:'#f4ce9a');
      for(let j=0;j<4;j++){
        const u=.174+j*.68;
        ribbon(x+.008,x+.992,u,u+.662,.005,.032,j%2?sand:'#dab079')
      }
    }
    for(let i=-7;i<45;i++){
      box(world,i,-.22,z,.976,.408,.24,pick(rand(),[edge,'#917260','#966953']));
      box(world,i,-.027,z,.984,.082,.38,pick(rand(),[limestone,'#f3c486',sand]));
    }
    for(let start=-12;start<45;start+=9){
      const width=start===42?3:9;
      const f=print(world,start+width/2,-.006,z+bank*1.96,width,3.5,(c,w,h)=>{
        c.fillStyle='#b68569';c.fillRect(0,0,w,h);
        for(let j=0;j<12;j++)for(let i=-1;i<17;i++){
          c.fillStyle=pick(rand(),['#d4a680','#e9c099','#e0b286','#d99d71','#d4a078','#edc494']);
          c.fillRect((i+(j%2)/2)*w/16,j*h/12,w/16-1.45,h/12-1.4)
        }
        c.fillStyle='#a46245';c.fillRect(0,h*.12,w,5);c.fillRect(0,h*.85,w,5)
      },768); f.rotation.x=-pi/2;
    }
  }
  for(let j=0;j<16;j++){
    const a=group(world,0,-.382+j*.0008,0);
    for(let i=0;i<49;i++){
      const x=rand()*98-6,z=1.43+rand()*7.14+riverZ(x);
      box(a,x,i*.00013,z,.069+rand()*.62,.006,.024+rand()*.035,pick(rand(),['#6fae9d','#3c9d8e','#458e81','#9fcbac','#acd7cc','#3d9189']));
    }
    animate(a,(_,t)=>{a.position.x=.18*sin(t*1.3+j*.5);a.position.z=.044*cos(t+j)});
  }
  for(let i=0;i<30;i++){
    const a=group(world,3*i-1,-.359,1.67+rand()*.72+riverZ(3*i-1));
    const ink=pick(rand(),['!#e7a14b','!#f8cf7b','!#89d9da','!#ffd28d','!#ec8c77']);
    for(let j=0;j<16;j++){
      box(a,(rand()-.5)*.56,0,j*.148,.08+rand()*.54,.009,rand()*.077+.03,j%4===0?cream:ink);
    }
    animate(a,(_,t)=>{a.scale.z=(.3+.75*smooth(7,42,t))*(.86+.15*sin(i+2.16*t));a.position.x=3*i-1+.105*sin(i*2+t*2.4)});
  }
  const spill=document.createElement('canvas');spill.width=spill.height=96;
  const brush=spill.getContext('2d'),grad=brush.createRadialGradient(48,48,0,48,48,48);
  for(const [v,alpha] of [[0,.97],[.36,.76],[.72,.25],[1,0]])grad.addColorStop(v,'rgba(255,178,77,'+alpha+')');
  brush.fillStyle=grad;brush.fillRect(0,0,96,96);
  const lightMap=new T.CanvasTexture(spill);lightMap.colorSpace=T.SRGBColorSpace;
  function pool(x,z,at,w,d){
    const a=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:lightMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    a.position.set(x,.018,z);a.rotation.x=-pi/2;world.add(a);
    animate(a,(_,t)=>{a.material.opacity=.46*smooth(at+.62,at+1.36,t)*smooth(9,32,t)});
  }
  function bed(x,z,at,dir){
    const g=tab(x,.015,z,at,.94,dir);
    for(const [r,y,h,c] of [[.72,.14,.28,edge],[.772,.29,.098,limestone],[.689,.351,.035,'#805a37']]){
      const a=cyl(g,0,y,0,r,r*.91,h,c,16);a.scale.x*=1.58;a.scale.z*=.64;
    }
    const kind=(Math.floor(abs(x)*4)+1)%4;
    for(let j=-1;j<=1;j++){
      const a=group(g,j*.55,.36,0);
      a.scale.y=.74+.44*(.5+.5*cos(x+j*2.2));
      if(kind===1||kind===2&&j===0){
        for(let i=0;i<17;i++){
          const f=group(a);f.rotation.y=i*2.399;
          const len=.38+.29*cos(i*13+j)**2;
          const lean=.114+.216*sin(i*1.23)**2;
          poly(f,[[0,i*.001],[lean*.28,len*.72],[lean,len],[lean*.64,len*.62],[.075,i*.001]],0,i%2?'#91b8a4':'#48827a',.017);
        }
        if(kind===1){
          beam(a,0,.04,0,.084,.92,0,.016,'#6c8d61');
          for(let l=0;l<6;l++)cyl(a,.061+.044*(l%2),.71+l*.048,.027,.022,.051,.089,l%2?'#eb7235':'#e95838',5);
        }
        continue;
      }
      for(let i=0;i<14;i++){
        const f=group(a);f.rotation.y=i*2.4;
        const d=.24+.13*sin(i*33+j),h=.32+.32*(.53+.5*cos(i*17+j));
        poly(f,[[0,0],[.16*d,h*.48],[.7*d,h],[d,h*1.04],[.88*d,h*.97],[.64*d,h*.42]],.01,'#398256',.021);
        poly(f,[[0,0],[.38*d,h*.56],[d,h*1.04],[.58*d,h*.48]],.033,i%3?'#9cb851':'#deb944',.013);
      }
      for(let i=-1;i<=1;i++){
        const d=i*.19-.041,h=.45+.13*cos(i+j*24);
        beam(a,0,0,.02,d,h,.127,.016,'#377454');
        for(let r=0;r<4;r++)disc(a,d+.072*cos(r*pi/2),h+.065*sin(r*pi/2),.142+.018*(i+1)+.004*r,.061,kind===3?(j===0?'#ff9488':'#fff0ae'):(j===0?'#ffb923':'#f3454a'),7);
        disc(a,d,h,.193+.018*i,.046,'#ffe87a',8)
      }
      animate(a,u=>{a.rotation.z=.054*(sin(j+u*1.73)-sin(j))})
    }
  }
  for(const [x,z] of [[5.29,-1.24],[10.44,-1.18],[14.92,-1.11],[20.88,-1.25],
    [19.31,11.77],[22.48,12.16],[25.62,11.73],[28.55,11.94],[31.19,12.08],[60.04,riverZ(60.04)+.23],[62.45,riverZ(62.45)+9.92]]){
    bed(x,z,x>44?43:(z>8?11+.67*(x-17):rise(x))+.65,z>8?1:-1)
  }
  function arch(g,x,y,z,r,w,c){
    const pts=[];
    for(let i=0;i<=20;i++)pts.push([x+(r+w)*cos(i*pi/20),y+(r+w)*sin(i*pi/20)]);
    for(let i=20;i>=0;i--)pts.push([x+r*cos(i*pi/20),y+r*sin(i*pi/20)]);
    poly(g,pts,z,c,.13);
  }
  function rail(g,x,y,z,w){
    for(let i=0;i<=w/.28;i++)box(g,x-w/2+i*.28,y+.34,z,.024,.66,.034,iron);
    box(g,x,y+.67,z,w+.06,.061,.065,iron);
    box(g,x,y+.11,z,w,.045,.046,iron);
  }
  function lamp(x,z,at){
    const g=tab(x,.02,z,at,.88,z>5+riverZ(x)?1:-1);
    if(x===8.87||x===19)g.userData.sweep=.16;
    cyl(g,0,.18,0,.075,.16,.36,iron);cyl(g,0,1.12,0,.042,.061,2.05,iron);
    cyl(g,0,2.22,0,.165,.1,.34,bulb,6);cyl(g,0,2.04,0,.16,.06,.12,iron);
    cyl(g,0,2.47,0,.029,.24,.19,iron,6);
    for(let i of [-1,1])beam(g,i*.095,2.03,.045,i*.15,2.39,.045,.015,iron);
    pool(x,z,at,3.82,2.85);
    const l=glow(g,0,2.22,.16,1.86,'#ffb344');
    animate(l,(u,t)=>{l.material.opacity=smooth(0,.4,u)*(.2+.59*smooth(12,26,t))});
  }
  function facade(x,w,h,style,n){
    const g=tab(x,.002,-3.64,Math.min(37.01,rise(x)+(x<8?.42:.76)),1.36);
    const wall=['#e5aa7d','#d67950','#ffc57a','#f5d19c','#e89977'][n%5];
    box(g,0,h/2,-1.5,w,h,2.88,wall);
    for(const y of [h,h-.23,2.51,2.66])box(g,0,y,.026,w+.028,.128,.32,y===h?tile:limestone);
    const bays=Math.round(w/1.86),dx=w/bays;
    for(let i=0;i<bays;i++){
      const a=group(g,(i+.5)*dx-w*.5,0,0);
      box(a,0,1.22,.002,dx-.18,2.42,.12,'#704b47');
      box(a,0,1,.1,dx-.29,1.88,.1,n<3?glass:'!#d78750');
      box(a,0,1,.17,.061,1.86,.055,iron);
      for(const dir of [-1,1]){
        const d=dir*dx*.195;
        box(a,d,.28,.211,dx*.336,.397,.051,n%2?wood:iron);
        box(a,d,.283,.243,dx*.276,.302,.038,n%2?edge:glass);
        box(a,d,1.415,.196,dx*.362,.044,.062,iron);
        box(a,d,1.72,.199,.036,.56,.055,iron);
        box(a,dir*.104,.889,.227,.028,.187,.075,bulb);
      }
      if(n>3&&n<12){
        const l=glow(a,0,1.1,.435,2.62,'#ff9341',.26);
        animate(l,(u,t)=>{l.material.opacity=.217*smooth(0,.4,u)*smooth(13,27,t)});
      }
      for(const side of [-1,1]){
        box(a,side*(dx*.5-.076),1,.165,.145,2,.38,limestone);
        box(a,side*(dx*.5-.093),1.64,.265,.181,.173,.51,sand)
      }
      arch(a,0,1.56,.37,dx*.5-.169,.156,limestone);
      const floors=Math.max(1,Math.floor((h-2.7)/1.46)),fh=(h-2.9)/floors;
      for(let j=0;j<floors;j++){
        const y=2.71+fh*(j+.5);
        box(a,0,y,.043,dx*.69,fh*.76,.192,style?cream:edge);
        box(a,0,y,.152,dx*.57,fh*.63,.057,n>4&&rand()>.22?pick(rand(),['!#ffcc71','!#ffe495','!#fa9262']):pick(rand(),[glass,'#345f6d','#56747d']));
        box(a,0,y,.197,.044,fh*.68,.065,sand);box(a,0,y+.1,.213,dx*.57,.049,.056,sand);
        if(style)for(let d of [-1,1])box(a,d*dx*.376,y,.127,.17,fh*.68,.084,jade);
        box(a,0,y-fh*.35,.188,dx*.73,.097,.29,limestone);
      }
      if(style){
        const aw=group(a,0,2.34,.29);aw.rotation.x=.37;
        for(let m=0;m<9;m++){
          const col=m%2?cream:n%2?tile:jade;
          box(aw,(m-4)*dx/9,0,.44,dx/9,.049,.94,col);
          disc(aw,(m-4)*dx/9,-.04,.944,dx/18.4,col,10);
        }
      }
    }
    if(!style){
      box(g,0,2.65,.52,w,.16,1.19,edge);rail(g,0,2.71,1.09,w-.16)
    }
    if(n%2){
      for(let i=0;i<2*w;i++)cyl(g,i/2-w/2+.25,h+.15,-.23,.105,.105,.91,tile,8).rotation.x=-1.22;
    }
  }
  for(let j=5;j<8;j++)facade(-6+j*6.08,6.03,4.99+rand()*3.1,j%3,j);
  box(world,-9.67,-.24,5,6.63,.457,9.04,sand);
  box(world,-6.35,-.21,5,.24,.439,8.62,limestone);
  function gallery(x,z,w,angle,at,n){
    const pivot=group(world,x,0,z);pivot.rotation.y=angle;
    const g=k.tab(0,0,0,at,1.63,-1,pivot),bays=Math.round(w/2.14),dx=w/bays;
    const stone='#e6c7a5',frame='#94bac0';
    box(g,0,4.25,-1.47,w,8.5,2.87,'#b2a486');
    for(let j=0;j<bays;j++){
      const c=group(g,(j+.5)*dx-w/2,0,0);
      box(c,0,1.39,.017,dx-.022,2.77,.08,'#4b5c57');
      for(const s of [-1,1]){
        box(c,s*dx*.24,1.23,.084,dx*.396,2.46,.069,j%2?'#447874':'#b88a69');
        box(c,s*dx*.25,.43,.193,dx*.397,.7,.182,j%2?'#75483d':wood);
        for(let i=0;i<4;i++){
          const q=group(c,s*.52+.174*(i-1.5),.83,.215);
          cyl(q,0,.11,0,.056,.067,.164,pick(rand(),[cream,jade,tile,bulb]),7);
          cyl(q,0,.243,0,.036,.044,.134,iron,6)
        }
      }
      box(c,0,1.27,.17,.073,2.49,.094,wood);
      box(c,-dx/2,1.33,.215,.251,2.74,.63,stone);
      box(c,-dx/2,.43,.21,.319,.84,.71,edge);
      box(c,-dx/2,2.06,.214,.347,.25,.69,cream);
      arch(c,0,1.84,.39,dx/2-.18,.14,limestone);
      for(let y=0;y<5;y++){
        for(let i=0;i<2;i++){
          const d=(i-.5)*dx/2;
          box(c,d,3.55+y*1.03,.081,dx*.484,1.018,.13,pick(rand(),['#477f8c','#5596a0','#60909d','#6c9da8','#8bb5b5']));
          if((j+i+y+n)%3===1)poly(c,[[d-.49,3.09+y*1.03],[d-.49,3.5+y*1.03],[d+.13,4.01+y*1.03],[d+.49,4.01+y*1.03]],.164,'#96bfbc',.019)
        }
        box(c,0,3.01+y*1.03,.18,dx,.056,.152,frame)
      }
      for(let i=0;i<4;i++)box(c,(i/4-.5)*dx,5.62,.243,i%2?.036:.076,5.21,.097,i%2?frame:'#446670');
      for(const y of [2.9,5.08,8.16])box(c,0,y,.24,dx,.124,.282,frame);
      box(c,0,2.7,.21,dx,.26,.48,stone);
    }
    box(g,0,8.36,.15,w+.02,.23,.51,cream);
    for(const s of [-1,1])box(g,0,8.93,-1.38+s*.95,w+.096,.152,2.32,'#73a7af').rotation.x=s*.47;
    if(n===0){
      const sign=group(g,0,2.37,.69),letters='RIVERCENTER';
      for(let i=0;i<letters.length;i++){
        const arm=group(sign);
        arm.rotation.z=(5-i)*.249;
        box(arm,0,2.09,-.019*(i%2),.536,.68,.091,'#374f46');
        label(arm,letters[i],0,2.10,.067,.465,.526,'#fffbf1','bold Georgia');
      }
      for(const d of [-1,1])box(sign,d*2.01,-.24,.033,.087,1.36,.099,iron);
    }
  }
  gallery(-12.26,4.9,18.51,pi/2,-3,0);
  gallery(-4.56,-4.35,15.42,0,-3,1);
  gallery(7.68,-4.35,9.06,0,-2,2);
  gallery(16.71,-4.35,8.95,0,1.21,3);
  gallery(-4.56,14.15,15.42,pi,-3,5);
  gallery(7.68,14.15,9.06,pi,-2,4);

  for(const [x,z,at] of [[-3.3,-2.64,-16.9],[.09,-2.53,-13.91],[5.71,-2.46,-9.41],[8.57,-2.49,-7.51],[14.14,-2.54,-1.52],[18.96,-2.53,2.84],[-3.56,11.44,-17],[-.26,11.14,-13.24],[2.61,11.23,-10.92],[5.49,11.51,-7.3]])terrace(x,z,at,x<1?4:Math.floor(x*.31)%6);
  {
    const g=group(world,-6.4,3.24,0);
    box(g,-.038,-.18,.03,1.634,.36,1.83,limestone);
    box(g,.04,-.18,5.735,1.79,.36,9.58,limestone);
    for(let i=0;i<24;i++)box(g,i<4?-.038:.04,-.003,i*.462-.48,i<4?1.614:1.77,.041,.453,i%2?'#e3c18f':'#f3d4a9');
    for(const s of [-1,1]){
      const r=group(g,.879*s,0,5.21);r.rotation.y=pi/2;rail(r,0,0,0,8.86);
      for(const d of [1.11,4.3,8.85])box(g,s*.68,-1.81,d,.36,3.61,.4,sand)
    }
    for(let i=0;i<18;i++){
      const x=-5.62+5.52*(i+.5)/18,h=3.24*(1-(i+.5)/18);
      box(world,x,h/2,0,.316,h,1.67,edge);
      box(world,x,h-.038,0,.326,.091,1.75,limestone);
      for(const s of [-1,1])box(world,x,h+.32,s*.84,.043,.68,.045,iron)
    }
    for(const s of [-1,1]){
      for(const h of [.13,.695])beam(world,-5.62,3.24+h,s*.84,-.09,h,s*.84,.042,iron);
      box(world,-5.61,3.56,.843*s,.081,.76,.083,iron);
      box(world,-.09,.32,.843*s,.091,.68,.092,iron)
    }
    for(const z of [-.3,9.73]){
      box(g,-3.12,-.183,z,4.62,.35,1.31,limestone);
      rail(g,-3.12,.014,z-.66,4.56)
    }
  }
  {
    const g=group(world,-2.63,-.37,4.14);
    for(let i=0;i<4;i++)box(g,0,i*.211,0,3.98-i*.52,.205,3.47-i*.48,i%2?'#fae2b9':sand);
    for(let j=0;j<3;j++)for(const s of [-1,1])for(const x of [-1,0,1]){
      const a=group(g,x*(1.31-.21*j),j*.21+.1,s*(1.51-.21*j));
      cyl(a,0,.147,0,.182,.12,.31,iron);
      for(let i=-1;i<=1;i++)disc(a,i*.108,.36,.04+.014*i,.083,i===0?'#fcca47':pinkFlower(),7)
    }
    function pinkFlower(){return rand()<.6?'#e5546e':'#ffaf97'}
    const tree=k.tab(0,.73,0,-2,1.36,-1,g);
    for(let j=0;j<10;j++){
      const r=1.012-j*.087;
      cyl(tree,0,j*.305+.355,0,r*.53,r,.805,j%2?'#387854':'#1a634f',16);
      for(let i=0;i<14;i++){
        const a=i*pi/7+j*.73;
        cyl(tree,r*.92*sin(a),j*.305+.11,r*.92*cos(a),Math.min(.047,.15*r),Math.min(.064,.191*r),.104,i%2?bulb:i%3?'!#ff9b34':'!#78d7da',6)
      }
    }
    const star=group(tree,0,3.52,0);star.rotation.y=-1.39;
    poly(star,Array.from({length:10},(_,i)=>{const r=i%2?.16:.37;return [r*sin(i*pi/5),r*cos(i*pi/5)]}),0,bulb,.131);
    glow(star,0,0,.16,1.17,'#ffeb8d');
    box(world,-4.54,.14,4.14,1.96,.24,1.03,sand)
  }
  function cypress(x,z,h,at){
    const root=tab(x,0,z,at,1.22,z>riverZ(x)+5?1:-1);
    const g=group(root);g.scale.z=x>21&&x<88?.43:.57;
    cyl(g,0,h*.301,0,.117,.245,h*.602,wood,7);
    for(let i=0;i<6;i++){
      const a=pi*i/3,br=group(g);br.rotation.y=a;
      poly(br,[[0,.012],[.46,.012],[.21,.42],[.13,1.31]],.01,edge,.103)
    }
    for(let i=0;i<9;i++){
      const a=group(g,0,h*(.439+i*.036),0);a.rotation.y=i*2.4;
      const r=(.44+rand()*.56)*h*.302*(1-.06*i);
      beam(a,0,0,0,r,.73,0,.075,wood);
      beam(a,r*.59,.45,0,r*.78,1.13,.21,.052,wood);
      const b=group(a,r,.83,0),w=.81+rand()*.57;
      for(let j=0;j<3;j++){
        const f=group(b,0,j*.068,(j-1)*w*.301);
        f.rotation.x=(1-j)*.226;f.rotation.z=(j-1)*.143;
        const pt=[];
        for(let c=0;c<29;c++){
          const angle=2*pi*c/29,d=w*(.69+.24*rand());
          pt.push([d*cos(angle),(.66*sin(angle)-.28*abs(cos(angle)))*d]);
        }
        poly(f,pt,0,pick(rand(),['#48814b','#669b40','#99b543','#b4bf44','#d3c953','#759f40']));
        for(let j=-3;j<4;j++){
          const u=j*.17*w;
          const end=-.48-.37*rand();
          poly(f,[[u,-.14],[u+.098,-.26],[u+.08,end],[u-.033,-.32]],.027,
            pick(rand(),['#95b44d','#69984f','#c5ca64','#81ab50']),.031);
          if((j+i)%2===0)poly(f,[[u+.006,-.184],[u+.034,-.31],[u+.07,end+.072],[u-.021,-.32]],.036,'#769341',.01);
        }
      }
      animate(b,(u)=>{b.rotation.z=.063*(sin(1.71*u+i)-sin(i));b.rotation.y=.062*sin(1.18*u)})
    }
  }
  for(const [x,z,h,at] of [[2.89,-2.08,4.12,-6.6],[11.94,-2.17,5.28,1.09],[17.17,-2.09,4.58,6.1],[24.09,-1.43,5.1,11],[29.6,-1.39,4.91,15.96],[36.23,-1.39,4.76,21.13],[42.93,-1.64,5.33,24.4],[51.47,-.82+riverZ(51.47),4.98,37],[10.82,12.57,4.71,7.2],[61,14.77+riverZ(61),5.6,41]])cypress(x,z,h,at);
  for(const x of [1.24,8.87,13.35,19,25,28.02,33.39,38.96,45])lamp(x,-1.05,rise(x)+.12);
  for(const x of [14,20,26,37,44])lamp(x,9.16,rise(x)+.43);
  function terrace(x,z,at,index){
    const g=tab(x,.023,z,at,.99,z>5+riverZ(x)?1:-1);
    pool(x,z,at,2.05,1.37);
    const color=['#f57489','#88402e','#ffbd6c','#ef7658','#b72d40','#367da0'][index%6];
    const trim=['#ffb5aa','#c37452','#fff0bd','#ffb390','#ffe4b4','#f4dbad'][index%6];
    for(const side of [-1,1]){
      const a=group(g,side*.71,0,0);
      box(a,0,.34,0,.45,.085,.43,wood);
      for(let i of [-1,1])for(let j of [-1,1])box(a,i*.18,i===side?.39:.17,j*.184,.044,i===side?.78:.34,.043,iron);
      box(a,.19*side,.73,0,.06,.18,.46,color);
    }
    cyl(g,0,.045,0,.19,.32,.09,iron);cyl(g,0,1.08,0,.033,.048,2.16,iron);
    box(g,0,.57,0,.898,.083,.816,limestone);
    for(const j of [-1,1]){cyl(g,j*.25,.63,0,.132,.11,.024,cream);
      cyl(g,.25*j,.701,.17,.04,.06,.16,j===1?bulb:glass)}
    const cloth=group(g,0,2.32,0);
    
    for(let i=0;i<12;i++){
      const a=group(cloth);a.rotation.y=pi/2-(i+.5)*pi/6;
      const c=i%2?color:trim;
      const panel=group(a);panel.rotation.x=-1.107;
      poly(panel,[[0,0],[-.292,-1.22],[.292,-1.22]],0,c,.025);
      beam(a,0,.016,0,.291,-.533,1.099,.014,cream);
      beam(a,0,-.35,0,.211,-.431,.751,.013,wood);
      poly(a,[[-.27,-.63],[0,-.731],[.27,-.63],[0,-.694]],1.094,i%2?trim:color,.014);
      poly(a,[[-.282,-.54],[.282,-.54],[.282,-.64],[.13,-.729],[0,-.759],[-.13,-.729],[-.282,-.64]],1.084,c,.026);
      for(let j=0;j<(index%3===1?3:1);j++){
        const f=.7+.091*j;
        beam(a,-.286*f,-.547*f,1.098*f,.286*f,-.547*f,1.098*f,.012,cream)
      }
    }
    cyl(cloth,0,.045,0,.048,.11,.116,wood);
    animate(cloth,u=>{const s=.46+.54*smooth(0,.63,u);cloth.scale.set(s,1.12-.12*s,s)});
  }
  [26.6,29.32,32.04,34.76,37.48,43.55].forEach((x,i)=>terrace(x,.019,rise(x)-.36,i));
  [7.55,10.32,35.41,38.31,44.11].forEach((x,i)=>terrace(x,11.88,rise(x)-2.1,i+3));
  for(const [x,end] of [[8.08,16.39],[16.39,22.16],[25.34,31.16],[31.16,35.88],[35.88,39.43]]){
    const g=tab(x,.025,-.81,rise(x)-.58,.96);
    const dx=(end-x)/10;
    for(let i=0;i<=10;i++){
      const y=3.81-.77*sin(pi*i/10),v=3.81-.77*sin(pi*(i+1)/10);
      if(i<10)beam(g,i*dx,y,0,(i+1)*dx,v,0,.018,iron);
      if(i===10)continue;
      beam(g,i*dx,y,0,i*dx,y-.143,0,.017,iron);
      const c=i%4===1?'!#ffeab8':i%4===2?'!#92e5e3':i%4===3?'!#ff7a59':bulb;
      cyl(g,i*dx,y-.18,0,.044,.063,.121,c,7);
      const l=glow(g,i*dx,y-.18,.026,.69,c);
      animate(l,(u,t)=>{l.material.opacity=.76*smooth(0,.6,u)*smooth(6,25,t)});
    }
    for(const x0 of [.036,end-x-.036])cyl(g,x0,1.92,0,.029,.034,3.84,iron)
  }
  const bridge=group(world,23,0,0);
  const steps=42;
  for(let j=0;j<steps;j++){
    const z=j*10/steps,Z=(j+1)*10/steps,y=deck(z),Y=deck(Z);
    const deckPart=group(bridge,0,(y+Y)/2,(z+Z)/2);
    deckPart.rotation.x=-Math.atan2(Y-y,Z-z);
    box(deckPart,0,-.064,0,1.86,.123,Math.hypot(Y-y,Z-z)-.005,j%2?limestone:'#edcb92');
    for(const s of [-1,1]){
      const x=.868*s;
      box(deckPart,x,-.163,0,.142,.183,Math.hypot(Y-y,Z-z)-.004,'#538072');
      if(j<3||j>=steps-3)continue;
      if(j===steps-4)box(bridge,x,Y+.34,Z,.05,.717,.056,iron);
      box(bridge,x,y+.34,z,.031,.717,.029,iron);
      beam(bridge,x,y+.691,z,x,Y+.691,Z,.035,iron);
      beam(bridge,x,y+.112,z,x,Y+.112,Z,.023,iron);
      if(j%3===0){
        const r=group(bridge,x,y+.384,z+.118);
        r.rotation.y=pi/2;
        for(let i=0;i<10;i++)beam(r,.104*cos(i*pi/5),.104*sin(i*pi/5),0,.104*cos((i+1)*pi/5),.104*sin((i+1)*pi/5),0,.014,iron);
      }
    }
  }
  animate(bridge,(_,t)=>{bridge.scale.y=.023+.977*smooth(10.2,12.8,t)});
  {
    const side=group(world,40,-.37,5);side.rotation.y=-pi/2;
    const g=tab(0,0,0,-18,2,-1,side);
    for(let j=-8;j<=8;j++){
      const a=group(g,.819*j,0,.4);
      const c=j%3===0?'!#a5d9e8':j%2===0?'!#f8ba6d':'!#fff0b7';
      box(a,0,5.5,0,.77,.041,.069,c);
      glow(a,0,5.45,.21,1.78,c,.31);
      cyl(a,0,6.58,.03,.054,.096,.185,bulb,8);
    }
    const top=[[-10,8.6],[10,8.6],[10,1.38]];
    for(let j=0;j<=36;j++)top.push([4.18*cos(j*pi/36),1.38+3.72*sin(j*pi/36)]);
    top.push([-10,1.38]);poly(g,top,0,sand,2.14);
    for(let j of [-1,1]){
      box(g,7*j,1.1,-.91,5.8,2.2,2.31,limestone);
      box(g,4.25*j,.74,.31,.55,1.48,.42,cream)
    }
    for(let i=0;i<32;i++){
      const arc=(i,r)=>[(4.18+r)*cos(i*pi/32),1.38+(3.72+r)*sin(i*pi/32)];
      poly(g,[arc(i,0),arc(i,.38),arc(i+1,.38),arc(i+1,0)],.27,i%2?cream:limestone,.34)
    }
    for(let i=-11;i<=11;i++){
      box(g,i*.82,6.32,.13,.73,1.45,.31,'#856657');
      box(g,i*.82-.41,6.32,.43,.122,1.48,.28,cream);
      for(let j=0;j<3;j++)box(g,i*.82,7.47+.59*j,.089,.766,.544,.29,(i+j)%3?'#77afbc':'#b0d1d4')
    }
    for(const y of [5.56,7.12,9.04])box(g,0,y,.22,19.66,.178,.93,limestone);
    rail(g,0,5.63,.69,18.72);
  }
  const ferry=group(world);
  for(const s of [-1,1]){
    for(const [r,y,h,c] of [[.87,-.257,.214,'#752530'],[.91,-.142,.101,'#30272b'],[.854,-.03,.16,'#b72f35'],[.82,.064,.043,'#ffd894']]){
      cyl(ferry,s*1.76,y,0,r,r,h,c,24)
    }
    const bow=group(ferry,s*1.76,0,0);
    for(let i=0;i<12;i++){
      const f=group(bow);f.rotation.y=s*pi*(i+.5)/12;
      box(f,0,.255,.811,.219,.258,.051,'#bd3140');
      box(f,0,.437,.811,.229,.058,.077,'#ef6339')
    }
    for(let j=-6;j<=6;j++){
      const x=j*.27;
      if(s>0&&abs(j)<2)continue;
      box(ferry,x,.234,s*.81,.266,.259,.055,'#b02d35');
      box(ferry,x,.427,s*.81,.274,.053,.063,'#f06344');
      box(ferry,x-.13,.365,s*.81,.037,.207,.052,'#d13e37');
      box(ferry,x,.207,s*.845,.134,.051,.018,'#f1bc76');
      if(abs(j)>=3)box(ferry,x,.248,s*.59,.263,.077,.329,limestone);
    }
  }
  for(const [w,y,h,c] of [[1.77,-.254,.204,'#752531'],[1.826,-.128,.098,'#30272b'],[1.711,-.034,.159,'#c12937'],[1.666,.062,.089,'#ffd590']]){
    box(ferry,0,y,0,3.521-y*.031,h,w,c)
  }
  for(let i=0;i<16;i++)box(ferry,0,.113,(i-7.5)*.097,3.573,.012,.086,'#c68e55');
  box(ferry,-1.603,.413,0,.313,.619,.495,cream);
  cyl(ferry,-2.02,.671,0,.16,.202,.568,iron,8);
  cyl(ferry,-2.02,1.094,0,.133,.144,.248,'#d48a5e',9);
  cyl(ferry,-2.02,1.235,0,.18,.202,.078,cream);
  cyl(ferry,-2.02,1.293,0,.136,.167,.091,limestone);
  for(let s of [-1,1]){
    beam(ferry,-2.02,.86,s*.143,-1.746,.695,s*.137,.065,iron);
    for(let j=0;j<2;j++){
      if(j===1&&s===1)continue;
      const a=group(ferry,1.01-j*2.018,0,s*.571);
      cyl(a,0,.509,0,.118,.166,.349,(j+s>0)?'#ee9345':'#44455b');
      cyl(a,0,.762,0,.102,.119,.204,'#e0a174');
      const shirt=j+s>0?'#ee9345':'#44455b';
      const hair=j?'#4b3831':'#6d412e';
      cyl(a,0,.867,0,.119,.142,.112,hair);
      cyl(a,0,.583,0,.136,.151,.043,j?'#c16a49':'#eebd63');
      const dir=-s;
      for(const r of [-1,1]){
        beam(a,.112*r,.62,0,.171*r,.442,.092*dir,.054,shirt);
        beam(a,.171*r,.448,.092*dir,.103*r,.451,.204*dir,.044,'#e0a174');
        beam(a,.075*r,.387,0,.075*r,.316,.235*dir,.065,iron);
        beam(a,.075*r,.316,.235*dir,.075*r,.163,.219*dir,.059,iron);
        box(a,.075*r,.166,.241*dir,.107,.076,.17,wood);
        cyl(a,.043*r,.787,.106*dir,.012,.012,.026,'#542827',6);
      }
      cyl(a,0,.781,.066*s,.107,.123,.169,hair,9);
      if(j===1){
        cyl(a,0,.908,0,.179,.212,.029,limestone);
        cyl(a,0,.953,0,.112,.137,.089,s>0?cream:tile);
      }else if(s===1)cyl(a,0,.958,-.055,.071,.095,.108,hair,8)
    }
  }
  for(let side of [-1,1]){
    for(let i=0;i<3;i++){
      box(ferry,-2.02,.773+i*.073,.176*side,.164,.015,.022,limestone);
      box(ferry,-1.776,.7+i*.059,.03*side,.042,.019,.137,jade);
    }
  }
  const wake=group(ferry);
  for(let j=0;j<36;j++){
    box(wake,-rand()*3.79,.001*j,((j%2)*2-1)*(.93+rand()*.47),.09+rand()*.536,.014,.042,j%3?'#83cab8':'#eddcb2').rotation.y=j%2?.12:-.12;
  }
  animate(ferry,(_,t)=>{
    const b=boat(t);ferry.position.set(b.x,b.y,b.z);ferry.rotation.y=b.yaw;
    wake.position.set(-.46+.17*sin(t*4),-.322-b.y,0);wake.scale.x=1-.96*(smooth(26,30,t)-smooth(32,34,t))
  });
  const board=group(world,stopX,.039,8.94);
  box(board,0,0,-.631,1.014,.067,1.262,wood);
  for(let j=0;j<7;j++)box(board,0,.039,-.096-.176*j,1.002,.019,.165,sand);
  animate(board,(_,t)=>{board.scale.z=.012+.988*(smooth(29.1,29.89,t)-smooth(31.9,32.77,t))});
  for(const [x,z,h,dir] of [[29,-13,15,0],[42,-9,21,-1.23],[48,16,15,-1.74],[31,31,11,-2.41],[54,15,18,-.99],[18,-13,11,.12],[11,26,12,-2.56]]){
    const g=group(world,x,0,z);g.rotation.y=dir;
    box(g,0,h*.5,-1.9,10.47,h,3.6,'#e4b593');
    for(let i=0;i<12;i++){
      box(g,-5.23+i*.913,h*.5,-.022,.131,h-.042,.24,'#f9d7ac');
      for(let j=0;j<h/1.26-1;j++)
        box(g,-5.23+.46+i*.91,h-.93-j*1.26,.011,.66,.92,.13,i%2?'#577688':'#72979e')
    }
    box(g,0,h,0,10.89,.32,.66,cream);
    if(x===42)label(g,'Marriott',0,h-1.91,.14,4.34,.94,'#ba2d34','bold Georgia',limestone)
  }
  for(const [x,z,h] of [[33.7,-1.79,5.61],[44.4,14.83,5.29]]){

    cypress(x,z,h,-17)
  }
  for(const [x,z] of [[20.87,10.64],[26.82,12.79],[33.46,13.01]]){
    const g=group(world,x,0,z);
    cyl(g,0,.18,0,.58,.51,.34,edge,10);
    for(let j=0;j<9;j++){
      const a=group(g);a.rotation.y=2.39*j;
      poly(a,[[0,.29],[.13,.69],[.66,1.19],[.94,1.22],[.46,.76],[.29,.37]],0,j%2?'#5b9847':'#8cb84c')
    }
  }
  for(const s of [-1,1])for(let j=0;j<10;j++){
    const x=10+j*1.12,q=Math.sin(pi*j/10),g=group(world,x,-.02,5+s*3.56);
    const a=cyl(g,0,-.102,0,.558,.555,.26,sand,10);
    a.scale.z*=.46+.72*q;
    const b=cyl(g,0,.045,0,.548,.555,.072,stoneColor(j),10);
    b.scale.z*=.41+.72*q;
    for(let i=0;i<9;i++){
      const d=group(g,rand()-.5,.049,(rand()-.5)*.68);d.rotation.y=rand()*pi;
      for(let m=-1;m<=1;m++)poly(d,[[0,0],[.076*m,.18],[.21*m,.15+rand()*.22],[.16*m+.09,.08]],.014,'#63954a',.016);
      if(i%2===0)disc(d,0,.18+rand()*.12,.056,.076,j%2?'#ff986c':'#ffe4a2',6)
    }
  }
  function stoneColor(j){return j%2?'#486746':'#657949'}
  for(const x of [25.91,29.74,33.59,37.1]){
    const h=6.07+rand()*2.35,a=group(world,x,0,27.6);
    box(a,0,h/2,0,3.84,h,2.37,'#daac8b');
    for(let j=0;j<6;j++)box(a,0,1.61+j*.94,-1.23,3.36,.67,.16,glass);
    for(const u of [-1,0,1])box(a,u*1.25,3.52,-1.28,.106,6.74,.13,cream);
    box(a,0,h,-.11,3.99,.22,2.84,limestone)
  }
  for(const x of [26.9,33.8,37.12])cypress(x,24.92,5.7,-18);
  const bank=(x,sign,off,at,span=1.46)=>{
    const g=group(world,x,0,5+sign*off+riverZ(x));
    g.rotation.y=-riverAngle(x)+(sign>0?pi:0);
    return tab(0,.021,0,at,span,-1,g)
  };
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const x=46.66+6.42*j;
      if(s===-1&&j===2)continue;
      const a=bank(x,s,s>0?11.88:7.24,26.32+j*3.59);
      const h=4.84+rand()*6.07,w=6.265;
      const brick=pick(rand(),['#af6948','#c08b68','#b26a51','#deb481','#ad634d']);
      box(a,0,h/2,-1.46,w,h,2.83,brick);
      for(const y of [h,h-.41,2.48])box(a,0,y,0,w+.087,.123,.42,limestone);
      for(let i=-2;i<=2;i++){
        const d=i*1.225;
        box(a,d,1.2,0,1.22,2.41,.144,wood);
        box(a,d,1.22,.109,.93,1.92,.144,i%3?'!#ffb660':glass);
        box(a,d,1.19,.21,.061,1.99,.083,iron);
        box(a,d,1.98,.23,1.15,.08,.097,iron);
        arch(a,d,1.71,.314,.52,.113,'#ebcaa0');
        for(let n=3.41;n<h-.52;n+=1.42){
          box(a,d,n,.092,.86,1.19,.14,sand);
          box(a,d,n,.185,.741,1.044,.082,rand()<.45?'#45606b':pick(rand(),['!#e9ae60','!#ffce7a','!#ffeca6']));
          for(const t of [-1,1])box(a,d+.42*t,n,.16,.088,1.23,.103,cream);
          box(a,d,n,.24,.055,1.1,.051,iron);box(a,d,n+.26,.26,.77,.05,.047,iron);
          box(a,d,n-.56,.284,1.01,.09,.21,limestone)
        }
      }
      if(j%2===1){
        box(a,0,2.61,.27,w+.09,.19,1.19,edge);rail(a,0,2.63,.8,w);
        for(let i=-3;i<=3;i++)cyl(a,i,1.28,.76,.043,.068,2.56,iron)
      }
    }
  }
  for(const x of [45.4,49.34,53.41,56.2,63.41,67.56,72.31,79.51,84.77,89.17]){
    const t=28+(x-44)*.59,z=riverZ(x);
    if(x===67.56)lamp(67.12,riverZ(67.12)+1.14,t-.04);
    else if(x!==45.4)lamp(x,z+(x>=63&&x<85?1.116:.414),t+.37);
    if(x<65||x>82){
      const bx=x===63.41?63.53:x+1.25;
      bed(bx,riverZ(bx)-.236,t+.68,-1)
    }
    if(x<57||x>62&&x<71||x>81){
      const tx=x===67.56?61.83:x-.14;
      cypress(tx,riverZ(tx)+(x===67.56?.56:-.76),4.04+rand()*3.18,t)
    }
    if(x<53||x>83)cypress(x+.2,z+14.26,5.45+rand()*2.23,t+1)
  }
  for(const x of [49.53,52.57,55.71,58.79,62.71,67.92])terrace(x,riverZ(x)+11.74,27.88+(x-44)*.58,Math.floor(x)%6);
  {
    const g=bank(59.52,-1,7.19,35.17,2.03);
    box(g,0,3.57,-.65,7.51,7.66,1.19,'#c28a66');
    box(g,0,3.45,.017,7.26,6.81,.145,'#fee8c3');
    box(g,0,3.34,.119,6.42,5.57,.178,'!#dd9d63');
    for(let i=-4;i<=4;i++){
      const m=group(g,i*.665,.76,.265+.047*(i%3));m.rotation.z=.175*sin(i*3.52);
      const hues=['#284f62','#d6512c','#b08055','#7c5940','#487779','#e59c32','#e37b4e'];
      for(let j=0;j<6;j++){
        const a=group(m,0,j*.73,.049*j);a.rotation.z=.39*cos(i*j+.31);
        poly(a,[[-.42,-.04],[.36,.04],[.51,.78],[-.28,.71]],.01,pick(rand(),hues));
        poly(a,[[-.41,-.04],[.1,.05],[-.27,.7]],.026,pick(rand(),hues))
      }
      disc(m,0,4.56,.42,.23+rand()*.17,i%2?sunset():tile);
    }
    function sunset(){return '!#f8c65a'}
    for(const s of [-1,1])box(g,3.45*s,3.61,1.27,.39,7.21,.61,limestone);
    box(g,0,6.76,.76,7.37,.24,2.98,cream);
    for(let i=-3;i<=3;i++){disc(g,i,6.51,1.53,.083,bulb);glow(g,i,6.43,1.62,2.84,'#ffb561',.43)}

  }
  {
    const g=group(world);
    box(g,0,.16,0,4.06,.47,1.33,'#f9bd34');box(g,0,-.08,0,4.28,.17,1.47,iron);
    for(const s of [-1,1]){
      cyl(g,s*2,.11,0,.66,.59,.44,'#eda627',14);
      box(g,0,.46,s*.65,4.1,.071,.101,cream);
      for(let j=-3;j<=3;j++){
        const d=group(g,j*.548,0,.43*s);
        box(d,0,.33,.21*s,.49,.31,.06,'#fed162');
        box(d,0,.27,.25*s,.32,.26,.051,'#ffe5a5');
        if(j%3===0&&s>0)continue;
        cyl(d,0,.613,0,.119,.166,.43,pick(rand(),[jade,tile,iron,cream,'#e38951']),7);
        cyl(d,0,.93,0,.128,.141,.212,'#de995e',8);
        const cap=pick(rand(),[wood,'#40263b',cream]);
        cyl(d,0,1.053,0,.122,.168,.139,cap,7);
        if((j+s)%3===0)cyl(d,0,1.021,0,.204,.204,.031,limestone,9);
        for(const b of [-1,1]){
          beam(d,b*.108,.749,0,b*.158,.568,-s*.105,.041,cap,6);
          disc(d,b*.051,.934,-s*.123,.017,'#5a3427',6)
        }
      }
    }
    animate(g,(_,t)=>{
      const x=69.31-1.34*(ramp(t-41.4)-ramp(t-57));
      g.position.set(x,-.206+.027*sin(t*2),riverZ(x)+2.62);g.rotation.y=pi-riverAngle(x)
    })
  }
  for(let i=0;i<7;i++){
    const x=65.64+i*2.77,g=bank(x,-1,5.37,46.38+i*1.48,1.16);
    g.scale.x=.94;
    for(const s of [-1,1]){
      box(g,1.22*s,1.07,0,.082,2.14,.079,iron);
      const aw=group(g,0,2.86,0);aw.rotation.x=s>0?-2.15:2.15;
      poly(aw,[[-1.32,1.459],[1.32,1.459],[1.32,0],[-1.32,0]],0,'#205c9a');
      for(let j=-1;j<=1;j++){
        const center=.639*j;
        poly(aw,Array.from({length:10},(_,i)=>{const r=i%2?.087:.21;return [center+r*sin(i*pi/5),1.129-r*cos(i*pi/5)]}),s>0?.026:-.064,ivoryInk())
      }
      const flank=group(g,0,2.86,0);flank.rotation.y=pi/2*s;
      poly(flank,[[0,0],[-1.26,-.8],[1.26,-.8]],1.335,'#255398')
    }
    function ivoryInk(){return '!#fff5d4'}
    for(let j=0;j<3;j++)box(g,0,2.04-j*.117,1.217,2.62,.115,.116,(i+j)%2?cream:tile);
    box(g,0,.382,.524,2.29,.72,.87,wood);box(g,0,.769,.571,2.39,.093,.99,limestone);
    for(let j=0;j<10;j++){
      const q=group(g,(j-4.5)*.209,.82,.79);
      cyl(q,0,.12,0,.091,.081,.21,pick(rand(),[tile,'#eaab48',cream,jade,'#a25675']),7);
      cyl(q,0,.244,0,.048,.037,.09,bulb)
    }
    for(let j=-2;j<=2;j++){
      const q=group(g,j*.4,0,-.21);
      cyl(q,0,.91,0,.131,.187,.51,[tile,iron,jade,cream,sand][j+2],7);
      cyl(q,0,1.28,0,.123,.133,.256,'#da9664',9);cyl(q,0,1.41,0,.137,.161,.149,j%2?wood:iron,8)
    }
    for(let j=-3;j<=3;j++)disc(g,.362*j,1.74,1.29,.048,bulb);
    glow(g,0,1.63,.81,2.58,'#ff9a54',.53)
  }
  for(let i=0;i<5;i++){
    const x=63+i*5.2;
    const dz=riverZ(x+5.2)-riverZ(x),dx=Math.hypot(5.2,dz)/17;
    const foot=group(world,x,.018,riverZ(x)+1.088);
    foot.rotation.y=-Math.atan2(dz,5.2);
    const g=tab(0,0,0,44+i*2.55,1.46,-1,foot);
    cyl(g,0,2.27,0,.033,.051,4.59,iron,7);
    if(i===4)cyl(g,17*dx,2.27,0,.033,.051,4.59,iron,7);
    for(let j=0;j<17;j++){
      const d=q=>4.56-.85*sin(pi*q/17);
      beam(g,j*dx,d(j),0,(j+1)*dx,d(j+1),0,.018,iron);
      const hue=['!#fc5262','!#ffde6b','!#52d8d5','!#69a7ff'][(i+j)%4];
      disc(g,j*dx,d(j)-.073,.031,.067,hue,9);
      glow(g,j*dx,d(j)-.073,.08,.81,hue,.46);
    }
  }
  {
    const r=group(world,91,0,5+riverZ(91));r.rotation.y=-pi/2;
    const g=tab(0,0,0,51.21,2.52,-1,r),points=[[-10,4.2],[10,4.2],[10,0]];
    for(let i=0;i<=26;i++)points.push([4.45*cos(i*pi/26),3.24*sin(i*pi/26)]);
    points.push([-10,0]);poly(g,points,0,sand,2.6);
    for(let i=-14;i<=14;i++){
      const q=group(g,i*.62,4.21,0);
      cyl(q,0,.46,0,.096,.165,.87,limestone,7);cyl(q,0,.83,0,.171,.088,.27,limestone,7);
      box(q,0,1,0,.66,.19,.36,cream)
    }
    box(g,0,4.19,.027,20,.24,.52,limestone)
  }
  for(const x of [85.24,88,95.36,99.31,104,109.24]){
    const q=riverZ(x);
    bed(x,q+9.54,52+.42*(x-83),1);
    lamp(x+1.15,q+10.14,53+.31*(x-83));
    if(x>92)cypress(x,q-1.31,6.34,52);
    cypress(x+.5,q+12.14,5.12,54.5)
  }
  for(let j=0;j<17;j++){
    const g=group(world,90+j,-.34,riverZ(90+j));
    for(let i=0;i<9;i++)box(g,.42*rand(),.001*i,1.32+7.22*rand(),.24+rand()*.36,.006,.058,i%3?'#76aca9':bulb);
    animate(g,u=>{g.position.z=riverZ(90+j)+.08*sin(u*3+j)})
  }
  return {duration:82,chapters:[[0,'Rivercenter lagoon'],[7,'The stairs'],[15,'Waterfront cafés'],[30.7,'Footbridge'],[38.7,'The promenade'],[45,'Boat landing'],[50,'Glass gallery'],[58,'River bend'],[66,'The mosaic'],[73,'Market lights']],route,camera};
};

'use strict';
window.PaperWalks.vegas=function(k){
  const {T,world,group,box,poly,disc,beam,cyl,label,print}=k;
  function glow(...args){
    const g=k.glow(...args);
    g.material.fog=false;
    return g;
  }
  const intro=12;
  const tab=(x,y,z,at,...rest)=>k.tab(x,y,z,at+intro,...rest);
  const animate=(o,fn)=>k.animate(o,(age,time,q)=>fn(age,time-intro,q));
  const {PI,sin,cos,min,max}=Math,TAU=2*PI;
  const cream=0xffe4a9,ivory=0xfff0cf,brick=0xb84b32,gold=0xe6a242,navy=0x202748,blue=0x225296,
        glass=0x457585,steel=0x698496,ink=0x181e35,red=0xea342d,
        ice='!#9ceeff',white='!#fff6d6',amber='!#ffbd4b',rose='!#ff3a33',mint='!#5bffc3',aqua='!#389aff';
  const rnd=i=>{let v=sin(i*223.17+978.3)*28713.73;return v-Math.floor(v)};
  const mix=(a,b,s)=>a+(b-a)*s;
  const ease=(a,b,t)=>{let s=max(0,min(1,(t-a)/(b-a)));return s*s*(3-2*s)};
  function turn(g,x,y,z,angle){let f=group(g,x,y,z);f.rotation.y=angle;return f}
  function panel(x,z,angle,time,duration=1.28,y=0){
    return tab(0,0,0,time,duration,-1,turn(world,x,y,z,angle));
  }
  function foreTab(x,y,z,time,duration,parent=world){
    const leaf=tab(x,y,z,time,duration,1,parent);
    animate(leaf,(_,t,q)=>{leaf.scale.y=.24+.76*ease(.2,.75,q)});
    return leaf
  }
  function strip(g,x,y,x2,y2,z,h,color,d=.035){
    const f=box(g,(x+x2)/2,(y+y2)/2,z,Math.hypot(x2-x,y2-y),h,d,color);
    f.rotation.z=Math.atan2(y2-y,x2-x);
  }
  function star(g,x,y,z,r,c){
    const p=[];
    for(let i=0;i<16;i++){
      const l=r*(i%2?.21:i%4?.58:1);
      p.push([x+l*sin(PI*i/8),y+l*cos(PI*i/8)]);
    }
    poly(g,p,z,c,.023);
  }
  box(world,28,-.39,8,540,.55,540,0x1a213d);
  box(world,6,-.076,-7,177,.07,20,0x353551);
  box(world,29.1,-.014,4,10.6,.049,110,ink);
  box(world,4,-.004,12.6,138,.052,16.8,0x1c2134);
  for(const x of [27.4,30.8]){
    for(let j=-12;j<20;j++){
      const z=2.46*j;
      if(z>3.4&&z<22)continue;
      box(world,x,.025,z,.062,.012,.96,0xb6a793);
    }
  }
  for(let i=0;i<7;i++){
    const z=6.6+2*i;
    for(let j=-14;j<25;j++){
      const x=2.9*j;
      if(x>23&&x<35)continue;
      box(world,x,.033,z,1.19,.015,.064,i===3?gold:0xccccba);
      box(world,x+.89,.042,z,.077,.027,.081,i===3?amber:white);
    }
  }
  for(const x of [22.81,35.24]){
    box(world,x,.031,12.6,.17,.012,16.2,cream);
    for(let j=0;j<18;j++)box(world,x+(x>28?-.54:.54),.03,5+.885*j,.59,.01,.277,0xbcb499);
  }
  for(const z of [3.44,21.68])box(world,29.1,.021,z,10.3,.014,.17,ivory);
  box(world,-.65,-.055,2.95,48.91,.19,2.37,0x8e6a58);
  box(world,48,-.055,2.95,27.1,.19,2.37,0x846857);
  box(world,49,-.062,28.4,31,.19,14.284,0x485465);
  function auto(g,i){
    let f=group(g),c=[0xbf3a31,0xf4dfbb,0x4386ab,0x435168,0xe79827,0xf3edd7,0x386857][i%7];
    box(f,0,.235,0,1.66,.296,.759,c);
    poly(f,[[-.63,.341],[-.363,.613],[.236,.613],[.51,.345]],.33,c,.66);
    for(const s of [-1,1]){
      const a=turn(f,0,0,0,s<0?PI:0);
      poly(a,[[-.51,.389],[-.33,.57],[.2,.57],[.382,.389]].map(([x,y])=>[x*s,y]),.337,0x183757,.012);
      box(a,-.075*s,.49,.349,.044,.19,.021,c);
      for(const k of [-1,1]){
        disc(a,.54*k,.138,.411,.136,0x121623,9);
        disc(a,.54*k,.138,.422,.061,steel,7);
      }
      box(f,.839,.248,.239*s,.045,.112,.198,white);
      box(f,-.839,.248,.239*s,.045,.114,.178,rose);
      box(f,-1.09,.014,.247*s,.442,.011,.072,0x9b3336);
      box(f,1.091,.012,.239*s,.408,.008,.071,0x9a805a);
    }
    glow(f,1.039,.213,0,1.349,0xffae4a,.45);
    glow(f,-1.041,.227,0,1.061,0xff2116,.71);
    strip(f,.225,.596,.494,.356,0,.034,0x416174,.609);
    strip(f,-.344,.6,-.619,.357,0,.033,0x284963,.609);
    return f;
  }
  function roadEdge(car,room){
    car.visible=room>0;
    if(!car.visible)return;
    const alpha=ease(0,5,room);
    if((car.userData.alpha??1)===alpha)return;
    car.userData.alpha=alpha;
    car.traverse(part=>{
      if(!part.material)return;
      if(part.isSprite){
        part.userData.power??=part.material.opacity;
        part.material.opacity=alpha*part.userData.power
      }else if(part.isMesh){
        if(!part.userData.fogged){
          const stock=part.material;
          part.material=stock.clone();
          part.material.onBeforeCompile=stock.onBeforeCompile;
          part.userData.fogged=true;
        }
        if(part.material.transparent!==(alpha<1)){
          part.material.transparent=alpha<1;
          part.material.needsUpdate=true;
        }
        part.material.opacity=alpha
      }
    })
  }
  function coast(t){
    return t<0?0:t<1?t*t*.5:t-.5;
  }
  for(let j=0;j<8;j++){
    const sign=j<4?-1:1;
    for(let i=sign>0?-7:-3;i<9;i++){
      let a=turn(world,0,.043,5.6+2*j,sign===1?0:PI);
      auto(a,11*(i+7)+3*j);
      const speed=3.25+rnd(j)*.97,offset=rnd(j*78)*.96;
      const stop=6.95+2.43*i+offset*.56;
      const arrival=13.45+offset+2.31*i;
      const release=36.91+.643*i+offset;
      animate(a,(age,t)=>{
        let u=i<0?(t-11.6-i*2.66-offset)*speed
                   :speed*(coast(t-release)-coast(arrival-t))-stop;
        if(sign>0&&i<0){
          const crawl=7.455-2.921*(i+1)+.284*coast(t-11)+3.689*coast(t-37-offset);
          u=.5*(u+crawl-Math.hypot(u-crawl,1.31));
        }
        a.position.x=29.1+sign*u;
        roadEdge(a,min(a.position.x+29,71.65-17.85*ease(40,49,t)-a.position.x));
      });
    }
  }
  for(let lane=0;lane<4;lane++)for(let i=0;i<8;i++){
    let sign=lane<2?1:-1,a=turn(world,25.44+lane*2.39,.034,0,-sign*PI/2);
    auto(a,lane+i*7);
    animate(a,(age,t)=>{
      a.position.z=12.6+sign*(t-17.67-i*1.99-rnd(567+lane)*.72)*(3.64+lane*.29);
      roadEdge(a,min(a.position.z+48,56-a.position.z));
    });
  }
  const deck=2.48;
  function span(g,l,r,h0,h1,w,bridge){
    const slope=Math.atan2(h1-h0,r-l),len=Math.hypot(h1-h0,r-l);
    const f=group(g,l,h0,0);f.rotation.z=slope;
    box(f,len/2,-.136,0,len,.268,w,bridge?0x547183:0xb6774e);
    box(f,len/2,-.021,0,len-.007,.042,w-.08,bridge?0xe4c291:0xe8b686);
    const count=Math.ceil(len/(slope ? .82 : 1.09));
    for(let j=0;j<count;j++){
      let x=(j+.5)*len/count;
      box(f,x,.003,0,.021,.006,w-.688,bridge?0xc6a17f:0xb9875b);
    }
    for(const s of [-1,1]){
      const z=(w/2-.131)*s,innerEnd=g===world&&l===23.3&&s>0;
      const trim=innerEnd?len-3.181:len;
      box(f,trim/2,.012,z,trim-.019,.018,.128,bridge?0x315269:0xae4d2a);
      box(f,trim/2,.017,z-.155*s,trim-.018,.016,.052,bridge?ice:cream);
      for(let j=0;j<trim-.2;j+=1.03){
        const inlay=group(f,j+.115,.012,z-.266*s);inlay.rotation.x=-PI/2;
        poly(inlay,[[-.093,0],[0,.052],[.093,0],[0,-.052]],.002,bridge?0xbc7348:0xffdda1,.012);
      }
      if(!bridge)continue;
      const high=s<0 ? .796 : .383;
      box(f,trim/2,-.122,s*(w/2+.024),trim-.019,.069,.054,amber);
      box(f,trim/2,high,z,trim,.055,.065,0xe3b05b);
      if(h1<h0||innerEnd||r===159.643||r===22.833)
        box(f,trim-.037,high*.5+.009,z,.061,high-.017,.073,steel);
      const n=Math.ceil(trim/1.25);
      for(let j=0;j<n;j++){
        const x=trim*j/n+.032;
        box(f,x,high*.5+.013,z,.063,high-.026,.061,0x435771);
        if(s<0){
          box(f,x+len/(2*n),.269,z,len/n-.063,.488,.047,0x507d91);
          strip(f,x+.105,.128,x+.342,.42,z+.037,.041,0x9ad3cf);
        }
      }
    }
  }
  span(world,-21,14.3,0,0,3.41,false);
  span(world,14.3,23.3,0,deck,3.27,true);
  span(world,23.3,42.4,deck,deck,3.27,true);
  for(const x of [22.63,35.67,39.31]){
    box(world,x,1.06,0,.686,2.19,2.21,0x5d6576);
    box(world,x,1.98,0,1.26,.44,2.66,steel);
  }
  box(world,42.4,deck-.171,1.81,6.48,.333,6.81,0xe4c291);
  function rail(x1,z1,x2,z2,h){
    beam(world,x1,deck+h,z1,x2,deck+h,z2,.036,gold);
    beam(world,x1,deck+.053,z1,x2,deck+.053,z2,.044,steel);
    beam(world,x1,deck-.131,z1,x2,deck-.131,z2,.038,amber);
    const n=Math.ceil(Math.hypot(x1-x2,z1-z2)/.86);
    for(let i=0;i<=n;i++){
      let x=mix(x1,x2,i/n),z=mix(z1,z2,i/n);
      cyl(world,x,deck+h*.5,z,.036,.047,h,0x475576,6);
      if(i%3===0)cyl(world,x,deck+h+.043,z,.061,.061,.066,white,8);
    }
  }
  rail(42.39,-1.506,45.546,-1.506,.797);
  rail(45.55,-1.506,45.55,5.209,.795);
  rail(39.231,1.62,39.231,5.146,.389);
  rail(39.231,5.146,42.452,5.146,.387);
  const compass=group(world,42.422,deck+.012,1.771);
  compass.rotation.x=-PI*.5;
  disc(compass,0,0,0,1.506,0xa4613e,24);
  disc(compass,0,0,.006,1.441,0xffda91,24);
  disc(compass,0,0,.012,1.257,0x365873,24);
  star(compass,0,0,.022,1.186,0xf2bd62);
  star(compass,0,0,.033,.986,0xefa745);
  for(let j=0;j<24;j++)disc(compass,1.345*sin(j*PI/12),1.345*cos(j*PI/12),.023,.042,0xdc8836,6);
  let second=turn(world,44,0,0,-PI/2);
  span(second,5.21,25.9,deck,deck,3.27,true);
  box(world,44,deck/2-.01,28.64,13.4,deck,5.51,0x345453);
  box(world,44,deck-.034,28.64,13.53,.075,5.493,0xe3c192);
  for(const s of [-1,1]){
    rail(44+s*1.624,25.927,44+s*6.59,25.927,.529);
    if(s<0)rail(44+s*6.59,25.927,44+s*6.59,29.529,.529);
    for(let j=0;j<4;j++){
      const x=44+s*(2.374+j*1.201);
      box(world,x,1.19,25.873,1.052,2.256,.092,0x0c383b);
      for(let k=-1;k<=1;k++)box(world,x+k*.272,1.256,25.81,.048,2.04,.074,0xc88b3d);
      box(world,x,2.296,25.787,1.124,.098,.047,amber);
    }
    for(let j=0;j<3;j++)box(world,44+s*(1.458+j*.125),deck+.011,27.42,.061,.019,3.04,j===1?cream:0xa46032);
    const floor=group(world,44+s*4.033,deck+.019,27.814);
    floor.rotation.x=-PI/2;
    for(let j=0;j<7;j++){
      const a=group(floor);a.rotation.z=(j-3)*.261;
      poly(a,[[-.033,-.624],[.039,-.624],[.201,.748],[0,1.054],[-.201,.748]],.002*j,j%2?0xc57635:0x266e62,.021);
      strip(a,0,-.462,0,.889,.002*j+.007,.037,gold,.007);
    }
    disc(floor,0,-.614,.042,.18,gold,9);
  }
  for(const z of [4.01,21.92,24.83]){
    box(world,44,1.072,z,2.43,2.16,.83,steel);
    box(world,44,2.071,z,3.25,.3,1.16,0x9c9489);
  }
  function windows(g,x,y,z,w,h,cols,rows,seed,cool=false){
    return print(g,x,y,z,w,h,(ctx,W,H)=>{
      let dx=W/cols,dy=H/rows;
      for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){
        let u=rnd(23*r+i+seed*401);
        ctx.fillStyle=u<.36?'#1f2942':u<.49?'#608198':u<.72?(cool?'#75ccc7':'#fcb963'):'#ffe5a1';
        ctx.fillRect((i+.18)*dx,(r+.18)*dy,.61*dx,.62*dy);
      }
    },160,true);
  }
  for(let side of [0,2]){
    let district=turn(world,side===0?22:42,0,side===0?-23:46,-PI/2*side);
    for(let j=-12;j<=12;j++){
      let h=1.55+6.52*rnd(j+83*side),x=3.11*j;
      let f=group(district,x,0,j%2?-1.21:0);
      box(f,0,h/2,0,3.13,h,1.01,j%3?0x24314c:0x423454);
      windows(f,0,h/2,.511,2.83,h-.36,8,Math.ceil(h*3),20+j,true);
      box(f,0,h+.05,0,3.15,.109,1.17,j%2?0x476b86:0x654252);
      if(j%4===1)box(f,.61,h+.374,0,.061,.63,.064,0xd89152);
    }
  }
  function palm(x,z,h,t){
    let a=tab(x,0,z,t,1.14);
    if(x>144&&x<165&&z>26&&z<28)a.userData.sweep=.54;
    if(z===21.689)a.userData.sweep=.21;
    if(x===10.04)a.userData.sweep=.12; // Keep the crown in front of the Luxor sign.
    cyl(a,0,h*.5,0,.073,.161,h,0x935535,8);
    for(let i=1;i<12;i++)cyl(a,0,h*i/12,0,.16-i*.007,.18-i*.007,.067,0xc28242,8);
    let head=group(a,0,h,0);
    animate(head,age=>{head.rotation.z=.063*sin(1.52*age+x)});
    for(let i=0;i<9;i++){
      let leaf=turn(head,0,.018*i,0,i*2.4),s=i%3;
      leaf.rotation.z=.064+.153*s;
      leaf.scale.x=.73+.19*rnd(41*i+x);
      poly(leaf,[[0,0],[.34,.24],[.76,.201],[1.096,-.14],[1.226,-.59],[.96,-.282],[.808,-.32],[.748,-.156],[.553,-.206],[.481,-.073],[.31,-.109]],0,[0x136159,0x2b8c65,0x5faa55][s],.033);
      poly(leaf,[[.076,.041],[.34,.225],[.754,.19],[1.052,-.145],[.67,.059]],.019,[0x328669,0x519d72,0x98b966][s],.023);
      strip(leaf,.024,.036,.667,.072,.032,.03,0xb7c871);
      strip(leaf,.664,.072,1.073,-.235,.026,.026,0x90b459);
    }
  }
  const pyramid=tab(4.1,0,-7.88,-4.35,1.81);
  const H=6.31;
  poly(pyramid,[[-9.13,0],[9.13,0],[0,H]],0,0x141c32,.61);
  poly(pyramid,[[-6.258,.052],[0,H],[8.96,.052]],.046,0x192742);
  poly(pyramid,[[-9.064,.047],[-6.27,.047],[0,H]],.053,0x26375d);
  for(let i=1;i<32;i++){
    const u=i/32,y=u*H;
    let x=9*(1-u);
    box(pyramid,0,y,.075,x*2,.026,.034,i%5===0?0x315186:0x27344c);
  }
  for(const s of [-1,1]){
    strip(pyramid,0,H,s*9.13,0,.115+s*.004,.087,0x5272b1);
    strip(pyramid,0,H,s*9.13,0,.152+s*.004,.04,s<0?rose:aqua);
    for(let j=0;j<19;j++){
      const a=(j+.4)/20;
      disc(pyramid,s*9.13*a,(1-a)*H,.176,.039,white,7);
    }
  }
  strip(pyramid,-6.258,0,0,H,.112,.041,aqua);
  strip(pyramid,-6.06,0,0,H,.109,.025,rose);
  const shaft=group(pyramid,0,H,.13);
  box(shaft,0,5.73,0,.076,11.46,.065,'!#e2f7ff');
  for(let j=0;j<6;j++)glow(shaft,0,j*.59,.144,2.6,0x55beff,j===0?.89:.32);
  star(shaft,0,0,.13,.38,white);
  animate(shaft,(_,t)=>{shaft.visible=t>3.2;shaft.scale.y=Math.max(.001,ease(3.2,4.03,t))});
  const facade=tab(4.1,0,-3.22,-4.9,1.32);
  box(facade,0,.584,0,14.7,1.15,.69,0x885a43);
  for(let i=-11;i<=11;i++){
    box(facade,i*.631,.58,.362,.502,.851,.08,0x112a44);
    box(facade,i*.631,.97,.428,.501,.033,.05,amber);
    for(let s of [-1,1])box(facade,i*.631+s*.119,.55,.425,.152,.625,.031,0x28465b);
    glow(facade,i*.631,.889,.588,.819,0xff952a,.323);
  }
  box(facade,0,1.197,0,15.06,.136,.93,gold);
  box(facade,0,1.258,.49,15.04,.05,.04,amber);
  for(let s of [-1,1]){
    let p=group(facade,s*2.168,0,.61);
    poly(p,[[-.754,0],[.754,0],[.508,2.18],[-.508,2.18]],.166,0xe8ad57,.61);
    poly(p,[[-.495,.16],[.495,.16],[.36,1.961],[-.36,1.961]],.189,0xab5b37);
    for(let j=0;j<5;j++){
      const z=.35+.333*j;
      poly(p,[[-.271,z],[.271,z],[0,z+.206]],.223,j%2?gold:cream);
    }
    box(p,0,2.191,0,1.259,.101,.572,cream);
    disc(p,0,2.409,.082,.188,amber,12);
    glow(p,0,2.378,.182,.961,0xffb335,.501);
  }
  box(facade,4.082,1.613,.661,3.137,.813,.216,navy);
  label(facade,'LUXOR',4.082,1.619,.793,3.047,.743,white,'bold Georgia');
  disc(facade,0,2.297,.724,.276,amber);
  for(let s of [-1,1])for(let j=0;j<3;j++)strip(facade,s*.334,2.18+.09*j,s*(1.01+.169*j),2.19+.122*j,.732,.067,j===1?gold:0x3fb5c8);
  for(const [x,h,t] of [[-3.22,2.91,-5.31],[.19,2.558,-5.21],[10.04,2.53,-.03],[21.67,2.91,9.41]])palm(x,-1.943,h,t);
  function turret(x,z,height,r,c,time){
    const f=tab(x,0,z,time,1.27);
    cyl(f,0,height/2,0,r*.95,r,height,0xf3d5aa,10);
    for(const h of [height*.4,height-.46,height-.24]){
      cyl(f,0,h,0,r*1.134,r*1.11,.131,h===height-.46?gold:ivory,10);
    }
    for(let i=0;i<10;i++){
      const p=turn(f,0,0,0,i*PI/5);
      box(p,0,height-.093,r,.34*r,.245,.144,ivory);
      if(i%2===0){
        box(p,0,height-.889,.97*r,.196,.459,.046,navy);
        disc(p,0,height-.658,r+.021,.098,navy,10);
        box(p,0,height-.844,r+.03,.063,.303,.017,amber);
      }
    }
    let hh=2.37*r;
    cyl(f,0,height+.13,0,1.13*r,1.24*r,.271,c,10);
    cyl(f,0,height+.278,0,1.16*r,1.14*r,.061,gold,10);
    cyl(f,0,height+.289+hh/2,0,.039,1.15*r,hh,c,10);
    for(let i=0;i<10;i++){
      let b=turn(f,0,0,0,i*PI/5);
      beam(b,0,height+.314,r*1.117,0,height+.273+hh,.054,.015,i%2?cream:gold,4);
    }
    for(let j=1;j<=3;j++){
      const u=j/4,rr=(1-u)*1.15*r+.039*u;
      cyl(f,0,height+.289+hh*u,0,rr+.013,rr+.038,.038,c===red?0x98332d:c===gold?0xaa7028:0x3f5775,10);
    }
    const y=height+hh+.31;
    cyl(f,0,y+.184,0,.024,.034,.389,gold);
    disc(f,0,y,.039,.085,amber,10);
    const flag=group(f,0,y+.335,0);
    poly(flag,[[0,0],[r*.859,-.164],[0,-.298]],.044,c===red?blue:red);
    animate(flag,a=>{flag.rotation.y=.29*sin(3.12*a+x)});
  }
  for(let i=0;i<6;i++){
    const x=12.32+i*1.83,t=5.33+i*1.083,h=2.978+.31*sin(i*4);
    let f=tab(x,0,-4.823,t,1.27);
    box(f,0,h/2,0,1.821,h,.778,0xffdfaf);
    box(f,0,h-.181,0,1.824,.151,.981,ivory);
    for(let j=-2;j<=2;j++)box(f,j*.382,h+.08,0,.228,.226,.766,ivory);
    for(let j=-1;j<=1;j++){
      let p=group(f,j*.491,h-1.116,.414);
      for(let r=0;r<2;r++){
        let d=r?.098:.148;
        box(p,0,.241,r*.074,d*2,.498,.07,r?navy:gold);
        disc(p,0,.492,r*.074+.024,d,r?navy:gold,10);
      }
      box(p,0,.247,.124,.068,.381,.018,amber);
    }
  }
  for(const [x,h,r,c,i] of [[11.64,3.29,.681,red,0],[13.561,4.23,.83,0x187acc,1],[15.053,3.6,.598,gold,2],[16.833,4.78,.897,red,3],[18.83,4.386,.788,0x148acc,4],[20.646,3.71,.694,red,5],[22.29,4.281,.672,gold,6]]){
    turret(x,-6.356,h,r,c,5.89+i*1.046);
  }
  for(const [x,h,c] of [[12.379,2.41,blue],[14.177,3.41,red],[19.138,3.18,0x1683c7],[21.317,2.64,red]]){
    turret(x,-3.475,h,.562,c,(x-6.21)/1.4);
  }
  const gate=tab(16.672,0,-3.235,5.93,1.17);
  box(gate,0,1.351,0,3.52,2.693,.671,0xcfa67f);
  for(let i=0;i<3;i++){
    let w=.982-.156*i;
    box(gate,0,.681,.386+.063*i,2*w,1.375-.012*i,.078,[cream,0x954532,navy][i]);
    disc(gate,0,1.36,.43+.063*i,w,[cream,0x954532,navy][i]);
  }
  for(let j=-3;j<=3;j++){
    let x=.171*j;
    box(gate,x,1.331+.5*Math.sqrt(.39-x*x),.603,.057,1.12,.05,gold);
  }
  box(gate,0,2.517,.534,3.28,.641,.17,ivory);
  label(gate,'EXCALIBUR',0,2.526,.634,3.184,.489,0x976221,'bold Georgia');
  box(gate,0,3.308,.364,1.563,1.017,.361,ivory);
  box(gate,0,3.344,.559,1.132,.907,.082,ink);
  disc(gate,0,3.337,.639,.394,0x8f3422);
  disc(gate,0,3.337,.661,.373,white);
  disc(gate,0,3.337,.685,.255,0x8f3422);
  disc(gate,0,3.337,.707,.229,white);
  for(let i=0;i<12;i++){
    const tick=group(gate,0,3.337,.68);tick.rotation.z=i*PI/6;
    box(tick,0,.317,0,.039,i%3?.061:.113,.018,0x973621);
  }
  for(const y of [2.882,3.871])box(gate,0,y,.441,1.672,.102,.491,cream);
  for(let s of [-1,1]){
    let p=group(gate,s*1.316,1.63,.642);
    poly(p,[[-.271,0],[.27,0],[.27,-.774],[0,-1.116],[-.271,-.774]],0,blue);
    star(p,0,-.349,.032,.211,amber);
    box(p,0,.059,.03,.652,.069,.084,gold);
  }
  function signal(x,z,theta){
    const p=foreTab(0,0,0,12.4,1.17,turn(world,x,0,z,theta));
    cyl(p,0,1.618,0,.046,.063,3.241,0x45526c,7);
    box(p,0,2.698,0,.396,1.137,.29,0x262943);
    for(let i=0;i<3;i++){
      let y=3.043-i*.35;
      disc(p,0,y,.169,.128,0x101929,11);
      let light=group(p,0,y,.193);
      disc(light,0,0,.016,.098,[rose,amber,mint][i],11);
      glow(light,0,0,.12,.666,[rose,amber,mint][i],.42);
      animate(light,(a,t)=>{light.visible=i===(t<33?2:t<35?1:0)});
    }
  }
  signal(23.176,2.263,-.82);signal(35.014,2.271,-.878);
  for(let side of [-1,1]){
    const x=side<0?23.141:35.187;
    let f=tab(x,0,-2.97,side<0?12.33:20.06,1.18);
    box(f,0,1.74,0,1.391,3.489,.72,0x3a6681);
    for(let j=0;j<5;j++){
      box(f,0,.357+j*.67,.392,1.236,.521,.065,j%2?0x497d9a:0x5093a7);
      strip(f,-.584,.149+j*.67,-.242,.57+j*.67,.437,.046,0x95d4d6);
    }
    box(f,0,3.582,0,1.644,.174,1.36,cream);
    box(f,0,3.495,.672,1.574,.052,.067,ice);
  }
  const cityColors=[0xb36448,0xd5955b,0xc9a077,0xaf6952,0x9f675d,0xd99852];
  for(let i=0;i<10;i++){
    const x=35.979+i*1.908,h=[4.964,6.217,5.53,7.41,6.327,5.857,7.39,5.36,6.491,5.879][i];
    const f=tab(x,0,-9.82+.72*(i%2),20.64+i*.648,1.48);
    let c=cityColors[i%6];
    box(f,0,h/2,0,1.903,h,1.55,c);
    windows(f,0,h*.56,.785,1.52,h*.789,5,Math.floor(h*3),83+i);
    for(const s of [-1,1])box(f,.843*s,h/2,.81,.127,h-.035,.124,cream);
    box(f,0,h,.01,1.98,.217,1.663,gold);
    box(f,0,h+.159,.801,1.931,.063,.074,amber);
    for(let m=0;m<3;m++){
      let w=1.453-m*.318;
      box(f,0,h+.22+m*.223,0,w,.231,w*.681,m%2?0xb6bdac:c);
      box(f,0,h+.18+m*.223,w*.361,w-.028,.061,.044,m%2?white:amber);
    }
    if(i===3||i===6){
      let top=h+.744;
      cyl(f,0,top+.574,0,.107,.491,1.17,0xa2c5c2,8);
      cyl(f,0,top+1.532,0,.029,.074,.818,ivory,6);
      disc(f,0,top+1.988,.05,.067,rose,9);
      for(let j=0;j<4;j++)box(f,0,top+.24*j,.505-.079*j,.843-.146*j,.058,.084,ice);
    }else if(i%2){
      cyl(f,0,h+1.341,0,.033,.767,1.08,0x4f898b,4).rotation.y=PI/4;
    }
  }
  for(let i=0;i<8;i++){
    const f=tab(35.875+i*2.331,0,-4.97+(i%3)*.061,17.424+i*.271,1.434);
    const h=3.45+.797*rnd(i+2821);
    box(f,0,h/2,0,2.325,h,.721,i%2?brick:0xae6237);
    poly(f,[[-1.172,h],[0,h+.831],[1.172,h]],.382,i%2?0x5e4c53:brick,.757);
    for(let s of [-1,1]){
      strip(f,s*1.168,h,0,h+.826,.489,.124,cream);
      strip(f,s*1.172,h+.049,0,h+.886,.524,.038,amber);
      for(let j=0;j<11;j++)box(f,s*(1.026-.086*(j%2)),.26+.293*j,.38,.163,.084,.074,0xe5965d);
    }
    for(let j=-1;j<=1;j++){
      const a=group(f,j*.639,h-1.756,.435);
      for(let m=0;m<2;m++){
        let r=m?.206:.274;
        box(a,0,.55,m*.075,2*r,1.13-.041*m,.061,m?0x2f4654:cream);
        disc(a,0,1.118,m*.075+.038,r,m?navy:cream,12);
      }
      for(let s of [-1,1])box(a,s*.08,.613,.14,.106,.859,.03,amber);
      box(a,0,.653,.173,.408,.063,.051,navy);
    }
    box(f,0,h-1.874,.448,2.281,.142,.316,gold);
    box(f,0,h-1.813,.626,2.216,.034,.043,white);
    disc(f,0,h+.232,.502,.161,amber,12);
  }
  const track=tab(34.85,0,-6.184,19.52,1.851);
  const points=[[0,3.87],[2,4.04],[4,4.93],[6.79,6.53],[8.96,7.313],[10.43,7.081],[11.99,5.08],[13.18,3.51],[14.413,3.83,.274]];
  for(let j=0;j<=16;j++){
    const u=j/16;
    points.push([15.412+1.386*sin(u*TAU)+.461*u,3.921+1.456*(1-cos(u*TAU)),.301-.635*u]);
  }
  points.push([17.621,4.728,-.267],[19.8,3.914,0]);
  const ride=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z??.162*sin(x*1.2))));
  const steps=144;
  for(let j=0;j<steps;j++){
    let a=ride.getPointAt(j/steps),b=ride.getPointAt((j+1)/steps);
    let ra=ride.getTangentAt(j/steps),rb=ride.getTangentAt((j+1)/steps);
    const {x,y,z}=a;
    for(let s of [-.096,.096])beam(track,x-ra.y*s,y+ra.x*s,z,b.x-rb.y*s,b.y+rb.x*s,b.z,.061,s>0?0xff3831:0xbe202b,5);
    beam(track,x+.101*ra.y,y-.101*ra.x,z,b.x-.104*rb.y,b.y+.104*rb.x,b.z,.042,red,4);
    if(j%8===3&&!(x>13.79&&x<17.41&&y>4.42)){
      let i=j%16===3?1:-1;
      beam(track,x,y-.109,z,x+.736*i,0,z-.42,.067,ivory);
      beam(track,x,y*.77,z-.106,x-i*.644,0,z-.528,.057,0xbbc6bd);
      box(track,x,y-.162,z,.354,.174,.283,0xb83737);
    }
  }
  for(let j=0;j<5;j++){
    let car=group(track);
    box(car,0,.226,0,.453,.223,.431,0xcd2821);
    box(car,0,.291,.223,.428,.072,.031,amber);
    for(let s of [-1,1])disc(car,.138*s,.143,.235,.058,ink,8);
    box(car,-.133,.407,0,.085,.166,.387,0x31334e);
    animate(car,(age)=>{
      let v=(age*.172+.114-j*.0142)%1;
      let p=ride.getPointAt(v),r=ride.getTangentAt(v);
      car.position.copy(p);car.rotation.z=Math.atan2(r.y,r.x);
      car.scale.setScalar(ease(0,.032,v)*(1-ease(.966,1,v)));
    });
  }
  box(world,42.449,.034,-3.23,15.74,.145,2.934,0x856d55);
  box(world,42.449,.124,-3.23,15.53,.068,2.735,0x226070);
  for(let j=0;j<42;j++){
    let r=group(world,35.17+rnd(j+238)*14.59,.168,-4.327+2.356*rnd(j+9));
    box(r,0,0,0,.176+.591*rnd(25+j),.016,.039,j%3?0x719ea0:amber);
    animate(r,(_,t)=>{r.scale.x=.706+.31*sin(3.12*t+j)});
  }
  const statue=tab(38.17,.17,-2.537,17.27,1.539);
  box(statue,0,.373,0,2.764,.736,1.31,0xcb9978);
  for(let i=0;i<4;i++)box(statue,0,.716+.143*i,0,2.715-.202*i,.151,1.369-.068*i,i%2?0xe4c6a2:0xb78258);
  poly(statue,[[-.964,1.199],[.959,1.199],[.735,2.453],[-.776,2.453]],.554,0xe9c9a1,1.074);
  for(let i=-2;i<=2;i++)box(statue,i*.306,1.844,.566,.144,.561,.051,0x986849);
  box(statue,0,2.457,0,1.898,.184,1.307,cream);
  box(statue,0,2.622,0,1.681,.138,1.114,0xb78766);
  let liberty=group(statue,0,2.685,.051);
  const copper=0x5db2a0,verdigris=0x388176,patina=0xa6ddc4;
  poly(liberty,[[-.782,0],[-.445,.431],[-.309,1.56],[-.522,2.122],[-.23,2.541],[.341,2.474],[.595,1.248],[.404,1.064],[.76,0]],.164,copper,.413);
  poly(liberty,[[-.648,.08],[-.132,1.863],[-.232,.11]],.203,patina);
  poly(liberty,[[-.208,.037],[.216,1.761],[.548,.06]],.216,verdigris);
  poly(liberty,[[.039,.112],[.254,1.342],[.414,.058]],.238,copper);
  poly(liberty,[[-.511,2.166],[-.362,2.497],[.368,2.18],[-.169,1.413]],.243,patina);
  poly(liberty,[[-.383,2.036],[-.83,3.49],[-.663,3.683],[-.205,2.416]],.145,copper,.194);
  strip(liberty,-.724,3.473,-.331,2.429,.195,.092,patina);
  poly(liberty,[[-.845,3.711],[-.671,3.711],[-.59,4.109],[-.937,4.109]],.199,verdigris);
  box(liberty,-.756,4.103,.13,.467,.079,.194,gold);
  const flame=group(liberty,-.746,4.142,.216);
  poly(flame,[[-.132,.03],[-.179,.222],[-.088,.339],[-.166,.559],[.111,.39],[.19,.157],[.071,0]],.057,amber);
  poly(flame,[[-.069,.015],[.009,.277],[.093,.056]],.091,white);
  glow(flame,0,.236,.179,1.287,0xffb129,.73);
  animate(flame,age=>{flame.scale.y=1+.121*sin(9*age);flame.rotation.z=.066*sin(7.162*age)});
  for(let i=-3;i<=3;i++){
    let ray=group(liberty,0,2.783,0);ray.rotation.z=i*.484;
    poly(ray,[[-.094,.224],[.009,.652],[.081,.233]],.073,patina);
  }
  disc(liberty,0,2.767,.145,.302,verdigris,11);
  poly(liberty,[[-.201,2.866],[.183,2.866],[.143,2.584],[0,2.455],[-.171,2.569]],.182,patina);
  strip(liberty,-.273,2.887,.269,2.89,.201,.08,copper);
  poly(liberty,[[.211,1.382],[.546,1.295],[.726,2.136],[.42,2.203]],.282,verdigris,.083);
  strip(liberty,.459,1.433,.708,1.763,.327,.149,patina);
  let name=tab(44.719,.138,-3.173,24.026,1.247);
  for(let j=-4;j<=4;j++){
    const a=group(name,0,2.379,0);a.rotation.z=j*.307;
    poly(a,[[-.212,.248],[0,2.176-.093*Math.abs(j)],[.212,.248]],.031,'!#de2b1b',.142);
    strip(a,0,.931,0,1.974-.081*Math.abs(j),.051,.038,amber);
  }
  box(name,0,2.914,.089,3.586,1.268,.119,0x9d242a);
  box(name,0,2.914,.164,3.421,1.142,.049,'!#bd301c');
  for(const y of [2.639,3.195])label(name,'NEW YORK',0,y,.215,3.287,.647,white,'bold Georgia');
  for(let i=0;i<15;i++)for(const s of [-1,1])disc(name,-1.616+i*.231,2.916+.59*s,.212,.035,amber,7);
  function marquee(f,h,width,offset){
    box(f,0,h/2,0,width+.164,h,.309,gold);
    box(f,0,h/2,.167,width,h-.129,.034,navy);
    const pivot=.221+(h-.74)/44;
    const dyes=[aqua,mint,ice,amber,'!#ee4993',rose];
    for(let j=0;j<19;j++){
      let blade=group(f,0,.271+j*(h-.541)/18,pivot);
      box(blade,0,0,0,width,.023,.027,0x995126);
      for(let i=0;i<2;i++){
        let a=group(blade);a.rotation.x=i*PI;
        box(a,0,0,.034,width*(.731+.135*sin(j*.613)),(h-.74)/22,.029,dyes[(Math.floor(j/3)+3*i+offset)%6]);
      }
      animate(blade,age=>{
        const phase=max(0,age-j*.061);
        blade.rotation.x=PI*(Math.floor(phase/1.64)+ease(0,.59,phase%1.64));
      });
    }
    for(let s of [-1,1])box(f,s*(width/2+.035),h/2,pivot*.5+.093,.068,h-.09,pivot-.115,amber);
  }
  const blade=panel(50.17,1.53,-.939,26.54,1.56);
  marquee(blade,8.29,1.159,1);
  for(const s of [-1,1])for(let i=0;i<(s===1?5:7);i++){
    const f=panel(54.143+i*3.02,s===1?36.63:-1.866,s===1?PI:0,30.83+i*.821+(s===1?3:0),1.167);
    let h=4.075+3.37*rnd(i+347*s);
    box(f,0,h/2,0,2.988,h,2.014,i%2?0x263550:0x464160);
    windows(f,0,.61*h,1.019,2.681,h*.723,6,8,i+62,true);
    const end=turn(f,s*1.53,.61*h,0,s*PI/2);
    windows(end,0,0,0,1.737,h*.721,4,9,i+93,false);
    for(let j=0;j<2;j++)box(f,0,h-.22*j,0,3.005,.086,2.135,j?ice:aqua);
    box(f,0,1.072,1.149,2.993,.227,.374,i%2?0x714969:0xa86f5d);
  }
  function lantern(x,z,angle,time,curb=false){
    const lamp=curb?foreTab(0,0,0,time,1.037,turn(world,x,0,z,angle)):panel(x,z,angle,time,1.037);
    cyl(lamp,0,1.536,0,.043,.074,3.083,0x597282,7);
    cyl(lamp,0,.231,0,.102,.137,.437,navy,7);
    beam(lamp,0,3.043,0,0,3.432,.614,.046,steel,6);
    beam(lamp,0,3.432,.614,0,3.432,1.03,.046,steel,6);
    box(lamp,0,3.39,.953,.358,.116,.503,gold);
    box(lamp,0,3.29,.953,.276,.086,.447,white);
    glow(lamp,0,3.296,.961,2.067,0xffab3e,.793);
  }
  for(let j=0;j<5;j++)for(const s of [-1,1]){
    const sx=[49.87,54.29,61.41,66.24,72.95][j];
    lantern(sx,12.6+8.864*s,s<0?0:PI,(s<0?28.67:34.247)+j*.613,true);
    lantern(29.1+5.76*s,-3.93-j*4.038,-s*PI/2,(s<0?11.15:17.04)+j*.517);
  }
  for(const x of [56.12,68.01]){
    const overpass=turn(world,x,0,12.6,-PI/2);
    for(const s of [-1,1])box(overpass,s*8.917,1.14,0,.556,2.279,1.657,0x40435e);
    box(overpass,0,2.414,0,18.691,.516,2.264,0x47648d);
    for(let j=0;j<2;j++)box(overpass,0,2.244+j*.351,1.149,18.712,.057,.069,j?amber:aqua);
    for(let i=-9;i<=9;i++){
      box(overpass,i,2.859,1.09,.066,.403,.076,0x7f94af);
      strip(overpass,i-.427,2.701,i,3.067,1.069,.061,steel);
    }
    box(overpass,0,3.072,1.09,18.891,.047,.089,ice);
  }
  const hotelAngle=PI+.238;
  const hotel=turn(world,44,0,34.7,hotelAngle);
  for(let i=-4;i<=4;i++){
    const n=Math.abs(i),h=9.393-.707*n,w=2.878;
    const f=tab(i*2.896,0,-n*.58,34.83+.749*(i+4),1.46,-1,hotel);
    const a=turn(f,0,0,0,.183*Math.sign(i));
    box(a,0,h/2,0,w,h,1.664,0x0c604e);
    for(const s of [-1,1])box(a,1.39*s,h/2,.858,.089,h-.023,.148,0x58ab82);
    let rows=13-n;
    for(let j=0;j<rows;j++){
      let y=h-.632-.419*j;
      box(a,0,y,.862,w-.193,.289,.043,0x0b383e);
      box(a,0,y+.156,.894,w-.19,.078,.065,j%3?'!#20b57c':'!#5ae999');
      for(let m=-4;m<=4;m++){
        let v=rnd(i*131+j*67+m);
        if(v<.381)continue;
        box(a,m*.293,y,.908,.217,.137,.042,v<.717?'!#179371':v<.94?'!#f5bc5c':white);
      }
    }
    for(let j=0;j<2;j++)box(a,0,h-.204*j,0,w+.061,.097,1.868,j?gold:mint);
    const rim=turn(a,w*.505,h*.5,0,PI/2);
    windows(rim,0,0,0,1.51,h-.73,5,19,461+i,true);
  }
  const crown=tab(0,0,1.407,37.924,1.39,-1,hotel);
  box(crown,0,9.058,0,6.874,1.093,.364,0x113d32);
  for(let s of [-1,1])box(crown,0,9.086+s*.532,.214,6.943,.074,.079,gold);
  label(crown,'MGM GRAND',0,9.043,.217,6.758,.973,amber,'bold Georgia');
  for(let i=-3;i<=3;i++)glow(crown,i*.918,9.036,.35,1.49,0xff9d17,.269);
  const platform=turn(world,44,deck,31.417,hotelAngle);
  box(platform,0,-.285,-.841,18.84,.554,2.481,0x276657);
  for(let i=-6;i<=6;i++){
    const f=tab(i*1.397,0,-.813,38.641+.383*(i+6),1.094,-1,platform);
    f.userData.sweep=1.07;
    box(f,0,1.199,0,1.387,2.398,.927,0x23545b);
    for(let j=-1;j<=1;j++){
      box(f,j*.381,1.056,.482,.291,1.832,.097,0x357682);
      box(f,j*.381+.157,1.056,.536,.033,1.827,.054,gold);
    }
    box(f,0,2.406,.04,1.389,.481,1.66,0xbe7834);
    box(f,0,2.424,.874,1.365,.118,.057,amber);
    for(let j=-2;j<=2;j++)disc(f,.28*j,2.241,.921,.044,white,9);
  }
  for(let s of [-1,1]){
    const screen=foreTab(s*3.632,0,.489,s<0?39.7:42.56,1.429,platform);
    marquee(screen,5.283,1.481,s<0?1:3);
    const side=foreTab(s*5.491,0,.169,s<0?39.22:42.84,1.529,platform);
    for(let j=0;j<5;j++){
      let f=group(side,0,0,0);f.rotation.z=s*(-.1+j*.123);
      let h=3.62-.45*j;
      poly(f,[[-.14,0],[.14,0],[.29,h-.26],[0,h],[-.278,h-.26]],.129*j,gold);
      strip(f,0,.08,0,h-.063,.129*j+.02,.044,amber);
    }
  }
  const pedestal=foreTab(-.6,0,1.043,42.618,1.21,platform);
  for(let i=0;i<4;i++)box(pedestal,0,.128+.241*i,0,3.813-.216*i,.243,1.317-.146*i,i%2?gold:0x795336);
  box(pedestal,0,.617,.541,2.817,.132,.058,amber);
  const lion=group(pedestal,0,.886,.148);
  const ochre=0xbd6b23,sun='!#f0ac3a',light='!#ffdc83';
  const form=(pts,z,c,d=.071)=>poly(lion,pts,z,c,d);
  for(let i=0;i<21;i++){
    let ray=group(lion,-.382,1.976,-.035+.037*(i%2));
    ray.rotation.z=-1.598+i*.1598;
    let h=i%2?2.221:2.514;
    poly(ray,[[-.052,.795],[.052,.795],[.146,h-.317],[0,h],[-.131,h-.317]],0,i%2?0xffac28:0xdb7831);
    box(ray,0,h-.669,.014,.034,.633,.019,amber);
  }
  form([[-1.25,.318],[-1.043,.699],[-.743,1.847],[-.186,2.264],[.653,1.971],[1.287,1.129],[1.458,.3],[1.169,.052],[-1.303,.052]],.034,ochre,.331);
  form([[-.483,1.437],[.229,2.093],[1.113,1.194],[.329,.512]],.115,sun);
  form([[.114,.074],[.337,.72],[.709,1.24],[1.062,1.302],[1.373,.821],[1.265,.12]],.168,gold);
  form([[.356,.137],[.891,.692],[1.171,.591],[1.04,.077]],.203,light);
  form([[-1.161,.118],[-.737,1.252],[-.273,1.621],[.156,1.491],[-.124,.682],[-.813,.153]],.249,sun);
  for(let s of [-1,1]){
    let x=s<0?-1.156:-.285;
    form([[x-.396,.039],[x-.289,.298],[x+.142,.382],[x+.33,.096],[x+.191,.029]],.31,light);
    for(let j=0;j<3;j++)strip(lion,x-.234+j*.146,.06,x-.191+j*.146,.169,.363,.022,ochre);
  }
  for(let j=0;j<15;j++){
    let f=group(lion,-.411,1.911,.388);
    f.rotation.z=j*TAU/15;
    let h=1.068+.128*cos(3*j);
    poly(f,[[-.146,.216],[-.303,.662],[-.144,h],[.226,.809],[.245,.311]],j*.006,j%2?gold:ochre,.093);
    strip(f,-.067,.467,-.121,h-.212,j*.006+.022,.057,sun);
  }
  form([[-1.173,2.386],[-.714,2.649],[-.149,2.581],[.144,2.216],[-.153,1.676],[-.596,1.498],[-1.046,1.807]],.527,sun);
  form([[-.937,2.219],[-.802,2.301],[-.487,2.167],[-.821,2.134]],.569,0x744126);
  form([[-.192,2.392],[.128,2.53],[.139,2.246]],.581,light);
  form([[-1.276,1.82],[-.953,2.204],[-.552,1.926],[-.797,1.534],[-1.251,1.582]],.601,light);
  form([[-1.357,1.949],[-1.052,1.894],[-1.231,1.743]],.657,0x613927);
  strip(lion,-1.202,1.644,-.864,1.671,.679,.038,ochre);
  glow(lion,-.227,2.96,.676,2.592,0xff8d07,.278);
  glow(lion,.874,.559,.537,1.977,0xffb332,.19);

  const sign=panel(-11.54,-3.593,-.717,-11.97,1.46);
  for(const s of [-1,1]){
    box(sign,1.958*s,2.813,0,.203,5.584,.224,0x157ea1);
    box(sign,1.958*s,.124,0,.552,.218,.48,0xa76647);
    for(let j=0;j<2;j++)box(sign,1.932*s+.061*j,.886,.139,.041,1.454,.059,0x52b9cc);
  }
  box(sign,0,5.551,0,4.064,.207,.223,0x156f93);
  const gem=group(sign,0,3.511,.304);
  for(let i=0;i<3;i++){
    const w=4.093-.194*i,h=1.841-.116*i;
    poly(gem,[[-w,-.188],[-w,.188],[-w+.199,.366],[-.352,h],[.352,h],[w-.199,.366],[w,.188],[w,-.188],[w-.199,-.366],[.352,-h],[-.352,-h],[-w+.199,-.366]],.044*i,[0xa56637,0xffba25,0xfff9dc][i],i?.049:.218);
  }
  for(let s of [-1,1])for(let k of [-1,1])for(let j=0;j<15;j++){
    const x=.218+j*.253;
    disc(gem,s*x,k*(1.568-.378*(x-.334)),.117,.051,white,8);
  }
  for(let i=0;i<7;i++){
    const d=group(gem,(i-3)*.641,1.328,.169);
    disc(d,0,0,.007,.353,0x9e9583,16);
    disc(d,-.016,.023,.044,.314,0xfffae7,16);
    label(d,'WELCOME'[i],0,.041,.071,.476,.511,0xe3352b,'bold Arial');
  }
  label(gem,'TO',-1.347,.665,.137,.632,.403,blue,'bold Arial');
  label(gem,'Fabulous',.393,.649,.141,2.689,.706,0x2061ab,'italic Georgia');
  label(gem,'LAS VEGAS',0,-.074,.131,5.278,.911,0xe4382c,'bold Arial');
  label(gem,'N E V A D A',0,-.846,.131,2.746,.436,blue,'bold Arial');
  star(gem,-1.926,2.097,.203,.963,0xf26730);
  star(gem,-1.926,2.097,.224,.772,0xd63128);
  disc(gem,-1.926,2.097,.246,.122,cream,12);
  const island=group(world,-12.411,.067,-3.207);
  const lawn=cyl(island,0,0,0,1,1,.081,0x51893c,31);lawn.scale.z=2.071;lawn.scale.x=6.733;
  for(let j=0;j<3;j++)palm(-19.2+j*6.17,-6.474-j*.269,3.643+rnd(4+j),-12.2+j*.613);
  for(let i=0;i<11;i++){
    let q=tab(-18.02+i*1.137,0,-2.122+.213*sin(i),-11.78+.12*i,.774);
    for(let s=-2;s<=2;s++){
      let p=group(q);p.rotation.z=.484*s;
      poly(p,[[-.078,0],[-.101,.213],[0,.287+.255*rnd(17*i+s)],[.102,.177],[.061,0]],.036*s,s%2?0x257467:0x84a044);
    }
  }
  box(world,-12.029,-.005,-10.1,19.563,.084,4.741,0x56596b);
  for(let i=0;i<10;i++)box(world,-20.516+i*1.91,.046,-10.1,.991,.018,.084,cream);
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    const a=turn(world,0,.051,j===0?-9.389:3.739+j*2.012,j===0?PI:0);
    auto(a,3*i+j);
    k.animate(a,(_,t)=>{
      const x=j===0?-1.602-3.108*t+i*6.279
        :-5.624-6.829*i-2.556*j+(3.324+.529*j)*t;
      a.position.x=x;
      a.visible=x>-26&&x<(j===0?-2.138:19.156);
      a.position.y=.051-(j===0?ease(-4.117,-2.138,x):ease(16.333,19.156,x));
    });
  }
  const mandalay=tab(-5.712,0,-13.427,-9.144,1.539);
  for(let s=-1;s<=1;s++){
    let wing=turn(mandalay,s*3.305,0,-.655*Math.abs(s),.396*s);
    const h=6.732-.697*Math.abs(s);
    box(wing,0,h/2,0,3.664,h,1.073,0xac7426);
    for(let i=0;i<17;i++)box(wing,0,h-.707-i*.316,.548,3.559,.199,.046,i%4===0?0xe2b349:0xffd365);
    box(wing,0,h-.132,0,3.758,.276,1.167,cream);
    if(s===0)label(wing,'MANDALAY BAY',0,h-.339,.602,3.156,.327,0x5f351b,'bold Georgia');
  }
  const dunes=group(world);
  for(let j=0;j<16;j++){
    const x=-34+4.822*j,h=2.81+4.42*rnd(j+410);
    const peak=group(dunes,x,0,-18.081-2*rnd(j));
    poly(peak,[[-7,0],[-3.219,h*.663],[0,h],[1.166,h*.774],[2.114,h*.819],[6.723,0]],-.181*j,j%2?0xa07b7c:0x875e62);
    poly(peak,[[-5,0],[0,h],[-.344,h*.579],[1.091,h*.318],[.501,0]],.032-.181*j,j%2?0xf6ba78:0xc98359);
  }
  animate(dunes,(_,t)=>{dunes.scale.y=1-ease(-1.31,6.142,t)*.997});
  const nightSky=world.background.clone(),daySky=new T.Color(0x99d7e7),sunset=new T.Color(0xef9377);
  const dayLight=new T.Color(0xfff1c8),evening=new T.Color(0xffa853),keyNight=k.keyLight.color.clone();
  const levels=[k.sky.intensity,k.keyLight.intensity,k.edge.intensity];
  animate(group(world),(_,t)=>{
    const amberHour=ease(-2.61,2.714,t),dark=ease(1.56,6.791,t),inDay=1-dark;
    world.background.copy(daySky).lerp(sunset,amberHour).lerp(nightSky,dark);
    world.fog.color.copy(world.background);
    world.fog.near=mix(18.1,19,dark)+ease(49,60,t)*3.731;
    world.fog.far=mix(45,50,dark)+ease(49,60,t)*17;
    k.sky.intensity=levels[0]+inDay*.931;
    k.keyLight.intensity=levels[1]+inDay*1.641;
    k.keyLight.color.copy(dayLight).lerp(evening,amberHour).lerp(keyNight,dark);
    k.edge.intensity=levels[2]-.593*inDay;
  });
  const pharaoh=foreTab(3.977,.043,-2.039,-2.436,1.59);
  const sand=0xebbd82,pale=0xffdb9d,shade=0xc2834c,lapis=0x194c82;
  for(let j=0;j<3;j++)box(pharaoh,0,.085+j*.146,.152,4.364-.282*j,.153,1.123-.101*j,j%2?shade:pale);
  poly(pharaoh,[[-1.358,.401],[-1.092,1.846],[-.718,2.42],[.846,2.526],[1.223,1.829],[1.476,.419]],.369,sand,.653);
  for(let s of [-1,1]){
    let paw=group(pharaoh,s*1.231,.417,.283);
    box(paw,0,.362,0,.704,.719,.789,sand);
    box(paw,0,.186,.481,.761,.378,.41,pale);
    for(let i=-1;i<=1;i++)disc(paw,i*.212,.256,.707,.127,0xe0a965,8);
    poly(pharaoh,[[s*.56,1.154],[s*1.389,1.064],[s*1.28,2.054],[s*1.599,3.684],[s*.791,4.297],[0,4.388],[0,3.284]],.377,lapis,.349);
    for(let i=0;i<10;i++){
      let y=1.195+.245*i,w=1.347-.041*Math.min(3,i)+.058*Math.max(i-3,0);
      strip(pharaoh,.659*s,y+.15,w*s,y,.403,.106,0xefbb46);
    }
    strip(pharaoh,1.235*s,2.123,1.567*s,3.711,.417,.066,gold);
    strip(pharaoh,.753*s,4.219,1.596*s,3.691,.416,.101,gold);
    disc(pharaoh,.79*s,2.787,.453,.186,sand,11);
  }
  poly(pharaoh,[[-.854,3.719],[-.743,2.613],[-.449,2.212],[-.211,2.11],[.237,2.11],[.563,2.32],[.79,2.893],[.813,3.771]],.493,pale,.383);
  poly(pharaoh,[[.415,3.431],[.838,3.695],[.767,2.687],[.379,2.25],[.574,2.651]],.514,0xdfab71);
  box(pharaoh,0,3.727,.496,1.738,.149,.07,gold);
  for(let j=0;j<9;j++)strip(pharaoh,(j-4)*.171,3.821,(j-4)*.123,4.24,.443,.079,gold);
  disc(pharaoh,0,3.916,.552,.116,red,11);
  cyl(pharaoh,0,3.841,.557,.072,.051,.284,gold,7);
  for(const s of [-1,1]){
    const eye=group(pharaoh,s*.373,3.063,.527);
    strip(eye,s*-.254,.173,s*.136,.229,.02,.064,ink);
    strip(eye,s*.136,.229,s*.312,.171,.02,.039,ink);
    poly(eye,[[s*-.236,0],[s*-.04,.061],[s*.291,.038],[s*.066,-.041],[s*-.108,-.048]],.036,ink);
    disc(eye,0,0,.056,.058,lapis,9);
    disc(eye,-.018,.017,.072,.016,white,6);
  }
  poly(pharaoh,[[0,3.107],[-.128,2.774],[.117,2.781]],.558,shade);
  poly(pharaoh,[[-.231,2.576],[.203,2.576],[.093,2.511],[-.101,2.513]],.542,0xad503b);
  poly(pharaoh,[[-.177,2.143],[-.14,1.33],[.126,1.33],[.181,2.143]],.527,lapis);
  for(let i=0;i<5;i++)box(pharaoh,0,1.376+.151*i,.543,.27,.039,.037,gold);
  for(const s of [-1,1])strip(pharaoh,.881*s,1.371,.179*s,.896,.416,.137,lapis);
  const needle=foreTab(-1.324,0,-2.178,-3.103,1.256);
  poly(needle,[[-.367,0],[-.211,3.691],[0,4.073],[.214,3.68],[.357,0]],.258,pale,.516);
  poly(needle,[[-.211,3.69],[0,4.073],[.214,3.69]],.275,gold);
  for(let j=0;j<5;j++)label(needle,'LUXOR'[j],0,3.241-.49*j,.281,.34,.452,lapis,'bold Georgia');

  function street(){
    const f=group(world,0,.034,0);f.rotation.x=-PI*.5;
    poly(f,[[57,-4.2],[74,-12.15],[184,-12.15],[184,-21.012],[57,-21.012]],.001,0x191f31,.075);
    box(world,121,.019,25.118,127,.079,8.14,0x57516a);
    box(world,122,-.03,3.744,99,.102,16.72,0x3b354d);
    for(const z of [12.11,21.079])box(world,127,.083,z,111,.134,.122,0xc58d55);
    for(let j=0;j<4;j++){
      const z=13.413+2.13*j;
      if(j!==3)for(let i=0;i<45;i++){
        const x=58+i*2.677;
        box(world,x,.046,z+1.057,.958,.013,.054,j===1?gold:0xa09480);
        box(world,x+.731,.056,z+1.057,.069,.028,.077,j===1?amber:white);
      }
      const dir=j<2?-1:1;
      const fleet=group(world),count=24,step=5.676;
      for(let i=-5;i<count;i++){
        const phase=(i+5+2*j)%5;
        let a=turn(fleet,i*step+.677*sin(phase*3.62+j),.067,z,dir<0?PI:0);
        const c=[0x546377,0x323741,0xe8d5b1,0x774445,0xd8a635][phase];
        box(a,0,.24,0,1.793,.328,.833,c);
        poly(a,[[-.717,.388],[-.431,.651],[.233,.651],[.532,.388]],.349,0x253651,.696);
        box(a,-.084,.659,0,.72,.044,.701,c);
        for(const s of [-1,1]){
          box(a,.894,.261,.252*s,.031,.121,.206,white);
          box(a,-.893,.263,.251*s,.038,.118,.217,rose);
          box(a,-1.217,.009,.261*s,.603,.014,.091,0x8d2932);
          disc(a,.561*s,.149,.446,.141,0x151a27,8);
          disc(a,.561*s,.149,.459,.067,steel,7);
        }
      }
      k.animate(fleet,(_,t)=>{
        fleet.position.y=.98*(ease(56.51,58.241,t)-1);
        fleet.position.x=55+(t*(2.776+.237*j)*dir+785.93+j*4.193)%(5*step);
      });
    }
    const desc=group(world,0,0,27.57);
    span(desc,50.763,61.27,deck,.077,3.258,true);
    for(const x of [51.421,54.45,57.53,59.44]){
      const h=deck-(x-50.76)*.228;
      box(desc,x,(h-.275)/2,0,.421,h-.274,2.373,glass);
    }
    const bend=group(world,0,.077,0);bend.rotation.x=-PI*.5;
    for(let j=0;j<16;j++){
      const x=mix(61.271,70,j/16),b=mix(61.271,70,(j+1)/16),l=pathZ(x),r=pathZ(b);
      poly(bend,[[x,-l+1.671],[b,-r+1.671],[b,-r-1.671],[x,-l-1.671]],0,j%2?0xf0be87:0xe0ad76,.074);
      for(let s of [-1,1])strip(bend,x,-l+1.54*s,b,-r+1.54*s,.012,.085,0xb46939);
    }
    const path=group(world,0,0,24.5);
    span(path,70,90,.077,.077,3.35,false);
    span(path,90,96.71,.077,deck,3.35,true);
    span(path,96.71,104.61,deck,deck,3.35,true);
    span(path,104.61,111.44,deck,.077,3.35,true);
    span(path,111.44,137.581,.077,.077,3.35,false);
    span(path,137.581,144.43,.077,deck,3.35,true);
    span(path,144.43,159.643,deck,deck,3.35,true);
    for(const x of [96.861,104.548,144.337,157.061]){
      box(path,x,1.063,0,.591,2.161,2.65,0x67647a);
      box(path,x,1.981,0,1.163,.443,2.86,steel);
    }
    for(const x of [96.715,104.442]){
      const lane=turn(world,x,0,0,-PI/2);
      span(lane,8.846,22.833,deck,deck,2.377,true);
      span(lane,2.411,8.846,.077,deck,2.377,true);
      for(const z of [9.334,21.713])box(lane,z,1.081,0,.666,2.169,1.823,0x67647a);
    }
    const flamingo=turn(world,100.51,0,0,-PI/2);
    box(flamingo,20,.066,0,56,.011,6.491,0x181f34);
    for(let i=-2;i<=16;i++)for(let s=-1;s<=1;s++){
      let v=i*2.575;
      if(v<22&&v>11)continue;
      box(flamingo,v,.082,s*1.411,.961,.009,.06,s===0?gold:cream);
    }
    for(const x of [59.14,70.517,76.11,84.841,89.26,93.27,107.2]){
      palm(x,21.689,x<73?2.211:2.721+rnd(91+x)*1.461,43+(x-58)*.718);
    }
    for(let j=0;j<12;j++){
      const x=j===4?94.432:73.184+j*5.804;
      if(x<97||x>105)lantern(x,11.996,0,49.771+j*3.842);
    }
  }
  street();
  for(let i=0;i<33;i++){
    let x=63.517+3.487*i,h=3+7.267*rnd(381+i);
    let f=group(world,x,0,-15.34-4.816*rnd(112+i));
    box(f,0,h*.5,0,3.46,h,2.027,i%2?0x273955:0x39354e);
    windows(f,0,h*.517,1.024,3.25,h*.906,8,Math.round(h*2.071),i+514,true);
  }
  for(let i=0;i<4;i++){
    const f=panel(55.288+i*3.81,31.688,PI,41.76+i*1.046,1.39);
    const c=[0x8a2228,0x117c69,0xc99c67,0x774452][i];
    box(f,0,1.711,0,3.783,3.397,.811,c);
    for(let j=-2;j<=2;j++){
      box(f,j*.711,1.353,.438,.498,2.294,.113,0x204550);
      box(f,j*.711,1.654,.524,.426,.056,.048,gold);
      if(i===0)for(let m=0;m<3;m++)
        disc(f,j*.711,.528+.681*m,.583,.214,[0xc63a33,0xf2b42c,0x549bc2,0x4d9955,0xc77734][(j+2+m)%5],12);
    }
    box(f,0,2.603,.452,3.795,.129,.774,ivory);
    box(f,0,2.571,.865,3.793,.046,.051,white);
    if(i===1){
      const glasshouse=group(f,0,0,1);
      cyl(glasshouse,0,2.363,0,1.079,1.102,4.675,0x046a50,16);
      for(let j=-6;j<=6;j++)box(turn(glasshouse,0,0,0,PI*j/12),0,2.263,1.098,.041,4.489,.044,0x37c583);
      for(let j=0;j<8;j++)cyl(glasshouse,0,.503+j*.554,0,1.128,1.128,.041,j%2?mint:0x487760,20);
      cyl(glasshouse,0,3.895,0,1.147,1.147,1.176,0xc72124,20);
      const band=turn(glasshouse,0,3.893,0,1.021);
      for(let j=-15;j<=15;j++)box(turn(band,0,0,0,j*.119),0,0,1.155,.016,1.177,.012,'!#ee482d');
      const lettering=label(band,'Coca-Cola',0,0,0,2.264,.571,white,'italic Georgia');
      lettering.geometry=new T.CylinderGeometry(1.183,1.183,.571,28,1,true,-.958,1.916);
      lettering.scale.setScalar(1);
      cyl(glasshouse,0,5.13,0,.416,1.071,.893,0x166e46,15);
      cyl(glasshouse,0,5.722,0,.428,.438,.316,0x0ba578,12);
      cyl(glasshouse,0,5.951,0,.48,.48,.166,0x11915f,13);
    }else{
      for(let j=-3;j<=3;j++)star(f,j*.457,3.023,.494,.154,j%2?amber:white);
    }
  }
  for(let i=0;i<3;i++){
    const f=panel(58.491+i*4.083,.81,.193,42.82+i*.77,1.311);
    const a=group(f);a.rotation.z=(i-1)*.092;
    let h=[8.107,7.614,9.132][i];
    box(a,0,h/2,0,3.113,h,1.296,0x344862);
    f.userData.sweep=.48;
    const pane=windows(a,0,h/2,.675,3.012,h-.286,8,19,388+i);
    const frame=[box(a,0,h,0,3.231,.087,1.386,white)];
    for(const s of [-1,1])frame.push(box(a,s*1.53,h/2,.688,.046,h,.034,amber));
    const nightInk=new T.Color(0x293952);
    for(const edge of frame){
      let lit;
      animate(edge,(_,t,q)=>{
        lit??=edge.material.color.clone();
        edge.material.color.copy(nightInk).lerp(lit,ease(.21,.73,q));
      });
    }
    Object.assign(pane.material,{transparent:true,depthWrite:false,alphaTest:0});
    animate(f,(_,t,q)=>{
      pane.material.opacity=ease(.27,.78,q);
      pane.visible=q>.27;
    });
  }

  function arcade(f,x,y,z,w,h,c,detail){
    const a=group(f,x,y,z),r=w/2;
    for(let m=0;m<2;m++){
      const b=r-.074*m;
      box(a,0,h/2,.092*m,2*b,h-.041*m,.097,m?0x253047:c);
      disc(a,0,h,.092*m+.043,b,m?0x324862:c,13);
    }
    box(a,0,h*.51,.171,.047,h,.047,gold);
    box(a,0,h,.182,w-.129,.043,.043,gold);
    poly(a,[[-.061,h+r-.089],[.061,h+r-.089],[.039,h+r+.029],[-.039,h+r+.029]],.175,ivory,.079);
    if(detail)for(let s of [-1,1])box(a,s*w*.221,h*.573,.149,w*.245,h*.577,.029,detail);
  }
  function columns(f,n,dx,y,h,z,c){
    for(let i=0;i<n;i++){
      let x=(i-(n-1)/2)*dx;
      cyl(f,x,y+h/2,z,.121,.151,h,c,8);
      for(const [d,r] of [[0,.344],[h-.186,.34],[h-.086,.435]])
        box(f,x,y+d+.051,z,r,.104,r,c);
    }
  }
  const opera=panel(80.2,38.37,-2.792,54.8,1.636);
  for(let i=-1;i<=1;i++){
    const a=turn(opera,4.311*i,0,.631*Math.abs(i),-.235*i),h=i?6.931:7.434;
    box(a,0,h/2,0,4.511,h,2.01,0xb45b30);
    windows(a,0,.53*h,1.017,4.316,h-.643,10,12,i+330);
    box(a,0,h,0,4.59,.173,2.142,amber);
    poly(a,[[-2.284,h],[2.284,h],[1.833,h+.967],[-1.833,h+.967]],1.082,0x28507a,2.117);
    box(a,0,h+.981,0,3.892,.117,2.174,amber);
    for(const s of [-1,1])box(a,s*2.13,h/2,1.074,.085,h-.043,.041,amber);
  }
  const hall=panel(73.263,33.118,-2.621,56.505,1.331);
  box(hall,0,1.876,0,6.641,3.742,1.743,0xe9a271);
  for(let i=-3;i<=3;i++){
    arcade(hall,.893*i,.087,.936,.733,1.011,cream,amber);
    arcade(hall,.893*i,1.991,.956,.658,.936,ivory,white);
  }
  columns(hall,8,.89,1.847,1.653,1.186,cream);
  for(const y of [1.754,3.421,3.749])box(hall,0,y,.178,6.886,.133,2.473,pale);
  poly(hall,[[-2.553,3.85],[2.553,3.85],[0,4.815]],1.013,cream,.713);
  poly(hall,[[-1.969,3.951],[1.969,3.951],[0,4.641]],1.071,0xb86642);
  star(hall,0,4.23,1.124,.327,amber);
  const eiffel=panel(79.433,30.281,-2.493,56.472,2.011);
  const metal=0xc78647;
  const bands=[[0,2.282],[1.419,1.69],[2.83,1.133],[4.268,.728],[5.471,.481],[8.56,.243],[9.182,.197]];
  for(let i=0;i<4;i++){
    const side=turn(eiffel,0,0,0,i*PI/2);
    for(let j=0;j<6;j++){
      const [ya,r]=bands[j],[yb,R]=bands[j+1],w=j<3?.369:.188;
      const sub=j===4?7:3;
      const color=j<2?'!#f44936':j<4?white:'!#6388ff';
      for(let s of [-1,1]){
        beam(side,r*s,ya,r,R*s,yb,R,max(.05,w*.32),metal,6);
        beam(side,(r-w)*s,ya,r,(R-w)*s,yb,R,.063,metal,5);
        for(let m=0;m<sub;m++){
          let t=m/sub,u=(m+1)/sub,a=mix(r,R,t),b=mix(r,R,u);
          beam(side,(a-(m%2?w:0))*s,mix(ya,yb,t),a+.035,(b-(m%2?0:w))*s,mix(ya,yb,u),b+.035,.038,color,4);
          if(j===4&&s===1)beam(side,-a,mix(ya,yb,t),a,b,mix(ya,yb,u),b,.029,white,4);
        }
      }
    }
    for(let m=0;m<14;m++){
      let v=m*PI/14,w=(m+1)*PI/14;
      let y=1.95*sin(v),Y=1.95*sin(w);
      beam(side,1.958*cos(v),y,2.228-y*.426,1.958*cos(w),Y,2.228-Y*.426,.092,metal,6);
      beam(side,1.958*cos(v),y,2.267-y*.426,1.958*cos(w),Y,2.267-Y*.426,.037,rose,5);
    }
    for(const j of [2,4,6]){
      const [y,r]=bands[j];
      box(side,0,y+.084,r+.114,2*r+.56,.087,.044,white);
    }
  }
  for(const j of [2,4,6]){
    const [y,r]=bands[j],w=r*2+.556;
    box(eiffel,0,y,0,w,.238,w,0x7d3e2b);
    box(eiffel,0,y-.13,0,w+.117,.092,w+.117,amber);
  }
  cyl(eiffel,0,9.489,0,.158,.336,.467,0x283c81,8);
  cyl(eiffel,0,9.933,0,.027,.076,.456,amber,8);
  disc(eiffel,0,10.22,.034,.084,white,11);
  for(let i=0;i<10;i++){
    const y=.971+i*.94;
    const shine=glow(eiffel,0,y,0,3.43-i*.144,i<3?0xff290b:i<6?0xfff8e9:0x275dff,.441);
    k.animate(shine,(_,t)=>{
      shine.material.opacity=.144+.637*Math.pow(.5+.5*sin(3.221*t-i*.824),3);
    });
  }
  const balloon=panel(83.136,29.939,-2.421,59.752,1.461);
  cyl(balloon,0,1.126,0,.483,.608,2.244,0x233e77);
  for(let j=0;j<6;j++)cyl(balloon,0,.134+j*.396,0,.599,.601,.038,amber);
  const orb=group(balloon,0,3.738,0);
  for(let j=0;j<16;j++){
    const panel=turn(orb,0,0,0,TAU*j/16);
    for(let m=0;m<8;m++){
      let lat=-PI/2+m*PI/8,next=lat+PI/8;
      const p=[0,.5,1].map(u=>[1.39*cos(mix(lat,next,u)),1.734*sin(mix(lat,next,u))]);
      const [[r,h],[rm,hm],[R,H]]=p;
      let b=box(panel,0,hm,rm,.497*rm+.014,Math.hypot(H-h,R-r)+.101,.078,m===3||m===4?'!rgb(32,89,173)':j%2?'!#f23a33':'!#3755aa');
      b.rotation.x=Math.atan2(R-r,H-h);
      beam(panel,r*.208,h,r+.059,R*.208,H,R+.059,.026,amber,4);
    }
  }
  for(let j=0;j<3;j++)cyl(orb,0,(j-1)*.61,0,j===1?1.445:1.317,j===1?1.445:1.317,.054,amber,18);
  const signParis=turn(orb,0,0,0,.133);
  label(signParis,'Paris',0,.079,1.487,2.52,.945,white,'italic Georgia');
  k.animate(orb,(a)=>{orb.position.y=3.738+.136*sin(1.948*a)});
  for(let i=-3;i<=3;i++){
    const f=panel(86.279+i*3.025,-.789+.209*i*i,-.144*i-.068,56.112+.844*(i+3),1.453);
    f.scale.x=.824;
    const h=i===0?9.892:9.079-.219*Math.abs(i);
    box(f,0,h/2,0,3.431,h,1.981,0xf1b77c);
    print(f,0,h*.49,1.011,3.29,h-.676,(ctx,w,H)=>{
      const cw=w/6,rh=H/13;
      for(let q=0;q<6;q++)for(let r=0;r<13;r++){
        ctx.fillStyle=rnd(q+31*r+17*i)>.77?'#ffd686':'#513d45';
        ctx.fillRect(cw*(q+.13),rh*(r+.061),cw*.757,rh*.799);
      }
    },172,true);
    for(let j=-3;j<=3;j++)box(f,j*.541,h*.477,1.037,.081,h*.932,.083,ivory);
    box(f,0,h-.286,0,3.595,.424,2.172,pale);
    for(const y of [h-1.838,h-.446,h-.046])box(f,0,y,1.142,3.541,.056,.056,amber);
    for(let q=-2;q<=2;q++)box(f,q*.583,h-.241,1.114,.407,.166,.051,0x6f5045);
    if(!i){
      cyl(f,0,h+.286,0,.601,.666,.473,pale,8);
      cyl(f,0,h+.703,0,.042,.806,.413,0xa66541,8);
      disc(f,0,h+.939,.168,.114,amber,8);
    }
  }
  const loggia=panel(86.533,3.213,-.068,60.671,1.342);
  box(loggia,0,1.01,0,19.841,2.02,.94,0x996245);
  for(let i=-10;i<=10;i++)arcade(loggia,i*.94,.121,.514,.812,1.088,cream,amber);
  box(loggia,0,2.068,0,20.131,.172,1.294,0xcf763e);
  box(loggia,0,2.147,.627,20.266,.056,.096,white);
  box(loggia,0,3.769,1.117,6.38,.966,.235,0x603529);
  label(loggia,'BELLAGIO',0,3.769,1.28,6.273,.911,amber,'bold Georgia');
  for(let s of [-1,1])cyl(loggia,s*2.868,2.754,1.116,.078,.1,1.204,pale);
  const lake=group(world,86.34,.057,7.992);
  for(let i=0;i<3;i++){
    const rim=cyl(lake,0,.021+i*.029,0,1,1,.05,[0xe1a36c,0xffda99,0x155576][i],48);
    rim.scale.x=11.433-i*.181;rim.scale.z=4.129-i*.086;
  }
  for(let i=0;i<84;i++){
    const x=10.49*cos(2.409*i)*Math.sqrt(i/84),z=3.524*sin(2.409*i)*Math.sqrt(i/84);
    box(lake,x,.119,z,.281+.469*rnd(i+77),.011,.057,i%7?0x518899:amber);
  }
  for(let row=0;row<3;row++)for(let j=-14;j<=14;j++){
    const x=j*.653,z=row===0?-1.51:row===1?-.867*cos(j*.489):1.572*cos(j*.081);
    const f=group(lake,x,.136,z),c=row===0?ice:row===1?white:'!#bce9ff';
    poly(f,[[-.103,.003],[-.048,.733],[.021,.941],[.059,.558],[.096,0]],0,c,.045);
    poly(f,[[.088,.011],[.112,.49],[.058,.827],[.207,.313],[.218,.083]],-.026,0x55bcd2,.027);
    if(j%2===0)glow(f,0,.12,.111,1.023,0x3dbdff,.444);
    for(let m=0;m<3;m++)disc(f,.128*sin(47*j+22*m),.895+.048*m,.044,.026,c,6);
    k.animate(f,(_,t)=>{
      let wave=.5+.5*cos(2.63*t+.543*j+row);
      const fan=Math.pow(.5+.5*cos(1.737*t+row*1.222-Math.abs(j)*.444),2);
      const burst=ease(90.31,92.238,t)*(1-ease(95.357,97.467,t));
      const on=ease(70.71,74.81,t);
      f.scale.y=.019+on*(.381+.825*wave+(2.55+1.91*burst)*fan+(1.459+burst)*Math.pow(1-Math.abs(j)/15,2))*(row===0?1:row===1?.796:.461);
      f.rotation.z=(.173+.14*wave)*sin(2.125*t+j*.233+1.481*row);
    });
  }

  const marble=0xffe4bd,clay=0xb55236,magenta='!#ff3287',blush='!#ffd5df';
  function portico(f,x,y,z,w,h){
    const a=group(f,x,y,z);
    box(a,0,h/2,0,w,h,.91,0x764136);
    columns(a,8,w/8.6,.055,h-.149,.631,marble);
    for(let j=0;j<3;j++)box(a,0,h-.161+j*.094,0,w+.046+.166*j,.092,1.691+.085*j,j===1?gold:cream);
    poly(a,[[-.552*w,h+.059],[.552*w,h+.059],[0,h+.166*w]],.926,marble,1.674);
    poly(a,[[-.414*w,h+.143],[.414*w,h+.143],[0,h+.127*w]],.973,clay);
    for(let s of [-1,1])strip(a,0,h+.166*w,.552*w*s,h+.059,1.012,.052,white);
    disc(a,0,h+.072*w,1.024,.033*w,amber,11);
    for(let j=0;j<3;j++)box(a,0,.128-.052*j,.61,w+.043+.207*j,.072,.745+.411*j,marble);
  }
  for(let i=-1;i<=1;i++){
    const a=panel(111.531+6.21*i,.246+1.113*Math.abs(i),-.247-.355*i,76.5+i*.63,1.749);
    const h=[8.043,10.074,8.706][i+1];
    box(a,0,h/2,0,6.916,h,2.29,0xf1a865);
    box(a,0,h*.489,1.129,6.465,h-.683,.102,0x614449);
    windows(a,0,h*.489,1.192,6.47,h-.695,15,17,33+i);
    for(let m=-4;m<=4;m++)box(a,m*.787,h*.513,1.243,.157,h-.511,.12,marble);
    for(let y of [h-.167,h-1.363,h-1.645,2.42])box(a,0,y,.16,7.054,.164,2.461,cream);
    box(a,0,h+.091,0,7.218,.137,2.743,white);
    portico(a,0,h+.085,.549,5.745,.743);
    if(!i){
      box(a,0,h+.642,1.531,6.195,.686,.123,0xffd49a);
      label(a,'CAESARS PALACE',0,h+.666,1.609,6.208,.686,'!#d4161b','bold Georgia');
    }
  }
  const forum=panel(111.917,6.952,-.229,80.88,1.461);
  for(let i=-1;i<=1;i++){
    const f=turn(forum,i*4.687,0,Math.abs(i)*.692,-i*.352);
    box(f,0,1.746,0,5.099,3.421,1.815,0xd39053);
    for(let j=-2;j<=2;j++)arcade(f,.931*j,.211,1.02,.824,.999,marble,amber);
    portico(f,0,1.782,1.182,4.901,i?1.467:2.079);
    box(f,0,1.726,.033,5.267,.177,2.214,cream);
    if(!i){
      box(f,0,3.746,2.299,5.511,.76,.126,0x6e2816);
      label(f,'CAESARS PALACE',0,3.746,2.392,5.411,.681,'!#ffcd89','bold Georgia');
    }
  }
  const pool=group(world,108.125,.073,9.347);
  for(let i=0;i<3;i++)cyl(pool,0,.109+.056*i,0,2.35-i*.093,2.35-i*.095,.121,[marble,amber,0x197f94][i],32);
  for(let j=0;j<3;j++){
    cyl(pool,0,.59+j*.497,0,.102,.221,.578,marble,12);
    cyl(pool,0,.867+j*.497,0,.879-j*.242,.218,.259,marble,12);
    cyl(pool,0,1.01+j*.497,0,.913-j*.242,.916-j*.242,.067,white,12);
  }
  for(let i=0;i<16;i++){
    const a=turn(pool,0,0,0,i*TAU/16);
    for(let j=0;j<7;j++){
      const y=u=>.303+2.476*u-1.738*u*u,u=j/7,v=(j+1)/7;
      beam(a,0,y(u),1.96-1.167*u,0,y(v),1.96-1.167*v,.021,ice,4);
    }
  }
  for(let i=0;i<6;i++)palm(115.374+2.448*i,10.852,2.41+1.096*rnd(i+23),80.61+.581*i);
  for(const [x,z,angle,n,y,t] of [[91.58,33.833,PI,11,1.85,61.621],[106.67,31.446,PI,5,2.371,84.391],[122.719,5.364,0,8,2.752,85.721]]){
    const f=panel(x,z,angle,t);
    box(f,0,y/2,0,n,y,1.24,clay);
    for(let j=0;j<n;j++){
      const dx=j-n/2+.5;
      box(f,dx,y*.434,.664,.749,y*.677,.057,0x313449);
      box(f,dx,y*.394,.712,.544,y*.498,.046,j%3?amber:ivory);
      box(f,dx,y*.894,.743,.961,.222,.492,j%2?0xb62c39:ivory);
    }
    box(f,0,y+.043,0,n+.133,.099,1.536,white);
  }
  const fl=panel(114.918,35.624,-2.532,87.756,1.461);
  for(let i=-1;i<=1;i++){
    const f=turn(fl,3.773*i,0,.427*Math.abs(i),-.263*i),h=7.51-.719*Math.abs(i);
    box(f,0,h/2,0,4.034,h,1.851,0x622941);
    windows(f,0,h/2,.96,3.736,h-.443,8,13,70+i);
    for(let j=0;j<12;j++)box(f,0,.374+(h-.442)*j/12,.988,3.981,.047,.051,j%3?0xc54365:magenta);
    for(let s of [-1,1])box(f,1.937*s,h/2,.973,.073,h-.037,.044,magenta);
    box(f,0,h,0,4.081,.134,2.017,magenta);
  }
  const fan=panel(114.728,29.63,-2.359,91.755,1.349);
  box(fan,0,.998,0,5.496,1.992,.71,0x771833);
  columns(fan,7,.824,.061,1.811,.529,amber);
  for(let i=-7;i<=7;i++){
    let a=group(fan,0,1.083,.254-.016*Math.abs(i));a.rotation.z=i*.168;
    const h=3.09-.006*i*i;
    poly(a,[[0,0],[-.242,h-.163],[-.181,h+.052],[0,h+.137],[.183,h+.043],[.241,h-.17]],.057,
      i%2?'!#ee193c':'!#b61c42',.145);
    strip(a,0,.746,0,h,.091,.047,i%3?amber:blush);
    disc(a,0,h,.124,.071,blush,7);
  }
  box(fan,0,2.146,.718,5.981,1.101,.257,0x641632);
  label(fan,'Flamingo',0,2.188,.888,5.536,1.164,'!#ff8ab4','italic Georgia');
  for(let s of [-1,1])box(fan,0,2.137+.545*s,.861,6.003,.076,.081,magenta);
  function flamingoBird(parent,x,y,z,scale){
    const a=group(parent,x,y,z);a.scale.setScalar(scale);
    for(let s of [-1,1]){
      strip(a,.091*s,.033,.139*s,.973,0,.043,magenta);
      strip(a,.091*s,.033,.204+.094*s,.038,.006,.044,blush);
    }
    poly(a,[[-.869,1.471],[-.391,1.056],[.044,.944],[.453,1.022],[.606,1.273],[.214,1.476],[-.136,1.487]],.103,magenta,.119);
    poly(a,[[-.673,1.411],[.128,1.383],[.344,1.258],[.051,1.172],[-.309,1.248]],.133,blush);
    const pts=[[.428,1.193],[.671,1.377],[.618,1.661],[.266,2.071],[.289,2.27],[.477,2.373],[.647,2.311]];
    for(let j=1;j<pts.length;j++){
      strip(a,...pts[j-1],...pts[j],.089,.14,magenta,.08);
      disc(a,...pts[j],.122,.071,magenta,8);
    }
    disc(a,.638,2.302,.149,.176,magenta,12);
    disc(a,.689,2.353,.188,.049,white,7);
    poly(a,[[.762,2.377],[1.036,2.23],[1.061,2.102],[.744,2.214]],.167,amber);
    poly(a,[[1.038,2.237],[1.067,2.107],[1.014,2.029],[.924,2.221]],.181,ink);
  }
  flamingoBird(fan,-.064,3.228,.431,1.209);
  for(let i=0;i<4;i++)flamingoBird(fl,1.424+i*1.131,5.616,1.211,.519);
  for(let i=-1;i<=1;i++)glow(fan,i*1.828,2.748,1.074,3.416,0xff3366,.584);
  const wheel=panel(120.987,40.443,-2.549,89.47,2.03);
  const radiusWheel=4.583;
  for(let s of [-1,1]){
    beam(wheel,2.78*s,0,.532,0,5.628,.471,.145,ivory,7);
    beam(wheel,2.216*s,0,-.572,0,5.628,-.364,.12,cream,7);
  }
  const rim=group(wheel,0,5.643,.073);
  for(let i=0;i<56;i++){
    const u=i*TAU/56,v=(i+1)*TAU/56;
    for(const r of [radiusWheel,radiusWheel-.193]){
      strip(rim,r*sin(u),r*cos(u),r*sin(v),r*cos(v),0,.079,i%14<7?aqua:rose,.166);
    }
    if(i%2===0){
      beam(rim,0,0,.163,radiusWheel*sin(u),radiusWheel*cos(u),0,.019,0x8c94af,4);
      const a=group(rim,radiusWheel*sin(u),radiusWheel*cos(u),.159);
      box(a,0,0,0,.317,.224,.206,0x273752);
      disc(a,0,0,.139,.121,white,9);
      k.animate(a,age=>{a.rotation.z=.104*age});
    }
  }
  disc(rim,0,0,.633,.364,rose,16);
  disc(rim,0,0,.68,.211,ice,16);
  k.animate(rim,age=>{rim.rotation.z=-.104*age});

  const venice=panel(130.719,34.167,PI,96.362,1.674);
  const peach=0xf2ae7f,terra=0xc35839;
  box(venice,0,2.812,0,11.612,5.613,1.74,peach);
  box(venice,0,1.989,.911,11.732,3.694,.167,0x804431);
  print(venice,0,4.724,.911,11.61,1.818,(ctx,W,H)=>{
    ctx.fillStyle='#f6b985';ctx.fillRect(0,0,W,H);
    for(let y=0;y<6;y++)for(let x=0;x<33;x++){
      const p=W*(x+.5*(y%2))/32,q=H*y/5;
      ctx.fillStyle='#c3775c';ctx.beginPath();
      ctx.moveTo(p-W/71,q);ctx.lineTo(p,q+H/9);ctx.lineTo(p+W/71,q);ctx.lineTo(p,q-H/9);ctx.fill();
      ctx.fillStyle='#ffe5c7';ctx.fillRect(p-1,q-1,2,2);
    }
  },512,true);
  for(let i=0;i<11;i++){
    let x=(i-5)*1.04;
    arcade(venice,x,.153,1.092,.954,1.206,marble,amber);
    for(let s of [-1,1]){
      arcade(venice,x+.261*s,2.038,1.136,.479,.689,marble,white);
      strip(venice,x+.231*s,2.974,x+.518*s,3.363,1.334,.043,white);
    }
    disc(venice,x,3.293,1.181,.207,marble,12);
    for(let j=0;j<4;j++)disc(venice,x+.087*sin(PI*j/2),3.293+.087*cos(PI*j/2),1.207,.073,0x763726,8);
    if(i%2===1){
      arcade(venice,x,4.049,1.079,.619,.802,marble,amber);
      box(venice,x,4.073,1.26,.813,.079,.24,marble);
    }
    for(let s of [-1,1])poly(venice,[[x+s*.263-.127,5.678],[x+s*.263+.127,5.678],[x+s*.263,6.069]],1.118,cream,.212);
  }
  columns(venice,12,1.04,.151,1.307,1.317,marble);
  for(let y of [1.913,3.621,5.628]){
    box(venice,0,y,.436,11.93,.192,2.186,marble);
    box(venice,0,y+.093,1.552,11.961,.047,.062,white);
  }
  const venetian=panel(131.238,39.365,-2.919,93.66,1.547);
  for(let i=-1;i<=1;i++){
    const f=turn(venetian,4.019*i,0,.477*Math.abs(i),-.237*i),h=i?8.974:9.716;
    box(f,0,h/2,0,4.379,h,1.677,0xb36f42);
    windows(f,0,h*.52,.863,4.23,h*.828,8,16,63+i);
    for(let s of [-1,1])box(f,s*2.081,h/2,.877,.191,h-.033,.127,cream);
    box(f,0,h-.691,0,4.412,.179,1.851,amber);
    box(f,0,h,0,4.592,.206,1.964,white);
    if(!i)label(f,'VENETIAN',0,h-.353,.87,3.901,.463,white,'bold Georgia');
  }
  const camp=panel(125.982,31.295,-2.688,98.39,1.794);
  camp.userData.sweep=.68;
  box(camp,0,2.932,0,1.403,5.844,1.403,terra);
  for(let i=0;i<4;i++){
    const a=turn(camp,0,0,0,i*PI/2);
    for(let j=-2;j<=2;j++)box(a,j*.241,2.971,.722,.051,5.526,.078,0xf6945c);
    for(let j=0;j<6;j++)box(a,.043,1.446+.666*j,.78,.126,.274,.046,0x422536);
    for(let j=-1;j<=1;j++)arcade(a,j*.466,5.968,.771,.417,.756,cream,white);
    disc(a,0,7.526,.795,.189,amber,12);
    star(a,0,7.526,.834,.153,white);
  }
  for(let j=0;j<3;j++){
    let y=5.826+[0,1.313,2.045][j];
    box(camp,0,y,0,1.737,.223,1.737,marble);
    box(camp,0,y+.111,0,1.799,.049,1.799,amber);
  }
  box(camp,0,6.462,0,1.39,1.27,1.39,0x915036);
  box(camp,0,7.483,0,1.517,.633,1.517,0xad4a2e);
  cyl(camp,0,8.88,0,.106,1.197,1.846,0x386956,4).rotation.y=PI*.25;
  cyl(camp,0,9.849,0,.038,.181,.457,amber,6);
  disc(camp,0,10.116,.079,.102,white,10);
  glow(camp,0,9.979,.31,2.649,0xffb91b,.637);
  const canal=turn(world,131.638,.097,29.425,PI);
  box(canal,0,0,0,15.467,.147,5.354,0xe39860);
  box(canal,0,.088,0,15.097,.101,5.021,0x106f80);
  for(let j=0;j<63;j++){
    box(canal,13.853*(rnd(713+j)-.5),.15+.0017*(j%8),4.675*(rnd(1381+j)-.5),.141+.603*rnd(914+j),.014,.043,j%8?0x4dbac0:amber);
  }
  for(let s of [-1,1]){
    for(let j=-7;j<=7;j++){
      let x=j*1.041;
      if(s===1&&j%3===1)continue;
      box(canal,x,.191,s*2.537,.998,.211,.221,cream);
      if(j%2===0)continue;
      const pole=group(canal,x,.13,s*2.359);
      cyl(pole,0,.587,0,.068,.086,1.171,marble,8);
      for(let i=0;i<4;i++)cyl(pole,0,.174+i*.274,0,.087,.09,.126,j%3?0xc3262b:0x2367b6,8).rotation.z=.283;
      cyl(pole,0,1.264,0,.023,.143,.233,amber,7);
      glow(pole,0,1.257,0,.823,0xffb62b,.673);
    }
  }
  const rialto=panel(135.637,29.425,-2.262,100.648,1.381);
  for(let s of [-1,1]){
    const a=turn(rialto,0,0,0,s>0?0:PI);
    for(let i=0;i<20;i++){
      let x=-3.212+.3212*i,X=x+.3212,Y=u=>.271+1.511*(1-(u/3.212)**2);
      if(s>0)poly(a,[[x,Y(x)],[X,Y(X)],[X,Y(X)+.451],[x,Y(x)+.451]],.502,i%2?marble:pale,1.004);
      strip(a,x,Y(x)+.429,X,Y(X)+.429,.527,.055,cream);
      if(i%2===0)disc(a,x,Y(x)+.829,.568,.043,white,8);
      strip(a,x,Y(x)+.095,X,Y(X)+.095,.537,.068,amber);
      strip(a,x,Y(x)+.823,X,Y(X)+.823,.517,.079,ivory);
      box(a,x,Y(x)+.616,.482,.061,.416,.079,marble);
    }
    box(a,-3.269,.412,0,.417,.823,1.227,cream);
  }
  const boat=group(canal);
  poly(boat,[[-2.154,.699],[-1.751,.373],[-1.122,.288],[1.122,.274],[1.711,.454],[2.091,.819],[1.798,.213],[1.117,.018],[-1.404,.009],[-1.969,.223]],.338,0x13162c,.684);
  strip(boat,-1.431,.149,1.304,.152,.365,.047,amber);
  strip(boat,1.314,.151,1.871,.367,.366,.047,gold);
  box(boat,.178,.337,0,1.227,.195,.607,0xd82337);
  for(let s of [-1,1])box(boat,.189+.526*s,.526,0,.126,.497,.547,0xa92432);
  poly(boat,[[1.961,.53],[2.104,.879],[2.186,.961],[2.078,.333],[1.842,.214]],.347,ivory,.213);
  for(let i=0;i<3;i++)box(boat,2.134,.511+.101*i,.248,.202,.041,.207,gold);
  const oar=group(boat,-1.326,.504,.141);
  strip(oar,-.726,-.494,.833,.657,.233,.076,cream);
  k.animate(boat,(_,t)=>{
    boat.position.set(2.78*sin((t-124.36)*.431),.179+.039*sin(2.91*t),.191+.091*sin(1.764*t));
    boat.rotation.z=.034*sin(2.727*t);oar.rotation.z=.267*sin(2.061*t);
  });

  const palazzo=panel(139.671,35.722,-3.334,100.17,1.683);
  for(let i=-1;i<=1;i++){
    const f=turn(palazzo,3.168*i,0,.351*i*i,-.168*i),h=10.427-.946*i*i;
    box(f,0,h/2,0,3.402,h,2.63,0xb55c32);
    box(f,0,h*.537,1.351,3.014,h*.81,.098,0x733924);
    windows(f,0,h*.537,1.413,2.993,h*.782,8,18,94+i);
    for(let j=-3;j<=3;j++)box(f,j*.47,h*.543,1.461,.091,h*.823,.147,peach);
    for(let y of [2.42,3.011,h-.612,h-.134])box(f,0,y,0,3.513,.132,3.077,cream);
    box(f,0,h,0,3.533,.091,3.113,amber);
    for(let s of [-1,1])box(f,1.604*s,h/2,1.5,.117,h,.128,marble);
  }
  const palazzoSign=panel(143.357,33.126,-3.61,103.891,1.343);
  box(palazzoSign,0,4.835,0,1.281,9.601,1.526,clay);
  for(let j=0;j<4;j++){
    const a=turn(palazzoSign,0,0,0,j*PI/2);
    box(a,0,3.463,.78,1.416,3.651,.116,'!#ef7023');
    box(a,0,7.363,.776,1.267,3.977,.095,0x9e4134);
    for(let s of [-1,1])box(a,s*.621,5.116,.857,.096,8.646,.129,amber);
    for(let i=0;i<7;i++)label(a,'PALAZZO'[i],0,8.982-.534*i,.861,.543,.487,white,'bold Georgia');
  }
  for(let y of [5.014,5.364,9.421,9.732])box(palazzoSign,0,y,0,1.792,.197,1.814,marble);
  const arcadeMall=panel(141.851,30.451,-3.253,105.298,1.425);
  box(arcadeMall,0,1.394,0,5.962,2.761,2.283,0xd27752);
  for(let i=-2;i<=2;i++)arcade(arcadeMall,i*1.068,.166,1.239,.908,1.524,cream,amber);
  for(let h of [2.333,2.598,2.816])box(arcadeMall,0,h,.113,6.125,.092,2.923,h===2.598?amber:marble);
  box(arcadeMall,0,2.243,1.652,3.81,.681,.154,0x783a30);
  label(arcadeMall,'PALAZZO',0,2.25,1.759,3.57,.647,white,'bold Georgia');
  const wynn=panel(163.073,42.154,-2.544,104.271,1.857);
  for(let i=-4;i<=4;i++){
    const a=i*.116,r=18.82;
    const f=turn(wynn,r*sin(a),0,r*(1-cos(a)),-a),h=10.211+.179*i;
    box(f,0,h/2,0,2.303,h,1.438,0x502d31);
    print(f,0,h/2,.733,2.299,h,(ctx,W,H)=>{
      const w=W/9,dy=H/22;
      ctx.fillStyle='#38222a';ctx.fillRect(0,0,W,H);
      for(let m=0;m<9;m++)for(let j=0;j<22;j++){
        const q=rnd(249*i+m*33+j);
        ctx.fillStyle=q>.977?'#fff0af':q>.922?'#eb9739':q>.45?'#684431':'#39262a';
        ctx.fillRect(m*w,(j+.092)*dy,.886*w,.791*dy);
      }
    },128,true);
    for(let j=0;j<22;j++)box(f,0,h*j/22,.806,2.336,.038,.044,j%5?'!#cb923f':amber).rotation.z=.081*j/22;
    box(f,0,h,0,2.362,.082,1.653,amber).rotation.z=.081;
    if(i===-4)box(f,-1.117,h/2,.752,.067,h-.043,.072,amber);
    if(i===-3){
      label(f,'Wynn',.284,h-.583,1.036,3.091,1.234,white,'italic Georgia');
      glow(f,.119,h-.467,1.238,3.731,0xffd671,.421);
    }
  }
  const courtyard=panel(161.838,31.929,-2.732,108.746,1.24);
  box(courtyard,0,1.163,0,10.621,2.291,2.51,0xb7654d);
  for(let i=-4;i<=4;i++)arcade(courtyard,i*1.117,.089,1.332,.963,1.146,marble,amber);
  box(courtyard,0,2.372,0,10.833,.223,2.872,cream);
  box(courtyard,0,2.512,0,10.899,.056,2.899,amber);
  const wynnMarquee=panel(157.454,28.51,-2.688,110.154,1.329);
  box(wynnMarquee,0,1.689,0,2.758,3.398,.442,0x912a21);
  for(let s of [-1,1])box(wynnMarquee,s*1.313,1.703,.251,.043,3.362,.053,amber);
  label(wynnMarquee,'Wynn',0,2.448,.283,2.492,.897,white,'italic Georgia');
  for(let i=-3;i<=3;i++)star(wynnMarquee,.314*i,1.677,.262,.134,amber);
  palm(144.548,27.591,4.854,105.913+3.143*rnd(27.591));
  for(const [x,z] of [[144.046,40.036],[157.735,30.556],[160.438,27.184],[164.546,26.953],[157.421,37.632],[155.821,46.921]]){
    palm(x,z,3.047+1.502*rnd(x),105.913+3.143*rnd(z));
  }
  function canopy(g,x,z,h,seed){
    const f=turn(g,x,0,z,-PI+.621*(rnd(seed)-.5));
    cyl(f,0,h*.305,0,.091,.171,h*.622,0x543f38,7);
    for(let j=0;j<6;j++){
      const x=.736*sin(j*2.385),y=h-.911-.479*cos(j*2.385);
      disc(f,x,y,.121*j,.766+.404*rnd(seed+j),[0x173536,0x195044,0x224340][j%3],9);
      disc(f,x-.166,y+.381,.121*j+.033,.489,j%2?0x31563d:0x376845,8);
      for(let m=0;m<3;m++)disc(f,x+.61*sin(seed+j+m*4.262),y+.41*cos(m*.62+j),.121*j+.064,.029,amber,6);
    }
  }
  for(let i=0;i<7;i++)canopy(world,139.573+i*2.682,50.571+rnd(i)*1.947,1.512+1.289*rnd(i+12),43+i);
  for(let i=0;i<5;i++)canopy(world,144.725+i*1.15,48.632+.13*i,1.688+.443*rnd(i+22),29+i);
  for(let i=0;i<5;i++){
    canopy(world,143.7+.76*rnd(222+i),34.65+3.41*i,2.486+1.131*rnd(333+i),72+i);
    canopy(world,157.263+1.563*rnd(i),31.188+3.818*i,2.188+1.591*rnd(47+i),132+i);
  }
  function sandsX(z){
    return 150.21+1.617*ease(24.5,36.5,z)-5.214*ease(36.5,55,z);
  }
  const sands=group(world,0,.089,0);sands.rotation.x=-PI/2;
  for(let j=0;j<35;j++){
    const z=21+j,X=sandsX(z),Y=sandsX(z+1);
    poly(sands,[[X-5.362,-z],[Y-5.362,-z-1],[Y+5.362,-z-1],[X+5.362,-z]],.003,0x161d2a,.061);
    for(let s of [-1,1]){
      strip(sands,X+5.322*s,-z,Y+5.322*s,-z-1.008,.026,.131,0x887658);
      if(j%2===1)strip(sands,X+2.681*s,-z,Y+2.681*s,-z-.756,.017,.041,cream);
      if(j>=8&&j<28&&j%5===3)lantern(X+5.394*s,z,-s*PI/2,104.03+.188*j);
    }
    strip(sands,X,-z,Y,-z-1.012,.16,.228,0x684438,.342);
    box(sands,X,-z,.343,.115,.216,.065,amber);
  }
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const dir=j<2?1:-1,car=group(world),s=j%2?1.318:3.892;
    const lamps=[];
    box(car,0,.257,0,1.934,.394,.943,[0x452a32,0xb9a681,0x29304b,0x293345,0xc17c35][(j+i)%5]);
    poly(car,[[-.746,.401],[-.45,.739],[.361,.714],[.623,.411]],.383,0x354356,.754);
    box(car,-.038,.727,0,.868,.065,.81,0x606073);
    for(let n of [-1,1]){
      box(car,-.971*dir,.274,.326*n,.061,.161,.236,dir>0?rose:white);
      const bloom=glow(car,-1.024*dir,.276,.326*n,1.209,dir>0?0xff2116:0xffefc9,.933);
      bloom.scale.y=.54;
      lamps.push(bloom);
      box(car,-1.519*dir,.009,.326*n,1.109,.011,.102,dir>0?'!#aa2c21':'!#949892');
      disc(car,n*.563,.175,.494,.143,0x171626,7);
    }
    k.animate(car,(_,t)=>{
      const z=20.418+(i*5.71+j*3.739+.52*sin(i*5+j)+t*dir*(3.146+.29*j)+666.717)%34.266;
      car.position.set(sandsX(z)-s*dir,.116,z);
      car.rotation.y=-dir*PI/2+Math.atan2(sandsX(z+.25)-sandsX(z-.25),.5);
      const room=min((z-23.38)*2.45,(53.69-z)*1.51);
      roadEdge(car,room);
      const fog=1-ease(26,46,k.camera.position.distanceTo(car.position));
      const energy=.933*fog*ease(0,5,room)**2;
      for(const lamp of lamps)lamp.material.opacity=energy;
    });
  }
  const sphereStand=group(world,146.617,2.499,57.347);
  const sphereRadius=7.394;
  function exosphere(warm){
    const screen=print(sphereStand,0,0,0,2,1,(ctx,W,H)=>{
      const sky=ctx.createLinearGradient(0,0,0,H);
      const colors=warm?['#ba252c','#ff7036','#ffc36e','#fd8942','#b1292e']:['#072352','#0069ff','#003ed3','#0679ed','#042045'];
      colors.forEach((c,i)=>sky.addColorStop(i/4,c));
      ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
      for(let i=0;i<177;i++){
        const x=W*rnd(614+i),y=H*rnd(367+i);
        const w=(.006+.037*rnd(i))*W,h=(.008+.053*rnd(117+i))*H;
        ctx.fillStyle=warm?(i%3?'#ffe59064':'#bd334467'):(i%3?'#19c8ff5b':'#08249168');
        ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y+h);ctx.lineTo(x+w,y-.34*h);ctx.lineTo(x+.041*w,y-h);ctx.fill();
      }
      for(let j=0;j<3;j++)for(const [r,opacity] of [[.083,.2],[.043,.39],[.013,.95],[.004,1]]){
        ctx.lineWidth=H*r;ctx.globalAlpha=opacity;
        ctx.strokeStyle=warm?(j===1?'#fff3c4':'#ffdb8b'):(j===0?'#7bfaff':'#00ceff');
        ctx.beginPath();
        for(let m=0;m<=400;m++){
          const q=m/400,angle=TAU*q;
          const y=.349+j*.115+.144*sin(2*angle+j*.753)+.078*sin(4*angle-.746*j);
          ctx.lineTo(q*W,y*H);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=.3;ctx.fillStyle=warm?'#7d140c':'#000333';
      for(let y=0;y<H;y+=4)ctx.fillRect(0,y,W,1.261);
      for(let x=0;x<W;x+=4)ctx.fillRect(x,0,1.014,H);
    },1024,true);
    screen.scale.setScalar(1);
    screen.geometry=new T.SphereGeometry(sphereRadius+(warm?.018:0),72,48);
    screen.material.map.wrapS=T.RepeatWrapping;
    screen.material.side=T.FrontSide;
    screen.material.fog=false;
    screen.material.transparent=warm;
    screen.material.alphaTest=0;
    screen.material.depthWrite=!warm;
    k.animate(screen,(_,t)=>{
      screen.rotation.y=(warm?-.23:.32)*(t-132.1);
      if(warm)screen.material.opacity=ease(135.491,136.229,t)*(1-ease(137.157,137.964,t));
    });
  }
  exosphere(false);exosphere(true);
  const spill=glow(sphereStand,0,1.18,0,26.681,0x1463ff,.873),spillAmber=new T.Color(0xff5d20);
  k.animate(sphereStand,(_,t)=>{
    sphereStand.scale.setScalar(.001+.999*ease(120.33,124.33,t));
    spill.material.color.set(0x1463ff).lerp(spillAmber,ease(135.491,136.229,t)*(1-ease(137.157,137.964,t)));
  });

  const speed=1.4,radius=3.4,entry=29,exit=entry+PI*radius/(2*speed);
  const r2=3,corner=exit+(24.57-radius)/speed,north=corner+PI*r2/(2*speed);
  const crossingHeights=[[50.76,deck],[61.271,.077],[90,.077],[96.71,deck],[104.61,deck],[111.44,.077],[137.581,.077],[144.43,deck],[159.643,deck]];
  function pathZ(x){return 27.57-3.07*ease(61.271,70,x)}
  function promenadeHeight(x){
    for(let i=1;i<crossingHeights.length;i++){
      const [l,a]=crossingHeights[i-1],[r,b]=crossingHeights[i];
      if(x<=r)return mix(a,b,max(0,(x-l)/(r-l)));
    }
    return deck;
  }
  function route(time){
    let t=time-intro;
    const a=max(0,min(PI/2,(t-entry)*speed/radius));
    const b=max(0,min(PI/2,(t-corner)*speed/r2));
    const stop=max(0,min(1,(time-136)/2));
    const u=min(t,136-intro)+2*stop-2*stop**3+stop**4;
    const x=min(t,entry)*speed+radius*sin(a)+r2*(1-cos(b))+speed*max(0,u-north);
    const z=radius*(1-cos(a))+speed*max(0,min(t,corner)-exit)+r2*sin(b)+(pathZ(x)-27.57);
    const y=x<=47?deck*max(0,min(1,(x-14.3)/9)):promenadeHeight(x);
    const face=1-ease(5.59,7.43,time)+ease(51.32,53.26,time)*(1-ease(92.31,94.29,time))
                +ease(102.63,104.67,time)*(1-ease(120.34,122.38,time))+ease(134.71,136.42,time);
    return {x,z,y,face};
  }
  const keys=[
    [58,-5.813,11.12,-12.97,.14,5.563,1.354,35.1],
    [61,-6.49,10.91,-12.6,.52,5.712,1.89,35.7],
    [65,-10.394,10.679,-9.131,1.033,5.241,1.151,36.2],
    [71,-13.012,8.453,-4.358,2.44,3.852,.675,40.6],
    [76,-12.89,6.442,-5.942,2.831,3.791,.211,42.5],
    [82,-13.644,6.795,-4.806,2.262,3.947,.25,44.5],
    [87,-13.214,9.204,.557,2.966,2.722,-2.341,38.4],
    [91,-9.42,17.82,6.55,1.87,2.241,-3.063,42.4],
    [94,-5.28,14.381,13.216,-1.376,3.347,-4.651,39.7],
    [97,-.479,11.567,13.44,-1.125,4.591,-3.077,37.1],
    [101,-2.329,10.89,13.446,1.899,5.079,-2.735,35.7],
    [106,-9.471,10.301,10.11,3.026,4.568,-1.852,36.1],
    [111,-13.967,7.267,.613,2.956,3.083,1.511,39.6],
    [116,-10.691,7.82,-10.336,-.254,4.261,3.162,43.9],
    [122,-7.553,8.671,-12.104,.697,3.947,2.114,41.2],
    [128,-5.869,9.495,-12.915,.851,3.671,1.688,38.7],
    [132,-5.604,11.11,-13.377,1.831,5.438,1.961,38.7],
    [136,-1.783,10.771,-14.179,-.844,5.213,3.753,38.4],
    [140,-.538,9.669,-13.313,-1.548,5.244,3.011,37.31]
  ];
  function lens(time){
    let n=1;
    while(n<keys.length-1&&time>keys[n][0])n++;
    let a=keys[n-1],b=keys[n],prev=keys[max(0,n-2)],next=keys[min(keys.length-1,n+1)];
    const dt=b[0]-a[0],v=max(0,min(1,(time-a[0])/dt));
    return a.slice(1).map((_,j)=>{
      const i=j+1;
      const start=(a[i]-prev[i])*(b[i]-a[i])>0?(b[i]-prev[i])/(b[0]-prev[0]):0;
      const end=(next[i]-b[i])*(b[i]-a[i])>0?(next[i]-a[i])/(next[0]-a[0]):0;
      return mix(a[i],b[i],v*v*(3-2*v))+dt*v*(1-v)*((1-v)*start-v*end);
    });
  }
  function camera(time,p){
    const t=time-intro;
    let bridge=ease(13,20,t)*(1-ease(21,26,t));
    let crossing=ease(29,36,t)*(1-ease(39,45,t));
    let angle=-.196+.311*ease(0,9,t)-.273*ease(11,21,t)+.097*ease(23,27,t)
              -2.658*ease(27.7,46.2,t)-.919*(1-ease(-11.2,-1.6,t));
    let range=14.193+.266*bridge+.881*crossing-1.082*ease(45,50,t);
    let lift=deck*ease(13.98,23.83,p.x);
    let height=8.64+lift+1.719*bridge+2.179*crossing-1.833*(1-ease(-9,-2,t));
    let aimY=3.396+lift-.833*bridge-1.012*crossing-.314*ease(42,50,t)-.792*(1-ease(-7,-2,t));
    let lead=1.365+.679*ease(21.1,25.38,t)-1.16*ease(26.64,33.9,t)-.513*ease(43,50,t);
    const aimX=lead*cos(angle)-1.32*sin(angle),aimZ=-lead*sin(angle)-1.32*cos(angle);
    const f=lens(time),u=ease(57.6,61.66,time);
    return {eye:[p.x+mix(range*sin(angle),f[0],u),mix(height,f[1],u),p.z+mix(range*cos(angle),f[2],u)],
      aim:[p.x+mix(aimX,f[3],u),mix(aimY,f[4],u),p.z+mix(aimZ,f[5],u)],fov:mix(35.1,f[6],u)};
  }
  return {duration:140,chapters:[[0,'Welcome'],[11,'Luxor'],[21,'Excalibur'],[28.5,'Tropicana Bridge'],[36.5,'New York–New York'],[44.5,'Las Vegas Boulevard'],[54,'MGM Grand'],[67,'South Strip'],[76,'Paris Las Vegas'],[87,'Fountains of Bellagio'],[99,'Caesars Palace'],[110,'Flamingo'],[117,'The Venetian'],[130,'Palazzo to Wynn'],[135,'Sphere']],route,camera};
};

'use strict';
window.PaperWalks.rocky=function(k){
  const {T,world,group,box,poly,disc,beam,cyl,label,print,glow,tab,animate}=k;
  const {sin,cos,PI,sqrt,min,max,abs,atan2,hypot}=Math,TAU=2*PI;
  const loop=(n,fn)=>{for(let i=0;i<n;i++)fn(i)},clamp=x=>min(1,max(0,x)),
    smooth=(a,b,t)=>{let u=clamp((t-a)/(b-a));return u*u*(3-2*u)},
    rnd=i=>{let q=sin(i*361.987+5.12)*43758.545;return q-Math.floor(q)},
    mix=(a,b,t)=>a+(b-a)*t, bell=(x,a,b,c,d)=>smooth(a,b,x)*(1-smooth(c,d,x)),
    tint=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),clamp(u)).getHex();
  const duration=178,chapters=[[0,'Bear Lake Road'],[25,'Bear Lake Trailhead'],[33,'Bear Lake'],
    [49,'Nymph Lake'],[65,'Into the Snow'],[87,'Dream Lake'],[104,'Back through the Pines'],
    [126,'Down the Switchbacks'],[153,'Moraine Park'],[166,'Big Thompson River']];
  function curve(pts){
    const slopes=pts.slice(1).map(([x,y],i)=>(y-pts[i][1])/(x-pts[i][0]));
    const m=pts.map(([x,y,v],i)=>{
      const a=slopes[i-1],b=slopes[i];return v??(a*b>0?2*a*b/(a+b):0)
    });
    return x=>{
      let i=0;if(x<=pts[0][0])return pts[0][1];
      while(i<pts.length-1&&x>pts[i+1][0])i++;
      if(i===pts.length-1)return pts[i][1];
      const [a,b]=pts[i],[c,d]=pts[i+1],h=c-a,f=(x-a)/h;
      return mix(b,d,f*f*(3-2*f))+f*(1-f)*h*((1-f)*m[i]-f*m[i+1])
    }
  }
  const H=x=>-5.4+5.4*smooth(2,60,x)+.58*smooth(86,95,x)+1.88*smooth(111,137,x);
  const lane=curve([[-50,2],[-35,4],[-23,4],[-11,2],[-3,3],[8,.4],[18,3.5],[29,-3.5],[40,3.7],[51,-2.65],[61,0],[70,0]]);
  const foot=curve([[64,2.38],[68,2.2],[73,.32],[78,1.18],[83,.13],[90,2.11],[95,1.14],[101,.2],[107,1.06],[112,.5],[117,-1],[122,1.8],[130,.08],[136,2.46],[142,.26],[146,1.28],[152,-.56],[160,.22]]);
  const rise=curve([[0,0,1.62],[5,11],[10,23],[15,35],[20,48],[24,59],[26,63],[27,64],[127,64]]);
  const walk=curve([[29.4,64],[32,67.2],[39,77],[43,81.6],[44.8,82],[49,87.6],[56,97.6],[60.5,102],[62,102.2],
    [67,109.4],[74,119],[81,128.8],[88,138.7],[94,147],[98,151],[100,151.6],[102.5,151.6],
    [106,147],[112.6,137.2,-1.46],[115.65,78.8,-1.43],[120,72.6],[124,66.8],[126,64]]);
  const down=curve([[131,64,-1.67],[135,56],[141,39],[148,19],[153,4],[158,-8],[163,-19],[166,-24],[168,-25.2]]);
  const track=curve([[105,148.5],[108,144],[111,131],[116,98],[120,76],[123,68]]);
  const airZ=x=>1.07+.47*sin(x*.27);
  const overhead=t=>bell(t,105,111,117,122);
  function doorStep(u){
    const a=.21,b=1-a,q=clamp(u);
    return q<a?q*q/(2*a*b):q>b?1-(1-q)*(1-q)/(2*a*b):(q-.5*a)/b;
  }
  const parking=t=>t<29.4?doorStep((t-27.56)/1.84):doorStep((127.36-t)/1.45);
  function inside(t){
    if(t<=127.8){
      const x=rise(t);return [x,lane(x)]
    }
    if(t<131){
      let a=(t-127.8)/3.2;
      a=PI*a*a*(2.3-1.3*a);
      return [64+2.42*sin(a),2.42*(1-cos(a))]
    }
    const x=down(t);return [x,lane(x)+4.84*smooth(54,64,x)]
  }
  const floor=.075;
  function route(t){
    const driving=t<=27.56||t>=127.36;
    let [x,z]=driving?inside(t):[walk(t),foot(walk(t))];
    const step=parking(t),sill=1-smooth(.42,.706,step);
    if(!driving){
      z*=step;
      x+=.309*bell(step,0,.178,.314,.625)-.135*bell(step,.415,.684,.72,.98)
    }
    const air=overhead(t);
    const face=bell(t,31.9,33.48,43,45)+bell(t,50.34,52.04,61,63)
       +bell(t,66.54,68.42,108.58,110.36)+bell(t,113,115,119.59,121.16)
       +smooth(124.94,126.05,t);
    const pivot=smooth(.177,.314,step),unfold=smooth(.357,.71,step);
    const clear=bell(step,.339,.53,.53,.705);
    const board=.038*bell(x,114.82,115.31,118.73,119.16);
    const lightX=mix(x,track(t),air);
    return {x,y:H(x)+floor+.419*sill+board-.286*(1-pivot)+.056*clear,z,lightX,lightY:H(lightX),lightZ:mix(z,airZ(lightX),air),
      size:1.11*(.33+.255*pivot+.415*unfold),steady:1-smooth(.82,1,step),
      align:1-smooth(.473,.746,step),saddleYaw:0,seat:1-smooth(.297,.493,step),
      jump:.60*clear,
      pose:driving||step<.33||t>=112.6&&t<=115.65?'ride':face>.85?'look':'walk',
      visible:!driving&&step>.177&&(t<112.6||t>115.65),face}
  }
  const climbPitch=curve([[0,4.4],[7,5.8],[14,8.8],[20,5.4],[25,3.4],[30,2.48],[36,2.46],[42,1.86],[46,3.6],
    [51,3.2],[59,2.5],[63,2.1],[70,3.6],[77,3.2],[84,2.5],[91,2.55],[97,1.86],[103,2.18],[108,4.7],
    [112,9.6],[116,9.8],[120,4.9],[124,3.12],[128,3.8],[133,8.5],[143,7.8],[151,4.8],[157,3.3],[165,3.15],[171,3.84],[178,2.46]]);
  const offset=curve([[0,-6.8],[6,-2.6],[13,-4.8],[20,1.7],[24,3.2],[28.1,3.37],[33.5,-2.13],[41,.35],[48,-3.6],
    [57,-2],[62,.6],[68,-3],[75,-2],[81,-4.1],[88,-2.1],[97,.75],[102,1.77],[109,4.4],[119,4.7],[124,3.22],[126.96,3.27],[130,-1],[133,5.2],[143,3.2],[151,5],[156,2],[161,3.55],[168,1.7],[178,0]]);
  const dolly=curve([[0,8.2],[6,9.6],[14,11.7],[21,9.7],[27,8.2],[32,6.6],[39,8.8],[44,7.5],[51,7.2],
    [56,7.7],[62,6.3],[69,7.3],[75,6.8],[85,6.8],[91,9.2],[98,8.93],[104,10.4],[110,9],[117,10],
    [125,6.9],[129,10.1],[139,11],[152,9.4],[159,8.6],[167,9.6],[174,9.1],[178,12.36]]);
  const aimHeight=curve([[0,1.34],[10,1.28],[17,.96],[25,1.22],[31,.96],[38,1.94],[43,1.89],[47,1.3],[55,1.06],[61,.89],
    [67,1.28],[75,1.16],[83,1.55],[92,2.05],[100,2.13],[107,1.65],[112,3.4],[117,3.48],[122,1.06],[128,1.1],
    [140,1.38],[149,.95],[155,1.51],[163,1.75],[169,1.69],[173,1.46],[178,2.49]]);
  function camera(t,p){
    const air=overhead(t),x=mix(p.x,track(t),air),h=H(x),z=mix(p.z,airZ(x),air);
    const look=1.32-1.26*bell(t,36,41,43,47)-1.2*bell(t,56,60,62,65)-1.19*bell(t,92,99,101,104)-2.65*smooth(102,107,t)+1.33*bell(t,123,127,129,132);
    const focus=bell(t,166,173,180,181);
    return {eye:[x+offset(t)-5.99*focus,h+climbPitch(t),z+dolly(t)-6.89*focus],
      aim:[x+look-4.77*focus,h+aimHeight(t)+.06*air,z-.7-1.3*air-4.9*focus],fov:35+4.5*bell(t,35,40,42,46)+5.6*bell(t,87,94,104,108)+6*focus+5*air+3*bell(t,0,6,16,25),near:.305}
  }
  function makeSUV(parent){
    const root=group(parent),wheels=[],lamps=[];
    root.userData.dynamic=true;
    const snow='#fffcf1',chalk='#ebf1f3',silver='#b6cdd4',ink='#23343e',
          glass='#376477',skyline='#548b9b',rim='#718893',trim='#425968';
    function facet(g,pts,c){
      const a=box(g,0,0,0,1,1,1,c),geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
      geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();a.geometry=geo;
    }
    function lamp(g,x,y,z,w,c,power){
      const a=glow(g,x,y,z,w,c,0);lamps.push([a,power]);
    }
    function arch(x,r){
      return Array.from({length:13},(_,i)=>[x-r*cos(PI*i/12),.36+r*sin(PI*i/12)]);
    }
    box(root,0,.404,0,3.55,.27,1.25,ink);
    poly(root,[[-1.836,.38],[-1.58,.31],...arch(-1.14,.415),[-.71,.31],[.71,.31],
      ...arch(1.14,.415),[1.63,.33],[1.835,.43],[1.835,.883],[1.68,.98],
      [1.065,1.038],[.856,1.038],[.856,.74],[.731,.656],[.637,.418],[-.165,.418],
      [-.165,1.038],[-1.767,1.038],[-1.836,.94]],.797,chalk,1.594);
    poly(root,[[-.166,.418],[.637,.418],[.731,.656],[.856,.74],[.856,1.038],[-.166,1.038]],.085,chalk,.882);
    poly(root,[[-1.76,1.04],[-1.655,1.422],[-1.45,1.56],[.547,1.56],
      [1.086,1.036],[.843,1.03],[.525,1.48],[-1.428,1.48],[-1.635,1.037]],.766,ink,1.532);
    poly(root,[[-1.73,1.524],[-1.554,1.61],[-1.277,1.63],[.4,1.63],[.584,1.572],
      [.512,1.532],[-1.493,1.53]],.778,snow,1.556);
    for(const s of [1,-1]){
      const A=s>0?1.054:-1.751,B=s>0?.555:-1.624;
      function pane(y0,y1,z0,z1,u0,u1,depth,c){
        const p=(v,z)=>[A+(B-A)*v+s*depth,1.054+v*(s>0?.483:.365),z];
        facet(root,[p(y0,z0),p(y0,z1),p(y1,u1),p(y1,u0)],c);
      }
      pane(0,1,-.703,.703,-.694,.694,.024,glass);
      pane(.14,1,-.691,.693,-.691,.69,.03,skyline);
      pane(.14,1,.21,.425,-.29,-.075,.037,'#86afba');
      pane(.14,1,.462,.506,-.038,.006,.037,'#bfdbdd');
    }
    for(const z of [-.339,.313])
      beam(root,1.028,1.111,z-.279,.997,1.143,z+.205,.018,ink);
    beam(root,-1.78,1.127,-.035,-1.763,1.167,.452,.019,ink);
    box(root,-1.692,1.495,0,.055,.037,.51,'!#ff5840');
    const hood=box(root,1.37,1.023,0,.651,.043,1.314,snow);hood.rotation.z=-.094;
    box(root,.342,1.038,-.336,1.009,.023,.864,'#304451');
    const driverCard=group(root,.254,1.043,.609);
    driverCard.userData.dynamic=true;
    poly(driverCard,[[-.165,-.084],[-.128,.086],[-.046,.134],[.047,.123],
      [.093,.045],[.194,.01],[.242,.033],[.244,-.059]],0,'#6b7949',.063);
    poly(driverCard,[[-.109,.263],[-.048,.076],[.057,.065],[.116,.091],
      [.129,.144],[.16,.16],[.121,.189],[.105,.257]],.011,'#ffd1ac',.08);
    poly(driverCard,[[-.152,.263],[-.086,.301],[.074,.289],[.067,.238],
      [-.003,.208],[-.028,.083],[-.134,.048],[-.17,.137]],.031,'#422f37',.12);
    poly(driverCard,[[-.204,.231],[-.143,.29],[-.105,.367],[.025,.392],[.092,.37],
      [.136,.303],[.211,.285],[.23,.26],[.011,.269]],.044,'#253845',.145);
    disc(driverCard,-.084,.283,.061,.036,'#fff5c4',9);
    disc(driverCard,-.084,.283,.073,.016,'#de8a46',8);
    disc(driverCard,.072,.18,.021,.013,ink,8);
    beam(root,.611,1.105,.495,.723,.913,.495,.028,ink);
    beam(root,.61,1.117,.369,.61,1.117,.582,.024,ink);
    let hinge;
    for(const s of [1,-1]){
      const side=group(root);
      side.scale.z=s;
      box(side,-.037,1.15,.479,.158,.398,.346,ink);
      box(side,-.064,1.395,.479,.125,.134,.244,trim);
      box(side,-.628,1.255,.702,.969,.45,.079,ink);
      poly(side,[[-1.798,.979],[-1.65,1.475],[-1.443,1.571],
        [-.177,1.56],[-.177,.969]],.793,ink,.114);
      poly(side,[[-1.628,1.109],[-1.48,1.47],[-.98,1.47],[-1.108,1.114]],.807,glass,.021);
      poly(side,[[-1.52,1.199],[-1.413,1.459],[-.996,1.459],[-1.067,1.214]],.816,skyline,.014);
      poly(side,[[-1.03,1.094],[-.903,1.479],[-.262,1.479],[-.262,1.077]],.807,glass,.025);
      poly(side,[[-.989,1.208],[-.903,1.462],[-.271,1.462],[-.271,1.232]],.818,skyline,.017);
      poly(side,[[-.882,1.102],[-.58,1.469],[-.438,1.469],[-.74,1.102]],.826,'#79a8b6',.012);
      poly(side,[[-1.808,.94],[-1.729,1.198],[-1.553,1.511],[-1.472,1.516],
        [-1.643,1.09],[-.171,1.04],[-.171,.921]],.833,snow,.059);
      poly(side,[[.478,1.53],[.58,1.556],[1.091,1.044],[.793,1.012],[.787,1.212]],.822,snow,.066);
      poly(side,[[-.179,.371],[.647,.371],[.734,.678],[.877,.757],
        [.872,1.072],[.527,1.497],[-.179,1.497]],.102,trim,.095);
      const joint=group(side,.841,0,.835),door=group(joint,-.841,0,-.835);
      if(s===1){hinge=joint;hinge.userData.dynamic=true}
      poly(door,[[-.174,.372],[.629,.372],[.735,.667],[.846,.733],
        [.846,1.043],[-.174,1.053]],.808,ink,.023);
      poly(door,[[-.15,.411],[.633,.411],[.669,.582],[.752,.717],[.837,.777],
        [.837,1.221],[.546,1.517],[-.15,1.517],[-.15,1.457],[.511,1.457],
        [.761,1.186],[.761,1.046],[-.15,1.046]],.861,snow,.045);
      box(door,-.117,1.248,.847,.052,.433,.059,ink);
      box(door,.311,1.042,.862,.91,.04,.025,ink);
      poly(door,[[-.136,.478],[.625,.478],[.65,.594],[-.136,.529]],.868,'#d5e3e5',.016);
      box(door,-.005,.925,.885,.175,.041,.054,rim);
      box(door,-.011,.938,.91,.161,.03,.023,snow);
      box(door,.725,1.086,.913,.077,.066,.186,ink);
      box(door,.704,1.131,1.011,.135,.098,.18,ink);
      box(door,.739,1.156,1.013,.129,.084,.186,snow);
      box(door,.629,1.13,1.011,.02,.068,.143,silver);
      poly(side,[[-1.048,.823],[-.834,.747],[-.755,.643],[-.65,.405],
        [-.181,.405],[-.181,1.032],[-1.048,1.074]],.85,snow,.046);
      box(side,-.871,.937,.869,.175,.041,.048,rim);
      box(side,-.878,.949,.893,.161,.03,.023,snow);
      box(side,-.163,.717,.839,.015,.619,.018,rim);
      box(side,-.012,.347,.79,1.465,.12,.206,ink);
      box(side,-.012,.349,.901,1.361,.045,.027,silver);
      box(side,-.545,1.686,.544,1.568,.046,.067,trim);
      for(const x of [-1.216,.124])box(side,x,1.645,.544,.139,.069,.074,rim);
      for(const x of [-1.14,1.14]){
        poly(side,[...arch(x,.402),...arch(x,.477).reverse()],.883,trim,.112);
        const hub=group(side,x,.36,.757);
        wheels.push(hub);hub.userData.dynamic=true;
        const tyre=cyl(hub,0,0,0,.36,.36,.224,'#182730',28);
        tyre.rotation.x=PI/2;
        disc(hub,0,0,.129,.306,ink);
        disc(hub,0,0,.146,.237,silver);
        disc(hub,0,0,.155,.199,trim);
        loop(5,i=>{
          const spoke=group(hub);
          spoke.rotation.z=i*TAU/5;
          poly(spoke,[[-.041,.039],[-.059,.204],[-.023,.227],[.043,.2],[.034,.051]],.171,chalk,.024);
        });
        disc(hub,0,0,.182,.085,rim,12);
        disc(hub,0,0,.19,.05,chalk,8);
      }
      box(side,-1.734,.902,.827,.182,.156,.078,'#c8422f');
      box(side,1.733,.828,.814,.205,.117,.064,'#eca248');
    }
    for(const s of [1,-1]){
      const end=group(root);end.rotation.y=s*PI/2;
      poly(end,[[-.868,.601],[-.875,.441],[-.65,.338],[.65,.338],
        [.875,.441],[.868,.601]],1.899,ink,.183);
      box(end,0,.421,1.902,.988,.078,.051,rim);
      box(end,0,.71,1.845,1.556,.234,.066,snow);
      if(s>0){
        poly(end,[[-.553,.851],[-.447,.512],[.447,.512],[.553,.851]],1.901,trim,.105);
        poly(end,[[-.509,.822],[-.416,.562],[.416,.562],[.509,.822]],1.91,ink,.06);
        loop(3,i=>box(end,0,.618+i*.068,1.915,.804+.043*i,.017,.018,rim));
        disc(end,0,.745,1.945,.084,chalk,8);
        disc(end,0,.745,1.958,.052,trim,6);
      }else{
        box(end,0,.913,1.855,.917,.04,.071,rim);
        box(end,0,.756,1.879,.395,.157,.023,ink);
        box(end,0,.756,1.891,.352,.125,.015,chalk);
      }
      for(const side of [-1,1]){
        const lights=group(end);lights.scale.x=side;
        if(s>0){
          poly(lights,[[.49,.867],[.836,.886],[.823,.723],[.545,.706]],1.894,ink,.093);
          poly(lights,[[.537,.841],[.816,.85],[.803,.768],[.565,.748]],1.908,'!#ffe193',.038);
          box(lights,.695,.514,1.907,.143,.053,.026,silver);
          lamp(lights,.66,.815,1.952,1.39,'#ffdb91',.99);
        }else{
          poly(lights,[[.434,.938],[.839,.993],[.83,.775],[.594,.793]],1.884,'#ad342e',.116);
          poly(lights,[[.475,.91],[.818,.953],[.811,.872],[.549,.861]],1.899,'!#ff5c38',.027);
          box(lights,.704,.822,1.892,.188,.026,.027,chalk);
          lamp(lights,.71,.915,1.925,.86,'#ff4424',.74);
        }
      }
    }
    function update(distance,door=0,light=0,driver=1){
      for(const hub of wheels)hub.rotation.z=-distance/.36;
      hinge.rotation.y=1.288*clamp(door);
      for(const [lamp,power] of lamps)lamp.material.opacity=power*clamp(light);
      driverCard.visible=driver>.002;
      driverCard.position.y=1.043-.468*(1-clamp(driver));
    }
    return {root,update};
  }
  function wildCut(p,z,ink,xy,depth=.009){
    const contour=[];
    for(let j=0;j<xy.length;j+=2)contour.push([xy[j],xy[j+1]]);
    return poly(p,contour,z,ink,depth);
  }
  function elk(g,kind,seed=0){
    const buck=kind==='buck'||kind==='bull',young=kind==='fawn'||kind==='calf';
    const hide=buck?'#c2895e':young?'#c06935':rnd(seed)>.48?'#b96637':'#b07148',
      sun=buck?'#e6ae79':'#df9457',flank=buck?'#aa6b48':'#994c31',
      throat=buck?'#cfa281':'#cc8959',shade='#69402f',milk='#ffebcd',ink='#352736';
    const a=group(g),phase=TAU*rnd(seed+12),pace=.47+.14*rnd(seed+29);
    a.scale.setScalar(young?.59:buck?1.035:.963+.046*rnd(seed+2));
    function leg(x,behind,far){
      const leg=group(a,x,0,far?-.064:.067),hock=behind?-.16:.011;
      const stride=behind?(far?.124:-.035):(far?.15:-.09);
      const foot=stride+hock,shin=far?shade:'#b0724d';
      wildCut(leg,.018,shin,[hock-.057,.511,hock+.053,.525,hock+.036,.39,foot+.023,.173,foot+.053,.077,foot-.035,.062,foot-.054,.129,foot-.033,.186,hock-.034,.379],.036);
      wildCut(leg,.025,far?'#a26549':'#e5ad7b',[hock-.01,.435,hock+.033,.466,foot+.015,.144,foot+.046,.083,foot-.004,.09,foot-.019,.149]);
      wildCut(leg,.029,ink,[foot-.039,.084,foot+.045,.092,foot+.104,.022,foot+.096,0,foot+.042,0,foot+.011,.043,foot+.021,0,foot-.046,0],.052);
      wildCut(leg,.031,far?'#80503d':hide,behind?
        [-.165,1.176,-.084,1.262,.061,1.239,.21,1.113,.206,.949,.101,.826,.032,.712,-.104,.441,-.144,.413,-.22,.46,-.129,.691,-.165,.94]:
        [-.145,1.093,.09,1.191,.157,1.04,.061,.736,.053,.458,-.019,.413,-.05,.513,-.077,.737,-.151,.916],.052);
      wildCut(leg,.038,far?'#6d4436':flank,behind?
        [-.168,.998,-.061,.857,.082,.823,-.083,.639,-.143,.456,-.20,.463,-.119,.69]:
        [-.138,.991,-.011,.828,-.019,.47,-.068,.774]);
      if(!far)wildCut(leg,.049,sun,behind?
        [-.136,1.121,-.07,1.22,.077,1.178,.166,1.065,.022,1.13,-.099,1.096]:
        [.074,.941,.016,.537,-.042,.646,-.032,.861]);
    }
    leg(-.44,true,true);leg(.487,false,true);
    wildCut(a,.062,hide,[-.76,1.088,-.728,1.247,-.609,1.343,-.411,1.398,-.175,1.36,.153,1.323,.334,1.351,.478,1.318,.612,1.188,.667,.971,.588,.813,.376,.765,.253,.724,-.035,.732,-.263,.805,-.391,.841,-.598,.799,-.699,.935],.124);
    wildCut(a,.069,sun,[-.716,1.24,-.589,1.337,-.41,1.39,-.218,1.36,.094,1.32,.331,1.34,.466,1.298,.295,1.278,.051,1.289,-.272,1.299,-.477,1.328]);
    wildCut(a,.074,flank,[-.572,.944,-.365,.941,-.167,.874,.167,.843,.38,.944,.554,.849,.251,.735,-.037,.745,-.344,.831]);
    wildCut(a,.081,buck?'#edbe8e':'#efb57b',[-.356,.929,-.176,.84,.047,.797,.307,.794,.221,.728,-.038,.745,-.301,.828]);
    leg(-.515,true,false);
    wildCut(a,.102,milk,[-.7,1.259,-.642,1.296,-.682,1.153,-.655,1.006,-.698,.893,-.769,1.076]);
    const tail=group(a,-.723,1.248,.109);
    wildCut(tail,.009,milk,[.031,.015,-.046,.007,-.103,-.134,-.095,-.258,-.045,-.297,-.009,-.168],.03);
    wildCut(tail,.018,ink,[-.101,-.207,-.058,-.231,-.027,-.211,-.039,-.324,-.089,-.28],.026);
    if(young)loop(12,i=>{
      const x=-.51+(i%6)*.14,y=1.219-.132*Math.floor(i/6)+.027*sin(2*i);
      disc(a,x,y,.119,.026+rnd(i)*.012,milk,7);
    });
    const neck=group(a,.423,1.108),head=group(neck,.68,.432);
    wildCut(neck,.08,buck?'#926145':'#a25737',[-.174,.094,-.081,.208,.086,.244,.245,.271,.46,.406,.611,.553,.748,.528,.782,.401,.602,.254,.415,.053,.289,-.107,.126,-.233,-.018,-.166],.151);
    wildCut(neck,.089,throat,[.064,-.034,.364,.146,.673,.388,.748,.351,.542,.18,.411,.046,.28,-.109,.132,-.22]);
    wildCut(neck,.098,milk,[.343,.037,.519,.185,.658,.362,.745,.343,.591,.243,.461,.083]);
    leg(.394,false,false);
    wildCut(a,.112,hide,[.172,1.161,.267,1.289,.399,1.312,.553,1.204,.598,1.046,.529,.889,.432,.807,.321,.838,.267,.944]);
    wildCut(a,.121,sun,[.184,1.163,.277,1.285,.393,1.302,.511,1.223,.384,1.222,.278,1.166,.207,1.071]);
    wildCut(a,.129,flank,[.228,.987,.32,.911,.456,.903,.509,.975,.448,.823,.334,.843]);
    const ears=[];
    for(const d of [-1,1]){
      const pin=group(head,.027,.096,d*.085);
      ears.push(pin);
      wildCut(pin,.022,shade,[.03,-.016,-.076,-.025,-.188,.038,-.271,.198,-.265,.281,-.181,.258,-.041,.149],.041);
      wildCut(pin,.029,milk,[.015,.005,-.109,.035,-.205,.114,-.249,.24,-.157,.207,-.047,.107]);
      wildCut(pin,.038,'#c27562',[-.016,.013,-.126,.058,-.222,.203,-.094,.123]);
    }
    if(buck)for(const d of [-1,1]){
      const horn=group(head,.11,.089,.061*d);
      horn.rotation.z=d*.25+.17;
      const velvet=d>0?'#795242':'#593a36';
      for(const [x,y,z,X,Y,Z,r] of [
        [0,0,0,.035,.16,.044,.038],[.035,.16,.044,.048,.274,.153,.036],
        [.048,.274,.153,-.033,.426,.202,.029],[-.033,.426,.202,-.075,.452,.201,.023],
        [.048,.274,.153,.16,.322,.177,.031],[.16,.322,.177,.192,.386,.183,.024],
        [.035,.16,.044,.144,.203,.042,.024]
      ])beam(horn,x,y,z*d,X,Y,Z*d,r,velvet,7);
    }
    wildCut(head,.104,throat,[-.114,.023,-.081,.104,.08,.154,.198,.126,.317,.018,.466,-.045,.498,-.132,.421,-.19,.282,-.168,.146,-.141,.027,-.163,-.086,-.097],.208);
    wildCut(head,.112,buck?'#976344':'#915036',[-.06,.107,.069,.149,.201,.123,.279,.039,.408,-.04,.293,-.045,.157,.024,.018,.011]);
    wildCut(head,.121,milk,[.012,-.104,.141,-.107,.222,-.089,.342,-.13,.423,-.068,.492,-.109,.438,-.185,.337,-.177,.194,-.144,.093,-.156]);
    wildCut(head,.128,milk,[.069,.011,.139,.078,.23,.059,.255,.004,.174,-.025]);
    wildCut(head,.136,ink,[.094,.036,.135,.066,.192,.047,.222,.012,.154,.002,.113,.008],.016);
    disc(head,.158,.047,.15,.011,'!#fff6d7',7);
    wildCut(head,.137,ink,[.39,-.063,.457,-.038,.503,-.074,.488,-.125,.417,-.12],.187);
    wildCut(head,.145,shade,[.48,-.132,.391,-.16,.318,-.137,.383,-.143]);
    animate(neck,age=>{
      const u=age*pace+phase,look=smooth(.04,.83,sin(u)),
        bite=.5+.5*sin(3.72*age+phase)*cos(1.36*age+phase);
      neck.rotation.z=-1.348+.103*bite+look*(1.69-.103*bite+.064*sin(u*3));
      head.rotation.z=-1.218+.095*bite+look*(1.063+.085*sin(2.53*age+phase))-neck.rotation.z;
      head.rotation.y=.102*sin(1.16*age+phase)-.19*look;
      ears[0].rotation.z=-.63+.094*sin(u*5);
      ears[1].rotation.z=.124-.335*look+.45*max(0,cos(3.3*age+phase))**12;
      tail.rotation.z=-.066-.56*max(0,sin(2.28*age+phase))**12;
    });
    for(const v of [head,tail,...ears])v.userData.dynamic=true;
  }
  function alpineBird(g,seed=0,flying=false,magpie=false){
    const a=group(g,0,flying?0:.146),phase=TAU*rnd(seed+86);
    const dark='#182238',blue=magpie?'#16485b':'#175299',
      bar=magpie?'#568f90':'#57a4ed',pale=magpie?'#fff6df':'#89aed0';
    const tail=group(a,-.083,-.006,-.014),head=group(a,.081,.047),
      left=group(a,-.013,.029,-.038),right=group(a,-.013,.029,.038);
    if(!flying)for(const i of [-1,1]){
      const x=-.035+i*.021,z=i*.024;
      beam(a,x+.037,-.029,z,x,-.14,z,.008,dark);
      beam(a,x-.019,-.139,z,x+.049,-.14,z,.006,dark);
    }
    tail.scale.x=magpie?1.42:1;
    wildCut(tail,.013,dark,[.015,.04,-.176,.012,-.217,-.023,-.2,-.038,-.042,-.037,.026,-.012],.025);
    wildCut(tail,.021,blue,[0,.032,-.186,.001,-.194,-.022,-.059,-.014]);
    wildCut(tail,.028,bar,[-.106,.003,-.197,-.006,-.178,-.016]);
    wildCut(a,.032,magpie?dark:'#425272',[-.157,-.031,-.103,.05,.041,.113,.121,.081,.135,.023,.101,-.053,.038,-.089,-.046,-.076,-.089,-.047],.064);
    wildCut(a,.04,pale,[-.117,-.026,.053,-.018,.119,.001,.092,-.057,.038,-.083,-.041,-.073]);
    wildCut(head,.042,dark,[-.072,.007,-.058,.072,.002,.111,.058,.101,.092,.064,.087,.028,.046,-.038,-.016,-.016],.084);
    if(!magpie){
      wildCut(head,.034,dark,[-.066,.038,-.116,.102,-.063,.092,-.112,.151,-.057,.133,-.09,.175,.025,.105],.071);
      wildCut(head,.048,'#516887',[-.087,.139,.011,.101,-.017,.086,-.042,.092]);
    }
    wildCut(head,.052,'#111523',[.071,.068,.16,.042,.083,.023,.04,.043],.096);
    wildCut(head,.057,'#7d8aa6',[.071,.066,.144,.044,.086,.048]);
    wildCut(head,.054,'#f6ecd3',[.002,.075,.02,.089,.05,.076,.046,.065]);
    disc(head,.036,.049,.055,.014,'#0f1121',9);
    disc(head,.041,.053,.062,.005,'!#fff8e7',7);
    for(const wing of [left,right]){
      if(flying){
        wildCut(wing,.01,dark,[-.069,-.021,.051,-.013,.104,.123,.079,.24,.032,.314,.012,.304,.011,.251,-.026,.321,-.049,.303,-.047,.246,-.083,.301,-.11,.279,-.101,.215,-.153,.25,-.164,.214,-.092,.099],.02);
        wildCut(wing,.019,blue,[-.086,.09,-.077,.034,.046,-.002,.094,.135,.044,.237,.027,.176,-.013,.239,-.022,.162,-.064,.206,-.063,.142,-.112,.188]);
        wildCut(wing,.027,magpie?pale:bar,[-.079,.064,-.04,.022,.048,.009,.083,.124,.027,.086,-.011,.114]);
      }else{
        wildCut(wing,.011,dark,[.043,.019,-.026,.049,-.109,.024,-.18,-.041,-.123,-.054,-.042,-.036,.041,-.012],.021);
        wildCut(wing,.019,blue,[.03,.018,-.02,.046,-.097,.019,-.155,-.032,-.08,-.019,-.108,-.038,-.006,-.026]);
        wildCut(wing,.027,magpie?pale:bar,[.038,.021,-.013,.038,-.072,.02,-.055,-.008,.018,-.001]);
        if(!magpie)loop(3,j=>wildCut(wing,.035,dark,[-.001-.025*j,.033-.004*j,-.019-.025*j,.028-.004*j,-.009-.025*j,.011-.004*j]));
      }
    }
    animate(head,age=>{
      const phase1=phase+age*(flying?2.2:1.67),beat=age*(30+rnd(seed)*5)+phase;
      if(flying){
        const flap=.29+.71*smooth(-.75,-.09,sin(phase1));
        left.rotation.x=-(1.47+flap*sin(beat));right.rotation.x=1.45+flap*sin(beat-.066);
        head.rotation.z=-.38+.067*sin(phase1);
        tail.rotation.z=.09+.15*sin(phase1+.7)+.057*cos(beat);
      }else{
        head.rotation.z=-.075+.164*cos(phase1)-.438*max(0,sin(phase1))**6;
        head.rotation.y=-.39*smooth(.26,.78,cos(phase1*1.45));
        tail.rotation.z=(magpie?.093:.616)+.204*sin(phase1)+.127*max(0,sin(4*phase1))**6;
      }
    });
    tail.userData.dynamic=true;
    if(flying)left.userData.dynamic=right.userData.dynamic=true;
  }
  function ridge(g,kind,width,height) {
    const scX=width/1000,scY=height/400;
    const dots=new Map();
    const xyz=(x,y,z)=>[(x-500)*scX,y*scY,z];
    function tri(c,a,b,d) {
      if(!dots.has(c)) dots.set(c,[]);
      dots.get(c).push(...a,...b,...d);
    }
    function cut(z,c,p,d=.042) {
      const pts=[];
      for(let i=0;i<p.length;i+=2)pts.push([(p[i]-500)*scX,p[i+1]*scY]);
      poly(g,pts,z,c,d);
    }
    function land(z,c,skyline) {
      const landform=[...skyline];
      if(skyline[0]===0){
        const y=skyline[1];
        landform.unshift(-274,0,-202,y*.4,-166,y*.55,-138,y*.61,-89,y*.84,-51,y*.87,-24,y*.97)
      }
      if(skyline.at(-2)===1000){
        const y=skyline.at(-1);
        landform.push(1036,y*.91,1087,y*.87,1131,y*.62,1170,y*.5,1213,y*.31,1296,0)
      }
      if(landform.at(-1)>0)landform.push(landform.at(-2),0);
      if(landform[1]>0)landform.push(landform[0],0);
      cut(z,c,landform,.063);
    }
    let seed={dream:59,bear:113,nymph:249,valley:374}[kind]||0;
    const r=()=>rnd(++seed);
    function ledge(z,ink,x,y,X,Y,w) {
      const a=xyz(x,y,z),b=xyz(x+w,y-w*.19,z+.013),c=xyz(X,Y,z+.012);
      tri(ink[0],a,c,b);
      tri(ink[1],b,c,xyz(x+1.48*w,y-.42*w,z));
    }
    function flutes(z,ink,list) {
      for(let i=0;i<list.length;i+=5){
        const [x,y,X,Y,w]=list.slice(i,i+5);
        const n=4+Math.floor(r()*4),dx=X-x,dy=Y-y;
        const edge=(t,q)=>xyz(x+t*dx+q*w,y+t*dy,z);
        let l=edge(0,0),m=l,h=l;
        for(let j=1;j<=n;j++) {
          const t=j/n,v=(1-abs(.85-1.7*t))+.1*r(),drift=r()*.21-.12;
          const a=edge(t,drift-.4*v), b=edge(t,drift+.13*v), d=edge(t,drift+.6*v);
          b[2]+=v*.053;
          tri(ink[0],l,a,b);tri(ink[0],l,b,m);
          tri(ink[1],m,b,d);tri(ink[1],m,d,h);
          l=a;m=b;h=d;
          if(j<n&&r()>.19) {
            const u=t-.24/n;
            const px=x+dx*u+drift*w,py=y+dy*u;
            ledge(z+.063,[ink[2],ink[0]],px-w*.24,py,px+dx*.06,py+dy*.14,w*(.16+r()*.2));
          }
        }
      }
    }
    function wood(z,p,inks,scale=1,density=146) {
      land(z,inks[0],p);
      const hue=inks.map(c=>new T.Color(c));
      const ink=(i,w)=>'#'+hue[0].clone().lerp(hue[i],w).getHexString();
      const tint=[[ink(1,.74),ink(1,.37)],[ink(2,.51),ink(2,.26)]];
      const x0=p[0],x1=p.at(-2),count=Math.ceil((x1-x0)*density/1000);
      let j=0;
      for(let i=0;i<count;i++){
        const x=x0+(x1-x0)*(i+.5)/count;
        while(p[j+2]<x)j+=2;
        const high=p[j+1]+(p[j+3]-p[j+1])*(x-p[j])/(p[j+2]-p[j]);
        const rise=scale*(6*sin(.044*x)+3*cos(.102*x));
        for(let l=0;l<2;l++){
          const sh=scale*(.35+.65*r()),y=high+rise-(l?(15+high*(.06+.42*r())):0);
          const wide=min(x,1000-x,sh*(4.9+2.8*r())),at=z+.025+l*.056+.012*(i%3);
          const base=max(0,y-sh*13),apex=min(400,y+(15+r()*19)*sh);
          if(apex<=base+2) continue;
          const span=apex-base,tip=x+(r()-.5)*wide*.53;
          const top=xyz(tip,apex,at),foot=xyz(x,base,at+.014);
          const side=tint[l][i%2], branch=xyz(x-wide*.48,base+span*.35,at+.004);
          tri(side,xyz(x-wide,base+span*.09,at),foot,branch);
          tri(side,branch,foot,top);
          tri(side,xyz(x-wide*.72,base+span*.32,at),branch,top);
          tri(inks[0],foot,xyz(x+wide*.84,base+span*.06,at),top);
        }
      }
    }
    const cold=['#496482','#374764','#b9d4ec'],frost=['#738ca3','#566c8b','#ecf9ff'],
          ochre=['#e7bc95','#b28b7a','#fff0d4'],blue=['#4c737a','#6f9591','#45706c'],
          pine=['#275961','#437573','#598169'],gravel=['#9c9282','#666e72','#d5c5a5'];
    if(kind==='dream') {
      land(-.81,'#fff7e7',[0,179,268,230,345,219,404,247,454,253,488,254,503,261,526,264,588,309,638,305,1000,183]);
      cut(-.76,'#bad2e2',[370,212,448,239,469,250,444,226,481,240,507,255,493,238,552,277,532,212,421,175]);
      land(-.65,'#ccdeef',[0,180,263,217,370,247,405,241,427,233,478,226,531,236,598,259,830,233,1000,207]);
      cut(-.57,'#97b7d9',[236,139,369,212,409,224,459,216,432,191,457,196,414,159,393,146,409,147,367,118,468,140,559,196,543,170,565,168,620,115,376,39]);
      cut(-.5,'#f0f8fa',[366,212,384,225,438,211,493,219,473,204,487,202,455,195,463,206,438,203,394,209,419,192]);
      land(-.43,'#566882',[0,333,49,354,118,368,146,377,173,383,197,389,206,384,235,397,256,400,273,395,296,391,322,390,345,386,374,392,383,390,386,369,392,357,397,320,411,275,426,248,447,225,412,177,477,45]);
      cut(-.38,'#9ba7b9',[0,332,116,368,153,370,195,388,210,381,250,398,276,392,310,386,341,384,289,373,275,375,253,368,222,359,203,341,153,354,111,322]);
      cut(-.33,'#475472',[229,338,251,360,316,379,369,389,379,387,381,355,393,331,405,277,388,256,401,228,384,239,370,212,360,203,348,177,314,200,302,193,291,210,265,259]);
      cut(-.27,'#edf7ff',[103,349,144,370,196,382,210,371,222,380,244,385,218,371,225,364,236,363,208,351,196,332,184,330,200,352,180,363,145,359]);
      cut(-.26,'#b7c7d9',[126,341,160,350,171,336,182,342,186,321,215,289,244,283,269,260,250,267,271,240,302,230,316,208,274,224,232,253,208,274,187,282,170,305,153,299]);
      cut(-.25,'#ddebf8',[393,278,413,248,427,243,456,217,423,221,395,242,398,223,412,215,358,188,368,210,387,230,375,227]);
      flutes(-.21,cold,[139,365,187,271,41,168,376,229,280,24,226,354,278,278,25,261,358,297,230,37,295,373,323,207,24,317,370,340,192,20,337,378,361,223,20,361,380,377,277,23,376,374,389,292,11]);
      cut(-.12,'#859ab1',[181,318,213,310,245,283,248,275,225,294,221,291,200,305]);
      cut(-.125,'#d5e1e7',[278,358,310,374,341,378,355,386,348,379,364,383,347,375,323,372,318,367,317,370]);
      cut(-.115,'#8b9db4',[265,285,303,304,335,307,336,300,362,297,330,296,320,302,286,290]);
      cut(-.124,'#52637c',[306,279,363,281,349,277,342,272,326,275]);
      flutes(-.11,frost,[241,316,267,285,16,249,278,309,251,19,280,341,297,300,14,318,311,368,294,13,302,301,328,245,15,351,303,366,250,11,208,269,293,190,21]);
      land(-.36,'#70819b',[421,0,461,89,528,168,565,246,585,283,598,299,605,316,616,312,629,334,639,342,649,330,664,329,677,354,700,363,715,359,731,343,751,341,758,360,768,355,778,358,799,344,828,363,896,365,1000,381]);
      cut(-.30,'#454e6a',[485,100,537,178,586,231,606,270,629,327,638,339,640,315,656,325,641,287,624,263,614,228,597,213,582,168,559,158,574,152]);
      cut(-.23,'#a69996',[554,132,621,212,651,276,675,341,700,362,715,358,697,346,684,316,682,285,656,241,633,224,615,179,587,167]);
      cut(-.18,'#c7daed',[506,74,562,132,581,153,632,168,647,203,702,244,691,225,722,242,744,292,756,304,750,280,779,324,779,283,701,185,603,146,548,95]);
      flutes(-.11,frost,[628,328,570,236,20,641,329,587,213,17,681,345,616,196,23,699,350,642,226,25,708,348,675,241,26,721,343,700,257,13,761,351,747,310,15]);
      flutes(-.01,ochre,[620,316,574,239,10,638,337,614,285,11,680,349,640,249,14,702,360,676,319,11,756,354,750,327,9]);
      land(.09,'#aa9691',[547,0,560,86,641,164,691,216,742,274,785,336,814,359,826,362,839,377,855,381,878,377,900,378,944,379,966,387,1000,394]);
      cut(.15,'#dec3a9',[595,112,682,187,734,266,764,290,743,258,788,286,811,323,821,316,846,355,900,375,942,378,858,293,841,265,803,266,731,194,717,202]);
      cut(.21,'#fcf4e1',[708,187,751,226,810,241,798,249,833,256,857,288,847,260,875,265,811,224,833,234,777,213,749,190,759,206]);
      cut(.235,'#efe4cc',[747,266,767,282,783,316,792,318,817,347,811,335,796,317,793,302,771,280]);
      cut(.23,'#f7eddb',[855,313,865,339,893,359,903,361,897,352,891,353,878,342,882,338]);
      flutes(.24,ochre,[821,354,731,225,35,839,373,776,296,23,848,372,825,312,15,902,371,858,275,28,938,372,875,237,45,960,374,906,277,24,991,381,961,291,40]);
      cut(.13,'#abc4dd',[162,198,206,206,193,218,225,202,237,182,279,179,263,193,286,191,313,172,336,173,378,199,399,193,387,169,396,161,386,155,392,144,349,94,312,89,284,125,265,127,194,178]);
      cut(.18,'#e8f3fc',[233,178,249,170,268,169,258,164,302,138,324,144,312,150,342,149,369,180,358,163,370,166,342,137,377,127,343,130,325,120,353,84,334,93,289,127]);
      flutes(.2,frost,[340,163,320,115,16,378,178,355,158,14,431,183,399,120,22,429,158,380,105,16,468,193,444,149,19,515,200,450,124,19,549,180,487,123,28,651,191,580,125,34]);
      cut(.294,'#e9eff6',[448,117,503,148,518,138,540,148,567,141,568,151,635,183,607,163,594,145,584,148,567,129,523,120,439,92,402,85]);
      wood(.36,[0,280,55,258,97,247,126,228,161,200,192,186,236,149,270,130,308,106,359,87,448,70,546,81,613,78,718,128,742,130,818,165,881,177,1000,258],['#365368','#62818b','#284752'],.66);
      cut(.47,'#dbeaf6',[0,234,65,211,133,167,176,166,201,144,170,149,222,107,242,101,298,47,262,55,176,114,162,128,86,161,68,189]);
      cut(.49,'#f7f4ed',[602,53,716,94,742,91,787,101,878,155,910,161,873,133,845,104,737,69,674,47]);
      wood(.61,[0,174,45,170,131,111,168,97,238,56,308,38,389,31,416,43,546,28,585,32,632,47,721,51,788,74,834,71,1000,149],['#1f394e','#335665','#627170'],1.04);
    }
    if(kind==='bear') {
      land(-.65,'#8ca1b8',[0,288,117,278,180,291,205,308,217,327,243,338,264,371,285,380,297,389,308,381,328,379,347,376,355,380,365,339,376,302,393,271,437,282,521,302,592,292,637,276,721,288,803,327,946,294,1000,307]);
      cut(-.54,'#546a8a',[219,297,266,329,316,358,353,379,359,339,372,309,392,260,318,218]);
      cut(-.43,'#f4f6ea',[215,310,253,337,263,338,284,366,296,377,282,354,289,351,256,329,261,325]);
      flutes(-.38,frost,[284,342,293,290,18,308,351,325,273,12,322,357,334,281,14,340,365,361,289,22,354,355,368,302,7]);
      wood(-.15,[0,378,59,358,129,286,164,248,204,232,275,244,351,222,383,216,428,233,461,291,510,332,570,346,623,338,695,316,748,324,887,306,1000,347],blue,.59);
      cut(.01,'#7b837c',[210,205,294,239,364,219,372,193,419,198,444,178,467,216,507,235,551,278,592,287,647,254,681,256,657,215,660,167,591,65,380,79]);
      flutes(.06,gravel,[335,220,351,189,32,394,193,359,136,25,491,224,459,146,59,541,247,523,171,44,572,278,574,189,33,597,267,628,192,54,663,241,640,187,23]);
      cut(.17,'#baa98e',[403,166,457,174,494,162,519,168,474,152,456,153,420,159]);
      cut(.2,'#b7b398',[256,207,289,221,346,203,307,207,315,201,282,209]);
      cut(.21,'#575f65',[518,135,542,149,583,146,606,159,601,131,560,112,565,101,511,65,527,92]);
      wood(.29,[0,340,72,320,167,232,245,208,306,149,373,174,403,146,428,136,452,102,485,61,519,73,564,121,646,149,678,205,760,221,837,259,910,304,1000,329],pine,1.01);
      wood(.58,[0,254,72,206,181,157,240,116,328,90,379,65,488,31,548,26,650,101,698,94,802,164,925,207,1000,239],['#22454a','#365f59','#637b59'],1.53,129);
    }
    if(kind==='nymph') {
      land(-.74,'#b8b4a8',[0,327,112,317,167,294,207,274,253,223,286,229,339,185,374,178,481,248,538,276,584,285,601,279,660,268,753,242,1000,301]);
      cut(-.6,'#788298',[87,256,126,257,159,239,180,240,202,224,230,226,230,216,253,195,268,142,322,100,73,181]);
      flutes(-.53,gravel,[181,252,204,172,33,210,243,237,148,18,251,212,268,150,23,279,218,317,166,12,294,220,331,171,12]);
      wood(-.32,[0,279,52,225,186,104,298,112,339,183,367,215,410,226,464,240,517,237,558,211,671,184,734,232,850,281,1000,318],blue,.56);
      land(-.12,'#636e78',[252,51,335,91,374,99,423,171,452,173,498,148,561,236,603,241,659,252,706,285,789,312,806,344,841,357,876,348,933,356,1000,370]);
      flutes(-.05,gravel,[414,143,382,89,33,443,166,420,96,46,473,151,492,118,25,584,221,559,141,58,618,238,597,117,53,653,239,675,152,31,687,258,701,138,49,702,267,758,148,26,784,297,800,194,44,824,329,866,177,64,881,336,899,199,42,950,327,971,216,38]);
      cut(.09,'#a3a498',[409,151,451,179,487,157,468,157,435,166,434,155]);
      cut(.11,'#7a908a',[334,144,356,199,399,214,454,222,432,206,399,207,369,188]);
      wood(.18,[0,317,67,273,97,203,147,172,210,107,298,80,423,39,545,98,612,158,693,126,733,217,828,233,902,341,943,349,1000,362],pine,1.31);
      cut(.36,'#48504d',[762,150,792,183,799,185,824,196,812,169,793,162,810,163,777,134]);
      flutes(.41,gravel,[786,163,766,135,16,804,177,792,153,18,818,187,802,176,13]);
      wood(.54,[0,243,135,137,222,81,257,48,342,54,392,33,508,25,584,65,621,45,748,74,829,152,907,183,1000,203],['#254345','#3e674e','#8f9861'],1.67,105);
    }
    if(kind==='valley') {
      land(-.68,'#bc8e8c',[0,220,56,247,82,278,98,271,134,279,184,260,291,209,375,233,456,255,526,279,598,327,642,316,684,343,708,368,729,374,746,361,765,374,794,370,812,348,836,357,873,350,899,321,912,322,961,290,1000,265]);
      cut(-.57,'#f5ad75',[398,212,604,323,644,311,701,358,728,373,745,361,770,368,797,357,815,347,844,353,879,338,892,310,871,318,846,302,799,313,803,294,770,307,749,289,736,303,658,283,680,278,612,279,598,251,525,247,506,235]);
      flutes(-.46,['#ffd08a','#d98763','#ffdf9a'],[617,306,604,274,21,661,318,682,256,44,711,360,735,291,25,728,364,759,282,17,771,357,787,315,34,795,357,818,298,21,838,346,855,308,31,863,342,893,295,21,875,337,910,303,15]);
      cut(-.28,'#926c78',[474,172,577,193,684,234,734,256,837,215,917,197,881,182,800,119,576,64]);
      wood(-.16,[0,221,50,257,106,260,221,201,303,168,428,150,516,183,594,181,721,245,779,208,811,209,876,159,946,179,1000,223],['#615674','#8a747d','#756175'],.53);
      cut(-.19,'#cd8e7a',[542,223,570,257,605,253,680,273,706,288,725,288,691,259,649,249,617,210,626,228]);
      land(.13,'#686277',[0,383,109,345,215,321,256,283,294,271,388,169,457,135,517,72,550,33]);
      flutes(.17,['#9f8280','#574f6d','#d99872'],[39,349,91,304,47,100,338,176,276,46,166,316,221,244,31,201,310,259,236,39,265,264,298,189,31]);
      wood(.33,[0,377,106,306,142,284,201,260,289,218,332,181,448,81,554,36,600,39,641,27,735,61,844,84,922,150,1000,188],['#364052','#565363','#66585d'],.88);
      wood(.59,[0,201,102,176,181,145,267,113,380,53,426,38,483,12,541,15,617,26,739,36,838,55,926,108,1000,112],['#2f4147','#455454','#615952'],.85,124);
    }
    for(const [c,points] of dots) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.computeVertexNormals();
      const patch=new T.Mesh(geo,null);
      patch.userData.ink={ink:new T.Color(c),bright:false};
      g.add(patch);
    }
  }
  const sample=box(world,0,0,0,1,1,1,0xffffff),stock=sample.material;world.remove(sample);
  const palette=new Map();
  function cuts(g,shadow=true,lit=stock){
    let xyz=[],col=[];
    function tri(c,a,b,d){
      let i=palette.get(c);
      if(!i){i=new T.Color(c).toArray();palette.set(c,i)}
      xyz.push(...a,...b,...d);col.push(...i,...i,...i)
    }
    function quad(c,a,b,d,e){tri(c,a,b,d);tri(c,a,d,e)}
    function end(){
      if(!xyz.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,lit);mesh.castShadow=shadow;mesh.receiveShadow=true;
      g.add(mesh);xyz=col=null;return mesh
    }
    return {tri,quad,end}
  }
  function ribbon(a,b,step,shape,ink,shadow=false){
    let c=cuts(world,shadow),ab=shape(a);
    const n=Math.ceil((b-a)/step);
    for(let i=1;i<=n;i++){
      const x=mix(a,b,i/n),v=shape(x);
      c.quad(typeof ink==='function'?ink(x,i):ink,ab[0],ab[1],v[1],v[0]);
      if(i%72===0){c.end();c=cuts(world,shadow)}
      ab=v
    }
    c.end()
  }
  function strip(a,b,f,w,raise,color,step=.18){
    ribbon(a,b,step,x=>{
      const h=H(x)+raise,z=f(x),d=(typeof w==='function'?w(x):w)/2;
      return [[x,h,z-d],[x,h,z+d]]
    },color)
  }
  function band(x){
    return x<-4?mix(153,165,clamp((-x-4)/21)):x<65?x*.399:x<142?30+(x-65)*.75:88+(x-142)*.61
  }
  const snowAt=x=>smooth(112,138,x);
  const openAt=(x,lead=4)=>band(x)-lead;
  function hinge(x,y,z,lead=4,dur=1.75){
    return tab(x,y,z,openAt(x,lead),dur)
  }
  function granite(g,x,y,z,w,h,deep,seed,ice=0) {
    const c=cuts(g),pink=rnd(seed),stone=tint(0x75635c,0xaf9380,pink),n=6+(seed%3|0);
    const lip=[],toe=[],off=rnd(seed+2)*.5;
    for(let j=0;j<n;j++){
      const a=j*TAU/n+off,b=cos(a)*w/2,d=sin(a)*deep/2,s=.49+.36*rnd(seed+j),t=.6+.36*rnd(seed+j+1);
      toe.push([x+b,y-.08*h,z+d]);lip.push([x+b*s-.05*w,y+t*h,z+d*s])
    }
    const apex=[x-.08*w,y+h,z];
    for(let j=0;j<n;j++){
      const l=lip[j],m=lip[(j+1)%n],paint=ice>rnd(seed+j+1.17);
      c.quad(tint(stone,0x483b3a,.38*rnd(seed+j+5.2)),toe[j],toe[(j+1)%n],m,l);
      c.tri(paint?tint(0xb7d4ea,0xfffaff,rnd(seed+j+8.4)):tint(stone,0xffe6bc,.21+.18*rnd(j+seed+4)),l,m,apex)
    }
    c.end()
  }
  function fir(g,x,z,h,s,ice=0,far=false){
    let q=s*34.9+1.53;const r=()=>rnd(q+=.731);
    const {tri,quad,end}=cuts(g,!far),wide=.158+.125*r(),pine=r()<.34,
      low=pine?.26+.2*r():.06+.12*r(),lean=(r()-.5)*h*.12,levels=far?5:8+(3*r()|0),
      forest=[0x15423e,0x305844,0x254d4b,0x2c6353,0x496836,0x143837],
      base=forest[r()*6|0],deep=tint(base,0x0d2932,.62),lit=tint(base,0x9cbd6e,.16+.13*r());
    const p=(a,b,c=0)=>[x+a+lean*b,b*h,z+c];
    const w=h*(.01+.012*r());
    quad(0x4d3225,p(-w,-.02),p(0,-.02,w),p(0,low+.15,0),p(-w*.3,low+.085));
    quad(0x93684a,p(0,-.02,w),p(w,-.02),p(w*.21,low+.078),p(0,low+.15));
    if(!far){
      for(let j=0;j<3;j++){
        const y=(.07+.25*j)*low;
        tri(j===1?0x6c4128:0xac774d,p(.09*w,y,w*1.034),p(.39*w,y+low*.14,w*.73),p(.11*w,y+.19*low,w*1.021))
      }
    }
    for(let i=0;i<levels;i++){
      const f=i/levels,b=low+(1-low)*f,rad=h*wide*(1-.9*f)*(pine?.81+.31*sin(f*PI):1);
      const top=b+(1-low)*min(1-f,(far?2.2:3.4)/levels);
      for(let side of [-1,1]){
        const span=rad*(.72+.47*r())*side,drop=(.03+.057*r())*(1-f),axis=.021*h*f;
        const cap=p(0,top,axis),stem=p(0,b-drop*.63,axis+.09*rad),tip=p(span,b-drop,axis-.085*rad),
          joint=p(.67*span,b+.13*(top-b),axis+.08*rad);
        tri(side<0?lit:base,cap,joint,stem);tri(deep,stem,joint,tip);tri(side<0?lit:base,cap,tip,joint);
        if(!far){
          for(let j=1;j<4;j++){
            const v=j*.206,dx=v*span;
            tri(j===1?base:deep,p(dx,b+(top-b)*(.73-v*.6),axis+.116*rad),
              p(dx+span*.22,b-drop-.024*r(),axis+.123*rad),p(dx-span*.108,b-drop*.36,axis+.12*rad))
          }
          for(let j=0;j<3;j++){
            const k=.33+j*.24,mid=top-(top-b)*k;
            const twig=p(span*k,mid,axis-.006*rad),
              end=p(span*(k+.23+.085*r()),mid-.037-.65*drop,axis-.044*rad);
            tri(side<0?lit:base,twig,end,p(span*.37,mid-.051,axis+.045*rad));
            tri(deep,end,p(span*(k+.03),mid-.036-.39*drop,axis+.02*rad),twig);
            if(ice>.3&&rnd(j+i*47+s)<ice*.59)
              tri(0xe5f1fa,p(span*k,mid+.007,axis+.053*rad),end,p(span*(k+.11),mid-.05,axis+.066*rad))
          }
          const needle=p(-.04*span,b-.034,axis+rad*.37);
          if(side<0&&i<levels-1){
            const a=p(span*.235,b+(top-b)*.37,axis+rad*.218);
            const m=p(span*.476,b+(top-b)*.193,axis+rad*.221);
            const t=p(span*.703,b-.41*drop,axis+rad*.149);
            tri(tint(lit,0xbcc466,.13+.13*(i%2)),a,m,t)
          }
          tri(deep,stem,needle,cap);
          tri(side<0?base:lit,cap,needle,p(span*.55,b+.012,axis+.19*rad));
        }
        if(ice>.02&&r()<ice*.94){
          const hh=(top-b)*(.19+.23*r());
          const rim=p(.69*span,b+hh*.56,axis+rad*.23),middle=p(.21*span,b+hh,axis+rad*.34);
          tri(side<0?0xfffdf1:0xcbdfec,p(0,top+.014,axis+.026),rim,middle);tri(0xe3f4ff,p(0,top+.014,axis+.026),middle,p(0,b+hh*.32,axis+.33*rad));
          tri(0xb7cfde,rim,middle,p(.51*span,b+hh*.22,axis+rad*.29))
        }
      }
    }
    end()
  }
  function pine(x,z,h,s,lead=4,ice=snowAt(x)){
    const a=hinge(x,H(x)-.008,z,lead,1.32+.69*rnd(s));fir(a,0,0,h,s,ice);
    animate(a,(_,t,f)=>{a.scale.y=mix(min(1,1.65/h),1,smooth(.12,.78,f))});
    return a
  }
  function tuft(g,x,z,h,s,gold=false){
    const {tri,end}=cuts(g===world?group(world,0,H(x),0):g,false);
    loop(11,i=>{
      const u=s*6+i*8,d=(rnd(u)-.5)*h*1.33,r=(rnd(u+1)-.5)*h*.62,y=h*(.36+.62*rnd(u+2));
      const c=gold?[0xcf973a,0xa36a31,0xefbc57,0xb5a145]:[0x889635,0x487443,0x74944c,0xa7ae47];
      const a=[x+d*.45,0,z+r],b=[x+d*.45+h*.088,0,z+r+.03],m=[x+d*.71,y*.63,z+r+.05],tip=[x+d,y,z+r+.13];
      tri(c[i%4],a,b,m);tri(c[(i+2)%4],b,m,tip)
    });end()
  }
  
  for(let layer=0;layer<3;layer++){
    const z=-31+layer*5;
    for(let x=-65;x<187;x+=12){
      const c=cuts(world,false),p=u=>[u,H(u)+(1.55+(2-layer)*1.48)
        +1.4*sin(.19*u+layer*.87)+.75*sin(.67*u+layer)+.66*rnd(u+layer)
        -2.5*bell(u,-48,-40,-18,-12),z];
      let a=p(x);
      loop(36,i=>{
        const b=p(x+(i+1)/3);c.quad([0x7781a2,0x526d83,0x315e64][layer],a,b,[b[0],-7,z],[a[0],-7,z]);a=b
      });c.end()
    }
  }
  for(let x=-57;x<=180;x+=.5){
    const moss=tint(0xbbab61,0x728241,smooth(-10,9,x)),cold=snowAt(x);
    const base=tint(tint(moss,0x98965c,smooth(68,96,x)),0xd2e3eb,cold);
    const a=x,b=x+.5;
    ribbon(a,b,1,u=>[[u,H(u),-32],[u,H(u),20]],tint(base,0xefd39e,.042*rnd(x)))
  }
  for(const [x,z,type,w,h,when] of [[5,-17,'valley',34,9.3,-5],[39,-16,'bear',39,11,5],[79,-16.27,'bear',30,8.55,28.4],
    [105,-14.15,'nymph',28,9.9,45.6],[151,-17,'dream',35,9.86,83.8],[-32,-17.5,'valley',37,8,154.5]]){
    const t=tab(x,H(x)-.029,z,when,3.6);
    if(x===39)t.userData.sweep=.44;
    if(x===105)t.userData.sweep=1.09;
    ridge(t,type,w,h)
  }
  for(let x=-55,i=0;x<177;x+=4.25,i++){
    const meadow=x< -6;
    const z=meadow?-15:-12.7-.65*rnd(i+17)-(x===89.5?.72:0);
    const stand=hinge(x,H(x)-.041,z,12.5,2.6);
    loop(9,j=>{
      const s=35*i+j,scale=(x>137&&x<161?2.21:meadow?1.91:3.83);
      fir(stand,4.25*(j/9-.5),rnd(s+4)*.42,scale*(.55+.64*rnd(s+3)),s,snowAt(x)*.72,true)
    })
  }
  const dome=new T.Mesh(new T.SphereGeometry(78,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{late:{value:0},cold:{value:0}},
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform float late,cold;
    void main(){
      vec3 p=normalize(v);float h=smoothstep(-.08,.49,p.y);
      vec3 blue=mix(vec3(.93,.947,.88),mix(vec3(.117,.568,.82),vec3(.08,.273,.67),cold),pow(h,.63));
      vec3 pink=mix(vec3(1.,.796,.452),vec3(.913,.467,.423),smoothstep(.02,.26,p.y));
      pink=mix(pink,vec3(.252,.25,.5),smoothstep(.18,.52,p.y));
      vec3 sun=normalize(vec3(-.132,.37-.163*late,-1.));
      float r=distance(p,sun);pink=mix(pink,vec3(1.,.904,.59),.76*exp(-6.*r));
      vec3 c=mix(blue,pink,late);
      c=mix(c,vec3(1.,.974,.815),(1.-smoothstep(.054,.057,r))*late);
      gl_FragColor=vec4(c,1.);
    }`
  }));dome.renderOrder=-1;world.add(dome);
  const {sky,keyLight,edge}=k;
  world.fog.near=20;world.fog.far=42;
  const color3=(c,a,b,t)=>c.setHex(a).lerp(new T.Color(b),t);
  animate(dome,(_,t)=>{
    dome.position.copy(k.camera.position);
    const dusk=smooth(119,174,t),ice=bell(t,65,94,105,121);
    dome.material.uniforms.late.value=dusk;dome.material.uniforms.cold.value=ice;
    color3(world.fog.color,0xb0d7ea,0xffc295,dusk);
    color3(sky.color,0xe4f4ff,0xcdc4e8,dusk);
    color3(sky.groundColor,0xeadac4,0xc5a384,dusk);
    color3(keyLight.color,0xffebbd,0xffaf56,dusk);keyLight.color.lerp(new T.Color(0xfbf9ff),ice);
    sky.intensity=1.67-dusk*.27; keyLight.intensity=2.07+.42*dusk;
    color3(edge.color,0xcdeaff,0xffbd7e,dusk);edge.intensity=1.05+.55*dusk
  });
  strip(67,166,foot,x=>2+.22*sin(x*1.35),.025,x=>tint(0x766145,0x90aabc,snowAt(x)));
  strip(67,166,foot,x=>1.84+.22*sin(x*1.35),.049,x=>tint(0xe2bc80,0xf4faff,snowAt(x)));
  function shore(x,far=false){
    return foot(x)-(far?1.06:1.36)-.15*cos(x*1.7)-.09*sin(4.1*x)
  }
  function lake(a,b,ice,lily){
    const palette=ice?[0xb5cedc,0x8baec8,0x96bad7,0xb6d5e7,0xc7e1ec]:
      lily?[0x8d8860,0x92a066,0x529072,0x377770,0x2a6565]:
           [0x9c946a,0x6cad98,0x4e9b9c,0x317e95,0x245f82];
    const rim=x=>smooth(a,a+1.5,x)*(1-smooth(b-1.5,b,x));
    const edge=(x,u)=>mix(-7.5,mix(shore(x,true),-12.95,u),rim(x));
    palette.forEach((ink,i)=>{
      const d=[0,.024,.065,.166,.48][i];
      ribbon(a,b,.14,x=>{
        const h=H(x)+.009+i*.008;
        return [[x,h,edge(x,1-d*.1)],[x,h,edge(x,d+.011*sin(x*2+i))]]
      },ink)
    });
    const s=cuts(world,false),ripples=group(world),r=cuts(ripples,false);
    loop(ice?175:320,j=>{
      const x=mix(a+1.4,b-1.4,rnd(j+.674)),u=.17+.81*rnd(j+3.32),z=edge(x,u);
      const w=ice?.35+.99*rnd(j+9):.16+.67*rnd(j+8.7),h=H(x)+.045+.00013*j;
      const v=(dx,dz,lift=0)=>[x+dx,h+lift,z+dz];
      if(ice){
        const angle=rnd(j+.19)*5,dx=cos(angle)*w,dz=sin(angle)*w;
        s.tri(j%2?0xdcebf0:0x8faccc,v(0,0),v(dx,dz),v(dx*.55+.084,dz*.44));
        s.tri(0xc6dce4,v(dx,dz,.0024),v(dx*.7,dz*.65,.0024),v(dx*1.4,dz*1.6,.0024))
      }else{
        const reflection=(.48+.32*sin(3.4*x)+.17*sin(2*x))*(u-.5);
        const ink=u>.76||reflection>.2?0x285a5d:j%4?0x89c8c2:0xd2eed3;
        (j%3?s:r).tri(ink,v(-w*.5,0),v(w*.56,-.026),v(.12*w,.022+.065*rnd(j+21)))
      }
    });s.end();r.end();
    if(!ice)animate(ripples,(_,t)=>{ripples.position.x=.15*sin(t*1.79);ripples.position.z=.064*cos(t*2.2)});
    loop(24,j=>{
      const x=mix(a-.25,b+.25,j/23),z=shore(x,true)+.07,sy=.16+.32*rnd(j+.46);
      if(j%4===2||lily&&j%2||abs(x-151)<1.6)return;
      granite(world,x,H(x)+.012,z,.23+.66*rnd(j+12),sy,.4+.32*rnd(j+16),j*2,ice?.98:0)
    });
    for(const side of [a,b])loop(6,j=>pine(side+.9*sin(j*4),-2-1.57*j,2.48+2.66*rnd(j+side),j+side,6+j*.44));
  }
  lake(72.2,86,false,false);lake(94.7,110.7,false,true);lake(139.6,162,true,false);
  function pondCluster(x,z,s,count){
    const h=H(x)+.108,leaf=group(world,x,h,z),c=cuts(leaf,false);
    const colors=[0x919e39,0xb6bd56,0x80953c,0x667e37,0xbdc460];
    loop(count,i=>{
      const r=.143+.14*rnd(i+s),a=i*2.413,dx=.313*sqrt(i)*cos(a),dz=.304*sqrt(i)*sin(a),y=i*.004;
      const t=j=>[dx+r*sin(a+j*.478),y+.008*cos(j),dz+r*.83*cos(a+j*.478)];
      loop(12,j=>{c.tri(colors[i%5],[dx,y,dz],t(j),t(j+1));
        if(j%3===1)c.tri(0xd2d66c,[dx,y+.007,dz],t(j),[dx+.68*r*sin(a+j*.478+.13),y+.006,dz+.62*r*cos(a+j*.478+.13)])})
    });c.end();animate(leaf,(_,t)=>leaf.position.y=h+.009*sin(t*1.56+s));
    if(count<5)return;
    const flower=hinge(x,h,z,3.5+.23*sin(s),1.25);
    const height=.142+.18*rnd(s+13);
    beam(flower,0,0,0,.04,height,0,.015,0x6c8440);
    const bud=group(flower,.04,height),fc=cuts(bud);
    loop(7,j=>{
      const a=j*TAU/7,P=(d,y,b)=>[d*sin(a+b),y,d*cos(a+b)];
      fc.quad(j%2?0xffc52c:0xffda44,P(.031,0,-.53),P(.03,0,.5),P(.107,.095,.34),P(.107,.095,-.34));
      fc.tri(0xffed8a,P(.107,.095,.34),P(.11,.128,0),P(.107,.095,-.34))
    });fc.end();
    cyl(bud,0,.073,0,.058,.034,.087,0xe98722,9);
    cyl(bud,0,.124,0,.033,.049,.025,0xffef95,9);
    animate(bud,age=>{bud.rotation.z=.21*sin(age*1.8+s);bud.rotation.x=.14*cos(age*2.5+s)})
  }
  loop(27,j=>{
    const x=96.8+11.54*rnd(j+.53);
    pondCluster(x,shore(x,true)-1.16-rnd(j+40.7)*6.87,j,3+(rnd(j+88.2)*9|0))
  });
  for(const x of [99.4,101.35,102.73,104.61])pondCluster(x,shore(x,true)-.71,x,6);
  for(const [a,b,ice] of [[74,84,false],[97,108,false],[142,158,true]]){
    loop(19,j=>{
      const x=mix(a,b,rnd(j+a)),z=shore(x)-1.24-rnd(j*19.72+a)*7.79;
      const star=group(world,x,H(x)+.131,z),ink=ice?'!#f6fdff':'!#fffbca';
      poly(star,[[-.117,0],[0,.014],[.117,0],[0,-.014]],0,ink,.008);
      poly(star,[[0,.083],[.013,0],[0,-.083],[-.013,0]],.011,ink,.008);
      animate(star,(_,t)=>{
        const pulse=max(0,sin(t*(1.53+.58*rnd(j))+j*6.86))**10;
        star.visible=pulse>.022;star.scale.setScalar(.86*pulse+.02);
        star.rotation.z=.17*sin(t*1.6+j)
      })
    })
  }
  const seat=hinge(87.94,H(87.94),foot(87.94)-1.58,4);
  for(const u of [-.66,.66])beam(seat,u,0,0,u,.43,0,.16,0x64452e);
  box(seat,0,.46,0,2.03,.16,.58,0xb67c4b);box(seat,0,.55,0,2.007,.032,.57,0xe4bc82);
  for(const x of [89.4,90.4,91.7,92.9,94.2,111.3,112.1,113.2,121.2,122.2,123.5,124.7,126.6,128.2,129.2,132.4]){
    const c=tint(0x8d6c4c,0xb3c6d2,snowAt(x));
    beam(world,x,H(x)+.038,foot(x)-.91,x,H(x)+.038,foot(x)+.89,.068,c)
  }
  const crossing=z=>117+.42*sin(z*1.33)*smooth(0,4,abs(z+1))+.23*sin(z*.7);
  for(const [w,c,y] of [[2.4,0x857059,.011],[1.95,0x406f73,.023],[1.5,0x73b3b4,.032]]){
    ribbon(-13,12,.12,z=>{
      const a=crossing(z)-w*.5,b=a+w;
      return [[a,H(a)+y,z],[b,H(b)+y,z]]
    },c)
  }
  const rapids=group(world),foam=cuts(rapids,false);
  loop(132,i=>{
    const z=-10+18*rnd(3.6+i),x=crossing(z)+(rnd(65+i)-.5)*1.6;
    foam.tri(i%3?0xb1d8d3:0xf1fff3,[x,H(x)+.062,z],[x+.058,H(x+.058)+.064,z+.17],[x+.06,H(x+.06)+.064,z+.53]);
    if(i<41&&abs(z-foot(x))>1.41)granite(world,x,H(x),z,.43,.09+.29*rnd(i+16),.58,i,.26)
  });foam.end();animate(rapids,(_,t)=>{rapids.position.z=.21*sin(t*5.2)});
  for(let j=0;j<16;j++){
    const x=115.15+.24*j;
    box(world,x,H(x)+.047,foot(x),.229,.097,1.95,tint(0xb18458,0x825633,rnd(j)))
  }
  for(const [a,b] of [[68,72],[86.5,94.6],[111,139.55],[162,172]]){
    for(let x=a,i=0;x<b;x+=1.23,i++){
      const j=x*19;
      for(let layer=0;layer<3;layer++){
        const dz=layer*3.5+1.43+.93*rnd(j+layer),z=foot(x)-dz;
        if(abs(x-crossing(z))<1.31)continue;
        let offset=0;
        if(a===111){
          if(layer===2&&i===0)offset=-.68;
          if(layer===0&&i>=15&&i<=18)offset=[-.44,-.06,.28,.34][i-15];
          if(layer===1&&i===18)offset=-.51;
        }
        const tree=pine(x,z+offset,3.35+3.72*rnd(j+layer*7),j+layer,4.7+layer*1.69,snowAt(x+5));
        if(a===111&&(layer===0&&i>=16&&i<=18||layer===1&&i===19))tree.userData.sweep=.11
      }
      const xx=x+.11;
      if(abs(xx-117)>1.8)granite(world,xx,H(xx),foot(xx)-1.27,.47+.87*rnd(j+3),.3+.6*rnd(j+5),.88,j,snowAt(x+2));
    }
  }
  loop(132,j=>{
    const x=68.9+95*rnd(j+44.3),z=foot(x)+1.52+2.63*rnd(j*13);
    if(abs(x-crossing(z))<1.39)return;
    const sky=snowAt(x);
    if(rnd(j+3)<.38+sky*.58)granite(world,x,H(x),z,.25+.8*rnd(j+.3),.13+.52*rnd(j+3),.33+.65*rnd(j+7),j,sky);
    else tuft(world,x,z,.2+.52*rnd(j+.49),j)
  });
  for(const x of [69.7,72.8,85.8,89,94,108.8,113.1,120,125,129,136,141,156,161]){
    const z=foot(x)+4+.56*rnd(x);
    const height=x===72.8||x===141?1.07:.81+1.11*rnd(x+.45);
    pine(x,z,height,x*2,4.37)
  }
  for(const x of [85,96.6,109.2,125,137.6,154.4]){
    const z=foot(x)-1.72,wood=hinge(x,H(x)+.131,z,4.4);
    beam(wood,-.94,-.04,-.21,.82,.23,0,.109,0x654332);
    if(x===125){
      beam(wood,.09,.11,0,.337,.936,.335,.052,0x785139);
      beam(wood,.308,.851,.305,.608,.941,.329,.039,0x785139);
    }else beam(wood,.09,.11,0,.28,.62,.09,.052,0x785139);
    beam(wood,-.24,.058,-.12,-.42,.22,-.38,.035,0x85664c);
    if(x>118)beam(wood,-.89,.051,-.184,.76,.31,0,.062,0xf5f6f6);
    if(x===85||x===125||x===96.6){
      const jay=x===125?group(wood,.53,.94,.323):group(wood,.55,.298,.012);
      jay.scale.setScalar(1.66);alpineBird(jay,x)
    }
  }
  const spoor=cuts(world,false);
  for(let i=0;i<1450;i++){
    const x=68+rnd(i+24.19)*83,z=foot(x)+(rnd(i+.527)-.5)*1.51,h=H(x)+.058;
    if(x>115&&x<119)continue;
    const r=.012+.05*rnd(i+1.14),ink=tint(i%2?0xc09462:0xf3deac,0xc4d6e4,snowAt(x));
    spoor.tri(ink,[x,h,z],[x+r,H(x+r)+.058,z+.021],[x+r*.17,h+.002,z+.041])
  }
  spoor.end();
  function printStep(at,side){
    if(at<74||at>100)return;
    const x=walk(at)+.164;
    if(x<124.2||x>150.5)return;
    const z=foot(x)+(side?-.098:.098),h=H(x)+.057;
    const boot=group(world,x,h,z);
    boot.rotation.order='ZYX';
    boot.rotation.z=atan2(H(x+.1)-H(x-.1),.2);
    boot.rotation.y=-atan2(foot(x+.1)-foot(x-.1),.2);
    const color=tint(0xc7c7bd,0xb7c8d7,snowAt(x));
    cyl(boot,.044,0,0,.062,.071,.007,color,7).scale.x*=1.37;
    box(boot,-.092,.001,0,.064,.008,.098,color);
    animate(boot,(_,t)=>{
      const pressure=smooth(at,at+.095,t);
      boot.visible=pressure>.001;
      if(boot.visible)boot.scale.set(pressure,1,pressure)
    })
  }
  function flight(seed,left,scale,from,to,position,magpie=false){
    const g=group(world);alpineBird(g,seed,true,magpie);
    g.scale.set(left?-scale:scale,scale,scale);
    animate(g,(_,t)=>{
      g.visible=t>=from&&t<=to;
      if(!g.visible)return;
      const a=clamp((t-from)/(to-from));
      g.position.fromArray(position(a,t));g.rotation.z=.078*sin(t*3.4+seed)
    })
  }
  flight(4,false,1.54,34,42,(a,t)=>[63+31*a,1.44+1.42*sin(a*PI)+.18*cos(t*4),-.7-1.7*sin(a*PI)]);
  flight(9,true,1.55,54,61,(a,t)=>[113-26*a,2.15+.8*sin(a*PI)+.16*cos(t*4),-2.3+.9*cos(t)]);
  flight(3,true,1.87,104,124,(a,t)=>{
    const x=track(t)+13*(1-smooth(104,108,t))-20*smooth(120,124,t);
    return [x,H(x)+2.73+2.24*overhead(t)+.24*sin(t*2.84),mix(foot(x),airZ(x),overhead(t))+1.09+.62*cos(t*1.76)]
  });
  let snowGeo=new T.BufferGeometry(),flakes=[];
  loop(470,i=>flakes.push(118+43*rnd(i+.9),9.4*rnd(i+33.2),-8+13*rnd(i+412)));
  snowGeo.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  const snow=new T.Points(snowGeo,new T.PointsMaterial({color:0xf4faff,size:.032,transparent:true,opacity:.81,depthWrite:false}));
  world.add(snow);snow.frustumCulled=false;
  animate(snow,(_,t)=>{
    snow.visible=t>=68&&t<=117;if(!snow.visible)return;
    const points=snowGeo.attributes.position;
    loop(470,i=>{
      const x=flakes[3*i]+.35*sin(i+t*1.54);
      points.setXYZ(i,x,H(x)+(flakes[3*i+1]+180-t*(.59+.27*rnd(i+6)))%9.4,flakes[i*3+2])
    });points.needsUpdate=true
  });
  {
    const roadScale=x=>hypot(1,(lane(x+.23)-lane(x-.23))/.46);
    const edgeAt=(x,s)=>{
      const verge=lane(x)+s*1.78*roadScale(x);
      const circle=2.42+s*sqrt(max(.0002,4.63**2-max(x-64,0)**2));
      const apron=s<0?circle-1.37*bell(x,54,59,64,67):circle;
      return mix(verge,apron,smooth(52,s<0?58:61,x))
    };
    ribbon(-52,68.63,.121,x=>[[x,H(x)+.062,edgeAt(x,-1)],[x,H(x)+.062,edgeAt(x,1)]],0x606168);
    for(const s of [-1,1]){
      const f=x=>edgeAt(x,s);
      strip(-52,68.63,f,.49,.037,0x99816c,.121);
      strip(-52,68.63,f,.146,.051,0xc5ad87,.121);
      strip(-52,54.3,x=>f(x)-s*.153*roadScale(x),x=>.066*roadScale(x),.073,0xfff2d4,.113);
      const grit=cuts(world,false);
      loop(810,i=>{
        const x=-51.9+.147*i,u=i*6+s*.217,z=f(x)+s*(.062+.361*rnd(u)),h=H(x)+.053;
        const size=.015+.06*rnd(u+3);
        grit.tri(rnd(u+2)>.48?0x87725c:0xd1ba8d,[x,h,z],[x+size,h,z+.06],[x+size*1.9,h,z-.02])
      });grit.end()
    }
    for(let i=0;i<=3;i++){
      const x=58.3+i*2.43;
      ribbon(x+.02,x+.71,.092,a=>{
        const z=edgeAt(x,-1)+.32+(a-x)*2.81;
        return [[a-.032,H(a)+.077,z],[a+.032,H(a)+.077,z]]
      },0xe6dec3);
      if(i<3)box(world,x+1.37,H(x+1.37)+.153,edgeAt(x+1.37,-1)+.57,1.49,.18,.26,0xb5a899)
    }
    function rail(a,b,s,wood=false){
      const p=x=>[x,H(x),edgeAt(x,s)+s*.31],n=Math.ceil((b-a)/1.13);
      const h=wood?.81:s>0?.42:.59;
      let last=p(a);
      loop(n+1,i=>{
        const pt=p(mix(a,b,i/n)),[x,y,z]=pt;
        box(world,x,y+h*.48,z,.116,h*1.19,.133,wood?0x634230:0x624c42);
        if(i){
          const [u,v,w]=last;
          for(const dh of wood?[h,h*.46]:[h]){
            beam(world,u,v+dh,w,x,y+dh,z,wood?.077:.087,wood?0x865835:0x73685c,5);
            beam(world,u,v+dh+.058,w+.071,x,y+dh+.058,z+.071,.021,wood?0xb99166:0xb9bcad,4)
          }
        }
        if(!wood&&i%2===0)box(world,x,y+h+.045,z+.084,.077,.102,.047,'!#ffbd55');
        last=pt
      })
    }
    rail(17.1,22.3,-1);rail(25.8,32,-1);rail(37.8,42.1,1);rail(48.2,53.3,-1);rail(56.5,66,-1,true);
    function outcrop(x,z,w,h,d,s){
      const g=hinge(x,H(x)-.093,z,5.23,1.91),c=cuts(g);
      let q=s*82.4;const r=()=>rnd(q+=.821);
      const stone=tint(0x8a7870,0xb39479,r()),sky=tint(stone,0xf5d6a3,.63),
        dark=tint(stone,0x352e40,.63),rock=tint(stone,0x615956,.47);
      const topY=h*(.824+.166*r()),left=-w*(.18+.08*r()),right=w*(.19+.09*r());
      const a=[-.51*w,-.43,.45*d],b=[-.14*w,-.34,.93*d],e=[.32*w,-.35,.62*d],f=[w*.55,-.4,-.14*d];
      const u=[left-.1*w,topY*.73,.33*d],v=[left+.12*w,topY,.54*d],
        m=[right,topY*(.58+.33*r()),.46*d],n=[w*.38,topY*.41,.06*d],
        p=[left*.38,h,-.26*d],l=[-.45*w,-.34,-.45*d],j=[.39*w,-.33,-.61*d];
      c.quad(rock,a,b,v,u);c.quad(stone,b,e,m,v);c.quad(dark,e,f,n,m);c.tri(rock,n,m,p);
      c.tri(sky,u,v,p);c.tri(sky,v,m,p);c.quad(rock,a,u,p,l);
      c.quad(dark,j,p,n,f);c.tri(dark,p,l,j);
      const point=(f,t,z)=>{
        const k=v.map((a,i)=>mix(a,m[i],f)),o=b.map((a,i)=>mix(a,e[i],f));
        return [mix(o[0],k[0],t),mix(o[1],k[1],t),mix(o[2],k[2],t)+z*d]
      };
      loop(4,i=>{
        const t=.14+i*.17,shift=.072*r(),len=.47+.52*r();
        c.tri(i%2===0?rock:sky,point(.01,t,.057),point(len,t+shift,.061),point(.03,t+.021,.058))
      });
      c.tri(rock,point(.51,.98,.065),point(.61,.76,.087),point(.53,.46,.089));
      c.tri(dark,point(.51,.98,.065),point(.56,.84,.091),point(.53,.46,.089));c.end()
    }
    for(const [x,z,n,h] of [[-3,-6,4,4.5],[17.4,-7,6,5.7],[25.1,-10,7,6.1],[41,-7.4,5,4.35],[48.2,-10.2,5,5.3]]){
      loop(n,i=>{
        const u=x+1.39*i,s=u*3.7,z0=z+.89*sin(i*1.63);
        const height=h*(.53+.47*sin(PI*(i+.47)/n))*(.71+.36*rnd(s));
        outcrop(u,z0,2.8+1.1*rnd(s+3),height,1.43,s);
        outcrop(u-.37,z0+1.37,2.2,height*(.34+.29*rnd(s+1)),1.06,s+22);
        if(i%2===1)pine(u+.15,z0-1.29,height+1.42,s+9,6.74)
      })
    }
    function brush(x,z,h,s,lead=3.65){
      const g=hinge(x,H(x)-.046,z,lead,1.25),c=cuts(g,false);
      const base=tint(0x497947,0x979e39,rnd(s));
      loop(13,i=>{
        const a=s*99.5+i*2.5,dx=(rnd(a)-.5)*h*1.57,dz=(rnd(a+1)-.5)*h*.67;
        const toe=[dx*.29,0,dz*.38],tip=[dx,h*(.48+.61*rnd(a+2)),dz],
         fold=[dx*.78,tip[1]*.64,dz+.071],left=[fold[0]-.116*h,fold[1]-.039,h*.04+dz],
         right=[fold[0]+.116*h,fold[1]+.021,dz];
        c.tri(0x50562b,toe,fold,left);c.tri(base,toe,right,fold);
        c.tri(tint(base,0xeaf58b,.28),tip,left,fold);c.tri(base,tip,fold,right)
      });c.end()
    }
    const width=x=>3.77+.44*sin(1.17*x)+.32*cos(.61*x);
    const riverEdge=x=>edgeAt(x,-1)-.91-.28*cos(1.52*x)-7*(1-bell(x,-3.5,2,15.2,19.8));
    const water=(x,f,d=.044)=>[x,H(x)+d,riverEdge(x)-f*width(x)];
    const river=cuts(world,false);
    loop(8,j=>{
      const row=(x,k)=>water(x,(k+(k>0&&k<8?.102*sin(2.8*x+k):0))/8);
      let a=row(-3.5,j),b=row(-3.5,j+1);
      loop(96,i=>{
        const x=-3.5+.242*i,u=row(x+.242,j),v=row(x+.242,j+1);
        const ink=tint(j===0||j===7?0x506663:0x357378,0xb3cec4,.11+.32*rnd(i+34*j));
        river.tri(ink,a,b,u);river.tri(tint(ink,0x9ebac0,.21),u,v,b);a=u;b=v
      })
    });river.end();
    const froth=cuts(world,false),eddies=[];
    loop(119,i=>{
      const a=i*9.75,x=.81+15.39*rnd(a),f=.044+.91*rnd(a+2),w=.13+.51*rnd(a+1);
      const [u,y,z]=water(x,f,.077);
      froth.tri(i%2?0xd0f0e9:0x9ed9d7,[u,y,z],[u+w,H(u+w)+.081,z+.067],[u+w*.42,H(u+w*.42)+.084,z+.102]);
      eddies.push([x,f,rnd(a+19),w]);
    });
    const crests=froth.end(),buffer=crests.geometry.attributes.position;
    animate(crests,(_,t)=>{
      if(t>12&&t<144)return;
      eddies.forEach(([x,f,phase,w],i)=>{
        const q=(phase+t*(.72+.47*w))%1,u=x+.64-q*1.28,y=H(u)+.076,
          z=riverEdge(u)-f*width(u),r=sin(q*PI),span=w*r,idx=i*3;
        buffer.setXYZ(idx,u,y,z);
        buffer.setXYZ(idx+1,u+span,H(u+span)+.105*r+.071,z+.048*r);
        buffer.setXYZ(idx+2,u+span*.38,H(u+span*.38)+.094,z+.133*r)
      });buffer.needsUpdate=true
    });
    loop(43,i=>{
      const x=-.5+.427*i,z=riverEdge(x)-width(x)*(i%3===0?.048:.11+.87*rnd(i+3));
      const size=.22+.82*rnd(i*4+8),g=hinge(x,H(x),z,4.2,1.02);
      granite(g,0,0,0,size*1.26,size*.44,size,i+47);
      if(i%2===0)granite(g,.57*size,0,size*.45,.43*size,size*.21,size*.5,i+51)
    });
    loop(20,i=>{
      const x=-.8+.92*i,z=riverEdge(x)-width(x)-.31;
      if(i%3!==1)pine(x,z-.54,2.43+2.41*rnd(i+12.4),39+i,6.25);
      brush(x,z,.53+1.05*rnd(i+13),i+7,4.66);
      if(i%2===1)brush(x,riverEdge(x)+.21,.32+.48*rnd(i+3),i*5.6)
    });
    for(let i=0;i<46;i++){
      const x=17.96+i*1.079,z=edgeAt(x,-1)-.89-2.89*rnd(i*7+.6);
      if(i%5!==1)pine(x,z-(i===45?.90:0),1.76+3.7*rnd(i+31),i+71,4.63);
      if(i%3!==0)brush(x,edgeAt(x,-1)-.62-.47*rnd(i*2),.46+.68*rnd(i),i+37,i===32?4.45:3.65)
    }
    for(const x of [-3.24,-1.7,.5,15.6,16.2,21.32,34.87,44.3,53.11,56.7,63.88,66.48,67.75])
      pine(x,edgeAt(x,-1)-(x>65?3.84:x===44.3?3.38:x===53.11?2.25:1.48),3.52+2.41*rnd(x),x+166,5.1);
    for(let i=0;i<90;i++){
      const x=-3.73+i*.753,z=edgeAt(x,1)+.66+1.32*rnd(i+3.71);
      const g=hinge(x,H(x),z,3.14,1.64);
      const size=.26+.43*rnd(x+1.5);
      tuft(g,.17,-.14,size*.67,i*2+31,i%7===1);
      if(i%3===0)granite(g,-.31,0,.11,size*1.52,size*.92,size*1.29,i+4);
      if(i%3===2)brush(x,z+.83,.41+.68*rnd(x+4),i+65)
    }
    const car=makeSUV(world),rate=48,odometer=new Float64Array(duration*rate+1);
    let last=inside(0);
    for(let j=1;j<odometer.length;j++){
      const pos=inside(j/rate);
      odometer[j]=odometer[j-1]+hypot(pos[0]-last[0],H(pos[0])-H(last[0]),pos[1]-last[1]);last=pos
    }
    const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),matrix=new T.Matrix4();
    animate(car.root,(_,t)=>{
      const [x,z]=inside(t),a=inside(t-.044),b=inside(t+.044);
      let dx=b[0]-a[0],dz=b[1]-a[1];if(hypot(dx,dz)<.000001){dx=t<131?1:-1;dz=0}
      const slope=(H(x+.54)-H(x-.54))/1.08;
      X.set(dx,dx*slope,dz).normalize();Y.set(-slope,1,0).normalize();Z.crossVectors(X,Y);
      car.root.position.set(x,H(x)+.068,z);
      car.root.quaternion.setFromRotationMatrix(matrix.makeBasis(X,Y,Z));
      const u=clamp(t/duration)*duration*rate,j=min(odometer.length-2,Math.floor(u));
      const door=bell(t,27,27.97,29.11,30.07)+bell(t,125,125.97,127.33,127.79);
      car.update(mix(odometer[j],odometer[j+1],u-j),door,bell(t,145,161,172,175),1-smooth(.025,.177,parking(t)))
    })
  }
  const riverZ=curve([[-55,-12],[-44,-10],[-38,-2.1],[-31,-6.9],[-21,-4.2],[-15,-10.9],[-10,-6.9],[-5,-3.6],[0,-4.4]]);
  function riverWidth(x){return (2.04+.37*cos(.56*x))*(1+.28*abs(riverZ(x+.4)-riverZ(x-.4)))}
  for(const [level,w,ink] of [[.014,1.48,0x898442],[.023,1.22,0x705746],[.034,1,0x34647a],[.043,.76,0x5e99a3],[.052,.49,0xdbaf7b]]){
    strip(-55,0,riverZ,x=>w*riverWidth(x),level,ink)
  }
  const gild=group(world),darts=cuts(gild,false);
  loop(185,i=>{
    const x=-49+rnd(5.3+i)*43,z=riverZ(x)+.99*(rnd(i*7.421)-.5);
    const y=H(x)+.066+rnd(i+5)*.033;
    darts.tri(i%3?0xf5c771:0xffedd4,[x-.27,y,z],[x+.21,y,z+.04],[x+.22,y,z+.072])
  });
  darts.end();animate(gild,(_,t)=>{gild.position.x=.12*sin(t*1.6);gild.position.z=.078*cos(t*1.9)});
  for(let j=0;j<24;j++){
    const x=-52+2*j;
    const clump=hinge(x,H(x)+.004,riverZ(x)-1.2,6,1.31);
    for(let i=0;i<4;i++)tuft(clump,.28*i,-.3*rnd(i+j),.42+.41*rnd(i+j*3),i+3*j,false);
    const field=cuts(world,false);
    loop(286,i=>{
      const s=i*5.8+j*667,u=x+rnd(s+.8)*2,z=-13+rnd(s+3.8)*22,h=.09+.18*rnd(s+5.4),y=H(u);
      if(abs(z-lane(u))<2.33||abs(z-riverZ(u))<riverWidth(u)*.63)return;
      const grass=[0xd69837,0xf6c357,0x987835,0xffde86,0x9c912e,0x8a822d];
      const lx=.075*cos(s);
      field.tri(grass[i%6],[u,y,z],[u+.055,y,z],[u+lx,y+h,z-.02]);
      field.tri(grass[(i+1)%6],[u+.017,y,z],[u+.087,y,z],[u+lx+.097,y+.59*h,z+.02]);
      if(i%4===2)field.tri(0xffcd69,[u+lx,y+h*.73,z],[u+lx+.047,y+h,z],[u+lx+.028,y+h+.084,z]);
    });field.end()
  }
  loop(90,i=>{
    const x=-49+42*rnd(i*1.4),z=lane(x)+(i%3===0?2.47+.34*rnd(i):-(2.28+2.94*rnd(i+67)));
    if(abs(z-riverZ(x))<1.35)return;
    tuft(world,x,z,.22+.45*rnd(i*1.71),i*1.33,i%3!==0)
  });
  for(let x=-46;x<=-4;x+=1.4){
    if(x<-39||x>-14)pine(x,riverZ(x)-2.8,1.6+3.14*rnd(x+7.61),x*3,6.8,0)
  }
  for(const [x,z,h] of [[-41,-1,5.2],[-40,0,3.8],[-36,-8,3.6],[-33,-10,2.4],[-19,-8.1,2.8],[-15,-6.7,4.6],[-9,-4,5.6],[-6,-3,4.1],[-4,-2.4,5.8]])
    pine(x,z,h,x*2.9,4.8,0);
  for(let j=0;j<6;j++){
    const x=-13.7-j*1.75,z=lane(x)-2.37,h=H(x);
    const rack=hinge(x,h,z,3.32,1.25);
    for(const sign of [-1,1])beam(rack,0,0,.35*sign,.05,.84,-.35*sign,.058,0x77412a);
    beam(rack,-.86,.486,.02,.93,.51,lane(x+.93)-lane(x),.063,0x985836)
  }
  function deer(x,z,kind,seed,scale,left,when){
    const stand=tab(x,H(x)+.022,z,when,1.56),body=group(stand);
    body.scale.set(left?-scale:scale,scale,scale);elk(body,kind,seed)
  }
  deer(-6.6,-.29,'buck',1,.91,false,154.8);
  deer(-21.8,-1.3,'doe',8,.83,true,160.2);
  deer(-25.11,-2.62,'doe',12,.74,false,162);
  deer(-28.72,-.97,'buck',6,.87,true,164.4);
  deer(-32.95,-1.9,'doe',4,.82,false,165.3);
  deer(-30.64,-3.4,'fawn',9,.79,true,166);
  deer(-35.59,-.38,'doe',15,.85,false,166.9);
  flight(23,false,1.62,155,160,(a,t)=>[-17.7+18.9*a,H(-9)+.4+2.65*a+.12*sin(3.5*t),-.6-1.86*a],true);
  flight(24,false,1.48,155.34,160.35,(a,t)=>[-19+19.1*a,H(-9)+.37+2.36*a+.15*sin(3.5*t+1),-.2-1.18*a],true);
  loop(61,i=>{
    const x=-45+40*rnd(i+11.51),z=riverZ(x)-riverWidth(x)*.61-.32-.78*rnd(i+1);
    const t=hinge(x,H(x),z,4,1.3);
    tuft(t,0,0,.42+.63*rnd(i+1.45),i*x,true);
    tuft(t,.31,.14,.59*rnd(i+42)+.22,i*.556)
  });
  return {duration,chapters,route,camera,printStep}
};
