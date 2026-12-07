import {ViewPlugin} from '@codemirror/view';
import {syntaxTree} from '@codemirror/language';
import {tags as t,tagHighlighter,highlightTree} from '@lezer/highlight';
// Reuse the editor's syntax palette, without a second parser or DOM per code line.
const colors=tagHighlighter([
 {tag:[t.keyword,t.controlKeyword,t.moduleKeyword,t.modifier,t.operatorKeyword,t.tagName,t.heading],class:'keyword'},
 {tag:[t.string,t.regexp,t.escape],class:'string'},
 {tag:[t.number,t.bool,t.null,t.atom],class:'number'},
 {tag:[t.comment,t.lineComment,t.blockComment],class:'comment'},
 {tag:[t.typeName,t.className,t.namespace],class:'type'},
 {tag:[t.function(t.variableName),t.function(t.propertyName),t.definition(t.variableName)],class:'function'},
 {tag:[t.variableName,t.propertyName,t.attributeName,t.name],class:'variable'},
 {tag:[t.operator,t.punctuation,t.bracket,t.separator],class:'operator'}
]);
const tr=value=>globalThis.JubartI18n?.text(value)||value;
class Minimap {
 constructor(view){
  this.view=view;this.doc=null;this.tree=null;this.width=0;this.height=0;this.mapHeight=0;this.frame=0;this.dirty=true;this.drag=null;
  const box=this.box=document.createElement('div');box.className='editor-minimap';box.title=tr('Minimapa · clique ou arraste para navegar');box.tabIndex=0;box.setAttribute('role','scrollbar');box.setAttribute('aria-orientation','vertical');box.setAttribute('aria-label',tr('Minimapa do código'));box.setAttribute('aria-valuemin','1');
  const canvas=this.canvas=document.createElement('canvas');canvas.className='minimap-canvas';canvas.setAttribute('aria-hidden','true');
  const thumb=this.thumb=document.createElement('div');thumb.className='minimap-viewport';thumb.setAttribute('aria-hidden','true');box.append(canvas,thumb);
  view.dom.classList.add('jubart-minimap-enabled');view.dom.append(box);
  this.schedule=()=>this.queue();this.onScroll=()=>{if(this.box.isConnected&&this.mapHeight)this.positionViewport();this.queue(false);};view.scrollDOM.addEventListener('scroll',this.onScroll,{passive:true});
  this.observer=new ResizeObserver(this.schedule);this.observer.observe(view.scrollDOM);this.observer.observe(box);
  this.themeObserver=new MutationObserver(()=>this.queue(true));this.themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['style','data-theme','data-color-scheme']});
  box.addEventListener('pointerdown',e=>this.start(e));box.addEventListener('pointermove',e=>this.move(e));box.addEventListener('pointerup',()=>this.stop());box.addEventListener('pointercancel',()=>this.stop());box.addEventListener('lostpointercapture',()=>this.stop());
  box.addEventListener('keydown',e=>{const sc=view.scrollDOM;if(!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();e.stopPropagation();if(e.key==='Home')sc.scrollTop=0;else if(e.key==='End')sc.scrollTop=sc.scrollHeight;else sc.scrollTop+=(e.key==='ArrowUp'?-40:e.key==='ArrowDown'?40:e.key==='PageUp'?-sc.clientHeight:sc.clientHeight);this.queue(false);});
  this.queue(true);
 }
 queue(paint=false){this.dirty||=paint;if(this.frame)return;this.frame=setTimeout(()=>{this.frame=0;this.draw();},16);}
 update(update){if(update.docChanged||syntaxTree(update.state)!==this.tree)this.dirty=true;this.queue();}
 draw(){
  const v=this.view,sc=v.scrollDOM;if(!this.box.isConnected||!sc.clientHeight||getComputedStyle(this.box).display==='none')return;
  const outer=v.dom.getBoundingClientRect(),scroll=sc.getBoundingClientRect();this.box.style.top=Math.max(0,scroll.top-outer.top)+'px';this.box.style.height=sc.clientHeight+'px';
  const width=this.box.clientWidth,height=sc.clientHeight,doc=v.state.doc,tree=syntaxTree(v.state),dpr=Math.min(2,devicePixelRatio||1);
  if(!width)return;
  if(this.dirty||this.doc!==doc||this.tree!==tree||this.width!==width||this.height!==height||this.dpr!==dpr){
   this.dirty=false;this.doc=doc;this.tree=tree;this.width=width;this.height=height;this.dpr=dpr;
   const ctx=this.canvas.getContext('2d');if(!ctx)return;
   this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);this.canvas.style.width=width+'px';this.canvas.style.height=height+'px';ctx.scale(dpr,dpr);ctx.clearRect(0,0,width,height);
   const css=getComputedStyle(v.dom),palette={base:css.getPropertyValue('--muted').trim()||'#8b98a6'};
   for(const kind of ['keyword','string','number','comment','type','function','variable','operator'])palette[kind]=css.getPropertyValue('--syntax-'+kind).trim()||palette.base;
   const spans=[];highlightTree(tree,colors,(from,to,style)=>spans.push([from,to,style.split(' ')[0]]));
   const rows=Math.min(doc.lines,Math.max(1,Math.floor(height))),step=Math.min(2.25,height/rows);this.mapHeight=rows*step;
   const stride=.91,maxCols=Math.max(8,Math.floor((width-9)/stride));let span=0;
   ctx.globalAlpha=.82;
   for(let i=0;i<rows;i++){
    const line=doc.line(Math.min(doc.lines,1+Math.floor(i*doc.lines/rows))),y=i*step;
    let col=0,runStart=-1,runStyle='base';
    const flush=()=>{if(runStart<0)return;ctx.fillStyle=palette[runStyle]||palette.base;ctx.fillRect(4+runStart*stride,y+.28,Math.max(.7,(col-runStart)*stride-.18),Math.max(.65,step*.63));runStart=-1;};
    for(let j=0;j<line.text.length&&col<maxCols;j++){
     const char=line.text[j],pos=line.from+j;while(span<spans.length&&spans[span][1]<=pos)span++;
     const token=spans[span],style=token&&token[0]<=pos&&token[1]>pos?token[2]:'base';
     if(char===' '||char==='\t'){flush();col+=char==='\t'?Math.max(1,v.state.tabSize-col%v.state.tabSize):1;continue;}
     if(runStart>=0&&style!==runStyle)flush();if(runStart<0){runStart=col;runStyle=style;}col++;
    }
    flush();
   }
   this.canvas.dataset.lines=String(doc.lines);this.canvas.dataset.syntaxSpans=String(spans.length);
  }
  this.positionViewport();
 }
 positionViewport(){
  const v=this.view,sc=v.scrollDOM,doc=v.state.doc,h=this.mapHeight;if(!h)return;
  const top=sc.getBoundingClientRect().top-v.documentTop;
  const first=doc.lineAt(v.lineBlockAtHeight(Math.max(0,top)).from).number,last=doc.lineAt(v.lineBlockAtHeight(Math.max(0,top+sc.clientHeight)).to).number;
  const start=(first-1)/doc.lines*h,end=last/doc.lines*h,size=Math.min(h,Math.max(12,end-start)),y=Math.max(0,Math.min(h-size,start));
  this.thumb.style.top=y+'px';this.thumb.style.height=size+'px';this.box.setAttribute('aria-valuemax',String(doc.lines));this.box.setAttribute('aria-valuenow',String(first));this.thumbTop=y;this.thumbHeight=size;
 }
 seek(y,offset){
  const v=this.view,sc=v.scrollDOM;if(!this.mapHeight)return;const line=v.state.doc.line(Math.max(1,Math.min(v.state.doc.lines,1+Math.floor((y-offset)/this.mapHeight*v.state.doc.lines))));
  const block=v.lineBlockAt(line.from),top=sc.getBoundingClientRect().top-v.documentTop;
  sc.scrollTop=Math.max(0,Math.min(sc.scrollHeight-sc.clientHeight,sc.scrollTop+block.top-top));this.queue(false);
 }
 start(e){
  if(e.button!==0||!this.mapHeight)return;e.preventDefault();const y=e.clientY-this.box.getBoundingClientRect().top;
  const inside=y>=this.thumbTop&&y<=this.thumbTop+this.thumbHeight;this.drag={id:e.pointerId,offset:inside?y-this.thumbTop:this.thumbHeight/2};this.box.classList.add('minimap-dragging');try{this.box.setPointerCapture(e.pointerId);}catch{}if(!inside)this.seek(y,this.drag.offset);
 }
 move(e){if(!this.drag||e.pointerId!==this.drag.id)return;e.preventDefault();this.seek(e.clientY-this.box.getBoundingClientRect().top,this.drag.offset);}
 stop(){this.drag=null;this.box.classList.remove('minimap-dragging');}
 destroy(){clearTimeout(this.frame);this.observer.disconnect();this.themeObserver.disconnect();this.view.scrollDOM.removeEventListener('scroll',this.onScroll);this.box.remove();this.view.dom.classList.remove('jubart-minimap-enabled');}
}
export const minimapExtension=ViewPlugin.fromClass(Minimap);
