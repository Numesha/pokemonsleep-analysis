'use strict';
let encounterRows=[],encounterVisible=50,encounterOptions=null;
function encountersSetView(mode){
  $('encounterArea').hidden=true;
  $('bandWidth').closest('label').hidden=mode!=='pokemon';
  $('encounterSort').closest('label').hidden=mode!=='encounters';
}
function renderEncounters(opt){
  encounterOptions={...opt,encounterSort:$('encounterSort').value};
  encounterRows=engine.encounters(snapshot,encounterOptions,master);encounterVisible=50;
  $('resultArea').hidden=true;$('rankingArea').hidden=true;$('qualityArea').hidden=true;$('encounterArea').hidden=false;
  $('encounterTitle').textContent=opt.target+'が出たリサーチ';
  $('encounterCaption').textContent=fullCaption(opt);
  $('encounterSummary').textContent=num(encounterRows.length)+'回 / 合計 '+num(encounterRows.reduce((sum,r)=>sum+r.count,0))+'匹';
  $('encounterRarityNote').hidden=!opt.rarity;
  $('dirtyStatus').textContent='';renderEncounterRows();
}
function renderEncounterRows(){
  $('encounterRows').innerHTML=encounterRows.slice(0,encounterVisible).map(r=>{
    let stars=[1,2,3,4,5,0].filter(n=>r.stars[n]).map(n=>'<span class="encounter-badge">'+(n?'★'+n:'星未入力')+'：'+num(r.stars[n])+'匹</span>').join('');
    return '<article class="encounter-row"><div class="encounter-heading"><strong>'+escapeHtml(r.date)+' / '+r.research+'回目</strong><strong>'+(r.power===null?'パワー未入力':num(r.power))+'</strong></div><div class="muted">'+escapeHtml(r.island)+' / '+escapeHtml(r.event)+'</div><div class="encounter-meta"><span>'+num(r.count)+'匹</span>'+stars+'</div><div class="encounter-meta"><span>リサーチ：'+escapeHtml(r.sleepType)+'</span><span>PU：'+puLabels[r.pickup]+'</span><span>おこう：'+incenseLabels[r.incense]+(r.incensePokemon?'（'+escapeHtml(r.incensePokemon)+'）':'')+'</span></div><details><summary>この回の出現ポケモン'+(r.duplicate?'・同日同回の重複あり':'')+'</summary><ul class="encounter-pokemon">'+r.pokemon.map(p=>'<li><span>'+escapeHtml(p.name)+'</span><span>'+num(p.count)+'匹 / '+[1,2,3,4,5,0].filter(n=>p.stars[n]).map(n=>(n?'★'+n:'星未入力')+'×'+num(p.stars[n])).join('・')+'</span></li>').join('')+'</ul></details></article>';
  }).join('')||'<p class="empty">この条件で出現した記録はありません。</p>';
  $('moreEncounters').hidden=encounterRows.length<=encounterVisible;
}
document.querySelector('.view-switch').insertAdjacentHTML('beforeend','<label><input type="radio" name="analysisView" value="encounters">出会った記録</label>');
document.querySelector('[name=analysisView][value=encounters]').addEventListener('change',()=>{setView('encounters');if(snapshot)update()});
$('rangeFilters').insertAdjacentHTML('beforeend','<label hidden>記録の並び順<select id="encounterSort"><option value="power">ねむけパワーが低い順</option><option value="date">日付が新しい順</option></select></label>');
$('qualityArea').insertAdjacentHTML('afterend','<section id="encounterArea" hidden><div class="result-heading"><h2 id="encounterTitle"></h2><span id="encounterSummary"></span></div><p id="encounterCaption" class="muted"></p><p id="encounterRarityNote" class="notice" hidden>指定した星を1匹以上確認できた回です。各回の匹数・星は、そのポケモン全個体の内訳です。</p><div id="encounterRows"></div><button type="button" id="moreEncounters" hidden>さらに表示</button></section>');
$('moreEncounters').addEventListener('click',()=>{encounterVisible+=50;renderEncounterRows()});
// Keep secondary result tables available without crowding the first view.
for(const id of ['countDistribution','resultRows']){
  const section=$(id).closest('section'),heading=section.querySelector('h3');
  const detail=document.createElement('details'),summary=document.createElement('summary');
  detail.className=section.className;summary.textContent=heading.textContent;heading.remove();detail.append(summary,...section.childNodes);section.replaceWith(detail);
}
const manual=document.createElement('details'),summary=document.createElement('summary');
manual.className='manual-power';summary.textContent='ねむけパワーを数値で指定';manual.append(summary);
const bounds=document.createElement('div');bounds.className='filter-grid';
for(const id of ['minPower','maxPower'])bounds.append($(id).closest('label'));
manual.append(bounds);$('rangeFilters').insertAdjacentElement('beforebegin',manual);
for(const id of ['minPower','maxPower'])$(id).addEventListener('input',()=>manual.open=true);
$('powerPreset').addEventListener('change',()=>manual.open=$('powerPreset').value==='custom');
const originalExtrasSetView=extrasSetView;
extrasSetView=function(mode){originalExtrasSetView(mode);manual.hidden=mode==='quality'};
