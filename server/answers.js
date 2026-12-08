const norm=s=>String(s).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/(^| )ال(?=\S)/g,'$1');
const groups=[['طماطم','بندورة','طماطة'],['بطاطا','بطاطس'],['غيتار','جيتار','قيتار'],['بوشار','فشار','بوب كورن'],['ذرة','درة'],['سيارة','عربية'],['ديك','ديك ذكر'],['دراجة','بسكليت','عجلة'],['هاتف','جوال','موبايل','تلفون'],['مطرقة','شاكوش','جاكوش'],['فراولة','فريز'],['طائرة','طيارة']];
function matches(txts,aliases){const valid=new Set(aliases.map(norm));for(const g of groups){const n=g.map(norm);if(n.some(x=>valid.has(x)))n.forEach(x=>valid.add(x));}return txts.some(t=>{const n=norm(t);return n&&valid.has(n);});}
module.exports={norm,matches};
