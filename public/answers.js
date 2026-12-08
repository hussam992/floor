(()=>{
const norm=s=>String(s).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/(^| )ال(?=\S)/g,'$1');
const groups=[['طماطم','بندورة','طماطة'],['بطاطا','بطاطس'],['غيتار','جيتار','قيتار'],['بوشار','فشار','بوب كورن'],['ذرة','درة'],['سيارة','عربية'],['ديك','ديك ذكر'],['دراجة','بسكليت','عجلة'],['هاتف','جوال','موبايل','تلفون'],['مطرقة','شاكوش','جاكوش'],['فراولة','فريز'],['طائرة','طيارة'],['برجر','برغر','همبرغر','هامبرغر','همبرجر','هامبرجر','burger'],['دونات','دونت','دونوت','donut','doughnut']];
function matches(txts,aliases){const valid=new Set(aliases.map(norm));for(const g of groups){const n=g.map(norm);if(n.some(x=>valid.has(x)))n.forEach(x=>valid.add(x));}return txts.some(t=>{const n=norm(t);if(!n)return false;if(valid.has(n))return true;const words=n.split(" ");for(const a of valid){if(!a)continue;const aw=a.split(" ");if(words.length%aw.length===0&&words.length>aw.length&&words.every((w,i)=>w===aw[i%aw.length]))return true;}return false;});}
if(typeof module!=='undefined'&&module.exports)module.exports={norm,matches};else window.FloorAnswers={norm,matches};

})();
