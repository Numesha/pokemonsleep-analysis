'use strict';
const rarityLabels={'':'全寝顔','1':'★1','2':'★2','3':'★3','4':'★4','5':'★5',min2:'★2以上',min3:'★3以上',min4:'★4以上'};
const missingLabels={power:'ねむけパワー',rarity:'寝顔レア度',pickup:'イベントPU',mode:'抽選方式',incense:'おこう'};
let lastApplied=null,comparisonArms={A:null,B:null},auditResult=null,auditVisible=100;
function intervalText(ci){return ci?pct(ci.low)+'〜'+pct(ci.high):'—'}
function fullCaption(opt){return filterCaption(opt)+' / '+(rarityLabels[opt.rarity||'']||'全寝顔')+' / '+(opt.research?opt.research+'回目':'1・2回目')+' / '+(opt.from||'開始指定なし')+'〜'+(opt.to||'終了指定なし')}
function extrasResetFilters(){$('rarityFilter').value=''}
function extrasOnImport(){
  comparisonArms={A:null,B:null};lastApplied=null;auditResult=null;
  $('compareMessage').textContent='';$('comparePanel').open=false;renderComparison();$('qualityArea').hidden=true;
}
function extrasSetView(mode){
  let quality=mode==='quality';$('qualityArea').hidden=true;
  for(const id of ['pokemonSearch','targetPokemon','bandWidth','powerPreset','minPower','maxPower','pickup','condition','incense','rarityFilter','rankSort']){
    let field=$(id);field.disabled=quality;
    if(['pokemonSearch','targetPokemon','bandWidth'].includes(id))field.closest('label').hidden=quality||mode==='island';
    else if(id==='rankSort')field.closest('label').hidden=mode!=='island';
    else field.closest('label').hidden=quality;
  }
}
function extrasRenderResult(value,opt){
  $('qualityArea').hidden=true;
  lastApplied={source:snapshot,options:{...opt},target:value.target,trials:value.trials,hits:value.hits,count:value.count,mean:value.mean,ci:value.ci,stars:[...value.stars],zero:value.distribution.find(d=>d.count===0)?.researches||0,excludedRarity:value.excluded.unknownRarity||0,ids:new Set(value.records.map(r=>r.id))};
  $('appliedFilters').textContent=fullCaption(opt);
  const metric=$('metrics').children[2];metric.insertAdjacentHTML('beforeend','<span class="interval-note">95%参考区間<br>'+intervalText(value.ci)+'</span>');
  Array.from($('resultRows').rows).forEach((row,i)=>row.insertAdjacentHTML('beforeend','<td>'+intervalText(value.bins[i].ci)+'</td>'));
  if(opt.rarity){
    $('exclusions').textContent+=' / 対象の星未入力 '+(value.excluded.unknownRarity||0)+'回';
    $('qualityNotice').hidden=false;$('qualityNotice').textContent+=($('qualityNotice').textContent?' / ':'')+'星指定中：対象ポケモンの星未入力個体を含む回は、既知の星も含めて回全体を除外しています。';
  }
  renderComparison();
}
function extrasRenderRanking(){
  $('qualityArea').hidden=true;$('rankingCaption').textContent=fullCaption(rankingOptions);
  Array.from($('rankingRows').rows).forEach((row,i)=>{
    let r=ranking[i];row.insertAdjacentHTML('beforeend','<td>'+intervalText(r.ci)+'</td><td>'+num(r.excluded?.unknownRarity||0)+'</td>');
  });
  $('rankingStarNote').hidden=!rankingOptions.rarity;
}
function captureComparison(slot){
  if(!lastApplied||lastApplied.source!==snapshot){$('compareMessage').textContent='先にポケモン別の集計を更新してください。';return}
  let other=comparisonArms[slot==='A'?'B':'A'];
  if(other&&other.target!==lastApplied.target){$('compareMessage').textContent='同じポケモンの条件を比較してください。別のポケモンを比較する場合はA・Bを解除してください。';return}
  comparisonArms[slot]={...lastApplied,options:{...lastApplied.options},stars:[...lastApplied.stars],ids:new Set(lastApplied.ids)};
  $('compareMessage').textContent='表示中の集計を条件'+slot+'に設定しました。';$('comparePanel').open=true;renderComparison();
}
function renderComparison(){
  let a=comparisonArms.A,b=comparisonArms.B;
  $('compareSummary').textContent='条件比較：A '+(a?'設定済み':'未設定')+' / B '+(b?'設定済み':'未設定');
  function head(arm,slot){return '<th>条件'+slot+' <button type="button" class="clear-arm" data-clear-arm="'+slot+'" title="条件'+slot+'を解除" aria-label="条件'+slot+'を解除">×</button>'+(arm?'<div>'+escapeHtml(arm.target)+' / '+escapeHtml(rarityLabels[arm.options.rarity||''])+'</div><details><summary>比較条件</summary><p>'+escapeHtml(fullCaption(arm.options))+'</p></details>':'<div>未設定</div>')+'</th>'}
  const rows=[['対象回数',r=>num(r.trials)+'回'],['1匹以上出現',r=>num(r.hits)+'回'],['出現割合',r=>r.trials?pct(r.hits/r.trials):'—'],['95%参考区間',r=>intervalText(r.ci)],['平均匹数／回',r=>r.trials?r.mean.toFixed(2)+'匹':'—'],['合計匹数',r=>num(r.count)+'匹'],['0匹の割合',r=>r.trials?pct(r.zero/r.trials):'—'],['星未入力による除外',r=>num(r.excludedRarity)+'回'],...[1,2,3,4,5,0].map(n=>[n?'★'+n:'星未入力',r=>num(r.stars[n])+'匹'])];
  $('compareTable').innerHTML='<thead><tr><th>項目</th>'+head(a,'A')+head(b,'B')+'</tr></thead><tbody>'+rows.map(([label,format])=>'<tr><th>'+label+'</th><td>'+(a?format(a):'—')+'</td><td>'+(b?format(b):'—')+'</td></tr>').join('')+'</tbody>';
  let overlap=a&&b?[...a.ids].filter(id=>b.ids.has(id)).length:0;
  $('compareCaution').textContent=a&&b?'同じリサーチを'+num(overlap)+'回含みます。条件以外の違いは補正していません。参考区間の重なりだけで差の有無は判定できません。':'比較条件はこの画面内だけの一時設定です。バックアップの再読み込みで解除されます。';
}
function extrasRenderAudit(opt){
  auditResult=engine.audit(snapshot,opt);auditVisible=100;
  $('resultArea').hidden=true;$('rankingArea').hidden=true;$('qualityArea').hidden=false;
  $('qualityCaption').textContent=[opt.island||'全島',opt.sleepType?researchTypeLabels[opt.sleepType]:'全睡眠タイプ',opt.research?opt.research+'回目':'1・2回目',(opt.from||'開始指定なし')+'〜'+(opt.to||'終了指定なし')].join(' / ');
  $('qualitySummary').textContent='ポケモン入力あり '+num(auditResult.total)+'回 / 未確認あり '+num(auditResult.details.length)+'回';
  $('qualityGroups').innerHTML=auditResult.groups.map(g=>'<tr><td>'+escapeHtml(g.island)+'</td><td>'+num(g.total)+'</td>'+Object.keys(missingLabels).map(key=>'<td>'+num(g[key])+'</td>').join('')+'<td>'+num(g.unknownStars)+'</td></tr>').join('');
  const issues=snapshot.issues;$('qualitySourceIssues').textContent=issues.duplicates||issues.invalidRows||issues.invalidDates?'読込時の注意：同日・同回の複数記録 '+issues.duplicates+'件、形式不正のポケモン '+issues.invalidRows+'行、日付 '+issues.invalidDates+'件。':'';
  renderAuditDetails();$('dirtyStatus').textContent='';
}
function renderAuditDetails(){
  if(!auditResult)return;let kind=$('qualityKind').value,details=auditResult.details.filter(r=>!kind||r.missing[kind]);
  $('qualityDetailCount').textContent=num(details.length)+'回';
  $('qualityDetails').innerHTML=details.slice(0,auditVisible).map(r=>'<tr><td>'+escapeHtml(r.date)+'<br>'+r.research+'回目</td><td class="wrap">'+escapeHtml(r.event)+'<br>'+escapeHtml(r.island)+'</td><td class="wrap">'+Object.keys(missingLabels).filter(key=>r.missing[key]).map(key=>escapeHtml(missingLabels[key])+(key==='rarity'?'（'+num(r.unknownStars)+'匹）':key==='incense'&&r.incense==='used'?'（対象不明）':'')).join('、')+'</td></tr>').join('');
  $('qualityEmpty').hidden=details.length>0;$('moreQuality').hidden=details.length<=auditVisible;
}
function initAnalysisExtras(){
  $('filterDetails').insertAdjacentHTML('beforebegin','<div class="filter-grid"><label>寝顔レア度<select id="rarityFilter">'+['','1','2','3','4','5','min2','min3','min4'].map(key=>'<option value="'+key+'">'+rarityLabels[key]+'</option>').join('')+'</select></label></div>');
  $('resultRows').closest('table').querySelector('thead tr').insertAdjacentHTML('beforeend','<th>95%参考区間</th>');
  $('rankingRows').closest('table').querySelector('thead tr').insertAdjacentHTML('beforeend','<th>95%参考区間</th><th>星未入力で除外した回</th>');
  $('rankingRows').closest('.table-scroll').insertAdjacentHTML('beforebegin','<p id="rankingStarNote" class="notice" hidden>星指定中は、各ポケモンの星未入力個体を含む回を除外しています。未出現の回は0匹として含みます。</p>');
  $('metrics').insertAdjacentHTML('afterend','<div class="commands"><button type="button" id="compareA">比較Aに設定</button><button type="button" id="compareB">比較Bに設定</button><span id="compareMessage" role="status"></span></div><details id="comparePanel" class="result-section"><summary id="compareSummary">条件比較</summary><div class="table-scroll"><table id="compareTable" class="compare-table"></table></div><p id="compareCaution" class="muted"></p></details>');
  $('compareA').addEventListener('click',()=>captureComparison('A'));$('compareB').addEventListener('click',()=>captureComparison('B'));
  $('compareTable').addEventListener('click',ev=>{let button=ev.target.closest('[data-clear-arm]');if(!button)return;comparisonArms[button.dataset.clearArm]=null;$('compareMessage').textContent='';renderComparison()});
  document.querySelector('.view-switch').insertAdjacentHTML('beforeend','<label><input type="radio" name="analysisView" value="quality">データ確認</label>');
  document.querySelector('[name=analysisView][value=quality]').addEventListener('change',()=>{setView('quality');if(snapshot)update()});
  $('rankingArea').insertAdjacentHTML('afterend','<section id="qualityArea" hidden><div class="result-heading"><h2>未入力・未確認の確認</h2><span id="qualitySummary"></span></div><p id="qualityCaption" class="muted"></p><p class="notice">ポケモン入力ありのリサーチが対象です。島・日付・回・リサーチ睡眠タイプで絞り込みます。日付を確認し、修正は記録アプリで行ってください。イベントPUと個別のGSD PUは区別しています。</p><p id="qualitySourceIssues" class="muted"></p><div class="table-scroll"><table><thead><tr><th>島</th><th>対象回数</th>'+Object.values(missingLabels).map(label=>'<th>'+label+'未確認</th>').join('')+'<th>星未入力の匹数</th></tr></thead><tbody id="qualityGroups"></tbody></table></div><div class="quality-tools"><label>未入力項目<select id="qualityKind"><option value="">すべて</option>'+Object.entries(missingLabels).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label><span id="qualityDetailCount"></span></div><div class="table-scroll"><table><thead><tr><th>日付／回</th><th>イベント／島</th><th>未入力・未確認の項目</th></tr></thead><tbody id="qualityDetails"></tbody></table></div><p id="qualityEmpty" class="empty" hidden>該当する未入力・未確認の記録はありません。</p><button type="button" id="moreQuality" hidden>さらに表示</button></section>');
  $('qualityKind').addEventListener('change',()=>{auditVisible=100;renderAuditDetails()});$('moreQuality').addEventListener('click',()=>{auditVisible+=100;renderAuditDetails()});
  $('qualityArea').insertAdjacentHTML('afterend','<details class="result-section interval-method"><summary>割合の参考区間について</summary><p>95%参考区間はWilson法で計算しています。同じ条件で独立のリサーチとみなした場合の目安です。条件の混在、入力漏れ、PU・おこう不明などによる偏りは補正しません。平均匹数や将来の出現を保証する区間ではありません。</p><a href="https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm" target="_blank" rel="noopener noreferrer">計算方法：NIST</a></details>');
  renderComparison();
}
initAnalysisExtras();
