---
id: "pt-br/deployment/production-readiness"
slug: "/pt-br/docs/deployment/production-readiness"
title: "Prontidão para produção"
description: "Uma lista de verificação prática de aceitação para implantação, observabilidade, controle de acesso e recuperação."
locale: "pt-br"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Prontidão para produção {#production-readiness}

Um processo que inicia é apenas a primeira verificação. Antes de admitir tráfego
de produção, verifique o contrato da aplicação, suas dependências, o artefato
de implantação e o caminho de recuperação.

## Defina o que está pronto {#define-what-is-ready}

| Critério | Evidência a coletar | Referência |
| --- | --- | --- |
| Build | Um artefato reproduzível a partir de um commit e lockfile conhecidos | [Implantação](./index.md) |
| Configuração | Valores obrigatórios validados; segredos fornecidos em tempo de execução | [Configuração](../omnitron/configuration.md) |
| Dados | Migrações concluídas e credenciais da aplicação testadas | [Banco de dados](../titan/modules/database.mdx) |
| Aplicação | Uma chamada RPC real é bem-sucedida com a identidade pretendida | [Netron](../titan/netron.md) |
| Prontidão | Dependências obrigatórias estão acessíveis; falhas removem a prontidão | [Saúde](../titan/modules/health.mdx) |
| Observabilidade | Erros, saturação e falhas de dependência estão visíveis | [Observabilidade](../omnitron/observability.md) |
| Recuperação | Existe um artefato anterior e um procedimento de restauração de dados testado | [Referência da CLI](../omnitron/cli.md) |

Trate estes itens como critérios de aceitação para a sua própria carga de
trabalho. A presença de um módulo por si só não comprova nenhum critério.

## Defina o limite de acesso {#set-the-access-boundary}

Vincule os endpoints de controle locais ao loopback ou a uma rede restrita.
Encerre o TLS em um proxy confiável quando apropriado. Configure a autenticação
e a autorização em nível de método antes de publicar endpoints RPC.

Teste operações permitidas e negadas com identidades separadas. Verifique se os
logs e os erros visíveis ao cliente não expõem credenciais ou detalhes de
infraestrutura. Mantenha a política de origem do navegador separada da
autenticação: o CORS controla o comportamento do navegador, não o acesso
servidor a servidor.

Consulte [segurança de módulos](../titan/modules/security-checklist.mdx) e
[autenticação de operador](../omnitron/auth-rbac.md).

## Observe os sinais corretos {#observe-the-right-signals}

Acompanhe erros de requisição, latência, reinicializações de processos,
saturação de recursos e as dependências exigidas por cada aplicação. Dê a cada
alerta um responsável e uma ação concreta.

O listener de métricas do daemon serve `/metrics` e `/healthz`. O módulo de
saúde do Titan expõe a saúde da aplicação por RPC; importá-lo não adiciona
rotas HTTP de saúde à sua aplicação. Configure seu ingress ou a sonda da
plataforma para apontar para um endpoint que você realmente implementou.

Uma verificação de atividade (liveness) responde se o processo deve ser
reiniciado. Uma verificação de prontidão (readiness) responde se ele deve receber
tráfego. Uma indisponibilidade de dependência não deve gerar automaticamente um
ciclo infinito de reinicializações.

## Ensaie um lançamento {#rehearse-a-release}

1. Faça o build a partir de um checkout limpo e retenha a revisão do código-fonte e o artefato.
2. Execute as migrações de banco de dados com as credenciais e a política de bloqueio pretendidas.
3. Faça a implantação em um ambiente de homologação (staging) com uma configuração representativa.
4. Execute uma chamada RPC autenticada e as principais jornadas do usuário final.
5. Interrompa uma dependência e confirme tempos limite, alertas e recuperação.
6. Envie SIGTERM sob carga e verifique o encerramento dentro do limite.
7. Restaure o artefato anterior e verifique sua compatibilidade com o esquema.

Ao usar o supervisor, siga seu [orquestrador](../omnitron/orchestrator.md) e as
[práticas operacionais](../omnitron/best-practices.md). Ao executar o Titan
diretamente, seu gerenciador de processos é responsável pela política de
reinicialização e implantação.

## Coordene processos supervisionados de forma independente {#coordinate-independently-supervised-processes}

Registre separadamente os artefatos de backend, guardian e proprietário da
execução, juntamente com o inventário de aplicações, stacks habilitados, estado
de observação (watch) e definições de serviços nativos. Uma transferência de
controlador deve preservar a identidade do proprietário e os processos da
aplicação; verifique a reconexão RPC e a entrega durável de logs/outbox em
seguida. Uma alteração no PID do controlador é esperada, enquanto uma
reinicialização da aplicação exige explicação.

Se o proprietário precisar ser substituído, prepare uma janela de manutenção
delimitada e os artefatos anteriores antes de pará-lo. Exija um recibo de
encerramento limpo do proprietário e confirme que seus processos filhos foram
finalizados antes de iniciar uma substituição. Não apague um ponto de
verificação de propriedade para contornar um encerramento incerto. Restaure os
stacks habilitados e a observação a partir da intenção declarada e verifique a
prontidão do domínio, além da presença do processo, antes de passar para o
próximo host.

Mantenha o conteúdo privado de backups e configurações em seu host proprietário
sempre que possível; um plano de revisão pode conter caminhos, somas de
verificação e resultados de verificação. Valide backups online do SQLite por
meio da API de backup do SQLite e de verificações de integridade. Ler um dump de
banco de dados com sucesso comprova a legibilidade do arquivo, não uma
restauração bem-sucedida do banco de dados; registre qual verificação foi
realmente executada.

## Mantenha reversão e restauração separadas {#keep-rollback-and-restore-separate}

Reverter o código não desfaz uma alteração de esquema ou de dados. Prefira
migrações aditivas quando versões antigas e novas precisarem coexistir. Faça
backups adequados ao seu armazenamento de dados e verifique a restauração em um
ambiente isolado.

Registre o ponto de recuperação que você pode tolerar e o tempo que uma
restauração realmente leva. Armazene as credenciais de backup separadamente das
credenciais da aplicação. Evite descobrir durante um incidente que o backup
depende do mesmo host que falhou.

## Diagnostique uma falha {#diagnose-a-failure}

| Sintoma | Primeiras verificações |
| --- | --- |
| O listener recusa conexões | Estado do processo, endereço vinculado, porta e destino do proxy |
| Serviço RPC ausente | ID exato do serviço, registro do provedor e logs de exposição |
| A autenticação é bem-sucedida, mas as chamadas falham | Lista de papéis do método, audiência do token e identidade do chamador |
| Um contêiner parado reaparece | [Reconciliação de infraestrutura](../omnitron/infrastructure.md); altere a intenção declarada por meio do supervisor |
| Um lançamento inicia, mas o tráfego falha | Migrações, configuração em tempo de execução, conectividade com dependências e prontidão |
| O encerramento excede o orçamento de tempo | Requisições pendentes, recursos abertos e prazos de hooks de ciclo de vida |

Mantenha notas de incidentes com a revisão da aplicação, alterações de
configuração, linha do tempo e evidências observadas. Continue com
[Solução de problemas](../troubleshooting.md) para sintomas específicos de pacotes.
