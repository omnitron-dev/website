---
sidebar_position: 5
id: "pt-br/deployment/bare-metal"
slug: "/pt-br/docs/deployment/bare-metal"
title: "Linux com systemd"
description: "Identifique o escopo do serviço, prepare a supervisão e verifique uma release em um host Linux ou VM."
locale: "pt-br"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Execute o Omnitron no Linux com systemd {#run-omnitron-on-linux-with-systemd}

Comece pela conta de serviço e pelo seu diretório de instância. Em um host existente,
inspecione a instalação atual antes de alterar units, o runtime ou a seleção
de aplicações. Mantenha os builds atuais dos papéis e os IDs de release das
aplicações para recuperação.

## Topologia {#topology}

No [modo residente](../omnitron/architecture.md#component-map), o systemd supervisiona
o owner e o guardian. O guardian supervisiona o backend. O owner executa os
processos de aplicação, que podem sobreviver a uma transferência compatível de backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Verifique o modo real com `omnitron status`. Um daemon autônomo pode ter um
único serviço. Use as informações de papel reportadas pela sua instalação.

## Pré-requisitos {#prerequisites}

- Verifique os [requisitos de runtime](../getting-started/installation.md#prerequisites)
  para a CLI e as aplicações.
- Escolha uma conta e um diretório de instância persistente. Use o mesmo
  `OMNITRON_HOME` ao inspecionar essa instância.
- Verifique o espaço em disco para o novo runtime, a release retida e os dados de
  recuperação. Confirme se a conta de serviço consegue ler a configuração da aplicação.

```bash
node --version
omnitron --version
omnitron service status
```

## Envie o build {#ship-the-build}

Compile e qualifique a aplicação em um alvo compatível.
[Prepare a release](../omnitron/releases.md#deploy-a-qualified-release)
no controlador e verifique o destinatário. Uma release de aplicação e o
runtime do Omnitron têm identidades e procedimentos de atualização separados.

## Escolha um escopo de serviço {#systemd-unit}

| Escopo | Diretório de units | Limite operacional |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gerenciado pelo gerenciador de usuário da conta de serviço |
| `system` | `/etc/systemd/system/` | Instalação em nível de host com revisão administrativa |

Para uma instalação residente existente com um runtime selado selecionado, prepare
as definições de serviço propostas sob o escopo pretendido. Este exemplo usa
o gerenciador de usuário. A preparação grava um plano e mantém os processos em
execução intactos.

```bash
omnitron service install --scope user --prepare
```

Verifique os hashes do runtime, o escopo e a identidade da instância. Um owner
selecionado de forma independente deve atender aos requisitos do backend. Para um
host Debian ou Ubuntu x86-64 limpo, você pode publicar uma distribuição Linux x64
`v24.10.0` verificada no controlador com `pnpm exec xec publish-initial-runtime` e
executar **Nodes → Install Omnitron** no Console (que cria a conta bloqueada
`omnitron` em `/var/lib/omnitron-node`, instala pacotes ausentes do SO, habilita o
systemd linger e ambas as units em `/etc/systemd/system`, verifica todos os três
papéis e registra atualizações gerenciadas sem precisar de Node, npm ou checkout
no alvo). Como alternativa, para provisionar manualmente um host Linux vazio como
um slave de sistema residente com conta dedicada, inicialize apenas a política de
slave residente (`omnitron service initialize-system-slave --check` e depois
`<review>`), execute `omnitron service install --scope system --prepare`, publique
o primeiro registro privado de supervisão (`omnitron service publish-initial-system-plan
--check` e depois `<review>`) e peça ao administrador root para revisar e instalar
o par de units parado em `/etc/systemd/system` com `omnitron service
system-pair-initial review|install|observe --publication <base64url>` em um ambiente
limpo. Em um slave de sistema inicial intocado, sem Docker e sem cargas de trabalho,
`omnitron health` reporta o Docker como `not-required` até que o Docker ou uma
carga de trabalho seja introduzida; se o Docker rootless já estiver em execução para
a conta de serviço, a primeira preparação de sistema registra o socket `DOCKER_HOST`
verificado. Consulte [preparação de serviço e pares de
sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) e
[entrega de sistema Linux](../omnitron/cluster.md#linux-system-delivery) para as
etapas da conta Linux dedicada e do administrador.

## Habilite e verifique {#enable--start}

Para o escopo de usuário acima, a instalação usa `omnitron service install --scope user`.
Instale somente após revisar o plano e concluir qualquer desligamento necessário.
Se você forneceu um hash de owner durante a preparação, forneça o mesmo hash na instalação.
Mantenha o plano e o runtime anteriores disponíveis até a aceitação.

Leia o resultado novamente sob a mesma conta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para o escopo de sistema, inspecione o gerenciador do sistema sem `--user`. Compare os
commits do owner, do guardian e do backend com o plano. Investigue qualquer observação
ausente ou desatualizada do owner antes de alterar aplicações.

## Configuração do banco de dados {#database-setup}

Identifique o banco de dados e o volume usados por cada serviço. Compare o esquema
em produção com o [histórico de migrações](../omnitron/releases.md#inspect-migration-provenance).
Teste a recuperação em uma cópia isolada antes de aceitar uma alteração de esquema.

## Proxy reverso {#reverse-proxy-nginx}

Roteie o hostname público para o gateway da aplicação pretendida. Mantenha o
listener de gerenciamento privado. Verifique uma solicitação normal de usuário pela
rota pública e uma verificação de prontidão separada para cada dependência.

## Certificados TLS {#tls-via-lets-encrypt}

Use o provedor de certificados configurado para o seu ingress. Confirme o hostname,
a cadeia e o caminho de renovação de fora do host após uma alteração de proxy.

## Atualização {#updating}

| Alteração | Procedimento |
| --- | --- |
| Código da aplicação | [Revise e lance uma release](./index.md#preview-the-change) |
| Somente backend | Verifique a [identidade de papel e transferência](../omnitron/architecture.md#component-map) e confirme que as gerações da aplicação sobrevivem |
| Owner ou guardian | Revise as definições de serviço, o tempo de inatividade, os dados retidos e o plano de retorno antes de substituir os papéis |

Se o gerenciamento desconectar, [inspecione a tentativa existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir uma segunda alteração. Um novo owner pode precisar verificar ou reinstalar
os artefatos da aplicação selecionados. Confirme a implantação no destinatário.

## Backups {#backups}

Verifique o [agendamento e os resultados reais de backup](../omnitron/cli.md#backups)
no daemon responsável por cada banco de dados. Inclua volumes externos no plano de
recuperação. Uma troca de release por si só não pode restaurar o conteúdo do banco de dados.

## Frota com múltiplos servidores {#multi-server-fleet}

Para cada host, execute as [verificações de status remoto](../omnitron/cli.md#check-a-running-node)
e registre os papéis atuais. Use o [fluxo de trabalho de frota](../omnitron/cli.md#fleet-operations)
para alterações de runtime entre nós registrados.

## Monitoramento {#monitoring}

Compare o status do serviço com `omnitron stack status example test` para o
projeto e a stack registrados. Inspecione o mesmo intervalo de tempo nos logs da
aplicação e no journal. Para serviços de usuário, execute o comando a seguir.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Faça o inventário dos listeners reais e dos clientes permitidos neste host. Verifique
se apenas o ingress pretendido está acessível publicamente e se a rota de gerenciamento
funciona a partir do controlador.

## Checklist de hardening {#hardening-checklist}

- Verifique a identidade do serviço e as permissões nos seus arquivos de estado e credenciais.
- Mantenha segredos fora dos arquivos da aplicação e dos logs.
- Verifique se o runtime retido e a release anterior ainda estão disponíveis.
- Teste uma recuperação com os dados que os usuários teriam gravado após a implantação.

## Quando escolher um host Linux {#when-bare-metal-beats-dockerk8s}

Escolha este modelo quando a sua equipe gerencia o host, o armazenamento, o ingress e
a recuperação. Se um agendador já gerencia réplicas da aplicação, use seus controles
de ciclo de vida e integridade para essas cargas de trabalho.

## Veja também {#see-also}

- [Checklist de implantação](./index.md)
- [Operações de projeto e stack](../omnitron/projects.md)
- [Backups e recuperação de dados](../omnitron/cli.md#backups)
