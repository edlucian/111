/* 门前的小院。画布以 200 格为一米，门洞中心的地面为原点。
   砖墙、招牌、门扇、树和花槽各在自己的纸片上，推门时用真实视差。 */
import * as THREE from 'three';

export function buildEntrance(parent, { tex, flat, rng, hatch, density }) {
  const rnd = rng(1287), ink = '#222326', white = '#fdfdfc', pencil = '#747577';
  const D = 200, half = 190, high = 490;
  const hinges = [];
  function sheet(w,h,scale=density) {
    const cv = document.createElement('canvas');
    cv.width=w*scale; cv.height=h*scale;
    const g=cv.getContext('2d'); g.scale(scale,scale);
    g.lineJoin = g.lineCap = 'round';
    return g;
  }
  function cutout(g,w,h,x,y,z) {
    const map=tex(g.canvas);
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    const mat=flat(map); mat.alphaTest=.42;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w/D,h/D),mat);
    m.position.set(x/D,y/D,z/D); parent.add(m); return m;
  }
  function pen(g,d,fill=null,lw=2.5,color=ink) {
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill) {g.fillStyle=fill;g.fill(p)}
    if(lw) {g.strokeStyle=color;g.lineWidth=lw;g.stroke(p)}
    return p;
  }
  function oval(g,x,y,rx,ry,fill=white,w=2,col=ink) {
    const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);pen(g,p,fill,w,col);
  }
  function line(g,x,y,u,v,w=1.6,col=ink) {
    const dx=u-x,dy=v-y;
    const p=new Path2D();p.moveTo(x,y);
    p.bezierCurveTo(x+dx*.33+rnd()*3-1.5,y+dy*.33+rnd()*3-1.5,x+dx*.67+rnd()*3-1.5,y+dy*.67+rnd()*3-1.5,u,v);
    pen(g,p,null,w,col);
  }
  function box(g,x,y,w,h,fill=white,lw=2.5,rad=5) {
    const p=new Path2D();p.moveTo(x+rad,y);
    p.quadraticCurveTo(x+w*.46,y+1.6-rnd()*3,x+w-rad,y);
    p.quadraticCurveTo(x+w,y,x+w,y+rad);
    p.quadraticCurveTo(x+w+rnd()*3-1.5,y+h*.6,x+w,y+h-rad);
    p.quadraticCurveTo(x+w,y+h,x+w-rad,y+h);
    p.quadraticCurveTo(x+w*.5,y+h+rnd()*4-2,x+rad,y+h);
    p.quadraticCurveTo(x,y+h,x,y+h-rad);p.quadraticCurveTo(x+rnd()*2-1,y+h*.45,x,y+rad);
    p.quadraticCurveTo(x,y,x+rad,y);
    return pen(g,p,fill,lw);
  }
  function wood(g,x,y,w,h) {
    g.save();
    const p=box(g,x,y,w,h,'#f5f5f3',3,6);g.clip(p);
    const kx=x+w*(.21+rnd()*.55), ky=y+h*(.25+rnd()*.5);
    for(let j=0;j<3;j++)oval(g,kx,ky,7+j*10,2+j*3,null,1.4);
    for(let i=4;i<h;i+=4+rnd()*8) {
      const u=x+rnd()*w*.7,l=w*(.13+rnd()*.64);
      let d=new Path2D();
      for(let j=0;j<=l;j+=7) {
        const xx=u+j;
        const yy=y+i+Math.sin(xx/36+i/13)*1.7+(y+i<ky?-1:1)*11*Math.exp(-(((xx-kx)/35)**2)-(((y+i-ky)/19)**2));
        if(j===0)d.moveTo(xx,yy);else d.lineTo(xx,yy+rnd()*.7);
      }
      pen(g,d,null,.6+rnd()*.9,pencil);
    }
    hatch(g,x,y+h-6,w,6,{gap:4,alpha:.7});g.restore();
  }

  // 砖块底边和一侧的短排线代替投影。洞口三段的砖缝连续。
  const brick = sheet(672,480);
  brick.fillStyle='#dededc';brick.fillRect(0,0,672,480);
  for(let row=0;row<12;row++) for(let i=-1;i<6;i++){
    const x=i*112+(row%2)*56+2, y=row*40+1;
    box(brick,x+1,y+2,108,36,'#a8a8a7',1.6,5);
    box(brick,x,y,108,35,rnd()<.16?'#f4f4f2':white,1.55+rnd()*.63,4+rnd()*3);
    if (rnd()<.3) line(brick,x+8,y+30,x+20+rnd()*68,y+31,1,pencil);
    if (rnd()<.15) hatch(brick,x+5,y+23,15+rnd()*14,8,{gap:4,alpha:.45});
  }
  const wall=flat(tex(brick.canvas));
  function section(left,right,bottom,top) {
    const geo=new THREE.PlaneGeometry((right-left)/D,(top-bottom)/D),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,(left+(right-left)*uv.getX(i))/672,(bottom+(top-bottom)*uv.getY(i))/480);
    const m=new THREE.Mesh(geo,wall);
    m.position.set((right+left)/400,(top+bottom)/400,0);parent.add(m);
  }
  section(-3600,-half,0,2000);section(half,3600,0,2000);section(-half,half,high,2000);

  // 木梁、链条、搪瓷字牌和门套
  const front=sheet(640,900);front.translate(320,900);
  wood(front,-280,-826,560,74);
  for(const x of [-253,253]) oval(front,x,-791,5,5,ink);
  for(const x of [-192,192]){
    for(let j=0;j<6;j++)oval(front,x,-748+j*12,j%2?3:6,10,j%2?ink:white,2.5);
  }
  box(front,-267,-687,540,142,ink,3,11);
  box(front,-273,-694,540,142,white,4,11);
  box(front,-263,-684,520,122,null,1.6,8);
  for(const x of [-247,241])for(const y of [-668,-578])oval(front,x,y,3,3,ink);
  front.fillStyle=ink;front.textAlign='center';front.textBaseline='middle';
  front.font='bold 56px "KaiTi","Kaiti SC","STKaiti","SimSun",serif';
  front.fillText('我的 AI 作品小站',-3,-636,455);
  front.font='600 16px Georgia,serif';
  front.fillText('M  Y    A  I    W  O  R  K  S',-3,-588);
  line(front,-184,-590,-119,-590);line(front,115,-590,180,-590);
  for(const x of [-218,190]){
    front.save();front.translate(x,0);front.rotate(-Math.PI/2);
    wood(front,0,0,494,28);front.restore();
  }
  wood(front,-225,-523,450,33);
  line(front,-229,-526,230,-526,1.2);
  cutout(front,640,900,0,450,2);

  // 门上的小画片取自展厅题材，留白纸边与细线别针。
  function stamp(g,x,y,angle,n) {
    g.save();g.translate(x,y);g.rotate(angle);
    box(g,-48,-39,98,81,ink,1.8,5);box(g,-51,-43,98,81,white,2.3,5);
    box(g,-44,-36,84,66,null,1.3,3);
    if(n===0){
      pen(g,'M-28 -16 L-1 -29 L26 -16 L26 12 L-1 26 L-28 12 Z M-28 -16 L-1 -2 L26 -16 M-1 -2 V26',null,2.7);
      pen(g,'M-19 -20 L8 -7 L8 21 M-10 -25 L17 -11 L17 17 M-28 -6 L-1 7 L26 -6 M-28 3 L-1 16 L26 3 M-19 -11 L-19 16 M-10 -7 V21');
    } else if(n===1) {
      pen(g,'M-35 5 L34 4 Q26 24 -15 20 Z',ink);
      pen(g,'M-3 -31 L-3 1 L-29 1 Z M2 -21 L25 0 L2 0 Z',white);
      line(g,-36,24,30,24);
    } else if(n===2){
      pen(g,'M-34 17 L-11 -19 L7 5 L17 -5 L35 18 Z',white);
      pen(g,'M-21 -3 L-14 -7 L-9 -2 L-5 -8 L1 -4');oval(g,17,-19,8,8,ink);
      hatch(g,-31,11,60,6,{gap:4,alpha:.6});
    } else {
      oval(g,-17,-17,12,12);oval(g,8,-17,12,12);
      oval(g,-17,-17,4,4,ink);oval(g,8,-17,4,4,ink);
      box(g,-30,-3,45,26,ink,2,4);
      pen(g,'M16 5 L32 -5 L32 24 L16 15 Z',ink);
    }
    line(g,-15,-44,15,-44,5);g.restore();
  }
  for(const dir of [-1,1]){
    const g=sheet(half,high);
    g.fillStyle='#f8f8f7';g.fillRect(0,0,half,high);
    for(let x=1;x<half;x+=47){
      g.save();g.translate(x,high);g.rotate(-Math.PI/2);
      wood(g,0,0,high,47);g.restore();
    }
    box(g,10,12,half-20,high-22,null,4,2);
    for (const y of [22,282]) {
      const h=y===22?188:180;
      box(g,19,y,half-38,h,null,2.8,3);
      box(g,26,y+7,half-52,h-14,null,1.6,2);
      hatch(g,26,y+7,half-52,9,{gap:4,alpha:.75});
    }
    stamp(g,dir===-1?82:104,dir===-1?110:134,dir*.13,dir===-1?0:2);
    stamp(g,dir===-1?111:81,dir===-1?380:358,-dir*.12,dir===-1?1:3);
    for(const y of [70,421])box(g,dir===-1?0:half-19,y,19,35,ink,1.4,2);
    const kx=dir===-1?156:34;
    box(g,kx-16,218,32,57,white,2.7,7);
    oval(g,kx,235,12,12,ink);oval(g,kx-3,231,4,3,white,0);oval(g,kx,258,3,4,ink);
    const hinge=new THREE.Group();
    hinge.position.set(dir*half/D,0,-.012);parent.add(hinge);
    const door=new THREE.Mesh(new THREE.PlaneGeometry(half/D+.003,high/D+.002),flat(tex(g.canvas)));
    door.position.set(-dir*half/(2*D),high/(2*D),0);hinge.add(door);
    hinges.push(hinge.rotation);
  }

  // 窗格、玻璃反光和窗台上的一只小鸟
  const windowPane=sheet(416,436);
  box(windowPane,18,17,383,393,ink,3);
  box(windowPane,10,10,384,392,white,4);
  box(windowPane,21,21,362,370,null,2);
  for (const x of [31,211])for(const y of [30,215]){
    box(windowPane,x,y,162,168,'#f2f2f1',3);
    hatch(windowPane,x+3,y+2,156,19,{gap:5,alpha:.62,fade:[1,0]});
    line(windowPane,x+6,y+7,x+6,y+160,1.4);
    line(windowPane,x+7,y+7,x+155,y+7,1.4);
    for (let i=0;i<3;i++){
      const xx=x+35+11*i,yy=y+135+3*i;
      line(windowPane,xx,yy,xx+72,yy-87,i===1?9:4,'#fff');
    }
    line(windowPane,x+29,y+100,x+61,y+61,.9,pencil);
  }
  wood(windowPane,1,396,414,32);
  cutout(windowPane,416,436,534,325,4);

  function leaf(g,x,y,a,len,w,dark=false) {
    g.save();g.translate(x,y);g.rotate(a);g.scale(w/16,len/65);
    pen(g,'M0 0 Q-29 -26 0 -65 Q29 -30 0 0 Z',dark?ink:white,2.4);
    pen(g,'M0 0 Q-4 -33 0 -54 M-1 -20 L-11 -32 M-1 -29 L9 -40',null,1.5,dark?white:ink);
    g.restore();
  }
  const pot=sheet(580,262);
  for(let n=0;n<11;n++){
    const x=57+n*44;
    const h=70+rnd()*90;
    pen(pot,'M'+x+' 186 q-16 -55 3 -'+h,null,2.7);
    for(let i=0;i<5;i++){
      const lean=i%2?1:-1;
      leaf(pot,x-5,179-i*h/5,lean*(.4+rnd()*.86),35+rnd()*38,8+rnd()*9,rnd()<.21);
    }
  }
  for(let n=0;n<39;n++)leaf(pot,63+rnd()*457,194,(rnd()-.5)*2.3,37+rnd()*51,8+rnd()*12,rnd()<.32);
  wood(pot,34,184,510,65);wood(pot,23,165,532,26);
  line(pot,17,252,560,252,2);hatch(pot,49,250,485,8,{gap:4,alpha:.68});
  pen(pot,'M340 164 Q318 150 322 119 C325 98 347 97 355 111 Q366 137 399 118 Q389 161 340 164Z',white,3);
  oval(pot,336,114,3,3,ink);
  pen(pot,'M324 118 L312 124 L323 126 M344 137 Q357 130 373 138 Q356 158 344 137 Z',white,2.4);
  cutout(pot,580,262,536,131,49);

  // 树冠由一串不规则的小弧线拼成。树枝在叶片之间露出来。
  const tree=sheet(980,1180,Math.min(1.5,density));
  function crown(x,y,rx,ry) {
    const p=new Path2D(),n=Math.round((rx+ry)/8);let prev;
    for (let j=0;j<=n;j++) {
      const t=j*2*Math.PI/n, a=1+Math.cos(t*5)*.047+Math.sin(t*7)*.035;
      const X=x+Math.cos(t)*rx*a,Y=y+Math.sin(t)*ry*a;
      if(!j)p.moveTo(X,Y);
      else p.quadraticCurveTo((prev[0]+X)/2+Math.cos(t)*(11+rnd()*22),(prev[1]+Y)/2+Math.sin(t)*(10+rnd()*22),X,Y);
      prev=[X,Y];
    }
    p.closePath();pen(tree,p,white,3.3);
    tree.save();tree.clip(p);
    for(let i=0;i<62;i++){
      const xx=x+(rnd()-.5)*rx*2, yy=y+(rnd()-.5)*ry*2;
      if(i%5===0)hatch(tree,xx,yy,24+rnd()*48,6+rnd()*14,{alpha:.46,gap:5});
      else {
        tree.save();tree.translate(xx,yy);tree.rotate((rnd()-.5)*1.3);
        pen(tree,'M0 0 q2 -8 10 -6 q6 -9 13 -2',null,1.6,pencil);tree.restore();
      }
    }
    tree.restore();
  }
  crown(244,328,287,223);crown(636,301,282,201);
  crown(384,188,229,201);crown(743,478,194,139);crown(319,478,287,210);
  pen(tree,`M245 1141 Q293 1094 280 955 Q267 748 216 694 Q160 627 40 560
    Q191 612 248 689 Q221 606 167 547 L218 586 L207 522
    Q260 601 297 738 Q336 675 351 616 Q370 510 356 444 L385 514 L414 467
    Q371 589 375 631 Q433 580 475 488 L466 546 Q527 499 608 347 L601 413
    Q666 372 719 312 Q671 395 578 450 Q505 564 431 634
    Q504 610 592 606 Q674 579 749 502 Q713 561 645 600
    Q755 577 859 593 Q719 593 615 634 Q450 656 390 746
    Q342 856 359 1008 Q362 1119 430 1155 Q379 1157 332 1136 Q275 1169 221 1155Z`,white,4.5);
  for(const d of [
    'M292 1119 Q310 1005 292 867 Q276 753 262 730',
    'M344 1087 Q309 976 338 804 Q340 714 439 627',
    'M367 706 Q415 623 543 622 M362 630 L343 705',
    'M261 704 Q211 634 165 631 M274 730 Q249 628 233 611',
    'M311 944 C296 835 341 842 317 995 Q313 1004 311 944 M317 953 L319 906',
    'M462 576 L549 475 M394 677 L505 562 M598 621 L717 595'
  ])pen(tree,d,null,2.2);
  for(let i=0;i<24;i++){
    const y=797+rnd()*320;
    line(tree,292+rnd()*12,y,291+rnd()*12,y-21-rnd()*42,1.15);
    line(tree,338+rnd()*10,y,338+rnd()*9,y-13-rnd()*29,1.1);
  }
  crown(192,395,136,101);crown(474,305,173,119);
  for(let i=0;i<85;i++){
    const x=160+rnd()*382,y=1156+rnd()*17;
    line(tree,x,y,x+rnd()*17-8,y-4-rnd()*19,1+rnd());
  }
  const trunk=cutout(tree,980,1180,-602,590,83);

  // 等在门边的猫
  const cat=sheet(236,290);
  pen(cat,'M145 249 C238 272 193 186 215 176 C241 164 243 287 143 273 Z',ink,3);
  pen(cat,'M63 131 C39 166 28 214 51 259 Q84 282 145 267 Q187 264 185 214 Q180 164 148 122Z',white,3.8);
  pen(cat,'M55 247 Q24 205 63 174 C78 175 88 213 55 247Z',ink,1);
  pen(cat,'M78 179 L84 255 Q66 285 102 276 L107 212 L110 274 Q146 284 132 256 L138 177',white,3);
  pen(cat,'M49 66 L47 13 Q50 6 84 40 Q111 33 131 40 Q157 11 168 16 L165 76 C197 157 32 165 41 84Z',white,4);
  pen(cat,'M48 67 L47 13 Q58 8 84 40 Q86 69 46 79 Z',ink,1.8);
  pen(cat,'M143 46 L160 28 L158 58Z',ink,1.8);
  for(const x of [78,134]){oval(cat,x,81,6,8,ink);oval(cat,x+2,79,1.6,1.6,white,0)}
  pen(cat,'M100 93 L112 93 L106 99Z M91 104 Q98 112 106 99 Q113 112 121 104',ink,2);
  for(let i=0;i<3;i++) {
    line(cat,61,97+i*7,13,91+i*16,1.9);line(cat,149,98+i*7,198,92+i*15,1.9);
  }
  pen(cat,'M68 137 Q105 152 153 134 L155 143 Q108 164 66 146Z',ink,1);
  oval(cat,109,159,10,10,white,2.7);
  cutout(cat,176,216,-341,108,31);

  // 门前走道和细碎的小草。远端尺寸恰好衔接门槛。
  const ground=sheet(1200,1220,1);
  ground.fillStyle=white;ground.fillRect(0,0,1200,1220);
  for(let i=0;i<520;i++){
    const x=rnd()*1200,y=rnd()*1220;
    line(ground,x,y,x+3+rnd()*12,y+rnd()*4-2,1.25,pencil);
  }
  for(let j=0;j<=10;j++){
    const y=j*123;
    let x=398;
    while(x<791) {
      let w=x===398&&j%2 ? 105 : 172+rnd()*44;
      if (802-x-w<91) w=802-x;
      const p=box(ground,x+2,y+2,w-5,117,'#f7f7f6',2.1,14+rnd()*15);
      ground.save();ground.clip(p);
      hatch(ground,x+6,y+86,w-8,32,{gap:5,alpha:.52,fade:[0,1]});
      if(rnd()<.72)pen(ground,'M'+(x+w*.42)+' '+y+' l11 19 -8 3 17 19',null,1.45);
      for(let n=0;n<6;n++)oval(ground,x+rnd()*w,y+rnd()*123,2+rnd()*4,2,null,1.3,pencil);
      ground.restore();x+=w;
    }
    for(let dir of [-1,1])for(let i=0;i<10;i++) {
      const x=600+dir*(207+rnd()*19),z=y+rnd()*119;
      line(ground,x,z,x+dir*(5+rnd()*15),z-12*rnd(),1.9);
    }
  }
  const yard=cutout(ground,1200,1220,0,1,610);yard.rotation.x=-Math.PI/2;
  // 走廊和院子使用同一种墨线叶片，几株盆栽共用这张纸。
  const plant=sheet(310,420);
  oval(plant,156,403,123,9,'#bbbbbb',1);
  for (let i=0;i<10;i++) {
    const x=54+rnd()*195, y=44+rnd()*152;
    const bend=(x-155)*.8;
    pen(plant,'M155 342 Q'+(x+bend)+' 210 '+x+' '+y,null,2.8);
    for (let j=0;j<4;j++){
      const t=j/5, u=1-t;
      const px=u*u*x+2*t*u*(x+bend)+t*t*155, py=u*u*y+2*t*u*210+t*t*342;
      leaf(plant,px,py,(j%2?-1:1)*(.3+rnd()*1.22),34+rnd()*37,10+rnd()*8,rnd()<.18);
    }
  }
  pen(plant,'M73 294 L91 390 Q155 420 219 390 L236 294 Z',white,3);
  hatch(plant,103,318,99,74,{gap:6,alpha:.5,fade:[.9,.1]});
  box(plant,64,285,180,30,white,3);
  line(plant,89,374,220,374,2);
  return {
    plant: plant.canvas,
    hinges,
    layout(aspect) {
      // 把树梢留在招牌左侧，竖屏也能看到整行字。
      trunk.scale.x = aspect<1 ? .66 : .76;
      trunk.position.x = aspect<1 ? -2.86 : -3.02;
    }
  };
}

