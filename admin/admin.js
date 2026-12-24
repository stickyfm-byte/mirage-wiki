/* Mirage Wiki editor: edits wiki.json, rebuilds the pages with ../assets/render.js and commits what changed to GitHub. */
"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=Wiki.esc,clone=o=>JSON.parse(JSON.stringify(o)),ser=o=>JSON.stringify(o,null,1)+"\n",norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const keep=(where,k,v)=>{try{if(v===undefined)return window[where].getItem(k);v===null?window[where].removeItem(k):window[where].setItem(k,v);return true}catch(e){return v===undefined?null:false}};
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
  if(!r.ok){const e=new Error((j&&j.message)||"GitHub answered with error "+r.status);e.status=r.status;throw e}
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
  CUR=DATA.pages.some(p=>p.id===location.hash.slice(1))?location.hash.slice(1):DATA.pages[0]&&DATA.pages[0].id;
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
function showStatus(){const d=DATA&&dirty();$("#state").textContent=busy?"Publishing…":d?"Unpublished changes":TOKEN?"Everything is published":"Not signed in";$("#publish").disabled=busy||!d;$("#undoAll").hidden=!d;const c=DATA.pages.filter(p=>Wiki.typeOf(p)==="characters");$("#skinCount").textContent=`${c.filter(p=>p.skin||p.image||p.hidden).length}/${c.length}`}
addEventListener("beforeunload",e=>{if(DATA&&(busy||(quota&&dirty())))e.preventDefault()});
$("#undoAll").onclick=async()=>{if(await ask("Discard all your changes?","Everything goes back to the published wiki, including skins you added. This can't be undone.","Discard changes",true)){DATA=JSON.parse(LIVE);FILES={};if(!page())CUR=DATA.pages[0].id;keep("localStorage","wikiDraft",null);drawAll()}};

/* ---------- page list ---------- */
const page=()=>DATA.pages.find(p=>p.id===CUR);
function drawAll(){drawList();drawForm();showStatus();preview()}
function drawList(){
  const q=norm($("#filter").value);
  $("#pages").innerHTML=Object.entries(Wiki.TYPES).map(([t,T])=>{const l=DATA.pages.filter(p=>Wiki.typeOf(p)===t&&(!q||norm(p.name+(p.aliases||[]).join("")).includes(q)));
    return q&&!l.length?"":`<h2>${T.name}<button data-add="${t}">Add</button></h2>${l.map(p=>`<a href="#${esc(p.id)}"${p.id===CUR?' aria-current="page"':""}>${esc(p.name)}${t==="characters"&&!p.skin&&!p.image&&!p.hidden?"<small>no skin</small>":""}</a>`).join("")}`}).join("")||'<p class="hint">No page has that name.</p>';
}
$("#filter").oninput=drawList;
$("#pages").onclick=e=>{const a=e.target.closest("a"),b=e.target.closest("[data-add]");if(a){e.preventDefault();openPage(a.getAttribute("href").slice(1))}if(b)add(b.dataset.add)};
function openPage(id){if(!DATA.pages.some(p=>p.id===id))return;CUR=id;history.replaceState(null,"","#"+id);drawList();drawForm();preview();$("#form").scrollTop=0}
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
  const p=page(),t=p&&Wiki.typeOf(p),f=$("#form");if(!p){f.innerHTML="<p>Choose a page on the left, or add one.</p>";return}
  const fld=(k,label,hint,v)=>`<label>${label}<input data-k="${k}" value="${esc(v===undefined?p[k]:v)}">${hint?`<span class="hint">${hint}</span>`:""}</label>`;
  f.innerHTML=`<header><h1>${esc(p.name)}</h1><div class="acts"><button data-do="up">Move up</button><button data-do="down">Move down</button><button class="danger" data-do="delete">Delete page</button></div></header>
${`<div class="skinbox" data-drop>${p.image?`<img src="${esc(src(p.image))}" alt="">`:t==="characters"?`<canvas class="fig stand" data-color="${Wiki.hex(p.color)}"${p.skin?` data-skin="${esc(src(p.skin))}"`:""}></canvas>`:p.sprite&&p.flat?`<img class="item flat" style="image-rendering:pixelated" src="${esc(src(p.sprite))}" alt="">`:p.sprite?`<canvas class="fig item" data-item="${esc(src(p.sprite))}"></canvas>`:`<span style="width:110px;color:var(--cyan)">${t==="story"?"":Wiki.icon(p.icon)}</span>`}
<div><b>${p.image?"Showing your picture":t==="characters"?p.skin?"Skin added":"No skin yet":p.sprite?p.flat?"Showing the item texture":"Showing the item in 3D":t==="story"?"No picture yet":"Showing a pixel icon"}</b><p class="hint">${t==="characters"?"Drop the skin's PNG file here, or a picture or render to show instead.":t==="weapons"?"Drop the item's Minecraft texture here (16×16 or 32×32 PNG) to show it in 3D, or any other picture.":t==="story"?"Shown at the top of this act.":"Drop a screenshot here to replace the icon."}</p><div class="acts"><button data-do="pickArt">Choose a file</button>${p.image||p.skin||p.sprite?`<button class="danger" data-do="dropArt">Remove ${p.image?"picture":p.skin?"skin":"item"}</button>`:""}</div>${t==="characters"?`<label class="check"><input type="checkbox" id="hidden"${p.hidden?" checked":""}> Never shown: leave out the preview</label>`:""}</div></div>`}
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
  const b=e.target.closest("button");if(!b)return;const p=page(),d=b.dataset.do,i=+b.dataset.i;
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
$("#form").addEventListener("change",async e=>{if(e.target.id==="hidden"){const p=page();if(e.target.checked)p.hidden=true;else delete p.hidden;drawList();return changed()}const f=e.target.files&&e.target.files[0];if(!f)return;if(e.target.id==="artFile")await art(page(),f);if(e.target.id==="bodyFile"){const path=await picture(f);if(path)insert(`\n\n![Describe the picture here](${path})\n\n`)}e.target.value=""});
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
async function art(p,f){
  const u=await read(f),s=await size(u);if(!s)return toast(`${f.name} isn't a picture this browser can open.`,true);
  if(Wiki.typeOf(p)==="characters"&&isSkin(f,s))await setSkin(p,u);else{const path=await picture(f);if(!path)return;if(Wiki.typeOf(p)==="weapons"&&f.type==="image/png"&&s.h<=64&&s.w%s.h===0){p.sprite=path;delete p.image;delete p.flat}else p.image=path;delete p.head}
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

