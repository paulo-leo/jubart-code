'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),q=require('../src/renderer/learning-quiz.js');
test('quiz bank: 144 different questions across all six level/topic combinations',()=>{
 assert.equal(q.bank.length,144);assert.equal(new Set(q.bank.map(a=>a.id)).size,144);
 for(const level of q.LEVELS)for(const topic of ['algorithms','ai']){const items=q.bank.filter(x=>x.level===level&&x.topic===topic);assert.equal(items.length,24);for(const x of items){assert.equal(new Set(x.options).size,4);assert.ok(x.prompt&&x.explanation);}}
});
test('all nine quiz configurations provide ten unique shuffled questions and choices',()=>{
 for(const level of q.LEVELS)for(const topic of q.TOPICS){const rows=q.round(level,topic);assert.equal(rows.length,q.COUNT);assert.equal(new Set(rows.map(x=>x.id)).size,q.COUNT);assert.ok(rows.every(x=>x.level===level&&x.order.slice().sort().join(',')==='0,1,2,3'));if(topic==='mixed')assert.equal(rows.filter(x=>x.topic==='ai').length,5);else assert.ok(rows.every(x=>x.topic===topic));}
 assert.notDeepEqual(q.round('beginner','mixed',()=>0),q.round('beginner','mixed',()=>.99));
});
test('quiz grading counts actual answers, rejects duplicate IDs, missing answers and wrong topics',()=>{
 const raw={name:'  Ana   Maria ',elapsedMs:240000,level:'advanced',topic:'mixed',answers:q.round('advanced','mixed').map((x,i)=>({id:x.id,choice:i<7?x.correct:(x.correct+1)%4}))};
 assert.deepEqual(q.grade(raw),{name:'Ana Maria',level:'advanced',topic:'mixed',correct:7,total:10,score:70,elapsedMs:240000});
 assert.throws(()=>q.grade({...raw,name:''}));assert.throws(()=>q.grade({...raw,level:'beginner'}));assert.throws(()=>q.grade({...raw,topic:'ai'}));
 assert.throws(()=>q.grade({...raw,answers:raw.answers.slice(1)}));
 assert.throws(()=>q.grade({...raw,answers:[raw.answers[0],...raw.answers.slice(0,9)]}));
 assert.throws(()=>q.grade({...raw,answers:[{...raw.answers[0],choice:4},...raw.answers.slice(1)]}));
});
test('leaderboard groups participant names, uses best score, filters and counts attempts',()=>{
 const make=(name,score,level,topic)=>({name,score,correct:score/10,total:10,level,topic,at:'2026-01-01'});
 const records=[make('Ana',70,'beginner','ai'),make('ana',90,'beginner','ai'),make('Beto',100,'advanced','mixed'),make('Ana',20,'advanced','mixed')];
 const all=q.rank(records);assert.equal(all.length,2);assert.equal(all[0].name,'Beto');assert.equal(all[1].score,90);assert.equal(all[1].attempts,3);
 assert.equal(q.rank(records,'beginner','ai')[0].attempts,2);
 assert.deepEqual(q.rank(records,'intermediate','ai'),[]);
});

test('round timer is ten minutes; unanswered questions only count after expiry',()=>{
 assert.equal(q.ROUND_MS,600000);
 const raw={name:'Ana',elapsedMs:q.ROUND_MS,level:'beginner',topic:'mixed',answers:q.round('beginner','mixed').map((x,i)=>({id:x.id,choice:i===0?null:x.correct}))};
 assert.equal(q.grade(raw).score,90);
 assert.equal(q.grade(raw).elapsedMs,600000);
 assert.throws(()=>q.grade({...raw,elapsedMs:599999}));
 assert.throws(()=>q.grade({...raw,elapsedMs:600001}));
 assert.throws(()=>q.grade({...raw,elapsedMs:-1}));
 assert.throws(()=>q.grade({...raw,answers:[{id:raw.answers[0].id},...raw.answers.slice(1)]}));
 assert.equal(q.formatDuration(600000),'10:00');
 assert.equal(q.formatDuration(147123,true),'02:27.123');
 assert.equal(q.formatDuration(undefined),'—');
});
test('ranking prefers higher score, then faster elapsed time, preserving historical scores',()=>{
 const make=(name,score,elapsedMs,at='2026-01-01')=>({name,score,correct:score/10,total:10,level:'beginner',topic:'ai',elapsedMs,at});
 const records=[make('Ana',90,240000),make('Ana',90,120000,'2026-01-02'),make('Ana',80,1000),make('Beto',90,200000),make('Cris',100,600000),make('Dani',90,undefined),make('Eva',80,1000)];
 const rows=q.rank(records);
 assert.deepEqual(rows.map(x=>x.name),['Cris','Ana','Beto','Dani','Eva']);
 assert.equal(rows[1].elapsedMs,120000);assert.equal(rows[1].attempts,3);assert.equal(rows[3].elapsedMs,undefined);
});

test('question bank does not reward guessing the longest or shortest option',()=>{
 assert.equal(new Set(q.bank.map(x=>x.prompt)).size,q.bank.length);
 for(const level of q.LEVELS)for(const topic of ['algorithms','ai']){
  const items=q.bank.filter(x=>x.level===level&&x.topic===topic);
  const positions=[0,0,0,0];let longest=0,shortest=0,correctLength=0,otherLength=0;
  for(const x of items){
   positions[x.correct]++;
   const lengths=x.options.map(s=>s.length),n=lengths[x.correct],ties=lengths.filter(k=>k===n).length;
   longest+=n===Math.max(...lengths)?1/ties:0;
   shortest+=n===Math.min(...lengths)?1/ties:0;
   correctLength+=n;otherLength+=(lengths.reduce((a,b)=>a+b,0)-n)/3;
  }
  assert.deepEqual(positions,[6,6,6,6]);
  assert.ok(longest/items.length<=.37,topic+' '+level+' longest-option cue');
  assert.ok(shortest/items.length<=.37,topic+' '+level+' shortest-option cue');
  assert.ok(correctLength/otherLength>=.85&&correctLength/otherLength<=1.15,topic+' '+level+' average length imbalance');
 }
});
