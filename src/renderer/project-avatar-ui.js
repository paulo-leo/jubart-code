'use strict';
// Original monochrome marine marks. Every mark uses currentColor, so a
// project's custom colour applies consistently to small and large avatars.
const PROJECT_MARINE_MARKS={
 whale:['M3 12c3 0 3-3 4-4 0 3 2 4 4 4h4c2 0 3-2 5-2 3 0 4 3 3 6-1 5-10 5-15 2-3-1-5-3-5-6Z','M17 8c0-2-1-3-2-4m3 4c1-3 2-4 4-4m-4 4V2','M20 14h.01'],
 dolphin:['M3 19c3-5 2-10 7-13 4-3 9-2 11 2l3 1-3 2c-1 3-5 4-8 3l-3 5-1-4c-2 3-4 5-6 4Z','M9 7 7 3l6 2M19 8h.01'],
 fish:['M4 12 1 7v10l3-5c4-5 11-7 16-2l2 2-2 2c-5 5-12 3-16-2Z','M9 8 12 4l4 4M17 11h.01M8 10v4'],
 octopus:['M5 12V9a7 7 0 0 1 14 0v3M5 12c0 3-1 4-3 4 0 3 4 4 6 0-1 5 3 6 4 1 1 5 5 4 4-1 2 4 6 3 6 0-2 0-3-1-3-4Z','M9 10h.01M15 10h.01'],
 turtle:['M5 12a7 5 0 1 0 14 0 7 5 0 1 0-14 0Z','M19 10c4-3 6 2 2 4l-2-1M5 11 2 9m5-1L4 4l5 2m6 1 4-3 1 5m-13 8-3 4 5-2m6-2 4 4 1-5','m8 12 2-3h4l2 3-2 3h-4Z'],
 ray:['M12 4c-3 4-7 3-11 2 1 7 6 10 11 12 5-2 10-5 11-12-4 1-8 2-11-2Z','M12 18c-1 2 3 3 4 1m-7-8h.01m6 0h.01'],
 jellyfish:['M3 12a9 9 0 1 1 18 0c-3 3-6-3-9 0s-6-3-9 0Z','M6 14c-3 3 3 5 0 8m6-8c-3 3 3 5 0 8m6-8c-3 3 3 5 0 8'],
 seahorse:['M15 3c3-2 6 1 6 4l2 2-5 2-3-2c-2 2-2 4 0 6 3 3 2 7-2 7-4 0-6-4-3-6 2-1 4 1 2 2','M10 16c-4-4-4-8 1-12l4-1M9 7 5 9l3 2M17 6h.01'],
 starfish:['M12 2 15 8l7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1Z','M12 9v6m-3-3h6'],
 crab:['M5 13c0-4 14-4 14 0 0 7-14 7-14 0Z','M5 12 2 8 1 5l4 2 2-2v5m12 2 3-4 1-3-4 2-2-2v5M6 16l-4 3m7-1-2 4m11-6 4 3m-7-1 2 4M9 12h.01M15 12h.01']
};
function projectAvatar(p,cls=''){
 const config=JubartProjectAvatar.read(p?.avatar),box=el('span','project-avatar'+(cls?' '+cls:''));
 box.dataset.symbol=config.symbol;box.setAttribute('aria-hidden','true');
 if(config.color){box.style.setProperty('--project-avatar-color',config.color);box.style.setProperty('--project-avatar-backing',JubartProjectAvatar.backing(config.color));box.classList.add('custom-project-avatar');}
 if(config.symbol==='initials'){box.append(el('span','project-avatar-initials',JubartProjectAvatar.initials(p?.name)));return box;}
 const svg=document.createElementNS(SVG,'svg');for(const [k,v] of Object.entries({viewBox:'-1 -1 26 26',fill:'none',stroke:'currentColor','stroke-width':'1.5','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 for(const d of PROJECT_MARINE_MARKS[config.symbol]||[]){const path=document.createElementNS(SVG,'path');path.setAttribute('d',d);svg.append(path);}box.append(svg);return box;
}
function projectAvatarDialog(p){
 const tr=JubartI18n.text,draft=JubartProjectAvatar.read(p.avatar),palette=['#56D5DC','#5D9CF5','#A491F2','#D18CF0','#EE91B0','#FFAC6F','#F8D46E','#7BD8A1','#43B8A2','#A8B4C6','#F3F6FA','#29374D'];
 const preview=el('div','project-avatar-preview'),symbols=el('div','project-avatar-symbol-grid'),swatches=el('div','project-avatar-swatches'),hex=input(draft.color||'','#RRGGBB');hex.maxLength=7;hex.spellcheck=false;hex.setAttribute('aria-label',tr('Cor personalizada (HEX)'));const feedback=el('small','project-avatar-feedback');let close;
 const save=button(tr('Salvar'),async()=>{await call('project.avatar',{projectId:p.id,avatar:JubartProjectAvatar.normalize(draft)});close();toast(tr('Avatar do projeto salvo.'));render();},{cls:'btn primary',ico:'save'});
 function repaint(){
  preview.replaceChildren(projectAvatar({...p,avatar:draft},'project-avatar-large'),append(el('div'),el('strong','',p.name),el('small','muted',tr(JubartProjectAvatar.SYMBOLS[draft.symbol]))));
  symbols.replaceChildren();for(const [symbol,label] of Object.entries(JubartProjectAvatar.SYMBOLS)){const b=button('',()=>{draft.symbol=symbol;repaint();},{cls:'project-avatar-option'+(draft.symbol===symbol?' selected':''),title:tr(label)});b.dataset.avatarSymbol=symbol;b.setAttribute('aria-pressed',String(draft.symbol===symbol));append(b,projectAvatar({...p,avatar:{...draft,symbol}}),el('small','',tr(label)));symbols.append(b);}
  for(const b of swatches.querySelectorAll('button')){const selected=(b.dataset.color||null)===draft.color;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));}
 }
 function chooseColor(color){draft.color=color;hex.value=color||'';feedback.textContent='';save.disabled=false;repaint();}
 for(const color of [null,...palette]){const b=button('',()=>chooseColor(color),{cls:'project-avatar-swatch',title:color||tr('Cor do tema')});b.dataset.color=color||'';if(color)b.style.setProperty('--swatch',color);else b.classList.add('theme-avatar-swatch');swatches.append(b);}
 hex.addEventListener('input',()=>{const val=hex.value.trim();if(!val){chooseColor(null);return;}if(/^#[0-9A-Fa-f]{6}$/.test(val)){draft.color=val.toUpperCase();feedback.textContent='';save.disabled=false;repaint();}else{feedback.textContent=tr('Informe uma cor HEX válida (#RRGGBB).');save.disabled=true;}});
 const reset=button(tr('Restaurar padrão'),()=>{draft.symbol='initials';chooseColor(null);},{ico:'refresh'});
 close=modal(tr('Personalizar avatar do projeto'),append(el('div','project-avatar-form'),preview,el('h3','',tr('Escolha um símbolo')),symbols,el('h3','',tr('Cor da identidade')),swatches,append(el('div','project-avatar-custom-color'),field(tr('Cor personalizada (HEX)'),hex),feedback)),[reset,button(tr('Cancelar'),()=>close()),save],true);
 repaint();
}
