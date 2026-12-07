'use strict';
const ACTIONS=Object.freeze({'jubart.update':'update','jubart.rollback':'rollback'});
const VERSION=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const PLAN=/^[a-f0-9]{32}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const READ_TOOLS=['jubart_updates_read','jubart_updates_check'];
const PLAN_TOOLS=['jubart_update_plan','jubart_rollback_plan'];
const EXECUTE_TOOLS=['jubart_update_execute','jubart_rollback_execute'];
const TOOL_NAMES=[...READ_TOOLS,...PLAN_TOOLS,...EXECUTE_TOOLS];
function isMaintenance(action){return Object.hasOwn(ACTIONS,action);}
function toolFor(action,phase){if(!isMaintenance(action)||!['plan','execute'].includes(phase))throw Error('Ação oficial inválida.');return `jubart_${ACTIONS[action]}_${phase}`;}
function fields(operation,execute=false){const action=operation?.action;if(!isMaintenance(action))throw Error('Ação oficial inválida.');const keys=['action',...(action==='jubart.update'?['version']:[]),...(execute?['planId']:[])];if(Object.keys(operation).some(k=>!keys.includes(k)))throw Error('A atualização aceita somente os campos oficiais.');const args={};if(action==='jubart.update'){if(typeof operation.version!=='string'||!VERSION.test(operation.version))throw Error('Informe uma versão explícita X.Y.Z publicada.');args.version=operation.version;}if(execute){if((typeof operation.planId!=='string'||!PLAN.test(operation.planId)))throw Error('planId da prévia revisada obrigatório.');args.planId=operation.planId;}return args;}
function available(tools,action){return ['plan','execute'].every(phase=>tools.some(t=>t.name===toolFor(action,phase)))&&tools.some(t=>t.name==='operation_status');}
function variants(tools){return Object.keys(ACTIONS).filter(action=>available(tools,action)).map(action=>{const schema=tools.find(t=>t.name===toolFor(action,'plan'))?.inputSchema;return {name:action,schema:{...schema,properties:{action:{const:action},...(schema?.properties||{})},required:['action',...(schema?.required||[])]}};});}
function bind(operation,preview,now=Date.now()){fields(operation);if(preview?.executes!==false||preview.canApply!==true||preview.action!==operation.action||(typeof preview.planId!=='string'||!PLAN.test(preview.planId))||!VERSION.test(preview.version||'')||(operation.action==='jubart.update'&&preview.version!==operation.version)||!Number.isFinite(Date.parse(preview.expiresAt))||Date.parse(preview.expiresAt)<=now||Date.parse(preview.expiresAt)>now+16*60000||preview.conflicts?.length)throw Error('Prévia oficial bloqueada, incompatível ou expirada. Confira os conflitos e gere nova prévia.');return {...operation,planId:preview.planId};}
function persistence(operation){return isMaintenance(operation?.action)?{maintenancePayload:{action:operation.action,...fields(operation,true)}}:{};}
function savedPayload(record){if(!isMaintenance(record?.action)||record.maintenancePayload?.action!==record.action||!UUID.test(record.requestId||''))return null;try{return {action:record.action,...fields(record.maintenancePayload,true)};}catch{return null;}}
module.exports={READ_TOOLS,PLAN_TOOLS,EXECUTE_TOOLS,TOOL_NAMES,isMaintenance,toolFor,fields,available,variants,bind,persistence,savedPayload};
