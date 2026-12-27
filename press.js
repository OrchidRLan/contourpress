'use strict';
const Press = (() => {
  const palettes = {
    coast: ['#193a66', '#087f81', '#e55429'],
    ember: ['#5b2542', '#b0372e', '#f07924'],
    blueprint: ['#134cb3'],
    carbon: ['#262626']
  };
  const pages = {A4:[297,210], A5:[210,148], square:[200,200], portrait:[210,297]};
  const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  function length(points) {
    let n=0;
    for (let i=1;i<points.length;i++) n+=distance(points[i-1],points[i]);
    return n;
  }

  // An edge belongs to two cells. Its grid index, rather than a rounded
  // position, identifies their shared crossing.
  function contours(field, w, h, t) {
    const nodes = new Map();
    const edge = (id,x,y) => {
      if (!nodes.has(id)) nodes.set(id,{p:[x,y], next:[], used:false});
      return nodes.get(id);
    };
    function link(a,b) { a.next.push(b); b.next.push(a); }
    for (let y=0;y<h-1;y++) {
      for (let x=0;x<w-1;x++) {
        const i=y*w+x;
        const a=field[i]-t, b=field[i+1]-t, c=field[i+w+1]-t, d=field[i+w]-t;
        const ab=(a>0)!==(b>0), bc=(b>0)!==(c>0), cd=(c>0)!==(d>0), da=(d>0)!==(a>0);
        if (!ab && !bc && !cd) continue;
        const crossings=[];
        if (ab) crossings.push(edge(2*i, x+a/(a-b), y));
        if (bc) crossings.push(edge(2*(i+1)+1, x+1, y+b/(b-c)));
        if (cd) crossings.push(edge(2*(i+w), x+d/(d-c), y+1));
        if (da) crossings.push(edge(2*i+1, x, y+a/(a-d)));
        if (crossings.length===4 && a*c < b*d) crossings.unshift(crossings.pop());
        link(crossings[0],crossings[1]);
        if (crossings.length===4) link(crossings[2],crossings[3]);
      }
    }
    const paths=[];
    function walk(start) {
      const path=[];
      let node=start;
      while (node) {
        node.used=true;
        path.push(node.p);
        const next=node.next.find(n=>!n.used);
        if (!next && node.next.length===2 && node.next.includes(start)) path.push(start.p);
        node=next;
      }
      if (path.length>=2) paths.push(path);
    }
    for (const n of nodes.values()) if (!n.used && n.next.length===1) walk(n);
    for (const n of nodes.values()) if (!n.used) walk(n);
    return paths;
  }

  function travel(paths) {
    let n=0;
    for (let i=1;i<paths.length;i++) n+=distance(paths[i-1].at(-1),paths[i][0]);
    return n;
  }
  // Keep the first stroke fixed and reverse open paths when cheaper.
  function route(paths) {
    if (paths.length<2) return paths;
    const todo=paths.slice(1), out=[paths[0]];
    while (todo.length) {
      const tip=out.at(-1).at(-1);
      let best=Infinity, index=0, reverse=false;
      for (let i=0;i<todo.length;i++) {
        const p=todo[i], a=distance(tip,p[0]), b=distance(tip,p.at(-1));
        if (Math.min(a,b)<best) { best=Math.min(a,b); index=i; reverse=b<a; }
      }
      const [chosen]=todo.splice(index,1);
      out.push(reverse ? chosen.slice().reverse() : chosen);
    }
    return travel(out)<travel(paths) ? out : paths;
  }

  function study(kind='rift',w=300,h=197) {
    const field=new Float32Array(w*h);
    const {sin,cos,hypot,exp,atan2}=Math;
    let min=Infinity,max=-Infinity;
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const x=(i/(w-1)-.5)*3.2, y=(j/(h-1)-.5)*2.1;
      const u=x+.14*sin(3*y+.9*sin(2*x))+.08*cos(5*y-2*x);
      const v=y+.14*sin(2*x+1.6*y)+.10*sin(4*x-2*y);
      const r=hypot(u,v), theta=atan2(v,u);
      const hill=(a,b,s)=>exp(-((u-a)**2+(v-b)**2)/s);
      const z=kind==='dune' ? v+.17*cos(2*u-3*v)+.1*sin(3*v+3*u)+.07*cos(8*u+5*v)
        : kind==='orbit' ? cos(6*r+.45*sin(4*theta)*Math.min(1,r*4))-.68*r
        : hill(-.72,.21,.58)+.86*hill(.69,-.24,.39)+.46*hill(.81,.76,.26)
          -.29*hill(.12,-.08,.16)+.06*sin(5*u-4*v)+.025*cos(9*u+6*v);
      field[j*w+i]=z;
      min=Math.min(min,z); max=Math.max(max,z);
    }
    return {field:field.map(n=>(n-min)/(max-min)),w,h};
  }

  // Inspect common still-image dimensions before asking the browser to decode.
  function rasterSize(bytes,mime) {
    const data=new DataView(bytes);
    const tag=(i,n)=>String.fromCharCode(...new Uint8Array(bytes,i,n));
    const u16=(i,le=false)=>data.getUint16(i,le);
    const u24=i=>u16(i,true)+65536*data.getUint8(i+2);
    let w,h;
    if(bytes.byteLength<24) throw new Error('Incomplete image header.');
    if(mime==='image/png' && data.getUint32(0)===0x89504e47 && tag(12,4)==='IHDR'){
      w=data.getUint32(16);h=data.getUint32(20);
    } else if(mime==='image/webp' && tag(0,4)==='RIFF' && tag(8,4)==='WEBP'){
      if(tag(12,4)==='VP8X' && bytes.byteLength>=30){w=u24(24)+1;h=u24(27)+1;}
      if(tag(12,4)==='VP8 ' && bytes.byteLength>=30){w=u16(26,true)&16383;h=u16(28,true)&16383;}
      if(tag(12,4)==='VP8L' && bytes.byteLength>=25){
        const bits=data.getUint32(21,true);
        w=(bits&16383)+1;h=((bits>>>14)&16383)+1;
      }
    } else if(mime==='image/jpeg' && u16(0)===0xffd8){
      let i=2;
      while(i+9<bytes.byteLength && data.getUint8(i)===255){
        while(i<bytes.byteLength && data.getUint8(i)===255) i++;
        if(i+8>bytes.byteLength) break;
        const marker=data.getUint8(i++), len=u16(i);
        if(len<2 || marker===0xda || marker===0xd9) break;
        if([0xc0,0xc1,0xc2].includes(marker)){h=u16(i+3);w=u16(i+5);break;}
        i+=len;
      }
    }
    if(!w || !h) throw new Error('Unsupported image header. Try a still RGB PNG or JPEG.');
    if(w*h>50000000) throw new Error('Use a smaller image (up to 50 MP).');
    return [w,h];
  }

  function luminance(rgba) {
    const gray=new Float32Array(rgba.length/4);
    for(let i=0;i<rgba.length;i+=4) {
      const a=rgba[i+3]/255;
      gray[i/4]=1-a+a*(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])/255;
    }
    return gray;
  }

  function plan({field,w,h}, {page='A4',palette='coast',levels=32,minLength=3,
                             invert=false,contrast=1,sort=true,nib=.35}={}) {
    if (w*h!==field.length || w<2 || h<2 || w*h>160000 || !Number.isInteger(levels)
        || levels<1 || levels>64 || !(contrast>0) || !(nib>0) || !(minLength>=0))
      throw new Error('Invalid grid or settings');
    const [width,height]=pages[page], ink=palettes[palette];
    const scale=Math.min((width-24)/(w-1),(height-24)/(h-1));
    const dx=(width-(w-1)*scale)/2, dy=(height-(h-1)*scale)/2;
    const layers=ink.map(color=>({color,paths:[]}));
    let count=0, inkMm=0, vertices=0, discarded=0;
    const round=n=>Math.round(n*100)/100;
    for(let k=0;k<levels;k++) {
      const value=.5+((k+.5)/levels-.5)/contrast;
      if (value<=0 || value>=1) continue;
      const l=layers[Math.floor(k*ink.length/levels)];
      for (const raw of contours(field,w,h,invert?1-value:value)) {
        const path=raw.map(([x,y])=>[round(dx+x*scale), round(dy+y*scale)]);
        const mm=length(path);
        if (mm<minLength || mm===0) {discarded++; continue;}
        vertices+=path.length;
        if (++count>3000 || vertices>180000) throw new Error('Too dense. Reduce contours or increase the minimum stroke.');
        inkMm+=mm;
        l.paths.push(path);
      }
    }
    let travelMm=0, originalMm=0;
    for (const l of layers) {
      originalMm+=travel(l.paths);
      if (sort) l.paths=route(l.paths);
      travelMm+=travel(l.paths);
    }
    return {width,height,nib,layers,count,inkMm,travelMm,originalMm,discarded};
  }

  function svg(job, moves=false) {
    const {width,height,nib,layers}=job;
    const out=[`<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" fill="none" stroke-linecap="round" stroke-linejoin="round">`];
    layers.forEach(({color,paths},i)=>{
      if(!paths.length) return;
      out.push(`<g id="pen-${i+1}" inkscape:groupmode="layer" inkscape:label="${i+1} ${color}" stroke="${color}" stroke-width="${nib}">`);
      for (const path of paths) out.push(`<path d="M${path.join('L')}"/>`);
      out.push('</g>');
      if (moves) {
        out.push('<g stroke="#bd328b" stroke-width="0.32" stroke-dasharray="1 1">');
        for (let j=1;j<paths.length;j++) out.push(`<path d="M${paths[j-1].at(-1)}L${paths[j][0]}"/>`);
        out.push('</g>');
      }
    });
    return out.concat('</svg>').join('\n');
  }
  return {rasterSize,plan,study,svg,contours,length,travel,route,luminance,pages,palettes};
})();
if (typeof module!=='undefined') module.exports=Press;
