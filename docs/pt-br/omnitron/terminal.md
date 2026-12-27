---
id: "pt-br/omnitron/terminal"
slug: "/pt-br/docs/omnitron/terminal"
title: "Espaço de trabalho SSH"
description: "Múltiplas abas SSH via Xec, com chaves de host fixadas, autorização em tempo real e sessões delimitadas compartilhadas com a CLI."
locale: "pt-br"
canonicalId: "omnitron/terminal"
canonicalSha256: "704306056661b673"
---

# Espaço de trabalho SSH {#ssh-workspace}

Abra **Espaço de trabalho SSH** na barra lateral ou **SSH** em um nó registrado. Cada aba cria um shell interativo independente usando a identidade SSH configurada para aquele nó. O espaço de trabalho oferece visualização dividida, busca no terminal, controles de fonte, cópia da seleção, um modo local somente leitura e revisão antes de colar quebras de linha ou caracteres de controle.

O serviço é executado em um master com autenticação e auditoria apoiadas por PostgreSQL. O daemon detém a conexão SSH. As credenciais permanecem no servidor. O navegador renderiza o terminal por meio do xterm.js carregado sob demanda; a CLI usa o mesmo serviço RPC `OmnitronTerminal`. O Xec é responsável pela autenticação SSH, pelo transporte do protocolo e pelo ciclo de vida dos canais.

## Limite de integração {#integration-boundary}

A CLI publicada do Omnitron usa o `SSHClient` do Xec proveniente de `@xec-sh/ssh`. O [Omnitron 0.4.41](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/package.json) declara `^0.13.10` tanto para o pacote SSH quanto para o pacote principal do Xec. O [checklist de lançamento](./release-readiness.md) explica como qualificar uma atualização de runtime antes de ativá-la em um controlador.

O driver de terminal usa as APIs de sondagem de chave de host, `connect` e
`requestShell` do cliente compartilhado. Sua referência de conexão expõe eventos
de ciclo de vida, enquanto a execução interna do transporte não é exposta. As
especificações de SFTP e dos canais SSH ficam a cargo de `@xec-sh/ssh`. O Omnitron
gerencia a autorização de sessão, a seleção de destino, o tamanho do PTY, o
sequenciamento de entrada e a retenção de saída. Ele não adiciona um segundo
cliente de protocolo nem duplica a autenticação e o ciclo de vida de requisições
do Xec.

Comandos automatizados e envios de arquivos usam o adaptador de execução do Xec
Core. Envios em lote contam com um mecanismo separado para que o encerramento da
transferência não feche conexões de controle. Túneis mesh mantêm concessões
(leases) no pool do pacote SSH: limites de inatividade ou de tempo de vida não
podem fechar uma conexão com uma concessão ativa. Assim que o último túnel é
fechado, a recuperação normal é retomada. Uma falha ao fechar um túnel é
retornada ao seu proprietário, e não reportada como limpeza bem-sucedida. Sessões
de terminal interativas mantêm seus próprios limites de sessão listados abaixo,
em vez de herdarem a política de inatividade de um pool de automação.

## Trabalhando com abas {#working-with-tabs}

A trilha de navegação (breadcrumb) identifica o espaço de trabalho sem duplicar o título da página. O seletor de nós e **Nova aba SSH** permanecem visíveis; **Ações do espaço de trabalho** contém a verificação de chave do host, o comando equivalente da CLI e a trilha de auditoria.

O controle de layout exibe **1 painel** por padrão: apenas a aba selecionada é mostrada. Selecionar **2 painéis** habilita explicitamente a visualização dividida, exibindo a aba selecionada e a sessão pareada correspondente. Alternar entre os dois painéis visíveis troca a seleção ativa dentro desse par sem trazer uma terceira aba; focar o painel secundário o ativa de forma limpa, enquanto apenas o painel primário ou único reivindica o foco automático do teclado na montagem ou na mudança de layout. Cada painel é rotulado com o nome estável da sua aba. O espaço de trabalho divide o espaço disponível entre as duas sessões: lado a lado quando a área de conteúdo tem pelo menos 960 px de largura, e empilhados caso contrário. Ambos os painéis permanecem dentro da janela. Fechar abas até restar apenas uma redefine o layout para um painel. O histórico de rolagem (scrollback) rola dentro de cada terminal, e redimensionar a janela ou a barra lateral atualiza as dimensões do PTY remoto. As abas permanecem conectadas ao navegar pelo Console, inclusive usando a trilha de navegação.

