(function(root){
  'use strict';
  const aliases={'マタツボミ':'マダツボミ','トドクラー':'トドグラー','ダグドリオ':'ダグトリオ'};
  const ranks={unknown:0,none:0,small:1,medium:2,large:3};
  const modes=['normal','mixed'],gsdNames=['ピッピ','ピクシー','ピィ'];
  function canonical(value){let name=typeof value==='string'?value.trim().normalize('NFKC').replace(/\(/g,'（').replace(/\)/g,'）'):'';return aliases[name]||name}
  function dateValid(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;let d=new Date(value+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value}
  function offset(date,n){let d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
  function powerValue(value){if(typeof value==='string'){let digits=value.replace(/[,\s]/g,'');if(!/^\d+$/.test(digits))return null;value=Number(digits)}return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null}
  function makeSnapshot(data,master){
    if(!data||!Array.isArray(data.events))throw Error('ポケスリのバックアップJSONではありません。');
    let centers=new Set(),records=[],issues={invalidRows:0,invalidDates:0,duplicates:0},seen=new Set();
    data.events.forEach(e=>{if(dateValid(e?.pickup?.gsdCenter))centers.add(e.pickup.gsdCenter)});
    data.events.forEach((e,ei)=>{
      if(!e||!Array.isArray(e.days))return;
      let pickupRows=(Array.isArray(e.pickup?.pokemon)?e.pickup.pokemon:[]).filter(p=>p&&typeof p.name==='string'&&['small','medium','large'].includes(p.level)).map(p=>({name:canonical(p.name),level:p.level}));
      let pickupKnown=e.pickup?.status==='none'||e.pickup?.status==='set'||pickupRows.length>0;
      e.days.forEach((d,di)=>{
        if(!d||!Array.isArray(d.researches))return;
        if(!dateValid(d.date)){issues.invalidDates++;return}
        d.researches.slice(0,2).forEach((r,ri)=>{
          if(!r||typeof r!=='object')return;
          let pokemon=[];
          for(const p of Array.isArray(r.pokemon)?r.pokemon:[]){
            if(!p||typeof p!=='object')continue;
            let name=canonical(p.name),count=p.count==null?1:Number(p.count);
            if(!name||!Number.isSafeInteger(count)||count<1||count>100000){issues.invalidRows++;continue}
            let stars=Array(6).fill(0),ratings=Array.isArray(p.rarities)?p.rarities:[];stars[0]=count;
            for(let i=0;i<Math.min(count,ratings.length);i++){let value=ratings[i];if(Number.isInteger(value)&&value>=1&&value<=5){stars[value]++;stars[0]--}}
            pokemon.push({name,count,stars,sleepType:master.typeMap[name]||p.sleepType||''});
          }
          if(!pokemon.length||r.sleepType==='リサーチなし')return;
          let duplicateKey=d.date+'|'+ri,duplicate=seen.has(duplicateKey);if(duplicate)issues.duplicates++;seen.add(duplicateKey);
          let modeValue=Object.hasOwn(d,'encounterMode')?d.encounterMode:e.encounterMode;
          let incenseStatus=['none','used'].includes(r.pokemonIncense?.status)?r.pokemonIncense.status:'unknown';
          records.push({id:ei+':'+di+':'+ri,event:String(e.name||'イベント'),island:String(e.island||'島不明'),date:d.date,research:ri+1,sleepType:r.sleepType||'未確認',mode:modes.includes(modeValue)?modeValue:'unknown',power:powerValue(r.drowsyPower),pokemon,pickupRows,pickupKnown,incense:incenseStatus,incensePokemon:canonical(r.pokemonIncense?.pokemon),duplicate});
        });
      });
    });
    return{records,centers:[...centers],issues};
  }
  function pickupLevel(record,target,centers){
    let level=record.pickupKnown?'none':'unknown';
    record.pickupRows.filter(p=>p.name===target).forEach(p=>{if(ranks[p.level]>ranks[level])level=p.level});
    if(gsdNames.includes(target))for(const center of centers){
      let gsdLevel=record.date===center?'large':[offset(center,-1),offset(center,1)].includes(record.date)?'medium':null;
      if(gsdLevel&&ranks[gsdLevel]>ranks[level])level=gsdLevel;
    }
    return level;
  }
  function sleepCategory(record,targetType){
    if(!targetType||!['うとうと','すやすや','ぐっすり','とくちょうなし','特徴なし'].includes(record.sleepType))return 'unknown';
    if(record.mode==='unknown')return 'unknown';
    let balanced=['とくちょうなし','特徴なし'].includes(record.sleepType),same=record.sleepType===targetType;
    if(record.mode==='normal')return balanced?'normalBalanced':same?'normalSame':'normalOther';
    return balanced?'mixedBalanced':same?'mixedSame':'mixedOther';
  }
  function analyze(snapshot,options,master){
    let target=canonical(options.target),targetType=master.typeMap[target]||snapshot.records.flatMap(r=>r.pokemon).find(p=>p.name===target)?.sleepType||'',width=Number(options.width);
    if(!target||!Number.isSafeInteger(width)||width<1)throw Error('ポケモンとパワー帯の幅を確認してください。');
    let bins=new Map(),included=[],excluded={missingPower:0,normalOther:0},uncertain={mode:0,pickup:0,incense:0},totalStars=Array(6).fill(0);
    for(const r of snapshot.records){
      if(options.island&&r.island!==options.island||options.research&&r.research!==Number(options.research))continue;
      if(options.from&&r.date<options.from||options.to&&r.date>options.to)continue;
      const category=sleepCategory(r,targetType),pu=pickupLevel(r,target,snapshot.centers);
      if(options.condition&&category!==options.condition||options.pickup&&pu!==options.pickup||options.incense&&r.incense!==options.incense)continue;
      if(category==='normalOther'){excluded.normalOther++;continue}
      if(r.power===null){excluded.missingPower++;continue}
      let matches=r.pokemon.filter(p=>p.name===target),count=matches.reduce((n,p)=>n+p.count,0),stars=Array(6).fill(0);matches.forEach(p=>p.stars.forEach((n,i)=>stars[i]+=n));
      let index=Math.floor(r.power/width),bin=bins.get(index);
      if(!bin){bin={index,from:index*width,to:Math.min(Number.MAX_SAFE_INTEGER,(index+1)*width-1),trials:0,hits:0,count:0,stars:Array(6).fill(0)};bins.set(index,bin)}
      bin.trials++;bin.hits+=count>0?1:0;bin.count+=count;stars.forEach((n,i)=>{bin.stars[i]+=n;totalStars[i]+=n});
      uncertain.mode+=r.mode==='unknown'?1:0;uncertain.pickup+=pu==='unknown'?1:0;uncertain.incense+=r.incense==='unknown'?1:0;
      included.push({...r,count,stars,category,pickup:pu});
    }
    let rows=[...bins.values()].sort((a,b)=>a.index-b.index);rows.forEach(b=>b.rate=b.hits/b.trials);
    return{target,targetType,bins:rows,records:included,excluded,uncertain,stars:totalStars,trials:included.length,hits:rows.reduce((n,b)=>n+b.hits,0),count:rows.reduce((n,b)=>n+b.count,0)};
  }
  const api={canonical,dateValid,makeSnapshot,pickupLevel,sleepCategory,analyze};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ResearchAnalysis=api;
})(typeof globalThis!=='undefined'?globalThis:this);
