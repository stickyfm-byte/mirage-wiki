/* Turns wiki.json into finished pages. Used by the editor (admin/) and by build.mjs, so both always make the same pages. */
(function(root){
"use strict";
const TYPES={
  story:{name:"Story",one:"Act",lead:"The whole storyline, from ykni's first hunt to kingstqn's return."},
  characters:{name:"Characters",one:"Character",lead:"Everyone who has fought, schemed, died or come back on Mirage."},
  weapons:{name:"Weapons",one:"Weapon or item",lead:"The weapons, exploits and pearls that decide who gets their way."},
  places:{name:"Places",one:"Place",lead:"From Spawn to the far edge of the world, and what lies underneath it."},
  factions:{name:"Factions",one:"Faction",lead:"Kingdoms, councils and armies, and who they answer to."}
};
const ICONS={
mace:["..........bbb...",".........baaab..","........baccaab.",".......bacccaaab",".......baccaaaab",".......baaaaaaab","........baaaaab.",".......hhbaaab..","......hhh.bbb...",".....hhh........","....hhh.........","...hhh..........","..hhh...........",".hhh............",".hh.............","................"],
spear:["............bbbb","..........bbaccb",".........baaccab",".........bacca.b","........baacaab.","........hbaaab..",".......hh.bbb...","......hh........",".....hh.........","....hh..........","...hh...........","..hh............",".hh.............","hh..............","h...............","................"],
sword:[".............bb.","............bcab","...........bcaab","..........bcaab.",".........bcaab..","........bcaab...",".......bcaab....","..hh..bcaab.....","..hhhbcaab......","...hhhaab.......","....hhhb........","...hhhhh........","..hhh.hhh.......",".hhh...hh.......",".hh.............","................"],
unknown:["................","....cccccc......","...ccaaaacc.....","..ccaa..aacc....","..cca....acc....","..aa.....acc....",".........acc....","........acc.....",".......acc......","......acc.......","......cca.......","......aaa.......","................","......ccc.......","......cca.......","......aaa......."],
rod:["............hh..","...........hh.b.","..........hh..b.",".........hh...b.","........hh....b.",".......hh.....b.","......hh......b.",".....hh.......b.","....hh........b.","...hh.........b.","..hh........c.c.",".aaa........ccc.","aaa..........c..","aa..............","................","................"],
cannon:["................","...........aab..","..........aaccb.",".........aacccb.","........aaccab..",".......aaccab...","......aaccab....",".....aaccab.....","....aaccab......","...haacab.......","..hhhaab........",".hhhhhhhh.......",".hbhhhhbh.......",".hhhhhhhhhh.....","..bb....bb......","................"],
pearl:["................",".....bbbbb......","...bbaaaaabb....","..baaaaaaaaab...","..baccaaaaaab...",".baaccaaaaaaab..",".baaaaaabbaaab..",".baaaaabbbbaab..",".baaaaabbbbaab..",".baaaaaabbaaab..","..baaaaaaaaab...","..baaaaaaaaab...","...bbaaaaabb....",".....bbbbb......","................","................"],
shard:[".......bb.......","......baab......","......bacab.....",".....baacab.....",".....baccaab....","....baaccaab....","....baacc.aab...","...baaac.caab...","...baa.cccaaab..","....bab.ccaaab..","....baaacaaab...",".....baacaab....","......bacab.....","......baab......",".......bb.......","................"],
tower:["................",".aa..aaaa..aa...",".aa..aaaa..aa...",".aaaaaaaaaaaa...","..baaaaaaaab....","..baaccccaab....","..baacbbcaab....","..baacbbcaab....","..baaaaaaaab....","..baaaaaaaab....","..baaaccaaab....","..baacbbcaab....","..baacbbcaab....","..baacbbcaab....",".hhhhhhhhhhhh...","................"],
peak:["................",".......cc.......","......cccc......",".....ccccac.....",".....cacaaa.....","....caaaaaab....","...aaaaaabaa.c..","...aaabaaaaabcc.","..aaabaaaaaaaaab",".aaaaaaaabaaaaab",".aabaaaaaaaabaab","aaaaaaabaaaaaaab","hhhhhhhhhhhhhhhh","..hhhhhhhhhhhh..","................","................"],
house:["................",".......bb.......","......baab......",".....baaaab.....","....baaaaaab....","...baaaaaaaab...","..baaaaaaaaaab..",".bbbbbbbbbbbbbb.","..acccccccccca..","..accbbcchhcca..","..accbbcchhcca..","..accccccchhca..","..acccccchhcca..",".hhhhhhhhhhhhhh.","................","................"],
banner:["..hh............","..hhaaaaaaaaaa..","..hhaaaaaaaaaa..","..hhaaaccaaaaa..","..hhaaccccaaaa..","..hhaccbbccaaa..","..hhaccbbccaaa..","..hhaaccccaaaa..","..hhaaaccaaaaa..","..hhaaaaaaaaaa..","..hhaaaa..aaaa..","..hhaaa....aaa..","..hhaa......aa..","..hh............","..hh............","..hh............"]
};
const V="9";      // raise this when a file in assets/ changes, so nobody keeps an old copy (also in admin/index.html)
const OPACITY={a:.78,b:.48,c:1,h:.62};
function icon(name){
  const g=ICONS[name]||ICONS.shard;let r="";
  g.forEach((row,y)=>{for(let x=0;x<row.length;){const c=row[x];let n=1;while(row[x+n]===c)n++;if(c!==".")r+=`<rect x="${x}" y="${y}" width="${n}" height="1" opacity="${OPACITY[c]}"/>`;x+=n}});
  return `<svg class="icon" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}

const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const typo=s=>String(s==null?"":s).replace(/'/g,"’").replace(/(^|[\s(\[*—])"/g,"$1“").replace(/"/g,"”");
const slug=s=>String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||"")?c:"#3d5670";
const typeOf=p=>p.id.split("/")[0];
const safeUrl=u=>/^(https?:\/\/|mailto:|#|\.{0,2}\/)[^\s"<>]*$/i.test(u)&&!/^\/\//.test(u)?u:"";
const VIDEO=/^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])\S*(?: +(.+))?$/;      // a YouTube link on its own line, with a title after it if you like
const videoOf=line=>{const m=String(line||"").trim().match(VIDEO);return m?{id:m[1],title:m[2]||""}:null};
const thumb=id=>`https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
/* everything that needs to know about every page: names to link, chapters, who appears where */
function prepare(data){
  const pages=data.pages,byId={},names={},chapters=[];
  pages.forEach(p=>{byId[p.id]=p;[p.name].concat(p.aliases||[]).forEach(n=>{n=typo(n).trim();if(n&&!names[n])names[n]=p.id})});
  pages.filter(p=>typeOf(p)==="story").forEach(p=>{
    String(p.body||"").split(/^(?=### )/m).forEach(part=>{const m=part.match(/^### (\d+)\. (.+)/);if(m)chapters.push({n:+m[1],title:typo(m[2].trim()),page:p.id,text:typo(part.slice(m[0].length)),video:part.split("\n").map(videoOf).find(Boolean)||null,who:new Set()})});
  });
  const list=Object.keys(names).sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  const re=list.length?new RegExp("(?<![\\w@/])(?:"+list.join("|")+")(?!\\w)","g"):/(?!)/g;
  chapters.forEach(c=>{for(const m of c.text.matchAll(re))c.who.add(names[m[0]])});
  const lower={};Object.keys(names).forEach(n=>lower[n.toLowerCase()]=names[n]);
  return{data,pages,byId,names,lower,chapters,re};
}
function find(W,name){
  const k=typo(name).trim(),m=k.match(/^chapter (\d+)$/i);
  if(m){const c=W.chapters.find(c=>c.n===+m[1]);return c?{id:c.page,hash:"#chapter-"+c.n,title:c.title}:null}
  const id=W.names[k]||W.lower[k.toLowerCase()]||(W.byId[k]?k:null);return id?{id,hash:""}:null;
}

/* one line of text: [[Name]], [text](url), **bold**, *italic*, and every known name links itself (once per paragraph) */
function inline(W,ctx,raw){
  const kept=[],keep=h=>"\u0001"+(kept.push(h)-1)+"\u0002",seen=new Set();
  const a=(t,text)=>`<a class="ref" href="${ctx.root}${t.id}/${t.hash||""}"${t.title?` title="${esc(t.title)}"`:""}>${esc(text)}</a>`;
  let s=typo(raw)
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(m,n,t)=>{const f=find(W,n);if(!f)return keep(`<span class="missing">${esc(t||n)}</span>`);if(!f.hash)seen.add(f.id);return keep(a(f,t||n))})
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,t,u)=>{u=safeUrl(u.replace(/’/g,"'"));return u?keep(`<a href="${esc(u)}"${/^http/i.test(u)?' rel="noopener"':""}>${esc(t)}</a>`):t})
    .replace(W.re,m=>{const id=W.names[m];if(id===ctx.id||seen.has(id))return m;seen.add(id);return keep(a({id},m))});
  s=esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*([^*\s][^*]*)\*/g,"<em>$1</em>");
  return s.replace(/\u0001(\d+)\u0002/g,(m,i)=>kept[i]);
}
function blocks(W,ctx,body,toc=[],used={}){
  const out=[];
  String(body||"").replace(/\r/g,"").split(/\n{2,}/).forEach(b=>{
    b=b.replace(/^\n+|\n+$/g,"");if(!b.trim())return;
    const lines=b.split("\n");let m;
    if((m=lines[0].match(/^(#{2,4}) (.+)/))){
      const lv=m[1].length,ch=m[2].match(/^(\d+)\. (.+)/),isCh=ctx.type==="story"&&lv===3&&ch;
      let id=isCh?"chapter-"+ch[1]:slug(m[2].replace(/\[\[|\]\]/g,""))||"section";if(used[id])id+="-"+(++used[id]);else used[id]=1;
      const text=typo(isCh?ch[2]:m[2].replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(x,n,t)=>t||n));
      if(lv<4)toc.push({id,text,n:isCh?ch[1]:"",sub:lv===3&&!isCh});
      out.push(isCh?`<h2 id="${id}" class="chapter">${ch[1]}. ${esc(text)}</h2>`:`<h${ctx.type==="story"&&lv===4?3:lv} id="${id}">${esc(text)}</h${ctx.type==="story"&&lv===4?3:lv}>`);
      if(lines.length>1)out.push(...blocks(W,ctx,lines.slice(1).join("\n"),toc,used).html);
    }else if(lines.length===1&&(m=videoOf(b))){
      out.push(`<a class="video" href="https://www.youtube.com/watch?v=${m.id}" rel="noopener"><img src="${thumb(m.id)}" alt="" loading="lazy" width="480" height="270"><span><b>${esc(typo(m.title||"Watch the video"))}</b><small>Watch on YouTube</small></span></a>`);
    }else if((m=b.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))){
      out.push(`<figure><img src="${esc(ctx.file(m[2]))}" alt="${esc(m[1])}" loading="lazy">${m[1]?`<figcaption>${inline(W,ctx,m[1])}</figcaption>`:""}</figure>`);
    }else if(lines.every(l=>/^- /.test(l)))out.push(`<ul>${lines.map(l=>`<li>${inline(W,ctx,l.slice(2))}</li>`).join("")}</ul>`);
    else if(lines.every(l=>/^\d+\. /.test(l)))out.push(`<ol>${lines.map(l=>`<li>${inline(W,ctx,l.replace(/^\d+\. /,""))}</li>`).join("")}</ol>`);
    else if(lines.every(l=>/^>/.test(l)))out.push(`<blockquote>${lines.map(l=>inline(W,ctx,l.replace(/^> ?/,""))).join("<br>")}</blockquote>`);
    else if(/^note: /i.test(b))out.push(`<p class="note">${inline(W,ctx,b.slice(6))}</p>`);
    else if(lines.some(l=>/^(- |#{2,4} |> )/.test(l)||videoOf(l))&&lines.length>1){            // someone forgot the blank line: split where the kind of line changes
      const parts=[[]];lines.forEach((l,i)=>{const k=x=>/^- /.test(x)?1:/^> /.test(x)?2:/^#{2,4} /.test(x)||videoOf(x)?3+i:0;if(i&&k(l)!==k(lines[i-1]))parts.push([]);parts[parts.length-1].push(l)});
      if(parts.length>1){out.push(...blocks(W,ctx,parts.map(x=>x.join("\n")).join("\n\n"),toc,used).html)}else out.push(`<p>${lines.map(l=>inline(W,ctx,l)).join("<br>")}</p>`);
    }else out.push(`<p>${lines.map(l=>inline(W,ctx,l)).join("<br>")}</p>`);
  });
  return{html:out,toc};
}

function shell(W,o){
  const s=W.data.site,r=o.root,url=(s.url||"").replace(/\/?$/,"/"),title=o.title?`${o.title} | ${s.title}`:s.title,main=safeUrl(s.mainSite||"").replace(/\/?$/,"/");
  const menu=t=>{const l=W.pages.filter(p=>typeOf(p)===t);return `<li><a href="${r}${t}/"${o.type===t?' aria-current="page"':""}>${TYPES[t].name}</a><ul>${l.slice(0,8).map(p=>`<li><a href="${r}${p.id}/">${esc(typo(p.name))}</a></li>`).join("")}${l.length>8?`<li><a href="${r}${t}/">See all ${l.length}</a></li>`:""}</ul></li>`};
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(typo(title))}</title>
<meta name="description" content="${esc(typo(o.desc||s.intro))}">
<meta name="theme-color" content="#031827">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(s.title)}">
<meta property="og:title" content="${esc(typo(o.title||s.title))}">
<meta property="og:description" content="${esc(typo(o.desc||s.intro))}">
${s.url?`<meta property="og:url" content="${esc(url+o.path)}"><meta property="og:image" content="${esc(url)}assets/card.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${esc(url+o.path)}">
`:""}<link rel="icon" href="${r}assets/mirage-icon.png">
<link rel="preload" href="${r}assets/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/style.css?v=${V}">
<link rel="stylesheet" href="${r}assets/ticks.css?v=${V}">
<script src="${r}assets/theme.js?v=${V}" data-site="${esc(main)}"${s.theme?` data-theme="${esc(JSON.stringify(s.theme))}"`:""}></script>
<script src="${r}assets/scene.js?v=${V}" defer></script>
<script src="${r}assets/site.js?v=${V}" defer></script>
${o.live?`<script src="${r}assets/community.js?v=${V}" defer></script>
`:""}</head>
<body data-root="${r}"${o.live?` data-service="${esc(safeUrl(s.service||""))}"`:""}>
<a class="skip" href="#main">Skip to the page</a>
<div class="gradient-bg" aria-hidden="true"></div>
<div class="scenery" aria-hidden="true"><canvas class="hero-scene" data-scene="kingdoms"></canvas></div>
<header class="wikihead">
<div class="wrap"><a class="wordmark" href="${r||"./"}" aria-label="${esc(s.title)} front page"><img src="${r}assets/mirage-logo.png" alt="Mirage SMP" width="362" height="170"><span>Wiki</span></a>
${safeUrl(s.discord||"")?`<a class="discord" href="${esc(s.discord)}" rel="noopener">Discord</a>`:""}
<nav aria-label="Wiki"><ul class="menu">${Object.keys(TYPES).map(menu).join("")}<li><a href="${r}community/"${o.type==="community"?' aria-current="page"':""}>Community</a><ul><li><a href="${r}community/#vote">Vote on the story</a></li><li><a href="${r}quiz/">Which character are you?</a></li><li><a href="${r}community/#fan-art">Fan art</a></li><li><a href="${r}community/#theories">Theories</a></li></ul></li></ul></nav>
<div class="search" role="search"><input type="search" placeholder="Search ${W.pages.length} pages" aria-label="Search the wiki" autocomplete="off"><div class="results" hidden></div></div></div>
</header>
<div class="wrap page">
<main id="main" class="panel">
${String(s.notice||"").trim()?`<p class="notice">${inline(W,context(r,null,o.opt),s.notice.trim())}</p>
`:""}${o.main}
</main>
<aside class="rail" aria-label="More on the wiki">
<section class="panel"><h2>Main characters</h2><ul class="faces">${W.pages.filter(p=>typeOf(p)==="characters").slice(0,8).map(p=>`<li><a href="${r}${p.id}/">${portrait(p,context(r,null,o.opt))}${esc(typo(p.name))}</a></li>`).join("")}</ul></section>
<section class="panel"><h2>The story so far</h2><ol>${W.pages.filter(p=>typeOf(p)==="story").map(p=>`<li><a href="${r}${p.id}/">${esc(typo(p.name).replace(/^Act \d+: /,""))}</a></li>`).join("")}</ol></section>
</aside>
</div>
<footer><div class="wrap">
<img src="${r}assets/mirage-logo.png" alt="Mirage SMP" width="150" height="70">
<p>${Object.keys(TYPES).map(t=>`<a href="${r}${t}/">${TYPES[t].name}</a>`).join("")}<a href="${esc(main)}">Mirage SMP website</a><a href="${r}community/">Community</a><a href="${r}characters/" data-random>Random page</a><a href="${r}admin/">Editor login</a></p>
<small>© Mirage Productions. Minecraft is a trademark of Mojang Studios.</small>
</div></footer>
</body>
</html>
`;
}
const figure=(p,ctx,cls,label)=>`<canvas class="fig ${cls}" data-color="${hex(p.color)}"${p.skin?` data-skin="${esc(ctx.file(p.skin))}"`:""}${label?` tabindex="0" role="img" aria-label="${esc(label)}"`:' aria-hidden="true"'}></canvas>`;
const portrait=(p,ctx)=>p.hidden?`<span class="face">${icon("unknown")}</span>`:p.skin||!p.image?figure(p,ctx,"face"):`<span class="face"><img src="${esc(ctx.file(p.head||p.image))}" alt=""${p.head?"":' class="zoom"'}></span>`;
const picture=(p,ctx,cls,label)=>p.image?`<img class="pic${typeOf(p)==="characters"?" person":""}" src="${esc(ctx.file(p.image))}" alt="${label?esc(p.name):""}">`:p.hidden?icon("unknown"):typeOf(p)==="characters"?figure(p,ctx,cls,label):p.sprite&&p.flat?`<img class="item flat${label?" hero":""}" src="${esc(ctx.file(p.sprite))}" alt="${label?esc(p.name):""}">`:p.sprite?`<canvas class="fig item${label?" hero":""}" data-item="${esc(ctx.file(p.sprite))}"${label?` tabindex="0" role="img" aria-label="${esc(p.name)}. Drag or use the arrow keys to turn it."`:' aria-hidden="true"'}></canvas>`:icon(p.icon);
function context(root,id,opt){return{root,id,type:id?id.split("/")[0]:"",file:f=>(opt&&opt.file&&opt.file(f))||(/^https?:/i.test(f)?safeUrl(f):root+String(f).replace(/^[./]+/,""))}}

/* the table at the foot of every page that links to everything else */
const navbox=(W,r,id)=>`<details class="navbox" open><summary>${esc(typo(W.data.site.title))}</summary><table>${Object.keys(TYPES).map(t=>`<tr><th scope="row"><a href="${r}${t}/">${TYPES[t].name}</a></th><td><ul>${W.pages.filter(p=>typeOf(p)===t).map(p=>`<li>${p.id===id?`<b aria-current="page">${esc(typo(p.name))}</b>`:`<a href="${r}${p.id}/">${esc(typo(p.name))}</a>`}</li>`).join("")}</ul></td></tr>`).join("")}</table></details>`;
const pagehead=(crumb,name,extra)=>`<header class="pagehead"><div>${crumb}<h1>${esc(typo(name))}</h1></div>${extra||""}</header>`;
function contents(toc){
  if(toc.length<3)return "";let n=0,m=0;
  return `<details class="toc" open><summary>Contents</summary><ul>${toc.map(x=>{if(x.sub)m++;else{n++;m=0}return `<li${x.sub?' class="sub"':""}><a href="#${x.id}"><span>${x.n||(x.sub?n+"."+m:n)}</span> ${esc(x.text)}</a></li>`}).join("")}</ul></details>`;
}
function entity(W,p,opt){
  const t=typeOf(p),r="../../",ctx=context(r,p.id,opt),b=blocks(W,ctx,p.body),html=b.html,toc=b.toc;
  const same=W.pages.filter(x=>typeOf(x)===t),i=same.indexOf(p),story=t==="story";
  const ch=story?[]:W.chapters.filter(c=>c.who.has(p.id));
  if(ch.length){toc.push({id:"appearances",text:"Appearances",n:""});html.push(`<h2 id="appearances">Appearances</h2>`,`<ul class="appear">${W.pages.filter(a=>ch.some(c=>c.page===a.id)).map(a=>`<li><a href="${r}${a.id}/">${esc(typo(a.name))}</a><ul>${ch.filter(c=>c.page===a.id).map(c=>`<li><a href="${r}${a.id}/#chapter-${c.n}">Chapter ${c.n}: ${esc(c.title)}</a></li>`).join("")}</ul></li>`).join("")}</ul>`)}
  if(story)html.unshift(p.image?`<figure class="banner"><img src="${esc(ctx.file(p.image))}" alt=""></figure>`:"",`<p>${inline(W,ctx,p.summary)}</p>`);
  const at=html.findIndex(x=>/^<h2/.test(x));html.splice(at<0?html.length:at,0,contents(toc));
  const facts=(p.facts||[]).filter(f=>f[0]||f[1]);
  const drag=t==="characters"&&!p.image;
  const box=story?"":`<aside class="infobox" aria-label="${esc(p.name)} at a glance"><h2>${esc(typo(p.name))}</h2>${p.hidden?"":`<figure${p.image&&t!=="characters"?' class="photo"':""}>${p.image&&t!=="characters"?`<a href="${esc(ctx.file(p.image))}">${picture(p,ctx,"hero",p.name)}</a>`:picture(p,ctx,"hero",`${p.name}'s ${p.skin?"skin. Drag or use the arrow keys to turn it.":"skin has not been added yet."}`)}${p.tagline?`<figcaption>${esc(typo(p.tagline))}</figcaption>`:""}</figure>`}${facts.length?`<h3>${drag||t==="characters"?"Character information":"Information"}</h3><dl>${facts.map(f=>`<div><dt>${esc(typo(f[0]))}</dt><dd>${inline(W,ctx,f[1])}</dd></div>`).join("")}</dl>`:""}</aside>`;
  const step=(x,rel,word)=>x?`<a rel="${rel}" href="${r}${x.id}/"><small>${word}</small>${esc(typo(x.name))}</a>`:"<span></span>";
  const main=`<article class="${t}">
${pagehead(`<p class="in">in: <a href="../">${TYPES[t].name}</a></p>`,p.name,`<a class="button" href="${r}admin/#${p.id}">Edit</a>`)}
<div class="text">
${box}
${html.filter(Boolean).join("\n")}
</div>
${story?`<nav class="pager" aria-label="Acts">${step(same[i-1],"prev","Previous act")}${step(same[i+1],"next","Next act")}</nav>`:""}
${navbox(W,r,p.id)}
</article>`;
  return shell(W,{root:r,path:p.id+"/",type:t,title:p.name,desc:p.summary,main,opt});
}
const tiles=(list,ctx,words)=>`<ul class="tiles${words?" worded":""}">${list.map(p=>`<li><a href="${ctx.root}${p.id}/"><span class="stage">${picture(p,ctx,"stand")}</span><span class="cap"><b>${esc(typo(p.name))}</b>${words?`<small>${esc(typo(words==="long"?p.summary:p.tagline))}</small>`:""}</span></a></li>`).join("")}</ul>`;
function acts(W,ctx,full){return `<ol class="acts">${W.pages.filter(p=>typeOf(p)==="story").map(p=>{const cs=W.chapters.filter(c=>c.page===p.id);return `<li><h3><a href="${ctx.root}${p.id}/">${esc(typo(p.name))}</a></h3><p>${esc(typo(p.summary))}</p>${full?`<ul>${cs.map(c=>`<li><a href="${ctx.root}${p.id}/#chapter-${c.n}">Chapter ${c.n}: ${esc(c.title)}</a></li>`).join("")}</ul>`:""}</li>`}).join("")}</ol>`}
function listing(W,t,opt){
  const ctx=context("../",null,opt),list=W.pages.filter(p=>typeOf(p)===t),T=TYPES[t];
  return shell(W,{root:"../",path:t+"/",type:t,title:T.name,desc:T.lead,opt,main:`${pagehead(`<p class="in">Category, ${list.length} pages</p>`,T.name)}
<div class="text wide"><p>${esc(typo(T.lead))}</p>
${t==="story"?acts(W,ctx,true):tiles(list,ctx,t==="characters"?"short":"long")}</div>
${navbox(W,"../")}`});
}
/* the newest chapter, and the newest video of the main site (site.js fills that in, so a new video shows up by itself) */
function next(W,ctx){
  const c=W.chapters.slice().sort((a,b)=>b.n-a.n)[0];if(!c)return"";
  const act=W.byId[c.page],pic=c.video?thumb(c.video.id):act.image?ctx.file(act.image):"",line=c.text.split(/\n{2,}/).map(x=>x.trim()).find(x=>x&&!videoOf(x)&&!/^(!\[|#|>|- |note: )/i.test(x))||act.summary;
  return `<section class="cont" data-seen="${esc(W.data.site.video)}"><div class="sechead"><h2>Continue the story</h2><a href="${act.id}/">${esc(typo(act.name).replace(/:.*/,""))}</a></div><div class="nexts"><a class="next" href="${act.id}/#chapter-${c.n}">${pic?`<img src="${esc(pic)}" alt="" width="480" height="270">`:""}<span><small>Newest chapter</small><b>Chapter ${c.n}: ${esc(c.title)}</b><span>${esc(plainText(line))}</span></span></a><a class="next" data-latest rel="noopener" hidden></a></div></section>`;
}
const plainText=t=>String(t).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(m,n,x)=>x||n).replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/\*+/g,"").replace(/\s+/g," ");
const FRONT={continue:"Continue the story",community:"Vote and quiz",featured:"Featured article",news:"Latest in the story",characters:"Characters",story:"The story",places:"Places",weapons:"Weapons and items",factions:"Factions",facts:"Did you know"};
function home(W,opt){
  const ctx=context("",null,opt),s=W.data.site,on=k=>!(s.hide||[]).includes(k),of=t=>W.pages.filter(p=>typeOf(p)===t),cast=of("characters"),first=of("story")[0],get=id=>W.byId[id],f=get(s.featured)||cast[0],lines=x=>String(x||"").split("\n").map(l=>l.trim()).filter(Boolean);
  const sec=(t,name,inner)=>!on(t)?"":`<section><div class="sechead"><h2>${name}</h2><a href="${t}/">See all ${of(t).length}</a></div>${inner}</section>`,bullets=x=>`<ul>${lines(x).map(l=>`<li>${inline(W,ctx,l)}</li>`).join("")}</ul>`;
  const lead=p=>String(p.body||"").split(/^## /m)[0].split(/\n{2,}/).map(x=>x.trim()).filter(x=>x&&!/^(note: |>|!\[|#)/i.test(x)).slice(0,1).map(x=>`<p>${inline(W,Object.assign({},ctx,{id:p.id}),x)}</p>`).join("");
  const leaders=p=>{const x=(p.facts||[]).find(x=>/^leaders?$/i.test(x[0]));return x?[...new Set([...typo(x[1]).matchAll(W.re)].map(m=>W.names[m[0]]))].map(get).filter(x=>typeOf(x)==="characters").slice(0,2):[]};
  const pictured=of("places").slice().sort((a,b)=>!!b.image-!!a.image);
  return shell(W,{root:"",path:"",opt,live:true,main:`<div class="welcome"><h1>Welcome to the ${esc(typo(s.title))}</h1><p>${esc(typo(s.intro))}</p><p class="go">${first?`<a class="button primary" href="${first.id}/">Start with Act 1</a>`:""}<a class="button" data-resume hidden></a><a class="button" href="characters/">Browse characters</a></p></div>
<div class="text wide front">
${on("continue")?next(W,ctx):""}
${on("community")?`<section class="join">${W.data.polls&&W.data.polls[0]&&W.data.polls[0].open?poll(W.data.polls[0],"well",true):""}${quizCard(W,ctx)}</section>`:""}
<div class="pairs">
${f&&on("featured")?`<section class="well"><h2>Featured article</h2><a class="feat" href="${f.id}/">${picture(f,ctx,"stand")}</a><h3><a href="${f.id}/">${esc(typo(f.name))}</a></h3>${lead(f)}<p><a href="${f.id}/">Read more</a></p></section>`:""}
${lines(s.news).length&&on("news")?`<section class="well"><h2>Latest in the story</h2>${bullets(s.news)}</section>`:""}
</div>
${sec("characters","Characters",`<ul class="people">${cast.map(p=>`<li><a href="${p.id}/">${portrait(p,ctx)}<span>${esc(typo(p.name))}</span></a></li>`).join("")}</ul>`)}
${sec("story","The story",acts(W,ctx,false))}
${sec("places","Places",tiles(pictured.slice(0,12),ctx))}
${sec("weapons","Weapons and items",tiles(of("weapons").slice(0,6),ctx))}
${sec("factions","Factions",`<ul class="sides">${of("factions").map(p=>{const l=leaders(p);return `<li><a href="${p.id}/"><span class="faces2">${l.length?l.map(x=>portrait(x,ctx)).join(""):icon(p.icon)}</span><span><b>${esc(typo(p.name))}</b><small>${l.length?"Led by "+l.map(x=>esc(typo(x.name))).join(" and "):esc(typo(p.tagline))}</small></span></a></li>`}).join("")}</ul>`)}
${lines(s.facts).length&&on("facts")?`<section class="well"><h2>Did you know</h2>${bullets(s.facts)}</section>`:""}
</div>`});
}
function notFound(W){
  // served from any depth, so it works out where the wiki lives before loading anything
  return shell(W,{root:"/",path:"404.html",title:"Page not found",main:`${pagehead("","Page not found")}<div class="text"><p>There is no page at this address. It may have been renamed or removed.</p><p><a class="button" href="/">Go to the front page</a></p></div>`})
    .replace("<head>",`<head>\n<script>document.write('<base href="'+(/\\.github\\.io$/.test(location.hostname)?"/"+location.pathname.split("/")[1]+"/":"/")+'">')</script>`)
    .replace(/(href|src)="\/(?!\/)/g,'$1="./').replace('data-root="/"','data-root="./"');
}
function searchIndex(W){
  return JSON.stringify(W.pages.map(p=>[p.id+"/",typo(p.name),TYPES[typeOf(p)].one,(p.aliases||[]).join(" "),typo(p.summary),hex(p.color)])
    .concat([["quiz/","Which Mirage character are you?","Quiz","personality test","","#3d5670"],["community/","Vote, fan art and theories","Community","poll fanart drawing","","#3d5670"]],W.chapters.map(c=>[c.page+"/#chapter-"+c.n,c.title,"Chapter "+c.n,"",typo(W.byId[c.page].name),hex(W.byId[c.page].color)])));
}
/* ---------- community: votes, quiz, fan art and theories (assets/community.js brings them to life) ---------- */
const poll=(p,cls,quiet)=>`<div class="poll ${cls||""}" data-poll="${esc(p.id)}"${p.open?" data-open":""}${quiet?" hidden":""}><h3>${esc(typo(p.q))}</h3><ul>${(p.options||[]).map((o,i)=>`<li><button type="button" data-choice="${i}" disabled><span>${esc(typo(o))}</span><b></b></button></li>`).join("")}</ul><p class="state" role="status">Voting isn’t available right now.</p></div>`;
const cast=W=>((W.data.quiz||{}).results||[]).map(r=>({r,p:W.byId["characters/"+r.id]})).filter(x=>x.p);
const quizCard=(W,ctx)=>cast(W).length>1?`<a class="well quizcard" href="${ctx.root}quiz/"><span class="faces2">${cast(W).slice(0,5).map(x=>portrait(x.p,ctx)).join("")}</span><b>Which Mirage character are you?</b><span>Answer ${W.data.quiz.questions.length} questions and find out.</span></a>`:"";
function community(W,opt){
  const ctx=context("../",null,opt),polls=(W.data.polls||[]).filter(p=>p.q),g=W.data.gallery||[],art=g.filter(x=>x.kind==="art"&&x.image),th=g.filter(x=>x.kind==="theory"),by=x=>x.by?`<small>by ${esc(typo(x.by))}</small>`:"";
  return shell(W,{root:"../",path:"community/",title:"Community",type:"community",live:true,opt,desc:"Vote on the story, find out which Mirage character you are, and share your fan art and theories.",main:`${pagehead("","Community")}<div class="text wide community">
<section id="vote"><h2>Vote on the story</h2>${polls.length?poll(polls[0]):"<p>There is no vote at the moment. A new one opens after the next video.</p>"}${polls.length>1?`<details class="old"><summary>Earlier votes</summary>${polls.slice(1).map(p=>poll(p)).join("")}</details>`:""}</section>
${quizCard(W,ctx)}
<section id="fan-art"><h2>Fan art</h2>${art.length?`<ul class="gallery">${art.map(x=>`<li><figure><a href="${esc(ctx.file(x.image))}"><img src="${esc(ctx.file(x.image))}" alt="${esc(x.title||"Fan art")}" loading="lazy"></a><figcaption><b>${esc(typo(x.title||"Untitled"))}</b>${by(x)}</figcaption></figure></li>`).join("")}</ul>`:"<p>No fan art yet. Yours could be the first.</p>"}</section>
<section id="theories"><h2>Theories</h2>${th.length?th.map(x=>`<article class="well theory"><h3>${esc(typo(x.title||"Untitled"))}</h3>${by(x)}${blocks(W,ctx,x.text).html.join("")}</article>`).join(""):"<p>No theories yet. What do you think happens next?</p>"}</section>
<section id="send"><h2>Send yours in</h2><p class="closed">Sending isn’t available right now.${safeUrl(W.data.site.discord||"")?` You can share your work in <a href="${esc(W.data.site.discord)}" rel="noopener">our Discord</a>.`:""}</p>
<form class="well" hidden novalidate><p>The Mirage team looks at everything and chooses what goes on this page.</p>
<div class="kinds" role="radiogroup" aria-label="What are you sending?"><label><input type="radio" name="kind" value="art" checked> Fan art</label><label><input type="radio" name="kind" value="theory"> A theory</label></div>
<label>Name to show with it<input name="name" maxlength="40" autocomplete="off"><small>Use your Minecraft or Discord name, not your real name.</small></label>
<label>Title<input name="title" maxlength="80" autocomplete="off"></label>
<div data-for="art"><label for="send-file">Your picture</label><div class="add"><input id="send-file" name="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-describedby="send-what"><span class="shot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><img alt="" hidden><i class="tk"><svg viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3.4 8.6l3 3L12.6 5"/></svg></i></span><span id="send-what"><b>Choose a picture</b><small>PNG, JPG or WebP<span class="mouse">, or drop it here</span></small></span><button type="button" hidden>Remove</button></div></div>
<label><span data-for="art">Anything to add? (optional)</span><span data-for="theory">Your theory</span><textarea name="text" rows="6" maxlength="3000"></textarea></label>
<label class="trap" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="agree"><input type="checkbox" name="agree"> I’m 13 or older, I made this myself, and Mirage may show it on its website and Discord with the name above.</label>
<p class="error" role="alert"></p><button class="button primary">Send</button><p class="hint">Your entry goes to a private channel on the Mirage Discord. See the <a href="${esc(safeUrl(W.data.site.mainSite||""))}legal/#privacy">Privacy Policy</a>.</p></form></section>
</div>`});
}
function quiz(W,opt){
  const ctx=context("../",null,opt),c=cast(W),Q=(W.data.quiz||{}).questions||[],data={ids:c.map(x=>x.r.id),to:Q.map(q=>q.a.map(a=>a.to))};
  return shell(W,{root:"../",path:"quiz/",title:"Which Mirage character are you?",type:"community",live:true,opt,desc:`Answer ${Q.length} questions and find out which Mirage character you are.`,main:`${pagehead(`<p class="in">in: <a href="../community/">Community</a></p>`,"Which Mirage character are you?")}<div class="text wide quiz" data-quiz="${esc(JSON.stringify(data))}">
<p>Pick the answer that sounds most like you. There are no wrong ones.</p>
<form>${Q.map((q,i)=>`<fieldset${i?" hidden":""}><legend><small>Question ${i+1} of ${Q.length}</small>${esc(typo(q.q))}</legend>${q.a.map((a,k)=>`<button type="button" data-a="${k}">${esc(typo(a.t))}</button>`).join("")}${i?'<button type="button" class="back">Back</button>':""}</fieldset>`).join("")}<noscript><p>The quiz needs JavaScript to work out your result.</p></noscript></form>
<section class="all"><h2>Everyone you could be</h2><ul class="people">${c.map(x=>`<li><a href="${esc(x.r.id)}/">${portrait(x.p,ctx)}<span>${esc(typo(x.p.name))}</span></a></li>`).join("")}</ul></section></div>`});
}
// one page per result, so a shared link shows that character in Discord
function result(W,x,opt){
  const ctx=context("../../",null,opt),n=typo(x.p.name);
  return shell(W,{root:"../../",path:`quiz/${x.r.id}/`,title:`I got ${x.p.name}! Which Mirage character are you?`,type:"community",live:true,opt,desc:x.r.text,main:`<div class="text wide outcome" data-name="${esc(x.p.name)}"><div class="who">${picture(x.p,ctx,"hero",true)}</div><div><p class="in" data-lead>Quiz result</p><h1>${esc(n)}</h1><p>${esc(typo(x.r.text))}</p>
<p class="go"><a class="button primary" href="../../${x.p.id}/">Read about ${esc(n)}</a><button type="button" class="button" data-share hidden>Share my result</button><a class="button" href="../" data-take>Take the quiz</a></p><p class="state" role="status"></p></div></div>`});
}
/* every generated file, by path */
function buildAll(data,opt){
  const W=prepare(data),f={"index.html":home(W,opt),"404.html":notFound(W),"assets/search.json":searchIndex(W)};
  Object.keys(TYPES).forEach(t=>f[t+"/index.html"]=listing(W,t,opt));
  W.pages.forEach(p=>f[p.id+"/index.html"]=entity(W,p,opt));
  f["community/index.html"]=community(W,opt);f["quiz/index.html"]=quiz(W,opt);cast(W).forEach(x=>f[`quiz/${x.r.id}/index.html`]=result(W,x,opt));
  const u=(data.site.url||"").replace(/\/?$/,"/");
  f["sitemap.xml"]=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[""].concat(Object.keys(TYPES).map(t=>t+"/"),["community/","quiz/"],W.pages.map(p=>p.id+"/")).map(x=>`<url><loc>${esc(u+x)}</loc></url>`).join("\n")}\n</urlset>\n`;
  return f;
}
/* problems worth telling the editor about */
function problems(data){
  const W=prepare(data),out=[];
  W.pages.forEach(p=>{for(const m of String(p.body||"").matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g))if(!find(W,m[1]))out.push({id:p.id,text:`links to "${m[1]}", which doesn't exist`})});
  return out;
}
root.Wiki={TYPES,FRONT,videoOf,ICONS:Object.keys(ICONS),icon,esc,typo,slug,hex,typeOf,prepare,find,buildAll,problems,
  renderPage:(data,id,opt)=>{const W=prepare(data);return id==="home"?home(W,opt):id==="community"?community(W,opt):TYPES[id]?listing(W,id,opt):entity(W,W.byId[id],opt)}};
if(typeof module!=="undefined")module.exports=root.Wiki;
})(typeof window!=="undefined"?window:globalThis);
