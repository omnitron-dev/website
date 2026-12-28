---
id: "pt-br/omnitron/terminal"
slug: "/pt-br/docs/omnitron/terminal"
title: "Área de trabalho SSH"
description: "Múltiplas abas SSH por meio do Xec, com chaves de host fixadas, autorização em tempo real e sessões com limites compartilhadas com a CLI."
locale: "pt-br"
canonicalId: "omnitron/terminal"
canonicalSha256: "4391ff912bf6ab06"
---

# Área de trabalho SSH {#ssh-workspace}

Abra **Área de trabalho SSH** na barra lateral ou **SSH** em um nó registrado. Cada aba cria um shell interativo independente usando a identidade SSH configurada para aquele nó. A área de trabalho oferece suporte a visualização dividida, busca no terminal, controles de fonte, cópia de seleção, modo local somente leitura e revisão antes de colar quebras de linha ou caracteres de controle.

O serviço é executado em um master com autenticação e auditoria apoiadas em PostgreSQL. O daemon mantém a conexão SSH. As credenciais permanecem no servidor. O navegador renderiza o terminal por meio do xterm.js carregado sob demanda; a CLI utiliza o mesmo serviço RPC `OmnitronTerminal`. O Xec é responsável pela autenticação SSH, pelo transporte do protocolo e pelo ciclo de vida dos canais.

## Limite de integração {#integration-boundary}

A CLI publicada do Omnitron usa o `SSHClient` do Xec proveniente de `@xec-sh/ssh`. O [Omnitron 0.4.42](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/package.json) declara `^0.13.10` tanto para o pacote SSH quanto para o pacote principal do Xec. O [checklist de lançamento](./release-readiness.md) explica como qualificar uma atualização de runtime antes de ativá-la em um controlador.

O driver do terminal utiliza a sondagem de chave de host e as APIs `connect` e `requestShell` do cliente compartilhado. Sua referência de conexão expõe eventos de ciclo de vida; a execução direta do transporte não é exposta externamente. As especificações dos canais SSH e SFTP pertencem a `@xec-sh/ssh`. O Omnitron gerencia a autorização de sessão, a seleção de alvo, o tamanho do PTY, o sequenciamento de entrada e a retenção de saída. Ele não adiciona um segundo cliente de protocolo nem duplica o ciclo de vida de autenticação e requisições do Xec.

Comandos automatizados e uploads usam o adaptador de execução do Xec Core. Uploads em massa possuem um mecanismo separado para que o encerramento de uma transferência não feche conexões de controle. Túneis mesh mantêm concessões (leases) no pool do pacote SSH: limites de inatividade ou de tempo de vida não podem fechar uma conexão com uma concessão ativa. Assim que o último túnel fecha, a recuperação normal é retomada. Uma falha ao fechar um túnel é retornada ao seu proprietário; ela não é relatada como uma limpeza bem-sucedida. Sessões interativas de terminal mantêm seus próprios limites de sessão abaixo, em vez de herdar a política de inatividade de um pool de automação.

## Trabalhando com abas {#working-with-tabs}

A trilha de navegação (breadcrumb) identifica a área de trabalho sem duplicar o título da página. O seletor de nó e **Nova aba SSH** permanecem visíveis; **Ações da área de trabalho** contém a verificação de chave de host, o comando CLI equivalente e a trilha de auditoria.

O controle de layout exibe **1 painel** por padrão: apenas a aba selecionada é mostrada. Selecionar **2 painéis** habilita explicitamente a visualização dividida, exibindo a aba selecionada e sua sessão pareada. Alternar entre os dois painéis visíveis troca a seleção ativa dentro desse par sem trazer uma terceira aba; focar o painel secundário o ativa de forma limpa, enquanto apenas o painel primário ou único assume o foco automático do teclado na montagem ou mudança de layout. Cada painel é identificado pelo nome estável da sua aba. A área de trabalho divide o espaço disponível entre as duas sessões: lado a lado quando a área de conteúdo tem pelo menos 960 px de largura, e empilhadas caso contrário. Ambos os painéis permanecem dentro da janela. Fechar abas até restar apenas uma redefine o layout para um painel. A rolagem do histórico (scrollback) ocorre dentro de cada terminal, e redimensionar a janela ou a barra lateral atualiza as dimensões do PTY remoto. As abas permanecem conectadas ao navegar pelo Console, inclusive pelas trilhas de navegação.

