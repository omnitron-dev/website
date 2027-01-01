---
id: "pt-br/omnitron/terminal"
slug: "/pt-br/docs/omnitron/terminal"
title: "Área de trabalho SSH"
description: "Múltiplas abas SSH via Xec, com chaves de host fixadas, autorização em tempo real e sessões com limites definidos compartilhadas com a CLI."
locale: "pt-br"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbaa5831dc8b2087"
---

# Área de trabalho SSH {#ssh-workspace}

Abra **Área de trabalho SSH** na barra lateral, ou **SSH** em um nó registrado. Cada aba cria um shell interativo independente usando a identidade SSH configurada para esse nó. A área de trabalho oferece suporte a visualização dividida, busca no terminal, controles de fonte, cópia da seleção, modo local somente leitura e revisão antes de colar quebras de linha ou caracteres de controle.

O serviço é executado em um master com autenticação e auditoria apoiadas em PostgreSQL. O daemon detém a conexão SSH. As credenciais permanecem no servidor. O navegador renderiza o terminal por meio do xterm.js carregado sob demanda; a CLI utiliza o mesmo serviço RPC `OmnitronTerminal`. O Xec é responsável pela autenticação SSH, pelo transporte do protocolo e pelo ciclo de vida do canal.

## Limite de integração {#integration-boundary}

A CLI publicada do Omnitron usa o `SSHClient` do Xec proveniente de `@xec-sh/ssh`. O [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/package.json) declara `^0.13.11` tanto para o pacote SSH quanto para o pacote principal do Xec. A [lista de verificação de lançamento](./release-readiness.md) explica como qualificar uma atualização de runtime antes de ativá-la em um controlador.

O driver de terminal usa as APIs de sondagem de chave de host, `connect` e `requestShell` do cliente compartilhado. Sua referência de conexão expõe eventos de ciclo de vida; a execução bruta do transporte é mantida internamente. Os contratos dos canais SSH e SFTP pertencem ao `@xec-sh/ssh`. O Omnitron é responsável pela autorização de sessão, seleção de alvo, tamanho do PTY, sequenciamento de entrada e retenção de saída. Ele não adiciona um segundo cliente de protocolo nem duplica a autenticação e o ciclo de vida de requisições do Xec.

Comandos automatizados e envios de arquivos usam o adaptador de execução do Xec Core. Envios em massa possuem um mecanismo próprio para que o encerramento de uma transferência não feche conexões de controle. Túneis em malha mantêm concessões (leases) no pool do pacote SSH: limites de ociosidade ou de tempo de vida não podem encerrar uma conexão com uma concessão ativa. Assim que o último túnel fecha, a recuperação normal é retomada. Uma falha ao fechar um túnel é retornada ao seu proprietário; ela não é reportada como uma limpeza bem-sucedida. Sessões de terminal interativo seguem seus próprios limites de sessão descritos abaixo, em vez de herdar a política de ociosidade de um pool de automação.

## Trabalhando com abas {#working-with-tabs}

A trilha de navegação identifica a área de trabalho sem duplicar o título da página. O seletor de nós e **Nova aba SSH** permanecem visíveis; **Ações da área de trabalho** contém a verificação de chave de host, o comando CLI equivalente e a trilha de auditoria.

O controle de layout exibe **1 painel** por padrão: apenas a aba selecionada é mostrada. Selecionar **2 painéis** habilita explicitamente a visualização dividida, exibindo a aba selecionada e sua sessão par associada. Alternar entre os dois painéis visíveis troca a seleção ativa dentro desse par sem trazer uma terceira aba; focar o painel secundário o ativa de forma limpa, enquanto apenas o painel principal ou único assume foco automático do teclado na montagem ou mudança de layout. Cada painel é identificado com o nome estável da sua aba. A área de trabalho divide o espaço disponível entre as duas sessões: lado a lado quando a área de conteúdo tem pelo menos 960 px de largura e empilhados caso contrário. Ambos os painéis permanecem dentro da janela. Fechar abas até restar apenas uma redefine o layout para um painel. O histórico de rolagem rola dentro de cada terminal, e redimensionar a janela ou a barra lateral atualiza as dimensões do PTY remoto. As abas permanecem conectadas ao seguir a navegação do Console, incluindo as trilhas de navegação.