Cada painel expõe o modo de entrada, a busca e um menu **Ações do terminal**. **LEITURA** desativa a entrada local pelo teclado e por colagem; isso não altera as permissões da conta remota. A busca é aberta pelo ícone de lupa ou por **Ctrl/⌘ + Shift + F**. Use **Enter** para a próxima ocorrência, **Shift + Enter** para a ocorrência anterior e **Escape** para retornar ao shell. O menu de ações oferece cópia da seleção e tamanhos de texto de 10 a 24 px, com restauração para 14 px. Cada aba possui seu próprio botão de fechar. Pressionar **Delete** em uma aba em foco solicita a mesma ação. Uma sessão em execução exige confirmação citando seu destino, inclusive quando sua aba está inativa. Uma sessão já reportada como encerrada é removida localmente sem nova confirmação ou chamada RPC. Se o shell terminar enquanto a confirmação estiver aberta, a ação pendente se torna uma limpeza local da aba. Fechar a aba ativa seleciona a aba vizinha; fechar a última aba devolve o foco para **Nova aba SSH**. Os números das abas permanecem estáveis quando outra aba é removida.

## Retorno de conexão e encerramento {#connection-and-closure-feedback}

**Nova aba SSH** cria imediatamente uma aba pendente. Ela indica o nó e a
identidade SSH, mostra o tempo de espera decorrido e permanece responsiva
enquanto o daemon abre o shell. Não há porcentagem inventada nem estágio
fictício de handshake. Mudar para outra aba mantém essa seleção quando a nova
conexão é concluída. Solicitações duplicadas de abertura são bloqueadas até que
a tentativa retorne.

Uma conexão rejeitada exibe o motivo em sua aba e oferece **Tentar conectar
novamente**. Um prazo limite de transporte exibe **não confirmada**: a operação
remota ainda pode ter acontecido. Shells desanexados ficam sujeitos ao tempo
limite de desconexão do cliente do daemon; uma requisição que falhou no
navegador não é prova de encerramento. A falha na descoberta de nó ou política
tem uma tentativa separada e não deixa um estado permanente de carregamento.

Painéis encerrados mantêm seu histórico de rolagem, o motivo de saída e o código
de saída quando disponíveis. Após uma falha de leitura/gravação, a entrada é
interrompida imediatamente e o Console solicita o encerramento. A sessão é
exibida como **Estado desconhecido** até que esse encerramento seja confirmado.
Uma falha no fechamento manual mantém a aba e o diálogo de confirmação, com um
motivo visível e opção de tentar novamente. O encerramento bem-sucedido remove a
aba. O modo de entrada somente leitura não sobrescreve uma sessão encerrada nem
uma conexão indisponível.

## Verifique o host antes de conectar {#verify-the-host-before-connecting}

