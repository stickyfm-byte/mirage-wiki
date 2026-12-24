/* Skins, weapons, search. No libraries. */
(function(){
"use strict";
/* ---------- skins ---------- */
// each part: size, where it sits, where it is on the skin, where its outer layer is, which way it swings
const BODY=[["legR",[4,12,4],[-2,6,0],[0,16],[0,32],.2],["legL",[4,12,4],[2,6,0],[16,48],[0,48],-.2],["body",[8,12,4],[0,18,0],[16,16],[16,32],0],
  ["armR",[4,12,4],[-6,18,0],[40,16],[40,32],-.26],["armL",[4,12,4],[6,18,0],[32,48],[48,48],.26],["head",[8,8,8],[0,28,0],[0,0],[32,0],0]];
const images={};
function load(src,item){return images[src]||(images[src]=new Promise(ok=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>ok(item?itemSheets(i):sheets(i));i.onerror=()=>ok(null);i.src=src}))}
const make=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
// a skin plus two darker copies, so the sides of the figure are shaded
function sheets(img){
  const k=img.width/64,old=img.height===img.width/2,c=make(img.width,img.width),x=c.getContext("2d",{willReadFrequently:true});
  x.imageSmoothingEnabled=false;x.drawImage(img,0,0);
  if(old){const flip=(sx,sy,w,h,dx,dy)=>{x.save();x.translate((dx+w)*k,dy*k);x.scale(-1,1);x.drawImage(img,sx*k,sy*k,w*k,h*k,0,0,w*k,h*k);x.restore()};
    [[0,16,16,48],[40,16,32,48]].forEach(([sx,sy,dx,dy])=>{flip(sx+4,sy,4,4,dx+4,dy);flip(sx+8,sy,4,4,dx+8,dy);flip(sx,sy+4,4,12,dx+8,dy+4);flip(sx+4,sy+4,4,12,dx+4,dy+4);flip(sx+8,sy+4,4,12,dx,dy+4);flip(sx+12,sy+4,4,12,dx+12,dy+4)})}
  let slim=false;try{slim=!old&&x.getImageData(54*k,20*k,1,1).data[3]===0}catch(e){}
  // a head with nothing on it (all black, or see-through) gets a question mark in lists
  let bare=false;try{const f=make(8,8),y=f.getContext("2d");y.imageSmoothingEnabled=false;[8,40].forEach(u=>y.drawImage(c,u*k,8*k,8*k,8*k,0,0,8,8));bare=y.getImageData(0,0,8,8).data.every((v,i)=>i%4===3||v<40)}catch(e){}
  return{k,slim,old,bare,s:shades(c)};
}
const MARK=["..####..",".##..##.",".....##.","....##..","...##...","........","...##..."];
// a weapon picture: square pixel art, or several squares side by side that play as an animation
function itemSheets(img){const c=make(img.width,img.height);c.getContext("2d").drawImage(img,0,0);return{px:img.height,frames:Math.max(1,Math.round(img.width/img.height)),s:shades(c)}}
function shades(c){return[0,.13,.3].map(a=>{const d=make(c.width,c.height),x=d.getContext("2d");x.drawImage(c,0,0);x.globalCompositeOperation="source-atop";x.fillStyle="rgba(255,255,255,"+[.13,.05,0][a>.2?2:a?1:0]+")";x.fillRect(0,0,d.width,d.height);x.fillStyle=`rgba(10,18,48,${a})`;     // a little light too, or black skins turn into flat shapes
    x.fillRect(0,0,d.width,d.height);return d})}
// stand-in until a skin is uploaded: a plain figure in the character's colour
const blanks={};
function blank(color){
  if(blanks[color])return blanks[color];
  const c=make(64,64),x=c.getContext("2d"),n=parseInt(color.slice(1),16),mix=(t,a)=>"rgb("+[n>>16,n>>8&255,n&255].map(v=>Math.round(v+(t-v)*a)).join()+")";
  x.fillStyle=mix(255,.34);x.fillRect(0,0,64,64);
  x.fillStyle=mix(255,.52);x.fillRect(0,0,32,16);
  x.fillStyle=mix(20,.3);x.fillRect(0,16,16,16);x.fillRect(16,48,16,16);
  x.fillStyle=mix(20,.55);x.fillRect(16,30,24,2);x.fillRect(0,29,16,3);x.fillRect(16,61,16,3);
  x.fillStyle=mix(255,.72);x.fillRect(40,28,16,4);x.fillRect(32,60,16,4);
  return blanks[color]={k:1,slim:false,old:false,none:true,s:shades(c)};
}
function faces(w,h,d,u,v){const X=w/2,Y=h/2,Z=d/2;return[       // corner, right edge, down edge, picture rectangle, facing
  [[-X,Y,Z],[w,0,0],[0,-h,0],[u+d,v+d,w,h],[0,0,1]],[[X,Y,-Z],[-w,0,0],[0,-h,0],[u+2*d+w,v+d,w,h],[0,0,-1]],
  [[-X,Y,-Z],[0,0,d],[0,-h,0],[u,v+d,d,h],[-1,0,0]],[[X,Y,Z],[0,0,-d],[0,-h,0],[u+d+w,v+d,d,h],[1,0,0]],
  [[-X,Y,-Z],[w,0,0],[0,0,d],[u+d,v,w,d],[0,1,0]],[[-X,-Y,Z],[w,0,0],[0,0,-d],[u+d+w,v,w,d],[0,-1,0]]]}
// Minecraft shows items as flat pixel art one pixel thick, so this stacks copies of the picture. o = top left corner, r = right edge, d = down edge, x = thickness
function slab(ctx,it,frame,view,o,r,d,x,scale,cx,cy){
  const n=it.px,R=view(r),D=view(d),X=view(x),near=X[2]>0,O=view(o),N=Math.max(2,Math.ceil(Math.hypot(...x)*scale/1.4));
  for(let i=0;i<=N;i++){const t=near?i/N:1-i/N;ctx.setTransform(R[0]*scale/n,-R[1]*scale/n,D[0]*scale/n,-D[1]*scale/n,cx+(O[0]+X[0]*t)*scale,cy-(O[1]+X[1]*t)*scale);ctx.drawImage(it.s[i===N?0:2],(frame%it.frames)*n,0,n,n,0,0,n,n)}
  ctx.setTransform(1,0,0,1,0,0);
}
const looking=(yaw,pitch)=>{const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);return p=>{const x=p[0]*cy+p[2]*sy,z=-p[0]*sy+p[2]*cy;return[x,p[1]*cp-z*sp,p[1]*sp+z*cp]}};
function draw(ctx,skin,yaw,pitch,scale,cx,ground){
  const view=looking(yaw,pitch);
  const parts=BODY.map(([name,size,pos,uv,over,swing])=>{
    let[w,h,d]=size,p=pos.slice();if(skin.slim&&name.startsWith("arm")){w=3;p[0]*=5.5/6}
    const a=skin.none?swing*.6:swing,ca=Math.cos(a),sa=Math.sin(a),top=p[1]+h/2,turn=q=>[q[0],q[1]*ca-q[2]*sa,q[1]*sa+q[2]*ca];
    const at=q=>{const r=turn([q[0],q[1]-h/2,q[2]]);return[r[0]+p[0],r[1]+top,r[2]+p[2]]};
    return{size:[w,h,d],uv,over,turn,at,big:name==="head"?1:.5,depth:view(at([0,0,0]))[2],row:name==="head"?2:name.startsWith("leg")?0:1};
  });
  parts.sort((a,b)=>a.row-b.row||a.depth-b.depth);
  ctx.imageSmoothingEnabled=false;
  const box=(pt,uv,grow,back)=>{
    const[w,h,d]=pt.size,g=[(w+grow)/w,(h+grow)/h,(d+grow)/d],k=skin.k;
    faces(w,h,d,uv[0],uv[1]).forEach(([o,e,f,r,n])=>{
      const N=view(pt.turn(n));if((N[2]>0)===back||Math.abs(N[2])<.001)return;
      const G=q=>q.map((v,i)=>v*g[i]),O=view(pt.at(G(o))),E=view(pt.turn(G(e))),F=view(pt.turn(G(f)));
      const sheet=skin.s[n[1]>0?0:Math.abs(N[0])>.62?2:N[0]<-.3||back?1:0];
      ctx.setTransform(E[0]*scale/(r[2]*k),-E[1]*scale/(r[2]*k),F[0]*scale/(r[3]*k),-F[1]*scale/(r[3]*k),cx+O[0]*scale,ground-O[1]*scale);
      ctx.drawImage(sheet,r[0]*k,r[1]*k,r[2]*k,r[3]*k,-.02*k,-.02*k,(r[2]+.04)*k,(r[3]+.04)*k);
    });
  };
  parts.forEach(pt=>{const layer=!skin.none&&!(skin.old&&pt.uv[0]+pt.uv[1]);if(layer)box(pt,pt.over,pt.big,true);if(!skin.none)box(pt,pt.uv,0,true);box(pt,pt.uv,0,false);if(layer)box(pt,pt.over,pt.big,false)});
  ctx.setTransform(1,0,0,1,0,0);
}
function render(c){
  const r=c.getBoundingClientRect(),w=c.clientWidth||r.width,h=c.clientHeight||r.height;if(!w||!h)return;
  const dpr=Math.min(2,window.devicePixelRatio||1),W=Math.round(w*dpr),H=Math.round(h*dpr);if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;
  const x=c.getContext("2d"),is=n=>c.classList.contains(n);x.imageSmoothingEnabled=false;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  if(is("item")){const u=Math.min(W,H)/18.5;if(c._item)slab(x,c._item,c._frame||0,looking(c._yaw,.16),[-8,8,-.5],[16,0,0],[0,-16,0],[0,0,1],u,W/2,H/2);return}
  if(is("face")){const s=c._skin||blank(c.dataset.color),k=s.k;x.drawImage(s.s[0],8*k,8*k,8*k,8*k,0,0,W,H);if(!s.none)x.drawImage(s.s[0],40*k,8*k,8*k,8*k,0,0,W,H);if(s.bare){const u=W/10;x.fillStyle="#fff";MARK.forEach((r,j)=>[...r].forEach((m,i)=>m==="#"&&x.fillRect((i+1)*u,(j+1.5)*u,u+.5,u+.5)))}return}
  const scale=Math.min((H-4*dpr)/35.5,W/19);
  draw(x,c._skin||blank(c.dataset.color),c._yaw,.14,scale,W/2,H-1.4*scale);
}
const calm=matchMedia("(prefers-reduced-motion:reduce)").matches,moving=new Set();
// weapons whose art is animated play it while they are on screen
const seen=window.IntersectionObserver&&new IntersectionObserver(l=>l.forEach(e=>{e.target._on=e.isIntersecting}));
if(!calm)setInterval(()=>moving.forEach(c=>{if(!c.isConnected)return moving.delete(c);if(c._on&&!document.hidden){c._frame=(c._frame||0)+1;render(c)}}),140);
function figures(root){
  (root||document).querySelectorAll("canvas.fig").forEach(c=>{
    if(c._ready)return;c._ready=true;
    const item=c.classList.contains("item");c._yaw=item?.5:-.5;
    render(c);
    if(c.dataset.item)load(c.dataset.item,true).then(s=>{if(s){c._item=s;render(c);if(s.frames>1&&seen&&c.classList.contains("hero")){seen.observe(c);moving.add(c)}}});
    if(c.dataset.skin)load(c.dataset.skin).then(s=>{if(s){c._skin=s;render(c)}});
    if(c.classList.contains("hero")){
      let from=null;
      const turn=d=>{c._yaw+=d;render(c)};
      c.addEventListener("pointerdown",e=>{from=e.clientX;c.setPointerCapture(e.pointerId)});
      c.addEventListener("pointermove",e=>{if(from!==null){turn((e.clientX-from)*.012);from=e.clientX}});
      ["pointerup","pointercancel"].forEach(n=>c.addEventListener(n,()=>from=null));
      c.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();turn(e.key==="ArrowLeft"?-.25:.25)}});
    }
  });
}
let again;addEventListener("resize",()=>{clearTimeout(again);again=setTimeout(()=>document.querySelectorAll("canvas.fig").forEach(render),120)});