Cada painel expõe o modo de entrada, a busca e um menu **Ações do terminal**. **READ** desabilita a entrada local de teclado e colagem; isso não altera as permissões da conta remota. A busca abre pelo ícone de lupa ou por **Ctrl/⌘ + Shift + F**. Use **Enter** para a próxima ocorrência, **Shift + Enter** para a ocorrência anterior e **Escape** para retornar ao shell. O menu de ações oferece cópia da seleção e tamanhos de texto de 10 a 24 px, com redefinição para 14 px. Cada aba tem seu próprio botão de fechar. Pressionar **Delete** em uma aba em foco solicita a mesma ação. Uma sessão em execução exige confirmação mencionando seu alvo, inclusive quando a aba está inativa. Uma sessão já reportada como encerrada é removida localmente sem outra confirmação ou chamada RPC. Se o shell encerrar enquanto a confirmação estiver aberta, a ação pendente passa a ser a limpeza local da aba. Fechar a aba ativa seleciona sua vizinha; fechar a última aba retorna o foco para **Nova aba SSH**. Os números das abas permanecem estáveis quando outra aba é removida.

## Retorno de conexão e encerramento {#connection-and-closure-feedback}

**Nova aba SSH** cria uma aba pendente imediatamente. Ela exibe o nome do nó e a identidade SSH, mostra o tempo de espera decorrido e permanece responsiva enquanto o daemon abre o shell. Não há porcentagem inventada nem estágio fictício de handshake. Mudar para outra aba mantém essa seleção quando a nova conexão é concluída. Solicitações duplicadas de abertura são bloqueadas até que a tentativa retorne.

Uma conexão rejeitada exibe o motivo em sua aba e oferece **Tentar conectar novamente**. Um prazo limite de transporte esgotado exibe **não confirmado**: a operação remota ainda pode ter ocorrido. Shells não anexados ficam sujeitos ao tempo limite de desconexão de cliente do daemon; uma requisição falha no navegador não é prova de encerramento. Falhas na descoberta de nó ou política têm uma nova tentativa separada e não deixam um estado permanente de carregamento.

Painéis encerrados mantêm seu histórico de rolagem, motivo de saída e código de saída quando disponíveis. Após uma falha de leitura/escrita, a entrada é interrompida imediatamente e o Console solicita o encerramento. A sessão é exibida como **Estado desconhecido** até que esse encerramento seja confirmado. Uma falha no fechamento manual mantém a aba e a caixa de diálogo de confirmação, com um motivo visível e opção de nova tentativa. O encerramento bem-sucedido remove a aba. O modo de entrada somente leitura não se sobrepõe a uma sessão encerrada nem a uma conexão indisponível.

## Verificar o host antes de conectar {#verify-the-host-before-connecting}

