'use strict';
const quizModel=globalThis.JubartQuiz;
const quizState={name:'',level:'beginner',topic:'mixed',view:'setup',rankLevel:'all',rankTopic:'all',round:null,saving:false,error:''};
const quizLevels={beginner:['Inicial','Primeiros conceitos e exercícios de lógica.','learning'],intermediate:['Intermediário','Aplique os conceitos a situações práticas.','layers'],advanced:['Avançado','Analise algoritmos, arquitetura e modelos.','spark']};
const quizTopics={algorithms:['Algoritmos','Variáveis, lógica, funções e estruturas.','code'],ai:['Inteligência artificial','Tokens, modelos, agentes e treinamento.','agent'],mixed:['Os dois','Cinco questões de cada conteúdo.','layers']};
function quizAttempts(){return Array.isArray(state.learningQuizAttempts)?state.learningQuizAttempts:[];}
function quizSetView(view){quizState.view=view;render();}
function quizStart(){if(quizState.saving)return;try{quizState.name=quizModel.name(quizState.name);quizStopClock();quizState.round={id:crypto.randomUUID(),name:quizState.name,level:quizState.level,topic:quizState.topic,questions:quizModel.round(quizState.level,quizState.topic),index:0,answers:[],choice:null,checked:false,completed:false,remainingMs:quizModel.ROUND_MS,deadline:performance.now()+quizModel.ROUND_MS,wallDeadline:Date.now()+quizModel.ROUND_MS,elapsedMs:null,expired:false};quizState.error='';quizState.view='play';render();}catch(e){toast(e.message,true);}}
function quizRestart(){if(quizState.saving)return;let close;close=modal(ltx('Reiniciar rodada?'),el('p','muted',ltx('A rodada atual será descartada. O ranking e os resultados anteriores serão mantidos.')), [button(ltx('Cancelar'),()=>close(),{cls:'btn'}),button(ltx('Reiniciar'),()=>{close();const r=quizState.round;if(r)Object.assign(quizState,{name:r.name,level:r.level,topic:r.topic});quizStart();},{cls:'btn primary',ico:'refresh'})]);}
function quizReset(){if(quizState.saving)return;let close;close=modal(ltx('Zerar aprendizado de questões?'),append(el('div','learn-stack'),el('p','',ltx('Todos os participantes, pontuações e tentativas deste ranking local serão apagados.')),el('p','muted',ltx('Os algoritmos salvos e os dados do laboratório de IA não serão afetados. Esta ação não pode ser desfeita.'))),[button(ltx('Cancelar'),()=>close(),{cls:'btn'}),button(ltx('Zerar ranking'),async()=>{if(quizState.saving)return;quizStopClock();await call('learning.quiz.reset');close();Object.assign(quizState,{name:'',level:'beginner',topic:'mixed',view:'setup',rankLevel:'all',rankTopic:'all',round:null,saving:false,error:''});render();toast(ltx('Ranking reiniciado.'));},{cls:'btn danger',ico:'trash'})]);}
// One continuous clock for the entire round, including navigation.
let quizTimer=null;
function quizStopClock(){clearInterval(quizTimer);quizTimer=null;const r=quizState.round;if(r){r.remainingMs=quizRemaining(r);r.deadline=null;r.wallDeadline=null;}}
function quizRemaining(r){if(r.elapsedMs!==null)return Math.max(0,quizModel.ROUND_MS-r.elapsedMs);return Math.max(0,Math.min(quizModel.ROUND_MS,r.deadline==null?r.remainingMs:r.deadline-performance.now(),r.wallDeadline==null?r.remainingMs:r.wallDeadline-Date.now()));}
function quizPaintClock(){const r=quizState.round;if(!r)return;
 const ms=quizRemaining(r),seconds=Math.ceil(ms/1000),timer=document.querySelector('.quiz-clock');
 if(timer){timer.querySelector('strong').textContent=quizModel.formatDuration(seconds*1000);timer.querySelector('.quiz-clock-fill').style.width=(ms/quizModel.ROUND_MS*100)+'%';
 timer.classList.toggle('warning',r.elapsedMs===null&&seconds<=60&&seconds>15);timer.classList.toggle('urgent',seconds<=15&&r.elapsedMs===null||r.expired);timer.classList.toggle('finished',r.elapsedMs!==null&&!r.expired);
 timer.setAttribute('aria-label',ltx('Tempo restante da rodada')+': '+quizModel.formatDuration(seconds*1000));}
 if(r.elapsedMs===null&&ms<=0)quizExpire();
}
function quizSyncClock(){const r=quizState.round;if(!r||r.completed||r.elapsedMs!==null){quizStopClock();if(r)quizPaintClock();return;}
 if(quizTimer===null)quizTimer=setInterval(quizPaintClock,100);
 quizPaintClock();
}
function quizClock(){const clock=append(el('div','quiz-clock'),append(el('div','quiz-clock-label'),icon('clock'),el('small','muted',ltx('Tempo da rodada')),el('strong','','10:00')),append(el('div','quiz-clock-track'),el('div','quiz-clock-fill')));clock.setAttribute('role','timer');return clock;}
function quizExpire(){const r=quizState.round;if(!r||r.elapsedMs!==null)return;
 r.elapsedMs=quizModel.ROUND_MS;r.expired=true;
 for(const q of r.questions.slice(r.answers.length))r.answers.push({id:q.id,choice:null});
 r.index=r.questions.length-1;r.choice=r.answers[r.index].choice;r.checked=true;quizStopClock();quizState.view='play';void quizFinish();
}
// Visual rewards are based on participation, not correctness.
const QUIZ_REVEAL_MS=1800,QUIZ_CONFETTI_COLORS=['var(--accent)','#50c9f2','#a999ff','#ffcf70','#f393bd','#8fe0d1'];
function quizMotionAllowed(){return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;}
function quizConfetti(target,origin,{count=24,large=false}={}){
 if(!target?.isConnected||!origin?.isConnected||!quizMotionAllowed())return;
 const bounds=target.getBoundingClientRect(),source=origin.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
 const layer=el('div','quiz-confetti-layer'+(large?' celebration':''));layer.setAttribute('aria-hidden','true');
 const x=Math.max(0,Math.min(bounds.width,source.left+source.width/2-bounds.left)),y=Math.max(0,Math.min(bounds.height,source.top+source.height/2-bounds.top));
 const spreadX=Math.min(bounds.width*.5,large?440:200),spreadY=large?155:85;
 for(let i=0;i<count;i++){const piece=el('i','quiz-confetti-piece'+(i%3===0?' round':'')),angle=Math.random()*Math.PI*2,range=.35+Math.random()*.65,dx=Math.cos(angle)*spreadX*range,dy=-Math.abs(Math.sin(angle))*spreadY*range,fall=35+Math.random()*(large?160:90);
  piece.style.setProperty('--fx-x',x+'px');piece.style.setProperty('--fx-y',y+'px');piece.style.setProperty('--fx-dx',dx+'px');piece.style.setProperty('--fx-rise',dy+'px');piece.style.setProperty('--fx-fall',fall+'px');piece.style.setProperty('--fx-rotation',(Math.random()*720-360)+'deg');piece.style.setProperty('--fx-size',(4+Math.random()*(large?6:4))+'px');piece.style.setProperty('--fx-color',QUIZ_CONFETTI_COLORS[i%QUIZ_CONFETTI_COLORS.length]);piece.style.setProperty('--fx-duration',((large?850:550)+Math.random()*(large?650:300))+'ms');piece.style.setProperty('--fx-delay',(Math.random()*(large?220:90))+'ms');layer.append(piece);}
 target.append(layer);setTimeout(()=>layer.remove(),large?1900:1100);
}
function quizAnimateScore(r,hero,gauge,heading,details,title){
 const score=r.result.score,number=gauge.querySelector('strong');
 if(r.revealStartedAt==null)r.revealStartedAt=performance.now();
 function finish(){if(!hero.isConnected)return;number.textContent=String(score);gauge.style.setProperty('--quiz-score',score+'%');gauge.classList.remove('revealing');gauge.setAttribute('aria-label',ltx('Pontuação')+': '+score+'/100');heading.textContent=ltx(title);details.forEach(n=>n.hidden=false);hero.dataset.reveal='complete';r.revealed=true;
  if(!r.finalConfettiPlayed){r.finalConfettiPlayed=true;quizConfetti(hero,gauge,{count:72,large:true});hero.classList.add('quiz-celebration-complete');}}
 if(r.revealed||!quizMotionAllowed()){finish();return;}
 if(!r.revealBurstPlayed){r.revealBurstPlayed=true;quizConfetti(hero,gauge,{count:28,large:true});}
 function tick(){if(!hero.isConnected||quizState.round!==r)return;if(!quizMotionAllowed()){finish();return;}const t=Math.max(0,Math.min(1,(performance.now()-r.revealStartedAt)/QUIZ_REVEAL_MS));if(t>=1){finish();return;}const eased=1-Math.pow(1-t,2.4),shown=score>0?Math.min(score-1,Math.floor(score*eased)):0;number.textContent=String(shown);gauge.style.setProperty('--quiz-score',(score*eased)+'%');setTimeout(tick,25);}
 tick();
}
function quizCheck(choice){const r=quizState.round;if(!r||r.checked||r.elapsedMs!==null||!Number.isInteger(choice)||choice<0||choice>3)return;
 const remaining=quizRemaining(r);if(remaining<=0){quizExpire();return;}
 r.choice=choice;r.answers.push({id:r.questions[r.index].id,choice});r.checked=true;
 if(r.answers.length===r.questions.length){r.elapsedMs=Math.min(quizModel.ROUND_MS,Math.ceil(quizModel.ROUND_MS-remaining));quizStopClock();}
 render();quizConfetti(document.querySelector('.quiz-question'),document.querySelector('.quiz-answer.selected'));
}
async function quizNext(){const r=quizState.round;if(!r||!r.checked||quizState.saving)return;
 if(r.answers.length===r.questions.length){await quizFinish();return;}
 if(quizRemaining(r)<=0){quizExpire();return;}r.index++;r.choice=null;r.checked=false;render();
}
async function quizFinish(){const r=quizState.round;if(!r||r.completed||quizState.saving||r.elapsedMs===null||r.answers.length!==r.questions.length)return;quizState.saving=true;quizState.error='';render();
 try{r.result=await call('learning.quiz.record',{id:r.id,name:r.name,level:r.level,topic:r.topic,answers:r.answers,elapsedMs:r.elapsedMs});r.completed=true;quizState.view='result';}catch(e){quizState.error=e.message;}finally{quizState.saving=false;render();}}
