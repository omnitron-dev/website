---
sidebar_position: 1
id: "pt-br/deployment/index"
slug: "/pt-br/docs/deployment"
title: "Implantação"
description: "Pré-visualize uma alteração de stack, verifique a release em cada processo e planeje um retorno que preserve novas gravações."
locale: "pt-br"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Implante uma release {#deploy-a-release}

Para uma stack Omnitron existente, identifique a release instalada e pré-visualize a próxima
antes de parar qualquer coisa. Para uma primeira instalação, [escolha um destino](#choose-your-path)
e [registre o projeto e a stack](../omnitron/projects.md).

## Inspecione uma stack existente {#inspect-a-stack}

Nestes exemplos, `example` é o projeto e `test` é a stack. Substitua
pelos nomes registrados no seu controlador. Estes comandos apenas leem o estado.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Evidência | O que ela informa | Próxima verificação |
| --- | --- | --- |
| Catálogo de releases | Quais builds estão disponíveis | Abra o manifesto com `omnitron release show` e o ID da release |
| Release selecionada | Qual build o controlador pretende executar | Compare as gerações do nó, do manifesto e reais da aplicação |
| Integridade dos processos | Quais dependências respondem agora | Teste a rota voltada ao usuário pelo gateway normal |

Um `release status` incompleto encerra com o código `2`. Resolva as evidências ausentes antes
de usar o resultado em automação. A [referência da CLI](../omnitron/cli.md#releases)
também cobre a inspeção de arquivos instalados.

## Visualize a alteração {#preview-the-change}

Escolha uma [release qualificada](../omnitron/releases.md#deploy-a-qualified-release).
Defina `RELEASE_ID` no seu shell com o ID exato do catálogo. Um commit Git por si só não consegue identificar
o runtime de destino, o manifesto ou as verificações de build bem-sucedidas.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Se o controlador precisar buscar um arquivo, use **Buscar e verificar** no Console ou
`omnitron stack prepare-release` com o mesmo projeto, stack e ID da release.
A preparação pode gravar no catálogo. Repita as verificações após a conclusão.

Revise o destinatário, a release, a infraestrutura, o histórico de migrações e o caminho de retorno.
Quando uma revisão de implantação for exigida, use a ação exata retornada pelo
controlador. Reverifique uma seleção alterada ou revisão expirada antes de aplicá-la.
Consulte [regras de inicialização e parada](../omnitron/cli.md#stack-management).

## Acompanhe o lançamento {#follow-the-launch}

Abra a visualização **Implantações** do projeto no Console e selecione a stack de destino.
Mantenha a mesma atividade aberta entre tentativas. Em um terminal, inspecione a transferência
e as aplicações em execução separadamente.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Se a conexão cair, [inspecione as evidências do destinatário](../omnitron/releases.md#remote-start-evidence)
antes de tentar novamente. Quando todas as gerações pretendidas estiverem em execução, verifique o ID da release,
o manifesto e a prontidão no destinatário. Em seguida, teste uma requisição real pelo gateway.
Uma transferência concluída por si só apenas comprova a entrega.

## Escolha seu caminho {#choose-your-path}

| Destino | Comece aqui |
| --- | --- |
| Um host Linux ou VM | [Executar com systemd](./bare-metal.md) |
| Um contêiner em um único host | [Docker Compose](./docker.md) |
| Um cluster usando um agendador externo | [Kubernetes](./kubernetes.md) |
| Uma plataforma gerenciada de aplicações | [PaaS](./paas.md) |

Escolha um proprietário para cada processo. Se a plataforma externa supervisionar um serviço
diretamente, use os controles de rollout e rollback dela para esse serviço.

## Checklist operacional {#cross-cutting-concerns}

### O que você envia {#what-you-ship}

Mantenha juntos os arquivos qualificados, o manifesto, as declarações do projeto e os ativos estáticos.
Registre o commit de origem, a plataforma e o runtime. [Verifique o destino de
build](../omnitron/releases.md#match-the-execution-target) antes de mover a release.

### O que o destino fornece {#what-you-provide-at-the-target}

Verifique a [versão do Node.js](../getting-started/installation.md#prerequisites),
o espaço em disco e o acesso a cada banco de dados, cache e armazenamento de objetos declarados.
Registre as identidades dos volumes persistentes antes de substituir qualquer contêiner.

### Variáveis de ambiente {#environment-variables--the-canonical-set}

| Configuração | Escopo |
| --- | --- |
| `OMNITRON_HOME` | Estado da instância. Use o mesmo diretório para o serviço e sua CLI. |
| `OMNITRON_RELEASES_DIR` | [Diretório de armazenamento de releases](../omnitron/releases.md#choose-build-storage) absoluto existente |
| Variáveis da aplicação | Definidas pelas fontes de configuração e pelo prefixo de ambiente de cada serviço |

### Logs e métricas {#logs-and-metrics}

Use o [status do nó](../omnitron/cli.md#check-a-running-node) para corresponder builds de função,
processos e idade da observação. Compare os logs da aplicação com o estágio com falha
e a mesma geração. Um endpoint de gerenciamento íntegro por si só não confirma
a prontidão da aplicação.

### Segredos {#secrets}

Mantenha credenciais fora das fontes de release, dos logs e dos exemplos de implantação.
Configure o provedor de segredos do destino e verifique o acesso sob a conta de serviço.

### Migrações {#migrations}

Compare o [histórico de migrações](../omnitron/releases.md#inspect-migration-provenance)
com o esquema ativo. Ensaie uma interrupção e um retorno após novas gravações.
Uma inicialização com `--infrastructure preserve` ignora a configuração e as migrações. Use um plano de
reconciliação revisado quando a release exigir qualquer um dos dois.

### Backups {#backups}

Verifique `omnitron backup list` e `omnitron backup schedules`. Registre o banco de dados,
o proprietário, o timestamp e um destino de restauração testado. Sem argumento de banco de dados,
`omnitron backup create` tem como alvo todos os bancos de dados da stack provisionados localmente.
Consulte [escopos de backup e verificações de restauração](../omnitron/cli.md#backups).

### Disponibilidade durante uma release {#zero-downtime-deploys}

Uma recarga de worker e uma implantação de stack têm efeitos diferentes. Pré-visualize a parada
com `omnitron stack stop example test --dry-run` quando uma parada for necessária.
Revise todas as aplicações e contêineres afetados. Reserve tempo para recuperação do banco de dados,
carregamento de cache e sondas de dependência antes de definir a janela de manutenção.

### Multirregião {#multi-region}

Comece com um destino. Verifique sua release e o caminho normal de requisições antes de alterar
outra região. Documente como as regiões compartilham dados e qual cópia aceita gravações.

### Checklist de observabilidade {#observability-checklist}

- Compare as releases selecionada e em execução para cada aplicação.
- Confirme gerações de processos estáveis e contagens de reinicializações em múltiplas sondagens.
- Verifique as dependências e uma requisição de usuário pelo ingress normal.

### Checklist de segurança {#security-checklist-deploy-time}

- Confirme a identidade do destinatário e o escopo de acesso para a operação.
- Mantenha as interfaces administrativas na rede de gerenciamento pretendida.
- Verifique o digest da release e a origem dos artefatos de recuperação.

### Rollback {#rollback}

Escolha a última release qualificada que consiga ler o esquema **atual** e os novos
registros. Repita [a pré-visualização](#preview-the-change) com esse ID de release e o
destinatário atual. Se isso descartar gravações, use a release de recuperação compatível testada
ou pare e revise o plano de recuperação de dados.

Aplique a ação revisada e repita [a verificação do lançamento](#follow-the-launch).
Os comandos legados por aplicação recusam implantação e rollback.
[Veja o comportamento da CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Mantenha estes guias por perto {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) aborda atualizações de serviço.
[Kubernetes](./kubernetes.md#topology) mostra qual controlador é proprietário de cada processo.

## Veja também {#see-also}

- [Compilar e inspecionar uma release](../omnitron/releases.md#build-and-inspect)
- [Arquitetura de nós e frotas](../omnitron/architecture.md)
- [Operações de projeto e stack](../omnitron/projects.md)
