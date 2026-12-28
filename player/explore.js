'use strict';
(() => {
  const script=document.currentScript,folder=new URL('.',script.src),files=script.dataset.files.split(' ');
  const el=id=>document.getElementById('walk-'+id);
  const film=document.getElementById('film'),dialog=document.getElementById('theatre');
  const screen=el('stage'),play=el('play'),scrub=el('scrub'),speed=el('speed'),sound=el('sound');
  const close=el('close'),notice=el('notice'),expand=el('expand'),replay=el('replay');
  const min=Math.min,max=Math.max;
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  let session=null,load=null;
  const ext=window.PaperWalks={};
  const add=src=>new Promise((ok,fail)=>{
    const ref=new URL(src,folder);
    ref.searchParams.set('v',script.dataset.rev);
    const tag=document.createElement('script');
    tag.onload=ok;tag.onerror=fail;tag.src=ref.href;
    document.head.append(tag);
  });
  async function assets(){
    const images={};
    const source=JSON.parse(el('patterns').textContent);
    await Promise.all([!window.THREE&&add('three.min.js'),...files.map(add),
      ...Object.keys(source).map(async name=>{
        const a=images[name]=new Image();
        a.src='data:image/svg+xml;base64,'+source[name];
        await a.decode();
      })]);
    return {images};
  }
  // Local Foley: filtered air for steam, paper, river wash and passing tyres.
  function ambience(key){
    const A=window.AudioContext||window.webkitAudioContext;
    if(!A)return null;
    const ctx=new A(),master=ctx.createGain(),buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    master.gain.value=0;master.connect(ctx.destination);
    const samples=buf.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    function air(freq,sharp,pan){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      src.buffer=buf;src.loop=true;gain.gain.value=0;
      filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=sharp;
      const field=ctx.createStereoPanner?.();
      src.connect(filter);filter.connect(gain);
      if(field){field.pan.value=pan;gain.connect(field);field.connect(master)}else gain.connect(master);
      src.start(0,Math.random()*2);
      return (v,f=freq,p=pan)=>{
        const n=ctx.currentTime;
        gain.gain.setTargetAtTime(v,n,.047);filter.frequency.setTargetAtTime(f,n,.08);
        if(field)field.pan.setTargetAtTime(p,n,.1)
      };
    }
    const wind=air(470,.82,-.48),low=air(126,1.65,.31),high=air(1660,.72,.73),heel=air(285,.65,0);
    const call=key==='rocky'?air(3160,51,-.4):null;
    let step=0,fold=-1;
    const wave=u=>.5+.5*Math.sin(u),pulse=u=>Math.exp(-u*u);
    function set(active,muted){
      master.gain.setTargetAtTime(active&&!muted?max(0,film.volume)*.56:0,ctx.currentTime,.035);
      if(active&&ctx.state==='suspended')ctx.resume().catch(()=>{});
    }
    function draw(t,story){
      const p=story.route(t),a=story.route(max(t-.15,0)),v=min(1,Math.hypot(p.x-a.x,p.z-a.z)*6);
      const ride=p.pose==='ride'||p.pose==='pov';
      const beat=story.footstep;
      if(key==='orlando'){
        const steam=pulse((t-6.05)/2.16),foam=.22*pulse((t-56)/1.5)*wave(t*32);
        wind(.058,397+91*Math.sin(t*.73));low(.087+.18*steam,129);
        high(.013+foam+.145*steam*(.25+.75*wave(5.3*t)),1560+400*wave(t*2),Math.tanh(7-t)*.63)
      }else if(key==='river'){
        wind(.096+.06*wave(t*2.48),597+264*wave(t*3.19));
        low(.074+.26*pulse((t-36)/2.2)+(ride?.135:0),108+12*wave(t));
        high(.025+.036*wave(t*4.92)+(ride?.026:0),1260+610*wave(t*1.68))
      }else if(key==='hollywood'){
        const rush=pulse((t-86.62)/1.57),falls=pulse((t-50)/2.4),tunnel=pulse((t-75)/8);
        const jaws=pulse((t-69)/.8)+pulse((t-76.3)/1.3)+pulse((t-80.45)/1.15);
        const jets=pulse((t-54.6)/.63)+pulse((t-57.9)/.76);
        wind(.06+.09*ride+.24*falls+.32*rush,536-274*tunnel+256*rush);
        low(.12+.24*tunnel+.26*rush+.45*jaws*wave(t*40),94+41*wave(t*1.54)+92*jaws);
        high(.012+.039*ride+.22*rush+.14*falls+.093*jets,1310+487*wave(t*2),.6*Math.sin(.63*t)+.36*jets*Math.sign(56-t))
      }else if(key==='disney'){
        const burst=story.fireworks.reduce((s,b)=>s+pulse((t-b-.22)/.156),0);
        const wheels=pulse((t-story.coasterPeak)/2.68);
        wind(.079+.05*wave(t*1.7)+.11*wheels,395+152*wave(t*2));
        low(.088+.12*ride+.46*burst+.15*wheels,136+39*wave(3*t)-68*burst);
        high(.02+.056*ride*wave(t*4)+.13*burst+.05*wheels,1170+461*wave(t*.84),.3*Math.sin(t))
      }else if(key==='rocky'){
        const water=pulse((t-4)/4)+pulse((t-72)/3.5)+.73*pulse((t-149)/4)+.45*pulse((t-175)/8);
        const motor=ride&&t<109||t>127.6?min(1,v):0;
        const ice=pulse((t-97)/17),valley=pulse((t-171)/11);
        wind(.05+.049*wave(t*.83)+.061*ice,390+117*wave(.49*t),.43*Math.sin(t*.37));
        low(.043+.26*motor,91+28*motor+9*wave(1.32*t));
        high(.008+.092*water*(.87+.18*wave(t*12))+.016*valley,1230+430*wave(2*t),-.59+.2*Math.sin(t));
        const bird=[36,41,51,57,76,105,118,156].reduce((s,b)=>s+pulse((t-b)/1.24),0);
        const note=(t*2.94)%1;
        call(.37*bird*(pulse((note-.19)/.142)+.67*pulse((note-.54)/.1)),
          3140+678*Math.sin(note*6.2)+317*wave(17*t),.7*Math.sin(1.72*t));
      }else{
        const cars=.13+.75*pulse((t-31)/4.5)+.8*pulse((t-51)/4.1)+.45*pulse((t-136)/6);
        const pass=((t/2.8)%1)*2-1;
        wind(.047+.16*cars*pulse(pass*2.6),468-128*pass,.83*pass);
        low(.117+.26*cars,150-52*pass);
        high(.012+.058*cars*wave(t*2.58)+.097*pulse((t-92)/4.4)*wave(4*t),1330-467*pass)
      }
      if(Math.floor(beat)!==step){
        step=Math.floor(beat);heel(ride?0:.283*v,step%2?301:256);
      }else heel(0);
      const now=story.cuts.reduce((i,x,j)=>t>=x?j:i,-1);
      if(now!==fold){
        fold=now;
        if(now<0||t-story.cuts[now]>.14)return;
        const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),n=ctx.currentTime;
        s.buffer=buf;s.connect(f);f.connect(g);g.connect(master);f.type='bandpass';
        f.frequency.setValueAtTime(870,n);f.frequency.exponentialRampToValueAtTime(3220,n+.26);
        g.gain.value=0;g.gain.linearRampToValueAtTime(.07,n+.079);g.gain.exponentialRampToValueAtTime(.0001,n+.37);
        s.start(n,.52,.4)
      }
    }
    return {set,draw,dispose:()=>ctx.close().catch(()=>{})};
  }
  function paint(s){
    const story=s.stage.story,t=s.t,duration=story.duration;
    s.stage.draw(t);s.sound?.draw(t,story);
    el('timer').textContent=time(t)+' / '+time(duration);
    el('chapter').textContent=story.chapters.filter(c=>c[0]<=t).at(-1)[1];
    scrub.value=t;scrub.setAttribute('aria-valuetext',time(t)+' of '+time(duration));
    replay.hidden=t<duration;
  }
  function frame(s,ms){
    if(session!==s||!s.playing)return;
    s.t=min(s.stage.story.duration,s.t+min(.12,max(0,(ms-s.last)/1000))*s.speed);
    s.last=ms;paint(s);
    if(s.t>=s.stage.story.duration)return run(s,false);
    s.raf=requestAnimationFrame(next=>frame(s,next));
  }
  function run(s,on){
    if(!s?.stage)return;
    cancelAnimationFrame(s.raf);
    if(on&&s.t>=s.stage.story.duration)s.t=0;
    s.last=performance.now();s.playing=on;
    s.sound?.set(on,s.muted);play.textContent=on?'Pause':s.t===s.stage.story.duration?'Replay':'Play';
    if(on)s.raf=requestAnimationFrame(ms=>frame(s,ms));
  }
  function jump(t){
    const s=session;if(!s?.stage)return;
    s.t=max(0,min(t,s.stage.story.duration));s.last=performance.now();paint(s);
    if(s.t===s.stage.story.duration||!s.playing)run(s,false);
  }
  function volume(){
    const s=session;
    if(!s)return;
    sound.hidden=!s.sound;sound.textContent=s.muted?'Sound off':'Sound on';
    sound.setAttribute('aria-label',s.muted?'Unmute ambient sound':'Mute ambient sound');
    s.sound?.set(s.playing,s.muted);
  }
  function exit(){
    const s=session;if(!s)return;
    if(document.fullscreenElement===el('box'))document.exitFullscreen().catch(()=>{});
    session=null;cancelAnimationFrame(s.raf);
    s.sound?.dispose();s.stage?.dispose();screen.replaceChildren();
    if(dialog.open)dialog.close();
    s.opener.focus({preventScroll:true});
    if(s.resume)film.play().catch(()=>{});
  }
  const toggle=()=>run(session,!session?.playing);
  function error(s,message){
    if(s!==session)return;
    run(s,false);notice.hidden=false;notice.textContent=message;
  }
  async function open(key,title,button){
    if(session)return;
    const s=session={key,opener:button,resume:!film.paused&&!film.ended,muted:film.muted,
        playing:false,speed:1,t:0,raf:0};
    film.pause();
    notice.hidden=false;notice.textContent='Unfolding the paper…';replay.hidden=true;
    el('title').textContent=title;el('chapter').textContent='';el('timer').textContent='';
    scrub.value=0;play.textContent='Play';el('marks').replaceChildren();speed.textContent='1×';
    try{s.sound=ambience(key)}catch{}
    volume();dialog.showModal();
    try{
      if(!load)load=assets().catch(e=>{load=null;throw e});
      const art=await load;
      if(s!==session)return;
      const canvas=document.createElement('canvas');screen.append(canvas);
      canvas.setAttribute('aria-label',title+' animated paper walk');
      canvas.addEventListener('webglcontextlost',()=>error(s,'The graphics context was lost. Close this walk and reopen it.'));
      s.stage=ext.stage(canvas,key,art);
      const {story}=s.stage;
      scrub.max=story.duration;
      for(const [t,name] of story.chapters.slice(1)){
        const mark=document.createElement('span');mark.style.left=(t*100/story.duration)+'%';
        mark.title=name;el('marks').append(mark);
      }
      paint(s);notice.hidden=true;run(s,true);
    }catch(e){
      console.error(e);error(s,'This walk needs WebGL and its local player files. You can still watch the film.')
    }
  }
  screen.onclick=toggle;play.onclick=toggle;replay.onclick=toggle;
  speed.onclick=()=>{
    const s=session;if(!s)return;s.speed=s.speed===1?.5:s.speed===.5?1.5:1;
    speed.textContent=s.speed+'×'
  };
  sound.onclick=()=>{if(session){session.muted=!session.muted;volume()}};
  scrub.oninput=()=>jump(+scrub.value);
  scrub.onpointerdown=()=>{if(session){session.drag=session.playing;run(session,false)}};
  function release(){
    if(session?.drag){session.drag=false;if(session.t<session.stage.story.duration)run(session,true)}
  }
  window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
  close.onclick=exit;dialog.oncancel=e=>{e.preventDefault();exit()};
  dialog.onclose=()=>{if(!dialog.open)exit()};
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)exit()
  });
  dialog.addEventListener('keydown',e=>{
    if(!session||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key===' '){e.preventDefault();toggle()}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();jump(session.t+(e.key==='ArrowLeft'?-3:3))
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)run(session,false)});
  window.addEventListener('resize',()=>{if(session?.stage&&!session.playing)paint(session)});
  expand.hidden=!document.fullscreenEnabled;
  expand.onclick=()=>{(document.fullscreenElement?document.exitFullscreen():el('box').requestFullscreen()).catch(()=>{})};
  film.addEventListener('play',()=>{if(session)film.pause()});
  const cities={orlando:'Orlando',disney:'Orlando',hollywood:'Los Angeles',river:'San Antonio',vegas:'Las Vegas',rocky:'Rocky Mountains'};
  function postcard(key,title){
    const card=[...document.querySelectorAll('.rack')].find(a=>a.querySelector('img').alt===cities[key]);
    if(!card)return;
    const badge=document.createElement('button');badge.className='walk-badge';
    badge.setAttribute('aria-label','Explore '+title+(key==='rocky'?'':' in '+cities[key]));
    badge.setAttribute('aria-haspopup','dialog');badge.dataset.tour=key;
    badge.textContent='▶  '+(key==='disney'||key==='orlando'||key==='hollywood'?title:'Explore');
    badge.onclick=()=>open(key,title,badge);card.append(badge);
  }
  for(const btn of document.querySelectorAll('.walk-link')){
    const key=btn.dataset.walk,title=btn.querySelector('strong').textContent;
    btn.onclick=()=>open(key,title,btn);postcard(key,title);
  }
  // Only this summer postcard opens the trail, including on the undated site.
  postcard('rocky','Rocky Mountain National Park');
})();
