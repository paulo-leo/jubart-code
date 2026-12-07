'use strict';
const ct=s=>JubartI18n.text(s);
function studioMcpDialog(){
 const p=project(),pick=select(state.projects.map(p=>({value:p.id,label:p.name})),p?.id||state.projects[0]?.id),name=input('Jubart Code','Jubart Code');let close;
 close=modal(ct('Criar servidor MCP'),append(el('div'),field(ct('Nome'),name),field(ct('Projeto'),pick),el('p','modal-note',ct('Servidor local, somente leitura. Compartilha contagens de agentes, conversas e testes do projeto selecionado. Sem arquivos, credenciais ou terminal.'))),[button(ct('Cancelar'),()=>close()),button(ct('Iniciar servidor'),async()=>{const created=await call('studio.mcp.start',{projectId:pick.value,name:name.value});if(!created)return;close();showStudioMcpCredential(created);},{cls:'btn primary',ico:'play',disabled:!state.projects.length})]);
}
function showStudioMcpCredential(created){
 const token=input(created.token,'','password');token.readOnly=true;const config=JSON.stringify({mcpServers:{'jubart-code':{url:created.url,headers:{Authorization:'Bearer '+created.token}}}},null,2);let close;
 close=modal(ct('Servidor MCP criado'),append(el('div'),badge(ct('Conectado'),'good'),field('Endpoint',append(el('div','connection-copy-row'),el('code','mono',created.url),button(ct('Copiar'),()=>copy(created.url),{ico:'copy'}))),field(ct('Chave Bearer'),append(el('div','connection-copy-row'),token,button(ct('Copiar'),()=>copy(created.token),{ico:'copy'}))),el('p','modal-note',ct('A chave é temporária. Guarde-a para configurar o cliente local. Ao encerrar o servidor, ela deixa de funcionar.'))),[button(ct('Copiar configuração MCP'),()=>copy(config),{ico:'copy'}),button(ct('Fechar'),()=>close(),{cls:'btn primary'})]);
}
function studioMcpPanel(){
 const active=state.studioMcp;
 return append(el('section','card studio-mcp-card'),append(el('div','studio-mcp-header'),append(el('div','studio-mcp-logo'),img('assets/whale.svg')),append(el('div','spacer'),el('div','eyebrow','JUBART CODE · MCP'),el('h3','',ct('Servidor MCP do estúdio')),el('p','muted',ct('Exponha o contexto de atividade de um projeto a outros clientes MCP locais.'))),badge(ct(active?'Conectado':'Desconectado'),active?'good':'')),active?append(el('div','studio-mcp-active'),el('strong','',active.name+' · '+active.projectName),el('code','mono',active.url),append(el('div','button-row'),button(ct('Copiar endereço'),()=>copy(active.url),{ico:'copy'}),button(ct('Encerrar servidor'),()=>call('studio.mcp.stop'),{ico:'stop'}))):append(el('div','button-row'),button(ct('Criar servidor MCP'),studioMcpDialog,{cls:'btn primary',ico:'plus',disabled:!state.projects.length})),el('p','muted',ct('Acesso limitado a localhost, com chave Bearer exclusiva da sessão. Não publica na internet.')));
}
const apiRow=(name='',value='')=>({name,value,enabled:true,type:'text',file:null});
const apiLabDraft={method:'GET',url:'http://127.0.0.1:3000/',params:[],headers:[apiRow('Accept','application/json')],bodyType:'none',body:'',forms:{urlencoded:[],multipart:[]},environmentId:'',savedCollectionId:'',savedRequestId:'',tab:'params',responseTab:'body',busy:false,result:null,error:''};
const apiReleaseFile=row=>{if(row.file?.id)void call('api.lab.file.release',{id:row.file.id}).catch(()=>{});row.file=null;};
function apiRows(rows,{kind='text',disabled=false,emptyLabel='Nenhum campo adicionado.'}={}){
 const table=el('div','api-fields-table'),list=el('div','api-fields-rows'),typed=kind==='multipart';
 function fill(){
  list.replaceChildren();
  for(const row of rows){const checked=input('','','checkbox');checked.checked=row.enabled!==false;checked.disabled=disabled;checked.title=ct('Incluir campo');checked.addEventListener('change',()=>row.enabled=checked.checked);
   const name=input(row.name,ct('Nome'));name.disabled=disabled;name.addEventListener('input',()=>row.name=name.value);
   const value=input(row.value,ct('Valor ou {{variável}}'));value.disabled=disabled;value.addEventListener('input',()=>row.value=value.value);
   const type=typed?select([{value:'text',label:ct('Texto')},{value:'file',label:ct('Arquivo')}],row.type,v=>{apiReleaseFile(row);row.type=v;fill();}):null;if(type)type.disabled=disabled;
   const file=typed&&row.type==='file'?append(el('div','api-file-field'),button(ct('Selecionar arquivo'),async()=>{const selected=await call('api.lab.file.pick');if(selected){apiReleaseFile(row);row.file=selected;fill();}},{ico:'folder',disabled}),row.file?el('span','truncate muted',row.file.name):null):null;if(file&&row.file)file.title=row.file.name+' · '+row.file.size+' bytes';
   list.append(append(el('div','api-field-row'+(typed?' typed':'')),checked,name,type,file||value,iconButton('trash',ct('Remover campo'),()=>{apiReleaseFile(row);rows.splice(rows.indexOf(row),1);fill();},disabled)));
  }
  if(!rows.length)list.append(el('div','api-field-empty muted',ct(emptyLabel)));
 }
 fill();return append(table,append(el('div','api-field-columns'+(typed?' typed':'')),el('span'),el('span','',ct('Nome')),typed?el('span','',ct('Tipo')):null,el('span','',ct('Valor')),el('span')),list,button(ct('Adicionar campo'),()=>{rows.push(apiRow());fill();list.lastElementChild?.querySelector('input:not([type=checkbox])')?.focus();},{cls:'btn small api-add-field',ico:'plus',disabled:disabled||rows.length>=60}));
}
async function showApiEnvironment(editId=''){
 const all=await call('api.lab.environments'),existing=all.find(e=>e.id===editId),name=input(existing?.name||'',ct('Ex.: Desenvolvimento, Homologação, Produção')),rows=(existing?.variables||[]).map(v=>({name:v.name,value:v.secret?'':v.value,secret:v.secret,hasValue:v.hasValue})),list=el('div','api-env-rows');
 function fill(){list.replaceChildren();for(const r of rows){const n=input(r.name,'BASE_URL'),v=input(r.value,r.secret&&r.hasValue?ct('Valor protegido salvo'):ct('Valor'),r.secret?'password':'text'),protect=input('','','checkbox');protect.checked=r.secret;n.addEventListener('input',()=>r.name=n.value);v.addEventListener('input',()=>r.value=v.value);protect.addEventListener('change',()=>{r.secret=protect.checked;fill();});list.append(append(el('div','api-env-row'),n,v,append(el('label','api-env-protected'),protect,ct('Protegida')),iconButton('trash',ct('Remover campo'),()=>{rows.splice(rows.indexOf(r),1);fill();})));}if(!rows.length)list.append(el('p','api-field-empty muted',ct('Adicione variáveis para reutilizar nas requisições.')));}
 fill();let close;
 const body=append(el('div','api-env-editor'),field(ct('Nome do ambiente'),name),el('p','muted',ct('Use {{BASE_URL}} na URL e {{TOKEN}} nos cabeçalhos. Variáveis protegidas não aparecem nos dados salvos em texto.')),append(el('div','api-env-rows-head'),el('span','',ct('Variável')),el('span','',ct('Valor')),el('span','',ct('Protegida')),el('span')),list,button(ct('Adicionar variável'),()=>{if(rows.length<60){rows.push({name:'',value:'',secret:false});fill();}},{ico:'plus'}),state.secureStorage?null:el('p','modal-note',ct('O armazenamento seguro está indisponível; os valores protegidos duram somente nesta sessão.')));
 close=modal(ct(existing?'Editar ambiente de API':'Novo ambiente de API'),body,[existing?button(ct('Remover ambiente'),async()=>{if(await call('api.lab.environment.remove',{id:existing.id})){if(apiLabDraft.environmentId===existing.id)apiLabDraft.environmentId='';close();render();}},{ico:'trash'}):null,button(ct('Cancelar'),()=>close()),button(ct('Salvar ambiente'),async()=>{const result=await call('api.lab.environment.save',{id:existing?.id,name:name.value,variables:rows.filter(r=>r.name.trim()||r.value).map(({name,value,secret})=>({name:name.trim(),value,secret}))});apiLabDraft.environmentId=result.id;close();render();toast(ct('Ambiente salvo.'));},{cls:'btn primary',ico:'save'})].filter(Boolean),true);
}
function apiLoadSaved(collection,request){
 const d=apiLabDraft;if(d.busy)return;for(const rows of Object.values(d.forms))for(const row of rows)apiReleaseFile(row);
 const adapt=rows=>(rows||[]).map(row=>({...apiRow(row.name,row.value),enabled:row.enabled!==false,type:row.type||'text'}));
 const forms={urlencoded:[],multipart:[]};if(forms[request.bodyType])forms[request.bodyType]=adapt(request.form);
 Object.assign(d,{method:request.method,url:request.url,params:adapt(request.params),headers:adapt(request.headers),body:request.body,bodyType:request.bodyType,forms,environmentId:(state.apiLabEnvironments||[]).find(e=>e.name===request.environment)?.id||'',savedCollectionId:collection.id,savedRequestId:request.id,tab:request.bodyType!=='none'?'body':'params',result:null,error:''});
 apiClosedCollections.delete(collection.id);render();if(request.form?.some(row=>row.type==='file'))toast(ct('Selecione novamente os arquivos dos campos multipart.'));
}
// Keep collection navigation separate from the HTTP editor. Selecting a request never sends it.
const apiClosedCollections=new Set();let apiCollectionSearch='';
function apiNewRequest(collectionId=''){
 const d=apiLabDraft;if(d.busy)return;
 for(const rows of Object.values(d.forms))for(const row of rows)apiReleaseFile(row);
 Object.assign(d,{method:'GET',url:'',params:[],headers:[apiRow('Accept','application/json')],bodyType:'none',body:'',forms:{urlencoded:[],multipart:[]},savedCollectionId:collectionId,savedRequestId:'',tab:'params',responseTab:'body',result:null,error:''});
 if(collectionId)apiClosedCollections.delete(collectionId);render();document.querySelector('.api-url')?.focus();
}
function apiCollectionDialog(existing=null){
 const name=input(existing?.name||'',ct('Ex.: Login, Clientes, Financeiro'));let close;
 close=modal(ct(existing?'Editar coleção':'Nova coleção'),field(ct('Nome da coleção'),name),[button(ct('Cancelar'),()=>close()),button(ct(existing?'Salvar alterações':'Criar coleção'),async()=>{const c=await call(existing?'api.lab.collection.rename':'api.lab.collection.create',{id:existing?.id,name:name.value});close();if(!existing)apiNewRequest(c.id);else render();},{cls:'btn primary',ico:'save'})]);name.focus();
}
function apiCollectionMenu(c){
 let close;const body=append(el('div','api-collection-form'),el('p','muted',c.name+' · '+c.requests.length+' '+ct('Testes salvos')),append(el('div','button-row'),button(ct('Editar coleção'),()=>{close();apiCollectionDialog(c);},{ico:'edit'}),button(ct('Copiar coleção JSON'),async()=>{await copy(await call('api.lab.collection.copy',{id:c.id}));},{ico:'copy'}),button(ct('Exportar coleção de API'),async()=>{if(await call('api.lab.collection.export',{id:c.id}))toast(ct('Coleção exportada.'));},{ico:'down'})),button(ct('Remover coleção'),async()=>{if(await call('api.lab.collection.remove',{id:c.id})){close();if(apiLabDraft.savedCollectionId===c.id){apiLabDraft.savedCollectionId='';apiLabDraft.savedRequestId='';}render();}},{ico:'trash'}));
 close=modal(ct('Coleções de API'),body,[button(ct('Fechar'),()=>close())]);
}
function apiCollectionPanel(){
 const d=apiLabDraft,collections=state.apiLabCollections||[],panel=el('aside','api-collections-panel card'),search=input(apiCollectionSearch,ct('Buscar teste…')),list=el('div','api-list-groups');
 search.setAttribute('aria-label',ct('Buscar teste…'));search.disabled=d.busy;
 const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function fill(){
  list.replaceChildren();const q=fold(apiCollectionSearch).trim();
  for(const c of collections){
   const requests=c.requests.filter(r=>!q||fold(c.name+' '+r.name+' '+r.method+' '+r.url).includes(q));if(q&&!fold(c.name).includes(q)&&!requests.length)continue;
   const selected=d.savedCollectionId===c.id,expanded=!!q||!apiClosedCollections.has(c.id);
   const toggle=button('',()=>{if(expanded)apiClosedCollections.add(c.id);else apiClosedCollections.delete(c.id);if(q){apiCollectionSearch='';search.value='';}fill();},{cls:'api-list-toggle'+(selected?' selected':''),title:c.name});
   toggle.setAttribute('aria-expanded',String(expanded));append(toggle,icon(expanded?'down':'chevron'),icon('folder'),el('strong','truncate',c.name),el('span','api-list-count',String(c.requests.length)));
   const group=append(el('section','api-list-group'),append(el('div','api-list-head'),toggle,iconButton('plus',ct('Novo teste'),()=>apiNewRequest(c.id),d.busy||c.requests.length>=100),iconButton('settings',ct('Editar coleção'),()=>apiCollectionMenu(c),d.busy)));
   if(expanded){const entries=el('div','api-list-requests');for(const r of requests){const active=selected&&d.savedRequestId===r.id,open=button('',()=>apiLoadSaved(c,r),{cls:'api-list-request'+(active?' selected':''),title:r.method+' '+r.url,disabled:d.busy});open.dataset.requestId=r.id;open.setAttribute('aria-current',active?'true':'false');const mark=el('span','api-list-method',r.method);mark.dataset.method=r.method;
   append(open,mark,el('span','truncate',r.name));entries.append(open);}
   if(!requests.length)entries.append(el('small','api-list-empty muted',ct('Nenhum teste salvo.')));group.append(entries);}list.append(group);
  }
  if(!list.children.length)list.append(el('div','api-list-empty muted',ct(q?'Nenhum teste encontrado.':'Crie uma coleção para organizar seus endpoints.')));
 }
 search.addEventListener('input',()=>{apiCollectionSearch=search.value;fill();});fill();
 return append(panel,append(el('div','api-list-title'),append(el('div'),el('h3','',ct('Coleções')),el('small','muted',collections.reduce((n,c)=>n+c.requests.length,0)+' '+ct('Testes salvos'))),iconButton('plus',ct('Nova coleção'),()=>apiCollectionDialog(),d.busy||collections.length>=30)),append(el('div','api-list-search'),icon('search'),search),list,append(el('div','api-list-footer'),button(ct('Nova coleção'),()=>apiCollectionDialog(),{ico:'plus',disabled:d.busy||collections.length>=30}),button(ct('Gerenciar coleções'),showApiCollections,{ico:'folder',disabled:d.busy})));
}
function saveApiTest(){
 const d=apiLabDraft,collections=state.apiLabCollections||[],previous=collections.find(c=>c.id===d.savedCollectionId),old=previous?.requests.find(r=>r.id===d.savedRequestId),pick=select([{value:'',label:ct('Nova coleção')},...collections.map(c=>({value:c.id,label:c.name}))],previous?.id||collections[0]?.id||''),collectionName=input('',ct('Ex.: API de clientes')),title=input(old?.name||'',ct('Ex.: Listar clientes')),newName=field(ct('Nome da coleção'),collectionName);
 const sync=()=>newName.hidden=!!pick.value;pick.addEventListener('change',sync);sync();let close;
 const body=append(el('div','api-collection-form'),field(ct('Nome do teste'),title),field(ct('Coleção'),pick),newName,el('p','modal-note',ct('São salvos o método, URL, parâmetros, cabeçalhos e corpo. Use variáveis para credenciais. Arquivos multipart devem ser selecionados novamente ao abrir o teste.')));
 close=modal(ct('Salvar teste de API'),body,[button(ct('Cancelar'),()=>close()),button(ct('Salvar teste'),async()=>{const strip=rows=>rows.map(({name,value,enabled,type})=>({name,value:type==='file'?'':value,enabled,type}));const result=await call('api.lab.collection.save',{collectionId:pick.value,collectionName:collectionName.value,requestId:pick.value===previous?.id?old?.id:undefined,request:{name:title.value,method:d.method,url:d.url,params:strip(d.params),headers:strip(d.headers),bodyType:d.bodyType,body:d.body,form:strip(d.forms[d.bodyType]||[]),environment:(state.apiLabEnvironments||[]).find(e=>e.id===d.environmentId)?.name||''}});d.savedCollectionId=result.collectionId;d.savedRequestId=result.requestId;apiClosedCollections.delete(result.collectionId);apiCollectionSearch='';close();render();toast(ct('Teste de API salvo.'));},{cls:'btn primary',ico:'save'})]);
}
function importApiCollectionText(){
 const area=el('textarea','api-lab-input');area.rows=10;area.placeholder=ct('Cole o JSON da coleção Jubart aqui.');let close;close=modal(ct('Importar coleção por texto'),append(el('div','api-collection-form'),el('p','muted',ct('A importação cria uma nova coleção. Nenhuma requisição é executada.')),area),[button(ct('Cancelar'),()=>close()),button(ct('Importar'),async()=>{const c=await call('api.lab.collection.importText',{text:area.value});if(c){close();showApiCollections();toast(ct('Coleção importada.'));}},{cls:'btn primary',ico:'plus'})],true);
}
function showApiCollections(){
 const d=apiLabDraft,collections=state.apiLabCollections||[],body=el('div','api-collection-library');let close;
 const refresh=()=>{close();showApiCollections();};
 body.append(append(el('div','api-collection-toolbar'),el('span','muted',collections.length+' '+ct('coleção(ões)')),button(ct('Importar JSON'),async()=>{if(await call('api.lab.collection.import')){refresh();toast(ct('Coleção importada.'));}},{ico:'folder'}),button(ct('Colar JSON'),()=>{close();importApiCollectionText();},{ico:'copy'})));
 for(const c of collections){
  const head=append(el('div','api-collection-head'),append(el('div','api-collection-title'),icon('folder'),el('strong','truncate',c.name),badge(c.requests.length)),append(el('div','api-collection-actions'),iconButton('copy',ct('Copiar coleção JSON'),async()=>{await copy(await call('api.lab.collection.copy',{id:c.id}));}),iconButton('down',ct('Exportar coleção de API'),async()=>{if(await call('api.lab.collection.export',{id:c.id}))toast(ct('Coleção exportada.'));}),iconButton('trash',ct('Remover coleção'),async()=>{if(await call('api.lab.collection.remove',{id:c.id})){if(d.savedCollectionId===c.id){d.savedCollectionId='';d.savedRequestId='';}refresh();render();}})));
  const list=el('div','api-collection-requests');
  for(const req of c.requests){const open=button('',()=>{close();apiLoadSaved(c,req);},{cls:'api-saved-open',title:req.url});append(open,badge(req.method,'api-method-badge'),append(el('span','api-saved-title'),el('strong','truncate',req.name),el('small','muted truncate',req.url)),icon('chevron'));list.append(append(el('div','api-saved-row'),open,iconButton('trash',ct('Remover teste'),async()=>{if(await call('api.lab.collection.removeRequest',{collectionId:c.id,requestId:req.id})){if(d.savedRequestId===req.id){d.savedRequestId='';}refresh();render();}})));}
  body.append(append(el('section','api-collection-group'),head,list));
 }
 if(!collections.length)body.append(el('div','empty-card',ct('Salve a requisição atual ou importe uma coleção JSON.')));
 body.append(el('p','muted',ct('Compartilhe somente com pessoas autorizadas. Valores de ambientes, credenciais protegidas, respostas e arquivos anexados não são exportados. Revise o conteúdo antes de compartilhar.')));
 close=modal(ct('Coleções de API'),body,[button(ct('Fechar'),()=>close()),button(ct('Salvar requisição atual'),()=>{close();saveApiTest();},{cls:'btn primary',ico:'save',disabled:d.busy})],true);
}
async function sendApiLab(){const d=apiLabDraft;if(d.busy)return;const payload={method:d.method,url:d.url,environmentId:d.environmentId,params:d.params.map(({name,value,enabled})=>({name,value,enabled})),headers:d.headers.filter(r=>r.enabled!==false&&r.name.trim()).map(r=>[r.name,r.value]),bodyType:d.bodyType,body:d.body,form:(d.forms[d.bodyType]||[]).map(r=>({name:r.name,value:r.value,enabled:r.enabled,type:r.type,fileId:r.file?.id}))};d.busy=true;d.error='';d.result=null;render();try{d.result=await call('api.lab.request',payload);}catch(e){d.error=e.message;}finally{d.busy=false;render();}}
function apiLabPage(){
 const d=apiLabDraft,envs=state.apiLabEnvironments||[],p=pageWrap('HTTP · API',ct('Teste de APIs'),ct('Envie requisições HTTP e inspecione o resultado sem sair do estúdio.'));p.classList.add('api-workbench');
 const saved=(state.apiLabCollections||[]).find(c=>c.id===d.savedCollectionId)?.requests.find(r=>r.id===d.savedRequestId);
 p.querySelector('.page-heading')?.append(append(el('div','button-row'),button(ct('Nova requisição'),()=>apiNewRequest(d.savedCollectionId),{ico:'plus',disabled:d.busy}),button(ct('Coleções'),showApiCollections,{ico:'folder',disabled:d.busy}),button(ct(saved?'Salvar alterações':'Salvar teste'),saveApiTest,{cls:'btn primary',ico:'save',disabled:d.busy})));
 if(!envs.some(e=>e.id===d.environmentId))d.environmentId='';
 const method=select(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].map(value=>({value,label:value})),d.method,v=>{d.method=v;render();}),url=input(d.url,'{{BASE_URL}}/api/recurso');
 method.classList.add('api-method');method.dataset.method=d.method;url.classList.add('api-url');url.addEventListener('input',()=>d.url=url.value);url.addEventListener('keydown',action(async e=>{if(e.key==='Enter'){e.preventDefault();await sendApiLab();}}));
 const environment=select([{value:'',label:ct('Sem ambiente')},...envs.map(e=>({value:e.id,label:e.name}))],d.environmentId,v=>{d.environmentId=v;render();});environment.title=ct('Ambiente da requisição');
 method.disabled=url.disabled=environment.disabled=d.busy;
 const envBar=append(el('div','api-env-toolbar'),icon('layers'),el('span','muted',ct('Ambiente')),environment,iconButton('plus',ct('Novo ambiente de API'),()=>showApiEnvironment(),d.busy),iconButton('settings',ct('Editar ambiente de API'),()=>showApiEnvironment(d.environmentId),d.busy||!d.environmentId));
 const reset=()=>{for(const rows of Object.values(d.forms))for(const row of rows)apiReleaseFile(row);Object.assign(d,{url:'',params:[],headers:[apiRow('Accept','application/json')],bodyType:'none',body:'',forms:{urlencoded:[],multipart:[]},result:null,error:'',savedCollectionId:'',savedRequestId:''});render();};
 const requestBar=append(el('section','card api-request-top'),append(el('div','api-request-topline'),append(el('div','api-request-label'),icon('terminal'),append(el('div','api-request-name'),el('strong','',saved?saved.name:ct('Requisição HTTP')),d.savedCollectionId?el('small','muted truncate',(state.apiLabCollections||[]).find(c=>c.id===d.savedCollectionId)?.name||''):null)),envBar),append(el('div','api-lab-request'),method,url,button(ct(d.busy?'Enviando…':'Enviar'),sendApiLab,{cls:'btn primary api-send',ico:'arrow',disabled:d.busy}),iconButton('trash',ct('Limpar requisição'),reset,d.busy)),el('small','muted',ct('Use {{variável}} na URL, nos parâmetros, cabeçalhos e corpo.')));
 const tabs=el('div','api-lab-tabs');for(const [key,label,n] of [['params','Parâmetros',d.params.filter(r=>r.enabled!==false&&r.name).length],['headers','Cabeçalhos',d.headers.filter(r=>r.enabled!==false&&r.name).length],['body','Corpo',d.bodyType==='none'?0:1]])tabs.append(button(ct(label)+(n?' · '+n:''),()=>{d.tab=key;render();},{cls:'integration-tab'+(d.tab===key?' active':''),disabled:d.busy}));
 let form;
 if(d.tab==='params')form=append(el('div','api-tab-content'),el('p','muted',ct('Parâmetros de consulta adicionados à URL, com codificação automática.')),apiRows(d.params,{disabled:d.busy,emptyLabel:'Nenhum parâmetro de consulta.'}));
 else if(d.tab==='headers')form=append(el('div','api-tab-content'),apiRows(d.headers,{disabled:d.busy,emptyLabel:'Nenhum cabeçalho personalizado.'}),el('small','muted',ct('Use referências de variáveis protegidas para tokens e credenciais.')));
 else{
  const buttons=el('div','api-body-types');for(const [value,label] of [['none','Sem corpo'],['json','JSON'],['text','Texto'],['urlencoded','Form URL encoded'],['multipart','Multipart / form-data']])buttons.append(button(ct(label),()=>{d.bodyType=value;render();},{cls:'api-body-type'+(d.bodyType===value?' selected':''),disabled:d.busy}));
  let editor;if(d.bodyType==='none')editor=el('div','api-field-empty muted',ct('Esta requisição não possui corpo.'));
  else if(['json','text'].includes(d.bodyType)){const body=el('textarea','api-lab-input');body.value=d.body;body.rows=12;body.spellcheck=false;body.disabled=d.busy;body.placeholder=d.bodyType==='json'?'{\n  "name": "exemplo"\n}':ct('Texto da requisição');body.addEventListener('input',()=>d.body=body.value);editor=append(el('div','api-body-editor'),d.bodyType==='json'?append(el('div','api-body-editor-top'),badge('application/json'),button(ct('Formatar JSON'),()=>{try{d.body=JSON.stringify(JSON.parse(body.value),null,2);body.value=d.body;}catch{toast(ct('JSON inválido. Confira os campos e variáveis.'),true);}},{ico:'code',disabled:d.busy})):null,body);}
  else editor=append(el('div','api-tab-content'),apiRows(d.forms[d.bodyType],{kind:d.bodyType==='multipart'?'multipart':'text',disabled:d.busy}),el('small','muted',ct(d.bodyType==='multipart'?'Campos de texto ou arquivo. O Content-Type multipart é definido automaticamente. Limite: 8 MiB por arquivo, 16 MiB no total.':'application/x-www-form-urlencoded · campos de texto codificados automaticamente.')));
  form=append(el('div','api-tab-content'),buttons,['GET','HEAD'].includes(d.method)?el('p','muted',ct('GET e HEAD não enviam corpo.')):null,editor);
 }
 const request=append(el('section','card api-lab-card api-request-details'),tabs,form);
 const response=append(el('section','card api-lab-card api-response-card'),append(el('div','api-response-heading'),el('h3','',ct('Resposta')),d.result?badge(d.result.status+' '+d.result.statusText,d.result.status<400?'good':'bad'):null));
 if(d.busy)response.append(append(el('div','api-lab-loading'),el('span','api-lab-spinner'),el('span','',ct('Aguardando resposta…'))));
 else if(d.error)response.append(el('p','project-notice warn',d.error));
 else if(d.result){const r=d.result;let output=r.body;try{output=JSON.stringify(JSON.parse(output),null,2);}catch{}
  response.append(append(el('div','api-lab-response-meta'),badge(r.durationMs+' ms'),badge((r.bytes/1024).toFixed(1)+' KB'),r.truncated?badge(ct('Resposta truncada'),'warn'):null),append(el('div','api-lab-tabs'),...['body','headers'].map(key=>button(ct(key==='body'?'Corpo':'Cabeçalhos')+(key==='headers'?' · '+r.headers.length:''),()=>{d.responseTab=key;render();},{cls:'integration-tab'+(d.responseTab===key?' active':'')}))),d.responseTab==='headers'?append(el('div','api-response-headers'),...r.headers.map(([k,v])=>append(el('div','api-response-header-row'),el('strong','',k),el('span','',v)))):r.binary?el('p','muted',ct('Resposta binária (prévia textual indisponível).')):append(el('div','api-lab-body'),button(ct('Copiar resposta'),()=>copy(output),{ico:'copy'}),el('pre','',output||'—')));
 }
 else response.append(append(el('div','api-empty-response'),icon('terminal'),el('strong','',ct('Pronto para testar')),el('p','muted',ct('Envie uma requisição para visualizar status, tempo, cabeçalhos e corpo.'))));
 p.append(append(el('div','api-lab-shell'),apiCollectionPanel(),append(el('div','api-editor-workspace'),requestBar,append(el('div','api-lab-grid'),request,response),el('p','muted api-manual-note',ct('Envio manual. Redirecionamentos não são seguidos automaticamente. Nenhuma resposta é executada como código.')))));return p;
}
function remoteEnvironmentCard(p,record,draft,hash){
 const existing=p.location==='ssh'?p:p.remoteExecution,profiles=state.sshProfiles||[],pick=select([{value:'',label:ct('Selecione uma conexão SSH')},...profiles.map(s=>({value:s.id,label:s.name+' · '+s.user+'@'+s.host}))],existing?.sshId||''),directory=input(existing?.directory||'','/var/www/projeto');
 pick.addEventListener('change',()=>{directory.value=profiles.find(s=>s.id===pick.value)?.index||'';});pick.disabled=directory.disabled=p.location==='ssh';
 const configured=record.config.execution==='remote'&&!!existing;
 return append(el('section','card environment-card'),append(el('div','environment-title'),el('h3','spacer',ct('Execução remota · SSH')),configured?badge(ct('Configurado'),'good'):badge(ct('Não configurado'))),el('p','muted',ct('Selecione uma máquina e uma pasta onde o código já esteja disponível. Não é feita sincronização automática de arquivos.')),append(el('div','environment-fields'),field(ct('Conexão SSH'),pick),field(ct('Diretório remoto'),directory)),append(el('div','button-row'),button(ct('Configurar SSH'),()=>openPage('ssh'),{ico:'server'}),p.location!=='ssh'?button(ct('Vincular ambiente remoto'),async()=>{const result=await call('project.environment.bindRemote',{projectId:p.id,sshId:pick.value,directory:directory.value,config:draft,expectedHash:hash});if(result){environmentDrafts.delete(p.id);toast(ct('Ambiente remoto vinculado.'));render();}},{cls:'btn primary',ico:'check',disabled:!profiles.length}):null,p.location!=='ssh'&&existing?button(ct('Desvincular'),async()=>{await call('project.environment.unbindRemote',{projectId:p.id});environmentDrafts.delete(p.id);render();},{ico:'close'}):null,button(ct('Abrir terminal remoto'),async()=>{const s=await call('project.environment.remoteTerminal',{projectId:p.id});if(s){openMode('terminal');selectTerminal(s.id);}},{ico:'terminal',disabled:!configured}),button(ct('Executar build remoto'),()=>call('project.environment.remoteTask',{projectId:p.id,kind:'build'}),{ico:'play',disabled:!configured||state.testRuns?.some(t=>t.projectId===p.id&&t.state==='running')})));
}

