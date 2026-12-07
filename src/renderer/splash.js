'use strict';
const messages={
 'pt-BR':{boot:'Preparando a imersão…',workspace:'Carregando preferências e projetos…',tools:'Preparando ferramentas locais…',interface:'Abrindo seu espaço de trabalho…',ready:'Tudo pronto. Bem-vindo a bordo!',tagline:'Da ideia ao código. Da superfície ao profundo.',caption:'Seu universo de desenvolvimento.',progress:'Inicialização'},
 'en-US':{boot:'Preparing to dive…',workspace:'Loading preferences and projects…',tools:'Preparing local tools…',interface:'Opening your workspace…',ready:'All set. Welcome aboard!',tagline:'From idea to code. From the surface to the depths.',caption:'Your development universe.',progress:'Startup'},
 es:{boot:'Preparando la inmersión…',workspace:'Cargando preferencias y proyectos…',tools:'Preparando herramientas locales…',interface:'Abriendo tu espacio de trabajo…',ready:'Todo listo. ¡Bienvenido a bordo!',tagline:'De la idea al código. De la superficie a las profundidades.',caption:'Tu universo de desarrollo.',progress:'Inicio'}
};
const phases=['boot','workspace','tools','interface','ready'];
function renderSplash(state){
 if(!state||!phases.includes(state.phase)||!Number.isFinite(state.progress))return;
 const locale=Object.hasOwn(messages,state.locale)?state.locale:'pt-BR',text=messages[locale],main=document.querySelector('.splash'),progress=document.getElementById('progress');
 document.documentElement.lang=locale;main.dataset.phase=state.phase;document.getElementById('stage-label').textContent=text[state.phase];document.getElementById('tagline').textContent=text.tagline;document.getElementById('caption').textContent=text.caption;document.getElementById('version').textContent=state.version?'v'+state.version:'';
 const value=Math.min(100,Math.max(0,state.progress));progress.setAttribute('aria-valuenow',String(value));progress.setAttribute('aria-label',text.progress);document.getElementById('percent').textContent=value+'%';
}
window.jubartSplash?.onState(renderSplash);
