'use strict';
const crypto=require('node:crypto');
const digest=text=>crypto.createHash('sha256').update(text,'utf8').digest('hex');
function editRange(base,next){let from=0;while(from<base.length&&from<next.length&&base[from]===next[from])from++;let end=base.length,other=next.length;while(end>from&&other>from&&base[end-1]===next[other-1]){end--;other--;}return {from,to:end,insert:next.slice(from,other),changed:base!==next};}
// Conservative three-way merge for one contiguous changed range from each
// version. Overlapping edits (including inserts at the same offset) are never
// guessed, silently overwritten, or executed.
function mergeDisjoint(base,current,proposed){if(current===proposed||proposed===base)return current;if(current===base)return proposed;const a=editRange(base,current),b=editRange(base,proposed);if(a.from===a.to&&b.from===b.to&&a.from===b.from)return null;if(!(a.to<=b.from||b.to<=a.from))return null;const changes=[a,b].sort((x,y)=>y.from-x.from||y.to-x.to);let result=base;for(const c of changes)result=result.slice(0,c.from)+c.insert+result.slice(c.to);return result;}
function remember(doc){doc.history??=new Map();doc.history.set(doc.revision,digest(doc.text));while(doc.history.size>12)doc.history.delete(doc.history.keys().next().value);}
module.exports={digest,mergeDisjoint,remember};
