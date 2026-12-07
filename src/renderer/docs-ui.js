'use strict';
const dt=s=>JubartI18n.text(s),docFold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let docsCatalog=null,docsLoading=false,docsError='',docsSelected='start',docsQuery='';
async function loadDocumentation(){if(docsLoading)return;docsLoading=true;docsError='';try{docsCatalog=await call('documentation.catalog');}catch(e){docsError=e.message;}finally{docsLoading=false;if(page==='docs')render();}}
async function attachDocumentation(doc){
 const t=thread();if(!t||isBusy())return toast(dt('Abra uma conversa disponível.'),true);
 await call('thread.context.documentation',{threadId:t.id,docId:doc.id});projectOpenThread(t.id);toast(dt('Guia adicionado ao contexto da conversa.'));
}
function documentationPage(){
 const p=pageWrap('JUBART CODE · DOCS',dt('Documentação'),dt('Aprenda os conceitos, descubra recursos e consulte os guias do estúdio.'));
 p.classList.add('documentation-page');
 p.append(append(el('section','docs-hero'),append(el('div','docs-whale'),img('assets/whale.svg'),el('span','docs-ring')),append(el('div'),el('div','eyebrow',dt('CENTRAL DE CONHECIMENTO')),el('h2','',dt('Seu guia de navegação pelo Jubart Code.')),el('p','muted',dt('Documentação local, disponível sem IA. Os agentes consultam os guias relacionados à sua pergunta.'))),badge(dt('Offline'),'good')));
 if(!docsCatalog&&!docsLoading&&!docsError)void loadDocumentation();
 if(docsError){p.append(append(el('div','card'),el('p','muted',docsError),button(dt('Tentar novamente'),loadDocumentation,{ico:'refresh'})));return p;}
 if(!docsCatalog){p.append(append(el('div','empty-card'),el('span','dot pulse'),dt('Carregando documentação…')));return p;}
 const search=input(docsQuery,dt('Pesquisar documentação…'));search.id='docs-search';search.setAttribute('aria-label',dt('Pesquisar documentação…'));const list=el('nav','docs-nav'),article=el('article','docs-reader'),count=el('small','muted docs-count');
 const filters=()=>{const terms=docFold(docsQuery).trim().split(/\s+/).filter(Boolean);return docsCatalog.filter(d=>terms.every(t=>docFold([d.title,d.summary,d.group,...d.keywords,d.body].join(' ')).includes(t)));};
 function selectDoc(id){docsSelected=id;populate();const sc=document.querySelector('.page-scroll');if(sc)sc.scrollTop=0;}
 function populate(){
  const rows=filters(),doc=rows.find(d=>d.id===docsSelected)||rows[0];list.replaceChildren();article.replaceChildren();count.textContent=rows.length+' '+dt('guia(s)');
  if(doc)docsSelected=doc.id;
  for(const group of [...new Set(rows.map(d=>d.group))]){const section=append(el('section','docs-nav-group'),el('h3','',dt(group)));for(const d of rows.filter(d=>d.group===group)){const b=button('',()=>selectDoc(d.id),{cls:'docs-nav-item'+(doc?.id===d.id?' selected':''),title:d.title});b.dataset.docId=d.id;b.setAttribute('aria-current',doc?.id===d.id?'true':'false');append(b,icon(d.icon),el('span','',d.title));section.append(b);}list.append(section);}
  if(!doc){article.append(append(el('div','empty-card'),icon('search'),el('strong','',dt('Nenhum guia encontrado.')),el('p','muted',dt('Tente pesquisar outro termo.'))));return;}
  const index=docsCatalog.findIndex(d=>d.id===doc.id),content=markdown(doc.body);content.classList.add('docs-markdown');
  const attach=button(dt('Anexar ao chat'),()=>attachDocumentation(doc),{ico:'attach',cls:'btn primary',disabled:!thread()||isBusy()});attach.title=dt('Compartilhar este guia com o agente na conversa selecionada');
  article.append(append(el('div','docs-reader-toolbar'),badge(dt(doc.group),'accent'),el('span','spacer'),button(dt('Copiar guia'),()=>copy(doc.body),{ico:'copy'}),attach),content,
   append(el('div','docs-page-links'),index>0?button(docsCatalog[index-1].title,()=>{docsQuery='';search.value='';selectDoc(docsCatalog[index-1].id);},{ico:'chevron',title:dt('Guia anterior')}):null,el('span','spacer'),index<docsCatalog.length-1?button(docsCatalog[index+1].title,()=>{docsQuery='';search.value='';selectDoc(docsCatalog[index+1].id);},{ico:'arrow',title:dt('Próximo guia')}):null));
 }
 search.addEventListener('input',()=>{docsQuery=search.value;populate();});populate();
 const rail=append(el('aside','docs-rail'),append(el('div','docs-search-row'),icon('search'),search),append(el('div','docs-index-heading'),el('strong','',dt('Guias')),count),list);
 p.append(append(el('div','docs-layout'),rail,article));return p;
}
