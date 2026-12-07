'use strict';
const dh=s=>JubartI18n.text(s);
let dockerScope='host',dockerHostTab='containers',dockerHostDistro='',dockerHostDistros=null,dockerHostDetecting=false,dockerHostDistroError='',dockerHostResult=null,dockerHostError='',dockerHostLoading=false,dockerHostLive=true,dockerHostQuery='',dockerHostState='all',dockerHostLastAttempt=0,dockerHostHistory=[],dockerHostGeneration=0;
let dockerHostOperation=null,dockerHostLastAction=null;
function dockerScopeTabs(){const nav=el('div','project-tabs docker-scope-tabs');for(const [id,label,ico] of [['host','Motor local','server'],['project','Infraestrutura do projeto','layers'],['files','Arquivos','file']]){const b=button(dh(label),()=>{dockerScope=id;render();},{cls:'project-tab '+(dockerScope===id?'selected':''),ico});b.dataset.dockerScope=id;nav.append(b);}return nav;}
function dockerHostLabel(){return state.desktopPlatform==='win32'?'Windows · WSL2':state.desktopPlatform==='darwin'?'macOS · OrbStack':'Linux · Docker Engine';}
const dockerHostVisible=()=>page==='docker'&&dockerScope==='host';
async function dockerHostDetect(){
 if(dockerHostDetecting||dockerHostOperation)return;dockerHostDetecting=true;dockerHostDistroError='';if(dockerHostVisible())render();
 try{dockerHostDistros=await call('docker.host.distros');if(!dockerHostDistros.some(d=>d.name===dockerHostDistro&&d.running)){dockerHostGeneration++;dockerHostLoading=false;dockerHostDistro='';dockerHostResult=null;dockerHostHistory=[];const list=dockerHostDistros.filter(d=>d.running);if(list.length===1)dockerHostDistro=list[0].name;}
 }catch(e){dockerHostDistroError=e.message;}finally{dockerHostDetecting=false;if(dockerHostVisible())render();}
 if(dockerHostDistro&&dockerHostVisible())void dockerHostRefresh();
}
function dockerHostSelect(distro){if(dockerHostOperation||distro===dockerHostDistro)return;dockerHostLastAction=null;dockerHostGeneration++;dockerHostDistro=distro;dockerHostResult=null;dockerHostError='';dockerHostHistory=[];dockerHostLoading=false;render();if(distro)void dockerHostRefresh();}
async function dockerHostRefresh(){
 if(dockerHostOperation||dockerHostLoading||state.desktopPlatform==='win32'&&!dockerHostDistro)return;
 const gen=dockerHostGeneration;dockerHostLoading=true;dockerHostLastAttempt=Date.now();dockerHostError='';if(dockerHostVisible())render();
 try{const result=await call('docker.host.snapshot',{distro:dockerHostDistro});if(gen!==dockerHostGeneration)return;
  if(dockerHostResult&&dockerHostResult.engineId!==result.engineId)dockerHostHistory=[];
  dockerHostResult=result;if(result.metrics.cpu!==null||result.metrics.memoryBytes!==null){dockerHostHistory.push({at:result.at,...result.metrics});dockerHostHistory=dockerHostHistory.slice(-30);}
 }catch(e){if(gen===dockerHostGeneration)dockerHostError=e.message;}finally{if(gen===dockerHostGeneration){dockerHostLoading=false;if(dockerHostVisible())render();}}
}
setInterval(()=>{if(dockerHostVisible()&&dockerHostLive&&!document.hidden&&!dockerHostLoading&&!dockerHostOperation&&Date.now()-dockerHostLastAttempt>=8000&&(state.desktopPlatform!=='win32'||dockerHostDistro))void dockerHostRefresh();},8000);
function dockerHostEnsure(){if(state.desktopPlatform==='win32'&&!dockerHostDistros&&!dockerHostDetecting&&!dockerHostDistroError)queueMicrotask(()=>{if(dockerHostVisible())void dockerHostDetect();});else if(!dockerHostResult&&!dockerHostLoading&&!dockerHostError&&(state.desktopPlatform!=='win32'||dockerHostDistro))queueMicrotask(()=>{if(dockerHostVisible())void dockerHostRefresh();});}
function dhBytes(v){if(v===null||v===undefined||!Number.isFinite(v))return '—';const unit=v>=1024**3?'GiB':v>=1024**2?'MiB':'KiB',div=unit==='GiB'?1024**3:unit==='MiB'?1024**2:1024;return (v/div).toLocaleString(JubartI18n.locale(),{maximumFractionDigits:1})+' '+unit;}
function dhPercent(v){return Number.isFinite(v)?v.toLocaleString(JubartI18n.locale(),{maximumFractionDigits:1})+'%':'—';}
function dhState(s){return dh(({running:'Em execução',exited:'Parado',created:'Criado',restarting:'Reiniciando',paused:'Pausado',dead:'Falhou'})[s]||'Desconhecido');}
function dhStatus(c){return append(el('span','docker-host-state state-'+c.state),el('i',''),el('span','',dhState(c.state)));}
function dhHealth(c){const status=String(c.status).toLowerCase();if(status.includes('(unhealthy)'))return badge(dh('Não saudável'),'bad');if(status.includes('(healthy)'))return badge(dh('Saudável'),'good');if(status.includes('(health: starting)'))return badge(dh('Inicializando'),'warn');return el('span','muted','—');}
function dhMessage(key){const r=dockerHostResult;if(!r)return null;if(r.errors?.[key])return el('p','project-notice',dh('Dados indisponíveis.')+' '+r.errors[key]);if(r.truncated?.[key])return el('p','project-notice',dh('Inventário limitado a 500 registros.'));return null;}
function dhMetric(label,value,ico,detail){return append(el('div','docker-host-metric'),append(el('div','docker-host-metric-label'),icon(ico),el('small','',dh(label))),el('strong','',value),el('small','muted',detail||''));}
function dockerHostMetrics(r){
 const total=r?.containers?.length,running=r?.containers?.filter(c=>c.state==='running').length,other=Number.isInteger(total)?total-running:null;
 return append(el('div','docker-host-metric-grid'),dhMetric('Containers',total??'—','server',running===undefined?dh('Aguardando inventário'):running+' '+dh('em execução')),dhMetric('Fora de execução',other??'—','stop',dh('Estados observados')),dhMetric('Imagens',r?.images?.length??'—','layers',dh('Disponíveis no motor')),dhMetric('Redes e volumes',r?.networks&&r?.volumes?r.networks.length+r.volumes.length:'—','folder',dh('Recursos locais')));
}
function dhSpark(values,max){const chart=el('div','docker-host-spark');if(!values.length){chart.append(el('small','muted',dh('Aguardando amostras…')));return chart;}for(const [i,v] of values.entries()){const bar=el('i','');bar.style.height=Number.isFinite(v)?Math.max(2,Math.min(100,v/max*100))+'%':'0%';bar.title=Number.isFinite(v)?String(Math.round(v*10)/10):'—';chart.append(bar);}return chart;}
function dockerHostOverview(r){
 if(!r)return el('div','empty-card',dh('Aguardando dados do motor Docker.'));
 const m=r.metrics,cpuMax=Math.max(100,...dockerHostHistory.map(x=>x.cpu||0)),memoryMax=Math.max(1,r.memoryTotal||0,...dockerHostHistory.map(x=>x.memoryBytes||0));
 const graph=append(el('div','docker-host-charts'),append(el('section','card docker-host-chart'),append(el('div','docker-host-chart-head'),icon('agent'),el('strong','',dh('CPU dos containers')),badge((r.cpuCores??'—')+' vCPU')),el('strong','docker-host-reading',dhPercent(m.cpu)),dhSpark(dockerHostHistory.map(x=>x.cpu),cpuMax),el('small','muted',dh('Soma do CPU observado; pode ultrapassar 100% com múltiplos núcleos.'))),append(el('section','card docker-host-chart'),append(el('div','docker-host-chart-head'),icon('layers'),el('strong','',dh('Memória dos containers')),badge(dhBytes(r.memoryTotal))),el('strong','docker-host-reading',dhBytes(m.memoryBytes)),dhSpark(dockerHostHistory.map(x=>x.memoryBytes),memoryMax),el('small','muted',dh('Amostras do motor Linux, não do sistema operacional nativo.'))));
 return append(el('div','docker-host-overview'),graph,dhMessage('stats'),el('small','muted',m.measured+' / '+(m.running??'—')+' '+dh('containers em execução com métricas disponíveis')+' · '+dh('Amostras parciais não representam utilização total da máquina.')));
}
function dhTable(headers,rows){const grid=el('div','docker-host-table-wrap'),table=el('table','docker-host-table'),head=el('thead'),tr=el('tr');for(const h of headers)tr.append(el('th','',dh(h)));head.append(tr);table.append(head);const body=el('tbody');for(const row of rows){const tr=el('tr');for(const cell of row)tr.append(append(el('td'),cell));body.append(tr);}table.append(body);grid.append(table);return grid;}
function dockerHostDetails(r,c){
 const metrics=r.stats?.find(x=>c.id.startsWith(x.id)),rows=[['Container',c.name],['ID',c.id],['Imagem',c.image],['Projeto',c.project||dh('Containers independentes')],['Serviço',c.service||'—'],['Estado',c.status],['Portas',c.ports||'—'],['CPU',dhPercent(metrics?.cpu)],['Memória',metrics?.memory||'—'],['Tráfego de rede',metrics?.network||'—'],['I/O de bloco',metrics?.block||'—'],['Processos',metrics?.pids||'—']];
 let close;close=modal(dh('Detalhes do container')+' · '+c.name,append(el('div','docker-host-log-content'),el('p','muted',dh('Última coleta')+': '+fmt(r.at)),dhTable(['Campo','Valor'],rows.map(([k,v])=>[el('strong','',dh(k)),el('span','docker-host-wrap',v)])),dhMessage('stats')),[button(dh('Fechar'),()=>close()),button(dh('Logs'),()=>{close();void dockerHostLogs(c);},{ico:'terminal'})],true);
}
async function dockerHostLogs(c){
 let close;close=modal(dh('Logs do container')+' · '+c.name,append(el('div','docker-host-log-content'),el('p','muted',dh('Consultando as últimas 100 linhas…')),el('pre','docker-host-log','…')),[button(dh('Fechar'),()=>close())],true);
 const panel=$('.docker-host-log-content');try{const r=await call('docker.host.logs',{distro:dockerHostDistro,containerId:c.id});if(!panel?.isConnected)return;panel.replaceChildren(el('p','muted',fmt(r.at)+' · '+dh('Logs apenas para visualização local. Não são enviados aos agentes.')),el('pre','docker-host-log',r.output||dh('Nenhuma saída registrada.')),button(dh('Copiar'),()=>copy(r.output),{ico:'copy'}));}catch(e){if(panel?.isConnected)panel.replaceChildren(el('p','project-notice',e.message));}
}
function dhUsage(value,max){const wrap=el('div','docker-host-usage');if(!Number.isFinite(value))return append(wrap,el('span','muted','—'));const track=el('div','docker-host-usage-track'),bar=el('i','');bar.style.width=Math.min(100,Math.max(0,value/max*100))+'%';track.append(bar);return append(wrap,el('span','',dhPercent(value)),track);}
const DH_CONTAINER_ACTIONS={start:['Iniciar','play'],stop:['Parar','stop'],restart:['Reiniciar','refresh'],pause:['Pausar','pause'],unpause:['Retomar','play'],remove:['Remover','trash']};
function dockerHostActionsFor(state){
 return ({running:['stop','restart','pause'],restarting:['stop'],paused:['unpause'],created:['start','remove'],exited:['start','remove'],dead:['remove']})[state]||[];
}
async function dockerHostAction(r,c,action){
 if(dockerHostOperation||dockerHostLoading||dockerHostError||r.engineId!==dockerHostResult?.engineId)return;
 const label=dh(DH_CONTAINER_ACTIONS[action][0]),gen=dockerHostGeneration;
 dockerHostOperation={id:c.id,action,name:c.name,label};dockerHostLastAction=null;if(dockerHostVisible())render();
 try{
  const receipt=await call('docker.host.action',{distro:r.distro||dockerHostDistro,engineId:r.engineId,containerId:c.id,expectedState:c.state,action});
  if(gen!==dockerHostGeneration)return;
  dockerHostLastAction={...receipt,name:c.name,engineId:r.engineId};
  if(receipt.state==='complete')toast(dh('Operação concluída e estado verificado.'));
  else if(receipt.state==='cancelled')toast(dh('Operação cancelada.'));
  else toast(dh(receipt.state==='unknown'?'Resultado não confirmado. Atualize o inventário.':'A operação Docker falhou.'),true);
 }catch(e){
  if(gen===dockerHostGeneration){dockerHostLastAction={name:c.name,action,containerId:c.id,state:'error',output:e.message,at:new Date().toISOString(),engineId:r.engineId};toast(e.message,true);}
 }finally{
  dockerHostOperation=null;if(dockerHostVisible())render();if(gen===dockerHostGeneration&&dockerHostLastAction?.state!=='cancelled')await dockerHostRefresh();
 }
}
function dockerHostActionButtons(r,c){
 const wrap=el('div','docker-host-actions'),disabled=!!dockerHostOperation||dockerHostLoading||!!dockerHostError;
 if(dockerHostOperation?.id===c.id)return append(wrap,append(el('span','docker-host-action-running'),el('span','dot pulse'),dh('Executando…')));
 for(const action of dockerHostActionsFor(c.state)){
  const [label,ico]=DH_CONTAINER_ACTIONS[action],b=iconButton(ico,dh(label)+' · '+c.name,()=>dockerHostAction(r,c,action),disabled);
  b.dataset.dockerAction=action;b.dataset.containerId=c.id;b.classList.add('docker-host-action-btn');if(['stop','remove'].includes(action))b.classList.add('docker-host-action-danger');wrap.append(b);
 }
 wrap.append(button(dh('Logs'),()=>dockerHostLogs(c),{cls:'btn small docker-host-log-button',ico:'terminal',disabled:!!dockerHostOperation}));
 return wrap;
}
function dockerHostActionReceipt(r){
 const x=dockerHostLastAction;if(!x||x.engineId!==r?.engineId)return null;
 const label=dh(DH_CONTAINER_ACTIONS[x.action]?.[0]||'Operação'),status=x.state==='unknown'?dh('Resultado não confirmado'):stateName(x.state);
 const observed=x.observedState==='removed'?dh('Removido'):x.observedState?dhState(x.observedState):'—';
 const detail=()=>{const rows=[['Container',x.name],['Ação',label],['Estado anterior',x.from?dhState(x.from):'—'],['Estado observado',observed],['Resultado',status]],body=append(el('div','docker-host-log-content'),dhTable(['Campo','Valor'],rows.map(([k,v])=>[el('strong','',dh(k)),el('span','',v)])),x.output?el('pre','docker-host-log',x.output):null);let close;close=modal(dh('Resultado da operação'),body,[button(dh('Fechar'),()=>close())],true);};
 return append(el('div','docker-host-action-receipt'),icon(x.state==='complete'?'check':'close'),el('span','spacer truncate',label+' · '+x.name),badge(status,x.state==='unknown'?'warn':stateTone(x.state)),x.observedState?el('small','muted',observed):null,button(dh('Detalhes'),detail,{cls:'btn small ghost',ico:'file'}));
}
function dockerHostContainers(r){
 const panel=el('section','card docker-host-panel'),filter=input(dockerHostQuery,dh('Pesquisar containers…'));filter.id='docker-host-filter';filter.addEventListener('input',()=>{dockerHostQuery=filter.value;redraw();});const filterState=select([{value:'all',label:dh('Todos os estados')},...['running','exited','paused','restarting','created','dead'].map(value=>({value,label:dhState(value)}))],dockerHostState,v=>{dockerHostState=v;redraw();}),list=el('div','docker-host-container-list');
 function redraw(){list.replaceChildren();if(!r?.containers){list.append(dhMessage('containers')||el('div','empty-card',dh('Aguardando inventário.')));return;}const q=filter.value.toLowerCase(),rows=r.containers.filter(c=>(dockerHostState==='all'||c.state===dockerHostState)&&(!q||[c.name,c.image,c.project,c.service].some(x=>String(x).toLowerCase().includes(q))));const groups=new Map();for(const c of rows){const key=c.project||dh('Containers independentes');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c);}for(const [group,items] of groups){const title=append(el('div','docker-host-group'),icon('layers'),el('strong','',group),badge(items.length));const data=items.map(c=>{const s=r.stats?.find(x=>c.id.startsWith(x.id));return [append(el('div','docker-host-name'),button(c.name,()=>dockerHostDetails(r,c),{cls:'docker-host-container-name',title:dh('Detalhes do container')+' · '+c.name}),el('small','mono muted',c.id.slice(0,12))),append(el('div','docker-host-cell-stack'),dhStatus(c),el('small','muted',c.status)),el('span','mono docker-host-wrap',c.image),dhHealth(c),dhUsage(s?.cpu,100*Math.max(1,r.cpuCores||1)),append(el('div','docker-host-cell-stack'),dhUsage(s?.memoryPercent,100),el('small','muted',s?.memory||'—')),el('span','docker-host-wrap',c.ports||'—'),dockerHostActionButtons(r,c)];});list.append(title,dhTable(['Container','Estado','Imagem','Healthcheck','CPU','Memória','Portas','Ações'],data));}if(!rows.length)list.append(el('div','empty-card',dh('Nenhum container encontrado.')));const note=dhMessage('containers');if(note)list.append(note);}
 append(panel,append(el('div','docker-row'),append(el('div','spacer'),el('h3','',dh('Containers do motor')),el('small','muted',dh('Inclui todos os projetos Compose e containers independentes.'))),filter,filterState),dockerHostActionReceipt(r),list);redraw();return panel;
}
function dockerHostResource(r,key){
 const config={images:['Imagens',['Imagem','Tag','ID','Tamanho','Criação'],x=>[x.repository,x.tag,x.id.slice(0,19),x.size,x.created]],networks:['Redes',['Nome','Driver','Escopo','ID'],x=>[x.name,x.driver,x.scope,x.id.slice(0,12)]],volumes:['Volumes',['Nome','Driver','Escopo'],x=>[x.name,x.driver,x.scope]]}[key];
 const [label,headers,values]=config,box=el('section','card docker-host-panel'),rows=r?.[key],search=input(dockerHostQuery,dh('Pesquisar recursos…')),body=el('div','docker-host-resource-list');search.id='docker-host-filter';search.addEventListener('input',()=>{dockerHostQuery=search.value;draw();});
 function draw(){body.replaceChildren();if(rows===null||rows===undefined){body.append(dhMessage(key)||el('div','empty-card',dh('Dados indisponíveis.')));return;}const q=search.value.toLowerCase(),filtered=rows.filter(x=>values(x).some(v=>String(v).toLowerCase().includes(q)));body.append(filtered.length?dhTable(headers,filtered.map(x=>values(x).map(v=>el('span','docker-host-wrap',v||'—')))):el('div','empty-card',dh('Nenhum recurso encontrado.')));const note=dhMessage(key);if(note)body.append(note);}
 box.append(append(el('div','docker-row'),el('h3','spacer',dh(label)),search),body);draw();return box;
}
function dockerHostPage(){
 dockerHostEnsure();const r=dockerHostResult,wrap=pageWrap('JUBART · DOCKER STUDIO',dh('Docker'),dh('Acompanhe o motor local, independentemente do projeto aberto.'));wrap.classList.add('docker-host-page');
 const tabs=el('div','project-tabs docker-host-tabs');for(const [key,label,ico] of [['containers','Containers','server'],['overview','Visão geral','agent'],['images','Imagens','layers'],['networks','Redes','git'],['volumes','Volumes','folder']]){const b=button(dh(label),()=>{dockerHostTab=key;dockerHostQuery='';render();},{cls:'project-tab '+(dockerHostTab===key?'selected':''),ico});b.dataset.hostTab=key;tabs.append(b);}
 const live=el('input');live.type='checkbox';live.checked=dockerHostLive;live.addEventListener('change',()=>{dockerHostLive=live.checked;render();});
 const controls=append(el('div','docker-host-controls'),append(el('label','check-row'),live,dh('Atualização automática')),button(dh('Atualizar'),()=>dockerHostRefresh(),{cls:'btn primary',ico:'refresh',disabled:!!dockerHostOperation||dockerHostLoading||state.desktopPlatform==='win32'&&!dockerHostDistro}));
 const status=dockerHostError?badge(dh(r?'Dados desatualizados':'Motor indisponível'),'warn'):r?(dockerHostLive?append(el('span','docker-host-live'),el('i',''),dh('Motor conectado')):badge(dh('Atualização manual'),'accent')):dockerHostLoading?badge(dh('Consultando motor…'),'accent'):badge(dh('Motor não verificado'));
 const hero=append(el('section','docker-host-hero'),append(el('div','docker-host-identity'),append(el('div','docker-host-orbit'),img('assets/whale.svg')),append(el('div'),el('div','eyebrow','MOTOR DOCKER'),el('h2','',r?.label||dockerHostLabel()),el('p','muted',r?'Docker '+r.engineVersion+' · '+r.architecture:dh('Inventário local somente leitura.')))),append(el('div','docker-host-hero-right'),status,controls,r?el('small','muted',dh('Última coleta')+': '+fmt(r.at)):null));
 if(state.desktopPlatform==='win32'){const pick=select([{value:'',label:dh('Selecione uma distribuição WSL2')},...(dockerHostDistros||[]).map(d=>({value:d.name,label:d.name+' · '+dh(d.running?'Em execução':'Parado')}))],dockerHostDistro,v=>{const item=dockerHostDistros?.find(d=>d.name===v);if(item&&!item.running){dockerHostSelect('');toast(dh('Inicie a distribuição manualmente antes de consultar.'),true);return;}dockerHostSelect(v);});pick.disabled=!!dockerHostOperation;hero.append(append(el('div','docker-host-distro'),pick,button(dh('Detectar WSL2'),dockerHostDetect,{ico:'refresh',disabled:dockerHostDetecting||!!dockerHostOperation}),dockerHostDistroError?el('small','muted',dockerHostDistroError):null));}
 append(wrap,dockerScopeTabs(),tabs,hero,dockerHostError?el('p','project-notice',dockerHostError):null,dockerHostMetrics(r),dockerHostLoading&&!r?append(el('div','docker-working'),el('i',''),dh('Consultando recursos do Docker…')):null,dockerHostTab==='containers'?dockerHostContainers(r):dockerHostTab==='overview'?dockerHostOverview(r):dockerHostResource(r,dockerHostTab),el('small','muted',dh('Gerenciamento individual do motor local. As ações não removem volumes ou imagens. Em execução não garante saúde da aplicação.')));
 return wrap;
}
