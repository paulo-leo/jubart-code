'use strict';
/* Shared, deterministic palettes used by the main process and renderer.
   The only user-provided values are validated opaque RGB colours. */
(function(){
const PRESETS=Object.freeze([
 {id:'ocean',name:'Oceano escuro',mode:'dark',background:'#0f141d',primary:'#5bd4dc',description:'Identidade original Jubart'},
 {id:'graphite',name:'Grafite',mode:'dark',background:'#17191e',primary:'#a6c3ff',description:'Neutro e minimalista'},
 {id:'midnight',name:'Meia-noite',mode:'dark',background:'#141126',primary:'#b7a2ff',description:'Violeta profundo'},
 {id:'forest',name:'Floresta',mode:'dark',background:'#111f19',primary:'#7bdba6',description:'Verde natural'},
 {id:'abyss',name:'Abismo',mode:'dark',background:'#081923',primary:'#3ee4ca',description:'Azul e turquesa'},
 {id:'ember',name:'Âmbar',mode:'dark',background:'#211912',primary:'#f4b86d',description:'Tons quentes'},
 {id:'light',name:'Claro',mode:'light',background:'#f4f7fa',primary:'#087d91',description:'Claro original Jubart'},
 {id:'paper',name:'Papel',mode:'light',background:'#faf6ed',primary:'#90653d',description:'Suave e acolhedor'},
 {id:'daylight',name:'Horizonte',mode:'light',background:'#f2f5ff',primary:'#4c65cf',description:'Azul e lavanda'},
 {id:'mint',name:'Menta',mode:'light',background:'#edf8f3',primary:'#187e63',description:'Verde luminoso'},
 {id:'rose',name:'Aurora rosa',mode:'light',background:'#fff2f5',primary:'#b84b77',description:'Rosa delicado'}
].map(Object.freeze));
const DEFAULT_CUSTOM=Object.freeze({background:'#0f141d',primary:'#5bd4dc'});
const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
function normalizeCustom(raw,{strict=false}={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!hex(raw.background)||!hex(raw.primary)||Object.keys(raw).some(k=>!['background','primary'].includes(k))){if(strict)throw Error('Informe as cores primária e de fundo no formato #RRGGBB.');return {...DEFAULT_CUSTOM};}
 return {background:raw.background.toLowerCase(),primary:raw.primary.toLowerCase()};
}
function normalizeTheme(id,{strict=false}={}){if(id==='custom'||PRESETS.some(p=>p.id===id))return id;if(strict)throw Error('Tema desconhecido.');return 'ocean';}
const rgb=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
function mix(a,b,t){const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');}
function luminance(c){const a=rgb(c).map(v=>{const x=v/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4;});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function readable(c,bgs,mode,min=4.5){const target=mode==='light'?'#000000':'#ffffff';for(let i=0;i<=100;i++){const v=mix(c,target,i/100);if(bgs.every(bg=>contrast(v,bg)>=min))return v;}return target;}
function onColor(c){return contrast('#000000',c)>=contrast('#ffffff',c)?'#000000':'#ffffff';}
const BASE={
 ocean:{bg:'#0f141d',side:'#111721',surface:'#141d29',surface2:'#192431',line:'#ffffff12','line-hover':'#ffffff24',text:'#e4edf4',muted:'#8293a6',faint:'#566a7d',accent:'#5bd4dc',accent2:'#6c8fff','accent-bg':'#54c8d516',good:'#7bdca9',warn:'#e5b86d',bad:'#f58d96',shadow:'0 25px 80px #0005','scroll-thumb':'#53667866'},
 light:{bg:'#f4f7fa',side:'#eaf0f5',surface:'#ffffff',surface2:'#e3eaf2',line:'#29415a19','line-hover':'#29415a30',text:'#1e3347',muted:'#526d82',faint:'#7b91a2',accent:'#087d91',accent2:'#385ecc','accent-bg':'#0a8aa219',good:'#167949',warn:'#9a610f',bad:'#b83d48',shadow:'0 25px 80px #34495e20','scroll-thumb':'#8095a96b'}
};
const SYNTAX={
 dark:{keyword:'#c4a1ff',string:'#a6dca1',number:'#eac18a',comment:'#71879b',type:'#79cbd4',function:'#8dbbff',variable:'#d7e5f5',operator:'#94afc8'},
 light:{keyword:'#7844a9',string:'#287b4a',number:'#a25419',comment:'#72869a',type:'#087c87',function:'#2453a1',variable:'#263d56',operator:'#5b728c'}
};
function build(theme,custom){
 const id=normalizeTheme(theme),preset=PRESETS.find(p=>p.id===id),colors=preset||normalizeCustom(custom),bg=colors.background,primary=colors.primary;
 const mode=preset?.mode||(luminance(bg)>=.179?'light':'dark'),light=mode==='light',foreground=light?'#000000':'#ffffff';
 let side,surface,surface2;
 if(light&&luminance(bg)>.65){side=mix(bg,'#000000',.045);surface=mix(bg,'#ffffff',.78);surface2=mix(bg,'#000000',.085);}
 else if(light){side=mix(bg,'#ffffff',.12);surface=mix(bg,'#ffffff',.34);surface2=mix(bg,'#ffffff',.20);}
 else if(luminance(bg)<.095){side=mix(bg,'#ffffff',.025);surface=mix(bg,'#ffffff',.055);surface2=mix(bg,'#ffffff',.095);}
 else {side=mix(bg,'#000000',.07);surface=mix(bg,'#000000',.15);surface2=mix(bg,'#000000',.24);}
 const bgs=[bg,side,surface,surface2],tone=(c,ratio=4.5)=>readable(c,bgs,mode,ratio);
 const rawText=light?'#1e3347':'#e4edf4',text=tone(rawText),accent=tone(primary);
 const vals=BASE[id]?{...BASE[id]}:{bg,side,surface,surface2,line:mix(bg,foreground,.13),'line-hover':mix(bg,foreground,.27),text,muted:tone(mix(text,bg,.38)),faint:tone(mix(text,bg,.56),3),accent,accent2:tone(light?'#4c65cf':'#9bb6ff'),'accent-bg':primary+'20',good:tone(light?'#167949':'#7bdca9'),warn:tone(light?'#93600f':'#e5b86d'),bad:tone(light?'#ad3449':'#f58d96'),shadow:light?'0 18px 65px #00000019':'0 25px 80px #00000066','scroll-thumb':mix(bg,foreground,.30)};
 Object.assign(vals,{primary,'on-primary':onColor(primary),border:vals.line,'terminal-bg':id==='ocean'?'#0e1520':bg,'terminal-text':vals.text});
 for(const [key,color] of Object.entries(SYNTAX[mode]))vals['syntax-'+key]=BASE[id]?color:readable(color,[bg],mode,key==='comment'?3.5:4.5);
 return {id,name:preset?.name||'Meu tema',mode,background:bg,primary,vars:vals};
}
function apply(root,palette){root.dataset.theme=palette.id;root.dataset.colorScheme=palette.mode;root.style.colorScheme=palette.mode;for(const [k,v] of Object.entries(palette.vars))root.style.setProperty('--'+k,v);}
function terminalTheme(p){const v=p.vars,mode=p.mode,bg=v['terminal-bg'],light=mode==='light',r=c=>readable(c,[bg],mode,4.5),ansi=light?['#30363d','#ac3445','#226e38','#855809','#3158a4','#9254a2','#087280','#35465c']:['#8193a6','#ef6b73','#8ed681','#e5c27a','#739be5','#c58def','#6ed4da','#dbe7f2'];const keys=['black','red','green','yellow','blue','magenta','cyan','white'];const out={background:bg,foreground:v['terminal-text'],cursor:v.accent,cursorAccent:onColor(v.accent),selectionBackground:mix(bg,v.accent,.25)};for(let i=0;i<8;i++){out[keys[i]]=r(ansi[i]);out['bright'+keys[i][0].toUpperCase()+keys[i].slice(1)]=r(mix(ansi[i],light?'#000000':'#ffffff',.15));}return out;}
const api={PRESETS,DEFAULT_CUSTOM,hex,normalizeTheme,normalizeCustom,contrast,luminance,mix,build,apply,terminalTheme};
if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.JubartThemes=api;
})();
