---
sidebar_position: 5
id: "pt-br/deployment/bare-metal"
slug: "/pt-br/docs/deployment/bare-metal"
title: "Linux com systemd"
description: "Identifique o escopo do serviço, prepare a supervisão e verifique um release em um host Linux ou VM."
locale: "pt-br"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Executar o Omnitron no Linux com systemd {#run-omnitron-on-linux-with-systemd}

Comece pela conta de serviço e pelo diretório da instância. Em um host existente,
inspecione a instalação atual antes de alterar units, runtime ou seleção de
aplicações. Mantenha os builds de função e os IDs de release da aplicação atuais
para recuperação.

## Topologia {#topology}

No [modo residente](../omnitron/architecture.md#component-map), o systemd
supervisiona o owner e o guardian. O guardian supervisiona o backend. O owner
executa os processos de aplicação, que podem sobreviver a uma transferência de
backend compatível.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Verifique o modo real com `omnitron status`. Um daemon standalone pode ter um
único serviço. Use as informações de função relatadas pela sua instalação.

## Pré-requisitos {#prerequisites}

- Verifique os [requisitos de runtime](../getting-started/installation.md#prerequisites)
  para a CLI e as aplicações.
- Escolha uma conta e um diretório de instância persistente. Use o mesmo
  `OMNITRON_HOME` ao inspecionar essa instância.
- Verifique o espaço em disco para o novo runtime, o release retido e os dados
  de recuperação. Confirme se a conta de serviço consegue ler a configuração da
  aplicação.

```bash
node --version
omnitron --version
omnitron service status
```

## Enviar o build {#ship-the-build}

Compile e qualifique a aplicação em um alvo compatível.
[Prepare o release](../omnitron/releases.md#deploy-a-qualified-release)
no controlador e verifique seu destinatário. Um release de aplicação e o runtime
do Omnitron têm identidades e procedimentos de atualização separados.

## Escolher um escopo de serviço {#systemd-unit}

| Escopo | Diretório de units | Limite operacional |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gerenciado pelo gerenciador de usuário da conta de serviço |
| `system` | `/etc/systemd/system/` | Instalação no nível do host com revisão administrativa |

Para uma instalação residente existente com um runtime selado selecionado,
prepare as definições de serviço propostas no escopo pretendido. Este exemplo
usa o gerenciador de usuário. A preparação grava um plano e não interfere nos
processos em execução.

```bash
omnitron service install --scope user --prepare
```

Verifique os hashes do runtime, o escopo e a identidade da instância. Um owner
selecionado de forma independente deve atender aos requisitos do backend. Para
um host Linux vazio sendo provisionado como um slave de sistema residente com
conta dedicada, inicialize apenas a política do slave residente (`omnitron
service initialize-system-slave --check` e depois `<review>`), execute
`omnitron service install --scope system --prepare`, publique o primeiro
registro privado de supervisão (`omnitron service publish-initial-system-plan
--check` e depois `<review>`) e peça ao administrador root para revisar e
instalar o par de units `/etc/systemd/system` parado com `omnitron service
system-pair-initial review|install|observe --publication <base64url>` em um
ambiente limpo. Consulte [preparação de serviço e pares de
sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) e [entrega
de sistema Linux](../omnitron/cluster.md#linux-system-delivery) para ver as
etapas da conta Linux dedicada e do administrador.

## Habilitar e verificar {#enable--start}

Para o escopo de usuário acima, a instalação usa `omnitron service install --scope user`.
Instale somente após revisar o plano e concluir qualquer desligamento necessário.
Se você forneceu um hash de owner durante a preparação, forneça o mesmo hash na
instalação. Mantenha o plano e o runtime anteriores disponíveis até a aceitação.

Leia o resultado de volta na mesma conta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para o escopo de sistema, inspecione o gerenciador do sistema sem `--user`.
Compare os commits de owner, guardian e backend com o plano. Investigue qualquer
observação de owner ausente ou desatualizada antes de alterar as aplicações.

## Configuração do banco de dados {#database-setup}

Identifique o banco de dados e o volume usados por cada serviço. Compare o
esquema ativo com o [histórico de migrações](../omnitron/releases.md#inspect-migration-provenance).
Teste a recuperação em uma cópia isolada antes de aceitar uma alteração de esquema.

## Proxy reverso {#reverse-proxy-nginx}

Roteie o hostname público para o gateway da aplicação pretendido. Mantenha o
listener de gerenciamento privado. Verifique uma requisição normal de usuário
pela rota pública e uma verificação de prontidão separada para cada dependência.

## Certificados TLS {#tls-via-lets-encrypt}

Use o provedor de certificados configurado para o seu ingress. Confirme o
hostname, a cadeia e o caminho de renovação de fora do host após uma alteração
no proxy.

## Atualização {#updating}

| Alteração | Procedimento |
| --- | --- |
| Código da aplicação | [Revisar e lançar um release](./index.md#preview-the-change) |
| Apenas backend | Verifique a [identidade de função e transferência](../omnitron/architecture.md#component-map) e confirme que as gerações da aplicação sobrevivem |
| Owner ou guardian | Revise as definições de serviço, o tempo de inatividade, os dados retidos e o plano de retorno antes de substituir as funções |

Se o gerenciamento desconectar, [inspecione a tentativa existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir uma segunda alteração. Um novo owner pode precisar verificar ou
reinstalar os artefatos da aplicação selecionados. Confirme a implantação no
destinatário.

## Backups {#backups}

Verifique o [agendamento e os resultados reais de backup](../omnitron/cli.md#backups)
no daemon responsável por cada banco de dados. Inclua volumes externos no plano
de recuperação. Uma troca de release por si só não restaura o conteúdo do banco
de dados.

## Frota multisservidor {#multi-server-fleet}

Para cada host, execute as [verificações remotas de status](../omnitron/cli.md#check-a-running-node)
e registre as funções atuais. Use o [fluxo de trabalho de Frota](../omnitron/cli.md#fleet-operations)
para alterações de runtime entre nós registrados.

## Monitoramento {#monitoring}

Compare o status do serviço com `omnitron stack status example test` para o
projeto e a stack registrados. Inspecione o mesmo intervalo de tempo nos logs da
aplicação e no journal. Para serviços de usuário, execute o comando a seguir.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Faça o inventário dos listeners reais e dos clientes permitidos neste host.
Verifique se apenas o ingress pretendido está acessível publicamente e se a rota
de gerenciamento funciona a partir do controlador.

## Lista de verificação de proteção {#hardening-checklist}

- Verifique a identidade do serviço e as permissões em seus arquivos de estado e
  de credenciais.
- Mantenha segredos fora dos arquivos compactados e dos logs da aplicação.
- Verifique se o runtime retido e o release anterior ainda estão disponíveis.
- Teste uma recuperação com os dados que os usuários teriam gravado após a
  implantação.

## Quando escolher um host Linux {#when-bare-metal-beats-dockerk8s}

Escolha este modelo quando sua equipe gerencia o host, o armazenamento, o
ingress e a recuperação. Se um agendador já controla as réplicas da aplicação,
use os controles de ciclo de vida e integridade dele para essas cargas de
trabalho.

## Veja também {#see-also}

- [Lista de verificação de implantação](./index.md)
- [Operações de projeto e stack](../omnitron/projects.md)
- [Backups e recuperação de dados](../omnitron/cli.md#backups)
