'use strict';
// Only bounded, observable lifecycle events. Never persist model reasoning,
// prompts, command arguments, raw provider events, or authentication data.
const {relativeReadFile,hasSecret}=require('./security.cjs');
const PHASES=new Set(['prepare','context_ready','stage_started','resolve_client','launch_client','client_started','session_ready','request_sent','response_connected','turn_started','model_wait','text_received','provider_finished','inspect','inspect_done','read_file','diagnose_local','git_status','apply_files','verify_files','preview_http','validation_prepare','validation_approval','validation_tests','validation_build','validation_dependencies','validation_start','followup','provider_retry','resume_asset','repair_actions','prepare_actions','prepare_files','complete','failed','cancelled']);
function progress(message,phase,now=Date.now(),filePath){
 if(!PHASES.has(phase))return false;
 const a=message.activity||=( {events:[],startedAt:now} );
 let path; if(phase==='read_file'&&typeof filePath==='string'&&filePath.length<=320&&!hasSecret(filePath)){try{if(relativeReadFile(filePath)===filePath)path=filePath;}catch{}}
 if(a.events.at(-1)?.phase===phase&&a.events.at(-1)?.path===path)return false;
 if(phase==='text_received'&&a.firstTextAt===undefined)a.firstTextAt=now;
 if(a.events.length>=32)a.events.splice(1,1);
 a.events.push({phase,at:now,...(path?{path}:{})});a.updatedAt=now;return true;
}
function nativePhase(kind,event){
 if(!event||typeof event!=='object')return null;
 if(kind==='codex-native'){
  if(event.type==='thread.started')return 'session_ready';
  if(event.type==='turn.started')return 'turn_started';
  if(['item.started','item.updated'].includes(event.type)&&event.item?.type==='reasoning')return 'model_wait';
  if(event.type==='turn.completed')return 'provider_finished';
  if(event.type==='turn.failed')return 'failed';
 }else{
  if(event.type==='system'&&event.subtype==='init')return 'session_ready';
  if(event.type==='result')return event.is_error?'failed':'provider_finished';
  if(event.type==='stream_event'){const e=event.event;
   if(e?.type==='message_start')return 'turn_started';
   if(e?.type==='content_block_start'&&e.content_block?.type==='thinking')return 'model_wait';
  }
 }
 return null;
}
function apiPhase(kind,event){
 if(event?.type==='message_start'||event?.type==='response.created'||event?.type==='response.in_progress')return 'turn_started';
 if(event?.type==='content_block_start'&&event.content_block?.type==='thinking')return 'model_wait';
 if(event?.type==='response.completed'||event?.type==='message_stop')return 'provider_finished';
 return null;
}
module.exports={PHASES,progress,nativePhase,apiPhase};
