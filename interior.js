/* 漫画背景用的线稿。笔锋、排线和木纹在挂画前一次画进纸面，走动时不重画。 */
export function inkStudio({ rng, paper, hatch, stroke }) {
  let r=rng(380);
  const ink='#151515';
  function curve(g,path,weight=2,fill,colour=ink) {
    const p=new Path2D(path);
    g.lineJoin=g.lineCap='round';
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(weight){g.strokeStyle=colour;g.lineWidth=weight;g.stroke(p)}
    return p;
  }
  // 有粗细变化的蘸水笔线；头尾收尖，落笔有轻微偏移。
  function nib(g,x,y,u,v,w=1.7,a=.9,bend=1.1) {
    const L=Math.hypot(u-x,v-y), n=Math.max(3,Math.ceil(L/28)), off=r()*6.28;
    if (!L) return;
    const nx=-(v-y)/L,ny=(u-x)/L,edge=[];
    g.beginPath();
    for(let i=0;i<=n;i++){
      const t=i/n, f=Math.sin(t*Math.PI);
      const z=(Math.sin(t*9+off)+r()-.5)*bend*f;
      const h=w*(.06+f**.34*(.32+.35*r()));
      const px=x+(u-x)*t,py=y+(v-y)*t;
      g.lineTo(px+nx*(z+h),py+ny*(z+h));
      edge.push(px+nx*(z-h),py+ny*(z-h));
    }
    for(let i=edge.length-2;i>=0;i-=2)g.lineTo(edge[i],edge[i+1]);
    g.closePath();g.fillStyle='rgba(12,12,12,'+a+')';g.fill();
  }
  function eye(g,x,y,w,h,l=1.8,a=.88){
    g.beginPath();g.ellipse(x,y,w,h,(r()-.5)*.09,0,Math.PI*2);
    g.strokeStyle='rgba(18,18,18,'+a+')';g.lineWidth=l;g.stroke();
  }
  function seam(g,x,y,X,Y,strong=1) {
    stroke(g,[[x,y],[X,Y]],{alpha:.62*strong,width:1.15,wobble:.64});
    nib(g,x-1,y-1,X+1,Y+1,2.2*strong,.88,1.2);
  }
  // 断开的砖轮廓。长短线、崩角、阴影都按块变化。
  function masonry(g,w,top,bottom,cols,rows,light=1) {
    const bw=w/cols,bh=(bottom-top)/rows;
    g.save();g.beginPath();g.rect(0,top,w,bottom-top);g.clip();
    for(let j=0;j<rows;j++){
      for(let i=-1;i<cols;i++){
        const x=(i+(j%2)*.5)*bw+2, y=top+bh*j+1.5;
        const X=x+bw-4.3,Y=y+bh-4;
        const a=(.5+.38*r())*light;
        const b=2+r()*3.3;
        const outline=[[x+b,y],[x+bw*.35,y+r()],[X-5,y],[X,y+3],[X-.5,Y-4],[X-4,Y],[x+bw*.48,Y-r()],[x+3,Y],[x,Y-3],[x+1,y+3]];
        stroke(g,outline,{closed:true,alpha:a*.66,width:1.1,wobble:.96,passes:1});
        nib(g,x+2,Y,X-2,Y,1+r()*2.3,a,1.3);
        nib(g,X,y+1,X,Y,1.7,a,.88);
        if(r()>.26)nib(g,x,y+1,x+bw*(.14+r()*.8),y,1.6,a,.8);
        if(r()<.29) {
          const ww=10+r()*bw*.49,hh=5+r()*6;
          for(let k=0;k<ww;k+=3.8) {
            const x0=X-ww+k;
            nib(g,x0,Y-1,x0+6,Y-hh*(.37+.63*r()),1.45,a*.9,.62);
          }
        }
        if(r()<.14) {
          const u=x+8+r()*(bw-41);
          nib(g,u,y+5,u+9+r()*25,y+5.8,1.1,a);
          nib(g,u-3,y+8,u+11,y+9,.86,a);
        }
        if(r()<.12) {
          const u=x+r()*bw*.7+5;
          stroke(g,[[u,Y],[u+7,Y-7],[u+5,Y-10],[u+13,Y-15]],{alpha:a,width:.85,passes:1});
        }
      }
    }
    g.restore();
  }
  // 木纹绕开节疤，板缝附近落笔更重。
  function grain(g,x,y,w,h,amount=1,knots=true){
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    const kx=x+w*(.17+r()*.66),ky=y+h*(.28+r()*.44);
    const rad=knots?Math.min(11,h*.18):0;
    if (rad) {
      for(let n=1;n<4;n++)eye(g,kx,ky,.84*n*rad,.33*n*rad,1.05+1/n,.85);
      nib(g,kx-6,ky,kx+6,ky,3);
    }
    for(let j=0;j<h*amount/3;j++){
      const base=y+2+r()*(h-4),start=x+r()*w*.92,len=w*(.06+r()*.45),bias=r()*.52;
      const alpha=.24+r()*.55;
      let px,py;
      for(let s=0;s<=len;s+=8) {
        const u=start+s,dy=base-ky;
        const flow=rad ? Math.exp(-(((kx-u)/(5*rad))**2)-((dy/(1.7*rad))**2))*Math.sign(dy)*rad*1.27:0;
        const v=base+Math.sin(u/29+base*.13)*1.55+Math.sin(u/85)*1.1+flow+(r()-.5)*.56;
        if(s) {
          g.lineWidth=(.32+bias+Math.sin(s/len*Math.PI)*.88);
          g.strokeStyle='rgba(24,24,24,'+alpha+')';
          g.beginPath();g.moveTo(px,py);g.lineTo(u,v);g.stroke();
        }
        px=u;py=v;
      }
    }
    g.restore();
  }
  function beam(g,w,y,h){
    g.fillStyle='#fff';g.fillRect(0,y,w,h);
    grain(g,0,y,w,h,1.25,h>=28);
    for(const [b,k] of [[0,1],[4,.5],[h-5,.72],[h,1.4]])seam(g,0,y+b,w,y+b,k);
    hatch(g,0,y+h,w,16,{gap:3.5,alpha:.74,fade:[1,0]});
    for(let x=22;x<w;x+=w/4) {
      eye(g,x,y+h/2,2.6,2.6,1.6);nib(g,x-1,y+h/2+2,x+2,y+h/2-2,1.5);
    }
  }
  function panels(g,w,y,h,count){
    const dx=w/count;
    for(let j=0;j<count;j++) {
      const x=j*dx;
      seam(g,x,y,x,y+h,.91);nib(g,x+4,y+6,x+4,y+h-5,1.8);
      g.save();g.translate(x,y+h);g.rotate(-Math.PI/2);
      grain(g,0,0,h,dx,.54,r()<.25);g.restore();
      eye(g,x+dx-10,y+12,1.8,1.9);
      for(let i=0;i<7;i++)nib(g,x+i*4,y+h,x+i*4+10,y+h-8-r()*12,1.25,.78);
    }
  }
  function wall(end=false){
    r=rng(end?72:56);
    const w=1024,h=end?708:594;
    const c=paper(w,h,'#fdfdfd',52),g=c.getContext('2d');
    const cutoff=Math.round(h*.747);
    masonry(g,w,24,cutoff,end?9:11,11);
    hatch(g,0,0,w,84,{gap:4,alpha:.58,fade:[1,0]});
    panels(g,w,cutoff,h-cutoff-19,end?15:18);
    beam(g,w,0,26);beam(g,w,cutoff-7,21);beam(g,w,h-27,26);
    hatch(g,0,h-38,w,38,{gap:3.4,alpha:.48,fade:[0,1]});
    return c;
  }
  function floor(){
    r=rng(98);
    const c=paper(1024,1024,'#fcfcfc',32),g=c.getContext('2d');
    const count=10;
    for(let j=0;j<count;j++){
      const x=1024*j/count, dx=1024/count;
      seam(g,x,0,x,1024,1);
      nib(g,x+3,0,x+4,1024,1.5,.64);
      const k=72+r()*354;
      g.save();g.translate(x,1024);g.rotate(-Math.PI/2);
      grain(g,0,2,530,dx-5,.95,true);grain(g,530,2,494,dx-6,.94,j%2===1);g.restore();
      for(const y of [k,k+511]){
        seam(g,x,y,x+dx,y);
        for(const a of [x+12,x+dx-12])for(const b of [-9,10]){
          eye(g,a,y+b,2.5,2.3,2);nib(g,a-2,y+b+2,a+2,y+b-2,2);
        }
        for(let n=0;n<15;n++){
          const a=x+4+r()*(dx-8);
          nib(g,a,y,a+1.1,y+(r()-.5)*52,1.5,.75);
        }
      }
    }
    for(let s=0;s<2;s++){
      g.save();if(s){g.translate(1024,0);g.scale(-1,1)}
      for(let j=-120;j<1080;j+=4){
        const length=33+r()*82;
        nib(g,0,j,length,j-length*.85,1.7,.72);nib(g,0,j,16+r()*25,j+32,1.2,.74);
      }
      g.restore();
    }
    return c;
  }
  function ceiling(){
    r=rng(130);
    const c=paper(1024,768,'#fdfdfd',157),g=c.getContext('2d');
    for(let x=0;x<1024;x+=128) {
      seam(g,x,0,x,768,.88);nib(g,x+4,0,x+4,768,1.35,.72);
      g.save();g.translate(x,768);g.rotate(-Math.PI/2);grain(g,0,0,768,128,.64,false);g.restore();
    }
    for(const y of [41,425]){
      beam(g,1024,y,43);
      for(let x of [22,932]){
        stroke(g,[[x,y],[x+70,y],[x+56,y+41],[x+13,y+41]],{closed:true,alpha:.9,width:2});
        hatch(g,x+16,y+4,37,32,{gap:5,alpha:.65});
      }
    }
    for(let j=0;j<768;j+=4){
      const k=15+48*r();
      nib(g,0,j,k,j-k,1.55,.82);nib(g,1024,j,1024-k,j+k,1.7,.75);
    }
    return c;
  }

  function pendant() {
    const c=document.createElement('canvas');c.width=384;c.height=452;
    const g=c.getContext('2d');
    curve(g,'M144 0 L238 0 Q231 19 221 20 L164 20 Q151 17 144 0 Z',5,'white');
    curve(g,'M186 19 Q191 94 187 153 M196 21 L198 155',5);
    curve(g,'M158 193 L161 157 Q188 139 221 157 L225 193Z',5,'white');
    for(let x=166;x<223;x+=7) nib(g,x,158,x+1,190,2.5);
    curve(g,'M40 325 Q67 181 190 176 C296 176 332 263 341 323 Z',7,'white');
    curve(g,'M45 315 Q92 185 176 181 Q99 215 110 312 Z',1,ink);
    for(let x=120;x<330;x+=5+r()*4) {
      const y=177+((x-190)**2)*.0068;
      curve(g,'M'+x+' '+y+' q'+((x-190)*.22)+' 6 '+((x-185)*.18)+' '+(318-y),1.8+r()*2);
    }
    curve(g,'M37 318 Q180 280 344 316 Q367 328 350 345 Q174 421 31 343 Q19 332 37 318 Z',6,'white');
    curve(g,'M43 335 Q142 289 339 330 Q217 401 43 335 Z',4,'#424242');
    curve(g,'M153 323 C131 401 251 411 237 324 Q201 315 153 323Z',5,'#fff');
    curve(g,'M170 328 C167 353 177 368 186 366 M207 358 Q215 340 212 328',3);
    for(let j=0;j<7;j++){
      const x=74+j*40; nib(g,x,394,x+(x-194)*.31,423+r()*26,4);
    }
    return c;
  }
  function stairWall(g){
    r=rng(276);
    // 先抵消墙片的坡度，砖缝仍然保持水平，护墙板沿扶手爬升。
    g.save();g.transform(1,640/1024,0,1,0,0);
    masonry(g,1024,-640,640,12,34,.86);g.restore();
    g.fillStyle='#fff';g.fillRect(0,440,1024,200);
    panels(g,1024,446,183,20);beam(g,1024,429,21);
    beam(g,1024,2,24);beam(g,1024,595,30);
  }
  function stepPlank(g,variant){
    for(const y of [2,91]){
      grain(g,0,y,768,y===2?74:48,1.1,variant%3===0 && y===2);
      for(const x of [54,714]) {eye(g,x,y+23,4,4,2.4);nib(g,x-3,y+26,x+3,y+20,2.3)}
      for(let x=0;x<768;x+=4) {
        const len=5+r()*15;
        nib(g,x,y,x+len*.72,y+len,1.25,.67);
      }
    }
    seam(g,0,76,768,76);
  }
  function stairCeiling(g){
    g.save();g.translate(1024,0);g.rotate(Math.PI/2);
    for(let i=0;i<512;i+=80)seam(g,i,0,i,1024);
    for(let j=100;j<1024;j+=385)beam(g,512,j,38);g.restore();
  }
  return { wall, floor, ceiling, pendant, stairWall, stairCeiling, stepPlank };
}

