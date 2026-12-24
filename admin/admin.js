/* Mirage Wiki editor: edits wiki.json, rebuilds the pages with ../assets/render.js and commits what changed to GitHub. */
"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=Wiki.esc,clone=o=>JSON.parse(JSON.stringify(o)),ser=o=>JSON.stringify(o,null,1)+"\n",norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const keep=(where,k,v)=>{try{if(v===undefined)return window[where].getItem(k);v===null?window[where].removeItem(k):window[where].setItem(k,v);return true}catch(e){return v===undefined?null:false}};
const SPECIAL={settings:"home",community:"community"};      // parts of the editor that are not a wiki page, and what they preview
let DATA,LIVE,BASE=null,TOKEN="",FILES={},CUR=null,busy=false;      // FILES: new pictures not published yet, path -> data URL

/* ---------- small pieces of interface ---------- */
let toastTimer;function toast(t,bad){const b=$("#toast");b.textContent=t;b.className="toast"+(bad?" bad":"");b.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>b.hidden=true,bad?9000:4500)}
let modalDone=null,modalFrom=null;
function modal(html,wide){modalFrom=document.activeElement;$("#modalBody").innerHTML=html;$(".sheet").classList.toggle("wide",!!wide);$("#modal").hidden=false;const f=$("#modalBody input:not([type=file]),#modalBody textarea,#modalBody button");f&&f.focus();return new Promise(r=>modalDone=r)}
function closeModal(v){if($("#modal").hidden)return;const d=modalDone;modalDone=null;$("#modal").hidden=true;$("#modalBody").innerHTML="";modalFrom&&modalFrom.isConnected&&modalFrom.focus();d&&d(v)}
$("#modal").addEventListener("pointerdown",e=>{if(e.target.id==="modal")closeModal(null)});
addEventListener("keydown",e=>{
  if($("#modal").hidden)return;if(e.key==="Escape")closeModal(null);
  if(e.key==="Tab"){const f=$$("a[href],button:not(:disabled),input,select,textarea",$("#modal")).filter(x=>x.offsetParent);if(!f.length)return;const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
});
async function ask(title,text,yes,danger,no){
  const p=modal(`<h2 id="modalTitle">${esc(title)}</h2><p>${esc(text)}</p><div class="end"><button data-v="0">${esc(no||"Cancel")}</button><button class="${danger?"danger":"go"}" data-v="1">${esc(yes)}</button></div>`);
  $$("#modalBody [data-v]").forEach(b=>b.onclick=()=>closeModal(b.dataset.v==="1"));return p;
}

/* ---------- GitHub ---------- */
const site=()=>LIVE?JSON.parse(LIVE).site:DATA.site;
async function gh(path,body,method){
  const r=await fetch("https://api.github.com"+path,{method:method||(body?"POST":"GET"),cache:"no-store",headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+TOKEN,"X-GitHub-Api-Version":"2022-11-28"},body:body?JSON.stringify(body):undefined});
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok){const m=(j&&j.message)||"GitHub answered with error "+r.status,e=new Error(r.status===403&&/not accessible|access token/i.test(m)?"Your GitHub token isn't allowed to change the wiki. On GitHub, open the token, add the wiki's repository (mirage-wiki) and set Contents to Read and write.":m);e.status=r.status;throw e}
  return j;
}
const unb64=b=>new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g,"")),c=>c.charCodeAt(0)));
async function blobSha(text){const b=new TextEncoder().encode(text),h=new TextEncoder().encode(`blob ${b.length}\0`),a=new Uint8Array(h.length+b.length);a.set(h);a.set(b,h.length);return[...new Uint8Array(await crypto.subtle.digest("SHA-1",a))].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function start(token,stay){
  const local=await fetch("../wiki.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("The wiki's content file couldn't be loaded.");return r.json()});
  DATA=local;LIVE=null;TOKEN=token;
  if(token){
    const R=`/repos/${local.site.repo}`,repo=await gh(R);
    if(!repo.permissions||!repo.permissions.push)throw new Error("This token can read the wiki but not change it. Give it Contents: Read and write.");
    await gh(`${R}/git/blobs`,{content:"access check",encoding:"utf-8"});      // GitHub only says a token is read-only when it tries to save; this loose file belongs to no page
    const f=await gh(`${R}/contents/wiki.json?ref=${encodeURIComponent(local.site.branch)}`),text=f.content?unb64(f.content):unb64((await gh(`${R}/git/blobs/${f.sha}`)).content);
    BASE=f.sha;DATA=JSON.parse(text);
    keep("sessionStorage","wikiToken",token);if(stay)keep("localStorage","wikiToken",token);
  }
  LIVE=ser(DATA);
  let d=null;try{d=JSON.parse(keep("localStorage","wikiDraft"))}catch(e){}
  $("#login").hidden=true;$("#app").hidden=false;
  if(d&&d.data&&ser(d.data)!==LIVE){
    const same=!TOKEN||!d.base||d.base===BASE;
    if(same||await ask("You have unpublished changes","The wiki has been published from somewhere else since you made them. If you keep yours and publish, they will replace that version.","Use the published wiki",false,"Keep my changes")===false){DATA=d.data;FILES=d.files||{};if(same)toast("Your unpublished changes from last time are back.")}
    else keep("localStorage","wikiDraft",null);
  }
  CUR=SPECIAL[location.hash.slice(1)]||DATA.pages.some(p=>p.id===location.hash.slice(1))?location.hash.slice(1):DATA.pages[0]&&DATA.pages[0].id;
  drawAll();
}
$("#loginForm").onsubmit=async e=>{
  e.preventDefault();const b=$("#loginForm .go");b.disabled=true;b.textContent="Signing in…";$("#loginError").textContent="";
  try{await start($("#token").value.trim(),$("#stay").checked)}
  catch(x){$("#loginError").textContent=x.status===401?"GitHub didn't accept that token. It may have expired or been copied incompletely.":x.status===404?"This token can't see the wiki's repository. Check which repository it was made for.":x.message==="Failed to fetch"?"Couldn't reach GitHub. Check your connection and try again.":x.message}
  b.disabled=false;b.textContent="Sign in";
};
$("#look").onclick=()=>start("",false).catch(x=>$("#loginError").textContent=x.message);

/* ---------- saving as you go ---------- */
const dirty=()=>ser(DATA)!==LIVE;
let quota=false,later;
function changed(redraw){
  clearTimeout(later);later=setTimeout(()=>{
    const d=dirty();
    if(!d)keep("localStorage","wikiDraft",null);
    else if(!keep("localStorage","wikiDraft",JSON.stringify({base:BASE,data:DATA,files:FILES}))&&!quota){quota=true;toast("Your new pictures are too big to keep in this browser. Publish before closing the tab, or they will be lost.",true)}
    showStatus();preview();
  },redraw?0:250);
}
function showStatus(){const d=DATA&&dirty();$("#state").textContent=busy?"Publishing…":d?"Unpublished changes":TOKEN?"Everything is published":"Not signed in";$("#publish").disabled=busy||!d;$("#undoAll").hidden=!d;const c=DATA.pages.filter(p=>Wiki.typeOf(p)==="characters");const v=TOKEN||DATA?newVideos().length:0;$("#newVideo").hidden=!v;$("#newVideo").textContent=v===1?"1 new video":v+" new videos";$("#skinCount").textContent=`${c.filter(p=>p.skin||p.image||p.hidden).length}/${c.length}`}
addEventListener("beforeunload",e=>{if(DATA&&(busy||(quota&&dirty())))e.preventDefault()});
$("#undoAll").onclick=async()=>{if(await ask("Discard all your changes?","Everything goes back to the published wiki, including skins you added. This can't be undone.","Discard changes",true)){DATA=JSON.parse(LIVE);FILES={};if(!page()&&!SPECIAL[CUR])CUR=DATA.pages[0].id;keep("localStorage","wikiDraft",null);drawAll()}};

/* ---------- page list ---------- */
const page=()=>DATA.pages.find(p=>p.id===CUR);
function drawAll(){WikiTheme.use(DATA.site.theme);drawList();drawForm();showStatus();preview()}
function drawList(){
  $("#siteBtn").setAttribute("aria-pressed",CUR==="settings");$("#commBtn").setAttribute("aria-pressed",CUR==="community");
  const q=norm($("#filter").value);
  $("#pages").innerHTML=Object.entries(Wiki.TYPES).map(([t,T])=>{const l=DATA.pages.filter(p=>Wiki.typeOf(p)===t&&(!q||norm(p.name+(p.aliases||[]).join("")).includes(q)));
    return q&&!l.length?"":`<h2>${T.name}<button data-add="${t}">Add</button></h2>${l.map(p=>`<a href="#${esc(p.id)}"${p.id===CUR?' aria-current="page"':""}>${esc(p.name)}${t==="characters"&&!p.skin&&!p.image&&!p.hidden?"<small>no skin</small>":""}</a>`).join("")}`}).join("")||'<p class="hint">No page has that name.</p>';
}
$("#filter").oninput=drawList;
$("#pages").onclick=e=>{const a=e.target.closest("a"),b=e.target.closest("[data-add]");if(a){e.preventDefault();openPage(a.getAttribute("href").slice(1))}if(b)add(b.dataset.add)};
function openPage(id){if(!SPECIAL[id]&&!DATA.pages.some(p=>p.id===id))return;CUR=id;history.replaceState(null,"","#"+id);drawList();drawForm();preview();$("#form").scrollTop=0}
async function add(t){
  const T=Wiki.TYPES[t],r=modal(`<h2 id="modalTitle">New ${T.one.toLowerCase()}</h2><form id="addForm"><label>Name<input id="newName" required maxlength="80"></label><p id="addError" class="error" role="alert"></p><div class="end"><button type="button" id="addNo">Cancel</button><button class="go">Create page</button></div></form>`);
  $("#addNo").onclick=()=>closeModal(null);
  $("#addForm").onsubmit=e=>{e.preventDefault();const n=$("#newName").value.trim(),s=Wiki.slug(n);
    if(!s)return $("#addError").textContent="Use at least one letter or number.";
    if(DATA.pages.some(p=>p.id===t+"/"+s))return $("#addError").textContent="There is already a page with that name.";
    closeModal({n,id:t+"/"+s})};
  const v=await r;if(!v)return;
  const last=DATA.pages.map(Wiki.typeOf).lastIndexOf(t),nums=Wiki.prepare(DATA).chapters.map(c=>c.n),nextCh=nums.length?Math.max(...nums)+1:1;
  DATA.pages.splice(last<0?DATA.pages.length:last+1,0,{id:v.id,name:v.n,tagline:"",aliases:[],color:"#3d5670",facts:[],summary:"",body:t==="story"?`### ${nextCh}. First chapter\n\nWrite here.`:"Write an introduction here.\n\n## Story\n\nWhat happened?",...(t==="characters"||t==="story"?{}:{icon:{weapons:"mace",places:"tower",factions:"banner"}[t]})});
  $("#filter").value="";changed();openPage(v.id);toast(`${v.n} was added. Its name now links itself everywhere it is mentioned.`);
}

/* ---------- the form ---------- */
const src=f=>FILES[f]||"../"+f;
function drawForm(){
  if(CUR==="settings")return drawSettings();if(CUR==="community")return drawCommunity();
  const p=page(),t=p&&Wiki.typeOf(p),f=$("#form");if(!p){f.innerHTML="<p>Choose a page on the left, or add one.</p>";return}
  const fld=(k,label,hint,v)=>`<label>${label}<input data-k="${k}" value="${esc(v===undefined?p[k]:v)}">${hint?`<span class="hint">${hint}</span>`:""}</label>`;
  f.innerHTML=`<header><h1>${esc(p.name)}</h1><div class="acts"><button data-do="up">Move up</button><button data-do="down">Move down</button><button class="danger" data-do="delete">Delete page</button></div></header>
${`<div class="skinbox" data-drop>${p.image?`<img src="${esc(src(p.image))}" alt="">`:t==="characters"?`<canvas class="fig stand" data-color="${Wiki.hex(p.color)}"${p.skin?` data-skin="${esc(src(p.skin))}"`:""}></canvas>`:p.sprite&&p.flat?`<img class="item flat" src="${esc(src(p.sprite))}" alt="">`:p.sprite?`<canvas class="fig item" data-item="${esc(src(p.sprite))}"></canvas>`:`<span style="width:110px;color:var(--cyan)">${t==="story"?"":Wiki.icon(p.icon)}</span>`}
<div><b>${p.image?"Showing your picture":t==="characters"?p.skin?"Skin added":"No skin yet":p.sprite?p.flat?"Showing the item":"Showing the item in 3D":t==="story"?"No picture yet":"Showing a pixel icon"}</b><p class="hint">${t==="characters"?"Drop the skin's PNG file here, or a picture or render to show instead.":t==="weapons"?"Drop the item's texture here, any size. A see-through background is trimmed so the item sits in the middle. Other pictures fill the space.":t==="story"?"Shown at the top of this act.":"Drop a screenshot here to replace the icon."}</p><div class="acts"><button data-do="pickArt">Choose a file</button>${p.image||p.skin||p.sprite?`<button class="danger" data-do="dropArt">Remove ${p.image?"picture":p.skin?"skin":"item"}</button>`:""}</div>${t==="characters"?`<label class="check"><input type="checkbox" id="hidden"${p.hidden?" checked":""}> Never shown: leave out the preview</label>`:""}${t==="weapons"&&p.sprite&&!p.image?`<label class="check"><input type="checkbox" id="spin"${p.flat?"":" checked"}> Turns in 3D</label>`:""}</div></div>`}
<div class="pair">${fld("name",t==="characters"?"Minecraft name":"Name")}${fld("tagline","Line under the name")}</div>
<div class="pair">${t==="characters"||t==="story"?"":`<label>Icon<select data-k="icon">${Wiki.ICONS.map(i=>`<option${i===p.icon?" selected":""}>${i}</option>`).join("")}</select></label>`}${t==="characters"?`<label>Colour until there is a skin<input type="color" data-k="color" value="${Wiki.hex(p.color)}"></label>`:""}</div>
${fld("aliases","Other names that link here","Separate them with commas. Every mention of the name or one of these becomes a link.",(p.aliases||[]).join(", "))}
<label>Short description<textarea data-k="summary" rows="3">${esc(p.summary)}</textarea><span class="hint">Shown in lists, in search and when someone shares the page.</span></label>
${t==="story"?"":`<div><h2>Facts</h2><div id="facts">${(p.facts||[]).map((x,i)=>`<div class="fact"><input data-f="${i}" data-c="0" value="${esc(x[0])}" aria-label="Fact ${i+1}, title" placeholder="Title"><input data-f="${i}" data-c="1" value="${esc(x[1])}" aria-label="Fact ${i+1}, text" placeholder="Text"><button data-do="factUp" data-i="${i}" aria-label="Move ${esc(x[0]||"fact")} up"${i?"":" disabled"}>↑</button><button class="danger" data-do="factDel" data-i="${i}" aria-label="Delete ${esc(x[0]||"fact")}">✕</button></div>`).join("")}</div><button data-do="factAdd">Add a fact</button></div>`}
<div><h2><label for="body">Page text</label></h2><p class="hint">Names of characters, weapons, places and factions turn into links by themselves. Leave an empty line between paragraphs.${t==="story"?" Start each chapter with ### and its number, like: ### 44. The Next Chapter":""}</p>
<div class="tools"><button data-t="h2">Heading</button><button data-t="h3">Smaller heading</button><button data-t="b">Bold</button><button data-t="i">Italic</button><button data-t="ul">List</button><button data-t="q">Chat quote</button><button data-do="link">Link to…</button><button data-do="pickBody">Add a picture</button></div>
<textarea id="body" data-k="body" spellcheck="true">${esc(p.body)}</textarea></div>
<div id="warn"></div><input type="file" id="artFile" accept="image/*" hidden><input type="file" id="bodyFile" accept="image/*" hidden>`;
  WikiSite.figures(f);warn();
}
function warn(){const b=Wiki.problems(DATA).filter(x=>x.id===CUR);$("#warn").innerHTML=b.map(x=>`<p class="warn">This page ${esc(x.text)}. Check the spelling, or add that page.</p>`).join("")}
$("#form").addEventListener("input",e=>{
  const p=page(),el=e.target,k=el.dataset.k;if(!p)return;
  if(k){p[k]=k==="aliases"?el.value.split(",").map(x=>x.trim()).filter(Boolean):el.value;if(k==="name"){$("#form h1").textContent=el.value;drawList()}if(k==="color"){const c=$(".skinbox .fig");if(c){c.dataset.color=el.value;WikiSite.render(c)}}if(k==="body")warn();
    if(k==="icon"){const y=$("#form").scrollTop;drawForm();$("#form").scrollTop=y;$("[data-k=icon]").focus()}}
  else if(el.dataset.f!==undefined)p.facts[+el.dataset.f][+el.dataset.c]=el.value;else return;
  changed();
});
$("#form").addEventListener("focusout",e=>{if(e.target.dataset.k==="name"&&!e.target.value.trim()){const p=page();e.target.value=p.name=JSON.parse(LIVE).pages.find(x=>x.id===p.id)?.name||p.id.split("/")[1];$("#form h1").textContent=p.name;drawList();changed();toast("A page needs a name, so the old one was put back.",true)}});
function redrawForm(){const y=$("#form").scrollTop;drawForm();$("#form").scrollTop=y}
$("#form").addEventListener("click",async e=>{
  const b=e.target.closest("button"),p=page();if(!b||!p)return;const d=b.dataset.do,i=+b.dataset.i;
  if(b.dataset.t)return format(b.dataset.t);
  if(d==="pickArt")$("#artFile").click();
  if(d==="pickBody")$("#bodyFile").click();
  if(d==="dropArt"){delete p[p.image?"image":p.skin?"skin":"sprite"];delete p.head;delete p.flat;redrawForm();drawList();changed()}
  if(d==="factAdd"){(p.facts=p.facts||[]).push(["",""]);redrawForm();changed();$$("#facts .fact:last-child input")[0].focus()}
  if(d==="factDel"){p.facts.splice(i,1);redrawForm();changed()}
  if(d==="factUp"){p.facts.splice(i-1,0,p.facts.splice(i,1)[0]);redrawForm();changed()}
  if(d==="up"||d==="down"){const same=DATA.pages.filter(x=>Wiki.typeOf(x)===Wiki.typeOf(p)),o=same[same.indexOf(p)+(d==="up"?-1:1)];if(!o)return toast(d==="up"?"This page is already first.":"This page is already last.");const a=DATA.pages.indexOf(p),z=DATA.pages.indexOf(o);DATA.pages[a]=o;DATA.pages[z]=p;drawList();changed()}
  if(d==="link")link();
  if(d==="delete"&&await ask(`Delete ${p.name}?`,"The page disappears from the wiki when you publish, and its name stops being a link on other pages.","Delete page",true)){const n=DATA.pages.indexOf(p);DATA.pages.splice(n,1);CUR=(DATA.pages[n]||DATA.pages[n-1]||{}).id;drawAll();changed();toast(`${p.name} was deleted. Publish to make it final.`)}
});
$("#form").addEventListener("change",async e=>{if(e.target.id==="spin"){const p=page();if(e.target.checked)delete p.flat;else p.flat=true;redrawForm();return changed()}if(e.target.id==="hidden"){const p=page();if(e.target.checked)p.hidden=true;else delete p.hidden;drawList();return changed()}const f=e.target.files&&e.target.files[0];if(!f)return;if(e.target.id==="artFile")await art(page(),f);if(e.target.id==="fanFile")return addArt(f);if(e.target.id==="bodyFile"){const path=await picture(f);if(path)insert(`\n\n![Describe the picture here](${path})\n\n`)}e.target.value=""});
["dragover","dragleave","drop"].forEach(n=>addEventListener(n,async e=>{const z=e.target.closest&&e.target.closest("[data-drop]");if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files"))e.preventDefault();if(!z)return;z.classList.toggle("over",n==="dragover");if(n==="drop"){const l=[...e.dataTransfer.files];z.id==="skinDrop"?bulk(l):l[0]&&art(page(),l[0])}}));
function put(text,a,z,from,to){const t=$("#body"),y=t.scrollTop;t.focus();t.setSelectionRange(a,z);if(!document.execCommand("insertText",false,text)){t.setRangeText(text,a,z,"end");t.dispatchEvent(new Event("input",{bubbles:true}))}if(from!==undefined)t.setSelectionRange(a+from,a+to);t.scrollTop=y}   // execCommand keeps Ctrl+Z working
const insert=text=>{const t=$("#body");put(text,t.selectionStart,t.selectionEnd)};
function format(k){
  const t=$("#body"),a=t.selectionStart,z=t.selectionEnd,s=t.value.slice(a,z);
  if(k==="b"||k==="i"){const m=k==="b"?"**":"*",x=s||"text";return put(m+x+m,a,z,m.length,m.length+x.length)}
  const pre={h2:"## ",h3:"### ",ul:"- ",q:"> "}[k],la=t.value.lastIndexOf("\n",a-1)+1;let lz=t.value.indexOf("\n",z);if(lz<0)lz=t.value.length;
  put(t.value.slice(la,lz).split("\n").map(l=>pre+l.replace(/^(#{2,4} |- |> )/,"")).join("\n"),la,lz);
}
async function link(){
  const t=$("#body"),a=t.selectionStart,z=t.selectionEnd,s=t.value.slice(a,z).trim(),W=Wiki.prepare(DATA);
  const r=modal(`<h2 id="modalTitle">Link to…</h2><form id="linkForm"><label>Page or chapter<select id="linkTo">${Object.entries(Wiki.TYPES).map(([k,T])=>`<optgroup label="${T.name}">${DATA.pages.filter(p=>Wiki.typeOf(p)===k).map(p=>`<option>${esc(p.name)}</option>`).join("")}</optgroup>`).join("")}<optgroup label="Chapters">${W.chapters.map(c=>`<option value="Chapter ${c.n}">Chapter ${c.n}: ${esc(c.title)}</option>`).join("")}</optgroup></select></label><label>Words to show (optional)<input id="linkText" value="${esc(s)}"></label><div class="end"><button type="button" id="linkNo">Cancel</button><button class="go">Add link</button></div></form>`);
  $("#linkNo").onclick=()=>closeModal(null);$("#linkForm").onsubmit=e=>{e.preventDefault();closeModal([$("#linkTo").value,$("#linkText").value.trim()])};
  const v=await r;if(v)put(`[[${v[0]}${v[1]&&v[1]!==v[0]?"|"+v[1].replace(/[\[\]|]/g,""):""}]]`,a,z);
}

/* ---------- skins and pictures ---------- */
const read=f=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
const size=u=>new Promise(ok=>{const i=new Image;i.onload=()=>ok({w:i.naturalWidth,h:i.naturalHeight,i});i.onerror=()=>ok(null);i.src=u});
const isSkin=(f,s)=>f.type==="image/png"&&(s.w===64||s.w===128)&&(s.h===s.w||s.h===s.w/2);
async function hash(u){return[...new Uint8Array(await crypto.subtle.digest("SHA-1",new TextEncoder().encode(u)))].slice(0,4).map(x=>x.toString(16).padStart(2,"0")).join("")}
async function setSkin(p,url){const path=`assets/skins/${p.id.split("/")[1]}-${await hash(url)}.png`;FILES[path]=url;p.skin=path;delete p.image;delete p.head}
async function picture(f){
  let u=await read(f),s=await size(u);if(!s){toast(`${f.name} isn't a picture this browser can open.`,true);return null}
  const small=f.size<600e3&&/^image\/(png|jpeg|webp|gif)$/.test(f.type);
  if(!small){const k=Math.min(1,1600/Math.max(s.w,s.h)),c=document.createElement("canvas");c.width=Math.round(s.w*k);c.height=Math.round(s.h*k);c.getContext("2d").drawImage(s.i,0,0,c.width,c.height);u=c.toDataURL("image/webp",.86)}
  const ext=u.slice(11,u.indexOf(";")).replace("jpeg","jpg"),path=`assets/img/${Wiki.slug(f.name.replace(/\.[^.]*$/,"")).slice(0,40)||"picture"}-${await hash(u)}.${ext}`;FILES[path]=u;return path;
}
// an item on a see-through background: cut to the item and put it in the middle of a square. null when the picture has no see-through background
function centred(s){
  const k=Math.min(1,1024/Math.max(s.w,s.h)),w=Math.max(1,Math.round(s.w*k)),h=Math.max(1,Math.round(s.h*k)),c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.drawImage(s.i,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data;let a=w,b=h,y=-1,z=-1,clear=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(d[(j*w+i)*4+3]>20){if(i<a)a=i;if(i>y)y=i;if(j<b)b=j;if(j>z)z=j}else clear++;
  if(y<0||clear<w*h*.02)return null;
  const W=y-a+1,H=z-b+1,n=Math.max(W,H),m=Math.max(1,Math.ceil(400/n)),o=document.createElement("canvas");o.width=o.height=n*m;const q=o.getContext("2d");q.imageSmoothingEnabled=false;q.drawImage(c,a,b,W,H,(n-W)*m/2,(n-H)*m/2,W*m,H*m);return o.toDataURL("image/png");
}
async function art(p,f){
  const u=await read(f),s=await size(u);if(!s)return toast(`${f.name} isn't a picture this browser can open.`,true);
  if(Wiki.typeOf(p)==="characters"&&isSkin(f,s))await setSkin(p,u);else{
    const strip=s.w>s.h&&s.w%s.h===0&&s.h<=64,item=Wiki.typeOf(p)==="weapons"&&(strip?u:centred(s));      // a strip of square frames is an animation and stays as it is
    if(item){const path=`assets/img/${Wiki.slug(f.name.replace(/\.[^.]*$/,"")).slice(0,40)||"item"}-${await hash(item)}.png`;FILES[path]=item;p.sprite=path;delete p.image;if(strip||s.h<=64)delete p.flat;else p.flat=true}
    else{const path=await picture(f);if(!path)return;p.image=path}
    delete p.head}
  if(p.id===CUR)redrawForm();drawList();changed();toast(p.image||p.sprite?`Picture added to ${p.name}.`:`${p.name}'s skin was added.`);
}
let LOOSE=[];
$("#skinsBtn").onclick=()=>{LOOSE=[];const m=modal("",true);drawSkins();m.then(()=>{redrawForm();drawList();showStatus()})};
function drawSkins(){
  const cast=DATA.pages.filter(p=>Wiki.typeOf(p)==="characters"),y=$(".sheet").scrollTop;
  $("#modalBody").innerHTML=`<h2 id="modalTitle">Skins</h2><p>Name each file after the Minecraft name, such as kingstqn.png, and drop them all in at once. They find their own page.</p>
<div class="drop" id="skinDrop" data-drop tabindex="0" role="button"><b>Drop skin files here</b>or click to choose them. Skins are PNG files, 64 by 64 pixels.</div><input type="file" id="skinFiles" accept="image/png" multiple hidden><input type="file" id="skinOne" accept="image/*" hidden>
${LOOSE.length?`<ul class="loose">${LOOSE.map((l,i)=>`<li><img src="${esc(l.url)}" width="32" height="32" alt="" style="image-rendering:pixelated"><span>${esc(l.name)} belongs to</span><select data-loose="${i}" aria-label="Who is ${esc(l.name)} for?"><option value="">Choose a character</option>${cast.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></li>`).join("")}</ul>`:""}
<ul class="skins">${cast.map(p=>`<li>${p.image?`<img src="${esc(src(p.image))}" alt="" height="160" style="max-width:100%;object-fit:contain">`:`<canvas class="fig stand" data-color="${Wiki.hex(p.color)}"${p.skin?` data-skin="${esc(src(p.skin))}"`:""}></canvas>`}<b>${esc(p.name)}</b><small>${esc((p.aliases||[])[0]||"")}</small><button data-one="${esc(p.id)}">${p.skin||p.image?"Replace":"Add skin"}</button></li>`).join("")}</ul>
<div class="end"><button class="go" id="skinsDone">Done</button></div>`;
  WikiSite.figures($("#modalBody"));$(".sheet").scrollTop=y;
  let one=null;const d=$("#skinDrop"),f=$("#skinFiles");
  d.onclick=()=>f.click();d.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();f.click()}};
  f.onchange=()=>bulk([...f.files]);$("#skinsDone").onclick=()=>closeModal(true);
  $$("[data-one]").forEach(b=>b.onclick=()=>{one=b.dataset.one;$("#skinOne").click()});
  $("#skinOne").onchange=async e=>{if(e.target.files[0]){await art(DATA.pages.find(p=>p.id===one),e.target.files[0]);drawSkins()}};
  $$("[data-loose]").forEach(s=>s.onchange=async()=>{const l=LOOSE.splice(+s.dataset.loose,1)[0];await setSkin(DATA.pages.find(p=>p.id===s.value),l.url);drawSkins();changed()});
}
function owner(file){
  const n=norm(file.replace(/\.[^.]*$/,"")),cast=DATA.pages.filter(p=>Wiki.typeOf(p)==="characters"),names=p=>[p.name,p.id.split("/")[1]].concat(p.aliases||[]).map(norm).filter(x=>x.length>2);
  const exact=cast.find(p=>names(p).includes(n));if(exact)return exact;
  const part=cast.map(p=>({p,l:Math.max(0,...names(p).filter(x=>n.includes(x)).map(x=>x.length))})).filter(x=>x.l>3).sort((a,b)=>b.l-a.l);
  return part.length&&(part.length<2||part[0].l>part[1].l)?part[0].p:null;
}
async function bulk(files){
  let done=0;const bad=[];
  for(const f of files){const u=await read(f),s=await size(u);if(!s||!isSkin(f,s)){bad.push(f.name);continue}const p=owner(f.name);if(p){await setSkin(p,u);done++}else LOOSE.push({name:f.name,url:u})}
  drawSkins();changed();
  toast([done?`${done} ${done===1?"skin":"skins"} added.`:"",LOOSE.length?`Choose who the other ${LOOSE.length} ${LOOSE.length===1?"belongs":"belong"} to.`:"",bad.length?`Not a skin file: ${bad.join(", ")}.`:""].filter(Boolean).join(" "),bad.length>0);
}

/* ---------- settings ---------- */
$("#siteBtn").onclick=()=>openPage("settings");
const FX={none:"None",snow:"Snow",embers:"Embers and bats"};
function drawSettings(){
  const s=DATA.site,P=WikiTheme.PRESETS,T=s.theme,on=T?T.preset:"main",c=T||P.default,y=$("#form").scrollTop;
  const fld=(k,l,type)=>`<label>${l}<input data-s="${k}" value="${esc(s[k])}"${type?` type="${type}"`:""}></label>`,long=(k,l,rows,hint)=>`<label>${l}<textarea data-s="${k}" rows="${rows}">${esc(s[k])}</textarea>${hint?`<span class="hint">${hint}</span>`:""}</label>`;
  const swatch=(k,name,t)=>`<button type="button" class="preset" data-preset="${k}" aria-pressed="${on===k}"><i${t?` style="background:linear-gradient(${+t.angle||180}deg,${Wiki.hex(t.from)},${Wiki.hex(t.mid)},${Wiki.hex(t.to)});--dot:${Wiki.hex(t.accent)}"`:' class="same"'}></i>${name}</button>`;
  $("#form").innerHTML=`<header><h1>Settings</h1></header>
<section><h2>General</h2><div class="stack"><div class="pair">${fld("title","Wiki name")}${fld("discord","Discord invite","url")}</div><div class="pair">${fld("url","Web address of the wiki","url")}${fld("mainSite","Main website","url")}</div>${long("intro","Introduction on the front page",2)}${long("notice","Notice at the top of every page",2,"For news such as an event or downtime. Leave it empty to hide it.")}</div></section>
<section><h2>Theme</h2><p class="hint">Same as main website also follows its seasonal schedule. Anything else stays until you change it.</p><div class="presets">${swatch("main","Same as main website")}${Object.entries(P).map(([k,p])=>swatch(k,p.name,p)).join("")}${on==="custom"?swatch("custom","Your own",T):""}</div>
<details${on==="custom"?" open":""}><summary>Make your own theme</summary><div class="stack"><div class="colours">${[["from","Background, top"],["mid","Background, middle"],["to","Background, bottom"],["accent","Links and buttons"],["accent2","Second colour"]].map(([k,l])=>`<label>${l}<input type="color" data-th="${k}" value="${Wiki.hex(c[k])}"></label>`).join("")}</div><label>Effect in the scenery<select data-th="fx">${Object.entries(FX).map(([k,l])=>`<option value="${k}"${(c.fx||"none")===k?" selected":""}>${l}</option>`).join("")}</select></label></div></details></section>
<section><h2>Front page</h2><div class="stack"><fieldset><legend>Sections to show</legend>${Object.entries(Wiki.FRONT).map(([k,l])=>`<label class="check"><input type="checkbox" data-show="${k}"${(s.hide||[]).includes(k)?"":" checked"}> ${l}</label>`).join("")}</fieldset>
<label>Featured article<select data-s="featured"><option value="">None</option>${DATA.pages.filter(p=>Wiki.typeOf(p)!=="story").map(p=>`<option value="${esc(p.id)}"${s.featured===p.id?" selected":""}>${esc(p.name)}</option>`).join("")}</select></label>
${long("news","Latest in the story",6,"One item per line. Names link themselves, and [[Chapter 43]] links to a chapter.")}${long("facts","Did you know",7,"One item per line.")}</div></section>`;
  $("#form").scrollTop=y;
}
$("#form").addEventListener("input",e=>{
  if(CUR!=="settings")return;const s=DATA.site,d=e.target.dataset;
  if(d.s){s[d.s]=e.target.value;if(!s[d.s]&&d.s==="notice")delete s.notice}
  else if(d.th){const first=!s.theme||s.theme.preset!=="custom";s.theme=Object.assign({},s.theme||WikiTheme.PRESETS.default,{preset:"custom",[d.th]:e.target.value});delete s.theme.name;WikiTheme.use(s.theme);if(first&&e.target.type!=="color")drawSettings();else $$(".preset").forEach(b=>b.setAttribute("aria-pressed","false"))}
  else if(d.show){const h=new Set(s.hide||[]);e.target.checked?h.delete(d.show):h.add(d.show);if(h.size)s.hide=[...h];else delete s.hide}
  else return;
  changed();
});
$("#form").addEventListener("focusout",e=>{if(e.target.dataset.s==="title"&&!e.target.value.trim()){e.target.value=DATA.site.title=site().title;changed();toast("The wiki needs a name, so the old one was put back.",true)}});
$("#form").addEventListener("click",e=>{
  const b=e.target.closest("[data-preset]");if(!b)return;const k=b.dataset.preset;if(k==="custom")return;
  if(k==="main")delete DATA.site.theme;else{const t=Object.assign({},WikiTheme.PRESETS[k],{preset:k});delete t.name;DATA.site.theme=t}
  WikiTheme.use(DATA.site.theme);drawSettings();$(`[data-preset="${k}"]`).focus();changed();
});

/* ---------- community: votes, fan art and theories ---------- */
$("#commBtn").onclick=()=>openPage("community");
const newId=()=>"v-"+Date.now().toString(36);
function drawCommunity(){
  const P=DATA.polls=DATA.polls||[],G=DATA.gallery=DATA.gallery||[],y=$("#form").scrollTop,live=LIVE?(JSON.parse(LIVE).polls||[]).map(p=>p.id):[];
  const acts=(l,i,k,n)=>`<div class="acts"><button data-go="${k}Up" data-i="${i}"${i?"":" disabled"}>Move up</button><button class="danger" data-go="${k}Del" data-i="${i}">Delete ${n}</button></div>`;
  const vote=(p,i)=>`<div class="stack"><label>Question<input data-p="${i}" data-c="q" maxlength="120" value="${esc(p.q)}"></label><label>Answers, one per line<textarea data-p="${i}" data-c="options" rows="4">${esc((p.options||[]).join("\n"))}</textarea><span class="hint">${live.includes(p.id)?"People may have voted already. Votes stay with the line number, so fix spelling only. For different answers, start a new vote.":"Two to six answers work best."}</span></label><label class="check"><input type="checkbox" data-p="${i}" data-c="open"${p.open?" checked":""}> People can vote</label>${acts(P,i,"poll","vote")}</div>`;
  $("#form").innerHTML=`<header><h1>Community</h1></header>
<section><h2>Vote on the story</h2><p class="hint">The first vote is shown on the front page while it is open. Starting a new one closes the others and moves them to Earlier votes.</p><p><button data-go="pollAdd">Start a new vote</button></p>${P.length?vote(P[0],0):""}${P.length>1?`<details><summary>Earlier votes (${P.length-1})</summary>${P.slice(1).map((p,i)=>`<div class="entry">${vote(p,i+1)}</div>`).join("")}</details>`:""}</section>
<section><h2>Fan art and theories</h2><p class="hint">What people send arrives in your private Discord channel. To show something, save the picture or copy the text, then add it here.</p><div class="acts"><button data-go="artAdd">Add fan art</button><button data-go="theoryAdd">Add a theory</button></div><input type="file" id="fanFile" accept="image/*" hidden>
${G.map((x,i)=>`<div class="entry stack">${x.kind==="art"?`<img src="${esc(src(x.image))}" alt="">`:""}<div class="pair"><label>Title<input data-g="${i}" data-c="title" maxlength="80" value="${esc(x.title)}"></label><label>Made by<input data-g="${i}" data-c="by" maxlength="40" value="${esc(x.by)}"></label></div>${x.kind==="theory"?`<label>Theory<textarea data-g="${i}" data-c="text" rows="6">${esc(x.text)}</textarea></label>`:""}${acts(G,i,"item",x.kind==="art"?"fan art":"theory")}</div>`).join("")}</section>
<section><details><summary>Voting service</summary><label>Address<input type="url" data-s="service" value="${esc(DATA.site.service)}"><span class="hint">The Cloudflare service that counts votes and passes entries on to Discord. Leave this alone unless its address changes.</span></label></details></section>`;
  $("#form").scrollTop=y;
}
$("#form").addEventListener("input",e=>{
  if(CUR!=="community")return;const d=e.target.dataset,v=e.target.value;
  if(d.p!==undefined){const p=DATA.polls[+d.p];if(d.c==="open")p.open=e.target.checked;else p[d.c]=d.c==="options"?v.split("\n").map(x=>x.trim()).filter(Boolean):v}
  else if(d.g!==undefined)DATA.gallery[+d.g][d.c]=v;else if(d.s)DATA.site[d.s]=v;else return;
  changed();
});
$("#form").addEventListener("click",async e=>{
  const b=e.target.closest("[data-go]");if(!b||CUR!=="community")return;const g=b.dataset.go,i=+b.dataset.i,l=g.startsWith("poll")?DATA.polls:DATA.gallery;
  if(g==="artAdd")return $("#fanFile").click();
  if(g==="pollAdd"){DATA.polls.forEach(p=>p.open=false);DATA.polls.unshift({id:newId(),q:"",options:["Yes","No"],open:true})}
  if(g==="theoryAdd")DATA.gallery.unshift({kind:"theory",title:"",by:"",text:""});
  if(g.endsWith("Up"))l.splice(i-1,0,l.splice(i,1)[0]);
  if(g.endsWith("Del")){if(!await ask("Delete this?",g==="pollDel"?"The vote and its result disappear from the wiki.":"It disappears from the wiki when you publish.","Delete",true))return;l.splice(i,1)}
  drawCommunity();changed(true);if(g.endsWith("Add")){const f=$(g==="pollAdd"?"[data-p]":"[data-g]");f&&f.focus()}
});
async function addArt(f){const path=await picture(f);if(!path)return;DATA.gallery.unshift({kind:"art",title:"",by:"",image:path});drawCommunity();changed(true);$("[data-g]").focus()}

/* ---------- continue the story: the next chapter, from a new video ---------- */
let VIDEOS=[];
WikiTheme.main().then(c=>{VIDEOS=(c.videos||[]).filter(v=>v&&/^[\w-]{11}$/.test(v.id));if(DATA)showStatus()}).catch(()=>{});
function newVideos(){const i=VIDEOS.findIndex(v=>v.id===DATA.site.video),text=DATA.pages.filter(p=>Wiki.typeOf(p)==="story").map(p=>p.body).join("\n");return i<0?[]:VIDEOS.slice(i+1).filter(v=>!text.includes(v.id))}      // the main site lists its videos oldest first
$("#contBtn").onclick=async()=>{
  const fresh=newVideos(),acts=DATA.pages.filter(p=>Wiki.typeOf(p)==="story"),n=Math.max(0,...Wiki.prepare(DATA).chapters.map(c=>c.n))+1,actN=acts.length+1;
  const r=modal(`<h2 id="modalTitle">Continue the story</h2><p>${fresh.length?`${fresh.length===1?"There is a new video":`There are ${fresh.length} new videos`} on the main website that the story doesn't cover yet.`:"Every video on the main website is covered. You can still add a chapter."}</p>
<form id="contForm"><label>Video<select id="cVideo">${fresh.map(v=>`<option value="${esc(v.id)}">${esc(v.title||v.id)}</option>`).join("")}<option value="link">Paste a YouTube link</option><option value="">No video</option></select></label>
<label id="cLinkBox">YouTube link<input id="cLink" placeholder="https://youtu.be/…"></label>
<div class="pair"><label>Add it to<select id="cAct">${acts.map((p,i)=>`<option value="${esc(p.id)}"${i===acts.length-1?" selected":""}>${esc(p.name)}</option>`).join("")}<option value="new"${acts.length?"":" selected"}>A new act</option></select></label><label id="cNewBox">Name of act ${actN}<input id="cNew" maxlength="80"></label></div>
<label>Title of chapter ${n}<input id="cTitle" required maxlength="100"></label>
<label>What happened?<textarea id="cText" rows="8" required></textarea><span class="hint">Leave an empty line between paragraphs. Names turn into links by themselves.</span></label>
<label>One line for "Latest in the story" (optional)<input id="cNews" maxlength="200"><span class="hint">Goes to the top of that list on the front page, which keeps the newest five.</span></label>
<p id="cError" class="error" role="alert"></p><div class="end">${fresh.length?'<button type="button" id="cDone">Already covered</button>':""}<button type="button" id="cNo">Cancel</button><button class="go">Add chapter ${n}</button></div></form>`);
  const show=()=>{$("#cLinkBox").hidden=$("#cVideo").value!=="link";$("#cNewBox").hidden=$("#cAct").value!=="new"};
  if(!fresh.length)$("#cVideo").value="";show();$("#cVideo").onchange=$("#cAct").onchange=show;$("#cTitle").focus();
  $("#cNo").onclick=()=>closeModal(null);if(fresh.length)$("#cDone").onclick=()=>closeModal("done");
  $("#contForm").onsubmit=e=>{
    e.preventDefault();const val=k=>$(k).value.trim(),bad=t=>{$("#cError").textContent=t};let v=$("#cVideo").value;
    if(v==="link"){v=Wiki.videoOf(val("#cLink").split(/\s/)[0]);if(!v)return bad("That doesn't look like a YouTube video link.");v=v.id}
    if(!val("#cTitle")||!val("#cText"))return bad("Give the chapter a title and say what happened.");
    if($("#cAct").value==="new"&&!val("#cNew"))return bad("Give the new act a name.");
    closeModal({v,act:$("#cAct").value,name:val("#cNew"),title:val("#cTitle"),text:val("#cText"),news:val("#cNews")});
  };
  const v=await r;if(!v)return;
  if(v==="done"){DATA.site.video=VIDEOS[VIDEOS.length-1].id;changed(true);return toast("Marked as covered. Publish to save it.")}
  let p=DATA.pages.find(x=>x.id===v.act);
  if(!p){let k=actN;while(DATA.pages.some(x=>x.id==="story/act-"+k))k++;p={id:"story/act-"+k,name:`Act ${k}: ${v.name.replace(/^act \d+: */i,"")}`,tagline:"",aliases:[],color:"#3d5670",facts:[],summary:v.news||v.text.split(/\n{2,}/)[0],body:""};DATA.pages.splice(DATA.pages.map(Wiki.typeOf).lastIndexOf("story")+1,0,p)}
  const known=VIDEOS.find(x=>x.id===v.v);
  p.body=[p.body.trim(),`### ${n}. ${v.title}`,v.v?`https://youtu.be/${v.v}${known&&known.title?" "+known.title:""}`:"",v.text].filter(Boolean).join("\n\n");
  const ns=[...p.body.matchAll(/^### (\d+)\. /gm)].map(m=>+m[1]);if(!p.tagline||/^Chapters? \d+( to \d+)?$/.test(p.tagline))p.tagline=ns.length>1?`Chapters ${Math.min(...ns)} to ${Math.max(...ns)}`:`Chapter ${n}`;
  if(v.news)DATA.site.news=[`${v.news.replace(/[.\s]+$/,"")} ([[Chapter ${n}]]).`,...String(DATA.site.news||"").split("\n").filter(l=>l.trim())].slice(0,5).join("\n");
  if(known&&VIDEOS.indexOf(known)>VIDEOS.findIndex(x=>x.id===DATA.site.video))DATA.site.video=known.id;
  $("#filter").value="";changed(true);openPage(p.id);const b=$("#body");b.scrollTop=b.scrollHeight;b.scrollIntoView({block:"center"});toast(`Chapter ${n} was added to ${p.name}. Check it, then publish.`);
};

/* ---------- preview ---------- */
let shown=null;
function preview(){
  const f=$("#preview"),p=page()||(SPECIAL[CUR]?{id:SPECIAL[CUR]}:null);if(!p)return;
  let html;try{html=Wiki.renderPage(DATA,p.id,{file:x=>FILES[x]})}catch(e){console.error(e);return}
  const d=f.contentDocument;
  if(shown===p.id&&d&&d.querySelector("main")&&f.contentWindow.WikiSite){d.querySelector("main").innerHTML=new DOMParser().parseFromString(html,"text/html").querySelector("main").innerHTML;f.contentWindow.WikiSite.figures();f.contentWindow.WikiSite.front();f.contentWindow.WikiCommunity&&f.contentWindow.WikiCommunity.start();f.contentWindow.WikiTheme.use(DATA.site.theme);return}
  shown=p.id;f.onload=()=>f.contentDocument.addEventListener("click",e=>{const a=e.target.closest("a");if(!a)return;const h=a.getAttribute("href")||"";if(h.startsWith("#")){e.preventDefault();const x=f.contentDocument.getElementById(h.slice(1));x&&x.scrollIntoView();return}e.preventDefault();const m=a.href.match(/((?:story|characters|weapons|places|factions)\/[a-z0-9-]+)\//);if(m)openPage(m[1])},true);
  f.srcdoc=html.replace("<head>",`<head><base href="${esc(new URL(p.id==="home"?"../":"../"+p.id+"/",location.href).href)}">`);
}
$("#showPreview").onclick=e=>{const on=$("#app").classList.toggle("previewing");e.target.textContent=on?"Back to editing":"Preview";shown=null;preview()};

/* ---------- publishing ---------- */
const MADE=/^(characters|weapons|places|factions|story|quiz|community)\/|^assets\/(skins|img)\//;
$("#publish").onclick=async()=>{
  if(!TOKEN)return toast("Sign in with your GitHub token to publish. Your changes are kept in this browser: reload the page to sign in.",true);
  const w=(DATA.polls||[]).find(p=>!p.q.trim()||p.options.length<2);if(w){openPage("community");return toast("A vote needs a question and at least two answers.",true)}
  const b=Wiki.problems(DATA);if(b.length&&!await ask("Some links don't work",`${b.slice(0,4).map(x=>`${DATA.pages.find(p=>p.id===x.id).name} ${x.text}`).join(". ")}.`,"Publish anyway",false,"Go back"))return;
  busy=true;showStatus();
  try{
    const s=site(),R=`/repos/${s.repo}`,br=encodeURIComponent(s.branch),sent=ser(DATA),data=JSON.parse(sent);
    const head=(await gh(`${R}/git/ref/heads/${br}`)).object.sha,commit=await gh(`${R}/git/commits/${head}`),tree=await gh(`${R}/git/trees/${commit.tree.sha}?recursive=1`);
    if(tree.truncated)throw new Error("GitHub couldn't list all the wiki's files, so nothing was changed.");
    const have={};tree.tree.forEach(x=>{if(x.type==="blob")have[x.path]=x.sha});
    if(have["wiki.json"]!==BASE&&!await ask("The wiki changed while you were editing","Someone published a newer version since you opened the editor. Publishing now replaces their version with yours. To keep theirs, cancel and reload the page.","Replace it with mine",true)){busy=false;return showStatus()}
    const files=Wiki.buildAll(data);files["wiki.json"]=sent;
    const next=[],used=new Set(Object.keys(files));
    for(const[p,c]of Object.entries(files)){const sha=await blobSha(c);if(have[p]!==sha)next.push({path:p,mode:"100644",type:"blob",content:c})}
    for(const m of sent.matchAll(/assets\/(?:skins|img)\/[\w.-]+/g))used.add(m[0]);
    for(const p of used)if(MADE.test(p)&&p.startsWith("assets/")&&!have[p]){if(!FILES[p])throw new Error(`The picture ${p} is missing. Add it again, then publish.`);const u=FILES[p];next.push({path:p,mode:"100644",type:"blob",sha:(await gh(`${R}/git/blobs`,{content:u.slice(u.indexOf(",")+1),encoding:"base64"})).sha})}
    Object.keys(have).forEach(p=>{if(MADE.test(p)&&!used.has(p))next.push({path:p,mode:"100644",type:"blob",sha:null})});
    if(next.length){
      const t=await gh(`${R}/git/trees`,{base_tree:commit.tree.sha,tree:next}),c=await gh(`${R}/git/commits`,{message:"Update the wiki from the editor",tree:t.sha,parents:[head]});
      await gh(`${R}/git/refs/heads/${br}`,{sha:c.sha},"PATCH");
    }
    BASE=await blobSha(sent);LIVE=sent;quota=false;busy=false;
    changed(true);toast("Published. The wiki updates in a minute or two.");       // new pictures stay in FILES, so the preview works until they are online
  }catch(e){
    console.error(e);busy=false;showStatus();
    toast(e.status===401?"GitHub signed you out. Reload the page and sign in again; your changes are kept.":e.status===422||e.status===409?"Someone else published at the same moment. Press Publish again.":`Nothing was published. ${e.message==="Failed to fetch"?"Couldn't reach GitHub.":e.message} Your changes are kept.`,true);
  }
};
const saved=keep("sessionStorage","wikiToken")||keep("localStorage","wikiToken");
if(saved)start(saved,false).catch(e=>{      // a token that may not save stays filled in, so it can be fixed on GitHub and tried again
  if(e.status===401){keep("sessionStorage","wikiToken",null);keep("localStorage","wikiToken",null)}$("#loginError").textContent=e.status===401?"Your sign-in has expired. Paste a new token.":e.status===403?e.message:"Couldn't sign you in automatically. Try again.";$("#token").value=e.status===401?"":saved});
