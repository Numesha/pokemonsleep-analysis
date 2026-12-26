'use strict';
let analysisRequiredVisible=false,analysisRequiredLoading=null;
function analysisRequiredLoad(){
 if(window.RequiredPowerData)return Promise.resolve();if(analysisRequiredLoading)return analysisRequiredLoading;
 analysisRequiredLoading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./required-power-data.js?v=20261226-reference';script.onload=()=>resolve();script.onerror=()=>{script.remove();analysisRequiredLoading=null;reject(Error('必要パワーデータを読み込めませんでした。'))};document.head.append(script)});return analysisRequiredLoading;
}
function analysisRequiredRender(){
 document.querySelectorAll('.analysis-required').forEach(node=>node.remove());
 if(!analysisRequiredVisible||!window.RequiredPowerData)return;
 document.querySelectorAll('.encounter-row').forEach((node,index)=>{
  const record=encounterRows[index];if(!record)return;
  node.insertAdjacentHTML('beforeend','<details class="analysis-required" data-required-record="'+index+'"><summary>必要ねむけパワー</summary><div></div></details>');
 });
}
document.getElementById('encounterArea').insertAdjacentHTML('afterbegin','<label class="required-toggle"><input type="checkbox" id="analysisRequiredToggle">必要ねむけパワーを表示</label><p id="analysisRequiredStatus" role="status" class="muted"></p>');
document.getElementById('analysisRequiredToggle').addEventListener('change',async ev=>{
 analysisRequiredVisible=ev.target.checked;analysisRequiredRender();if(!analysisRequiredVisible){document.getElementById('analysisRequiredStatus').textContent='';return}
 try{await analysisRequiredLoad();analysisRequiredRender()}catch(error){if(analysisRequiredVisible)document.getElementById('analysisRequiredStatus').textContent=error.message}
});
document.addEventListener('toggle',ev=>{
 const node=ev.target;if(!node.matches?.('[data-required-record]')||!node.open||node.dataset.loaded)return;
 const record=encounterRows[Number(node.dataset.requiredRecord)];if(!record)return;
 const r=RequiredPower.calculate(RequiredPowerData,record.powerPokemon,record.island,record.power),fmt=n=>n===null?'—':num(n),approx=r.estimated?'約 ':'';
 node.lastElementChild.innerHTML='<dl class="required-totals"><div><dt>リサーチのねむけパワー</dt><dd>'+fmt(r.researchPower)+'</dd></div><div><dt>'+(r.partial?'判明分の小計':'必要パワー合計')+'</dt><dd>'+(r.known?approx+fmt(r.sum):r.rows.length===r.excluded?'0':'—')+'</dd></div><div><dt>参考差分'+(r.partial?'（判明分）':'')+'</dt><dd>'+(r.difference===null?'—':approx+(r.difference>0?'+':'')+fmt(r.difference))+'</dd></div></dl><p class="muted">集計対象 '+(r.known+r.unknown)+'匹'+(r.unknown?' / 値不明 '+r.unknown+'匹':'')+' / 印による除外 '+r.excluded+'匹</p><ul class="encounter-pokemon">'+r.rows.map(p=>'<li><span>'+escapeHtml(p.name)+' / '+(p.rarity?'★'+p.rarity:'星未入力')+(p.styleName?' / '+escapeHtml(p.styleName):'')+(p.source?' / '+(p.source==='camp'?'ボーナス':'おこう'):'')+'</span><span>'+(p.power===null?'不明':(p.estimated?'約 ':'')+fmt(p.power))+'</span></li>').join('')+'</ul><p class="muted">出典：<a href="'+RequiredPowerData.url+'" target="_blank" rel="noopener noreferrer">RaenonXポケスリ攻略ツール</a> / 取得日 '+RequiredPowerData.retrieved+(RequiredPowerData.supplements?.length?' / 画像追補 '+RequiredPowerData.supplements[0].date:'')+'。約は推定値。過去の記録も取得日時点の参照値で比較します。</p>';
 node.dataset.loaded='true';
},true);
const requiredOriginalRender=renderEncounterRows;
renderEncounterRows=function(){requiredOriginalRender();analysisRequiredRender()};
