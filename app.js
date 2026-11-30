const $=id=>document.getElementById(id), mk=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const SIZE={a4:[1654,2339],a5:[1165,1654],card:[1348,850]};
let mode='a4', docs={a4:[],a5:[],card:[]}, queue=[], src, pts, filter='magic', slot=null, busy=false;
const list=()=>docs[mode];
let sides=2, stream=null, camId=0, box, guide=null, fromCam=false;
const used=()=>mode==='card'&&sides===1?list().slice(0,1):list();

function closeCam(){camId++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('camera').hidden=true;$('home').hidden=false}
async function openCam(i){
  slot=i;closeCam();const id=camId, v=$('video');
  $('home').hidden=true;$('manage').hidden=true;$('camera').hidden=false;$('shot').disabled=true;
  const card=mode==='card';
  $('camTitle').textContent=card?'Fotografando: '+['frente','verso'][i]:'Fotografando: folha '+(i+1);
  $('camHint').textContent=card?'Encaixe o cartão deitado dentro da moldura.':'Encaixe a folha em pé dentro da moldura.';
  $('camClose').textContent=!card&&i>0?'Concluir':'Cancelar';
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}});
    if(id!==camId){s.getTracks().forEach(t=>t.stop());return}
    stream=s;v.srcObject=s;await v.play();layout();$('shot').disabled=false;
  }catch(e){if(id!==camId)return;closeCam();render();$('hint').textContent='Não consegui abrir a câmera. Libere a permissão no navegador ou use "Da galeria".'}
}
// moldura no formato do cartão, calculada em pixels do vídeo
function layout(){
  const v=$('video'), W=v.videoWidth, H=v.videoHeight;if(!W)return;
  const r=mode==='card'?1.586:1/1.414, w=Math.min(W*.86,H*.84*r), h=w/r;box={x:(W-w)/2,y:(H-h)/2,w,h};
  $('stage').style.width=`min(100%,${60*W/H}vh)`;
  Object.assign($('frame').style,{width:w/W*100+'%',height:h/H*100+'%'});
}
function shot(){
  const v=$('video');layout();
  // recorta a moldura com uma margem para permitir o ajuste dos cantos
  const mx=Math.min(box.x,box.w*.08), my=Math.min(box.y,box.h*.12);
  const c=mk(Math.round(box.w+2*mx),Math.round(box.h+2*my));
  c.getContext('2d').drawImage(v,box.x-mx,box.y-my,c.width,c.height,0,0,c.width,c.height);
  guide=[[mx,my],[mx+box.w,my],[mx+box.w,my+box.h],[mx,my+box.h]];
  const i=slot;closeCam();slot=i;fromCam=true;src=c;pts=guide.map(p=>[...p]);
  $('home').hidden=true;$('edit').hidden=false;labels();draw();checaNitidez();scrollTo(0,0);
}

function render(){
  if(gerenciando&&!$('home').hidden){$('home').hidden=true;$('manage').hidden=false}
  else if(!gerenciando)queueMicrotask(()=>showDocs());
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  const card=mode==='card', L=list();
  $('hint').textContent=card?'Toque em Tirar foto para usar a moldura.':'Adicione quantas folhas quiser. Use um fundo que contraste com o papel.';
  const box=$('pages'); box.innerHTML='';
  const n=card?sides:L.length;
  $('sides').hidden=!card;
  document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===sides));
  for(let i=0;i<n;i++){
    const d=document.createElement('div'); d.className='pg';
    const name=card?['Frente','Verso'][i]:'Folha '+(i+1);
    d.innerHTML=`<b>${name}</b>`;
    if(L[i]){
      d.innerHTML+=`<img src="${L[i].url}" alt="${name}">`;
      const r=document.createElement('div'); r.className='row';
      const add=(t,f)=>{const b=document.createElement('button');b.className='s';b.textContent=t;b.onclick=f;r.append(b)};
      if(!card&&i>0)add('Subir',()=>{[L[i-1],L[i]]=[L[i],L[i-1]];persist();render()});
      add('Excluir',()=>{URL.revokeObjectURL(L[i].url);card?L[i]=undefined:L.splice(i,1);persist();render()});
      d.append(r);
    }else{const b=document.createElement('button');b.textContent='Escanear';b.onclick=()=>{if(card)openCam(i);else{slot=i;$('fc').click()}};d.append(b)}
    box.append(d);
  }
  $('out').hidden=!used().some(Boolean);
  $('pdf').hidden=!(card&&L[0]);$('prev').hidden=true;
  document.querySelector('[data-f=beauty]').hidden=!card;
  $('join').hidden=!(card&&sides===2&&L[0]&&L[1]);
}

async function next(){
  const f=queue.shift();
  if(!f){slot=null;$('edit').hidden=true;$('home').hidden=false;render();return}
  const img=new Image(), u=URL.createObjectURL(f);
  img.src=u;
  try{await img.decode()}catch{alert('Não consegui abrir essa imagem. Tente um JPG ou PNG.');URL.revokeObjectURL(u);return next()}
  const k=Math.min(1,2800/Math.max(img.width,img.height));
  src=mk(Math.round(img.width*k),Math.round(img.height*k));
  src.getContext('2d').drawImage(img,0,0,src.width,src.height);
  URL.revokeObjectURL(u);
  $('home').hidden=true;$('manage').hidden=true;$('edit').hidden=false;
  guide=null;fromCam=false;labels();pts=detect();draw();checaNitidez();scrollTo(0,0);
}

const inset=()=>{const w=src.width,h=src.height,a=w*.06,b=h*.06;return[[a,b],[w-a,b],[w-a,h-b],[a,h-b]]};

