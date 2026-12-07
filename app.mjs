import {DEFAULTS,ALL_STUDENTS,normalize,calculate,comparisons} from './model.mjs';
const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-US');
const percent = n => n > 0 && n < .001 ? '<0.1%' : `${(n*100).toFixed(1)}%`;
const inchesLabel = n => `${Math.floor(n/12)}′${n%12}″`;
const countLabel = (n, modeled=false) => n>0&&n<1 ? 'less than 1' : `${modeled?'≈ ':''}${fmt.format(Math.round(n))}`;
let campus, heights, state, result, announcementTimer;
function toast(message) { $('toast').textContent=message; $('toast').hidden=false; clearTimeout(toast.timer); toast.timer=setTimeout(()=>$('toast').hidden=true,3500); }
function readHash() {try {return {...DEFAULTS,...JSON.parse(decodeURIComponent(location.hash.slice(1)))}} catch {return {...DEFAULTS}}}
function syncControls() {
  document.querySelector(`input[name=sex][value="${state.sex}"]`).checked=true;
  $('race').value=state.race; $('jewish').checked=state.jewish; $('jewish-percent').value=state.jewishPercent;
  $('height-on').checked=state.heightOn; $('height').value=state.height;
  $('encounter-count').value=state.encounters; $('custom-circle').checked=state.customCircle; $('circle-percent').value=state.circlePercent;
}
function update(patch, sync=false) {state=normalize({...state,...patch},campus); if(sync)syncControls(); render();}
function paintOrbit(share) {
  const svg=$('orbit'); const ns='http://www.w3.org/2000/svg';
  if(!svg.childElementCount){
    for(const radius of [68,108,145]){const ring=document.createElementNS(ns,'circle');Object.entries({cx:160,cy:160,r:radius,fill:'none',stroke:'#5b456c','stroke-width':.6,'stroke-opacity':.5}).forEach(([k,v])=>ring.setAttribute(k,v));svg.append(ring);}
    const group=document.createElementNS(ns,'g');group.id='orbit-dots';
    for(let i=0;i<700;i++){const angle=i*2.399963229728653;const radius=142*Math.sqrt((i+.5)/700);const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',160+radius*Math.cos(angle));dot.setAttribute('cy',160+radius*Math.sin(angle));dot.setAttribute('r',1.6);group.append(dot);}svg.append(group);
  }
  const n=share===0?0:Math.max(1,Math.round(share*700));
  [...$('orbit-dots').children].forEach((dot,i)=>{dot.setAttribute('fill',i<n?'#f6b29a':'#776286');dot.setAttribute('opacity',i<n?'1':'.5');});
}
function render(){
  result=calculate(state,campus,heights);
  const r=result;
  $('religion-controls').hidden=!state.jewish; $('height-controls').hidden=!state.heightOn;
  $('jewish-value').textContent=`${state.jewishPercent.toFixed(1)}%`;
  $('height-value').replaceChildren(document.createTextNode(inchesLabel(state.height)+' '));
  const cm=document.createElement('small');cm.textContent=`${(state.height*2.54).toFixed(1)} cm`;$('height-value').append(cm);
  $('result-type').textContent=r.modeled?'ILLUSTRATIVE ESTIMATE':'OBSERVED CAMPUS COUNT';
  $('result-number').replaceChildren();
  if(r.modeled){const approx=document.createElement('small');approx.textContent='≈';$('result-number').append(approx);}
  $('result-number').append(document.createTextNode(r.count>0&&r.count<1?'<1':fmt.format(Math.round(r.count))));
  $('result-share').textContent=`${percent(r.share)} of USC’s undergraduate population`;
  const group=campus.groups.find(g=>g.id===state.race);
  $('result-summary').textContent=[state.sex==='all'?'All reported sexes':state.sex==='female'?'Female':'Male',group?.label,state.jewish?'Jewish':null,state.heightOn?`${inchesLabel(state.height)}+`:null].filter(Boolean).join(' · ');
  $('race-note').textContent=state.race==='all'?'IPEDS groups are limited reporting categories, not a full account of someone’s identity.':group?.type==='reporting'?'This is an administrative reporting group, not a racial identity.':'This filter excludes nonresidents and unknown race because their racial identities are not available in this table. Hispanic/Latino can be any race; other race groups are non-Hispanic.';
  const steps=[
    ['USC undergraduates','Observed · Fall 2025',campus.total,false],
    ['Reported sex',state.sex==='all'?'No restriction':'Observed count',r.sexCount,false],
    ['Race / ethnicity',state.race==='all'?'No restriction':'Observed joint count',r.raceCount,false],
    ['Jewish preference',state.jewish?`${state.jewishPercent.toFixed(1)}% assumed share`:'No restriction',r.religionCount,state.jewish],
    ['Minimum height',state.heightOn?`${inchesLabel(state.height)} · national proxy`:'No restriction',r.count,r.modeled]
  ];
  $('funnel').replaceChildren();
  for(const [label,detail,count,modeled]of steps){
    const row=document.createElement('div');row.className='funnel-row';
    const title=document.createElement('div');title.className='funnel-label';title.textContent=label;
    const sub=document.createElement('span');sub.textContent=detail;title.append(sub);
    const track=document.createElement('div');track.className='bar-track';track.setAttribute('aria-hidden','true');
    const bar=document.createElement('div');bar.className='bar-fill';bar.style.width=`${100*count/campus.total}%`;track.append(bar);
    const value=document.createElement('div');value.className='funnel-count';value.textContent=countLabel(count,modeled);
    row.append(title,track,value);$('funnel').append(row);
  }
  $('comparisons').replaceChildren();
  const options=comparisons(state,campus,heights);
  if(!options.length){const p=document.createElement('p');p.className='empty';p.textContent='You’re already seeing the whole campus. Add a preference to explore its effect.';$('comparisons').append(p);}
  for(const option of options){const row=document.createElement('div');row.className='comparison';const text=document.createElement('div');const label=document.createElement('p');label.textContent=option.label;const sub=document.createElement('p');sub.className='compare-sub';const gain=document.createElement('span');gain.className='gain';gain.textContent=`+${countLabel(option.gain,false)} `;sub.append(gain,document.createTextNode(`in the pool · ${countLabel(option.count,true)} total`));text.append(label,sub);const button=document.createElement('button');button.type='button';button.textContent='Try it';button.setAttribute('aria-label',option.label);button.onclick=()=>{update(option.patch,true);$('result-title').scrollIntoView({behavior:'smooth',block:'nearest'});};row.append(text,button);$('comparisons').append(row);}
  paintOrbit(r.share);
  $('encounter-value').textContent=state.encounters;$('circle-controls').hidden=!state.customCircle;$('circle-value').textContent=`${state.circlePercent.toFixed(1)}%`;
  $('encounter-result').textContent=r.encounterChance>0.999&&r.encounterChance<1?'>99.9%':percent(r.encounterChance);
  $('encounter-base').textContent=state.customCircle?`Using your ${state.circlePercent.toFixed(1)}% social-circle assumption, independent of the campus pool.`:`Using the current campus qualifying share: ${percent(r.share)}.`;
  $('encounter-formula').textContent=`1 − (1 − ${r.encounterShare.toFixed(5)})^${state.encounters}. Here p = ${(r.encounterShare*100).toFixed(3)}% and m = ${state.encounters}.`;
  clearTimeout(announcementTimer);announcementTimer=setTimeout(()=>{$('result-announcement').textContent=`${r.modeled?'Illustrative estimate':'Observed campus count'}: ${countLabel(r.count)} people, ${percent(r.share)} of undergraduates.`;},250);
}
async function init(){
  try {
    [campus,heights]=await Promise.all(['campus-data.json','height-data.json'].map(async path=>{const response=await fetch(`./${path}`);if(!response.ok)throw new Error(`Could not load ${path}`);return response.json();}));
    state=normalize(readHash(),campus);
    for(const [type,label]of [['race','Race / ethnicity as reported'],['reporting','Separate reporting groups']]){const og=document.createElement('optgroup');og.label=label;for(const g of campus.groups.filter(g=>g.type===type)){const op=document.createElement('option');op.value=g.id;op.textContent=g.label;og.append(op);}$('race').append(og);}
    for(const g of campus.groups){const row=document.createElement('tr');const label=document.createElement('th');label.scope='row';label.textContent=g.label;row.append(label);for(const n of [g.male,g.female,g.male+g.female]){const cell=document.createElement('td');cell.textContent=fmt.format(n);row.append(cell);}$('campus-table').append(row);}
    document.querySelectorAll('input[name=sex]').forEach(input=>input.addEventListener('change',()=>update({sex:input.value})));
    for(const [id,key,kind]of [['race','race','select'],['jewish','jewish','check'],['jewish-percent','jewishPercent','number'],['height-on','heightOn','check'],['height','height','number'],['encounter-count','encounters','number'],['custom-circle','customCircle','check'],['circle-percent','circlePercent','number']]){$(id).addEventListener('input',()=>update({[key]:kind==='check'?$(id).checked:kind==='number'?Number($(id).value):$(id).value}));}
    $('reset').onclick=()=>update(DEFAULTS,true);$('all-students').onclick=()=>update(ALL_STUDENTS,true);$('hillel-reset').onclick=()=>update({jewishPercent:9.5},true);
    $('copy').onclick=async()=>{const url=new URL(location.href);url.hash=encodeURIComponent(JSON.stringify(state));history.replaceState(null,'',url);try{await navigator.clipboard.writeText(url.href);toast('Scenario link copied. Site access still applies.');}catch{toast('Scenario saved in the address bar. Copy its URL to share.');}};
    $('download-scenario').onclick=()=>{const record={created:new Date().toISOString(),scenario:state,result:{count:result.count,share:result.share,modeled:result.modeled,encounterChance:result.encounterChance},population:campus.population,sources:{campus:campus.source,religion:campus.jewish.source,height:heights.sources},assumptions:[campus.jewish.method,heights.limitations,'Not a measure of relationship availability, compatibility, or marriage likelihood.']};const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='propinquitor-scenario.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#%7B'))update(readHash(),true);});
    syncControls();render();$('load-status').hidden=true;$('explore').hidden=false;$('encounters').hidden=false;
  } catch(error) {$('load-status').className='error';$('load-status').textContent='The source data could not load. Please reload the page to try again.';console.error(error);}
}
init();