// Local runtimes are separate from model families and authenticated native CLIs.
const localModelStatus=new Map(),localModelLoading=new Set();
const localRuntimePresets=()=>state.presets.filter(p=>p.localRuntime===true);
function localProvider(p){try{return !p.kind.endsWith('-native')&&['127.0.0.1','localhost','[::1]'].includes(new URL(p.url).hostname);}catch{return false;}}
async function inspectLocalRuntime(p){if(localModelLoading.has(p.id))return;localModelLoading.add(p.id);render();try{localModelStatus.set(p.id,await call('provider.local.probe',{runtimeId:p.id}));}catch{localModelStatus.set(p.id,{status:'unavailable',models:[]});}finally{localModelLoading.delete(p.id);render();}}
async function connectLocalModel(p,model){
 let saved=state.providers.find(x=>x.kind==='openai'&&x.url===p.url&&x.model===model.id);
 const pid=saved?.id||await call('provider.save',{name:model.id,kind:'openai',url:p.url,model:model.id});
 providerChoice=pid;await call('settings.save',{providerId:pid});toast(ct('Modelo local selecionado para o chat.'));
}
function localRuntimeModels(p){
 const status=localModelStatus.get(p.id),models=status?.models||[],list=el('div','resource-list local-ai-model-list'),search=input('',ct('Buscar modelo…'));let close;
 function fill(){list.replaceChildren();for(const m of models.filter(m=>(m.id+' '+m.family).toLowerCase().includes(search.value.toLowerCase()))){const registered=state.providers.some(x=>x.url===p.url&&x.model===m.id),b=button('',async()=>{await connectLocalModel(p,m);close();openMode('chat');},{cls:'resource-row local-ai-model-option',title:m.id});append(b,icon('spark'),append(el('span','local-ai-model-label'),el('strong','truncate',m.id),m.family?el('small','muted',m.family):null),registered?badge(ct('Cadastrado'),'good'):icon('plus'));list.append(b);}if(!list.children.length)list.append(el('p','muted',ct('Nenhum modelo encontrado.')));}
 search.addEventListener('input',fill);fill();close=modal(ct('Modelos disponíveis · ')+p.name,append(el('div','model-catalog-modal'),el('p','mono muted',p.url),field(ct('Pesquisar'),search),list),[button(ct('Fechar'),()=>close())],true);
}
function localModelsPanel(){
 const runtimes=localRuntimePresets(),configured=state.providers.filter(localProvider),panel=el('div','local-ai-panel'),families=[['Meta','Llama / Code Llama','meta'],['DeepSeek','DeepSeek Coder / R1','deepseek'],['Mistral AI','Mistral / Codestral / Devstral','mistral'],['Qwen','Qwen / Qwen Coder','qwen'],['Google','Gemma / CodeGemma','google'],['Microsoft','Phi','microsoft'],['BigCode','StarCoder','bigcode']];
 panel.append(append(el('div','section-title'),append(el('div'),el('h2','',ct('Motores de IA local')),el('p','muted',ct('Consulte os modelos que estão realmente disponíveis na sua máquina.'))),button(ct(localModelLoading.size?'Verificando…':'Detectar motores locais'),()=>Promise.all(runtimes.map(inspectLocalRuntime)),{cls:'btn primary small',ico:'refresh',disabled:localModelLoading.size>0})));
 const grid=el('div','local-ai-runtimes');
 for(const p of runtimes){
  const entry=localModelStatus.get(p.id),loading=localModelLoading.has(p.id),ready=entry?.status==='available';
  const status=loading?ct('Verificando…'):ready?ct('Endpoint disponível'):entry?.status==='auth'?ct('Autenticação necessária'):entry?ct('Endpoint indisponível'):ct('Não verificado');
  const mark=badge(status,ready?'good':entry?.status==='auth'?'warn':'');if(ready||loading)mark.prepend(el('span','dot pulse'));
  const card=append(el('article','card local-ai-runtime'),append(el('div','native-plugin-top'),brandMark(p.brand,'plugin-brand'),append(el('div','plugin-name'),el('h3','',p.name),el('small','muted',ct('API de inferência local'))),mark),el('p','plugin-desc',p.hint),el('code','local-ai-endpoint',p.url),
   ready?append(el('div','local-ai-observed'),el('strong','',entry.models.length+' '+ct('modelo(s) anunciado(s)')),el('small','muted',entry.models.length?entry.models.slice(0,3).map(m=>m.id).join(' · '):ct('Inicie ou carregue um modelo no motor.'))):el('p','muted',ct('Inicie o servidor local e verifique o catálogo.')),
   append(el('div','button-row'),button(ct('Consultar modelos'),()=>inspectLocalRuntime(p),{ico:'refresh',disabled:loading}),ready&&entry.models.length?button(ct('Selecionar modelo'),()=>localRuntimeModels(p),{cls:'btn primary',ico:'spark'}):null,button(ct('Configurar'),()=>showProvider(null,p),{ico:'settings'})));
  card.dataset.localRuntime=p.id;grid.append(card);
 }
 panel.append(grid,append(el('div','native-info'),icon('shield'),append(el('div'),el('strong','',ct('A inferência pertence ao motor local.')),el('p','',ct('Verificamos apenas os endpoints localhost indicados. Não instalamos motores, não baixamos modelos e não usamos chaves de nuvem automaticamente. O endpoint disponível não comprova qual software está servindo a API. O suporte a imagens depende do modelo.')))));
 panel.append(append(el('div','section-title'),el('h2','',ct('Modelos locais cadastrados')),button(ct('Adicionar servidor compatível'),()=>showProvider(null,{id:'custom',name:ct('Modelo local'),kind:'openai',url:'http://127.0.0.1:8080/v1',model:''}),{ico:'plus'})));
 const saved=el('div','local-ai-saved-list');
 for(const pr of configured)saved.append(append(el('div','local-ai-saved-row'),brandMark(providerBrand(pr),'plugin-brand'),append(el('div','local-ai-model-label'),el('strong','truncate',pr.name),el('small','muted truncate',pr.model||ct('Modelo não selecionado')),el('small','mono muted truncate',pr.url)),button(ct('Usar no chat'),async()=>{providerChoice=pr.id;await call('settings.save',{providerId:pr.id});openMode('chat');},{cls:'btn primary',ico:'chat',disabled:!pr.model}),iconButton('settings',ct('Configurar'),()=>showProvider(pr)),iconButton('trash',ct('Remover provedor'),()=>call('provider.remove',{id:pr.id}))));
 if(!configured.length)saved.append(el('div','empty-card',ct('Selecione um modelo anunciado ou configure um servidor local.')));
 panel.append(saved,append(el('div','section-title'),append(el('div'),el('h2','',ct('Famílias de modelos')),el('p','muted',ct('Exemplos de famílias compatíveis com motores locais. A disponibilidade depende dos modelos instalados e do hardware.')))));
 const familyGrid=el('div','local-ai-families');for(const [vendor,name,brand] of families)familyGrid.append(append(el('div','local-ai-family'),brandMark(brand,'local-ai-family-icon'),append(el('div'),el('strong','',vendor),el('small','muted',name))));
 panel.append(familyGrid);return panel;
}