// Documento sobre fundo contrastante: limiar de Otsu + maior região
function detect(){
  const k=300/Math.max(src.width,src.height), w=Math.round(src.width*k), h=Math.round(src.height*k);
  const c=mk(w,h), x=c.getContext('2d');x.drawImage(src,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data, g=new Uint8Array(w*h), hs=Array(256).fill(0);
  let sum=0;
  // compara cada pixel com a cor do fundo (bordas da foto), para não cortar faixas coloridas
  const bd=[[],[],[]];
  for(let i=0;i<g.length;i++){const a=i%w,y=i/w|0;if(a<3||y<3||a>w-4||y>h-4)for(let j=0;j<3;j++)bd[j].push(d[i*4+j])}
  const fundo=bd.map(v=>v.sort((p,q)=>p-q)[v.length>>1]);
  for(let i=0;i<g.length;i++){g[i]=Math.min(255,Math.hypot(d[i*4]-fundo[0],d[i*4+1]-fundo[1],d[i*4+2]-fundo[2]));hs[g[i]]++;sum+=g[i]}
  let n=0,s=0,best=0,t=128;
  for(let v=0;v<256;v++){n+=hs[v];s+=v*hs[v];const m=g.length-n;if(!n||!m)continue;const q=n*m*(s/n-(sum-s)/m)**2;if(q>best){best=q;t=v}}
  t=Math.min(t,60); // limite baixo mantém faixas escuras coloridas dentro do cartão
  const seen=new Uint8Array(w*h);let big=[];
  for(let i=0;i<g.length;i++){
    if(seen[i]||g[i]<=t)continue;
    const st=[i],reg=[];seen[i]=1;
    while(st.length){const p=st.pop();reg.push(p);const px=p%w;
      for(const q of [px?p-1:-1,px<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<g.length&&!seen[q]&&g[q]>t){seen[q]=1;st.push(q)}}
    if(reg.length>big.length)big=reg;
  }
  if(big.length<w*h*.12||big.length>w*h*.96)return inset();
  const fs=[(a,b)=>-a-b,(a,b)=>a-b,(a,b)=>a+b,(a,b)=>b-a];
  return fs.map(f=>{let m=-1e9,r;for(const p of big){const a=p%w,b=p/w|0,v=f(a,b);if(v>m){m=v;r=[a/k,b/k]}}return r});
}

let scale=1;
function draw(){
  const cv=$('cv'), maxW=Math.min(innerWidth-32,588), maxH=innerHeight*.58;
  scale=Math.min(maxW/src.width,maxH/src.height);
  cv.width=src.width*scale;cv.height=src.height*scale;
  const x=cv.getContext('2d');x.drawImage(src,0,0,cv.width,cv.height);
  x.strokeStyle='#0fa883';x.lineWidth=3;x.beginPath();
  pts.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0]*scale,p[1]*scale));x.closePath();x.stroke();
  for(const p of pts){x.beginPath();x.arc(p[0]*scale,p[1]*scale,11,0,7);x.fillStyle='#0fa88399';x.fill();x.stroke()}
  document.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===filter));
  if(drag>=0)lupa(x,cv);
}
// Lupa: amplia 3x o ponto arrastado, no lado oposto ao dedo
function lupa(x,cv){
  const[px,py]=pts[drag], r=Math.min(72,cv.width*.22,cv.height*.3), z=scale*3;
  const cx=px*scale>cv.width/2?r+6:cv.width-r-6, cy=r+6;
  x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
  x.fillStyle='#000';x.fillRect(cx-r,cy-r,r*2,r*2);
  x.translate(cx,cy);x.scale(z,z);x.translate(-px,-py);x.drawImage(src,0,0);
  x.strokeStyle='#0fa883';x.lineWidth=2/z;x.beginPath();
  for(const j of[(drag+3)%4,(drag+1)%4]){x.moveTo(px,py);x.lineTo(...pts[j])}
  x.stroke();x.restore();
  x.strokeStyle='#fff';x.lineWidth=4;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();
  x.strokeStyle='#ff4f81';x.lineWidth=1.5;x.beginPath();x.moveTo(cx-14,cy);x.lineTo(cx+14,cy);x.moveTo(cx,cy-14);x.lineTo(cx,cy+14);x.stroke();
}
let drag=-1;
const pos=e=>{const r=$('cv').getBoundingClientRect();return[(e.clientX-r.left)*$('cv').width/r.width/scale,(e.clientY-r.top)*$('cv').height/r.height/scale]};
$('cv').onpointerdown=e=>{const p=pos(e),ds=pts.map(q=>Math.hypot(q[0]-p[0],q[1]-p[1])),m=Math.min(...ds);if(m<45/scale){drag=ds.indexOf(m);$('cv').setPointerCapture(e.pointerId);draw()}};
$('cv').onpointermove=e=>{if(drag<0)return;const p=pos(e);pts[drag]=[Math.max(0,Math.min(src.width,p[0])),Math.max(0,Math.min(src.height,p[1]))];draw()};
$('cv').onpointerup=$('cv').onpointercancel=()=>{if(drag<0)return;drag=-1;draw()};

// Homografia: leva cada pixel do resultado ao ponto correspondente na foto
function homography(W,H,q){
  const A=[];[[0,0],[W,0],[W,H],[0,H]].forEach(([u,v],i)=>{const[x,y]=q[i];A.push([u,v,1,0,0,0,-u*x,-v*x,x],[0,0,0,u,v,1,-u*y,-v*y,y])});
  for(let c=0;c<8;c++){let m=c;for(let r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[m][c]))m=r;[A[c],A[m]]=[A[m],A[c]];
    for(let r=0;r<8;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let j=c;j<9;j++)A[r][j]-=f*A[c][j]}}
  return A.map((r,i)=>r[8]/r[i]);
}
function warp(){
  const L=(a,b)=>Math.hypot(pts[a][0]-pts[b][0],pts[a][1]-pts[b][1]);
  let[W,H]=SIZE[mode];const wide=L(0,1)+L(3,2)>L(0,3)+L(1,2);
  if(wide!==W>H)[W,H]=[H,W];
  const h=homography(W,H,pts), sw=src.width, sh=src.height;
  const s=src.getContext('2d').getImageData(0,0,sw,sh).data, c=mk(W,H), x=c.getContext('2d'), o=x.createImageData(W,H);
  for(let v=0,i=0;v<H;v++)for(let u=0;u<W;u++,i+=4){
    const z=h[6]*u+h[7]*v+1;
    const X=Math.max(0,Math.min(sw-1.001,(h[0]*u+h[1]*v+h[2])/z)), Y=Math.max(0,Math.min(sh-1.001,(h[3]*u+h[4]*v+h[5])/z));
    const x0=X|0,y0=Y|0,a=X-x0,b=Y-y0,p=(y0*sw+x0)*4,q=p+sw*4;
    for(let k=0;k<3;k++)o.data[i+k]=(s[p+k]*(1-a)+s[p+4+k]*a)*(1-b)+(s[q+k]*(1-a)+s[q+4+k]*a)*b;
    o.data[i+3]=255;
  }
  if(filter==='beauty')beautify(o);else if(filter!=='orig')enhance(o,c);
  x.putImageData(o,0,0);return c;
}
// Remove sombras comparando cada pixel com a iluminação do fundo ao redor
function enhance(o,c){
  const{width:W,height:H,data:d}=o;
  const sm=mk(48,64),sx=sm.getContext('2d'),tmp=mk(W,H);tmp.getContext('2d').putImageData(o,0,0);
  sx.drawImage(tmp,0,0,48,64);
  const a=sx.getImageData(0,0,48,64),copy=a.data.slice();
  for(let y=0;y<64;y++)for(let x=0;x<48;x++){let m=0;
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const p=(Math.max(0,Math.min(63,y+j))*48+Math.max(0,Math.min(47,x+i)))*4;m=Math.max(m,(copy[p]*3+copy[p+1]*6+copy[p+2])/10)}
    const p=(y*48+x)*4;a.data[p]=a.data[p+1]=a.data[p+2]=m}
  sx.putImageData(a,0,0);
  const bg=mk(W,H),bx=bg.getContext('2d');bx.drawImage(sm,0,0,W,H);
  const l=bx.getImageData(0,0,W,H).data;
  for(let i=0;i<d.length;i+=4){
    // em cartões, só ajusta contraste para não lavar fundos coloridos
    const gain=mode==='card'?1:255/Math.max(60,l[i]);
    for(let k=0;k<3;k++)d[i+k]=(d[i+k]*gain-128)*1.18+132;
    if(filter!=='magic'){let g=(d[i]*3+d[i+1]*6+d[i+2])/10;if(filter==='bw')g=g>165?255:0;d[i]=d[i+1]=d[i+2]=g}
  }
}

// Embelezar: níveis automáticos, cor um pouco mais viva e nitidez suave
function beautify(o){
  const{width:W,height:H,data:d}=o, hs=Array(256).fill(0), lum=i=>(d[i]*3+d[i+1]*6+d[i+2])/10;
  for(let i=0;i<d.length;i+=4)hs[lum(i)|0]++;
  const pct=f=>{let n=0,v=0;while(v<255&&(n+=hs[v])<W*H*f)v++;return v};
  let lo=Math.min(pct(.01),70), hi=Math.max(pct(.97),180);
  for(let i=0;i<d.length;i+=4){
    for(let k=0;k<3;k++)d[i+k]=(d[i+k]-lo)*255/(hi-lo);
    const g=lum(i);for(let k=0;k<3;k++)d[i+k]=g+(d[i+k]-g)*1.12;
  }
  const s=d.slice(), r=W*4;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*r+x*4;
    for(let k=i;k<i+3;k++)d[k]=s[k]+(4*s[k]-s[k-4]-s[k+4]-s[k-r]-s[k+r])*.15}
}

