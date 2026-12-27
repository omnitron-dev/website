---
sidebar_position: 5
id: "pt-br/deployment/bare-metal"
slug: "/pt-br/docs/deployment/bare-metal"
title: "Linux com systemd"
description: "Identifique o escopo de serviço, prepare a supervisão e verifique uma release em um host Linux ou VM."
locale: "pt-br"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Executar o Omnitron no Linux com systemd {#run-omnitron-on-linux-with-systemd}

Comece pela conta de serviço e pelo seu diretório de instância. Em um host existente,
inspecione a instalação atual antes de alterar unidades, runtime ou seleção de
aplicação. Mantenha os builds de papéis atuais e os IDs de release da aplicação para recuperação.

## Topologia {#topology}

No [modo residente](../omnitron/architecture.md#component-map), o systemd supervisiona
o owner e o guardian. O guardian supervisiona o backend. O owner executa
os processos da aplicação, que podem sobreviver a uma transferência compatível de backend.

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
- Verifique o espaço em disco para o novo runtime, a release retida e os dados de recuperação.
  Confirme que a conta de serviço consegue ler a configuração da aplicação.

```bash
node --version
omnitron --version
omnitron service status
```

## Enviar o build {#ship-the-build}

Compile e qualifique a aplicação em um destino compatível.
[Prepare a release](../omnitron/releases.md#deploy-a-qualified-release)
no controlador e verifique o seu destinatário. Uma release da aplicação e o
runtime do Omnitron têm identidades e procedimentos de atualização distintos.

## Escolher um escopo de serviço {#systemd-unit}

| Escopo | Diretório de unidades | Limite operacional |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gerenciado pelo gerenciador de usuário da conta de serviço |
| `system` | `/etc/systemd/system/` | Instalação em nível de host com revisão administrativa |

Para uma instalação residente existente com um runtime selado selecionado, prepare
as definições de serviço propostas sob o escopo pretendido. Este exemplo usa
o gerenciador de usuário. A preparação grava um plano e não altera os processos em execução.

```bash
omnitron service install --scope user --prepare
```

Verifique os hashes de runtime, o escopo e a identidade da instância. Um owner selecionado
de forma independente deve atender aos requisitos do backend. Consulte [preparação de serviço e pares do sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) para obter as etapas da conta Linux dedicada e do administrador.

## Habilitar e verificar {#enable--start}

Para o escopo de usuário acima, a instalação usa `omnitron service install --scope user`.
Instale apenas após revisar o plano e concluir qualquer encerramento necessário.
Se você forneceu um hash de owner durante a preparação, informe o mesmo hash na instalação.
Mantenha o plano e o runtime anteriores disponíveis até a aceitação.

Consulte o resultado novamente sob a mesma conta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para o escopo de sistema, inspecione o gerenciador do sistema sem `--user`. Compare os commits de owner,
guardian e backend com o plano. Investigue qualquer observação ausente ou obsoleta do owner
antes de alterar as aplicações.

## Configuração do banco de dados {#database-setup}

Identifique o banco de dados e o volume usados por cada serviço. Compare o esquema
em produção com o [histórico de migrações](../omnitron/releases.md#inspect-migration-provenance).
Teste a recuperação em uma cópia isolada antes de aceitar uma alteração de esquema.

## Proxy reverso {#reverse-proxy-nginx}

Roteie o hostname público para o gateway da aplicação pretendido. Mantenha o
listener de gerenciamento privado. Verifique uma requisição normal de usuário pela rota
pública e uma checagem de prontidão separada para cada dependência.

## Certificados TLS {#tls-via-lets-encrypt}

Use o provedor de certificados configurado para o seu ingress. Confirme o hostname,
a cadeia e o caminho de renovação a partir de fora do host após uma alteração no proxy.

## Atualização {#updating}

| Alteração | Procedimento |
| --- | --- |
| Código da aplicação | [Revisar e iniciar uma release](./index.md#preview-the-change) |
| Apenas o backend | Verifique a [identidade dos papéis e transferência](../omnitron/architecture.md#component-map) e confirme que as gerações da aplicação sobrevivem |
| Owner ou guardian | Revise as definições de serviço, o tempo de inatividade, os dados retidos e o plano de retorno antes de substituir os papéis |

Se o gerenciamento desconectar, [inspecione a tentativa existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir uma segunda alteração. Um novo owner pode precisar verificar ou reinstalar
os artefatos da aplicação selecionados. Confirme a implantação no destinatário.

## Backups {#backups}

Verifique o [agendamento e os resultados reais de backup](../omnitron/cli.md#backups)
no daemon responsável por cada banco de dados. Inclua volumes externos no
plano de recuperação. Uma troca de release por si só não restaura o conteúdo do banco de dados.

## Frota multisservidor {#multi-server-fleet}

Para cada host, execute as [verificações de status remoto](../omnitron/cli.md#check-a-running-node)
e registre os papéis atuais. Use o [fluxo de trabalho do Fleet](../omnitron/cli.md#fleet-operations)
para alterações de runtime entre os nós registrados.

## Monitoramento {#monitoring}

Compare o status do serviço com `omnitron stack status example test` para o
projeto e a stack registrados. Inspecione o mesmo intervalo de tempo nos logs da aplicação
e no journal. Para serviços de usuário, execute o seguinte comando.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Inventarie os listeners reais e os clientes permitidos neste host. Verifique se
apenas o ingress pretendido está acessível publicamente e se a rota de gerenciamento
funciona a partir do controlador.

## Checklist de hardening {#hardening-checklist}

- Verifique a identidade do serviço e as permissões em seus arquivos de estado e credenciais.
- Mantenha segredos fora dos arquivos compactados da aplicação e dos logs.
- Verifique se o runtime retido e a release anterior ainda estão disponíveis.
- Teste uma recuperação com os dados que os usuários teriam gravado após a implantação.

## Quando escolher um host Linux {#when-bare-metal-beats-dockerk8s}

Escolha este modelo quando sua equipe gerencia o host, o armazenamento, o ingress e a
recuperação. Se um agendador já controla as réplicas da aplicação, use os controles
de ciclo de vida e integridade dele para essas cargas de trabalho.

## Veja também {#see-also}

- [Checklist de implantação](./index.md)
- [Operações de projeto e stack](../omnitron/projects.md)
- [Backups e recuperação de dados](../omnitron/cli.md#backups)
