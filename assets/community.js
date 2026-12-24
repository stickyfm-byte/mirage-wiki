/* Votes, the quiz and the send-in form. The service behind votes and entries lives in community-worker/. */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)],API=(document.body.dataset.service||"").replace(/\/?$/,"/");
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
async function call(path,body){
  let r;try{r=await fetch(API+path,body?{method:"POST",body}:{cache:"no-store"})}catch(e){throw new Error("Couldn't connect. Check your connection and try again.")}
  const j=await r.json().catch(()=>null);
  if(!r.ok||!j||!j.ok)throw new Error((j&&j.error)||"Something went wrong. Please try again.");return j;
}

/* ---------- votes ---------- */
function paint(box,d,pick){
  const open=box.hasAttribute("data-open"),done=d.mine!==null||!open,total=d.votes.reduce((a,b)=>a+b,0);
  box.classList.toggle("done",done&&!pick);
  $$("[data-choice]",box).forEach((b,i)=>{
    const part=total?Math.round((d.votes[i]||0)/total*100):0;
    b.disabled=done&&!pick;b.style.setProperty("--part",done&&!pick?part+"%":"0%");$("b",b).textContent=done&&!pick?part+"%":"";
    b.classList.toggle("mine",d.mine===i);if(d.mine===i)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current");
    b.onclick=async()=>{
      $$("[data-choice]",box).forEach(x=>x.disabled=true);
      const f=new FormData();f.set("option",i);
      try{paint(box,await call("poll/"+box.dataset.poll,f));$(".state",box).tabIndex=-1;$(".state",box).focus()}
      catch(e){$$("[data-choice]",box).forEach(x=>x.disabled=false);$(".state",box).textContent=e.message}
    };
  });
  const s=$(".state",box);s.textContent=done&&!pick?`${total.toLocaleString("en-GB")} ${total===1?"vote":"votes"}. ${open?"":"This vote has closed. "}`:"Choose one to see what everybody else thinks.";
  if(done&&!pick&&open){const b=document.createElement("button");b.type="button";b.className="change";b.textContent="Change my vote";b.onclick=()=>{paint(box,d,true);$("[data-choice]",box).focus()};s.append(b)}
}
function votes(root){$$("[data-poll]",root).forEach(box=>{if(!box.closest("details:not([open])"))call("poll/"+box.dataset.poll).then(d=>{paint(box,d);box.hidden=false}).catch(()=>{})})}

