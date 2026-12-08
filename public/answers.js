(()=>{
const norm=s=>String(s).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/(^| )ال(?=\S)/g,'$1');
const groups=[['طماطم','بندورة','طماطة'],['بطاطا','بطاطس'],['غيتار','جيتار','قيتار'],['بوشار','فشار','بوب كورن'],['ذرة','درة'],['سيارة','عربية'],['ديك','ديك ذكر'],['دراجة','بسكليت','عجلة'],['هاتف','جوال','موبايل','تلفون'],['مطرقة','شاكوش','جاكوش'],['فراولة','فريز'],['طائرة','طيارة'],['برجر','برغر','همبرغر','هامبرغر','همبرجر','هامبرجر','burger'],['دونات','دونت','دونوت','donut','doughnut']];
// Explicit dialect aliases; conservative phonetic substitutions, one per word.
groups.push(['طائرة','طيارة','تيارة'],['صاروخ','ساروخ'],['ضبع','دبع'],['ثعلب','سعلب','تعلب'],['ذئب','زئب','دئب'],['قطة','كطة','گطة'],['حافلة','باص','اتوبيس'],['سيارة','موتر'],['طماطم','قوطة'],['دونات','dont']);
groups.push(['غيتار','جيتار','كيتار','قيتار','گيتار','قيثار','قيثارة','غيتاره','جيتاره','كيتاره','guitar'],['جيتار كهربائي','غيتار كهربائي','كيتار كهربائي','گيتار كهربائي','electric guitar'],['تركيا','turkey','türkiye','توركيا'],['بيتزا','بتزا','بيتسا','بيزا','pizza'],['تلفزيون','تلفاز','تليفزيون','tv'],['فيديو','ڤيديو'],['فولكس فاغن','فولكس واجن']);
const passWords=new Set(['pass','باس','پاس','تخطي','تخطى','تخط','تخطيه','تجاوز','skip','سكيب','التالي','next','تخطّي','تخطي السؤال'].map(norm));
function isPass(t){return norm(t).split(' ').some(w=>passWords.has(w)||/^[بپ]ا+س+$/.test(w)||/^تخط+ي+$/.test(w));}
function voicePass(alts){return alts.some(isPass);}
const pairs=['تط','سص','دض','زظ','ثست','ذزد','قگ','جگغكق','فڤ'];
function phonetic(a,b){if(a.length!==b.length||a.length<4||!/^\p{Script=Arabic}+$/u.test(a+b))return false;let diff=0;for(let i=0;i<a.length;i++){if(a[i]===b[i])continue;if(++diff>1||!pairs.some(g=>g.includes(a[i])&&g.includes(b[i])))return false;}return true;}
function matches(txts,aliases){const valid=new Set(aliases.map(norm).filter(Boolean));let changed=true;while(changed){changed=false;for(const g of groups){const n=g.map(norm);if(n.some(x=>valid.has(x)))for(const x of n)if(!valid.has(x)){valid.add(x);changed=true;}}}return txts.some(t=>{const n=norm(t);if(!n)return false;const words=n.split(' ');for(const a of valid){const aw=a.split(' ');for(let i=0;i<=words.length-aw.length;i++){const chunk=words.slice(i,i+aw.length);if(chunk.every((w,j)=>w===aw[j]))return true;if(aw.length===1&&phonetic(chunk[0],a))return true;}}return false;});}
if(typeof module!=='undefined'&&module.exports)module.exports={norm,matches,isPass,voicePass};else window.FloorAnswers={norm,matches,isPass,voicePass};

})();
