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
  // Each walk gets just one local audio asset. Native media playback keeps
  // the pitch steady at all three speeds and works from file: as well as Pages.
  function soundtrack(s){
    const a=new Audio();
    const src=new URL(s.key+'.m4a',folder);
    src.searchParams.set('v',script.dataset.rev);
    a.preload='auto';
    a.preservesPitch=true;
    a.volume=film.volume;
    a.muted=s.muted;
    a.src=src.href;
    let available=true,stamp=0,requested=false,holdUntil=0;
    let pending=null,local=null;
    function failed(){
      if(session!==s)return;
      available=false;a.pause();
      sound.textContent='No audio';sound.disabled=true;
      sound.setAttribute('aria-label','Soundtrack unavailable');
    }
    a.onerror=failed;
    // Acquire playback permission in the opening click, before loading WebGL.
    a.play().catch(()=>{});a.pause();
    // Some static hosts ignore Range requests and report [0,0] as the
    // seekable interval. Only on a jump there, cache this walk in memory.
    async function cacheForSeek(){
      pending=new AbortController();
      stamp++;requested=false;a.pause();
      try{
        const response=await fetch(src,{signal:pending.signal});
        if(!response.ok)throw Error('Audio unavailable');
        const blob=await response.blob();
        if(session!==s)return;
        pending=null;
        local=URL.createObjectURL(blob);
        a.src=local;
        a.playbackRate=s.speed;
        if(s.playing)set(true,s.muted);
        else seek(s.t)
      }catch(e){
        pending=null;
        if(e.name!=='AbortError')failed();
      }
    }
    function seek(t){
      if(!available||pending)return;
      // Do not advance the drawing during a cold audio start or a real seek.
      // A failed/slow connection still has a bounded silent fallback.
      holdUntil=performance.now()+((a.readyState<2||Math.abs(t-a.currentTime)>.05)?8000:350);
      const seekable=a.seekable;
      if(!local && src.protocol.startsWith('http') && a.readyState>=1 && t>.05 &&
          (!seekable.length||seekable.end(seekable.length-1)<t-.04)){
        cacheForSeek();return
      }
      a.currentTime=t;
    }
    function set(on,muted){
      a.muted=muted;
      if(!available||pending)return;
      if(!on){
        stamp++;requested=false;a.pause();return;
      }
      if(requested&&!a.paused)return;
      const id=++stamp;
      requested=true;
      a.playbackRate=s.speed;
      seek(s.t);
      if(pending)return;
      a.play().catch(e=>{
        if(id!==stamp||session!==s)return;
        requested=false;
        if(e.name==='NotAllowedError'){
          s.muted=true;
          sound.textContent='Sound off';sound.setAttribute('aria-label','Unmute music and effects');
        }else if(e.name!=='AbortError')failed()
      });
    }
    return {set,seek,
      speed(){a.playbackRate=s.speed},
      time(t){
        if(pending)return performance.now()<holdUntil?s.t:t;
        if(!available||!requested)return t;
        if(a.ended)return s.stage.story.duration;
        // Hold the chosen frame during a seek. If a network request stalls,
        // let the illustration continue, then rejoin at the current chapter.
        if(a.seeking||a.readyState<2||a.paused){
          if(performance.now()<holdUntil)return s.t;
          return t;
        }
        const at=a.currentTime;
        if(Math.abs(at-t)>.36){seek(t);return t}
        return Math.max(s.t,at)
      },
      dispose(){
        stamp++;pending?.abort();a.onerror=null;a.pause();a.removeAttribute('src');a.load();
        if(local)URL.revokeObjectURL(local)
      }
    }
  }
  function paint(s){
    const story=s.stage.story,t=s.t,duration=story.duration;
    s.stage.draw(t);
    el('timer').textContent=time(t)+' / '+time(duration);
    el('chapter').textContent=story.chapters.filter(c=>c[0]<=t).at(-1)[1];
    scrub.value=t;scrub.setAttribute('aria-valuetext',time(t)+' of '+time(duration));
    replay.hidden=t<duration;
  }
  function frame(s,ms){
    if(session!==s||!s.playing)return;
    const next=s.t+min(.12,max(0,(ms-s.last)*.001))*s.speed;
    const frameTime=min(s.stage.story.duration,s.sound?.time(next)??next);
    s.last=ms;
    // The current frame is already on screen while the audio buffers.
    if(frameTime!==s.t){s.t=frameTime;paint(s)}
    if(s.t>=s.stage.story.duration)return run(s,false);
    s.raf=requestAnimationFrame(next=>frame(s,next));
  }
  function run(s,on){
    if(!s?.stage)return;
    cancelAnimationFrame(s.raf);
    if(on&&s.t>=s.stage.story.duration){s.t=0;paint(s)}
    s.last=performance.now();s.playing=on;
    s.sound?.set(on,s.muted);play.textContent=on?'Pause':s.t===s.stage.story.duration?'Replay':'Play';
    if(on)s.raf=requestAnimationFrame(ms=>frame(s,ms));
  }
  function jump(t){
    const s=session;if(!s?.stage)return;
    s.t=max(0,min(t,s.stage.story.duration));s.last=performance.now();s.sound?.seek(s.t);paint(s);
    if(s.t===s.stage.story.duration||!s.playing)run(s,false);
  }
  function volume(){
    const s=session;
    if(!s)return;
    sound.hidden=!s.sound;sound.textContent=s.muted?'Sound off':'Sound on';
    sound.setAttribute('aria-label',s.muted?'Unmute music and effects':'Mute music and effects');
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
    try{sound.disabled=false;s.sound=soundtrack(s)}catch{}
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
    s.sound?.speed();speed.textContent=s.speed+'×'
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
  // One schedule drives the cards and on-film buttons, including direct seeks.
  // Route names are labels, not stops. Only the summer mountain stop gets a trail.
  const hints=el('hints'),walks=new Map();
  for(const btn of document.querySelectorAll('.walk-link')){
    const key=btn.dataset.walk;
    const title=key==='rocky'?'Rocky Mountain National Park':btn.querySelector('strong').textContent;
    btn.onclick=()=>open(key,title,btn);postcard(key,title);
    const stop=data.findIndex((s,i)=>s.n && s.c===cities[key] &&
      (key!=='rocky'||(i>=routes.summer[0] && i<=routes.summer[1])));
    if(stop<0)continue;
    const hint=document.createElement('button'),label=document.createElement('span');
    hint.type='button';hint.className='walk-hint';hint.dataset.hint=key;
    hint.style.setProperty('--ink',getComputedStyle(btn).getPropertyValue('--ink'));
    hint.setAttribute('aria-haspopup','dialog');
    hint.setAttribute('aria-label','Explore '+title+(key==='rocky'?'':' in '+cities[key]));
    label.textContent=title;
    hint.append(btn.querySelector('.stamp').cloneNode(true),btn.querySelector('.launch').cloneNode(true),label);
    hint.onclick=()=>open(key,title,hint);
    if(!walks.has(stop))walks.set(stop,{start:data[stop].land,end:data[stop+1].t,buttons:[]});
    walks.get(stop).buttons.push(hint);
  }
  let active;
  function showHints(t){
    let now;
    for(const entry of walks.values())if(entry.start<=t && t<entry.end){now=entry;break}
    if(active===now)return;
    active=now;
    hints.hidden=!now;
    hints.replaceChildren(...(now?.buttons||[]));
    if(now)hints.dataset.place=now.buttons[0].dataset.hint;
  }
  // Keep the hints on the actual frame being displayed. timeupdate alone
  // can arrive a quarter of a second after an edit or the end of a map.
  film.addEventListener('seeking',()=>showHints(-1));
  film.addEventListener('emptied',()=>showHints(-1));
  film.addEventListener('seeked',()=>showHints(film.currentTime));
  if(film.requestVideoFrameCallback){
    function nextFrame(ms,info){
      if(!film.seeking)showHints(info.mediaTime);
      film.requestVideoFrameCallback(nextFrame);
    }
    film.requestVideoFrameCallback(nextFrame);
  }else film.addEventListener('timeupdate',()=>{if(!film.seeking)showHints(film.currentTime)});
  if(film.readyState>=2)showHints(film.currentTime);
})();