/* ---------- sending something in ---------- */
// drawn again in the browser: smaller, and without hidden details such as where a photo was taken
async function tidy(f){
  const u=URL.createObjectURL(f),i=new Image();
  try{i.src=u;await i.decode()}catch(e){throw new Error("That file isn't a picture this browser can open. Try a PNG or JPG.")}finally{URL.revokeObjectURL(u)}
  const k=Math.min(1,2000/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));
  const x=c.getContext("2d");x.imageSmoothingEnabled=k<1;x.drawImage(i,0,0,c.width,c.height);
  const as=(t,q)=>new Promise(r=>c.toBlob(r,t,q));let b=await as("image/png");
  if(!b||b.size>4e6){x.globalCompositeOperation="destination-over";x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);b=await as("image/jpeg",.9)}
  if(!b||b.size>8e6)throw new Error("That picture is too big. Try a smaller one.");return b;
}
// the real file button lies invisibly over the whole box, so clicking, dropping and the keyboard all work by themselves
function picker(f){
  const file=f.elements.file,box=$(".add",f),img=$("img",box),b=$("#send-what b",box),small=$("#send-what small",box),hint=small.innerHTML,drop=$("button",box),err=$(".error",f);
  const paint=x=>{
    if(img.src)URL.revokeObjectURL(img.src);
    box.classList.remove("on");img.hidden=drop.hidden=true;
    if(x){b.textContent=x.name;small.textContent="Opening…";img.src=URL.createObjectURL(x)}else{img.removeAttribute("src");b.textContent="Choose a picture";small.innerHTML=hint}
  };
  file.addEventListener("change",()=>{err.textContent="";paint(file.files[0])});
  img.onload=()=>{box.classList.add("on");img.hidden=drop.hidden=false;small.textContent="Added. Choose again to change it."};
  img.onerror=()=>{file.value="";paint();err.textContent="That file isn't a picture this browser can open. Try a PNG or JPG."};
  drop.onclick=()=>{file.value="";paint();file.focus()};
  // a picture dropped just beside the box must not replace the page and lose what was typed
  ["dragover","drop"].forEach(n=>f.addEventListener(n,e=>{if(e.target!==file&&[...e.dataTransfer.types].includes("Files"))e.preventDefault()}));
  ["dragenter","dragleave","drop"].forEach(n=>file.addEventListener(n,()=>box.classList.toggle("over",n==="dragenter")));
}
function form(){
  const f=$("#send form");if(!f)return;picker(f);
  call("").then(d=>{if(d.send){f.hidden=false;$("#send .closed").hidden=true}}).catch(()=>{});
  const kind=()=>f.elements.kind.value,show=()=>$$("[data-for]",f).forEach(e=>e.hidden=e.dataset.for!==kind());show();
  f.addEventListener("change",e=>{if(e.target.name==="kind")show()});
  f.addEventListener("submit",async e=>{
    e.preventDefault();const v=k=>f.elements[k].value.trim(),err=$(".error",f),b=$("button.primary",f),bad=(t,k)=>{err.textContent=t;if(k)f.elements[k].focus()};err.textContent="";
    if(!v("name"))return bad("Add the name to show with it.","name");if(!v("title"))return bad("Give it a title.","title");
    const art=kind()==="art",file=f.elements.file.files[0];
    if(art&&!file)return bad("Choose your picture.","file");if(!art&&v("text").length<20)return bad("Tell us a little more about your theory.","text");
    if(!f.elements.agree.checked)return bad("Tick the box to say you made it and we may show it.","agree");
    b.disabled=true;b.textContent="Sending…";
    try{
      const d=new FormData();["kind","name","title","text","website"].forEach(k=>d.set(k,k==="kind"?kind():v(k)));d.set("agree","yes");if(art){const p=await tidy(file);d.set("file",p,"fan-art."+(p.type==="image/png"?"png":"jpg"))}
      await call("send",d);
      const p=document.createElement("p");p.className="notice";p.tabIndex=-1;p.setAttribute("role","status");p.textContent="Thank you! The Mirage team has it. If it's chosen, it will appear on this page.";f.replaceWith(p);p.focus();
    }catch(x){bad(x.message);b.disabled=false;b.textContent="Send"}
  });
}

/* ---------- quiz ---------- */
// first match is worth 2, second 1; a tie goes to whoever was picked first
function winner(data,picks){
  const s={},first={};picks.forEach((a,i)=>data.to[i][a].forEach((id,k)=>{if(!data.ids.includes(id))return;s[id]=(s[id]||0)+(k?1:2);if(!(id in first))first[id]=i*2+k}));
  return data.ids.slice().sort((a,b)=>(s[b]||0)-(s[a]||0)||(first[a]??99)-(first[b]??99))[0];
}
function quiz(){
  const box=$("[data-quiz]");if(!box)return;const data=JSON.parse(box.dataset.quiz),sets=$$("fieldset",box),picks=[];
  const go=n=>{sets.forEach((s,i)=>s.hidden=i!==n);const l=$("legend",sets[n]);l.tabIndex=-1;l.focus({preventScroll:true});box.scrollIntoView({block:"nearest"})};
  sets.forEach((s,i)=>s.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;if(b.classList.contains("back"))return go(i-1);
    picks[i]=+b.dataset.a;if(i+1<sets.length)return go(i+1);
    const id=winner(data,picks);try{sessionStorage.setItem("wiki-quiz",id)}catch(e){}location.href=id+"/";
  }));
}
function outcome(){
  const box=$(".outcome");if(!box)return;const id=location.pathname.match(/([^/]+)\/(?:index\.html)?$/),name=box.dataset.name;let mine=false;try{mine=!!id&&sessionStorage.getItem("wiki-quiz")===id[1]}catch(e){}
  if(!mine)return;
  $("[data-lead]",box).textContent="You are";$("[data-take]",box).textContent="Take it again";const b=$("[data-share]",box);b.hidden=false;
  b.onclick=async()=>{
    const text=`I got ${name}! Which Mirage character are you?`,url=location.href.split(/[?#]/)[0];
    if(navigator.share&&matchMedia("(pointer:coarse)").matches){try{await navigator.share({text,url})}catch(e){}return}
    try{await navigator.clipboard.writeText(text+" "+url);$(".state",box).textContent="Copied. Paste it anywhere to share."}catch(e){$(".state",box).textContent=url}
  };
}
const start=()=>{votes();form();$$("details.old").forEach(d=>d.addEventListener("toggle",()=>d.open&&votes(d),{once:true}))};
window.WikiCommunity={start,winner};
start();quiz();outcome();
})();
