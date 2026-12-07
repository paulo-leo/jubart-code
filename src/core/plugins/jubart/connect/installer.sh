#!/bin/sh
# Fixed, non-interactive deployment of the official Jubart sources for a NEW installation.
# Arguments are validated by the extension and rechecked here. No secrets are accepted.
set -eu
MODE=$1
DEST=$2
PROJECT=$3
PORT=$4
SOURCE=$5
RELEASE=$6
REPO='https://github.com/paulo-leo/jubart.git'
case "$MODE" in check|install) ;; *) exit 2;; esac
case "$SOURCE" in hub|github) ;; *) exit 2;; esac
case "$DEST" in '~/'*) DEST=$HOME/${DEST#\~/};; /*) ;; *) exit 2;; esac
case "$DEST" in /|*'/../'*|*'/./'*|*/..|*/.|*'//'*) exit 2;; esac
case "$PROJECT" in ''|*[!a-z0-9_-]*) exit 2;; esac
case "$PORT" in ''|*[!0-9]*) exit 2;; esac
[ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ] || exit 2
if [ "$SOURCE" = github ] && [ "$RELEASE" = main ]; then REF=main; REF_PATH=refs/heads/main; else
 printf '%s\n' "$RELEASE" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' || exit 2
 REF=v$RELEASE; REF_PATH=refs/tags/$REF