Cada painel expõe o modo de entrada, a busca e um menu **Ações do terminal**. **READ** desabilita a entrada local por teclado e colagem; isso não altera as permissões da conta remota. A busca é aberta pelo ícone de lupa ou por **Ctrl/⌘ + Shift + F**. Use **Enter** para a próxima ocorrência, **Shift + Enter** para a ocorrência anterior e **Escape** para retornar ao shell. O menu de ações oferece cópia da seleção e tamanhos de texto de 10 a 24 px, com redefinição para 14 px. Cada aba possui seu próprio botão de fechar. Pressionar **Delete** em uma aba em foco solicita a mesma ação. Uma sessão em execução exige confirmação citando o alvo, inclusive quando sua aba está inativa. Uma sessão já reportada como encerrada é removida localmente sem outra confirmação ou chamada RPC. Se o shell terminar enquanto a confirmação estiver aberta, a ação pendente se torna uma limpeza local da aba. Fechar a aba ativa seleciona a vizinha; fechar a última aba retorna o foco para **Nova aba SSH**. Os números das abas permanecem estáveis quando outra aba é removida.

## Retorno de conexão e encerramento {#connection-and-closure-feedback}

**Nova aba SSH** cria uma aba pendente imediatamente. Ela informa o nó e a identidade SSH, mostra o tempo de espera decorrido e permanece responsiva enquanto o daemon abre o shell. Não há porcentagem ou estágio de handshake inventado. Alternar para outra aba mantém essa seleção quando a nova conexão é concluída. Solicitações duplicadas de abertura são bloqueadas até que a tentativa retorne.

Uma conexão rejeitada exibe o motivo em sua aba e oferece **Tentar conectar novamente**. Um prazo expirado de transporte, por sua vez, exibe **não confirmado**: a operação remota ainda pode ter ocorrido. Shells sem cliente anexado ficam sujeitos ao tempo limite de desconexão do cliente do daemon; uma requisição do navegador que falhou não é prova de encerramento. Falhas na descoberta de nó ou política têm uma nova tentativa separada e não deixam um estado de carregamento permanente.

Painéis encerrados mantêm seu histórico de rolagem, motivo de saída e código de saída quando disponíveis. Após uma falha de leitura/gravação, a entrada é interrompida imediatamente e o Console solicita o encerramento. A sessão é exibida como **Estado desconhecido** até que esse encerramento seja confirmado. Uma falha no fechamento manual mantém a aba e o diálogo de confirmação, com motivo visível e opção de nova tentativa. O encerramento bem-sucedido remove a aba. O modo de entrada somente leitura não se sobrepõe a uma sessão encerrada nem a uma conexão indisponível.

## Verifique o host antes de conectar {#verify-the-host-before-connecting}

