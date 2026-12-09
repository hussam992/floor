"""End-to-end geography category ordering through Socket.IO. Start npm start first."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv('FLOOR_BASE_URL','http://127.0.0.1:3000')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    page=b.new_page()
    page.goto(base)
    page.add_script_tag(url=base.rstrip('/')+'/socket.io/socket.io.js')
    result=page.evaluate("""async()=>{
      const catalog=await (await fetch('/api/solo-categories')).json(), results=[];
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      const wire=(s, name, match=()=>true)=>new Promise((resolve,reject)=>{
        const t=setTimeout(()=>{s.off(name,on); reject(new Error('Timed out: '+name))},10000);
        function on(d){if(!match(d))return; s.off(name,on); clearTimeout(t);resolve(d)}
        s.on(name,on);
      });
      for(const label of ['أعلام','خرائط البلدان']){
        const previous=[];
        for(let round=0;round<2;round++){
        const [a,z]=[io({forceNew:true}),io({forceNew:true})];
        try {
          let l=wire(a,'lobby');a.emit('create','أ');const L=await l;
          l=wire(a,'lobby',d=>d.players.length===2);z.emit('join',{code:L.code,name:'ب'});await l;
          l=wire(a,'catphase');a.emit('start');const choose=await l;
          const ix=choose.cats.findIndex(c=>c.n===label);
          if(ix<0)throw Error('Missing category: '+label);
          let start=Promise.race([wire(a,'pick').then(x=>[a,x]),wire(z,'pick').then(x=>[z,x])]);
          for(const c of [a,z])c.emit('cats',Array(choose.k).fill(ix));
          const [picker,pick]=await start;
          let state=wire(a,'duel');picker.emit('pick',pick.cells[0]);let d=await state;
          const {i:wanted,regions}=catalog.find(c=>c.n===label);
          const clips=new Map(wanted.map(c=>[c[0],c[1]])),groups=new Map();
          let from=0;
          for(const {key,count} of regions){
            groups.set(key,new Set(wanted.slice(from,from+count).map(c=>c[0])));
            from+=count;
          }
          const sequence=regions.flatMap(r=>Array(r.count).fill(r.key)), shown=[];
          if(wanted.length!==70)throw Error('Unexpected catalog count');
          for(let i=0;i<wanted.length;i++){
            if(!groups.get(sequence[i]).has(d.item)||shown.includes(d.item))throw Error(label+' card '+i+' has wrong region or repeats');
            shown.push(d.item);
            if(i===wanted.length-1)break;
            const old=d.qid;
            state=wire(a,'duel',x=>x.qid!==old);
            // First attacker is the client who picked; a correct answer switches sides.
            const answerer=d.turn===0 ? picker : picker===a ? z : a;
            await pause(55);
            answerer.emit('ans',{qid:old,txts:[clips.get(d.item)],final:true});
            d=await state;
          }
          let sectionStart=0;
          for(const {key,count} of regions){
            const same=shown.slice(sectionStart,sectionStart+count).every((x,i)=>x===previous[sectionStart+i]);
            if(round&&same)throw Error('Region did not reshuffle: '+key);
            sectionStart+=count;
          }
          previous.splice(0,previous.length,...shown);
          results.push(label+': '+wanted.length+' in four regions, room '+(round+1));
        } finally {a.disconnect();z.disconnect()}
        }
      }
      return results;
    }""")
    b.close()
    print('Socket.IO geography: '+'; '.join(result))