1. Registre um nó com seu hostname SSH, porta, usuário e credencial usando os [comandos de nós](./cli.md#nodes-infrastructure-machines).
2. Abra **Ações da área de trabalho** (as reticências ao lado do seletor de nó) e selecione **Verificar chave do host**. O daemon observa a chave do servidor em um handshake que não realiza autenticação.
3. Compare a impressão digital SHA256 com uma fonte confiável independente, como o console de provisionamento do host. Para um host OpenSSH, um administrador pode executar:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Insira a impressão digital verificada para salvar a confiança e, em seguida, selecione **Nova aba SSH**.

Uma impressão digital observada não é prova da identidade do host. A verificação não deve consistir em copiar uma chave da mesma conexão de rede não confiável. A substituição do pin utiliza o pin anterior como condição de compare-and-swap e encerra as sessões daquele nó. Um pin se aplica ao host, porta e nome de usuário registrados; alterar esse alvo exige uma nova verificação.

A mesma impressão digital registrada protege comandos automatizados, uploads de arquivos e tunelamento mesh. Para um alvo de automação sem pin, o Xec pode usar uma entrada `known_hosts` confiável já existente no controlador. Sessões interativas exigem um pin de registro verificado. Uma stack que selecione uma conta SSH ou porta diferente deve fornecer suas próprias credenciais.

Ao substituir um host, porta SSH ou conta registrados, forneça ou limpe explicitamente suas credenciais na mesma atualização. Se falhar o salvamento das novas credenciais, o registro substituto permanecerá sem credenciais ativas. Repita a atualização nesse registro e verifique sua impressão digital do host antes de usar. Um comando remoto já despachado ainda pode ser concluído após uma alteração de confiança.

Os pins são armazenados no repositório de estado SQLite do daemon. Abrir um terminal exige uma correspondência exata do pin antes da autenticação. A sondagem de chave de host e a abertura de terminal utilizam o ciclo de vida limitado de conexão e requisição de shell do Xec. Os pools do adaptador SSH mantêm políticas distintas de chave de host separadas e as preservam durante a reconexão.

## Fluxo equivalente na CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

O seletor de nó aceita um nome ou ID registrado. `Ctrl+]` fecha o terminal da CLI e restaura as configurações locais do terminal. **Copiar comando CLI** no Console gera o mesmo comando de nó.

A listagem e o encerramento de terminais são limitados à identidade de proprietário do chamador. Sessões locais da CLI pertencem à identidade local do daemon autorizada pelo sistema operacional; sessões no navegador pertencem à conta humana e à sua sessão autenticada específica. Outro login no navegador, mesmo para a mesma conta, não pode ler nem controlar um terminal existente.

## Tempo de vida e limites da sessão {#session-lifetime-and-limits}

| Configuração | Padrão |
| --- | --- |
| Habilitado | `true` em um master |
| Sessões ativas no daemon | 32 |
| Sessões ativas por proprietário | 8 |
| Inatividade sem entrada | 15 minutos |
| Tempo de vida absoluto | 8 horas |
| Sem leituras de saída pelo cliente | 90 segundos |
| Saída retida no servidor por sessão | 256 KiB |
| Leitura máxima de saída | 64 KiB |
| Entrada máxima por RPC | 8 KiB |
| Retenção de sessão encerrada | 60 segundos |

Personalize `TerminalPolicy` programaticamente via `IDaemonConfig.terminal` (por exemplo, em `DaemonStartOptions`; `terminal` não é lido de `omnitron.config.ts` nem de `~/.omnitron/config.json`):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

As contagens devem ser inteiros positivos; os limites máximos suportados são 128 em todo o daemon e 32 por proprietário. `enabled: false` desabilita a criação de terminais. Compile e reinicie o daemon para aplicar novo código de backend ou configuração de inicialização; uma recompilação apenas do frontend não registra novos serviços RPC.

A saída trafega como bytes em base64 com um cursor absoluto de bytes, preservando limites UTF-8 e protocolos de terminal. Um leitor lento recebe uma contagem explícita de bytes descartados. `hasMore` permite que o cliente drene a saída retida após o encerramento de um shell. A entrada é sequenciada e deduplicada; uma falha de escrita ambígua encerra a sessão em vez de reexecutar um comando.

O encerramento de uma sessão é idempotente após a expiração do seu estado retido no servidor, permitindo que uma aba antiga ainda seja removida. Essa operação ainda exige autoridade atual de administrador. Uma sessão ativa pertencente a outro login permanece inacessível.

## Autorização e auditoria {#authorization-and-audit}

O SSH exige o papel de administrador e uma sessão humana atual, ou a identidade local confiável via socket Unix. Uma `service_role` de máquina não pode abrir um terminal interativo. O daemon verifica novamente a autorização e a propriedade em cada método; sua varredura a cada dois segundos também encerra sessões revogadas, alvos removidos e shells expirados.

A confiança no host e a abertura do terminal exigem uma gravação de auditoria antes de prosseguir. A auditoria registra a identidade do alvo, a propriedade e os eventos de ciclo de vida. Ela deliberadamente não registra comandos, saída do terminal, senhas ou material de chave. Use **Auditoria** ou `omnitron audit --resource terminal`. Uma auditoria do tempo de vida da sessão não é uma transcrição do shell.

Use HTTPS fora de loopback. O xterm.js é executado sem abertura automática de URLs nem escritas na área de transferência via OSC 52. A colagem de múltiplas linhas ou de caracteres de controle exige revisão. **Somente leitura** desabilita a entrada para aquele painel; trata-se de um controle local de usabilidade, não de uma permissão separada no servidor. O shell remoto continua com todos os direitos de sistema operacional do usuário SSH registrado.

## O que persiste {#what-persists}

As abas e sua saída sobrevivem à navegação dentro do Console atual. Elas não sobrevivem ao recarregamento do navegador nem à reinicialização do daemon. Fechar o navegador encerra a sessão após o tempo limite de desconexão. Nenhum comando é reexecutado automaticamente e nenhum shell é reconectado de forma automática. Use um multiplexador de terminal remoto quando a própria carga de trabalho precisar sobreviver a uma conexão.

Esta área de trabalho fornece shells PTY interativos. Transferência de arquivos, configuração de jump-host, encaminhamento de agente SSH, sessões compartilhadas e gravação durável de sessões não são expostos aqui. Eles exigem um design separado de permissões e ciclo de vida antes de serem adicionados.

Consulte [Acesso ao Console](./access.md), o [guia de segurança do Xterm](https://xtermjs.org/docs/guides/security/) e a [inspeção de impressão digital do OpenSSH](https://man.openbsd.org/ssh-keygen.1).
