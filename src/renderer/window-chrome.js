'use strict';
// The decorative title strip never decides window geometry itself.
// Only the main process receives the three explicit window operations.
let jubartWindowState={maximized:false,fullscreen:false,minimized:false,focused:true};
function syncWindowChrome(next){
 if(!next||typeof next!=='object')return;jubartWindowState={...jubartWindowState,...next};
 const header=$('.jubart-window-header');if(!header)return;const expanded=!!(jubartWindowState.maximized||jubartWindowState.fullscreen);
 header.classList.toggle('window-inactive',jubartWindowState.focused===false);header.classList.toggle('window-expanded',expanded);
 const toggle=header.querySelector('.jubart-window-maximize');if(toggle){const label=expanded?JubartI18n.text('Restaurar janela'):JubartI18n.text('Maximizar janela');toggle.title=label;toggle.setAttribute('aria-label',label);toggle.setAttribute('aria-pressed',String(expanded));const mark=toggle.querySelector('.window-control-symbol');if(mark)mark.replaceChildren(icon(expanded?'restore-window':'maximize-window'));}
}
function chromeButton(kind,label,ico,operation){
 const b=button('',async()=>{if(kind==='close'){confirmWindowClose();return;}const result=await call(operation);if(result)syncWindowChrome(result);},{cls:'jubart-window-control jubart-window-'+kind,title:label});b.append(append(el('span','window-control-symbol'),icon(ico)));return b;
}
const languageMarks=Object.freeze({'pt-BR':{flag:'br',code:'PT-BR'},'en-US':{flag:'us',code:'EN'},es:{flag:'es',code:'ES'}});
function languageFlag(locale){const mark=languageMarks[locale]||languageMarks['pt-BR'];return img('assets/flags/'+mark.flag+'.svg','header-language-flag');}
async function changeAppLocale(locale){if(locale===JubartI18n.locale())return;await call('settings.save',{locale});sync(await call('snapshot'));render();toast(JubartI18n.text('Idioma atualizado.'));}
function headerLanguagePicker(){
 const tr=JubartI18n.text,current=JubartI18n.locale(),language=JubartI18n.languages.find(x=>x.id===current),mark=languageMarks[current]||languageMarks['pt-BR'];
 const menu=el('details','header-language-picker'),summary=append(el('summary','header-language-summary'),languageFlag(current),el('span','header-language-code',mark.code),icon('down'));summary.title=tr('Idioma da interface')+' · '+(language?.name||mark.code);summary.setAttribute('aria-label',summary.title);
 const list=append(el('div','header-language-options'),el('div','header-language-caption',tr('Idioma da interface')));
 for(const l of JubartI18n.languages){const selected=l.id===current,b=button('',async()=>{menu.open=false;if(!selected)await changeAppLocale(l.id);},{cls:'header-language-option'+(selected?' selected':''),title:l.name});b.dataset.locale=l.id;b.setAttribute('aria-current',selected?'true':'false');append(b,languageFlag(l.id),el('span','header-language-name',l.name),selected?icon('check'):null);list.append(b);}
 list.append(button(tr('Editar idioma'),()=>{menu.open=false;showLanguageEditor();},{cls:'header-language-edit',ico:'edit'}));menu.dataset.locale=current;return append(menu,summary,list);
}
function showLanguageEditor(){
 const tr=JubartI18n.text,draft=structuredClone(state.settings.languageOverrides||{});let locale=JubartI18n.locale(),pageNumber=0,close;
 const picker=select(JubartI18n.languages.map(l=>({value:l.id,label:l.name})),locale),search=input('',tr('Pesquisar traduções…')),only=input('','','checkbox'),list=el('div','language-editor-list'),status=el('span','muted'),size=20;
 const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const previous=iconButton('chevron',tr('Página anterior'),()=>{pageNumber--;fill();});previous.classList.add('language-page-prev');
 const next=iconButton('chevron',tr('Próxima página'),()=>{pageNumber++;fill();});
 const pageLabel=el('span','muted'),totalLabel=el('span','muted');
 function changes(){return draft[locale]||(draft[locale]={});}
 function updateCount(){totalLabel.textContent=Object.keys(changes()).length+' '+tr('traduções personalizadas');}
 function fill(){
  const base=JubartI18n.baseCatalog(locale),custom=changes(),q=fold(search.value).trim(),matches=Object.keys(base).filter(key=>(!only.checked||Object.hasOwn(custom,key))&&(!q||fold(key+' '+base[key]+' '+(custom[key]||'')).includes(q))).sort((a,b)=>a.localeCompare(b,locale));
  const pages=Math.max(1,Math.ceil(matches.length/size));pageNumber=Math.max(0,Math.min(pageNumber,pages-1));list.replaceChildren();
  status.textContent=matches.length+' '+tr('traduções encontradas');pageLabel.textContent=(pageNumber+1)+' / '+pages;previous.disabled=pageNumber===0;next.disabled=pageNumber===pages-1;updateCount();
  for(const key of matches.slice(pageNumber*size,(pageNumber+1)*size)){
   const area=el('textarea','language-value');area.rows=2;area.value=custom[key]??base[key];area.maxLength=4096;area.setAttribute('aria-label',tr('Tradução')+' · '+key);
   const indicator=badge(tr(Object.hasOwn(custom,key)?'Personalizada':'Original'),Object.hasOwn(custom,key)?'accent':''),reset=iconButton('refresh',tr('Restaurar tradução original'),()=>{delete custom[key];fill();},!Object.hasOwn(custom,key));
   area.addEventListener('input',()=>{if(area.value===base[key])delete custom[key];else Object.defineProperty(custom,key,{value:area.value,enumerable:true,writable:true,configurable:true});const changed=Object.hasOwn(custom,key);indicator.textContent=tr(changed?'Personalizada':'Original');indicator.className='badge '+(changed?'accent':'');reset.disabled=!changed;updateCount();});
   const row=append(el('div','language-editor-row'),append(el('div','language-source'),el('strong','',key),el('small','muted',tr('Original')+': '+base[key])),append(el('div','language-edit-value'),append(el('div','language-edit-meta'),indicator,reset),area));row.dataset.translationKey=key;list.append(row);
  }
  if(!matches.length)list.append(el('div','empty-card',tr('Nenhuma tradução encontrada.')));
 }
 picker.addEventListener('change',()=>{locale=picker.value;pageNumber=0;fill();});search.addEventListener('input',()=>{pageNumber=0;fill();});only.addEventListener('change',()=>{pageNumber=0;fill();});
 search.id='language-editor-search';search.setAttribute('aria-label',tr('Pesquisar traduções…'));only.setAttribute('aria-label',tr('Somente personalizadas'));
 const body=append(el('div','language-editor'),el('p','muted',tr('Personalize os textos do idioma escolhido. As alterações são locais e não modificam os arquivos originais. Preserve marcadores como {name}.')),append(el('div','language-editor-controls'),field(tr('Idioma'),picker),field(tr('Pesquisar'),search),append(el('label','language-editor-check'),only,tr('Somente personalizadas'))),append(el('div','language-editor-toolbar'),status,totalLabel,button(tr('Restaurar idioma original'),()=>{delete draft[locale];pageNumber=0;fill();},{ico:'refresh'})),list,append(el('div','language-editor-pagination'),previous,pageLabel,next));
 fill();close=modal(tr('Editar idioma'),body,[button(tr('Cancelar'),()=>close()),button(tr('Salvar traduções'),async()=>{const overrides=JubartI18n.normalizeOverrides(draft,{strict:true});await call('language.overrides.save',{overrides});close();sync(await call('snapshot'));render();toast(tr('Traduções salvas.'));},{cls:'btn primary',ico:'save'})],true);
}
document.addEventListener('pointerdown',e=>{const menu=document.querySelector('.header-language-picker[open]');if(menu&&!menu.contains(e.target))menu.open=false;},true);
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const menu=document.querySelector('.header-language-picker[open]');if(menu){e.preventDefault();e.stopPropagation();menu.open=false;menu.querySelector('summary')?.focus();}},true);
function jubartWindowHeader(toolbar){
 const mac=state.desktopPlatform==='darwin',header=el('header','jubart-window-header'+(mac?' controls-left':' controls-right'));header.setAttribute('aria-label',JubartI18n.text('Cabeçalho e controles da janela'));
 const close=chromeButton('close',JubartI18n.text('Fechar janela'),'close','window.close'),minimize=chromeButton('minimize',JubartI18n.text('Minimizar janela'),'minus','window.minimize'),maximizeButton=chromeButton('maximize',JubartI18n.text('Maximizar janela'),'maximize-window','window.toggleMaximize');
 const controls=append(el('div','jubart-window-controls'),...(mac?[close,minimize,maximizeButton]:[minimize,maximizeButton,close]));controls.setAttribute('role','group');controls.setAttribute('aria-label',JubartI18n.text('Controles da janela'));
 const activity=chatHeaderActivity(),logo=img('assets/whale.svg','jubart-header-logo');let brandMark=logo,activityButton=null;
 if(activity){
  header.dataset.chatActivity=activity.state;header.dataset.processing=activity.processing;header.style.setProperty('--header-activity-phase',(-Math.floor(performance.now()))+'ms');
  brandMark=append(el('span','jubart-home-activity'),logo,el('span','jubart-header-activity-ring'),append(el('span','jubart-header-activity-dot'),activity.state==='paused'?icon('pause'):null));
  activityButton=button('',()=>openChatInspector('activity'),{cls:'jubart-header-activity jubart-header-activity-control',ico:'agent',title:activity.label+' · '+JubartI18n.text('Atividade')});
 }
 const homeTitle=JubartI18n.text('Todos os projetos'),brand=button('',()=>openPage('project'),{cls:'jubart-header-brand jubart-home-button',title:homeTitle});brand.setAttribute('aria-label',homeTitle);
 const version=typeof state.appVersion==='string'&&state.appVersion?el('span','jubart-header-version','v'+state.appVersion):null;
 if(version)version.title=JubartI18n.text('Versão')+' '+state.appVersion;
 brand.append(brandMark,append(el('div','jubart-header-name'),append(el('div','jubart-header-title-row'),el('strong','','Jubart Code'),version),el('small','','ENGINEERING STUDIO')));
 const identity=append(el('div','jubart-header-identity'),...(mac?[controls,brand]:[brand]));
 header.append(identity,append(el('div','jubart-header-main'),toolbar||append(el('div','topbar'),el('span','muted',JubartI18n.text('Espaço de trabalho'))),notificationBell(),...(mac?[]:[controls])));
 // Native drag regions preserve system move, snap and double-click gestures;
 // controls are opted out of hit testing as draggable areas.
 header.classList.toggle('window-inactive',jubartWindowState.focused===false);const expanded=jubartWindowState.maximized||jubartWindowState.fullscreen;header.classList.toggle('window-expanded',expanded);
 const maximize=controls.querySelector('.jubart-window-maximize'),label=expanded?JubartI18n.text('Restaurar janela'):JubartI18n.text('Maximizar janela');maximize.title=label;maximize.setAttribute('aria-label',label);maximize.setAttribute('aria-pressed',String(!!expanded));maximize.querySelector('.window-control-symbol').replaceChildren(icon(expanded?'restore-window':'maximize-window'));
 header._activityButton=activityButton;
 return header;
}
function appStatusFooter(header){
 const tr=JubartI18n.text,footer=el('footer','jubart-status-footer'),left=el('div','status-footer-left'),right=el('div','status-footer-right');
 const tools=header.querySelector('.top-actions')||el('div','top-actions');
 const learning=iconButton('learning',shortcutTooltip(tr('Abrir Aprendizado'),'openLearning'),()=>openPage('learning'));
 learning.classList.add('sidebar-learning-shortcut');learning.dataset.shortcut='openLearning';learning.setAttribute('aria-current',page==='learning'?'page':'false');
 const remote=page==='workspace'&&project()?.location==='ssh';
 const local=append(el('span','status-footer-local'),el('span','dot'),el('span','truncate',tr('Local · desktop')));local.title=tr('Local · desktop');
 append(left,learning,remote?null:local);
 // Move the live controls, keeping listeners, current values and disabled
 // states intact. Git, environment and workspace mode occupy the left.
 for(const item of [...tools.children]){
  if(item.matches('.git-branch-chip,.segmented')||(remote&&item.matches('.badge')))left.append(item);
  else if(page!=='workspace'&&item.matches('.badge'))item.remove();
 }
 append(right,tools,header._activityButton,uiSwitch(tr('Visão simples'),simpleViewEnabled(),setSimpleView,'header-simple-view-switch',tr('Alternar visão simples e completa')),headerLanguagePicker());
 return append(footer,left,right);
}

