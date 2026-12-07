'use strict';
(function(root){
const LEVELS=['beginner','intermediate','advanced'],TOPICS=['algorithms','ai','mixed'],COUNT=10,MAX_ATTEMPTS=500;
const ROUND_MS=10*60*1000;
function validDuration(ms){return Number.isInteger(ms)&&ms>=0&&ms<=ROUND_MS;}
function formatDuration(ms,precise=false){if(!validDuration(ms))return '—';const seconds=Math.floor(ms/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+(precise?'.'+String(ms%1000).padStart(3,'0'):'');}
const bank=[];
function add(topic,level,rows){rows.forEach(([prompt,correct,a,b,c,explanation],i)=>bank.push(Object.freeze({id:topic+'-'+level+'-'+(i+1),topic,level,prompt,options:Object.freeze([correct,a,b,c]),correct:0,explanation})));}
add('algorithms','beginner',[
 ['O que é um algoritmo?','Uma sequência de passos para resolver um problema','Um tipo de monitor','Uma linguagem específica','Um banco de dados','Algoritmos descrevem passos finitos e organizados; podem ser escritos em diversas linguagens.'],
 ['Qual bloco recebe um valor digitado pelo usuário?','Entrada','Saída','Comentário','Fim','A entrada obtém dados para o algoritmo processar.'],
 ['Qual é o valor de total após total = 4 + 3?','7','43','12','1','A expressão soma os números 4 e 3.'],
 ['Para que serve uma variável?','Armazenar um valor que pode ser utilizado ou alterado','Encerrar sempre o programa','Criar uma rede','Desenhar uma imagem','Uma variável associa um nome a um valor.'],
 ['Qual valor representa uma condição verdadeira?','true','false','null','0, sempre','Um valor booleano representa verdadeiro ou falso.'],
 ['O que faz o bloco Saída?','Apresenta dados ao usuário','Solicita uma senha automaticamente','Cria uma função','Repete uma condição','A saída mostra um resultado calculado ou uma mensagem.'],
 ['Qual operação calcula o resto de uma divisão?','Módulo (%)','Soma (+)','Multiplicação (*)','Igualdade (==)','Por exemplo, 7 % 3 é 1.'],
 ['Se idade = 20, qual é o resultado de idade >= 18?','Verdadeiro','Falso','18','Erro de sintaxe','20 é maior ou igual a 18.'],
 ['Qual forma costuma representar uma decisão em um fluxograma?','Losango','Círculo','Paralelogramo','Retângulo simples','O losango representa uma condição com caminhos alternativos.'],
 ['O que um comentário faz?','Explica o código sem executar instruções','Muda o valor de toda variável','Interrompe o programa','Cria outra entrada','Comentários ajudam pessoas a compreender o código.'],
 ['Qual bloco é adequado para repetir uma ação cinco vezes?','Repetição','Entrada','Comentário','Fim','Um laço evita escrever as mesmas instruções repetidamente.'],
 ['Qual é o resultado de 2 * (3 + 1)?','8','7','9','5','Os parênteses são avaliados antes da multiplicação.']
]);
add('algorithms','intermediate',[
 ['Um for começa em 1 e vai até 5, inclusive. Quantas iterações?','5','4','6','1','Os valores são 1, 2, 3, 4 e 5.'],
 ['Qual a soma de 1 até 4?','10','9','8','16','1 + 2 + 3 + 4 = 10.'],
 ['O que diferencia while de uma repetição com contador fixo?','While depende de uma condição','While nunca termina','While executa apenas uma vez','While não usa variáveis','A condição é avaliada antes de cada iteração.'],
 ['Qual a utilidade de uma função?','Reutilizar uma tarefa com entradas e retorno','Duplicar todo o programa','Eliminar todas as condições','Guardar apenas texto','Funções encapsulam tarefas e favorecem modularização.'],
 ['Se x = 5, qual resultado de x > 2 e x < 4?','Falso','Verdadeiro','5','2','A conjunção exige que ambas as condições sejam verdadeiras.'],
 ['Qual a saída de uma função que retorna a + b, chamada com 3 e 9?','12','39','27','6','Os argumentos são associados aos parâmetros da função.'],
 ['O que o switch facilita?','Escolher entre vários casos de um valor','Aumentar a memória física','Repetir sem condição','Criar um arquivo','Switch compara uma expressão com casos definidos.'],
 ['Qual é o objetivo de um breakpoint?','Pausar a execução em um ponto para inspecionar estado','Apagar o algoritmo','Acelerar sempre o computador','Alterar automaticamente o resultado','Breakpoints permitem observar variáveis e o fluxo.'],
 ['Qual estrutura mantém elementos em ordem, acessíveis por índice?','Lista ou array','Comentário','Booleano isolado','Operador de comparação','Arrays e listas guardam sequências de valores.'],
 ['O que acontece se a condição inicial de um while for falsa?','O corpo não executa','O corpo executa duas vezes','O laço não termina','A condição vira verdadeira','While verifica a condição antes do corpo.'],
 ['Qual o valor de 17 % 5?','2','3','5','12','17 = 3 × 5 + 2.'],
 ['Qual é a vantagem de testar casos de borda?','Verificar limites e situações incomuns','Evitar toda documentação','Garantir que não existe qualquer bug','Substituir o código','Casos de borda revelam erros que exemplos comuns podem esconder.']
]);
add('algorithms','advanced',[
 ['Qual complexidade típica da busca binária em um array ordenado?','O(log n)','O(n²)','O(n!)','O(2ⁿ)','A cada etapa, busca binária descarta aproximadamente metade do intervalo.'],
 ['Dois laços aninhados, cada um com n iterações, têm custo típico de:','O(n²)','O(log n)','O(1)','O(n)','O corpo interno é executado n × n vezes.'],
 ['O que impede uma recursão correta de continuar indefinidamente?','Um caso base alcançável','Um comentário','Um nome maior','Uma saída de texto','O caso base termina a chamada recursiva.'],
 ['Qual estrutura segue a regra LIFO?','Pilha','Fila FIFO','Grafo','Conjunto sem ordem','Last in, first out: o último elemento inserido sai primeiro.'],
 ['Qual estrutura é apropriada para atender pedidos na ordem de chegada?','Fila FIFO','Pilha','Variável booleana','Recursão sem base','First in, first out: o primeiro a entrar é o primeiro atendido.'],
 ['O que é um invariante de laço?','Uma propriedade mantida a cada iteração','Uma condição sempre falsa','Um nome da variável de índice','Um arquivo de teste','Invariantes ajudam a demonstrar a correção de algoritmos.'],
 ['Qual técnica guarda resultados de subproblemas já calculados?','Memoização','Duplicação de código','Formatação de texto','Ordenação aleatória','Memoização evita recalcular os mesmos subproblemas.'],
 ['Qual é a complexidade de percorrer uma lista de n elementos uma vez?','O(n)','O(n²)','O(log n)','O(n!)','O trabalho cresce proporcionalmente à quantidade de elementos.'],
 ['Uma ordenação estável preserva o quê?','A ordem relativa de elementos de chaves iguais','A ordem de todos os elementos sem alterações','A memória livre','A ordem inversa de todas as chaves','Elementos empatados conservam sua ordem anterior.'],
 ['O que caracteriza programação dinâmica?','Dividir em subproblemas sobrepostos e reutilizar soluções','Executar código aleatoriamente','Evitar qualquer memória','Sempre usar apenas um laço','A técnica explora subproblemas sobrepostos e estrutura ótima.'],
 ['O que é short-circuit na avaliação de A e B?','B pode não ser avaliado quando A é falso','B é sempre verdadeiro','A não pode ser booleano','A e B são sempre avaliados duas vezes','Se A for falso, uma conjunção já é falsa.'],
 ['Qual estratégia ajuda a comparar duas implementações de um algoritmo?','Usar os mesmos casos de teste e medir custo e correção','Escolher sempre a mais longa','Comparar apenas nomes','Testar uma única entrada feliz','Compare comportamento, casos extremos e recursos com condições equivalentes.']
]);
add('ai','beginner',[
 ['O que é um token?','Uma unidade de texto representada por um identificador','Sempre uma palavra inteira','Um neurônio físico','Uma senha do modelo','Tokens podem ser palavras, partes de palavras ou outros símbolos.'],
 ['O que são pesos em uma rede neural?','Valores numéricos que influenciam seus cálculos','Arquivos de conversa','Senhas de acesso','Respostas prontas','Pesos são parâmetros ajustados durante treinamento.'],
 ['O que é inferência?','Usar um modelo treinado para gerar uma saída','Treinar sempre do zero','Apagar parâmetros','Alterar o sistema operacional','Na inferência, normalmente os pesos não são modificados.'],
 ['Qual é o propósito do treinamento?','Ajustar parâmetros usando exemplos','Formatar textos apenas','Instalar um navegador','Memorizar todos os comandos literalmente','O aprendizado ajusta parâmetros para reduzir erros.'],
 ['O que é contexto de um modelo de linguagem?','Informações disponíveis na entrada da interação','A quantidade total de RAM do computador','A lista de todos os usuários','A cor do chat','Contexto inclui instruções, mensagens e dados fornecidos.'],
 ['O que significa LLM?','Large Language Model','Local Learning Machine','Linear Logic Module','Language List Memory','É um modelo de linguagem de grande escala.'],
 ['Um modelo pode produzir uma resposta incorreta?','Sim','Nunca','Somente sem internet','Somente em português','Modelos fazem previsões e não verificam automaticamente toda afirmação.'],
 ['O que é um prompt?','Uma entrada com pedido ou instruções','O peso de um neurônio','Um tipo de placa gráfica','Um endereço de servidor','O prompt orienta a resposta do modelo.'],
 ['O que é um agente de IA?','Um sistema que combina modelo, contexto e ferramentas','Um monitor de vídeo','Um token isolado','Uma única variável','O agente coordena tarefas e ferramentas usando o modelo.'],
 ['O que uma Skill oferece?','Instruções e conhecimento reutilizáveis para tarefas','Acesso irrestrito a arquivos','Um novo processador','Uma alteração automática nos pesos','Skills podem orientar o agente sem retreinar o modelo.'],
 ['O que é MCP?','Um protocolo para conectar aplicações a ferramentas e recursos','Um modelo de linguagem','Uma linguagem de programação','Uma placa de vídeo','MCP padroniza a comunicação entre clientes e servidores.'],
 ['Qual a finalidade da perda (loss) no treinamento?','Medir o erro entre previsão e objetivo','Contar apenas arquivos apagados','Mostrar a temperatura da GPU','Aumentar os tokens de contexto','A perda é uma medida usada para orientar o ajuste dos parâmetros.']
]);
add('ai','intermediate',[
 ['O que faz a função softmax?','Transforma escores em uma distribuição de probabilidades','Treina uma GPU','Cria novas palavras no vocabulário','Apaga todos os pesos','As probabilidades resultantes somam 1.'],
 ['O que representa a taxa de aprendizado?','A escala usada nas atualizações dos parâmetros','O número de usuários do chat','A quantidade de tokens lidos por segundo','A capacidade do disco','Uma taxa muito alta pode dificultar a convergência; muito baixa pode tornar o treino lento.'],
 ['O que é RAG?','Recuperação de informações para enriquecer o contexto da geração','Retreinamento completo a cada pergunta','Um formato de imagem','Um tipo de laço de programação','RAG recupera trechos relevantes e os adiciona ao contexto.'],
 ['O que é fine-tuning?','Ajustar um modelo já treinado com dados adicionais','Recuperar documentos sem mudar pesos','Aumentar a janela do navegador','Trocar apenas o prompt','Fine-tuning envolve ajustes de parâmetros, ao contrário de RAG.'],
 ['O que ocorre normalmente ao aumentar a temperatura da amostragem?','A seleção de tokens fica mais variada','O modelo ganha mais parâmetros','A janela de contexto dobra','O treinamento recomeça','Temperatura modifica a distribuição de probabilidades usada na seleção.'],
 ['O que é overfitting?','Aprender excessivamente os exemplos de treinamento e generalizar mal','Ficar sem espaço em disco','Usar uma função matemática','Ter poucos tokens na pergunta','Um modelo pode ter bom desempenho no treino e desempenho ruim em exemplos novos.'],
 ['Para que serve um conjunto de validação?','Avaliar desempenho fora dos exemplos usados para ajustar pesos','Duplicar exatamente o treino','Guardar senhas','Fazer todos os pesos iguais','Validação ajuda a detectar problemas de generalização e comparar configurações.'],
 ['Por que compactar o contexto de uma conversa?','Reduzir tokens preservando informações relevantes','Aumentar a quantidade de parâmetros','Treinar automaticamente o modelo','Eliminar qualquer possibilidade de erro','Resumos podem reduzir custo, mas detalhes importantes podem ser perdidos.'],
 ['O que é uma representação embedding?','Um vetor numérico que representa características de dados','O nome de um arquivo','Um endereço de memória fixa','Uma única resposta em texto','Embeddings permitem representar e comparar informações em espaços vetoriais.'],
 ['Por que GPUs são comuns no treinamento e inferência?','Executam muitas operações numéricas em paralelo','Precisam de menos dados sempre','Dispensam memória','Impedem respostas incorretas','Operações matriciais podem aproveitar o paralelismo das GPUs.'],
 ['Qual diferença entre parâmetros e janela de contexto?','Parâmetros são valores do modelo; contexto é capacidade de entrada','São sempre o mesmo número','Ambos representam apenas usuários','Ambos são apenas nomes de arquivos','O tamanho do modelo e a quantidade de tokens processáveis são dimensões distintas.'],
 ['O que o orquestrador de agentes faz?','Coordena etapas, dependências e resultados','Substitui todos os testes','Treina todos os modelos automaticamente','Garante que toda resposta é verdadeira','Orquestração organiza o trabalho e valida a conclusão.']
]);
add('ai','advanced',[
 ['Um modelo tem 7 bilhões de parâmetros em FP16. Apenas os pesos ocupam aproximadamente:','14 GB','7 MB','2 GB','70 TB','FP16 usa 2 bytes por parâmetro: 7 bilhões × 2 = 14 GB, sem contar outros buffers.'],
 ['Em uma aproximação ideal, pesos de 8 bilhões de parâmetros quantizados em 4 bits ocupam:','4 GB','32 GB','8 TB','0,5 GB','4 bits = meio byte, portanto 8 bilhões × 0,5 byte = 4 GB, sem metadados.'],
 ['O que o KV cache guarda durante a geração autoregressiva?','Representações de chaves e valores da atenção já calculadas','Todos os pesos de treinamento em texto','As senhas do usuário','As respostas corretas de todos os prompts','O cache evita recalcular parte da atenção de tokens anteriores.'],
 ['O que acontece na fase de prefill?','O modelo processa os tokens do contexto inicial','O modelo é treinado do zero','Os pesos são removidos','A resposta final é enviada antes de calcular','Prefill prepara representações do prompt, antes da geração incremental.'],
 ['Qual é a relação entre atenção densa convencional e comprimento n da sequência?','O cálculo da matriz de atenção cresce quadraticamente em n','Não depende do comprimento','Sempre cresce apenas logaritmicamente','É sempre constante','A atenção densa considera pares de posições, embora implementações possam reduzir uso de memória.'],
 ['O gradiente de uma perda fornece informação sobre:','Como a perda varia com os parâmetros','O nome do usuário','O tamanho da tela','A qualidade de todos os dados isoladamente','O gradiente orienta mudanças locais dos parâmetros para otimizar a perda.'],
 ['O que é um modelo Mixture of Experts (MoE)?','Uma arquitetura que ativa subconjuntos de especialistas conforme a entrada','Um grupo de usuários compartilhando chat','Um modelo sem parâmetros','Um banco de dados de respostas fixas','MoE pode ter mais parâmetros totais que parâmetros ativos por token.'],
 ['Por que recuperar documentos em RAG não garante uma resposta correta?','A recuperação pode ser incompleta e a geração pode interpretar mal os trechos','Porque RAG sempre muda pesos','Porque RAG nunca fornece contexto','Porque toda fonte é falsa','É necessário avaliar qualidade, relevância e fidelidade às fontes.'],
 ['O que é perplexidade em modelagem de linguagem?','Uma medida relacionada à surpresa média na previsão de tokens','Quantidade de conexões MCP','Número de GPUs instaladas','Quantidade de agentes em uma fila','Menor perplexidade costuma indicar melhor previsão no conjunto avaliado, mas não garante toda qualidade.'],
 ['O que distingue quantização de fine-tuning?','Quantização reduz precisão numérica; fine-tuning ajusta parâmetros com dados','Os dois exigem sempre treinamento do zero','Quantização aumenta necessariamente a janela de contexto','Fine-tuning apenas reduz o número de bits','São técnicas diferentes, que também podem ser combinadas.'],
 ['Por que a memória necessária à inferência pode exceder a dos pesos?','Há cache de atenção, ativações e buffers de execução','Os pesos sempre dobram após cada pergunta','Toda conversa vira um novo modelo','O sistema nunca libera RAM','Memória depende também do contexto, lote e implementação.'],
 ['Qual é uma boa forma de avaliar um agente que usa ferramentas?','Verificar resultados observáveis, autorização e critérios de sucesso','Medir apenas tamanho da resposta','Aceitar toda afirmação de conclusão','Usar somente a temperatura mais alta','A execução deve ser avaliada por evidências e resultados, não só pela narrativa.']
]);
const lookup=new Map(bank.map(q=>[q.id,q]));
function shuffle(values,rng=Math.random){const arr=[...values];for(let i=arr.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
function name(value){const clean=typeof value==='string'?value.trim().replace(/\s+/g,' '):'';if(!clean||clean.length>50||/[\u0000-\u001f\u007f]/.test(clean))throw Error('Informe um nome de até 50 caracteres.');return clean;}
function settings(level,topic){if(!LEVELS.includes(level)||!TOPICS.includes(topic))throw Error('Nível ou conteúdo inválido.');return {level,topic};}
function round(level,topic,rng=Math.random){settings(level,topic);const choose=(t,n)=>shuffle(bank.filter(q=>q.level===level&&q.topic===t),rng).slice(0,n);const questions=topic==='mixed'?shuffle([...choose('algorithms',COUNT/2),...choose('ai',COUNT/2)],rng):choose(topic,COUNT);return questions.map(q=>({...q,order:shuffle([0,1,2,3],rng)}));}
function grade(raw){const participant=name(raw?.name),{level,topic}=settings(raw?.level,raw?.topic),answers=raw?.answers,elapsedMs=raw?.elapsedMs;if(!validDuration(elapsedMs))throw Error('Tempo de rodada inválido.'); if(!Array.isArray(answers)||answers.length!==COUNT||new Set(answers.map(a=>a?.id)).size!==COUNT)throw Error('Rodada incompleta ou inválida.');let correct=0,alg=0;for(const a of answers){const q=lookup.get(a.id);if(!q||q.level!==level||(topic!=='mixed'&&q.topic!==topic)||(a.choice!==null&&(!Number.isInteger(a.choice)||a.choice<0||a.choice>3)))throw Error('Resposta inválida.');if(a.choice===null&&elapsedMs!==ROUND_MS)throw Error('Questão em branco exige tempo esgotado.');if(q.topic==='algorithms')alg++;if(a.choice===q.correct)correct++;}if(topic==='mixed'&&alg!==COUNT/2)throw Error('Conteúdo misto inválido.');return {name:participant,level,topic,correct,total:COUNT,score:correct*10,elapsedMs};}
function compareResults(a,b){
 const time=v=>validDuration(v.elapsedMs)?v.elapsedMs:Infinity;
 return b.score-a.score||(time(a)-time(b))||String(a.at||'').localeCompare(String(b.at||''))||a.name.localeCompare(b.name,'pt-BR');
}
function rank(attempts,level='all',topic='all'){
 const groups=new Map();for(const a of attempts||[]){if(!a||typeof a.name!=='string'||!LEVELS.includes(a.level)||!TOPICS.includes(a.topic)||!Number.isInteger(a.correct)||a.correct<0||a.correct>COUNT||a.total!==COUNT||a.score!==a.correct*10||(level!=='all'&&a.level!==level)||(topic!=='all'&&a.topic!==topic))continue;
 const key=a.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR'),prior=groups.get(key);if(!prior)groups.set(key,{...a,attempts:1});else{const best=compareResults(a,prior)<0?a:prior;groups.set(key,{...best,attempts:prior.attempts+1});}}
 return [...groups.values()].sort(compareResults);
}
const api={LEVELS,TOPICS,COUNT,MAX_ATTEMPTS,ROUND_MS,formatDuration,bank:Object.freeze(bank),name,round,grade,rank};if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartQuiz=api;
})(globalThis);