/* ---------- search ---------- */
let index;
const getIndex=()=>index||(index=fetch(document.body.dataset.root+"assets/search.json").then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{index=null;throw e}));
const plain=s=>s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f’']/g,"");
function hits(list,q){
  const words=plain(q).split(/\s+/).filter(Boolean);
  return list.map((r,i)=>{const n=plain(r[1]),al=plain(r[3]),all=n+" "+al+" "+plain(r[2])+" "+plain(r[4]);
    if(!words.every(w=>all.includes(w)))return null;
    const w=words.join(" ");return{r,s:(n===w?0:n.startsWith(w)?1:(" "+n).includes(" "+w)?2:al.includes(w)?3:n.includes(w)?4:6)+(/^Chapter /.test(r[2])?2:0)+i/1e4};
  }).filter(Boolean).sort((a,b)=>a.s-b.s).slice(0,9).map(x=>x.r);
}
function search(box){
  const input=box.querySelector("input"),out=box.querySelector(".results");let n=0;
  const close=()=>{out.hidden=true};
  async function run(){
    const q=input.value.trim(),me=++n;if(!q)return close();
    let list;try{list=hits(await getIndex(),q)}catch(e){list=null}
    if(me!==n)return;
    out.textContent="";out.hidden=false;
    if(!list||!list.length){const p=document.createElement("p");p.textContent=list?`Nothing found for “${q}”. Try a player, weapon or place.`:"Search couldn't load. Check your connection and try again.";out.append(p);return}
    list.forEach(r=>{const a=document.createElement("a"),b=document.createElement("b"),s=document.createElement("small");a.href=document.body.dataset.root+r[0];a.style.setProperty("--c",r[5]);b.textContent=r[1];s.textContent=r[2];s.style.display="inline";a.append(b,s);out.append(a)});
  }
  input.addEventListener("input",run);input.addEventListener("focus",()=>input.value&&run());
  box.addEventListener("keydown",e=>{
    const links=[...out.querySelectorAll("a")],i=links.indexOf(document.activeElement);
    if(e.key==="Escape"){close();input.focus();close()}
    else if(e.key==="ArrowDown"&&links.length){e.preventDefault();links[Math.min(i+1,links.length-1)].focus()}
    else if(e.key==="ArrowUp"&&i>=0){e.preventDefault();i?links[i-1].focus():input.focus()}
    else if(e.key==="Enter"&&document.activeElement===input&&links[0]&&!out.hidden)links[0].click();
  });
  out.addEventListener("click",close);
  document.addEventListener("pointerdown",e=>{if(!box.contains(e.target))close()});
}
/* ---------- continue the story ---------- */
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
function front(){
  const box=document.querySelector(".cont"),a=box&&box.querySelector("[data-latest]"),go=document.querySelector("[data-resume]"),last=store("wiki-chapter");
  if(go&&last&&/^story\/[a-z0-9-]+$/.test(last.page)&&last.n>1){go.href=`${last.page}/#chapter-${+last.n}`;go.textContent=`Continue from Chapter ${+last.n}`;go.hidden=false}
  if(a&&window.WikiTheme)WikiTheme.main().then(c=>{
    const l=(c.videos||[]).filter(v=>v&&/^[\w-]{11}$/.test(v.id)),v=l[l.length-1],seen=l.findIndex(x=>x.id===box.dataset.seen);if(!v)return;      // the main site lists its videos oldest first
    const fresh=seen>=0&&seen<l.length-1,make=(t,text)=>{const e=document.createElement(t);if(text)e.textContent=text;return e},i=make("img"),s=make("span");
    a.href="https://www.youtube.com/watch?v="+v.id;i.src=`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`;i.alt="";i.width=480;i.height=270;
    s.append(make("small",fresh?"New video":"Latest video"),make("b",v.title||"Watch the newest video"),make("span",fresh?"The story goes on here. Its chapter is not on the wiki yet.":"Watch it on YouTube."));
    a.classList.toggle("fresh",fresh);a.replaceChildren(i,s);a.hidden=false;
  }).catch(()=>{});
}
// remembers the chapter you are reading, in this browser only
const heads=[...document.querySelectorAll("article.story h2.chapter")];
if(heads.length&&top===self){let t;const mark=()=>{const h=heads.filter(h=>h.getBoundingClientRect().top<innerHeight*.5).pop();if(h)store("wiki-chapter",{page:location.pathname.match(/story\/[a-z0-9-]+/)[0],n:+h.id.slice(8)})};addEventListener("scroll",()=>{clearTimeout(t);t=setTimeout(mark,250)},{passive:true})}
document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("[data-random]");if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();getIndex().then(l=>{const p=l.filter(r=>!r[0].includes("#")&&!/^(quiz|community)\//.test(r[0]));location.href=document.body.dataset.root+p[Math.floor(Math.random()*p.length)][0]}).catch(()=>location.href=a.href)});

window.WikiSite={figures,load,render,front};
document.querySelectorAll(".search").forEach(search);
figures();front();
addEventListener("change",e=>{if(e.target.matches("[type=checkbox],[type=radio]"))e.target.classList.add("pop")});

})();
