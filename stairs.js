/* 楼梯间。台阶共用一张纸、一次绘制，扶手各是一张镂空纸片。
   坐标和相机路线来自 gallery.js，所有笔触也和一楼共用。 */
import * as THREE from 'three';

export function buildStairs(parent, sizes, brushes) {
  const { foot, run, height, width, z, half } = sizes;
  const { paper, stroke, hatch, hLine, vLine, tex, flat, drawing } = brushes;
  const top = foot + run, count = 20, dz = width / 2;
  const side = Math.PI / 2;
  function panel(map, w, h, x, y, depth, yaw = 0, cut = false) {
    const mat = flat(map);
    if (cut) { mat.transparent = true; mat.depthWrite = false; }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, depth);
    mesh.rotation.y = yaw;
    parent.add(mesh);
    return mesh;
  }
  function outline(g, x, y, w, h, alpha = .7) {
    stroke(g, [[x,y], [x+w,y], [x+w,y+h], [x,y+h]], { closed:true, width:2, alpha });
  }

  // 一张贴图的上半是踏面，下半是立面。连续三角形共用每一级的棱，避免露缝。
  const variants = 5;
  const plank = paper(768, 144*variants, '#fcfcfc', 312), pg = plank.getContext('2d');
  for (let j=0;j<variants;j++) {
    pg.save(); pg.translate(0,144*j);
    pg.fillStyle = '#3333332a'; pg.fillRect(0, 84, 768, 60);
    drawing.stepPlank(pg,j);
    hatch(pg, 0, 87, 768, 55, { gap:5, alpha:.26, fade:[1,.15] });
    hatch(pg, 0, 0, 768, 22, { gap:5, alpha:.27, fade:[1,0] });
    hLine(pg, 80, 0, 768, { width:3, alpha:.9 });
    hLine(pg, 90, 0, 768, { width:2, alpha:.6 });
    hLine(pg, 138, 0, 768, { width:1.8 });
    for (let i = 1; i < 5; i++) vLine(pg, i * 153, 1, 79, { width:1, alpha:.28 });
    pg.restore();
  }
  const points = [], uvs = [], indices = [];
  function strip(x0,y0,x1,y1,v0,v1) {
    const k = points.length / 3;
    points.push(x0,y0,-dz, x0,y0,dz, x1,y1,-dz, x1,y1,dz);
    uvs.push(0,v0, 1,v0, 0,v1, 1,v1);
    indices.push(k,k+1,k+2, k+1,k+3,k+2);
  }
  for (let i=0; i<count; i++) {
    const a = i / count, b = (i+1) / count;
    const variant=(i*3+Math.floor(i/variants))%variants;
    const uv=v=>(variant+v)/variants;
    strip(a*run,a*height,a*run,b*height,uv(.01),uv(.42));
    strip(a*run,b*height,b*run,b*height,uv(.42),uv(.99));
  }
  const steps = new THREE.BufferGeometry();
  steps.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  steps.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
  steps.setIndex(indices);
  const flight = new THREE.Mesh(steps, flat(tex(plank)));
  flight.position.set(foot, 0, z); parent.add(flight);

  // 楼梯间侧墙、顶棚和扶手用同一种斜切，近看每层都有自己的视差。
  function incline(mesh) {
    const pos = mesh.geometry.attributes.position;
    for (let i=0;i<pos.count;i++) pos.setY(i, pos.getY(i) + pos.getX(i)*height/run);
    return mesh;
  }
  const wall = paper(1024,640,'#f8f8f8',346), wg=wall.getContext('2d');
  drawing.stairWall(wg);
  hatch(wg, 0, 0, 1024, 108, { alpha:.29, fade:[1,0] });
  hatch(wg, 0, 425, 1024, 215, { gap:7, alpha:.17, fade:[0,1] });
  hLine(wg, 27, 0, 1024, { alpha:.58 }); hLine(wg, 33, 0, 1024, { alpha:.24 });
  hLine(wg, 590, 0, 1024); hLine(wg, 604, 0, 1024);
  // 扶手上方沿坡走的一笔虚线和纸飞机。
  wg.save();
  wg.shadowColor = '#fff'; wg.shadowBlur = 5;
  wg.setLineDash([9,7]); wg.lineWidth=2.7; wg.strokeStyle='#151515';
  wg.beginPath(); wg.moveTo(4,385);
  wg.bezierCurveTo(128,408,281,289,368,345);
  wg.bezierCurveTo(459,405,285,440,325,353);
  wg.bezierCurveTo(364,284,567,358,699,284); wg.stroke();
  wg.setLineDash([]);
  wg.fillStyle='#ffffff'; wg.beginPath(); wg.moveTo(700,260); wg.lineTo(840,212);
  wg.lineTo(760,307); wg.lineTo(745,282); wg.closePath(); wg.fill();
  stroke(wg,[[700,260],[840,212],[760,307],[745,282],[700,260]],{alpha:.78});
  stroke(wg,[[760,307],[731,321],[733,277],[840,212],[745,282],[731,321]],{alpha:.75});
  wg.restore();
  const wm = tex(wall);
  const rail = document.createElement('canvas'); rail.width=1610; rail.height=340;
  const g=rail.getContext('2d');
  const bar = (x,y,w,h) => {
    g.fillStyle='#d9d9d9'; g.fillRect(x,y,w,h);
    hatch(g,x,y,w,h,{gap:5,alpha:.38});
    outline(g,x+1,y+1,w-2,h-2,.86);
    g.fillStyle='#ffffff'; g.fillRect(x+3,y+3,w-6,Math.min(5,h/3));
  };
  for(let i=0;i<=count;i+=2) {
    const w = i%10 ? 14 : 25, x = 15+i*79;
    bar(x-w/2,48,w,274);
    if(w>14) { bar(x-14,65,28,12); bar(x-14,260,28,14); }
  }
  bar(1,28,1608,25); bar(1,235,1608,12);
  const rm=tex(rail);
  for (const sign of [-1,1]) {
    incline(panel(wm,run,height,foot+run/2,height,z+sign*dz));
    incline(panel(rm,run,1.4,foot+run/2,height/2+.59,z+sign*(dz-.19),0,true));
  }
  const ceiling=paper(1024,512,'#ffffff',352), cg=ceiling.getContext('2d');
  drawing.stairCeiling(cg);
  const cap=panel(tex(ceiling),Math.hypot(run,height),width,foot+run/2,height*1.5,z);
  cap.rotation.order='ZXY';
  cap.rotation.set(Math.PI/2,0,Math.atan2(height,run));

  // 楼梯尽头的拱窗。远山、飞鸟和纸面反光都画在同一片上。
  const art=paper(560,720,'#f9f9f9',821), a=art.getContext('2d');
  const arch = (r,base) => {
    a.beginPath();a.moveTo(280-r,base);a.arc(280,282,r,Math.PI,2*Math.PI);
    a.lineTo(280+r,base);a.closePath();
  };
  a.save(); arch(225,642);a.clip();
  const sky=a.createLinearGradient(0,60,0,640);
  sky.addColorStop(0,'#c9c9c9');sky.addColorStop(.62,'#f1f1f1');sky.addColorStop(1,'#bbbbbb');
  a.fillStyle=sky;a.fillRect(0,0,560,720);
  a.beginPath();a.arc(362,295,73,0,Math.PI*2);a.fillStyle='#ffffff';a.fill();
  for (let i=0;i<3;i++){
    const line=[];
    for(let x=0;x<=560;x+=4) line.push([x,408+74*i+48*Math.sin(x*.011+i*4)+12*Math.cos(x*.036+i)+4*Math.sin(x*.11)]);
    a.beginPath();line.forEach(([x,y])=>a.lineTo(x,y));a.lineTo(560,728);a.lineTo(0,728);
    a.fillStyle=['#d5d5d5','#b6b6b6','#919191'][i];a.fill();
    stroke(a,line,{width:1,alpha:.22});
  }
  for(const [x,y] of [[139,287],[183,243],[211,295],[383,235]]){
    stroke(a,[[x-17,y-6],[x-5,y-4],[x,y+2],[x+7,y-7],[x+15,y-10]],{width:2,alpha:.8});
  }
  for (const x of [201,359]) {a.fillStyle='#ffffff';a.fillRect(x,62,11,602);vLine(a,x,63,668);vLine(a,x+11,63,668);}
  for (const y of [282,504]) {a.fillStyle='#ffffff';a.fillRect(35,y,490,11);hLine(a,y,35,525);hLine(a,y+11,35,525);}
  a.restore();a.lineWidth=2;a.strokeStyle='#303030';
  for(const r of [225,234,249]) { arch(r,647);a.stroke(); }
  hatch(a,9,664,540,42,{gap:5,fade:[1,0],alpha:.5});outline(a,9,644,542,20);
  panel(tex(art),2.26,2.91,top+2*half-.015,height+1.85,z,-side);

  // 在拐角留一处层号，转过拱窗就能看见展厅的方向。
  const mark=paper(720,380,'#fdfdfd',568);
  const mg=mark.getContext('2d');
  outline(mg,6,6,708,368,.96);outline(mg,18,18,684,344,.69);
  hatch(mg,19,338,681,23,{gap:5,alpha:.54,fade:[0,1]});
  for(const x of [41,679])for(const y of [40,340]){
    mg.fillStyle='#161616';mg.beginPath();mg.arc(x,y,6,0,2*Math.PI);mg.fill();
  }
  mg.textAlign='center'; mg.fillStyle='#2d2d2d';
  mg.font='italic 186px Georgia,serif'; mg.fillText('2F',354,188);
  mg.font='56px KaiTi,STKaiti,SimSun,serif'; mg.fillText('AI 影 像 厅',360,281);
  stroke(mg,[[512,324],[410,326],[192,324],[231,307]],{alpha:.82,width:3});
  stroke(mg,[[193,324],[231,342]],{alpha:.82,width:3});
  panel(tex(mark),2.06,1.09,top+2*half-.018,height+1.93,z-2.92,-side);

  // 楼梯口的悬挂路标。留在开口内，避免侧看时伸到正墙海报上。
  const board=paper(864,144,'#ffffff',504), b=board.getContext('2d');
  outline(b,4,5,856,134);outline(b,12,13,839,118,.32);
  b.fillStyle='#202020'; b.font='600 69px KaiTi,STKaiti,SimSun,serif';
  b.textAlign='center';b.textBaseline='middle';b.fillText('二楼 · AI 影像厅',483,76);
  b.strokeStyle='#151515';b.lineWidth=6;b.lineJoin='round';
  b.beginPath();b.moveTo(48,110);b.lineTo(80,110);b.lineTo(80,86);b.lineTo(113,86);b.lineTo(113,61);b.lineTo(146,61);b.lineTo(146,37);b.lineTo(172,37);b.stroke();
  b.beginPath();b.moveTo(51,74);b.lineTo(97,34);b.lineTo(73,34);b.moveTo(97,34);b.lineTo(97,55);b.stroke();
  const sign=panel(tex(board),1.90,.32,foot+2.4,3.6,z,-side);
  const tie = tex(paper(20,180,'#333333',608));
  const tieH=height+height*2.4/run-3.76;
  for(const dir of [-1,1]) panel(tie,.018,tieH,sign.position.x,3.76+tieH/2,z+dir*.66,-side);
}

