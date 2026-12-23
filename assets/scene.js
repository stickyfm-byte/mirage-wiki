/*
 * Mirage scenes: block landscapes on a horizon with a rippling reflection, like a real mirage.
 * <canvas data-scene="home|kingdoms|worlds|arena|works|beacons">. One canvas pixel per block, scaled up
 * by CSS, so it stays cheap. Colours come from the site theme. Each scene pauses while off screen.
 */
(function(){
  "use strict";
  var still=matchMedia("(prefers-reduced-motion: reduce)");
  var LEVEL={ok:"85,232,138",warn:"241,199,108",bad:"255,123,123",unknown:"160,178,188"};

  function scene(canvas){
    var ctx=canvas.getContext("2d"),host=canvas.parentNode,kind=canvas.dataset.scene;
    var land=document.createElement("canvas"),g=land.getContext("2d");
    var cols=0,top=0,rows=0,sky=0,wide=true,textEdge=0,textRows=0,specks=[],windows=[],live=[],css={violet:"154,139,255"},visible=true,last=0,raf=0;

    // Repeatable randomness, so every visit shows the same place.
    var seed=7,rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647};
    var ink=function(name,a){return "rgba("+(css[name]||name)+","+a+")"};
    // y counts up from the horizon
    var on=function(c,x,y,w,h,colour){c.fillStyle=colour;c.fillRect(Math.round(x),top-Math.round(y+h),Math.round(w),Math.round(h))};
    var box=function(x,y,w,h,c){on(g,x,y,w,h,c)};

    // Nothing may stand behind the words: left of textEdge the land stays under textRows.
    function cap(x){return x<textEdge?textRows:1e4}
    function ridge(height,step,colour,shape){
      var h=height*.6;
      for(var x=0;x<cols;x+=step){
        h+=(rnd()-.5)*height*.32;h=Math.max(height*.25,Math.min(height,h));
        box(x,0,step,Math.min(cap(x),Math.max(2,Math.round(h*shape(x/cols)/2)*2)),colour);
      }
    }
    function pine(x,y,s,c){
      while(s>1&&y+s*2+5>cap(x-s))s--;
      if(y+s*2+5>cap(x-s))return;
      box(x,y,1,2,c);for(var i=0;i<s;i++)box(x-(s-i),y+2+i*2,(s-i)*2+1,2,c);box(x,y+2+s*2,1,2,c)}
    // Christmas tree, with baubles and a star
    function fir(x,s){
      pine(x,3,s,ink("surface",1));
      for(var i=1;i<s;i++)for(var b=-(s-i)+(i%2);b<=s-i;b+=4)box(x+b,5+i*2,1,1,ink((b+i)%3?"accent":"sand",.95));
      box(x-1,5+s*2,3,3,ink("accent",1));box(x,4+s*2,1,5,ink("accent",1));
    }
    // Snow settles on the highest solid block of every column
    function settle(){
      var im=g.getImageData(0,0,cols,top),d=im.data,dark=function(p){return d[p+3]>200&&d[p]<70&&d[p+1]<70&&d[p+2]<90};
      for(var x=0;x<cols;x++)for(var y=0;y<top;y++){
        var p=(y*cols+x)*4;
        if(!dark(p))continue;
        for(var k=0,n=rnd()>.72?2:1;k<n&&y+k<top;k++){var q=p+k*cols*4;d[q]=236;d[q+1]=246;d[q+2]=250;d[q+3]=235}
        break;
      }
      g.putImageData(im,0,0);
    }
    function bats(cx,s){
      [[-52,96,1],[-34,84,0],[44,92,1],[60,78,0],[-14,104,0]].forEach(function(b){
        var x=cx+b[0]*s,y=b[1]*s,c=ink("surface",1);
        box(x-1,y,3,2,c);box(x-4,y+(b[2]?2:1),3,1,c);box(x+2,y+(b[2]?2:1),3,1,c);box(x-5,y+(b[2]?1:2),1,1,c);box(x+5,y+(b[2]?1:2),1,1,c);
      });
    }
    function win(x,y){windows.push([Math.round(x),Math.round(y),rnd()])}
    function flag(x,y,h){box(x,y,1,h,ink("surface",1));box(x+1,y+h-3,5,3,ink("sand",.95));box(x+1,y+h-2,3,1,ink("accent",.95))}
    function tower(x,w,h,roof,base,o){
      o=o||{};var c=ink(o.tone||"surface",1),edge=ink("accent",o.tone?.16:.32);
      box(x,base,w,h,c);box(x,base,1,h,edge);                                 // lit edge
      if(roof==="spire"){
        for(var i=0,rw=w+2;rw>0;i++,rw-=2){box(x-1+i,base+h+i*3,rw,3,c);box(x-1+i,base+h+i*3,1,3,edge)}
        if(!o.tone)flag(x+Math.floor(w/2),base+h+Math.ceil((w+2)/2)*3,7);
      }else if(roof){
        box(x-1,base+h,w+2,2,c);
        for(var k=-1;k<w+1;k+=4)box(x+k,base+h+2,2,2,c);
        box(x-1,base+h,1,4,edge);
      }
      if(w<6)return;
      var n=Math.max(1,Math.floor((w-2)/6)),gap=(w-n*2)/(n+1);
      for(var y=base+h-7;y>(o.from||base+6);y-=9)for(var j=0;j<n;j++)if(rnd()>.3)win(x+gap*(j+1)+j*2,y);
    }
    function castle(cx,s,tone){
      var b=8,c=ink(tone||"surface",1),w=function(v){return Math.max(3,Math.round(v*s))},o={tone:tone};
      [[74,3],[62,3],[52,2]].reduce(function(y,r){box(cx-w(r[0]),y,w(r[0])*2,r[1],c);return y+r[1]},0);   // its hill
      tower(cx-w(46),w(11),w(24),"flat",b,o);tower(cx+w(36),w(11),w(28),"spire",b,o);
      box(cx-w(40),b,w(80),w(15),c);for(var x=-w(40);x<w(40);x+=4)box(cx+x,b+w(15),2,2,c);                 // outer wall
      tower(cx-w(27),w(11),w(43),"spire",b,o);tower(cx+w(15),w(12),w(37),"flat",b,o);
      tower(cx-w(10),w(20),w(52),"flat",b,{tone:tone,from:b+w(20)});tower(cx-w(4),w(9),w(70),"spire",b,{tone:tone,from:b+w(54)});
      var gw=Math.max(2,Math.round(3.5*s)),lit=ink("accent",tone?.55:.92);
      box(cx-gw,b,gw*2,w(9),lit);box(cx-gw+1,b+w(9),gw*2-2,1,lit);
      if(!tone&&css.fx==="snow")fir(cx+Math.round(63*s),Math.max(5,Math.round(11*s)));
      if(!tone)[-60,-55,-66,50,58,64].forEach(function(p,i){pine(cx+Math.round(p*s),3,3+i%3,c)});
    }
    function sun(cx,cy,r){
      [[1.75,.05],[1.35,.07],[1,.2]].forEach(function(l){
        var R=r*l[0];g.fillStyle=ink("accent",l[1]);
        for(var y=-R;y<R;y+=2){var half=Math.round(Math.sqrt(Math.max(0,R*R-(y+1)*(y+1)))/2)*2;g.fillRect(Math.round(cx-half),Math.round(top-cy+y),half*2,2)}
      });
    }
    function tent(cx,w,h){
      if(cap(cx-w/2-3)<1e4)return;
      var c=ink("surface",1);
      box(cx-w/2,3,w,h*.45,c);
      for(var i=0;i<w;i+=6)box(cx-w/2+i,3,3,h*.45,ink("sand",.42));
      for(var y=0,half=w/2+2;half>0;y+=2,half-=3)box(cx-half,3+h*.45+y,half*2,2,y%4?c:ink("accent",.5));
      flag(cx,3+h*.45+Math.ceil((w/2+2)/3)*2,6);
    }
    function ground(shape){
      ridge(46,5,ink("surface2",.5),shape);ridge(27,4,ink("surface",.55),shape);
      for(var i=0;i<cols/14;i++){var px=rnd()*cols;pine(px,2+4*shape(px/cols),2+Math.floor(rnd()*3),ink("surface",.8))}
      ridge(8,3,ink("surface",.85),function(){return 1});
    }

    var draw={
      home:function(cx,s){sun(cx+(wide?18:10)*s,58*s,40*s);ground(shape);castle(Math.round(cx),s)},
      kingdoms:function(cx,s){
        sun(cx-34*s,62*s,34*s);ridge(46*s,5,ink("surface2",.5),shape);
        if(wide)castle(Math.round(Math.max(cols*.52,textEdge+22*s)),s*.42,"far");
        castle(Math.round(cols*(wide?.925:.86)),s*.5,"far");
        ridge(20,4,ink("surface",.6),shape);ridge(8,3,ink("surface",.85),function(){return 1});
        castle(Math.round(cx),s*.94);
      },
      worlds:function(cx,s){sun(cx+22*s,50*s,34*s);ground(function(t){return .3+.7*t});castle(Math.round(cx),s)},
      arena:function(cx,s){
        ground(shape);
        var c=ink("surface",1),w=function(v){return Math.round(v*s)},x;
        [[62,17],[49,30],[36,40]].forEach(function(t,n){                         // three tiers of seats
          box(cx-w(t[0]),3,w(t[0])*2,w(t[1]),c);
          for(x=-w(t[0]);x<w(t[0]);x+=4)box(cx+x,3+w(t[1]),2,2,c);
          box(cx-w(t[0]),3,1,w(t[1]),ink("accent",.32));
          for(x=-w(t[0])+5;x<w(t[0])-5;x+=8)if(rnd()>.12)win(cx+x,w(t[1])-5);
          [-1,1].forEach(function(d){flag(cx+d*w(t[0]-3)-(d>0?3:0),5+w(t[1]),8)});
        });
        box(cx-5,3,10,10,ink("accent",.92));box(cx-4,13,8,1,ink("accent",.92));
        if(wide){tent(cx-w(88),20,18);tent(cx-w(114),14,13);tent(cx+w(84),18,16)}
        live=[[cx-w(50),w(86),"accent",0],[cx+w(8),w(100),"sand",1.1],[cx+w(58),w(80),"accent",2.1]];    // fireworks
      },
      works:function(cx,s){
        sun(cx+34*s,46*s,26*s);ground(shape);
        var c=ink("surface",1),w=function(v){return Math.round(v*s)},pole=ink("accent",.42),x,y;
        [[62,3],[52,3]].reduce(function(b,r){box(cx-w(r[0]),b,w(r[0])*2,r[1],c);return b+r[1]},0);
        for(x=0;x<w(44);x+=2)box(cx-w(40)+x,6,2,w(26)+Math.round((x<w(24)?x*.5:w(24)*.5)+rnd()*5),c);     // walls still going up
        for(y=w(12);y<w(34);y+=9)for(x=5;x<w(36);x+=8)win(cx-w(40)+x,y);
        for(x=-w(44);x<=w(8);x+=8)box(cx+x,6,1,w(56),pole);                       // scaffolding
        for(y=w(18);y<w(62);y+=w(14))box(cx-w(46),y,w(56),1,pole);
        tower(cx+w(46),w(12),w(34),"spire",6);
        var mast=cx+w(26),high=w(88);                                             // crane
        for(y=6;y<high;y+=2)box(mast+(y%4?1:0),y,3,2,c);box(mast,6,1,high,pole);
        box(mast-w(66),high,w(92),3,c);box(mast-w(66),high+3,w(92),1,pole);box(mast+w(18),high-5,7,5,c);box(mast-1,high+3,6,6,c);
        live=[[mast-w(56),mast-w(20),high]];
      },
      beacons:function(){
        ground(shape);
        var levels=(canvas.dataset.levels||"unknown").split(","),n=levels.length,from=wide?Math.max(.5,(textEdge+8)/cols):.12,to=wide?.93:.88;
        live=levels.map(function(level,i){
          var x=Math.round(cols*(n>1?from+(to-from)*i/(n-1):(from+to)/2)),h=wide?Math.round(top*(i%2?.36:.5)):Math.max(14,Math.round(sky*(i%2?.45:.62))-10),w=wide?11:9,c=ink("surface",1);
          box(x-w,0,w*2+1,4,c);tower(x-(w-1)/2,w,h,"flat",4);
          box(x-3,h+8,7,2,c);
          return [x,h+10,level];
        });
      }
    };
    var shape=function(t){return wide?.22+.78*Math.pow(t,1.3):.6+.4*Math.abs(t-.5)*2};   // low land behind the text

    function build(){
      var st=getComputedStyle(document.documentElement);css.fx=document.documentElement.dataset.fx;
      ["accent","surface","surface2"].forEach(function(n){css[n]=st.getPropertyValue("--"+n).trim()});
      var a=css.surface.split(",").map(Number),b=css.surface2.split(",").map(Number);
      css.far=a.map(function(v,i){return Math.round((v+b[i])/2)}).join(",");
      var probe=document.createElement("i");probe.style.color="var(--sand)";host.append(probe);css.sand=getComputedStyle(probe).color.replace(/[^\d,]/g,"");probe.remove();
      var W=canvas.clientWidth,H=canvas.clientHeight;
      if(!W||!H)return;
      wide=W>900;
      var cell=wide?Math.max(4,Math.round(W/300)):3,panel=kind==="home"&&host.querySelector(".server-panel"),copy=host.querySelector(".hero-copy,article"),room=H;
      var horizon=panel?panel.offsetTop-(wide?72:46):kind==="worlds"?H*.5:H-(wide?92:56);
      var words=copy?horizon-copy.offsetTop-copy.offsetHeight-10:H,after=host.querySelector(".after");
      if(after)words=Math.min(words,after.offsetTop+parseFloat(getComputedStyle(after).paddingTop)-horizon-10);   // the reflection has words too
      if(!wide)room=words;                                                        // on phones the scene sits under the text
      cols=Math.ceil(W/cell);top=Math.max(20,Math.round(horizon/cell));rows=Math.ceil(H/cell);
      sky=Math.min(top,Math.round(room/cell));                                     // rows free above the horizon
      canvas.width=land.width=cols;canvas.height=rows;land.height=top;
      seed=7;windows=[];live=[];
      textEdge=wide&&copy?Math.ceil(((W-host.clientWidth)/2+copy.offsetLeft+copy.offsetWidth+20)/cell):0;
      textRows=Math.max(2,Math.floor(words/cell));
      var cx=cols*(kind==="worlds"?(wide?.7:.5):wide?.755:.5),size=wide?Math.min(1.12,(top-(kind==="worlds"?4:14))/118):Math.min(.85,cols/150,room/cell/114,(top-4)/114);
      if(wide){                                                                   // fit the building beside the words
        var half=kind==="arena"?66:50;
        size=Math.min(size,(cols-textEdge)/(half*2));cx=Math.max(cx,textEdge+half*size);
      }
      draw[kind](cx,size);
      if(css.fx==="snow")settle();
      if(css.fx==="embers")bats(cx,size);
      specks=[];for(var i=0;i<26;i++)specks.push([textEdge+rnd()*(cols-textEdge),rnd(),.4+rnd()*.8,rnd()*6]);
    }

    var action={
      arena:function(t){
        live.forEach(function(f){
          var p=((t+f[3])%3.2)/3.2,x=f[0]+Math.round(Math.sin(Math.floor((t+f[3])/3.2)*7.3)*9),y=f[1];
          if(p<.25)return on(ctx,x,10+(y-10)*(p/.25),1,3,ink(f[2],.9));            // going up
          var q=(p-.25)/.75,r=13*(1-Math.pow(1-q,3)),fade=1-q*q;
          for(var i=0;i<16;i++){var a=i/16*Math.PI*2,k=i%2?1:.62;on(ctx,x+Math.cos(a)*r*k,y+Math.sin(a)*r*k-q*q*7,2,2,ink(i%2?f[2]:"255,255,255",.95*fade))}
        });
      },
      works:function(t){
        var c=live[0];if(!c)return;
        var k=(Math.sin(t*.35)+1)/2,x=Math.round(c[0]+(c[1]-c[0])*k),drop=Math.round(14+10*(Math.sin(t*.5)+1)),y=c[2]-drop;
        on(ctx,x,y,1,drop,ink("accent",.55));on(ctx,x-3,y-6,7,6,ink("sand",.9));on(ctx,x-3,y-1,7,1,ink("accent",.95));
      },
      beacons:function(t){
        live.forEach(function(b,i){
          var x=b[0],y=b[1],c=LEVEL[b[2]]||LEVEL.unknown,f=Math.round(Math.sin(t*6+i*2)*1.2);
          if(b[2]==="bad"){                                                       // gone out: only smoke
            for(var s=0;s<5;s++){var p=(t*.35+s/5)%1;on(ctx,x+Math.sin(t+s*2)*2,y+p*22,2,2,ink("190,200,205",.4*(1-p)))}
            on(ctx,x-2,y,5,1,"rgba("+c+",.9)");return;
          }
          var end=top-sky,beam=ctx.createLinearGradient(0,top-y,0,end);beam.addColorStop(0,"rgba("+c+",.42)");beam.addColorStop(1,"rgba("+c+",0)");
          ctx.fillStyle=beam;ctx.fillRect(x-1,end,3,top-y-end);ctx.globalAlpha=.4;ctx.fillRect(x-3,end,7,top-y-end);ctx.globalAlpha=1;
          on(ctx,x-3,y,7,3,"rgba("+c+",.95)");on(ctx,x-2,y+3,5,2+f,"rgba("+c+",.95)");on(ctx,x-1,y+5+f,3,2,"rgba("+c+",.8)");on(ctx,x-1,y,3,3,"rgba(255,255,255,.85)");
        });
      }
    };

    function paint(t){
      ctx.clearRect(0,0,cols,rows);
      ctx.drawImage(land,0,0);
      windows.forEach(function(w){on(ctx,w[0],w[1],2,3,ink("accent",.72+.28*Math.sin(t*1.3+w[2]*40)))});
      if(action[kind])action[kind](t);
      // the last few rows above the horizon already bend in the heat
      for(var a=1;a<7;a++){var d0=Math.round(Math.sin(t*2+a*.9)*(1.6-a*.2));if(d0){ctx.clearRect(0,top-a,cols,1);ctx.drawImage(land,0,top-a,cols,1,d0,top-a,cols,1);ctx.drawImage(land,0,top-a,cols,1,d0>0?d0-cols:d0+cols,top-a,cols,1)}}
      // reflection: each row slides on its own wave and fades with depth
      var depth=rows-top,worlds=kind==="worlds";
      for(var y=0;y<depth;y++){
        var k=y/depth,src=top-1-Math.round(y*(worlds?1:2.1));if(src<0)break;
        var dx=Math.round(Math.sin(t*1.7+y*.55)*(1+k*(worlds?1.5:5))+Math.sin(t*.9+y*.21)*k*(worlds?2:4));
        ctx.globalAlpha=worlds?.9-.35*k:.8*Math.pow(1-k,1.3)*(y%4===3?.5:1);
        ctx.drawImage(canvas,0,src,cols,1,dx,top+y,cols,1);
      }
      ctx.globalAlpha=1;
      if(worlds){                                                                 // below the horizon is the Afterlife
        ctx.globalCompositeOperation="source-atop";ctx.fillStyle=ink("violet",.13);ctx.fillRect(0,top,cols,depth);ctx.globalCompositeOperation="source-over";
      }
      var line=ctx.createLinearGradient(0,0,cols,0);
      line.addColorStop(0,ink("accent",0));line.addColorStop(.3,ink("accent",.3));line.addColorStop(.75,ink("accent",.85));line.addColorStop(1,ink("accent",.1));
      ctx.fillStyle=line;ctx.fillRect(0,top,cols,1);
      specks.forEach(function(p){
        var life=(p[1]+t*.035*p[2])%1,x=Math.round(p[0]+Math.sin(t*.6+p[3])*3),glow=.75*Math.sin(life*Math.PI);
        on(ctx,x,life*(wide?top*.75:sky),1,1,ink("accent",glow));
        if(worlds){ctx.fillStyle="rgba(214,205,255,"+glow+")";ctx.fillRect(x,top+Math.round((1-life)*(wide?depth*.9:sky)),1,2)}
      });
    }
    function frame(now){
      raf=0;
      if(!visible||still.matches)return;
      if(now-last>70){last=now;paint(now/1000)}                                   // about 14 frames a second suits the blocks
      raf=requestAnimationFrame(frame);
    }
    function start(){if(cols&&!raf&&!still.matches)raf=requestAnimationFrame(frame)}
    function refresh(){build();if(cols)paint(still.matches?1:performance.now()/1000);start()}

    refresh();canvas.classList.add("is-in");
    new ResizeObserver(refresh).observe(host);
    new IntersectionObserver(function(e){visible=e[e.length-1].isIntersecting;if(visible)start()}).observe(canvas);
    still.addEventListener("change",refresh);
    new MutationObserver(refresh).observe(canvas,{attributes:true,attributeFilter:["data-levels"]});
    // the editor can change the theme while the page is open
    var theme=document.getElementById("themeStyle");if(theme)new MutationObserver(refresh).observe(theme,{childList:true,characterData:true,subtree:true});
  }

  var ready=typeof contentReady!=="undefined"?contentReady:Promise.resolve();
  ready.then(function(){return document.fonts&&document.fonts.ready}).then(function(){
    document.querySelectorAll("canvas[data-scene]").forEach(function(c){if(c.getContext)scene(c)});
  });
})();
