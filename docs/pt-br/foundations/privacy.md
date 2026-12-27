---
id: "pt-br/foundations/privacy"
slug: "/pt-br/docs/foundations/privacy"
title: "Privacidade e propriedade"
description: "Uma plataforma full-stack auto-hospedada: onde vivem seu código, dados operacionais, credenciais e plano de controle, e quais conexões você escolhe."
locale: "pt-br"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Seu sistema. Sua fronteira. {#your-system-your-boundary}

O Omnitron existe para quem deseja construir e operar um sistema completo sem
entregar seu plano de controle ou dados operacionais a um fornecedor de software.
Você escolhe as máquinas, o armazenamento, a rede e as pessoas que podem administrá-lo.
O plano de controle executa na sua infraestrutura. Ao instalar o SDK, seu gerenciador de pacotes envia requisições de pacotes para o [registro do Omnitron](../getting-started/package-registry.md). Os downloads são públicos. Mantenha as credenciais de publicação separadas dos ambientes de instalação e de execução.

Essa é a razão do stack completo. O **Titan** executa a lógica da aplicação,
o **Netron** a conecta, o **Prism** constrói sua interface, o **Lumen** publica
seu conhecimento e o **supervisor do Omnitron** opera seus processos e sua
infraestrutura. O mesmo sistema pode rodar em uma máquina de desenvolvimento,
em servidores privados ou em máquinas na nuvem administradas por você. A escolha
da hospedagem continua sendo sua.

## Privacidade é uma fronteira arquitetural {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

A telemetria operacional integrada é para **os seus operadores**: logs de
aplicação, medições de processos e histórico de implantações. O relay local grava
no coletor de logs configurado do Omnitron. A replicação da frota envia registros
para o controlador configurado por você. Esses fluxos não exigem uma conta de
análise de produto nem um endpoint de coleta operado pelo Omnitron.

A auto-hospedagem torna essa fronteira inspecionável; ela não mantém todas as
aplicações privadas automaticamente. O código da sua aplicação, as integrações,
o provedor de hospedagem e a política de rede determinam o restante dos fluxos
de dados.

## Saiba para onde vai cada tipo de dado {#know-where-each-kind-of-data-goes}

| Dado | Proprietário e destino | O que você decide |
| --- | --- | --- |
| Registros e mídias da aplicação | O banco de dados e o armazenamento de objetos da sua aplicação | Acesso, retenção, criptografia e backups |
| stdout, stderr e eventos do ciclo de vida da aplicação | Diário de entrega local, armazenamento de logs configurado e replicação de frota opcional | O que a aplicação emite, quem pode ler e por quanto tempo é mantido |
| Métricas de processo e histórico de controle | Armazenamento do nó e o banco de dados do controlador configurado | Participação na frota, acesso e retenção |
| Artefatos de código-fonte e de release | Árvores de trabalho, diretórios de runtime instalados e armazenamento de releases configurado | Registro, máquinas de build, acesso a artefatos e seleção de release |
| Backups | O destino selecionado na sua configuração de backup | Agendamento, retenção, acesso à recuperação e exclusão |
| Credenciais | O provedor de segredos configurado e as credenciais necessárias aos processos autorizados | Provedor, chaves, rotação e acesso dos processos |
| Busca na documentação | O índice de busca estático no navegador do leitor | Qual conteúdo é publicado; conteúdo privado deve ser excluído antes da publicação |

Registros operacionais podem conter dados sensíveis. Um destino privado não
torna seguro registrar uma senha em log. Limite a captura na origem e conceda
acesso de diagnóstico de forma deliberada. Consulte [observabilidade](../omnitron/observability.md),
[segredos](../omnitron/cli.md#secrets-encrypted-at-rest) e [backups](../omnitron/cli.md#backups).

## Conexões fazem parte do design {#connections-are-part-of-the-design}

Executar o plano de controle não exige contato com uma nuvem do Omnitron.
Outras conexões têm finalidades específicas:

- **Instalação e provisionamento** podem baixar pacotes, Node.js, código-fonte ou
  imagens de contêiner dos registros configurados e serviços de distribuição
  upstream. Um runtime auto-hospedado não é o mesmo que um instalador offline.
- **Administração remota** conecta-se aos nós que você registra. A identidade de
  host SSH e a autoridade RPC são verificações separadas. Um login SSH
  bem-sucedido por si só não autoriza todas as operações no Console.
- **Observabilidade da frota** conecta os nós ao controlador e ao armazenamento
  que você configura. Um controlador pode ser uma estação de trabalho ou um
  servidor em uma rede de gerenciamento; sua localização não é imposta pelo
  fornecedor de software.
- **Integrações opcionais** podem entrar em contato com serviços externos de
  e-mail, armazenamento, monitoramento ou aplicação quando configuradas. Revise
  seus destinos como parte da sua própria implantação.

Este manual serve suas fontes e seu índice de busca junto com o site. A busca
executa localmente. Seguir um link de origem externa sai do site, e abrir um
exemplo de mapa pode contatar o provedor de tiles selecionado por esse exemplo.
A hospedagem estática também possui sua própria política de logs de acesso.

## O controle deve permanecer auditável {#control-must-remain-accountable}

Privacidade, segurança e confiabilidade respondem a perguntas diferentes:

| Pergunta | Mecanismo |
| --- | --- |
| Quem recebe os dados? | Destinos de armazenamento e de rede explícitos sob seu controle |
| Quem pode alterar o sistema? | RPC autenticado, papéis de operador, sockets locais privados e identidades de nós confiáveis |
| O que uma operação realmente alterou? | Planos com escopo definido, revisões registradas, identidades de release e recibos de operação |
| O que sobrevive a uma interrupção do plano de controle? | No modo residente, propriedade independente da aplicação, diários duráveis e recuperação supervisionada do backend |
| Como nos recuperamos de uma atualização? | Artefatos retidos, rollback revisado e prontidão observada; migrações de dados da aplicação precisam do seu próprio plano de recuperação |

CLI, Console e integrações de agentes usam os mesmos serviços de backend. Um
agente deve receber a autoridade apropriada para sua tarefa. Conectar um agente
ou usar RPC tipado não torna suas instruções confiáveis nem suas ações
infalíveis. O [modelo de acesso](../omnitron/auth-rbac.md) e os
[escopos de operação](../omnitron/projects.md) definem os limites concretos.

## Stack completo, sem adoção obrigatória de todas as camadas {#full-stack-without-mandatory-adoption-of-every-layer}

Use a plataforma completa quando quiser um caminho coerente do código da
aplicação à operação. Use pacotes individuais quando eles resolverem um problema
mais específico: um serviço Titan pode rodar diretamente no Node.js, e um manual
Lumen pode ser servido como arquivos estáticos. O supervisor é opcional para
esses usos.

A plataforma utiliza dependências de código aberto e recursos do sistema; ela
não afirma eliminar a cadeia de suprimentos de software nem a necessidade de
proteger o host. Sua responsabilidade é tornar suas próprias fronteiras
explícitas e passíveis de revisão. O [mapa do stack completo](./architecture.md)
mostra como os pacotes se encaixam; [por dentro de um nó](../omnitron/architecture.md)
mostra onde vivem o controle e a execução.