1. Registre um nó com seu nome de host SSH, porta, usuário e credencial usando os [comandos de nó](./cli.md#nodes-infrastructure-machines).
2. Abra **Ações da área de trabalho** (as reticências ao lado do seletor de nós) e selecione **Verificar chave do host**. O daemon observa a chave do servidor em um handshake que não realiza autenticação.
3. Compare a impressão digital SHA256 com uma fonte confiável independente, como o console de provisionamento do host. Para um host OpenSSH, um administrador pode executar:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Informe a impressão digital verificada para salvar a confiança e, em seguida, selecione **Nova aba SSH**.

Uma impressão digital observada não é prova da identidade do host. A verificação não deve consistir em copiar uma chave da mesma conexão de rede não confiável. A substituição do pin usa o pin anterior como condição de comparação e troca (compare-and-swap) e encerra as sessões desse nó. Um pin se aplica ao host, à porta e ao nome de usuário registrados; alterar esse alvo exige uma nova verificação.

A mesma impressão digital registrada protege comandos automatizados, envios de arquivos e tunelamento em malha. Para um alvo de automação sem pin, o Xec pode usar uma entrada confiável existente de `known_hosts` no controlador. Sessões interativas exigem um pin de registro verificado. Uma stack que selecione uma conta SSH ou porta diferente deve fornecer suas próprias credenciais.

Ao substituir um host, porta SSH ou conta registrados, forneça ou limpe explicitamente suas credenciais na mesma atualização. Se o salvamento das novas credenciais falhar, o registro substituto permanecerá sem credenciais ativas. Repita a atualização nesse registro e verifique a impressão digital do host antes de usar. Um comando remoto já despachado ainda pode ser concluído após uma alteração de confiança.

Os pins são armazenados no repositório de estado SQLite do daemon. Abrir um terminal exige uma correspondência exata do pin antes da autenticação. A sondagem da chave de host e a abertura do terminal usam o ciclo de vida limitado de conexão e requisição de shell do Xec. Os pools do adaptador SSH mantêm separadas políticas distintas de chave de host e as preservam durante a reconexão.

## Fluxo equivalente na CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Use `--expect <fingerprint>` em verificações não interativas para exigir o ID completo do nó registrado além de impressões digitais SHA256 observada e confiável correspondentes. O seletor de nós aceita um nome ou ID registrado. `Ctrl+]` fecha o terminal da CLI e restaura as configurações locais do terminal. **Copiar comando da CLI** no Console gera o mesmo comando de nó.

A listagem e o encerramento de terminais são limitados à identidade proprietária de quem chama. Sessões locais da CLI pertencem à identidade local do daemon autorizada pelo sistema operacional; sessões de navegador pertencem à conta humana e à sua sessão autenticada específica. Outro login no navegador, mesmo para a mesma conta, não pode ler nem controlar um terminal existente.

## Tempo de vida e limites da sessão {#session-lifetime-and-limits}

| Configuração | Padrão |
| --- | --- |
| Habilitado | `true` em um master |
| Sessões ativas em todo o daemon | 32 |
| Sessões ativas por proprietário | 8 |
| Ociosidade sem entrada | 15 minutos |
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

As contagens devem ser inteiros positivos; os limites superiores suportados são 128 em todo o daemon e 32 por proprietário. `enabled: false` desabilita a criação de terminais. Compile e reinicie o daemon para aplicar um novo código de backend ou configuração de inicialização; uma recompilação apenas do frontend não registra novos serviços RPC.

A saída trafega como bytes em base64 com um cursor absoluto de bytes, preservando os limites de UTF-8 e os protocolos de terminal. Um leitor lento recebe uma contagem explícita de bytes descartados. `hasMore` permite que o cliente drene a saída retida após o encerramento de um shell. A entrada é sequenciada e deduplicada; uma falha ambígua de gravação fecha a sessão em vez de reproduzir um comando.

Fechar uma sessão é idempotente após a expiração do seu estado retido no servidor, portanto uma aba antiga ainda pode ser removida. Essa operação ainda exige autoridade de administrador vigente. Uma sessão ativa pertencente a outro login permanece inacessível.

## Autorização e auditoria {#authorization-and-audit}

O SSH exige a função de administrador e uma sessão humana vigente, ou a identidade confiável do socket Unix local. Uma `service_role` de máquina não pode abrir um terminal interativo. O daemon verifica novamente a autorização e a propriedade em cada método; sua varredura a cada dois segundos também encerra sessões revogadas, alvos removidos e shells expirados.

A confiança de host e a abertura de terminal exigem uma gravação de auditoria antes de prosseguir. A auditoria registra a identidade do alvo, a propriedade e os eventos de ciclo de vida. Ela deliberadamente não registra comandos, saída de terminal, senhas ou material de chaves. Use **Auditoria** ou `omnitron audit --resource terminal`. Uma auditoria do tempo de vida da sessão não é uma transcrição de shell.

Use HTTPS fora de loopback. O xterm.js é executado sem abertura automática de URLs ou gravações na área de transferência via OSC 52. Colagens com múltiplas linhas ou caracteres de controle exigem revisão. **Somente leitura** desabilita a entrada para esse painel; trata-se de um controle local de usabilidade, não de uma permissão separada do servidor. O shell remoto continua tendo todos os direitos no sistema operacional do usuário SSH registrado.

## O que persiste {#what-persists}

As abas e suas saídas sobrevivem à navegação dentro do Console atual. Elas não sobrevivem a uma recarga do navegador ou reinicialização do daemon. Fechar o navegador encerra a sessão após o tempo limite de desconexão. Nenhum comando é reproduzido automaticamente e nenhum shell é reconectado automaticamente. Use um multiplexador de terminal remoto quando a própria carga de trabalho precisar durar mais que uma conexão.

Esta área de trabalho fornece shells PTY interativos. Transferência de arquivos, configuração de jump-host, encaminhamento de agente SSH, sessões compartilhadas e gravação durável de sessões não são expostos aqui. Eles exigem um design separado de permissões e ciclo de vida antes de serem adicionados.

Consulte [Acesso ao Console](./access.md), as [Orientações de segurança do Xterm](https://xtermjs.org/docs/guides/security/) e a [Inspeção de impressões digitais do OpenSSH](https://man.openbsd.org/ssh-keygen.1).