/* ---------- wiki settings ---------- */
$("#siteBtn").onclick=async()=>{
  const s=DATA.site,F=[["title","Wiki name"],["intro","Introduction on the front page"],["url","Web address of the wiki"],["mainSite","Main website"],["discord","Discord invite"]],pick=(k,l,ok)=>`<label>${l}<select name="${k}"><option value="">None</option>${DATA.pages.filter(ok).map(p=>`<option value="${esc(p.id)}"${s[k]===p.id?" selected":""}>${esc(p.name)}</option>`).join("")}</select></label>`,long=(k,l)=>`<label>${l}<textarea name="${k}" rows="6">${esc(s[k])}</textarea></label>`;
  const r=modal(`<h2 id="modalTitle">Wiki settings</h2><form id="siteForm">${F.map(([k,l])=>`<label>${l}<input name="${k}" value="${esc(s[k])}"${k==="title"?" required":/url|mainSite|discord/.test(k)?' type="url"':""}></label>`).join("")}<h3>Main page</h3><div class="pair">${pick("featured","Featured article",p=>Wiki.typeOf(p)!=="story")}${pick("picture","Featured picture",p=>p.image&&Wiki.typeOf(p)!=="characters")}</div>${long("news","Latest in the story")}${long("facts","Did you know")}<p class="hint">One item per line. Names link themselves, and [[Chapter 43]] links to a chapter.</p><div class="end"><button type="button" id="siteNo">Cancel</button><button class="go">Save</button></div></form>`);
  $("#siteNo").onclick=()=>closeModal(null);$("#siteForm").onsubmit=e=>{e.preventDefault();closeModal(Object.fromEntries(new FormData(e.target)))};
  const v=await r;if(v){Object.assign(s,v);changed()}
};

/* ---------- preview ---------- */
let shown=null;
function preview(){
  const f=$("#preview"),p=page();if(!p)return;
  let html;try{html=Wiki.renderPage(DATA,p.id,{file:x=>FILES[x]})}catch(e){console.error(e);return}
  const d=f.contentDocument;
  if(shown===p.id&&d&&d.querySelector("main")&&f.contentWindow.WikiSite){d.querySelector("main").innerHTML=new DOMParser().parseFromString(html,"text/html").querySelector("main").innerHTML;f.contentWindow.WikiSite.figures();return}
  shown=p.id;f.onload=()=>f.contentDocument.addEventListener("click",e=>{const a=e.target.closest("a");if(!a)return;const h=a.getAttribute("href")||"";if(h.startsWith("#")){e.preventDefault();const x=f.contentDocument.getElementById(h.slice(1));x&&x.scrollIntoView();return}e.preventDefault();const m=a.href.match(/((?:story|characters|weapons|places|factions)\/[a-z0-9-]+)\//);if(m)openPage(m[1])},true);
  f.srcdoc=html.replace("<head>",`<head><base href="${esc(new URL("../"+p.id+"/",location.href).href)}">`);
}
$("#showPreview").onclick=e=>{const on=$("#app").classList.toggle("previewing");e.target.textContent=on?"Back to editing":"Preview";shown=null;preview()};

/* ---------- publishing ---------- */
const MADE=/^(characters|weapons|places|factions|story)\/|^assets\/(skins|img)\//;
$("#publish").onclick=async()=>{
  if(!TOKEN)return toast("Sign in with your GitHub token to publish. Your changes are kept in this browser: reload the page to sign in.",true);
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
if(saved)start(saved,false).catch(e=>{if(e.status===401){keep("sessionStorage","wikiToken",null);keep("localStorage","wikiToken",null)}$("#loginError").textContent=e.status===401?"Your sign-in has expired. Paste a new token.":"Couldn't sign you in automatically. Try again.";$("#token").value=e.status===401?"":saved});
