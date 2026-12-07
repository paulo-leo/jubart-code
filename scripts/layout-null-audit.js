// UI-only audit. Do not interpret user code, logs, Markdown or SQL NULL values
// as broken interface placeholders.
(()=>{
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),found=[];
 const excluded='script,style,textarea,pre,code,.markdown,.cm-editor,.xterm,.jdata,.jnull,.api-response-body,.diff-grid';
 let n;
 while((n=walker.nextNode())){
  const value=n.nodeValue.trim(),parent=n.parentElement;
  if(!parent||!(/^(?:null|undefined|false|\[object (?:HTML\w+Element|Object)\])(?:\s*,?\s*(?:null|undefined|false|\[object (?:HTML\w+Element|Object)\]))*$/i.test(value))||parent.closest(excluded))continue;
  const rect=parent.getBoundingClientRect();if(!rect.width||!rect.height||getComputedStyle(parent).visibility==='hidden')continue;
  // A literal "false" is a valid data value in many tables; only flag raw
  // booleans injected directly into layout containers.
  if(value==='false'&&!parent.matches('section,article,div,nav,aside,main,footer,header'))continue;
  found.push({value,element:parent.tagName,scope:String(parent.className||'').slice(0,160),parent:String(parent.parentElement?.className||'').slice(0,160)});
 }
 return found;
})()
