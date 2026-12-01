'use strict';
document.querySelectorAll('[data-work]').forEach(box=>{
 const key='WR-00:'+box.dataset.work, fields=[...box.querySelectorAll('[data-field]')], status=box.querySelector('[data-status]');
 const values=()=>Object.fromEntries(fields.map(f=>[f.dataset.field,f.value]));
 try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&typeof saved==='object'){fields.forEach(f=>{if(typeof saved[f.dataset.field]==='string')f.value=saved[f.dataset.field]});status.textContent='保存済みの入力を読み込みました。'}}catch(e){status.textContent='端末内保存を読み込めません。書き出しは利用できます。'}
 box.querySelector('[data-save]').addEventListener('click',()=>{try{localStorage.setItem(key,JSON.stringify(values()));status.textContent='このブラウザーに保存しました。'}catch(e){status.textContent='保存できません。テキスト書き出しを利用してください。'}});
 box.querySelector('[data-export]').addEventListener('click',()=>{const txt=fields.map(f=>f.dataset.label+'\n'+f.value).join('\n\n');const url=URL.createObjectURL(new Blob(['\ufeff'+txt],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=box.dataset.work+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='書き出しを開始しました。端末のダウンロード先をご確認ください。'});
 box.querySelector('[data-clear]').addEventListener('click',()=>{if(!confirm('入力とこのワークの端末内保存を消去しますか？'))return;fields.forEach(f=>f.value='');try{localStorage.removeItem(key);status.textContent='入力と保存を消去しました。'}catch(e){status.textContent='入力を消去しました。保存領域は確認できませんでした。'}});
});
const quiz=document.querySelector('#quiz-form');
if(quiz){quiz.addEventListener('submit',e=>{e.preventDefault();let score=0,unanswered=0;const sets=[...quiz.querySelectorAll('fieldset')];sets.forEach(f=>{const answer=f.querySelector('input:checked'),out=f.querySelector('[data-feedback]');let ok=answer&&answer.value===f.dataset.answer;if(ok)score++;if(!answer)unanswered++;out.hidden=false;out.textContent=(ok?'正解。':answer?'不正解。':'未回答。')+f.dataset.explanation});document.querySelector('#quiz-result').textContent=`${score}/${sets.length}問正解（未回答${unanswered}問）。`+(score>=4?'解説を読んで章末課題へ。':'間違えた項目を復習して再挑戦してください。')});quiz.addEventListener('reset',()=>{quiz.querySelectorAll('[data-feedback]').forEach(f=>{f.hidden=true;f.textContent=''});document.querySelector('#quiz-result').textContent=''})}
const mp=document.querySelector('#map-purpose');
if(mp){
 const ids=['purpose','reader','medium'], controls=ids.map(x=>document.querySelector('#map-'+x));
 const purposes={inform:['中心メッセージ→理由→条件','具体的な説明','読者が要点を言い直せるか'],empathy:['具体場面→課題→気づき','読者の経験に沿う表現（断定しない）','どの場面が自分に近いか'],action:['必要情報→判断条件→次の一歩','行動先が分かる表現','行動先と期待が一致するか']};
 const readers={new:'身近な具体例から始める',problem:'原因の候補を説明する',search:'方法と試し方を示す',compare:'仕様・価格・制約を示す',use:'必要な手順と例外を示す'};
 const media={x:'短く一つの主張に絞り、リンク先と一致させる',mail:'件名と本文を一致させ、背景と次の行動を伝える',article:'疑問への回答と見出しを揃える',lp:'比較条件と証拠を明記する',faq:'質問に直接答え、条件を補う'};
 const render=()=>{const [p,r,m]=controls.map(c=>c.value);controls.forEach((c,i)=>document.querySelector('#node-'+ids[i]).textContent=c.value?c.options[c.selectedIndex].text:'未選択');const complete=p&&r&&m;['structure','expression','check'].forEach((k,i)=>document.querySelector('#node-'+k).textContent=complete?purposes[p][i]:'選択後に表示');let msg='3項目を選択すると助言が表示されます。';if(complete){msg=readers[r]+'。'+media[m]+'。';if(r==='compare'&&p==='empathy')msg+=' 比較中の人には共感だけでなく、判断条件も必要です。';if(r==='new'&&p==='action')msg+=' 未認知の読者には購入より見本確認など小さな一歩を検討しましょう。';if(r==='use'&&m==='lp')msg+=' 利用中の疑問ならFAQや手順記事も比較してください。'}document.querySelector('#map-result').textContent=msg};
 controls.forEach(c=>c.addEventListener('change',render));document.querySelector('#map-reset').addEventListener('click',()=>{controls.forEach(c=>c.value='');render();mp.focus()});render()
}

const vp=document.querySelector('#value-preview');
if(vp){
 const box=vp.closest('[data-work]'), fields=[...box.querySelectorAll('[data-field]')].slice(0,7);
 const update=()=>{vp.replaceChildren();fields.forEach(f=>{const li=document.createElement('li');li.textContent=f.dataset.label+'：'+(f.value.trim()||'未入力');vp.append(li)})};
 fields.forEach(f=>f.addEventListener('input',update));box.querySelector('[data-clear]').addEventListener('click',update);update();
}
