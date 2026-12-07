'use strict';
// A single scroll surface per page. Move existing controls, rather than clone
// them, so their listeners, authorization, disabled states and context remain.
const pageScrollMemory=new Map(),floatingState=new Map();
let pageChromeObserver=null;
function scrollRoute(){
 const parts=[page];if(['project','design','rules','bugs','delivery','mobile','teams'].includes(page)&&!(page==='project'&&projectTab==='catalog'))parts.push(selectedProject||'');
 if(page==='docker')parts.push(dockerScope,dockerScope==='host'?dockerHostTab:[selectedProject||'',dockerScope==='files'?'files':dockerTabs.get(selectedProject)||'architecture']);else if(page==='agents')parts.push(agentTab);else if(page==='rules')parts.push(businessTab);else if(page==='project')parts.push(projectTab);else if(page==='design')parts.push(designTab);else if(page==='integrations')parts.push(integrationTab);else if(page==='delivery')parts.push(deliveryTab);else if(page==='library')parts.push(libraryTab);else if(page==='jubart')parts.push(jubartTab,jubartSelected||'');else if(page==='settings')parts.push(settingsTab);else if(page==='teams')parts.push(selectedTeam||'',teamsTab);else if(page==='mobile')parts.push(mobilePlatform);
 return JSON.stringify(parts);
}
function rememberPageScroll(){const old=$('.page-scroll[data-scroll-key]');if(old)pageScrollMemory.set(old.dataset.scrollKey,old.scrollTop);}
function collectPageChrome(view){
 const chrome=el('div','fixed-page-chrome'),direct=[...view.children],head=direct.find(x=>x.matches('.page-heading,.project-hero'));if(!head)return {view,actions:[],chrome:null};
 const actions=[];const addActions=buttons=>{for(const b of buttons)if(b instanceof HTMLButtonElement&&!actions.includes(b))actions.push(b);};
 chrome.append(head);
 // Primary navigation is pinned even when a decorative hero precedes it.
 for(const n of direct.filter(x=>x.matches('.product-project-line,.project-tabs,.integration-tabs,.jserver-bar')))chrome.append(n);
 if(view.classList.contains('learning-page')){
  const toolbar=view.querySelector(':scope > .learn-stack > .learn-editor-chrome, :scope > .learn-stack > .learn-lab-tabs');
  if(toolbar)chrome.append(toolbar);
 }
 if(view.classList.contains('project-dashboard')){
  const body=[...view.children].find(n=>n!==head&&!n.matches('.project-tabs,.fixed-page-chrome'));
  if(projectTab==='timeline'||projectTab==='tests'||projectTab==='agents'){
   if(body?.firstElementChild?.matches('.project-section-head'))chrome.append(body.firstElementChild);
   if(projectTab==='agents'&&body?.firstElementChild?.matches('.project-run-banner'))chrome.append(body.firstElementChild);
   // The tab-specific controls remain immediately visible. General project
   // actions move to the floating menu alongside them.
   const heroActions=head.querySelector('.project-hero-actions');if(heroActions){addActions([...heroActions.querySelectorAll(':scope > button:not(.project-open-terminal)')]);}
  }else{
   const quick=body?.querySelector(':scope > .project-quick-tools');if(quick){addActions([...quick.querySelectorAll(':scope > button')]);quick.classList.add('floating-source');}
  }
  head.classList.add('project-hero-compact');
 }
 if(view.classList.contains('jubart-infra-page')){
  const hero=view.querySelector(':scope > .jinfra-hero');if(hero&&chrome.querySelector('.jserver-bar')){addActions([...hero.querySelectorAll('.button-row > button')]);addActions([...head.querySelectorAll(':scope > button')]);}
 }
 // Library and similar screens have a short heading immediately after tabs,
 // with the create button. Pin it without pinning the subsequent cards.
 const next=[...view.children].find(n=>n.matches('.section-title')&&n.querySelector('button'));
 if(next&&['library','integrations'].includes(page))chrome.append(next);

 // Keep at most two visible actions in a dense group; the primary action
 // takes precedence over less common actions.
 for(const group of chrome.querySelectorAll('.page-heading > .button-row,.project-hero-actions,.project-section-head > .button-row,.project-run-controls,.section-title > .button-row')){
  const buttons=[...group.querySelectorAll(':scope > button')].filter(b=>!actions.includes(b));if(buttons.length<3)continue;
  const ranked=[...buttons].sort((a,b)=>Number(b.classList.contains('primary'))-Number(a.classList.contains('primary')));addActions(ranked.slice(group.matches('.project-hero-actions')?3:2));
 }
 // Team controls and tabs remain pinned inside the active team panel.
 if(page==='teams'){
  const pane=view.querySelector('.teams-pane');if(pane){const nested=[...pane.children].filter(n=>n.matches('.teams-pane-heading,.teams-connection-bar,.project-tabs'));if(nested.length){const local=el('div','team-fixed-chrome');local.append(...nested);pane.prepend(local);}}
 }
 view.prepend(chrome);view.classList.add('has-page-chrome');
 return {view,actions,chrome};
}
function makeFloatingActions(actions,key){
 if(!actions.length)return null;
 const wrap=el('div','page-floating-actions'),panel=el('div','page-floating-panel'),trigger=button(JubartI18n.text('Ações'),()=>toggle(),{cls:'page-floating-trigger',ico:'more',title:JubartI18n.text('Ações rápidas desta tela')});trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','page-floating-panel');panel.id='page-floating-panel';panel.setAttribute('role','group');panel.setAttribute('aria-label',JubartI18n.text('Ações rápidas'));
 panel.append(append(el('div','page-floating-caption'),icon('spark'),el('strong','',JubartI18n.text('Ações rápidas')),badge(actions.length)));
 for(const b of actions){b.classList.add('page-floating-item');panel.append(b);}
 function setOpen(open){floatingState.set(key,open);panel.hidden=!open;trigger.classList.toggle('opened',open);trigger.setAttribute('aria-expanded',String(open));}
 function toggle(){setOpen(panel.hidden);}
 wrap._closeFloating=()=>setOpen(false);panel.addEventListener('click',e=>{if(e.target.closest('button:not(:disabled)'))setOpen(false);});append(wrap,panel,trigger);setOpen(floatingState.get(key)===true);return wrap;
}
function buildScrollablePage(view){
 const key=scrollRoute(),prepared=collectPageChrome(view),scroll=append(el('div','page-scroll'+(prepared.chrome?' page-scroll-pinned':'')),view);scroll.dataset.scrollKey=key;
 const menu=makeFloatingActions(prepared.actions,key);if(menu)scroll.classList.add('with-floating-actions');
 // Empty source action wrappers no longer reserve vertical space.
 for(const group of view.querySelectorAll('.floating-source'))if(!group.querySelector('button'))group.hidden=true;
 return append(el('div','page-scroll-shell'),scroll,menu);
}
function restorePageChrome(){
 pageChromeObserver?.disconnect();pageChromeObserver=null;
 const sc=$('.page-scroll[data-scroll-key]');if(!sc)return;
 sc.scrollTop=pageScrollMemory.get(sc.dataset.scrollKey)||0;
 const chrome=sc.querySelector('.fixed-page-chrome');if(chrome){const size=()=>{sc.style.setProperty('--page-chrome-height',Math.ceil(chrome.getBoundingClientRect().height)+'px');if(page==='mobile')syncBrowserBounds();};size();pageChromeObserver=new ResizeObserver(size);pageChromeObserver.observe(chrome);}
 if(page==='mobile')sc.addEventListener('scroll',syncBrowserBounds);
}
document.addEventListener('pointerdown',e=>{const menu=$('.page-floating-actions');if(menu&&!menu.contains(e.target))menu._closeFloating?.();});
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||modalRoot.children.length)return;const menu=$('.page-floating-actions');if(menu?.querySelector('.page-floating-trigger')?.getAttribute('aria-expanded')==='true'){e.preventDefault();menu._closeFloating?.();menu.querySelector('.page-floating-trigger')?.focus();}});
