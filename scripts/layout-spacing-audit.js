(()=>{
 const scope=document.querySelector('.page');if(!scope)return [];
 const surface='.card,.empty-card,.delivery-hero,.product-panel,.product-canvas-empty,.jpanel,.jinfra-hero,.jplugin-card,.integration-hero,.project-notice,.native-info,.delivery-alert,.delivery-loading,.project-hero,.project-stat,.project-run-banner,.project-test-record,.marine-run-row,.docker-hero,.docker-service-card,.super-hero,.super-task,.teams-hero,.teams-pane,.teams-sidebar,.graphic-welcome,.project-background,.project-event-body,.environment-card,.environment-header,.jinstall-loading,.jworking,.jlive,.mobile-hero,.graphic-canvas-frame,.teams-welcome-mini';
 const found=[],seen=new Set();
 function surfaces(node){if(node.matches('.fixed-page-chrome,.team-fixed-chrome,.page-floating-actions,[hidden]'))return [];if(node.matches(surface)){const b=node.getBoundingClientRect();return b.width>0&&b.height>0?[{node,b}]:[];}return [...node.children].flatMap(surfaces);}
 for(const parent of [scope,...scope.querySelectorAll('div,section,article')]){
  if(parent.closest('.fixed-page-chrome,.team-fixed-chrome,.page-floating-actions'))continue;
  const children=[...parent.children].filter(x=>!x.hidden&&x.getBoundingClientRect().height>0);
  for(let i=0;i<children.length-1;i++){const a=surfaces(children[i]),b=surfaces(children[i+1]);
   for(const x of a)for(const y of b){const overlap=Math.min(x.b.right,y.b.right)-Math.max(x.b.left,y.b.left),gap=y.b.top-x.b.bottom;if(overlap<Math.min(x.b.width,y.b.width)*.5||y.b.top<x.b.top+2||gap>=9.5)continue;
    const key=x.node.className+' -> '+y.node.className+' @ '+(parent.className||parent.tagName);if(!seen.has(key)){seen.add(key);found.push({parent:parent.className||parent.tagName,a:x.node.className,b:y.node.className,gap:Math.round(gap*10)/10});}
   }
  }
 }
 return found;
})()
