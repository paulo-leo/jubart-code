'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {Terminals}=require('../src/core/terminals.cjs');
test('SSH mantém o histórico e informa o tipo e estado ao encerrar a sessão',()=>{
 const events=[],manager=new Terminals(event=>events.push(event)),stream=new EventEmitter();
 stream.stderr=new EventEmitter();stream.write=()=>{};stream.close=()=>stream.emit('close');
 const session=manager.openRemote({profile:{name:'SSH fixture',index:'/tmp'},stream});
 assert.equal(manager.list()[0].kind,'ssh');assert.equal(manager.list()[0].sshVerified,true);assert.equal(manager.list()[0].state,'running');
 stream.emit('data',Buffer.from('Histórico fixture'));stream.emit('close');stream.emit('error',Error('closed'));
 assert.equal(manager.list()[0].state,'closed');assert.equal(manager.read(session.id),'Histórico fixture');
 assert.equal(events.filter(e=>e.state==='closed').length,1);
 assert.throws(()=>manager.write(session.id,'x'),/Entrada de terminal inválida/);
 manager.close(session.id);assert.deepEqual(manager.list(),[]);
});