// Folha A4 a 300 dpi, cartão no tamanho padrão (85,6 x 54 mm), centralizado
async function sheet(blobs){
  const px=mm=>mm*300/25.4, c=mk(2480,3508), x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  const im=await Promise.all(blobs.map(b=>createImageBitmap(b)));
  const sizes=im.map(i=>i.width>=i.height?[px(85.6),px(54)]:[px(54),px(85.6)]);
  const gap=px(18);let y=(c.height-sizes.reduce((a,s)=>a+s[1],0)-gap*(im.length-1))/2;
  im.forEach((img,n)=>{
    const[w,h]=sizes[n], left=(c.width-w)/2, r=px(3.18);
    const path=()=>{x.beginPath();x.moveTo(left+r,y);x.arcTo(left+w,y,left+w,y+h,r);x.arcTo(left+w,y+h,left,y+h,r);x.arcTo(left,y+h,left,y,r);x.arcTo(left,y,left+w,y,r);x.closePath()};
    x.save();path();x.clip();x.drawImage(img,left,y,w,h);x.restore();
    path();x.strokeStyle='#bbb';x.lineWidth=2;x.stroke();
    // marcas de corte do lado de fora dos cantos
    x.strokeStyle='#555';x.beginPath();const a=px(1.5),b=px(6);
    for(const[cx,dx]of[[left,-1],[left+w,1]])for(const[cy,dy]of[[y,-1],[y+h,1]]){
      x.moveTo(cx+dx*a,cy);x.lineTo(cx+dx*b,cy);x.moveTo(cx,cy+dy*a);x.lineTo(cx,cy+dy*b)}
    x.stroke();y+=h+gap;
  });
  return c;
}
// PDF: uma página para cada JPEG ({blob,w,h} em pixels e pw,ph em pontos)
async function makePdf(pgs){
  const enc=new TextEncoder(), parts=[], offs=[];let len=0;
  const add=v=>{const b=typeof v==='string'?enc.encode(v):v;parts.push(b);len+=b.length};
  const obj=(n,...v)=>{offs[n]=len;add(n+' 0 obj\n');v.forEach(add);add('\nendobj\n')};
  add('%PDF-1.4\n');
  obj(1,'<</Type/Catalog/Pages 2 0 R>>');
  obj(2,`<</Type/Pages/Kids[${pgs.map((p,i)=>3+i*3+' 0 R').join(' ')}]/Count ${pgs.length}>>`);
  for(let i=0;i<pgs.length;i++){
    const p=pgs[i], n=3+i*3, jpg=new Uint8Array(await p.blob.arrayBuffer()), draw=`q ${p.pw} 0 0 ${p.ph} 0 0 cm /I Do Q`;
    obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${p.pw} ${p.ph}]/Resources<</XObject<</I ${n+1} 0 R>>>>/Contents ${n+2} 0 R>>`);
    obj(n+1,`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`,jpg,'\nendstream');
    obj(n+2,`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
  }
  const start=len, total=offs.length;
  add(`xref\n0 ${total}\n0000000000 65535 f \n`+offs.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
// Cartão: frente e verso numa folha única. A4/A5: uma página por folha.
async function reduz(src,max,q){
  const k=Math.min(1,max/Math.max(src.width,src.height)), c=mk(Math.round(src.width*k),Math.round(src.height*k));
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  return{blob:await new Promise(r=>c.toBlob(r,'image/jpeg',q)),w:c.width,h:c.height};
}
async function docPdf(m,blobs,small){
  if(m==='card'){const c=await sheet(blobs.slice(0,2));return makePdf([{...await reduz(c,small?1754:3508,small?.75:.95),pw:595.28,ph:841.89}])}
  const pgs=[];
  for(const blob of blobs){
    const i=await createImageBitmap(blob);let[pw,ph]=m==='a4'?[595.28,841.89]:[419.53,595.28];
    if(i.width>i.height)[pw,ph]=[ph,pw];
    pgs.push({...(small?await reduz(i,1240,.7):{blob,w:i.width,h:i.height}),pw,ph});i.close();
  }
  return makePdf(pgs);
}
$('pdf').onclick=async()=>{
  const blobs=used().filter(Boolean).map(p=>p.blob), c=await sheet(blobs);
  $('prev').src=c.toDataURL('image/jpeg',.7);$('prev').hidden=false;
  download(new File([await docPdf('card',blobs)],`${await fileName()}_A4.pdf`,{type:'application/pdf'}));
};

const blobOf=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.92));
function labels(){
  const sheetMode=mode!=='card';
  $('more').hidden=!(sheetMode&&fromCam);
  $('ok').textContent=!sheetMode?'Salvar digitalização':queue.length?'Salvar e continuar':'Concluir';
}
async function commit(more){
  if(busy)return;busy=true;const lock=v=>['ok','more','cancel'].forEach(i=>$(i).disabled=v);lock(true);$('ok').textContent='Processando…';
  await new Promise(r=>setTimeout(r,50));
  try{
    const blob=await blobOf(warp()), item={blob,url:URL.createObjectURL(blob)}, L=list();
    if(mode==='card'){let i=slot??(sides===2&&L[0]?1:0);if(L[i])URL.revokeObjectURL(L[i].url);L[i]=item;slot=null}else L.push(item);
    await persist();
    const again=fromCam&&(mode==='card'?sides===2&&list()[0]&&!list()[1]:more===true);fromCam=false;
    await next();
    if(again){$('edit').hidden=true;openCam(mode==='card'?1:list().length)}
  }catch(e){labels();alert('Não foi possível processar. Ajuste os cantos e tente de novo.')}
  busy=false;lock(false);
}

const stamp=()=>new Date().toLocaleString('sv').replace(/\D/g,'');
const ses={};
const files=()=>{const session=ses[mode];return used().map((p,i)=>p&&new File([p.blob],`${mode}_${ses[mode]}_${mode==='card'?['frente','verso'][i]:i+1}.jpg`,{type:'image/jpeg'})).filter(Boolean)};
function download(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('save').onclick=async()=>{for(const f of files()){download(f);await new Promise(r=>setTimeout(r,500))}};
$('share').onclick=async()=>{const f=files();if(navigator.canShare?.({files:f})){try{await navigator.share({files:f})}catch(e){if(e.name!=='AbortError')alert('Não deu para compartilhar. Use "Baixar imagens".')}}else alert('Este navegador não compartilha esses arquivos. Use "Baixar imagens".')};
$('join').onclick=async()=>{
  const im=await Promise.all(list().map(async p=>{const i=new Image();i.src=p.url;await i.decode();return i}));
  const W=Math.max(...im.map(i=>i.width)),m=60,c=mk(W+m*2,im[0].height+im[1].height+m*3),x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);let y=m;
  for(const i of im){x.drawImage(i,m+(W-i.width)/2,y);y+=i.height+m}
  download(new File([await blobOf(c)],`cartao_${ses[mode]}_frente_verso.jpg`));
};
$('clear').onclick=()=>{list().forEach(p=>p&&URL.revokeObjectURL(p.url));docs[mode]=[];delete ses[mode];render()};
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;filter=mode==='card'?'beauty':'magic';render()});
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;draw()});
$('cam').onclick=()=>openCam(mode==='card'?(sides===2&&list()[0]&&!list()[1]?1:0):list().length);
$('shot').onclick=shot;$('camClose').onclick=()=>{closeCam();render()};
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{sides=+b.dataset.n;render()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('camera').hidden){closeCam();render()}});$('gal').onclick=()=>{slot=null;$('fg').click()};
for(const id of ['fc','fg'])$(id).onchange=e=>{queue=[...e.target.files];if(mode==='card')queue=queue.slice(0,slot!==null?1:sides);e.target.value='';if(queue.length)next()};
$('rot').onclick=()=>{const c=mk(src.height,src.width),x=c.getContext('2d'),h=src.height;x.translate(h,0);x.rotate(Math.PI/2);x.drawImage(src,0,0);
  const p=pts.map(([a,b])=>[h-b,a]);pts=[p[3],p[0],p[1],p[2]];src=c;draw()};
