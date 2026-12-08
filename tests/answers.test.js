const {test}=require('node:test'),assert=require('node:assert/strict'),{matches}=require('../server/answers');
test('Arabic variants',()=>{assert(matches(['البندورة'],['طماطم']));assert(matches(['أَسَد'],['أسد']));assert(matches(['جيتار'],['غيتار']));});
test('reject partial and negative answers',()=>{assert(!matches(['قطار'],['قط']));assert(!matches(['ليس أسدا'],['أسد']));assert(!matches(['كلب'],['قط']));});
