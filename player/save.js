'use strict';
// Save only the selected film. The same fragmented MP4 tracks serve the player and downloads.
async function saveMovie(button,playlist,name){
  const original=button.textContent;
  button.disabled=true;
  try{
    const url=new URL(playlist,document.baseURI);
    const read=async file=>{
      const response=await fetch(new URL(file,url));
      if(!response.ok)throw new Error('Media unavailable');
      return response;
    };
    const listing=await (await read(url)).text();
    const init=await (await read(listing.match(/#EXT-X-MAP:URI="([^"]+)"/)[1])).arrayBuffer();
    const files=listing.split(/\r?\n/).filter(s=>s.endsWith('.m4s'));
    const origins=new Map(),parts=[init];
    // All streams use a 24kHz video clock and 48kHz stereo. Short films
    // reuse the main film's fragments, so rebase each track for the file.
    function walk(view,callback,start=0,end=view.byteLength){
      for(let p=start;p+8<=end;){
        const n=view.getUint32(p);
        if(n<8||p+n>end)throw new Error('Invalid media box');
        const type=String.fromCharCode(...new Uint8Array(view.buffer,p+4,4));
        callback(type,p,n);
        if(['moof','traf','moov','trak','edts'].includes(type))walk(view,callback,p+8,p+n);
        p+=n;
      }
    }
    for(const [i,file] of files.entries()){
      button.textContent='Saving '+Math.floor(i/files.length*100)+'%';
      const data=await (await read(file)).arrayBuffer(),view=new DataView(data);
      let track=0,begin=0;
      walk(view,(t,p)=>{
        if(t==='moof')begin=p;
        if(t==='mfhd')view.setUint32(p+12,i+1);
        if(t==='tfhd')track=view.getUint32(p+12);
        if(t==='tfdt'){
          const tick=view.getBigUint64(p+12);
          if(!origins.has(track))origins.set(track,tick);
          view.setBigUint64(p+12,tick-origins.get(track));
        }
      });
      parts.push(new Blob([new Uint8Array(data,begin)]));
    }
    const header=new DataView(init);
    let edits=0;
    walk(header,(t,p)=>{
      if(t==='elst'&&++edits===2){
        const lead=Number(2n*origins.get(1)-origins.get(2));
        header.setInt32(p+20,header.getInt32(p+20)+lead);
      }
    });
    const link=document.createElement('a');
    link.download=name;
    link.href=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    button.textContent=original;
  }catch(e){button.textContent='Retry download'}
  finally{button.disabled=false}
}
