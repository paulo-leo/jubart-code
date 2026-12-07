'use strict';
const presetThemePalettes=new Map(JubartThemes.PRESETS.map(p=>[p.id,JubartThemes.build(p.id)]));
let customThemeDraft=null,themePaletteCache=null,themePaletteKey='',themePreviewLive=false;
function currentAppPalette(){
 const live=themePreviewLive&&page==='settings'&&settingsTab==='general'&&customThemeDraft&&JubartThemes.hex(customThemeDraft.background)&&JubartThemes.hex(customThemeDraft.primary);
 const id=live?'custom':state.settings.theme||'ocean',custom=live?customThemeDraft:state.settings.customTheme;
 const key=JSON.stringify([id,custom]);if(key!==themePaletteKey||!themePaletteCache){themePaletteKey=key;themePaletteCache=JubartThemes.build(id,custom);}return themePaletteCache;
}
function applyAppTheme(){if(page!=='settings'||settingsTab!=='general')themePreviewLive=false;JubartThemes.apply(document.documentElement,currentAppPalette());}
function themeMiniature(p,large=false){
 const v=p.vars,preview=el('div','theme-miniature'+(large?' theme-mini-large':''));preview.setAttribute('aria-hidden','true');
 for(const [key,val] of Object.entries({bg:v.bg,side:v.side,surface:v.surface,surface2:v.surface2,text:v.text,muted:v.muted,primary:v.primary,on:v['on-primary'],line:v.line,accent:v.accent,keyword:v['syntax-keyword'],string:v['syntax-string']}))preview.style.setProperty('--preview-'+key,val);
 const miniSide=append(el('div','theme-mini-sidebar'),img('assets/icon.png','theme-preview-logo'),el('i','mini-nav selected'),el('i','mini-nav'),el('i','mini-nav short'),el('i','mini-nav'));
 const miniTop=append(el('div','mini-topbar'),el('i','mini-title'),el('i','mini-control'),el('i','mini-circle'));
 const code=append(el('div','mini-code'),append(el('div','mini-code-row'),el('i','mini-keyword'),el('i','mini-code-text')),append(el('div','mini-code-row'),el('i','mini-code-text'),el('i','mini-string')),append(el('div','mini-code-row'),el('i','mini-keyword'),el('i','mini-code-text short')));
 const miniMain=append(el('div','theme-mini-main'),miniTop,append(el('div','mini-panel'),el('i','mini-line'),code,append(el('div','mini-panel-foot'),el('i','mini-chip'),el('span','mini-action',large?JubartI18n.text('Aplicar'):' '))));
 preview.append(miniSide,miniMain);return preview;
}
async function chooseAppTheme(id){themePreviewLive=false;await call('settings.save',{theme:id});state.settings.theme=id;applyAppTheme();render();}
function themeGalleryCard(preset){
 const p=presetThemePalettes.get(preset.id),active=state.settings.theme===preset.id,b=button('',()=>chooseAppTheme(preset.id),{cls:'theme-card'+(active?' selected':''),title:JubartI18n.text(p.name)+' — '+JubartI18n.text(preset.description)});b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',JubartI18n.text('Tema ')+JubartI18n.text(p.name));
 const title=append(el('div','theme-card-title'),el('strong','truncate',JubartI18n.text(preset.name)),active?append(el('span','theme-selected-check'),icon('check')):null);
 const meta=append(el('div','theme-card-meta'),el('small','truncate',JubartI18n.text(preset.description)),append(el('span','theme-palette-dots'),...['background','primary'].map(key=>{const dot=el('i','theme-color-dot');dot.style.backgroundColor=p[key];return dot;})));
 b.append(themeMiniature(p),title,meta);return b;
}
function customThemePanel(){
 const stored=JubartThemes.normalizeCustom(state.settings.customTheme);customThemeDraft??={...stored};
 const draft=customThemeDraft,box=el('section','theme-custom-box'),live=el('input');box.id='custom-theme-panel';live.type='checkbox';live.checked=themePreviewLive;live.setAttribute('aria-label',JubartI18n.text('Prévia no aplicativo'));
 const preview=el('div','theme-custom-preview'),colors=el('div','theme-custom-colors'),notice=el('p','theme-custom-notice'),fields=new Map();
 const applyBtn=button(JubartI18n.text('Aplicar meu tema'),async()=>{const values=JubartThemes.normalizeCustom(draft,{strict:true});themePreviewLive=false;await call('settings.save',{theme:'custom',customTheme:values});state.settings.customTheme=values;state.settings.theme='custom';customThemeDraft={...values};applyAppTheme();render();toast(JubartI18n.text('Tema personalizado salvo.'));},{cls:'btn primary',ico:'check'});
 function update(){
  const valid=JubartThemes.hex(draft.primary)&&JubartThemes.hex(draft.background);applyBtn.disabled=!valid;live.disabled=!valid;notice.textContent=valid?JubartI18n.text('As cores de textos, cartões e bordas são adaptadas automaticamente para facilitar a leitura.'):JubartI18n.text('Digite as duas cores no formato #RRGGBB.');notice.classList.toggle('danger',!valid);
  if(valid){const pal=JubartThemes.build('custom',draft);preview.replaceChildren(themeMiniature(pal,true),append(el('div','theme-custom-preview-caption'),badge(pal.mode==='light'?JubartI18n.text('Tema claro'):JubartI18n.text('Tema escuro')),el('span','mono',pal.primary.toUpperCase()+' · '+pal.background.toUpperCase())));}
  if(themePreviewLive&&valid)applyAppTheme();else if(themePreviewLive&&!valid){themePreviewLive=false;live.checked=false;applyAppTheme();const label=$('.theme-active-label');if(label)label.textContent=JubartI18n.text(JubartThemes.build(state.settings.theme,state.settings.customTheme).name);}
 }
 function setColors(values){for(const key of ['primary','background']){draft[key]=values[key];const pair=fields.get(key);pair.color.value=values[key];pair.text.value=values[key].toUpperCase();}update();}
 function colorField(key,label,swatches){
  const color=input(draft[key],'','color'),hexInput=input(draft[key].toUpperCase(),'#RRGGBB');color.setAttribute('aria-label',label+JubartI18n.text(' — seletor de cor'));hexInput.setAttribute('aria-label',label+JubartI18n.text(' — código HEX'));hexInput.id='theme-'+key+'-hex';hexInput.maxLength=7;hexInput.spellcheck=false;color.className='theme-color-picker';hexInput.className='theme-hex-input';
  if(!JubartThemes.hex(draft[key]))color.value=stored[key];fields.set(key,{color,text:hexInput});
  color.addEventListener('input',()=>{draft[key]=color.value;hexInput.value=color.value.toUpperCase();update();});
  hexInput.addEventListener('input',()=>{draft[key]=hexInput.value;if(JubartThemes.hex(draft[key]))color.value=draft[key];update();});
  const palette=el('div','theme-suggestions');for(const value of swatches){const b=button('',()=>{draft[key]=value;color.value=value;hexInput.value=value.toUpperCase();update();},{cls:'theme-swatch',title:label+' '+value.toUpperCase()});b.style.setProperty('--swatch',value);palette.append(b);}
  return append(el('div','theme-color-field'),el('label','',label),append(el('div','theme-color-input-row'),color,hexInput),palette);
 }
 colors.append(colorField('primary',JubartI18n.text('Cor primária'),['#5bd4dc','#6c8fff','#b7a2ff','#7bdba6','#f4b86d','#d8648b','#087d91']),colorField('background',JubartI18n.text('Cor de fundo'),['#0f141d','#17191e','#141126','#111f19','#faf6ed','#f4f7fa','#fff2f5']));
 live.addEventListener('change',()=>{themePreviewLive=live.checked;applyAppTheme();const active=$('.theme-active-label');if(active)active.textContent=themePreviewLive?JubartI18n.text('Prévia · Meu tema'):JubartI18n.text(JubartThemes.build(state.settings.theme,state.settings.customTheme).name);});
 const options=append(el('div','theme-custom-options'),append(el('label','theme-live-label'),live,el('span','',JubartI18n.text('Prévia no aplicativo'))),append(el('div','button-row'),button(JubartI18n.text('Usar cores do tema atual'),()=>{const pal=JubartThemes.build(state.settings.theme,state.settings.customTheme);setColors(pal);},{cls:'btn small ghost',ico:'palette'}),button(JubartI18n.text('Restaurar cores padrão'),()=>setColors(JubartThemes.DEFAULT_CUSTOM),{cls:'btn small ghost',ico:'refresh'})));
 box.append(append(el('div','theme-custom-heading'),append(el('div'),el('p','eyebrow',JubartI18n.text('PERSONALIZAÇÃO')),el('h3','',JubartI18n.text('Meu tema'))),state.settings.theme==='custom'?badge(JubartI18n.text('Em uso'),'good'):null),el('p','theme-description',JubartI18n.text('Escolha duas cores para personalizar todo o estúdio. A prévia não altera o tema salvo até você aplicar.')),append(el('div','theme-custom-grid'),append(el('div','theme-custom-fields'),colors,notice,options),preview),append(el('div','theme-custom-footer'),applyBtn));update();return box;
}
function themeSettingsPanel(){
 const box=el('section','card theme-settings-card'),active=JubartThemes.build(state.settings.theme,state.settings.customTheme);
 box.append(append(el('div','theme-settings-heading'),append(el('div'),el('h3','',JubartI18n.text('Aparência')),el('p','theme-description',JubartI18n.text('Escolha um ambiente para trabalhar, do código à conversa.'))),append(el('div','theme-header-actions'),append(el('div','theme-active-badge'),icon('palette'),el('span','theme-active-label',themePreviewLive?JubartI18n.text('Prévia · Meu tema'):active.name)),button(JubartI18n.text('Personalizar'),()=>$('#custom-theme-panel')?.scrollIntoView({behavior:'smooth',block:'start'}),{cls:'btn small ghost',ico:'edit'}))));
 for(const [mode,label,ico] of [['dark',JubartI18n.text('Temas escuros'),'palette'],['light',JubartI18n.text('Temas claros'),'sun']]){const rows=JubartThemes.PRESETS.filter(t=>t.mode===mode),grid=el('div','theme-gallery');for(const p of rows)grid.append(themeGalleryCard(p));box.append(append(el('div','theme-gallery-section'),append(el('div','theme-section-header'),icon(ico),el('h4','',label),el('span','',rows.length+JubartI18n.text(' opções'))),grid));}
 box.append(customThemePanel());return box;
}
function syncTerminalAppearance(widget){if(!widget)return;const p=currentAppPalette(),key=p.id+'|'+p.background+'|'+p.primary;if(widget.themeKey===key)return;widget.themeKey=key;widget.terminal.options.theme=JubartThemes.terminalTheme(p);}