fi
export GIT_TERMINAL_PROMPT=0
missing=0
check(){ status=$2; printf 'JUBART_CHECK|%s|%s|%s\n' "$1" "$status" "$3"; [ "$status" != FAIL ] || missing=$((missing+1)); }
step(){ printf 'JUBART_STEP|%s\n' "$1"; }
testing(){ printf 'JUBART_TESTING|%s\n' "$1"; }
preflight(){
  printf 'JUBART_TARGET|%s\n' "$DEST"
  testing sistema
  host_arch=$(uname -m 2>/dev/null || :)
  if [ "$(uname -s 2>/dev/null)" != Linux ]; then check sistema FAIL 'A instalação direta exige Linux.';elif [ "$host_arch" = x86_64 ];then check sistema PASS 'Linux amd64';elif [ "$host_arch" = aarch64 ] || [ "$host_arch" = arm64 ];then
    if [ "$RELEASE" = main ] || printf '%s\n' "$RELEASE" | awk -F. '$1>1 || ($1==1 && $2>=5){ok=1} END{exit !ok}';then check sistema PASS 'Linux arm64 (Jubart 1.5.0+)';else check sistema FAIL 'Linux arm64 exige versão 1.5.0 ou posterior.';fi
  else check sistema FAIL 'Arquitetura não suportada: use Linux amd64 ou arm64.';fi
  testing ferramentas
  absent='';for tool in git docker sh readlink stat mktemp mkfifo id ln mkdir awk grep timeout; do command -v "$tool" >/dev/null 2>&1 || absent="$absent $tool";done
  if [ -z "$absent" ];then check ferramentas PASS 'Dependências do host disponíveis.';else check ferramentas FAIL "Ausentes:$absent";fi
  testing destino
  if [ -e "$DEST" ] || [ -L "$DEST" ];then check destino FAIL 'O diretório de destino já existe. Escolha uma nova pasta.';elif [ -d "$(dirname -- "$DEST")" ] && [ -w "$(dirname -- "$DEST")" ];then check destino PASS 'Novo diretório; pasta-pai gravável.';else check destino FAIL 'A pasta-pai precisa existir e ser gravável pelo usuário.';fi
  testing docker
  if command -v docker >/dev/null 2>&1 && command -v timeout >/dev/null 2>&1;then
    if [ -n "${DOCKER_CONTEXT:-}" ];then docker_endpoint=$(timeout 10 docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || :);else docker_endpoint=${DOCKER_HOST:-$(timeout 10 docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || :)};fi
    case "$docker_endpoint" in unix://*) sock=${docker_endpoint#unix://};; *) sock='';; esac
    if [ -n "$sock" ] && [ -S "$sock" ] && timeout 15 docker info >/dev/null 2>&1;then
      check docker PASS 'Docker Engine local acessível por socket Unix.'
      testing projeto
      existing=$(timeout 10 docker ps -aq --filter "label=com.docker.compose.project=$PROJECT" 2>/dev/null) && vols=$(timeout 10 docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" 2>/dev/null) && nets=$(timeout 10 docker network ls -q --filter "label=com.docker.compose.project=$PROJECT" 2>/dev/null) && { if [ -n "$existing$vols$nets" ];then check projeto FAIL 'Já há containers, volumes ou redes desse projeto Compose.';else check projeto PASS 'Nome do projeto Compose disponível.';fi; } || check projeto FAIL 'Não foi possível verificar os recursos do projeto Docker.'
    else check docker FAIL 'Docker local indisponível ou usuário sem acesso ao daemon.';fi
    testing compose
    if timeout 10 docker compose version >/dev/null 2>&1;then check compose PASS 'Compose do host disponível (a CLI do Jubart também inclui Compose).';else check compose WARN 'Compose do host ausente; o runtime oficial fornece Compose.';fi
    if [ "$SOURCE" = hub ];then
      testing imagens
      if panel_manifest=$(timeout 35 docker manifest inspect "paulo2021/jubart:$RELEASE" 2>/dev/null) && cli_manifest=$(timeout 35 docker manifest inspect "paulo2021/jubart:cli-$RELEASE" 2>/dev/null);then
        if [ "$host_arch" = aarch64 ] || [ "$host_arch" = arm64 ];then
          if printf '%s\n' "$panel_manifest" | grep -Eq '"architecture"[[:space:]]*:[[:space:]]*"arm64"' && printf '%s\n' "$cli_manifest" | grep -Eq '"architecture"[[:space:]]*:[[:space:]]*"arm64"';then check imagens PASS 'Imagens oficiais ARM64 do painel e da CLI confirmadas.';else check imagens FAIL 'Manifestos ARM64 não confirmados para painel e CLI.';fi
        else check imagens PASS 'Manifestos oficiais do painel e da CLI encontrados no registro.';fi
      else check imagens FAIL 'Não foi possível confirmar ambas as imagens no Docker Hub. Confira a versão e o acesso ao registro.';fi
    fi
  else check docker FAIL 'Docker ou timeout indisponível.';fi
  testing porta
  if command -v ss >/dev/null 2>&1;then
    if ports=$(ss -H -ltn 2>/dev/null);then if printf '%s\n' "$ports" | awk -v p="$PORT" '$4 ~ (":" p "$") {f=1} END {exit !f}';then check porta FAIL "Porta $PORT já está em uso.";else check porta PASS "Porta $PORT não está em escuta TCP.";fi;else check porta WARN 'Não foi possível verificar portas; o Docker validará a publicação.';fi
  else check porta WARN 'ss indisponível; o Docker validará a publicação.';fi
  testing github
  if command -v git >/dev/null 2>&1 && command -v timeout >/dev/null 2>&1 && timeout 35 git ls-remote --exit-code "$REPO" "$REF_PATH" >/dev/null 2>&1;then check github PASS "Referência oficial $REF acessível.";else check github FAIL "Não foi possível acessar $REF no GitHub oficial.";fi
  printf 'JUBART_PREFLIGHT|%s\n' "$missing"
}
preflight
[ "$missing" -eq 0 ] || exit 10
[ "$MODE" = install ] || exit 0
# Do not let ambient Compose overrides redirect deployment to another project.
unset COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES JUBART_IMAGE JUBART_CLI_IMAGE JUBART_ROOT JUBART_SOURCE
umask 077
step 'Preparando pasta nova e clonando a referência oficial.'
mkdir -- "$DEST"
git clone --depth 1 --branch "$REF" -- "$REPO" "$DEST"
cd -- "$DEST"
[ -f install.sh ] && [ -f .env.example ] && [ -f compose.yaml ] || { echo 'A referência não contém o instalador esperado.' >&2; exit 11; }
[ ! -e .env ] && [ ! -L .env ] || { echo 'O checkout contém uma configuração existente; instalação interrompida.' >&2; exit 11; }
mkdir -p -- "$DEST/bin"
# Adjust only public example parameters. The official installer generates passwords and vault key.
awk -v project="$PROJECT" -v port="$PORT" 'BEGIN {p=0;q=0;b=0} /^COMPOSE_PROJECT_NAME=/ {print "COMPOSE_PROJECT_NAME=" project;p=1;next} /^PANEL_PORT=/ {print "PANEL_PORT=" port;q=1;next} /^PANEL_BIND_ADDRESS=/ {print "PANEL_BIND_ADDRESS=127.0.0.1";b=1;next} {print} END {if(!p)print "COMPOSE_PROJECT_NAME=" project;if(!q)print "PANEL_PORT=" port;if(!b)print "PANEL_BIND_ADDRESS=127.0.0.1"}' .env.example > .env
chmod 600 .env
if [ "$SOURCE" = hub ];then
  step 'Baixando as imagens versionadas oficiais do painel e da CLI.'
  docker pull "paulo2021/jubart:cli-$RELEASE"
  docker pull "paulo2021/jubart:$RELEASE"
  [ -f config/cli-image ] && [ "$(cat config/cli-image)" = "paulo2021/jubart:cli-$RELEASE" ] || { echo 'A versão da CLI no checkout não corresponde à imagem selecionada.' >&2; exit 11; }
  step 'Preparando a configuração inicial com o instalador oficial.'
  sh ./install.sh --non-interactive --no-start --bin-dir "$DEST/bin"
  [ -f distribution/compose.production.yaml ] || { echo 'Modelo Compose de distribuição ausente.' >&2; exit 11; }
  [ ! -e compose.production.yaml ] || { echo 'Compose de produção já existe; instalação interrompida.' >&2; exit 11; }
  cp distribution/compose.production.yaml compose.production.yaml
  awk -v image="paulo2021/jubart:$RELEASE" 'BEGIN{f=0;i=0} /^COMPOSE_FILE=/ {line=$0;sub(/[[:space:]]+$/, "", line);if (line !~ /compose\.production\.yaml/) {if(line ~ /\047$/){sub(/\047$/, ":compose.production.yaml\047",line)}else if(line ~ /"$/){sub(/"$/, ":compose.production.yaml\"",line)}else line=line ":compose.production.yaml"}print line;f=1;next} /^JUBART_IMAGE=/ {print "JUBART_IMAGE=" image;i=1;next} {print} END {if(!f)exit 12;if(!i)print "JUBART_IMAGE=" image}' .env > .env.jubart-connect.tmp
  mv -- .env.jubart-connect.tmp .env;chmod 600 .env
  step 'Validando Compose e iniciando somente o painel pré-compilado.'
  ./jubart compose --profile '*' config --quiet
  ./jubart compose up -d --no-deps panel
else
  step 'Preparando a configuração e construindo o painel pelo instalador oficial.'
  sh ./install.sh --non-interactive --bin-dir "$DEST/bin"
fi
step 'Aguardando disponibilidade do painel.'
ready=false
n=0
while [ "$n" -lt 60 ];do
  id=$(docker ps -q --filter "label=com.docker.compose.project=$PROJECT" --filter label=com.docker.compose.service=panel | head -n 1)
  if [ -n "$id" ];then
    health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || :)
    if [ "$health" = healthy ];then ready=true;break;fi
    if [ "$health" = running ] && command -v curl >/dev/null 2>&1 && curl --fail --silent --max-time 3 -o /dev/null "http://127.0.0.1:$PORT/";then ready=true;break;fi
  fi
  n=$((n+1));sleep 2
done
[ "$ready" = true ] || { echo 'Painel iniciado ou em tentativa de início; saúde não confirmada. Consulte o Docker e o .env da instalação.' >&2;exit 13; }
printf 'JUBART_SUCCESS|%s|%s\n' "$DEST" "$PORT"
printf 'Painel verificado. Consulte os dados iniciais em .env, no host da instalação.\n'