$('auto').onclick=()=>{pts=detect();draw()};
$('full').onclick=()=>{pts=[[0,0],[src.width,0],[src.width,src.height],[0,src.height]];draw()};
$('cancel').onclick=next;$('ok').onclick=()=>commit(false);$('more').onclick=()=>commit(true);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
// Documentos guardados no próprio aparelho (IndexedDB)
const dbp=new Promise((ok,no)=>{const r=indexedDB.open('meu-scanner',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
dbp.catch(()=>{});
async function tx(modo,fn){const db=await dbp;return new Promise((ok,no)=>{const t=db.transaction('docs',modo),r=fn(t.objectStore('docs'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}
async function persist(){
  const m=mode, L=docs[m];ses[m]??=stamp();const session=ses[m], id=m+'_'+session, pages=Array.from(L,p=>p?p.blob:null);
  try{const old=await tx('readonly',s=>s.get(id));if(pages.some(Boolean))await tx('readwrite',s=>s.put({...old,id,mode:m,session,pages,texto:''}));
    else if(old){await tx('readwrite',s=>s.put({...old,del:Date.now()}));delete ses[m]}navigator.storage?.persist?.();remind()}
  catch(e){alert('Não consegui guardar em Documentos. Baixe as imagens antes de fechar.')}
}
const NOMES={a4:'Folha A4',a5:'Folha A5',card:'Cartão'};
let thumbs=[], cat='Todos', allDocs=[];
const BASE=['Pessoais','Saúde','Casa','Contas','Banco','Outros'];
const catOf=r=>r.cat||'Outros';
const dataBR=s=>`${s.slice(6,8)}/${s.slice(4,6)}/${s.slice(0,4)}`;
const nameOf=r=>r.name||`${NOMES[r.mode]} ${dataBR(r.session)}`;
const safe=t=>t.replace(/[\\/:*?"<>|]+/g,'-').trim();
const curId=()=>mode+'_'+ses[mode];
const getRec=id=>tx('readonly',s=>s.get(id));
async function fileName(){let r;try{r=await getRec(curId())}catch(e){}return r?.name?safe(r.name):`${mode}_${ses[mode]}`}
function categories(){let mine=[];try{mine=JSON.parse(localStorage.getItem('cats'))||[]}catch(e){}return[...new Set([...BASE,...mine,...allDocs.map(catOf)])]}
async function edit(id){
  const r=await getRec(id);if(!r)return;allDocs=await tx('readonly',s=>s.getAll());
  $('eName').value=nameOf(r);$('eVal').value=r.val||'';$('eNew').value='';
  $('eCat').replaceChildren(...categories().map(c=>new Option(c,c)));$('eCat').value=catOf(r);
  const d=$('dlgEdit');d.returnValue='';
  d.onclose=async()=>{
    if(d.returnValue!=='ok')return;
    let c=$('eNew').value.trim()||$('eCat').value;
    if(['todos','lixeira','favoritos','★ favoritos'].includes(c.toLowerCase()))c='Outros';
    c=categories().find(x=>x.toLowerCase()===c.toLowerCase())||c;
    if(!BASE.includes(c))try{localStorage.setItem('cats',JSON.stringify([...new Set([...categories(),c])]))}catch(e){}
    try{await tx('readwrite',s=>s.put({...r,name:$('eName').value.trim(),cat:c,val:$('eVal').value}));remind()}catch(e){alert('Não consegui salvar o nome.')}
    showDocs();
  };
  d.showModal();
}
let sendId=0;
// Prepara o PDF antes do toque em enviar: o navegador exige que o envio venha direto do toque
async function openSend(r){
  let id=++sendId;const blobs=r.pages.filter(Boolean), base=safe(nameOf(r))||r.id;
  $('sName').textContent=nameOf(r);$('sSize').value='best';
  const imgs=blobs.map((b,i)=>new File([b],`${base}_${i+1}.jpg`,{type:'image/jpeg'}));
  const send=async f=>{if(!navigator.canShare?.({files:f})){$('sStatus').textContent='Este navegador não compartilha esses arquivos. Use "Baixar PDF".';return}
    try{await navigator.share({files:f})}catch(e){if(e.name!=='AbortError')$('sStatus').textContent='Não deu para enviar. Tente "Baixar PDF".'}};
  $('sImg').onclick=()=>send(imgs);$('dlgSend').showModal();
  const build=async()=>{
  id=++sendId;$('sStatus').textContent='Preparando o PDF…';$('sPdf').disabled=$('sDown').disabled=true;
  try{
    const pdf=new File([await docPdf(r.mode,blobs,$('sSize').value==='small')],base+'.pdf',{type:'application/pdf'});
    if(id!==sendId)return;
    $('sStatus').textContent=`PDF pronto: ${pdf.size<1e6?Math.ceil(pdf.size/1e3)+' KB':(pdf.size/1e6).toFixed(1)+' MB'}.`;$('sPdf').disabled=$('sDown').disabled=false;
    $('sPdf').onclick=()=>send([pdf]);$('sDown').onclick=()=>download(pdf);
  }catch(e){if(id===sendId)$('sStatus').textContent='Não consegui criar o PDF.'}
  };
  $('sSize').onchange=build;build();
}
$('info').onclick=()=>edit(curId());
$('send').onclick=async()=>{const r=await getRec(curId()).catch(()=>null);openSend({...r,id:curId(),mode,session:ses[mode]||stamp(),pages:used().map(p=>p?.blob)})};
async function showDocs(){
  try{allDocs=await tx('readonly',s=>s.getAll())}catch(e){$('docs').textContent='Não consegui abrir os documentos neste navegador.';return}
  allDocs.sort((a,b)=>b.session.localeCompare(a.session));paint();
}
function paint(){
  const box=$('docs');thumbs.forEach(URL.revokeObjectURL);thumbs=[];box.innerHTML='';
  const cs=['Todos','★ Favoritos',...categories(),'Lixeira'];if(!cs.includes(cat))cat='Todos';
  $('chips').replaceChildren(...cs.map(c=>{const b=document.createElement('button');b.className='s';b.textContent=c;b.setAttribute('aria-pressed',c===cat);b.onclick=()=>{cat=c;paint()};return b}));
  const plain=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), q=plain($('busca').value);
  const lixo=cat==='Lixeira';
  const found=allDocs.filter(r=>!!r.del===lixo&&(lixo||cat==='Todos'||(cat==='★ Favoritos'?r.fav:catOf(r)===cat))&&(plain(nameOf(r)).includes(q)||plain(r.texto||'').replace(/\s/g,'').includes(q.replace(/\s/g,''))));
  found.sort((a,b)=>lixo?b.del-a.del:(!!b.fav-!!a.fav));
  if(!found.length)box.textContent=lixo&&!q?'A lixeira está vazia.':allDocs.length?'Nenhum documento encontrado. Mude a busca ou a categoria.':'Nada aqui ainda. Toque na câmera para digitalizar.';
  for(const r of found){
    const el=document.createElement('div');el.className='item';
    const u=URL.createObjectURL(r.pages.find(Boolean));thumbs.push(u);
    const img=Object.assign(new Image(),{src:u,alt:''}), t=document.createElement('div');t.className='txt';
    const linha=(tag,txt)=>{const x=document.createElement(tag);x.textContent=txt;t.append(x);return x};
    linha('b',nameOf(r));
    linha('small',lixo?`Apaga em ${Math.max(0,Math.ceil((r.del+PRAZO-Date.now())/864e5))} dia(s)`:`${catOf(r)} · ${dataBR(r.session)}`);
    if(!lixo&&r.val){const v=linha('small',textoVal(r.val));if(diasPara(r.val)<=30)v.className='alerta'}
    img.onclick=t.onclick=()=>abreViewer(r);el.append(img,t);
    const botao=(k,rotulo,f)=>{const b=icone(k,rotulo,f);el.append(b);return b};
    if(!lixo){botao('star',r.fav?'Tirar dos favoritos':'Favoritar',()=>favorita(r)).classList.toggle('on',!!r.fav);botao('send','Enviar',()=>openSend(r))}
    botao('more','Mais opções',()=>menu(r,true));box.append(el);
  }
  if(!$('viewer').hidden&&vRec){const r=allDocs.find(r=>r.id===vRec.id);if(r){vRec=r;$('vName').textContent=nameOf(r)}}
}
const ICONES={'star': 'M12 4l2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z', 'send': 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', 'more': 'M12 5h.01M12 12h.01M12 19h.01', 'prep': 'M4 20l4-1L19 8l-3-3L5 16z', 'text': 'M5 6h14M12 6v13M9 19h6', 'edit': 'M4 6h16M4 12h10M4 18h7', 'rest': 'M5 12a7 7 0 1 0 2-5M5 4v4h4', 'del': 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'};
function icone(k,rotulo,f,comTexto){
  const b=document.createElement('button');b.className='ico';b.setAttribute('aria-label',rotulo);
  b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[k]}"/></svg>`;if(comTexto)b.append(rotulo);b.onclick=f;return b;
}
async function grava(novo){try{await tx('readwrite',s=>s.put(novo));await showDocs();remind()}catch(e){alert('Não consegui salvar a alteração.')}}
const favorita=r=>grava({...r,fav:!r.fav});
function carrega(r){
  docs[r.mode].forEach(p=>p&&URL.revokeObjectURL(p.url));
  docs[r.mode]=r.pages.map(b=>b?{blob:b,url:URL.createObjectURL(b)}:undefined);
  ses[r.mode]=r.session;mode=r.mode;filter=mode==='card'?'beauty':'magic';if(mode==='card')sides=r.pages[1]?2:1;
}
const fechaViewer=()=>{$('viewer').hidden=true;$('home').hidden=false;vRec=null};
async function excluir(r){
  if(!confirm('Mover para a lixeira? Você tem 30 dias para restaurar.'))return;
  if(ses[r.mode]===r.session){docs[r.mode]=[];delete ses[r.mode]}fechaViewer();await grava({...r,del:Date.now()});
}
const restaurar=async r=>{const{del,...volta}=r;fechaViewer();await grava(volta)};
async function apagar(r){if(!confirm('Apagar para sempre? Não dá para desfazer.'))return;await tx('readwrite',s=>s.delete(r.id));fechaViewer();showDocs()}
const preparar=r=>{$('viewer').hidden=true;openPrep(r)};
function menu(r,completo){
  const itens=r.del?[['Restaurar',()=>restaurar(r)],['Apagar de vez',()=>apagar(r)]]:[
    ...(completo?[['Enviar',()=>openSend(r)],['Preparar para envio',()=>preparar(r)],['Ler texto',()=>openOcr(r.id)],['Editar nome, categoria e validade',()=>edit(r.id)]]:[]),
    [r.fav?'Tirar dos favoritos':'Favoritar',()=>favorita(r)],
    ['Baixar imagens',()=>{carrega(r);$('save').onclick()}],
    ...(r.mode==='card'&&r.pages[0]&&r.pages[1]?[['Baixar frente e verso em 1 imagem',()=>{carrega(r);sides=2;$('join').onclick()}]]:[]),
    ['Gerenciar páginas',()=>{carrega(r);gerenciando=true;$('viewer').hidden=true;$('home').hidden=false;render();scrollTo(0,0)}],
    ['Excluir',()=>excluir(r)]];
  $('mName').textContent=nameOf(r);
  $('mList').replaceChildren(...[...itens,['Fechar',()=>{}]].map(([txt,f])=>{const b=document.createElement('button');b.className='s';b.textContent=txt;b.onclick=()=>{$('dlgMenu').close();f()};return b}));
  $('dlgMenu').showModal();
}
// ----- tela inteira -----
let vRec=null, vN=0, vPages=[], vUrl;
function mostra(){
  URL.revokeObjectURL(vUrl);vUrl=URL.createObjectURL(vPages[vN]);$('vImg').src=vUrl;$('vImg').alt=`Página ${vN+1}`;
  $('vNav').hidden=vPages.length<2;$('vNum').textContent=`${vN+1} de ${vPages.length}`;$('vPrev').disabled=!vN;$('vNext').disabled=vN===vPages.length-1;
}
function abreViewer(r){
  vRec=r;vN=0;vPages=r.pages.filter(Boolean);$('vName').textContent=nameOf(r);
  const d=(k,t,f)=>icone(k,t,()=>f(vRec),true);
  $('dock').replaceChildren(...(r.del?[d('rest','Restaurar',restaurar),d('del','Apagar de vez',apagar)]:
    [d('send','Enviar',openSend),d('prep','Preparar',preparar),d('text','Texto',x=>openOcr(x.id)),d('edit','Editar',x=>edit(x.id)),d('more','Mais',x=>menu(x,false))]));
  $('home').hidden=true;$('viewer').hidden=false;mostra();
}
$('vBack').onclick=()=>{fechaViewer();showDocs()};
$('vPrev').onclick=()=>{vN--;mostra()};$('vNext').onclick=()=>{vN++;mostra()};
let toqueX=null;
$('vStage').onpointerdown=e=>toqueX=e.clientX;
$('vStage').onpointerup=e=>{if(toqueX===null)return;const d=e.clientX-toqueX, n=vN+(d<0?1:-1);toqueX=null;if(Math.abs(d)>60&&n>=0&&n<vPages.length){vN=n;mostra()}};
// ----- botão de câmera com menu para cima -----
function fabItens(lista){
  $('fabMenu').replaceChildren(...lista.map(([txt,f])=>{const b=document.createElement('button');b.textContent=txt;b.onclick=f;return b}));
  $('fabMenu').hidden=!lista.length;$('fab').setAttribute('aria-expanded',!!lista.length);
}
function novo(m,n,galeria){
  fabItens([]);gerenciando=false;mode=m;sides=n;filter=m==='card'?'beauty':'magic';
  docs[m].forEach(p=>p&&URL.revokeObjectURL(p.url));docs[m]=[];delete ses[m];
  galeria?$('fg').click():openCam(0);
}
const menuGaleria=()=>fabItens([['Galeria: A4',()=>novo('a4',2,true)],['Galeria: A5',()=>novo('a5',2,true)],['Galeria: Cartão',()=>novo('card',2,true)]]);
const menuCartao=()=>fabItens([['Cartão: só frente',()=>novo('card',1)],['Cartão: frente e verso',()=>novo('card',2)]]);
$('fab').onclick=()=>fabItens($('fabMenu').hidden?[['A4',()=>novo('a4',2)],['A5',()=>novo('a5',2)],['Cartão',menuCartao],['Da galeria',menuGaleria]]:[]);
$('docs').onpointerdown=()=>fabItens([]);
$('done').onclick=tab;
$('bSearch').onclick=()=>{const b=$('busca');b.hidden=!b.hidden;if(b.hidden){b.value='';paint()}else b.focus()};
$('bCfg').onclick=()=>{fabItens([]);$('dlgCfg').showModal()};$('cfgClose').onclick=()=>$('dlgCfg').close();
$('busca').oninput=paint;
// Backup: um arquivo com tudo, cifrado com AES-GCM a partir da senha
const MAGIC='MSBK1', te=new TextEncoder(), td=new TextDecoder();
async function chave(senha,salt){
  const base=await crypto.subtle.importKey('raw',te.encode(senha),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
function askPass(novo,acao){
  $('passTitle').textContent=novo?'Criar backup':'Restaurar backup';
  $('passHelp').textContent=novo?'Use pelo menos 8 caracteres. Sem a senha não é possível recuperar o arquivo.':'Digite a senha usada neste backup.';
  $('pass2Box').hidden=!novo;$('pass1').value=$('pass2').value=$('passMsg').textContent='';
  $('passOk').disabled=false;
  $('passOk').onclick=async e=>{
    e.preventDefault();const s=$('pass1').value;
    if(novo&&s.length<8){$('passMsg').textContent='A senha precisa de 8 caracteres ou mais.';return}
    if(novo&&s!==$('pass2').value){$('passMsg').textContent='As senhas não são iguais.';return}
    $('passOk').disabled=true;$('passMsg').textContent='Processando…';
    try{const msg=await acao(s);$('dlgPass').close();$('pass1').value=$('pass2').value='';$('bkStatus').textContent=msg;remind()}
    catch(err){$('passOk').disabled=false;$('passMsg').textContent=novo?'Não consegui criar o backup.':'Não consegui restaurar. Confira a senha e o arquivo.'}
  };
  $('dlgPass').showModal();
}
async function makeBackup(senha){
  allDocs=await tx('readonly',s=>s.getAll());
  const blobs=[], lista=allDocs.map(r=>({...r,pages:Array.from(r.pages,b=>{if(!b)return 0;blobs.push(b);return b.size})}));
  const json=te.encode(JSON.stringify({cats:categories(),docs:lista}));
  const dados=await new Blob([new Uint32Array([json.length]),json,...blobs]).arrayBuffer();
  const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  const cifra=await crypto.subtle.encrypt({name:'AES-GCM',iv},await chave(senha,salt),dados);
  download(new File([MAGIC,salt,iv,cifra],`meu-scanner-backup_${stamp()}.msbk`,{type:'application/octet-stream'}));
  store.set('ultimoBackup',Date.now());
  return `Backup gerado com ${lista.length} documento(s). Confira o arquivo em Downloads e guarde uma cópia fora do celular.`;
}
async function restore(file,senha){
  const b=new Uint8Array(await file.arrayBuffer());
  if(td.decode(b.slice(0,5))!==MAGIC)throw Error('formato');
  const dados=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(21,33)},await chave(senha,b.slice(5,21)),b.slice(33));
  const n=new DataView(dados).getUint32(0,true), info=JSON.parse(td.decode(dados.slice(4,4+n)));
  let pos=4+n;
  const regs=info.docs.map(r=>({...r,pages:r.pages.map(t=>{if(!t)return null;const p=new Blob([dados.slice(pos,pos+t)],{type:'image/jpeg'});pos+=t;return p})}));
  const tem=new Set(await tx('readonly',s=>s.getAllKeys())), novos=regs.filter(r=>!tem.has(r.id));
  await tx('readwrite',s=>{novos.forEach(r=>s.add(r));return s.count()});
  store.set('cats',JSON.stringify([...new Set([...categories(),...info.cats])]));
  await showDocs();
  return `${novos.length} documento(s) restaurado(s). ${regs.length-novos.length} já estavam no aparelho e foram mantidos.`;
}
const diasPara=v=>{const[a,m,d]=v.split('-').map(Number), h=new Date();return Math.round((Date.UTC(a,m-1,d)-Date.UTC(h.getFullYear(),h.getMonth(),h.getDate()))/864e5)};
const textoVal=v=>{const d=diasPara(v), br=v.split('-').reverse().join('/');return d<0?`Vencido em ${br}`:d===0?'Vence hoje':d<=30?`Vence em ${d} dia(s), ${br}`:`Válido até ${br}`};
function avisoValidade(all){
  const lista=all.filter(r=>r.val&&diasPara(r.val)<=30).sort((a,b)=>a.val.localeCompare(b.val));
  $('venc').hidden=!lista.length;
  $('venc').replaceChildren(...lista.map(r=>{const b=document.createElement('button');b.className='s';b.style.cssText='display:block;width:100%;margin:4px 0';b.textContent=`${nameOf(r)}: ${textoVal(r.val)}`;b.onclick=()=>edit(r.id);return b}));
}
async function remind(){
  let total=0;try{const all=(await tx('readonly',s=>s.getAll())).filter(r=>!r.del);total=all.length;avisoValidade(all)}catch(e){}
  const dias=+(store.get('diasBackup')||1), ult=+store.get('ultimoBackup');
  $('bkDays').value=dias;
  $('remind').hidden=!(total&&(!ult||Date.now()-ult>=dias*864e5));
  $('remindText').textContent=ult?`Último backup gerado em ${new Date(ult).toLocaleDateString('pt-BR')}.`:'Você ainda não fez backup dos seus documentos.';
}
$('bkMake').onclick=$('remindBtn').onclick=()=>askPass(true,makeBackup);
$('bkLoad').onclick=()=>$('bkFile').click();
$('bkFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)askPass(false,s=>restore(f,s))};
$('bkDays').onchange=e=>{store.set('diasBackup',e.target.value);remind()};
$('passNo').onclick=()=>$('dlgPass').close();
remind();
let gerenciando=false;
function tab(){gerenciando=false;$('manage').hidden=$('viewer').hidden=true;$('home').hidden=false;showDocs();remind();scrollTo(0,0)}
render();

// ===== Preparar para envio: tudo é aplicado em uma cópia; o original não muda =====
let P=null, sel=null, move=null;
const load=b=>createImageBitmap(b);
async function openPrep(r){
  const pages=[];
  for(const b of r.pages)if(b)pages.push({img:await load(b),items:[]});
  P={r,pages,n:0};sel=null;$('wm').value='';$('lib').hidden=true;$('home').hidden=true;$('prep').hidden=false;paintPrep();scrollTo(0,0);
}
function closePrep(){P.pages.forEach(p=>p.img.close());P=null;$('prep').hidden=true;tab(true)}
function compose(c,pg,marca){
  const{img,items}=pg, W=img.width, H=img.height;c.width=W;c.height=H;
  const x=c.getContext('2d');x.drawImage(img,0,0);
  for(const it of items){if(it.img)x.drawImage(it.img,it.x,it.y,it.w,it.h);else{x.fillStyle='#000';x.fillRect(it.x,it.y,it.w,it.h)}}
  const t=$('wm').value.trim();
  if(t){
    x.save();const f=Math.round(Math.min(W,H)/18);x.font=`bold ${f}px sans-serif`;x.fillStyle='rgba(190,20,60,.3)';
    x.translate(W/2,H/2);x.rotate(-Math.PI/6);const d=Math.hypot(W,H)/2, passo=x.measureText(t).width+f*3;
    for(let y=-d,l=0;y<d;y+=f*4,l++)for(let a=-d-(l%2)*passo/2;a<d;a+=passo)x.fillText(t,a,y);
    x.restore();
  }
  if(marca&&sel){x.strokeStyle='#ff4f81';x.lineWidth=Math.max(3,W/200);x.strokeRect(sel.x,sel.y,sel.w,sel.h)}
}
function paintPrep(){
  const pg=P.pages[P.n], c=$('pcv');compose(c,pg,true);
  c.style.width=`min(100%,${60*c.width/c.height}vh)`;
  $('pNum').textContent=`Página ${P.n+1} de ${P.pages.length}`;$('pPrev').disabled=!P.n;$('pNext').disabled=P.n===P.pages.length-1;
  $('selBox').hidden=!sel;
  if(sel){$('hBox').hidden=!!sel.img;$('selW').value=sel.w/c.width*100;$('selH').value=sel.h/c.height*100}
}
function addItem(img,fw){
  const pg=P.pages[P.n], W=pg.img.width, H=pg.img.height, w=W*fw, h=img?w*img.height/img.width:H*.04;
  sel={img,w,h,x:(W-w)/2,y:(H-h)/2};pg.items.push(sel);paintPrep();
}
const at=e=>{const c=$('pcv'),r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
$('pcv').onpointerdown=e=>{const[a,b]=at(e), m=$('pcv').width*.025;
  sel=[...P.pages[P.n].items].reverse().find(i=>a>=i.x-m&&a<=i.x+i.w+m&&b>=i.y-m&&b<=i.y+i.h+m)||null;
  move=sel&&[a-sel.x,b-sel.y];if(sel)$('pcv').setPointerCapture(e.pointerId);paintPrep()};
$('pcv').onpointermove=e=>{if(!move)return;const[a,b]=at(e);sel.x=a-move[0];sel.y=b-move[1];compose($('pcv'),P.pages[P.n],true)};
$('pcv').onpointerup=$('pcv').onpointercancel=()=>move=null;
$('selW').oninput=e=>{const w=$('pcv').width*e.target.value/100;if(sel.img)sel.h*=w/sel.w;sel.w=w;compose($('pcv'),P.pages[P.n],true)};
$('selH').oninput=e=>{sel.h=$('pcv').height*e.target.value/100;compose($('pcv'),P.pages[P.n],true)};
$('selDel').onclick=()=>{const a=P.pages[P.n].items;a.splice(a.indexOf(sel),1);sel=null;paintPrep()};
$('pPrev').onclick=()=>{P.n--;sel=null;paintPrep()};$('pNext').onclick=()=>{P.n++;sel=null;paintPrep()};
$('wm').oninput=paintPrep;$('addBar').onclick=()=>addItem(null,.4);
$('addDate').onclick=()=>{const t=new Date().toLocaleDateString('pt-BR'), c=mk(360,70), x=c.getContext('2d');x.font='52px sans-serif';x.fillStyle='#111';x.textAlign='center';x.textBaseline='middle';x.fillText(t,180,35);addItem(c,.25)};
$('pCancel').onclick=closePrep;
$('pSave').onclick=async()=>{
  if(!$('wm').value.trim()&&!P.pages.some(p=>p.items.length)){alert('Adicione um item ou uma marca d’água antes de salvar.');return}
  $('pSave').disabled=true;
  try{
    const out=[];for(const pg of P.pages){const c=mk(1,1);compose(c,pg,false);out.push(await new Promise(r=>c.toBlob(r,'image/jpeg',.92)))}
    let session=stamp();while(await getRec(P.r.mode+'_'+session))session+='1';
    let i=0;const pages=Array.from(P.r.pages,b=>b?out[i++]:null);
    await tx('readwrite',s=>s.add({id:P.r.mode+'_'+session,mode:P.r.mode,session,pages,name:nameOf(P.r)+' (para envio)',cat:catOf(P.r)}));
    $('busca').value='';cat='Todos';closePrep();
  }catch(e){alert('Não consegui salvar a cópia.')}
  $('pSave').disabled=false;
};
// ----- assinatura -----
const sc=$('scv'), sx=sc.getContext('2d');let ink=null, temTraco=false;
const limpa=()=>{sx.clearRect(0,0,sc.width,sc.height);temTraco=false};
const sp=e=>{const r=sc.getBoundingClientRect();return[(e.clientX-r.left)*sc.width/r.width,(e.clientY-r.top)*sc.height/r.height]};
sc.style.touchAction='none';
sc.onpointerdown=e=>{ink=sp(e);sc.setPointerCapture(e.pointerId)};
sc.onpointermove=e=>{if(!ink)return;const p=sp(e);sx.strokeStyle='#10206b';sx.lineWidth=5;sx.lineCap='round';sx.beginPath();sx.moveTo(...ink);sx.lineTo(...p);sx.stroke();ink=p;temTraco=true};
sc.onpointerup=sc.onpointercancel=()=>ink=null;
// foto: o papel claro vira transparente e a cor da tinta é mantida
$('sFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const i=await load(f), k=Math.min(sc.width/i.width,sc.height/i.height);limpa();sx.drawImage(i,(sc.width-i.width*k)/2,(sc.height-i.height*k)/2,i.width*k,i.height*k);i.close();
    const o=sx.getImageData(0,0,sc.width,sc.height), d=o.data, L=j=>(d[j]*3+d[j+1]*6+d[j+2])/10, v=[];
    for(let j=0;j<d.length;j+=4)if(d[j+3])v.push(L(j));v.sort((a,b)=>a-b);const papel=v[v.length*.7|0];
    for(let j=0;j<d.length;j+=4)d[j+3]=Math.min(d[j+3],Math.max(0,(papel-25-L(j))*6));
    sx.putImageData(o,0,0);temTraco=true}catch(err){$('sMsg').textContent='Não consegui abrir a foto.'}};
// recorta só a área com tinta
function recorte(){
  const d=sx.getImageData(0,0,sc.width,sc.height).data;let a=sc.width,b=sc.height,c=-1,e=-1;
  for(let y=0;y<sc.height;y++)for(let x=0;x<sc.width;x++)if(d[(y*sc.width+x)*4+3]>30){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);e=Math.max(e,y)}
  if(!temTraco||c<0)return null;const o=mk(c-a+1,e-b+1);o.getContext('2d').drawImage(sc,-a,-b);return o;
}
function fecharSig(){$('dlgSig').close();limpa();$('sPass').value=''}
const usar=img=>{fecharSig();addItem(img,.3)};
const aviso=t=>$('sMsg').textContent=t;
$('addSig').onclick=()=>{limpa();aviso(store.get('assinatura')?'Há uma assinatura guardada. Digite a senha e toque em Abrir guardada.':'');$('dlgSig').showModal()};
$('sClear').onclick=limpa;$('sPhoto').onclick=()=>$('sFile').click();$('sClose').onclick=fecharSig;
$('sUse').onclick=()=>{const c=recorte();c?usar(c):aviso('Desenhe ou importe a assinatura.')};
$('sKeep').onclick=async()=>{const c=recorte(), s=$('sPass').value;
  if(!c)return aviso('Desenhe ou importe a assinatura.');if(s.length<8)return aviso('A senha precisa de 8 caracteres ou mais.');
  if(store.get('assinatura')&&!confirm('Substituir a assinatura guardada?'))return;
  try{const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    const dados=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await chave(s,salt),te.encode(c.toDataURL())));
    localStorage.setItem('assinatura',JSON.stringify([[...salt],[...iv],[...dados]]));usar(c)}catch(e){aviso('Não consegui guardar.')}};
$('sLoad').onclick=async()=>{const g=store.get('assinatura');if(!g)return aviso('Não há assinatura guardada.');
  try{const[salt,iv,dados]=JSON.parse(g).map(a=>new Uint8Array(a));
    const url=td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await chave($('sPass').value,salt),dados));
    const i=new Image();i.src=url;await i.decode();usar(i)}catch(e){aviso('Senha incorreta ou assinatura danificada.')}};
$('sErase').onclick=()=>{if(confirm('Apagar a assinatura guardada?')){try{localStorage.removeItem('assinatura')}catch(e){}aviso('Assinatura apagada.')}};

// ===== Bloqueio por PIN (bloqueia a tela; não criptografa os documentos) =====
const pinData=()=>{try{return JSON.parse(store.get('pin'))}catch(e){return null}};
async function hashPin(pin,salt){
  const k=await crypto.subtle.importKey('raw',te.encode(pin),'PBKDF2',false,['deriveBits']);
  return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt),iterations:310000,hash:'SHA-256'},k,256))).join();
}
// limita tentativas: após 5 erros, espera 30 segundos
async function confere(pin){
  const espera=+store.get('pinEspera')-Date.now();
  if(espera>0)throw Error(`Aguarde ${Math.ceil(espera/1000)} segundos.`);
  const p=pinData();
  if(await hashPin(pin,p.salt)===p.hash){store.set('pinErros',0);return}
  const n=+store.get('pinErros')+1;store.set('pinErros',n>=5?0:n);if(n>=5)store.set('pinEspera',Date.now()+30000);
  throw Error('PIN incorreto.');
}
let travado=false, saiu=0;
function trava(){travado=true;document.body.classList.add('locked');$('lockPin').value=$('lockMsg').textContent='';if(!$('lock').open)$('lock').showModal()}
function libera(){travado=false;document.body.classList.remove('locked');if($('lock').open)$('lock').close()}
$('lock').oncancel=e=>e.preventDefault();
$('lock').onclose=()=>{if(travado)$('lock').showModal()};
$('lockOk').onclick=async()=>{try{await confere($('lockPin').value);libera()}catch(e){$('lockMsg').textContent=e.message;$('lockPin').value=''}};
$('lockPin').onkeydown=e=>{if(e.key==='Enter')$('lockOk').click()};
document.addEventListener('visibilitychange',()=>{
  if(!pinData())return;
  if(document.hidden){saiu=Date.now();document.body.classList.add('locked')}
  else if(travado||Date.now()-saiu>30000)trava();else document.body.classList.remove('locked');
});
function pinUI(){const tem=!!pinData();$('pinSet').textContent=tem?'Trocar PIN':'Ativar PIN';$('pinOff').hidden=!tem;$('pinInfo').textContent=tem?'Ativado.':'Desativado.'}
let desligar=false;
function abrePin(off){
  desligar=off;$('pinTitle').textContent=off?'Desativar PIN':pinData()?'Trocar PIN':'Ativar PIN';
  $('oldBox').hidden=!pinData();$('newBox').hidden=off;$('pinOld').value=$('pinNew').value=$('pinRep').value=$('pinMsg').textContent='';$('dlgPin').showModal();
}
$('pinSet').onclick=()=>abrePin(false);$('pinOff').onclick=()=>abrePin(true);$('pinNo').onclick=()=>$('dlgPin').close();
$('pinOk').onclick=async()=>{
  const novo=$('pinNew').value;
  if(!desligar&&!/^\d{6}$/.test(novo))return $('pinMsg').textContent='O PIN precisa ter 6 números.';
  if(!desligar&&novo!==$('pinRep').value)return $('pinMsg').textContent='Os PINs não são iguais.';
  $('pinOk').disabled=true;
  try{
    if(pinData())await confere($('pinOld').value);
    if(desligar)localStorage.removeItem('pin');
    else{const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));localStorage.setItem('pin',JSON.stringify({salt,hash:await hashPin(novo,salt)}))}
    $('dlgPin').close();pinUI();
  }catch(e){$('pinMsg').textContent=e.message}
  $('pinOk').disabled=false;
};
pinUI();pinData()?trava():libera();