function quizMascot(cls=''){return append(el('div','quiz-mascot '+cls),img('assets/whale.svg'));}
function quizMetric(ico,label,value,cls=''){return append(el('div','quiz-metric '+cls),icon(ico),append(el('div'),el('small','muted',ltx(label)),el('strong','',value)));}
function quizChoiceGroup(catalog,selected,change,key){const group=el('div','quiz-config-options');group.setAttribute('role','group');for(const [value,[title,description,ico]] of Object.entries(catalog)){const b=button('',()=>{change(value);render();},{cls:'quiz-config-option'+(selected===value?' selected':''),title:ltx(title)});b.dataset[key]=value;b.setAttribute('aria-pressed',String(selected===value));b.append(append(el('span','quiz-option-icon'),icon(ico)),append(el('span','quiz-config-label'),el('strong','',ltx(title)),el('small','muted',ltx(description))),append(el('span','quiz-radio-mark'),selected===value?icon('check'):null));group.append(b);}return group;}
function quizSetup(){
 const player=input(quizState.name,ltx('Seu nome ou apelido'));player.maxLength=50;player.id='quiz-player';player.autocomplete='off';player.addEventListener('input',()=>quizState.name=player.value);player.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();document.querySelector('.quiz-start-row .primary')?.click();}});
 const config=append(el('section','card quiz-setup'),append(el('div','quiz-section-title'),icon('settings'),el('h3','',ltx('Personalize seu desafio'))),field(ltx('Participante'),player),el('h4','',ltx('Nível de dificuldade')),quizChoiceGroup(quizLevels,quizState.level,v=>quizState.level=v,'quizLevel'),el('h4','',ltx('Conteúdo das perguntas')),quizChoiceGroup(quizTopics,quizState.topic,v=>quizState.topic=v,'quizTopic'),append(el('div','quiz-start-row'),append(el('div','quiz-start-hint'),icon('book'),append(el('div','quiz-start-info'),el('small','muted',ltx('10 questões · 10 minutos · 10 pontos por acerto')),el('small','muted',ltx('O relógio é contínuo. Menor tempo desempata a pontuação.')),el('small','muted',ltx('As respostas são corrigidas somente ao final da rodada.')))),button(ltx('Começar desafio'),()=>{if(quizState.round&&!quizState.round.completed){let close;close=modal(ltx('Reiniciar rodada?'),el('p','muted',ltx('A rodada atual será descartada. O ranking e os resultados anteriores serão mantidos.')),[button(ltx('Cancelar'),()=>close(),{cls:'btn'}),button(ltx('Começar desafio'),()=>{close();quizStart();},{cls:'btn primary',ico:'play'})]);}else quizStart();},{cls:'btn primary',ico:'play'})));
 const recent=quizAttempts().slice().reverse().slice(0,3),stats=append(el('aside','quiz-setup-aside'),quizMetric('layers','Perguntas disponíveis',quizModel.bank.length),quizMetric('check','Rodadas concluídas',quizAttempts().length),append(el('section','card quiz-recent'),el('h3','',ltx('Últimas tentativas')),recent.length?recent.map(a=>append(el('div','quiz-recent-row'),append(el('div'),el('strong','',a.name),el('small','muted',ltx(quizLevels[a.level]?.[0]||'')+' · '+fmt(a.at))),badge(a.score+'/100','good'))):el('p','muted',ltx('Complete um desafio para começar o ranking.')),button(ltx('Ver ranking'),()=>quizSetView('ranking'),{cls:'btn small',ico:'layers'})));
 return append(el('div','quiz-setup-grid'),config,stats);
}
function quizPlay(){
 const r=quizState.round;if(!r)return quizSetup();const q=r.questions[r.index],progress=(r.answers.length/r.questions.length)*100;
 const progressBar=append(el('div','quiz-progress-track'),el('div','quiz-progress-fill'));progressBar.firstChild.style.width=progress+'%';progressBar.setAttribute('role','progressbar');progressBar.setAttribute('aria-label',ltx('Progresso da rodada'));progressBar.setAttribute('aria-valuenow',String(Math.round(progress)));progressBar.setAttribute('aria-valuemin','0');progressBar.setAttribute('aria-valuemax','100');
 const options=el('div','quiz-answer-list');options.setAttribute('role','group');options.setAttribute('aria-label',ltx('Alternativas'));
 for(const [i,choice] of q.order.entries()){const isChosen=r.choice===choice;const b=button('',()=>quizCheck(choice),{cls:'quiz-answer'+(isChosen?' selected':''),disabled:r.checked,title:q.options[choice]});b.dataset.quizAnswer=String(choice);b.setAttribute('aria-pressed',String(isChosen));append(b,el('span','quiz-letter','ABCD'[i]),el('span','quiz-answer-text',q.options[choice]),isChosen?el('span','quiz-choice-dot'):null);options.append(b);}
 const last=r.index===r.questions.length-1,hint=append(el('p','quiz-question-hint muted'),icon('book'),ltx(r.checked?'Resposta registrada. A correção será apresentada ao final.':'Escolha uma alternativa. Veja os acertos e erros ao final da rodada.'));
 hint.setAttribute('role','status');
 return append(el('div','quiz-play'),append(el('div','card quiz-round-status'),append(el('div','quiz-player-info'),quizMascot(),append(el('div'),el('strong','',r.name),el('small','muted',ltx(quizLevels[r.level][0])+' · '+ltx(quizTopics[r.topic][0])))),append(el('div','quiz-progress'),append(el('div','quiz-progress-label'),el('strong','',ltx('Questão')+' '+(r.index+1)+' / '+r.questions.length),el('small','muted',Math.round(progress)+'%')),progressBar),quizMetric('file','Respondidas',r.answers.filter(a=>a.choice!==null).length+'/'+r.questions.length),button('',quizRestart,{cls:'btn small icon-only',ico:'refresh',title:ltx('Reiniciar rodada'),disabled:quizState.saving})),append(el('section','card quiz-question'),append(el('div','quiz-question-caption'),badge(ltx(quizTopics[q.topic][0])),badge(ltx(quizLevels[r.level][0])),el('span','spacer'),quizClock()),el('h2','quiz-prompt',q.prompt),options,hint,quizState.error?el('p','quiz-error',quizState.error):null,append(el('div','quiz-question-actions'),button(ltx('Voltar à configuração'),()=>quizSetView('setup'),{cls:'btn small',ico:'arrow',disabled:quizState.saving}),button(ltx(quizState.saving?'Salvando resultado…':(last?'Ver resultado':'Próxima questão')),quizNext,{cls:'btn primary quiz-next',ico:'arrow',disabled:quizState.saving||!r.checked}))));
}
function quizReviewAnswer(q,choice,label,tone){const letter=choice===null?'—':'ABCD'[q.order.indexOf(choice)],text=choice===null?ltx('Sem resposta (tempo esgotado)'):q.options[choice];
 return append(el('div','quiz-review-answer '+tone),el('small','muted',ltx(label)),append(el('div','quiz-review-option'),el('span','quiz-letter',letter),el('span','quiz-review-text',text)));
}
function quizReviewItem(q,a,index){const ok=a.choice===q.correct,blank=a.choice===null,tone=ok?'correct':blank?'blank':'wrong';
 const row=append(el('article','quiz-review-item '+tone),append(el('div','quiz-review-heading'),el('span','quiz-review-number',String(index+1).padStart(2,'0')),el('h4','',q.prompt),badge(ltx(ok?'Correta':blank?'Sem resposta':'Incorreta'),ok?'good':blank?'warn':'bad')),append(el('div','quiz-review-answer-grid'),quizReviewAnswer(q,a.choice,'Sua resposta',tone),quizReviewAnswer(q,q.correct,'Resposta correta','correct')),append(el('div','quiz-review-explanation'),icon('book'),el('span','',q.explanation)));
 row.dataset.quizReview=String(index);return row;
}
function quizResult(){
 const r=quizState.round;if(!r?.completed)return quizSetup();const {score,correct,total}=r.result,good=score>=70;const title=score===100?'Desafio perfeito!':good?'Excelente trabalho!':'Cada tentativa é aprendizado!';
 const alreadyRevealed=r.revealed||!quizMotionAllowed(),heading=el('h2','quiz-result-title',ltx(alreadyRevealed?title:'Revelando sua pontuação…'));heading.setAttribute('aria-live','polite');
 const gauge=append(el('div','quiz-score-circle'+(alreadyRevealed?'':' revealing')),el('strong','',alreadyRevealed?score:0),el('small','muted','/ 100'));gauge.style.setProperty('--quiz-score',(alreadyRevealed?score:0)+'%');gauge.setAttribute('role','img');gauge.setAttribute('aria-label',ltx(alreadyRevealed?'Pontuação':'Revelando sua pontuação…')+(alreadyRevealed?': '+score+'/100':''));
 const unanswered=r.answers.filter(a=>a.choice===null).length,history=append(el('div','quiz-review'),r.questions.map((q,i)=>quizReviewItem(q,r.answers[i],i)));
 const metrics=append(el('div','quiz-result-metrics quiz-await-reveal'),quizMetric('check','Acertos',correct+'/'+total,'good'),quizMetric('close','Erros',total-correct-unanswered,'bad'),quizMetric('clock','Tempo utilizado',quizModel.formatDuration(r.result.elapsedMs,true)),unanswered?quizMetric('clock','Sem resposta',unanswered):null);
 const actions=append(el('div','button-row quiz-await-reveal'),button(ltx('Jogar novamente'),()=>{Object.assign(quizState,{name:r.name,level:r.level,topic:r.topic});quizStart();},{cls:'btn primary',ico:'refresh'}),button(ltx('Novo desafio'),()=>{quizState.round=null;quizSetView('setup');},{cls:'btn',ico:'plus'}),button(ltx('Ver ranking'),()=>quizSetView('ranking'),{cls:'btn',ico:'layers'}));
 const review=append(el('section','card quiz-review-card quiz-await-reveal'),el('h3','',ltx('Revise suas respostas')),el('p','muted',ltx('Confira o enunciado, a alternativa marcada, a resposta correta e a explicação de cada questão.')),history);
 const receipt=el('small','muted quiz-await-reveal',ltx('Resultado salvo no ranking local.')),expiry=r.expired?el('p','quiz-error quiz-await-reveal',ltx('Tempo da rodada esgotado. Questões não respondidas valem zero.')):null,details=[metrics,actions,review,receipt,...(expiry?[expiry]:[])];details.forEach(n=>n.hidden=!alreadyRevealed);
 const hero=append(el('section','card quiz-result-hero'),quizMascot('celebrate'),el('div','eyebrow','JUBART · LEARNING LAB'),heading,el('p','muted',r.name+' · '+ltx(quizLevels[r.level][0])+' · '+ltx(quizTopics[r.topic][0])),gauge,metrics,expiry,receipt,actions);hero.dataset.reveal=alreadyRevealed?'complete':'running';
 queueMicrotask(()=>{if(hero.isConnected)quizAnimateScore(r,hero,gauge,heading,details,title);});
 return append(el('div','quiz-result'),hero,review);
}
function quizRanking(){
 const attempts=quizAttempts(),rows=quizModel.rank(attempts,quizState.rankLevel,quizState.rankTopic);const levels=[{value:'all',label:ltx('Todos os níveis')},...Object.entries(quizLevels).map(([value,v])=>({value,label:ltx(v[0])}))],topics=[{value:'all',label:ltx('Todos os conteúdos')},...Object.entries(quizTopics).map(([value,v])=>({value,label:ltx(v[0])}))];const ranking=el('div','quiz-rank-list');
 for(const [i,a] of rows.entries())ranking.append(append(el('div','quiz-rank-row'+(i<3?' rank-top rank-'+(i+1):'')),el('span','quiz-rank-position',String(i+1).padStart(2,'0')),el('span','quiz-player-avatar',a.name.split(/\s+/).slice(0,2).map(x=>[...x][0]||'').join('').toUpperCase()),append(el('div','quiz-rank-name'),el('strong','',a.name),el('small','muted',ltx(quizLevels[a.level][0])+' · '+ltx(quizTopics[a.topic][0]))),append(el('div','quiz-rank-count'),el('small','muted',ltx('Tentativas')),el('strong','',a.attempts)),append(el('div','quiz-rank-time'),el('small','muted',ltx('Tempo utilizado')),el('strong','',quizModel.formatDuration(a.elapsedMs,true))),append(el('div','quiz-rank-score'),el('strong','',a.score+'/100'),el('small','muted',ltx('Melhor pontuação')))));
 return append(el('section','card quiz-ranking'),append(el('div','quiz-rank-header'),append(el('div'),el('h3','',ltx('Ranking de aprendizado')),el('p','muted',ltx('Mais acertos primeiro; em caso de empate, vence o menor tempo. Resultados antigos sem tempo ficam atrás dos cronometrados no empate.'))),append(el('div','quiz-rank-filters'),select(levels,quizState.rankLevel,v=>{quizState.rankLevel=v;render();}),select(topics,quizState.rankTopic,v=>{quizState.rankTopic=v;render();}))),rows.length?ranking:append(el('div','quiz-empty'),quizMascot(),el('strong','',ltx('O oceano de desafios está esperando!')),el('small','muted',ltx('Nenhum resultado para os filtros selecionados.'))),append(el('div','quiz-rank-footer'),el('small','muted',ltx('Ranking local · últimas 500 tentativas · sem envio de dados')),button(ltx('Zerar ranking'),quizReset,{cls:'btn small',ico:'trash',disabled:quizState.saving||!attempts.length&&!quizState.round})));
}
function learningQuizPanel(){
 const r=quizState.round,active=r&&!r.completed;const menu=append(el('nav','quiz-nav'),button(ltx('Desafio'),()=>quizSetView(active?'play':r?.completed?'result':'setup'),{cls:'project-tab '+(quizState.view==='setup'||quizState.view==='play'||quizState.view==='result'?'selected':''),ico:'learning'}),button(ltx('Ranking'),()=>quizSetView('ranking'),{cls:'project-tab '+(quizState.view==='ranking'?'selected':''),ico:'layers'}));
 return append(el('div','learn-quiz'),append(el('div','quiz-hero'),quizMascot('swim'),append(el('div','quiz-hero-copy'),el('div','eyebrow','JUBART · QUEST'),el('h2','',ltx('Mergulhe no aprendizado')),el('p','muted',ltx('Teste o que aprendeu, ganhe pontos e evolua no seu ritmo.'))),menu),JubartI18n.locale()!=='pt-BR'?el('small','muted',ltx('Banco de questões em português.')):null,active&&quizState.view==='setup'?append(el('div','quiz-resume'),el('span','',ltx('Você tem uma rodada em andamento. O cronômetro continua contando.')),button(ltx('Continuar rodada'),()=>quizSetView('play'),{cls:'btn small primary',ico:'play'})):null,quizState.view==='ranking'?quizRanking():quizState.view==='play'?quizPlay():quizState.view==='result'?quizResult():quizSetup());
}
