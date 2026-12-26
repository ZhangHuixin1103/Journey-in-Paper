'use strict';
function paperPlayer(video,edition,select){
  const note=video.parentElement.querySelector('.player-note');
  const native=video.canPlayType('application/vnd.apple.mpegurl');
  const MSE=window.Hls && Hls.isSupported();
  let engine=null,waiting=null,generation=0;
  const url=mode=>'film/'+(edition==='main'?'feature':edition)+(mode==='auto'?'':'-'+mode)+'.m3u8';
  function problem(message,retry){
    note.textContent=message;
    if(retry){
      const button=document.createElement('button');
      button.textContent='Retry';
      button.onclick=()=>connect(select?select.value:'720',true);
      note.append(button);
    }
    note.hidden=false;
  }
  const clock=()=>waiting===null?video.currentTime:waiting;
  function jump(){
    if(waiting===null||video.readyState<1||!Number.isFinite(video.duration))return;
    const t=waiting;
    video.currentTime=Math.min(t,video.duration);
    waiting=null;
  }
  function play(){
    video.play().catch(e=>{
      if(e.name==='NotAllowedError')problem('Press play to start the film.',false);
    });
  }
  const seek=t=>{
    waiting=t;
    jump();
    if(waiting!==null&&engine)engine.startLoad(t);
    play();
  };
  video.addEventListener('loadedmetadata',jump);
  video.addEventListener('durationchange',jump);
  video.addEventListener('playing',()=>note.hidden=true);
  video.addEventListener('error',()=>{
    if(!engine&&video.error)problem('The film could not load. Check your connection.',true);
  });
  function connect(mode,resume){
    const serial=++generation;
    const pos=clock()||0;
    waiting=pos>0?pos:null;
    note.hidden=true;
    if(engine){engine.destroy();engine=null}
    if(location.protocol==='file:'){
      problem('Open this site through GitHub Pages or a local web server to play the film.',false);
      return;
    }
    if(native&&(!MSE||/Apple/i.test(navigator.vendor))){
      video.src=url(mode);
      video.load();
    }else if(MSE){
      let recovered=false;
      const h=engine=new Hls({
        startPosition:pos>0?pos:-1,startLevel:mode==='auto'?1:0,
        maxBufferLength:16,maxMaxBufferLength:28,backBufferLength:15,
        maxBufferSize:28*1024*1024,enableWorker:true,
        abrEwmaDefaultEstimate:18000000,capLevelToPlayerSize:false
      });
      h.on(Hls.Events.MANIFEST_PARSED,()=>{
        if(mode==='auto'){
          const hd=h.levels.findIndex(l=>l.height===1080);
          if(hd!==-1)h.startLevel=hd;
        }
      });
      h.on(Hls.Events.ERROR,(_,err)=>{
        if(!err.fatal||generation!==serial)return;
        if(err.type===Hls.ErrorTypes.MEDIA_ERROR&&!recovered){
          recovered=true;
          waiting=clock();
          h.recoverMediaError();
          return;
        }
        problem('The film could not load. Check your connection.',true);
      });
      h.loadSource(url(mode));
      h.attachMedia(video);
    }else{
      problem('This browser cannot stream the film. Try Safari, Chrome, Edge or Firefox.',false);
      return;
    }
    if(resume)play();
  }
  if(select)select.onchange=()=>connect(select.value,!video.paused);
  connect(select?select.value:'720',false);
  return {seek,clock};
}