// ===== Leitura de texto (OCR) com Tesseract.js, carregado só quando usado =====
const OCR_SRC='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let ocrRec=null, ocrJob=0, ocrWorker=null;
function carregaOcr(){
  if(window.Tesseract)return Promise.resolve();
  return new Promise((ok,no)=>{const s=document.createElement('script');s.src=OCR_SRC;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no(Error('rede'))};document.head.append(s)});
}
function paraOcr(){ocrJob++;ocrWorker?.terminate();ocrWorker=null;$('oRead').disabled=$('oSave').disabled=false}
async function openOcr(id){
  const r=await getRec(id);if(!r)return;paraOcr();ocrRec=r;
  $('oName').textContent=nameOf(r);$('oText').value=r.texto||'';$('oMsg').textContent=r.texto?'Texto salvo.':'Escolha o idioma e toque em Ler texto. Na primeira vez, é preciso internet.';$('dlgOcr').showModal();
}
$('oRead').onclick=async()=>{
  if($('oText').value&&!confirm('Substituir o texto atual por uma nova leitura?'))return;
  const job=++ocrJob, pages=ocrRec.pages.filter(Boolean);let n=0;
  $('oRead').disabled=$('oSave').disabled=true;$('oMsg').textContent='Carregando o leitor…';
  try{
    await carregaOcr();if(job!==ocrJob)return;
    const w=await Tesseract.createWorker($('oLang').value,1,{logger:m=>{if(job===ocrJob&&m.status==='recognizing text')$('oMsg').textContent=`Lendo página ${n+1} de ${pages.length}: ${Math.round(m.progress*100)}%`}});
    if(job!==ocrJob){w.terminate();return}
    ocrWorker=w;const out=[];
    for(;n<pages.length;n++){const{data}=await w.recognize(pages[n]);if(job!==ocrJob)return;out.push(data.text.trim())}
    const achou=out.some(Boolean);
    $('oText').value=achou?out.map((t,i)=>out.length>1?`--- Página ${i+1} ---\n${t}`:t).join('\n\n'):'';
    $('oMsg').textContent=achou?'Leitura concluída. Confira o texto e toque em Salvar texto.':'Não encontrei texto. Confira o idioma e a nitidez.';
    paraOcr();
  }catch(e){if(job===ocrJob){paraOcr();$('oMsg').textContent='Não consegui ler. Verifique a internet e tente de novo.'}}
};
$('oCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('oText').value);$('oMsg').textContent='Texto copiado.'}catch(e){$('oText').select();$('oMsg').textContent='Texto selecionado. Use a opção Copiar do celular.'}};
$('oTxt').onclick=()=>{if($('oText').value)download(new File([$('oText').value],(safe(nameOf(ocrRec))||'texto')+'.txt',{type:'text/plain'}))};
$('oSave').onclick=async()=>{
  try{const r=await getRec(ocrRec.id);await tx('readwrite',s=>s.put({...r,texto:$('oText').value}));$('oMsg').textContent='Texto salvo. Já pode ser encontrado pela busca.';showDocs()}
  catch(e){$('oMsg').textContent='Não consegui salvar o texto.'}
};
$('oClose').onclick=()=>$('dlgOcr').close();$('dlgOcr').onclose=paraOcr;

// ===== Aviso de foto tremida: força das bordas (laplaciano) comparada ao contraste =====
function nitidez(){
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), x0=Math.max(0,Math.min(...xs)), y0=Math.max(0,Math.min(...ys));
  const bw=Math.min(src.width,Math.max(...xs))-x0, bh=Math.min(src.height,Math.max(...ys))-y0, k=Math.min(1,1200/Math.max(bw,bh));
  const w=Math.max(3,Math.round(bw*k)), h=Math.max(3,Math.round(bh*k)), c=mk(w,h), x=c.getContext('2d');x.drawImage(src,x0,y0,bw,bh,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data, g=new Float32Array(w*h);
  for(let i=0;i<g.length;i++)g[i]=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10;
  const tons=Array.from(g).sort((a,b)=>a-b), contraste=tons[tons.length*.995|0]-tons[tons.length*.005|0];
  if(contraste<40)return null; // sem contraste não dá para avaliar
  const mx=Math.round(w*.04)+9, my=Math.round(h*.04)+9; // ignora a borda do documento
  // Mede cada direção: em borda nítida a mudança acontece em 1 ou 2 pixels; tremida, se espalha
  const direcao=s=>{
    const v=[];
    for(let y=my;y<h-my;y++)for(let a=mx;a<w-mx;a++){
      const i=y*w+a, d=Math.abs(g[i+s]-g[i]);
      if(d<contraste*.04||d<Math.abs(g[i]-g[i-s])||d<Math.abs(g[i+2*s]-g[i+s]))continue; // só o centro da borda
      let lo=255,hi=0;for(let k=-8;k<=8;k++){const q=g[i+k*s];if(q<lo)lo=q;if(q>hi)hi=q}
      if(hi-lo>contraste*.2)v.push(d/(hi-lo));
    }
    if(v.length<60)return null;v.sort((a,b)=>a-b);return v[v.length*.75|0];
  };
  const r=[direcao(1),direcao(w)].filter(n=>n!==null);
  return r.length?Math.min(...r):null; // vale a pior direção
}
function checaNitidez(){const n=nitidez();$('blur').hidden=!(n!==null&&n<.45);$('retake').hidden=!fromCam}
$('retake').onclick=()=>{if(busy)return;$('edit').hidden=true;openCam(mode==='card'?slot:list().length)};

// ===== Lixeira: itens excluídos são apagados de vez após 30 dias (ao usar o app) =====
const PRAZO=30*864e5;
async function limpaLixeira(){
  try{const all=await tx('readonly',s=>s.getAll()), velhos=all.filter(r=>r.del&&Date.now()-r.del>=PRAZO);
    if(velhos.length)await tx('readwrite',s=>{velhos.forEach(r=>s.delete(r.id));return s.count()})}catch(e){}
}
limpaLixeira();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)limpaLixeira()});