function confirmWindowClose(){
 const existing=$('#jubart-close-confirmation');if(existing){existing.querySelector('.window-close-cancel')?.focus();return;}
 const previous=document.activeElement,overlay=el('div','overlay window-close-overlay');overlay.id='jubart-close-confirmation';const dialog=el('section','modal window-close-dialog');dialog.setAttribute('role','alertdialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','window-close-title');dialog.setAttribute('aria-describedby','window-close-description');
 const busy=(state.runs||[]).some(r=>['queued','running','pausing','paused'].includes(r.state))||(state.dockerStudio?.busy||[]).length>0||(state.superJobs||[]).some(j=>['planning','running','pausing','paused','synthesizing'].includes(j.state))||(state.jubartTeams?.hosted||[]).length>0;
 const dirty=hasManualDesignDrafts()||[...editorLayouts.values()].some(layout=>layout.all().some(d=>d.dirty))||[...teamsEditor.values()].some(d=>d.draft!==undefined&&d.draft!==d.text);
 const title=el('h2','',JubartI18n.text('Fechar o Jubart Code?'));title.id='window-close-title';
 const description=el('p','muted',JubartI18n.text('Tem certeza de que deseja fechar a janela?'));description.id='window-close-description';
 let submitting=false;
 function dismiss(){if(submitting)return;overlay.remove();document.removeEventListener('keydown',handleKey,true);syncBrowserBounds();if(previous?.isConnected)previous.focus({preventScroll:true});}
 function handleKey(e){if(!overlay.isConnected){document.removeEventListener('keydown',handleKey,true);return;}if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismiss();}else if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button:not(:disabled)')];const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}
 const cancel=button(JubartI18n.text('Cancelar'),dismiss,{cls:'btn window-close-cancel'});
 const proceed=button(JubartI18n.text('Fechar janela'),async()=>{if(submitting)return;submitting=true;proceed.disabled=true;cancel.disabled=true;try{await call('window.close');overlay.remove();document.removeEventListener('keydown',handleKey,true);syncBrowserBounds();}catch(e){submitting=false;proceed.disabled=false;cancel.disabled=false;throw e;}},{cls:'btn window-close-confirm',ico:'close'});
 const warning=busy&&state.settings.backgroundAgents!==false?el('p','window-close-note',JubartI18n.text('Atividades em andamento podem continuar em segundo plano, conforme as preferências do aplicativo.')):null;
 const unsaved=dirty?el('p','window-close-warning',JubartI18n.text('Há alterações não salvas. Se o aplicativo for encerrado, elas poderão ser perdidas.')):null;
 append(dialog,append(el('div','window-close-identity'),img('assets/icon.png'),append(el('div'),title,description)),warning,unsaved,append(el('div','modal-footer'),cancel,proceed));overlay.append(dialog);overlay.addEventListener('mousedown',e=>{if(e.target===overlay)dismiss();});modalRoot.append(overlay);document.addEventListener('keydown',handleKey,true);syncBrowserBounds();cancel.focus();
}
