'use strict';
const {id,text,safeName}=require('./security.cjs');
const net=require('node:net');
const APPEARANCE={background:'theme',color:'#19191b',animation:'none',intensity:'balanced',speed:'normal',processing:'halo'};
const ANIMATIONS=['none','ocean','aurora','glow','bubbles','waves','caustics','plankton','sonar'];
const {ROLE_IDS}=require('./specialists.cjs');
const TEMPLATES=[
 {name:'Squad de produto',description:'Arquitetura, implementação e qualidade',roles:['plan','implement','review'],mode:'sequential'},
 {name:'Revisão paralela',description:'Perspectivas independentes de qualidade, testes e documentação',roles:['review','test','docs'],mode:'parallel'},
 {name:'Design & Frontend',description:'Experiência visual e implementação',roles:['design','implement','review'],mode:'sequential'},
 {name:'Diagnóstico e regressão',description:'Investigação de bugs, correção e teste de regressão',roles:['bug','implement','test'],mode:'sequential'},
 {name:'Planejamento técnico',description:'Arquitetura e documentação em paralelo',roles:['plan','docs'],mode:'parallel'},
 {name:'Produto ao código',description:'Requisitos, design, engenharia e qualidade',roles:['product','design','implement','test'],mode:'sequential'},
 {name:'Entrega e produção',description:'Infraestrutura, planejamento de release e observabilidade',roles:['devops','deployment','sre','review'],mode:'sequential'},
 {name:'Equipe de dados',description:'Modelagem, banco de dados, ETL e indicadores',roles:['data','database','etl','analytics'],mode:'sequential'},
 {name:'Revisão defensiva',description:'Segurança, revisão de código e critérios de validação',roles:['security','review','test'],mode:'sequential'},
 {name:'Lançamento e conteúdo',description:'Posicionamento, SEO, experiência e documentação',roles:['marketing','seo','design','docs'],mode:'sequential'}
];
function appearance(raw){return {background:raw?.background==='custom'?'custom':'theme',color:/^#[0-9a-f]{6}$/i.test(raw?.color||'')?raw.color.toLowerCase():APPEARANCE.color,animation:ANIMATIONS.includes(raw?.animation)?raw.animation:'none',intensity:['subtle','balanced','vivid'].includes(raw?.intensity)?raw.intensity:'balanced',speed:['slow','normal','fast'].includes(raw?.speed)?raw.speed:'normal',processing:['halo','ocean','none'].includes(raw?.processing)?raw.processing:'halo'};}
function required(v,max){const s=text(v,max);if(!s)throw Error('Preencha os campos obrigatórios.');return s;}
function skill(raw){return {name:required(raw.name,100),content:required(raw.content,16000)};}
function template(raw){if(!Array.isArray(raw.roles)||raw.roles.length<1||raw.roles.length>4||raw.roles.some(x=>!ROLE_IDS.includes(x)))throw Error('Selecione até quatro papéis de agente.');return {name:required(raw.name,100),description:text(raw.description||'',500),roles:[...raw.roles],mode:raw.mode==='parallel'?'parallel':'sequential'};}
function plugin(raw){if(raw?.format!=='jubart-code-plugin'||raw.version!==1)throw Error('Formato de plugin não reconhecido.');if(!Array.isArray(raw.skills)||raw.skills.length>8||!Array.isArray(raw.templates)||raw.templates.length>8)throw Error('Plugin excede limites.');return {format:'jubart-code-plugin',version:1,name:required(raw.name,100),description:text(raw.description||'',1000),skills:raw.skills.map(skill),templates:raw.templates.map(template)};}
function automation(raw){return {name:required(raw.name,100),prompt:required(raw.prompt,8000),mode:raw.mode==='parallel'?'parallel':'sequential',roles:template({...raw,description:''}).roles};}
function ssh(raw){const host=String(raw.host||'').trim(),user=String(raw.user||'').trim(),port=Number(raw.port||22),index=String(raw.index||'').trim();if(!(net.isIP(host)||/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$/.test(host))||!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/.test(user)||!Number.isInteger(port)||port<1||port>65535)throw Error('Host, usuário ou porta SSH inválidos.');if(index&&(!index.startsWith('/')||index.length>400||/[\x00-\x1f\x7f]/.test(index)))throw Error('Informe um diretório Linux absoluto.');return {name:required(raw.name,100),host,user,port,index};}
function sshArgs(profile,keyPath){const p=ssh(profile),quote=s=>"'"+s.replace(/'/g,"'\\''")+"'";return ['-t','-p',String(p.port),'-l',p.user,...(keyPath?['-i',keyPath]:[]),'--',p.host,...(p.index?['cd -- '+quote(p.index)+' && exec "${SHELL:-/bin/sh}" -l']:[])];}
function upsert(list,raw,normalize){const entry={...normalize(raw),id:raw.id||id(),updatedAt:new Date().toISOString()};const i=list.findIndex(x=>x.id===entry.id);if(raw.id&&i<0)throw Error('Registro não encontrado.');if(i<0){if(list.length>=50)throw Error('Limite de 50 registros.');list.push(entry);}else list[i]=entry;return entry;}
module.exports={APPEARANCE,ANIMATIONS,TEMPLATES,ROLE_IDS,appearance,skill,template,plugin,automation,ssh,sshArgs,upsert};