1. Registre um nó com seu nome de host SSH, porta, usuário e credencial usando os [comandos de nó](./cli.md#nodes-infrastructure-machines).
2. Abra **Ações do espaço de trabalho** (as reticências ao lado do seletor de nós) e selecione **Verificar chave do host**. O daemon observa a chave do servidor em um handshake que não realiza autenticação.
3. Compare a impressão digital SHA256 com uma fonte confiável independente, como o console de provisionamento do host. Para um host OpenSSH, um administrador pode executar:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Insira a impressão digital verificada para salvar a confiança e, em seguida, selecione **Nova aba SSH**.

Uma impressão digital observada não é prova da identidade do host. A verificação não deve consistir em copiar uma chave a partir da mesma conexão de rede não confiável. A substituição do pin usa o pin anterior como condição de comparação e troca (compare-and-swap) e encerra as sessões daquele nó. Um pin se aplica ao host, à porta e ao nome de usuário registrados; alterar esse destino exige uma nova verificação.

A mesma impressão digital registrada protege comandos automatizados, envios de arquivos e tunelamento mesh. Para um destino de automação sem pin fixado, o Xec pode usar uma entrada `known_hosts` confiável já existente no controlador. Sessões interativas exigem um pin de registro verificado. Uma stack que selecione uma conta ou porta SSH diferente deve fornecer suas próprias credenciais.

Ao substituir um host, porta SSH ou conta registrados, forneça ou limpe explicitamente suas credenciais na mesma atualização. Se falhar o salvamento das novas credenciais, o registro substituto permanecerá sem credenciais ativas. Repita a atualização nesse registro e verifique a impressão digital do host antes de usá-lo. Um comando remoto já despachado ainda pode ser concluído após uma alteração de confiança.

Os pins são armazenados no repositório de estado SQLite do daemon. Abrir um terminal exige uma correspondência exata do pin antes da autenticação. A sondagem da chave do host e a abertura do terminal usam o ciclo de vida delimitado de conexão e de solicitação de shell do Xec. Os pools do adaptador SSH mantêm políticas distintas de chave de host separadas e as preservam durante a reconexão.

## Fluxo equivalente na CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

O seletor de nós aceita um nome ou ID registrado. `Ctrl+]` fecha o terminal da CLI e restaura as configurações locais do terminal. **Copiar comando da CLI** no Console gera o mesmo comando de nó.

A listagem e o encerramento de terminais são limitados à identidade proprietária do chamador. Sessões locais da CLI pertencem à identidade local do daemon autorizada pelo sistema operacional; sessões do navegador pertencem à conta humana e à sua sessão autenticada específica. Outro login no navegador, mesmo para a mesma conta, não pode ler nem controlar um terminal existente.

## Tempo de vida e limites da sessão {#session-lifetime-and-limits}

| Configuração | Padrão |
| --- | --- |
| Habilitado | `true` em um master |
| Sessões ativas em todo o daemon | 32 |
| Sessões ativas por proprietário | 8 |
| Inatividade sem entrada | 15 minutos |
| Tempo de vida absoluto | 8 horas |
| Sem leituras de saída pelo cliente | 90 segundos |
| Saída retida no servidor por sessão | 256 KiB |
| Leitura máxima de saída | 64 KiB |
| Entrada máxima por RPC | 8 KiB |
| Retenção de sessão encerrada | 60 segundos |

Configure a política na configuração do daemon:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

As contagens devem ser números inteiros positivos; os limites máximos suportados são 128 em todo o daemon e 32 por proprietário. `enabled: false` desativa a criação de terminais. Compile e reinicie o daemon para aplicar novo código de backend ou configuração de inicialização; reconstruir apenas o frontend não registra novos serviços RPC.

A saída trafega como bytes em base64 com um cursor absoluto de bytes, preservando os limites UTF-8 e os protocolos de terminal. Um leitor lento recebe uma contagem explícita de bytes descartados. `hasMore` permite ao cliente drenar a saída retida após o encerramento de um shell. A entrada é sequenciada e deduplicada; uma falha ambígua de gravação fecha a sessão em vez de reproduzir um comando novamente.

Fechar uma sessão é idempotente após a expiração do seu estado retido no
servidor, permitindo que uma aba antiga ainda seja removida. Essa operação
continua exigindo autoridade atual de administrador. Uma sessão ativa
pertencente a outro login permanece inacessível.

## Autorização e auditoria {#authorization-and-audit}

O acesso SSH exige a função de administrador e uma sessão humana atual, ou a identidade confiável do soquete Unix local. Uma `service_role` de máquina não pode abrir um terminal interativo. O daemon verifica novamente a autorização e a propriedade em cada método; sua varredura a cada dois segundos também encerra sessões revogadas, destinos removidos e shells expirados.

A confiança no host e a abertura de terminal exigem um registro de auditoria antes de prosseguir. A auditoria registra a identidade do destino, a propriedade e os eventos de ciclo de vida. Deliberadamente, ela não registra comandos, saída do terminal, senhas ou material de chave. Use **Auditoria** ou `omnitron audit --resource terminal`. Uma auditoria do tempo de vida da sessão não é uma transcrição de shell.

Use HTTPS fora de loopback. O xterm.js é executado sem abertura automática de URLs ou gravações na área de transferência via OSC 52. A colagem de múltiplas linhas ou caracteres de controle exige revisão. **Somente leitura** desativa a entrada para aquele painel; trata-se de um controle local de usabilidade, não de uma permissão separada no servidor. O shell remoto continua tendo todos os direitos de sistema operacional do usuário SSH registrado.

## O que persiste {#what-persists}

As abas e suas saídas sobrevivem à navegação dentro do Console atual. Elas não sobrevivem ao recarregamento do navegador nem à reinicialização do daemon. Fechar o navegador encerra a sessão após o tempo limite de desconexão. Nenhum comando é reexecutado automaticamente e nenhum shell é reconectado automaticamente. Use um multiplexador de terminal remoto quando a própria carga de trabalho precisar sobreviver à conexão.

Este espaço de trabalho fornece shells PTY interativos. Transferência de arquivos, configuração de jump-host, encaminhamento de agente SSH, sessões compartilhadas e gravação durável de sessões não são expostos aqui. Eles exigem um projeto separado de permissões e ciclo de vida antes de serem adicionados.

Consulte [Acesso ao Console](./access.md), [Guia de segurança do Xterm](https://xtermjs.org/docs/guides/security/) e [Inspeção de impressões digitais do OpenSSH](https://man.openbsd.org/ssh-keygen.1).
