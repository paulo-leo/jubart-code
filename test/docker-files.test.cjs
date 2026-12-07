'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const core=require('../src/core/docker-studio.cjs'),files=require('../src/core/docker-files.cjs');
const fixture=core.normalize({version:1,networks:[{name:'app-net',internal:true}],volumes:[{name:'cache-data'}],services:[{name:'db',image:'postgres:16-alpine',networks:['app-net'],mounts:[{volume:'cache-data',target:'/var/lib/postgresql/data'}],secrets:['POSTGRES_PASSWORD'],environment:[{name:'APP_MODE',value:'true'}]},{name:'web',build:true,ports:[{host:8080,container:80}],dependsOn:['db'],restart:'no'}]});
test('Arquivos Docker JSON e YAML: round-trip do manifesto sem valores de credenciais',()=>{
 for(const [format,ext] of [['json','.json'],['compose','.yaml']]){const content=files.fileContent(fixture,format);assert.deepEqual(files.parseInfrastructure(content,ext).draft,fixture);}
 assert.match(files.fileContent(fixture,'compose'),/JUBART_DOCKER_SECRET_POSTGRES_PASSWORD/);
});
test('Compose simples com comentários, listas inline, valores entre aspas e volumes vazios',()=>{
 const content="services:\n  web:\n    image: nginx:alpine # comment\n    ports: ['127.0.0.1:8080:80']\n    networks: [app-net]\n    environment: [APP_ENV=production]\nnetworks:\n  app-net: {}\nvolumes:\n  data:\n";
 const result=files.parseInfrastructure(content,'.yml').draft;
 assert.equal(result.services[0].restart,'no');assert.deepEqual(result.services[0].ports,[{host:8080,container:80}]);assert.deepEqual(result.services[0].environment,[{name:'APP_ENV',value:'production'}]);assert.equal(result.volumes[0].name,'data');
});
test('Importação rejeita opções incompatíveis e não resolve fontes externas',()=>{
 const cases=['    privileged: true','    command: [anything]','    ports: ["8080:80"]','    ports: ["0.0.0.0:8080:80"]','    volumes: ["/tmp:/data"]','    environment: {PASSWORD: secret-value}','    environment: {APP_MODE: "${SECRET}"}','    env_file: .env','    network_mode: host','    image: redis:alpine','    build: {context: /tmp}','    deploy: {}','    labels: {}'];
 for(const item of cases)assert.throws(()=>files.parseInfrastructure('services:\n  web:\n    image: nginx:alpine\n'+item+'\n','.yaml'),item);
 for(const source of ['include: [other.yaml]\nservices: {}','services: &anchor {web: {image: nginx:alpine}}','services: {web: {image: !!str nginx:alpine}}','services: {}\n---\nservices: {}','services: {web: {image: nginx:alpine','services: {web: {image: nginx:alpine}, web: {image: nginx:alpine}}'])assert.throws(()=>files.parseInfrastructure(source,'.yaml'),source);
});
test('Arquivos têm limite de tamanho, extensão, UTF-8 e não sobrescrevem originais',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-docker-files-test-'));try{
  const f=path.join(dir,'compose.yaml');await files.exportFile(f,fixture,'compose');assert.deepEqual((await files.readInfrastructure(f)).draft,fixture);await assert.rejects(()=>files.exportFile(f,fixture,'compose'),{code:'EEXIST'});await assert.rejects(()=>files.exportFile(path.join(dir,'test.txt'),fixture,'compose'));await fs.writeFile(path.join(dir,'big.yaml'),'x'.repeat(65537));await assert.rejects(()=>files.readInfrastructure(path.join(dir,'big.yaml')));await fs.writeFile(path.join(dir,'bad.json'),Buffer.from([0xc0,0xaf]));await assert.rejects(()=>files.readInfrastructure(path.join(dir,'bad.json')),/UTF-8/);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
