'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  let loading=false, job=null, photo=null, filename='', pending, generation=0;
  const metres=n=>(n/1000).toFixed(2)+' m';
  function fit(){
    if (!job || !$('paper').firstChild) return;
    const {width,height}=$('board').getBoundingClientRect();
    const w=Math.min(width,height*job.width/job.height);
    Object.assign($('paper').firstChild.style,{width:w+'px',height:w*job.height/job.width+'px'});
  }
  function render(){
    clearTimeout(pending);
    $('levelOut').value=$('levels').value;
    $('contrastOut').value=$('contrast').value+'%';
    $('minOut').value=$('minLength').value+' mm';
    const study=$('study').value;
    $('identity').textContent=study==='file'?filename:'Study '+$('study').selectedOptions[0].text;
    $('size').textContent=Press.pages[$('page').value].join(' × ')+' mm';
    $('notice').hidden=true;
    $('inks').replaceChildren();
    try {
      job=Press.plan(study==='file'?photo:Press.study(study),{
        page:$('page').value, palette:$('palette').value, levels:+$('levels').value,
        contrast:$('contrast').value/100,minLength:+$('minLength').value,
        sort:$('sort').checked,nib:parseFloat($('nib').value)
      });
      if(!job.count) throw new Error('No strokes. Lower the minimum stroke or try another image.');
      $('paper').innerHTML=Press.svg(job,$('moves').checked);
      $('paper').firstChild.setAttribute('aria-label','Preview of '+job.count+' strokes');
      fit();
      for(const layer of job.layers) {
        const legend=document.createElement('span'), dot=document.createElement('i');
        dot.style.backgroundColor=layer.color;
        legend.append(dot,String(layer.paths.length));
        $('inks').append(legend);
      }
    } catch (err) {
      job=null;
      $('paper').replaceChildren();
      $('notice').textContent=err.message; $('notice').hidden=false;
    }
    $('save').disabled=loading || !job;
    $('count').textContent=job?.count??'–';
    $('ink').textContent=job?metres(job.inkMm):'–';
    $('travel').textContent=job?metres(job.travelMm):'–';
    $('gain').textContent=job?(job.originalMm?(100*(1-job.travelMm/job.originalMm)).toFixed(1):0)+'%':'–';
  }
  $('settings').addEventListener('input',e=>{
    if(e.target===$('photo')) return;
    if(e.target===$('study')) { generation++; loading=false; }
    $('save').disabled=true;
    clearTimeout(pending);
    pending=setTimeout(render,60);
  });
  $('moves').onchange=render;
  $('reset').onclick=()=>{
    generation++; loading=false;
    $('settings').reset(); $('moves').checked=false;
    $('feedback').textContent='PNG, JPG or WebP · Stays on this device';
    photo=null; filename='';
    $('study').querySelector('[value=file]')?.remove();
    render();
  };
  $('upload').onclick=()=>$('photo').click();
  $('photo').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if(!file) return;
    const request=++generation;
    loading=true; $('save').disabled=true;
    let url;
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024**2)
        throw new Error('Choose a PNG, JPEG or WebP up to 20 MiB.');
      Press.rasterSize(await file.arrayBuffer(),file.type);
      if(generation!==request) return;
      const img=new Image();
      url=URL.createObjectURL(file);
      img.src=url;
      await img.decode();
      if (generation!==request) return;
      if(img.naturalWidth*img.naturalHeight>50000000) throw new Error('Use a smaller image (up to 50 MP).');
      const scale=320/Math.max(img.naturalHeight,img.naturalWidth);
      const c=document.createElement('canvas');
      const w=c.width=Math.max(2,Math.round(img.naturalWidth*scale));
      const h=c.height=Math.max(2,Math.round(img.naturalHeight*scale));
      const ctx=c.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,w,h);
      photo={w,h,field:Press.luminance(ctx.getImageData(0,0,w,h).data)};
      filename=file.name;
      if (!$('study').querySelector('[value=file]')) $('study').add(new Option('Local image','file'));
      $('study').value='file';
      $('feedback').textContent=`Sampled at ${w} × ${h} · Local only`;
      render();
    } catch (err) {
      if(generation===request) $('feedback').textContent=err.name==='EncodingError'?'Could not decode image.':err.message;
    } finally {
      if(url) URL.revokeObjectURL(url);
      if(generation===request) { loading=false; $('save').disabled=!job; }
    }
  };
  $('save').onclick=()=>{
    if (!job || loading) return;
    const a=document.createElement('a');
    a.download='contourpress-'+$('study').value+'.svg';
    a.href=URL.createObjectURL(new Blob([Press.svg(job)],{type:'image/svg+xml'}));
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  new ResizeObserver(fit).observe($('board'));
  render();
})();
