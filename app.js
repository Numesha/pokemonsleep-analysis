'use strict';
const master=window.AnalysisMaster,engine=window.ResearchAnalysis,$=id=>document.getElementById(id);
const puLabels={unknown:'未確認',none:'なし',small:'小PU',medium:'中PU',large:'大PU'},incenseLabels={unknown:'未確認',none:'使用なし',used:'使用あり'},sleepLabels={normalSame:'通常・同タイプ',normalBalanced:'通常・特徴なし',mixedSame:'闇鍋・同タイプ',mixedOther:'闇鍋・別タイプ',mixedBalanced:'闇鍋・特徴なし',unknown:'未確認'};
let snapshot=null,result=null,names=[],visibleRecords=200,loadSerial=0;
let viewMode='pokemon',ranking=[],rankingOptions=null,visibleRanking=50;
const researchTypeLabels={'うとうと':'うとうと','すやすや':'すやすや','ぐっすり':'ぐっすり','とくちょうなし':'とくちょうなし',unknown:'未確認'};
const powerPresets=[
  {id:'all',label:'全範囲',min:'',max:''},
  {id:'under10m',label:'1,000万未満',min:'0',max:'9999999'},
  {id:'10m-50m',label:'1,000万〜5,000万未満',min:'10000000',max:'49999999'},
  {id:'50m-100m',label:'5,000万〜1億未満',min:'50000000',max:'99999999'},
  {id:'100m-200m',label:'1億〜2億未満',min:'100000000',max:'199999999'},
  {id:'200m-500m',label:'2億〜5億未満',min:'200000000',max:'499999999'},
  {id:'500m-1b',label:'5億〜10億未満',min:'500000000',max:'999999999'},
  {id:'over1b',label:'10億以上',min:'1000000000',max:''}
];
function syncPowerPreset(){
  let min=$('minPower').value,max=$('maxPower').value;
  $('powerPreset').value=powerPresets.find(p=>p.min===min&&p.max===max)?.id||'custom';
}
const num=n=>n.toLocaleString('ja-JP'),pct=n=>(n*100).toFixed(1)+'%',escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function searchKey(value){return String(value).normalize('NFKC').replace(/\s/g,'').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96))}
function populateNames(){
  const key=searchKey($('pokemonSearch').value),previous=$('targetPokemon').value,shown=names.filter(n=>searchKey(n).includes(key));
  $('targetPokemon').innerHTML=shown.length?shown.map(n=>'<option value="'+escapeHtml(n)+'">'+escapeHtml(n)+'</option>').join(''):'<option value="">該当なし</option>';
  if(shown.includes(previous))$('targetPokemon').value=previous;
}
function resetFilters(){
  $('pokemonSearch').value='';populateNames();$('bandWidth').value='50000000';
  for(const id of ['island','condition','pickup','incense','research','dateFrom','dateTo','minPower','maxPower','researchSleepType'])$(id).value='';
  syncPowerPreset();
  $('rankSort').value='mean';
  if(typeof extrasResetFilters==='function')extrasResetFilters();
  $('dirtyStatus').textContent='条件を変更しました';
}
function options(){return{target:$('targetPokemon').value,island:$('island').value,width:Number($('bandWidth').value),condition:$('condition').value,pickup:$('pickup').value,incense:$('incense').value,research:$('research').value,from:$('dateFrom').value,to:$('dateTo').value,minPower:$('minPower').value,maxPower:$('maxPower').value,sleepType:$('researchSleepType').value,sort:$('rankSort').value,rarity:$('rarityFilter')?.value||''}}
function renderRecords(){
  if(!result||!$('recordDetails').open)return;
  let records=[...result.records].sort((a,b)=>b.date.localeCompare(a.date)||a.research-b.research).slice(0,visibleRecords);
  $('recordRows').innerHTML=records.map(r=>'<tr><td>'+escapeHtml(r.date)+' / '+r.research+'回目</td><td class="wrap">'+escapeHtml(r.event)+'<br>'+escapeHtml(r.island)+'</td><td>'+num(r.power)+'</td><td>'+num(r.count)+'</td><td>'+escapeHtml(sleepLabels[r.category])+'<br>'+escapeHtml(r.sleepType)+'</td><td>'+puLabels[r.pickup]+'</td><td>'+incenseLabels[r.incense]+(r.incensePokemon?'<br>'+escapeHtml(r.incensePokemon):'')+'</td></tr>').join('');
  $('moreRecords').hidden=result.records.length<=visibleRecords;
}
function bandLabel(bin){return num(bin.from)+'〜'+num(bin.to)}
function shortBand(bin,width){const format=n=>n>=100000000?num(n/100000000)+'億':num(n/10000)+'万';return format(bin.from)+'〜'+format(bin.from+width)+'未満'}
function renderResult(opt){
  $('rankingArea').hidden=true;
  $('resultArea').hidden=false;$('resultTitle').textContent=result.target+'の出現実績';
  $('appliedFilters').textContent=filterCaption(opt);
  const metrics=[['対象リサーチ',num(result.trials)+'回'],['1匹以上出現',num(result.hits)+'回'],['出会えた割合',result.trials?pct(result.hits/result.trials):'—'],['合計出現数',num(result.count)+'匹']];
  $('metrics').innerHTML=metrics.map(([label,value])=>'<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  $('metrics').insertAdjacentHTML('beforeend','<div class="metric"><span>1回あたりの平均</span><strong>'+(result.trials?result.mean.toFixed(2)+'匹':'—')+'</strong></div>');
  let warnings=[];
  if(!result.trials)warnings.push('この条件に該当する入力済み記録がありません。');
  if(result.uncertain.mode)warnings.push('抽選方式未確認 '+num(result.uncertain.mode)+'回');
  if(result.uncertain.pickup)warnings.push('対象のPU未確認 '+num(result.uncertain.pickup)+'回');
  if(result.uncertain.incense)warnings.push('おこう未確認 '+num(result.uncertain.incense)+'回');
  if(result.records.some(r=>r.incense==='used'))warnings.push('おこう使用回を含む実績');
  if(new Set(result.records.map(r=>r.island)).size>1)warnings.push('複数の島の実績が混在');
  if(new Set(result.records.map(r=>r.category)).size>1||new Set(result.records.map(r=>r.pickup)).size>1)warnings.push('抽選・PU条件の異なる記録を含みます');
  if(snapshot.issues.duplicates)warnings.push('同じ日付・同じ回の複数記録あり '+num(snapshot.issues.duplicates)+'件（自動除外なし）');
  if(snapshot.issues.invalidRows||snapshot.issues.invalidDates)warnings.push('形式不正の記録を除外：ポケモン '+snapshot.issues.invalidRows+'行、日付 '+snapshot.issues.invalidDates+'件');
  $('qualityNotice').textContent=warnings.join(' / ');$('qualityNotice').hidden=!warnings.length;
  $('exclusions').textContent='除外：ねむけパワー未入力 '+num(result.excluded.missingPower)+'回 / 通常抽選で別の睡眠タイプ '+num(result.excluded.normalOther)+'回';
  $('frequencyChart').innerHTML=result.bins.length?result.bins.map(b=>'<div class="frequency-row '+(b.trials<20?'few':'')+'"><div>'+shortBand(b,opt.width)+'<span class="sample-note">'+b.hits+' / '+b.trials+'回'+(b.trials<20?'・少数データ':'')+'</span></div><div class="frequency-track"><div class="frequency-fill" style="width:'+(b.rate*100)+'%"></div></div><div class="frequency-value">'+pct(b.rate)+'</div></div>').join(''):'<p class="empty">該当するパワー帯なし</p>';
  $('resultRows').innerHTML=result.bins.map(b=>'<tr><td>'+bandLabel(b)+'</td><td>'+num(b.trials)+'</td><td>'+num(b.hits)+'</td><td>'+pct(b.rate)+'</td><td>'+num(b.count)+'</td>'+[1,2,3,4,5,0].map(i=>'<td>'+num(b.stars[i])+'</td>').join('')+'</tr>').join('');
  $('countDistribution').innerHTML=result.trials?result.distribution.map(d=>'<div class="frequency-row"><div>'+num(d.count)+'匹<span class="sample-note">'+num(d.researches)+' / '+num(result.trials)+'回</span></div><div class="frequency-track"><div class="frequency-fill" style="width:'+(d.rate*100)+'%"></div></div><div class="frequency-value">'+pct(d.rate)+'</div></div>').join(''):'<p class="empty">該当する記録なし</p>';
  const counts=result.distribution.map(d=>d.count);
  $('countDistributionHead').innerHTML='<tr><th>ねむけパワー</th><th>対象回数</th><th>平均匹数／回</th>'+counts.map(n=>'<th>'+num(n)+'匹</th>').join('')+'</tr>';
  $('countDistributionRows').innerHTML=result.bins.map(b=>'<tr><td>'+bandLabel(b)+'</td><td>'+num(b.trials)+'</td><td>'+b.mean.toFixed(2)+'</td>'+counts.map(n=>{let d=b.distribution.find(d=>d.count===n);return '<td>'+num(d?.researches||0)+'回（'+pct(d?.rate||0)+'）</td>'}).join('')+'</tr>').join('');
  visibleRecords=200;$('recordRows').innerHTML='';renderRecords();$('dirtyStatus').textContent='';
  if(typeof extrasRenderResult==='function')extrasRenderResult(result,opt);
}
function update(){
  if(!snapshot)return;let opt=options();
  if(opt.from&&opt.to&&opt.from>opt.to){$('dirtyStatus').textContent='開始日は終了日以前にしてください。';return}
  if(viewMode==='quality'){extrasRenderAudit(opt);return}
  if(viewMode==='encounters'){try{renderEncounters(opt)}catch(error){$('dirtyStatus').textContent=error.message}return}
  try{
    if(viewMode==='island'){
      if(!opt.island){$('dirtyStatus').textContent='比較する島を選択してください。';return}
      ranking=engine.rank(snapshot,opt,master);rankingOptions={...opt};visibleRanking=50;renderRanking();
    }else{result=engine.analyze(snapshot,opt,master);renderResult(opt)}
  }catch(error){$('dirtyStatus').textContent=error.message}
}
function filterCaption(opt){
  return[opt.island||'全島',opt.sleepType?'リサーチ：'+researchTypeLabels[opt.sleepType]:'リサーチ全タイプ',sleepLabels[opt.condition]||'睡眠条件混在',opt.pickup?({any:'PUあり（全強度）',unknown:'PU未確認',none:'PUなし'}[opt.pickup]||puLabels[opt.pickup]):'PU条件混在',opt.incense?incenseLabels[opt.incense]:'おこう全条件',(opt.minPower!==''||opt.maxPower!=='')?'パワー '+(opt.minPower===''?'下限なし':num(Number(opt.minPower)))+'〜'+(opt.maxPower===''?'上限なし':num(Number(opt.maxPower))):'パワー全範囲'].join(' / ');
}
function renderRanking(){
  $('resultArea').hidden=true;$('rankingArea').hidden=false;
  $('rankingCaption').textContent=filterCaption(rankingOptions);
  $('rankingSummary').textContent=ranking.length+'種 / '+({mean:'平均匹数／回',rate:'1匹以上出現した割合',count:'合計匹数'}[rankingOptions.sort]||'平均匹数／回')+'順';
  $('rankingRows').innerHTML=ranking.slice(0,visibleRanking).map(r=>'<tr><td><button type="button" class="pokemon-link" data-rank-pokemon="'+escapeHtml(r.name)+'">'+escapeHtml(r.name)+'</button></td><td>'+r.mean.toFixed(2)+'</td><td>'+num(r.trials)+(r.trials<20?'<span class="sample-note">少数データ</span>':'')+'</td><td>'+pct(r.rate)+'</td><td>'+num(r.hits)+'</td><td>'+num(r.count)+'</td><td>'+num(r.uncertain.mode)+' / '+num(r.uncertain.pickup)+' / '+num(r.uncertain.incense)+'</td></tr>').join('');
  $('rankingEmpty').hidden=ranking.length>0;$('moreRanking').hidden=visibleRanking>=ranking.length;$('dirtyStatus').textContent='';
  if(typeof extrasRenderRanking==='function')extrasRenderRanking();
}
function setView(mode){
  viewMode=mode;
  document.querySelectorAll('[name=analysisView]').forEach(input=>input.checked=input.value===mode);
  for(const id of ['pokemonSearch','targetPokemon','bandWidth'])$(id).closest('label').hidden=mode==='island';
  $('targetPokemon').required=mode==='pokemon'||mode==='encounters';$('rankSort').closest('label').hidden=mode!=='island';
  $('resultArea').hidden=true;$('rankingArea').hidden=true;
  if(typeof extrasSetView==='function')extrasSetView(mode);
  if(typeof encountersSetView==='function')encountersSetView(mode);
}
function initExtraViews(){
  $('filters').insertAdjacentHTML('afterbegin','<fieldset class="view-switch"><legend>分析対象</legend><label><input type="radio" name="analysisView" value="pokemon" checked>ポケモン別</label><label><input type="radio" name="analysisView" value="island">島・パワー帯</label></fieldset>');
  $('filterDetails').insertAdjacentHTML('beforebegin','<div id="rangeFilters" class="filter-grid"><label>ねむけパワー下限（以上）<input id="minPower" type="number" min="0" step="1" inputmode="numeric" placeholder="下限なし"></label><label>ねむけパワー上限（以下）<input id="maxPower" type="number" min="0" step="1" inputmode="numeric" placeholder="上限なし"></label><label hidden>並び順<select id="rankSort"><option value="mean">平均匹数／回</option><option value="rate">1匹以上出現した割合</option><option value="count">合計匹数</option></select></label></div>');
  $('rangeFilters').insertBefore($('pickup').closest('label'),$('rankSort').closest('label'));
  $('rangeFilters').insertAdjacentHTML('beforebegin','<div class="filter-grid quick-filters"><label>リサーチの睡眠タイプ<select id="researchSleepType"><option value="">すべて</option>'+Object.entries(researchTypeLabels).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')+'</select></label><label>ねむけパワーの範囲<select id="powerPreset">'+powerPresets.map(p=>'<option value="'+p.id+'">'+p.label+'</option>').join('')+'<option value="custom">手動指定</option></select></label></div>');
  $('powerPreset').addEventListener('change',()=>{
    let preset=powerPresets.find(p=>p.id===$('powerPreset').value);
    if(preset){$('minPower').value=preset.min;$('maxPower').value=preset.max}
  });
  for(const id of ['minPower','maxPower']){
    $(id).addEventListener('input',syncPowerPreset);$(id).addEventListener('change',syncPowerPreset);
  }
  $('pickup').insertAdjacentHTML('afterbegin','<option value="any">PUあり（全強度）</option>');$('pickup').value='';
  $('resultRows').closest('section').insertAdjacentHTML('beforebegin','<section class="result-section"><h3>1回のリサーチで出た匹数の分布</h3><div id="countDistribution"></div><details><summary>パワー帯別の匹数分布</summary><div class="table-scroll"><table><thead id="countDistributionHead"></thead><tbody id="countDistributionRows"></tbody></table></div></details></section>');
  $('resultArea').insertAdjacentHTML('afterend','<section id="rankingArea" hidden><div class="result-heading"><h2>島・パワー帯の出現実績</h2><span id="rankingSummary"></span></div><p id="rankingCaption" class="muted"></p><p class="notice">PU条件は各ポケモン自身のPUで判定します。睡眠タイプ・PU条件によって対象回数が異なるため、同じ回数を分母にした順位とは限りません。おこう使用・未確認の回は、選択条件によって含まれます。</p><div class="table-scroll"><table><thead><tr><th>ポケモン</th><th>平均匹数／回</th><th>対象回数</th><th>1匹以上の割合</th><th>出現した回数</th><th>合計匹数</th><th>未確認回数<br>抽選／PU／おこう</th></tr></thead><tbody id="rankingRows"></tbody></table></div><p id="rankingEmpty" class="empty" hidden>この条件で出現したポケモンの記録はありません。</p><button type="button" id="moreRanking" hidden>さらに表示</button><p class="footnote">入力済み記録で出現したポケモンの実績です。自然出現の確率や、将来の出現を保証するものではありません。対象回数20未満は少数データです。</p></section>');
  document.querySelectorAll('[name=analysisView]').forEach(input=>input.addEventListener('change',()=>{setView(input.value);if(snapshot)update()}));
  $('moreRanking').addEventListener('click',()=>{visibleRanking+=50;renderRanking()});
  $('rankingRows').addEventListener('click',ev=>{
    let button=ev.target.closest('[data-rank-pokemon]');if(!button||!rankingOptions)return;
    for(const [id,key] of Object.entries({island:'island',condition:'condition',pickup:'pickup',incense:'incense',research:'research',dateFrom:'from',dateTo:'to',minPower:'minPower',maxPower:'maxPower',researchSleepType:'sleepType'}))$(id).value=rankingOptions[key]??'';
    syncPowerPreset();
    if($('rarityFilter'))$('rarityFilter').value=rankingOptions.rarity||'';
    $('pokemonSearch').value='';populateNames();$('targetPokemon').value=button.dataset.rankPokemon;setView('pokemon');update();$('resultTitle').scrollIntoView({block:'start'});
  });
}
initExtraViews();
$('filters').addEventListener('submit',ev=>{ev.preventDefault();update()});
$('filters').addEventListener('input',ev=>{if(ev.target.id==='pokemonSearch')populateNames();if(snapshot)$('dirtyStatus').textContent='条件を変更しました'});
$('filters').addEventListener('change',ev=>{if(snapshot&&ev.target.name!=='analysisView')$('dirtyStatus').textContent='条件を変更しました'});
$('resetFilters').addEventListener('click',()=>{resetFilters();update()});
$('recordDetails').addEventListener('toggle',renderRecords);
$('moreRecords').addEventListener('click',()=>{visibleRecords+=200;renderRecords()});
$('backupFile').addEventListener('change',async ev=>{
  const file=ev.target.files[0],serial=++loadSerial;ev.target.value='';if(!file)return;
  $('importStatus').textContent='読み込み中';
  try{
    if(file.size>25*1024*1024)throw Error('25MBを超えるファイルは読み込めません。');
    const data=JSON.parse(await file.text());if(serial!==loadSerial)return;
    const next=engine.makeSnapshot(data,master);snapshot=next;if(typeof extrasOnImport==='function')extrasOnImport();
    names=[...new Set([...master.names,...next.records.flatMap(r=>r.pokemon.map(p=>p.name))])].sort((a,b)=>(master.dexNoMap[a]||9999)-(master.dexNoMap[b]||9999)||a.localeCompare(b,'ja'));
    const islands=engine.sortIslands([...engine.islandOrder,...next.records.map(r=>r.island)]);
    $('island').innerHTML='<option value="">すべての島</option>'+islands.map(n=>'<option value="'+escapeHtml(n)+'">'+escapeHtml(n)+'</option>').join('');
    resetFilters();const first=next.records[0];if(first){$('targetPokemon').value=first.pokemon[0].name;$('island').value=first.island}
    $('sourceName').textContent=file.name;$('sourceSummary').textContent=num(data.events.length)+'イベント / '+num(next.records.length)+'リサーチ';
    $('applyFilters').disabled=false;$('resetFilters').disabled=false;$('importStatus').textContent='';update();
  }catch(error){if(serial===loadSerial)$('importStatus').textContent=error instanceof SyntaxError?'JSONの形式を確認してください。':error.message}
});
