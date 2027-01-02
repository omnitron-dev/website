---
id: "pt-br/omnitron/files"
slug: "/pt-br/docs/omnitron/files"
title: "Área de trabalho de arquivos"
description: "Navegue, edite e transfira arquivos entre nós do Omnitron por meio do mesmo contrato auditado do Console e da CLI."
locale: "pt-br"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Área de trabalho de arquivos {#file-workspace}

Abra **Arquivos** no Console. Tanto o painel **A** quanto o **B** abrem no daemon local. Cada painel pode manter abas para localizações locais e remotas. Abrir Arquivos não entra em contato com um sistema de arquivos remoto. Um nó precisa executar um daemon Omnitron compatível. Após uma atualização de nó ou mudança de política, use o botão **Atualizar** do painel para recarregar suas raízes disponíveis e a listagem de diretórios. Falhas de conexão e permissão permanecem visíveis até uma nova tentativa bem-sucedida; um nó indisponível não é tratado como um sistema de arquivos vazio. As operações de arquivo usam a malha autenticada do Netron; não é necessário nenhum servidor SFTP nem credencial SSH mantida no navegador.

**Local significa o host do daemon.** Upload e Download referem-se ao computador que executa o seu navegador. Selecionar um projeto não restringe a autoridade sobre o sistema de arquivos: esta é uma área de trabalho de administrador.

## Comece com uma localização {#start-with-a-location}

1. Para trabalhar localmente, navegue imediatamente em qualquer um dos painéis. Para abrir outra localização, pressione **+** nesse painel e escolha um nó. Para comparar dois diretórios no mesmo nó, escolha esse nó novamente. Escape cancela sem abrir uma aba nem ler o sistema de arquivos remoto.
2. Um nó que exporta uma única área de arquivos a abre diretamente. O **Sistema de arquivos** padrão é `/` no host do daemon, dentro das permissões do sistema operacional. Se um nó exportar várias áreas, escolha uma; áreas somente leitura são sinalizadas. A aba mantém seu nó, sua área e o histórico de diretórios. Para mudar de nó ou de área, abra outra aba. Se o acesso a uma área for revogado, a aba informa isso e não alterna para uma área diferente.
3. Abra um diretório pelo nome, com Enter ou Seta para a direita. Toda listagem que não seja a raiz inclui **..**; pressionar Enter nele ou Seta para a esquerda retorna ao diretório pai. A linha do diretório pai permanece disponível em diretórios vazios ou filtrados e nunca é alvo de seleção ou alteração. Use o caminho de navegação (breadcrumbs), Voltar/Avançar, Diretório pai ou o editor de caminho para navegar. Cada painel oferece suporte a oito abas navegáveis de forma independente.
4. Selecione entradas com as caixas de seleção ou Espaço; Shift+clique seleciona um intervalo. A barra de ferramentas de navegação compacta mantém a direção da cópia visível como **A → B** ou **B → A**, com ações de ícone nomeadas para Nova pasta, Upload e foco no painel. Copiar revisa a origem e o destino exatos antes de iniciar um trabalho no daemon.
5. Abra **Transferências** para ver a fase, o progresso de arquivos/bytes, o caminho atual, as falhas e as ações Pausar/Retomar/Cancelar. Para um diretório selecionado, a caixa de diálogo de cópia também oferece Arquivar e Empacotar e restaurar. A fila distingue snapshot de origem, codificação, transferência de bytes codificados, restauração e publicação; bytes transferidos por si só não significam que o destino está pronto.

Em janelas estreitas, o seletor A/B exibe um painel por vez sem descartar o outro painel. Em janelas mais largas, arraste o separador, ou foque nele e pressione Esquerda/Direita, para ajustar as larguras. As listas rolam dentro do painel. As páginas de diretório contêm até 200 entradas; **Carregar próximas 200 entradas** estende a lista atual. A filtragem e a ordenação aplicam-se às entradas carregadas; os diretórios são ordenados primeiro. As entradas ocultas estão disponíveis no menu do painel.

| Atalho, enquanto o foco estiver dentro de um painel | Ação |
| --- | --- |
| Tab / Shift+Tab | Alternar entre painéis de arquivos, após entrar pelo teclado ou pelo ponteiro |
| Escape | Alternar entre a lista e as ferramentas do painel; Tab nas ferramentas segue os controles normais |
| F6 / Shift+F6 | Sair do painel para a próxima região ou região anterior do Console |
| Enter / Espaço | Abrir / selecionar a entrada em foco |
| Esquerda / Direita | Diretório pai / abrir o diretório em foco |
| Cima / Baixo | Mover o foco da linha |
| Alt+Esquerda / Alt+Direita / Alt+Cima | Voltar / avançar / diretório pai |
| Ctrl/Command+L | Editar o caminho relativo à raiz |
| F2 / F4 / F5 | Renomear / editar / revisar cópia para o outro painel |
| Delete | Revisar a movimentação das entradas selecionadas para a lixeira |

A entrada pelo teclado a partir da barra lateral chega ao mesmo destino de foco na lista que a entrada pelo ponteiro. Clicar em um campo ou seletor mantém o comportamento nativo de entrada; as caixas de diálogo e o editor controlam suas próprias teclas. O cursor ativo é exibido apenas no painel ao qual pertence, independentemente dos arquivos selecionados. Manter pressionadas as teclas de navegação repete a movimentação entre linhas.

Os menus do painel também oferecem Novo arquivo, Nova pasta, Upload, Download e Restaurar da lixeira. Links simbólicos são exibidos, mas não seguidos; navegue até o caminho de destino real. Arquivos especiais, sockets e dispositivos não são abertos como conteúdo comum.

## Edite sem perder a alteração de outro autor {#edit-without-losing-another-writers-change}

O editor carrega sob demanda e oferece suporte a arquivos UTF-8 de até 1 MiB, oito buffers, busca e substituição, desfazer, números de linha e destaque de sintaxe para JSON/JavaScript/TypeScript. Ctrl/Command+S salva um buffer gravável alterado. Alterações de tema, quebra de linha, rótulo de idioma e modo somente leitura preservam a instância do CodeMirror, o cursor e o histórico de desfazer. O editor foca o documento ativo, expõe linha/coluna e tamanho da seleção e oferece um controle de Quebra de linha para linhas longas. F6 alterna entre abas, ferramentas e documento dentro da caixa de diálogo; Escape pode minimizar o editor sem descartar os buffers. Os buffers permanecem na memória quando o editor é minimizado ou quando você navega para outra seção do Console; o descarregamento da página emite um aviso sobre buffers não salvos. Eles são limpos ao sair da sessão e não são armazenados no armazenamento do navegador.

Salvar exige a versão retornada pela leitura. Uma versão desatualizada é rejeitada, deixando o buffer intacto. **Salvar cópia** cria um nome de arquivo diferente sem sobrescrever. **Recarregar** exige confirmação antes de substituir o buffer atual. Fechar um buffer modificado exige confirmação. Renomear um arquivo ou seu diretório pai dentro da área de trabalho atualiza as localizações dos buffers abertos sem perder o texto não salvo; uma versão que já estava desatualizada permanece desatualizada. O BOM UTF-8 e quebras de linha uniformes LF/CRLF/CR são preservados. Quebras de linha mistas são pré-visualizadas apenas para leitura. Dados binários e arquivos maiores usam transferências/download.

Um arquivo comum preparado (staged) é sincronizado antes da publicação atômica. Arquivos de texto existentes mantêm o proprietário/grupo e os bits básicos de permissão. ACLs, atributos estendidos, layout esparso e relações de hard-link não são preservados pela substituição de texto ou cópia. As verificações de versão serializam as gravações do Omnitron; elas não são um compare-and-swap do sistema operacional contra processos não relacionados. Evite editar um arquivo simultaneamente por meio de outro programa privilegiado.

## Configure o acesso por nó {#configure-access-per-node}

A exportação padrão de `/` não eleva o daemon a root. Diretórios e arquivos ilegíveis retornam erros de permissão. Configure cada nó de forma independente em `~/.omnitron/config.json`, reinicie-o por meio da sua implantação controlada normal e inspecione **Arquivos → Nó → Raiz**. Mescle o campo `files` no objeto JSON existente; preserve suas configurações de função, autenticação e transporte. Essa é uma configuração do daemon, não um bloco `daemon` no `omnitron.config.ts` de um projeto.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Configuração | Efeito |
| --- | --- |
| `files` omitido ou `files: { enabled: true }` | Acesso de administrador à raiz `/` do sistema de arquivos |
| `files.roots: [...]` | Substitui o padrão por exportações explícitas, até 32 raízes |
| `readOnly: true` em uma raiz | Nega edição, uploads, destino de cópia, renomeação, envio para a lixeira e restauração |
| `files.roots: []` ou `files.enabled: false` | Não exporta nenhum diretório |

Os IDs de raiz são identificadores estáveis de API; os rótulos são de apresentação. Os caminhos devem ser absolutos. Caminhos de requisição relativos à raiz rejeitam traversal, nomes reservados de staging, caracteres de controle e componentes de link simbólico. As raízes ficam fixadas ao seu caminho canônico e à sua identidade de sistema de arquivos durante todo o tempo de vida do daemon. Alterar um diretório fixado exige revisão de configuração e reinicialização. Essas verificações restringem clientes de API; elas não formam uma sandbox do sistema operacional contra um processo local privilegiado em condição de corrida na substituição de diretório. Use identidades do sistema operacional ou isolamento de montagem para cargas de trabalho locais hostis.

A segurança estrutural é aplicada em cada nó, independentemente do Console. A raiz exportada e os diretórios críticos fixos do host (incluindo `/etc`, `/usr`, `/var`, `/System` e `/Users` do macOS, e seus aliases estruturais ou subdiretórios) não podem ser renomeados nem movidos para a lixeira. Adicione `protectedPaths` a uma raiz para entradas específicas da aplicação, usando caminhos relativos à raiz. Uma entrada protegida e seus ancestrais não podem ser realocados; filhos comuns permanecem navegáveis, editáveis e renomeáveis de acordo com as permissões existentes da raiz. Trata-se de proteção estrutural, não de um bloqueio geral de gravação no sistema de arquivos nem de uma sandbox do sistema operacional. Os caminhos personalizados somam-se às salvaguardas fixas.

A ação de renomear altera um nome dentro do mesmo diretório pai. Tanto a interface quanto o nó rejeitam nomes vazios/reservados, barras, caracteres de controle e nomes que excedam 255 bytes UTF-8. O formulário valida antes do envio; requisições diretas de API/CLI recebem as mesmas verificações no nó. `protectedPaths` retornado com as raízes é uma projeção informativa da interface, não autorização. Nós mais antigos precisam de uma atualização de backend para aplicar a nova política.

Gravações temporárias e itens recuperáveis da lixeira ficam em um diretório privado `.omnitron-files` no diretório pai do item, no sistema de arquivos de destino. O diretório deve pertencer ao usuário do daemon e ter modo 0700. Ele fica oculto nas listagens e não pode ser endereçado pela API. Isso permite uma exportação de `/` sem exigir permissão de gravação em `/`, e evita problemas de renomeação atômica entre sistemas de arquivos.

## Protocolo de transferência e recuperação {#transfer-protocol-and-recovery}

`OmnitronFiles` é o serviço voltado para usuários compartilhado pelo Console e pela CLI. Todo método público exige `admin`; chamadas sensíveis revalidam a sessão humana atual independentemente da autorização de transporte em cache. Leituras de conteúdo e intenções de gravação são auditadas. A persistência obrigatória de intenções falha de modo restritivo (fail-closed). Conteúdos de arquivos e payloads de blocos não são gravados nos detalhes de auditoria.

`OmnitronFileNode` é o endpoint autenticado da malha (*mesh*). Ele exige uma identidade `service_role` assinada com um subject `mesh:` e aceita apenas a união tipada de requisições de arquivo v1, nunca nomes de RPC arbitrários ou comandos shell. O peer do plano de controle isola a identidade do ator por namespace; recibos de upload e a lixeira pertencem a esse ator. O nó mestre resolve os IDs de nós registrados por meio do `SlaveConnector` existente. Credenciais humanas de navegador não podem chamar esse endpoint interno. O transporte TCP da frota leva a identidade verificada do peer para o mesmo contexto de invocação usado pelos guards de serviço e pela auditoria; a ausência de identidade falha de modo restritivo.

A admissão de upload possui uma chave de idempotência gerada pelo chamador, persistida antes da requisição remota de início para que uma resposta perdida não aloque outra sessão. Uma cópia primeiro cria um manifesto delimitado e, em seguida, transfere um bloco verificado por vez. O nó receptor sincroniza os bytes antes de avançar sua confirmação durável. Quadros duplicados são aceitos apenas quando seu conteúdo já confirmado corresponde. SHA-256 protege cada bloco; o commit registra o hash completo do destino. A publicação de arquivos regulares usa um link sem sobrescrita a partir da área de staging privada, de modo que arquivos parciais não ficam visíveis sob seu nome final. Uma resposta de commit perdida é reconciliada com o inode de destino e o recibo registrados, em vez de ser repetida cegamente como uma nova cópia.

Transferências comuns de arquivos usam quadros base64 seriais de 256 KiB sobre a RPC existente do Netron (`capacity = 1`), oferecendo memória delimitada e contrapressão explícita com cerca de um terço de sobrecarga de codificação. Transferências locais admitidas de arquivos compactados imutáveis negociam quadros base64 de até 2 MiB (em pipeline com até `min(6, floor(4 MiB / limit))` RPCs em voo e conclusão durável ordenada) e reutilização de membros TAR no lado do receptor apenas por digest de até 8 MiB (`reuseArchiveChunk`). Atualmente, os bytes entre nós passam pelo daemon coordenador, não pelo navegador. Streams binários diretos entre peers continuam sendo otimizações futuras de protocolo, não garantias atuais.

O coordenador persiste os manifestos e o progresso no armazenamento de estado existente do daemon. Tarefas reiniciadas tornam-se **interrompidas** e exigem retomada explícita. Novas tarefas persistem sua requisição original, permitindo que a retomada explícita tente novamente o planejamento interrompido. Tarefas legadas sem essa requisição exigem uma nova cópia. Um plano de arquivo compactado já salvo sempre reutiliza seu snapshot imutável admitido, em vez de recapturar silenciosamente arquivos de origem alterados. A pausa entra em vigor no próximo ponto de verificação; o bloco em andamento pode ser concluído. A autorização atual é verificada novamente durante o planejamento e entre blocos de transferência. O cancelamento remove o staging inacabado quando seu resultado é conhecido; ele nunca reverte arquivos já publicados. Um commit ambíguo deve ser reconciliado antes do cancelamento.

No modo comum **Arquivos**, arquivos de destino existentes nunca são sobrescritos e diretórios existentes podem receber entradas copiadas adicionais. A cópia é uma operação por arquivo, não um snapshot transacional de árvore: alterações na origem fazem a verificação de versão do respectivo arquivo falhar, e os arquivos concluídos anteriormente permanecem. A alteração de um diretório de origem após a criação do manifesto não transforma o manifesto em um espelho em tempo real.

| Limite | Valor atual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 buffers no navegador |
| Diretório | 10.000 entradas; 200 por página |
| Manifesto de cópia | 200 origens selecionadas, 10.000 entradas, 32 componentes de caminho |
| Payload de arquivo / cópia | 100 GiB |
| Tarefas simultâneas do coordenador | 4 |
| Preparação / restauração de arquivo compactado por nó | 2 / 2 |
| Requisições simultâneas por nó / gravações inacabadas | 32 / 32 |
| Tarefas retidas | 100; tarefas concluídas/canceladas com limpeza confirmada liberam espaço |
| Recibos de upload/lixeira por nó | 1.000 de cada; gravações inacabadas e itens não restaurados da lixeira nunca expiram automaticamente |
| Download portátil pelo navegador | 32 MiB; use a CLI para arquivos maiores |

O coordenador confirma os recibos finais somente após persistir seu próximo cursor; isso libera capacidade de recibos sem excluir arquivos publicados. Uploads pelo navegador e pela CLI confirmam após receber um commit bem-sucedido. Recibos concluídos ou abortados não confirmados podem ser recuperados após 30 dias quando o diário estiver cheio. Recibos de lixeira restaurados podem ser recuperados quando estiver cheio. Atingir o limite sem registros recuperáveis falha explicitamente; arquivos não são removidos silenciosamente. A restauração reconcilia uma movimentação que teve sucesso antes de sua confirmação no diário falhar, usando a identidade original do sistema de arquivos; um destino não relacionado permanece como conflito. A lixeira consome espaço em disco até ser restaurada ou tratada por um administrador fora do workspace. A exclusão permanente e cotas de disco configuráveis ainda não estão implementadas. Não use o workspace como um sistema de backup.

O progresso de upload/download no navegador pertence àquela página; sair dela ou fechá-la pode interromper essas operações, e desmontar o workspace (inclusive após a revogação de acesso) encerra a admissão de transferências de forma síncrona para que promises pendentes não emitam chamadas subsequentes. A lixeira de múltiplos itens informa o progresso parcial exato (`Moved to trash: X of Y confirmed... Z not attempted`) caso uma entrada falhe no meio do lote. Downloads pelo navegador leem e verificam o bloco inicial mesmo para arquivos vazios (0 bytes), com limites rigorosos de EOF e tamanho. Transferências de nó para nó pertencem ao daemon. Após um upload pelo navegador perder sua resposta de publicação, inspecione o recibo exibido antes de tentar novamente. Não presuma que um erro de rede significa que nenhum arquivo foi publicado.

## Copiar um diretório por meio de um arquivo compactado {#copy-a-directory-through-an-archive}

Selecione exatamente um diretório, escolha o destino do outro painel e abra Copiar.
O modo de saída é explícito:

| Modo | Resultado |
| --- | --- |
| **Arquivos** | Cópia recursiva comum; cada arquivo é publicado separadamente |
| **Arquivo compactado** | Um novo arquivo compactado no destino, sem extração |
| **Empacotar e restaurar** | Um arquivo compactado de origem transferido e verificado, e depois restaurado em uma nova pasta de destino |

O seletor de formato aparece após uma sondagem de capacidades nos nós escolhidos. Os adaptadores
suportados abrangem TAR, TAR com gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando os codecs
necessários passam na sondagem. A disponibilidade de compactação é verificada na origem;
a restauração também exige o decodificador no destino. A sondagem atual de destino requer um par funcional local de codificador/decodificador; instalações apenas com decodificador não são anunciadas. Atualmente, o 7-Zip produz apenas arquivos compactados. Os formatos nunca são inferidos a partir de
extensões de arquivo nem exibidos como disponíveis apenas porque um executável existe.
O nome do arquivo compactado escolhido deve terminar na extensão do formato; uma pasta restaurada
usa um nome simples validado. As capacidades mostram o horário em que foram observadas e podem ser
verificadas novamente após um nó ficar indisponível; a cópia comum continua disponível.

A origem cria um snapshot privado com um manifesto delimitado, verifica cada arquivo
e checa novamente a árvore antes da codificação. Apenas arquivos regulares e diretórios são
aceitos: sem symlinks, dispositivos, raízes exportadas ou árvores estruturais protegidas. Os limites
são de 10.000 entradas, 32 componentes de caminho e 100 GiB cada para bytes de origem e
codificados. O armazenamento do snapshot de origem e os dados codificados consomem disco até a conclusão ou o
cancelamento. A pausa interrompe o trabalho do coordenador nos pontos de verificação; trabalhos já admitidos de
snapshot/restauração em um nó podem ser concluídos. Tarefas nativas ativas de arquivo compactado também bloqueiam o repasse (handoff) de backend; o desligamento as cancela e drena antes de liberar seu diário. O cancelamento solicita a limpeza e preserva
uma publicação não resolvida para recuperação explícita.

Arquivos compactados usam o recibo regular de publicação atômica de arquivos. Diretórios restaurados
usam uma reserva exclusiva no destino e identidades registradas do sistema de arquivos:
entradas existentes nunca são substituídas, e a pasta pode ficar visível enquanto seu
conteúdo verificado está sendo publicado. Isso **não** é uma renomeação atômica de árvore. A fila
marca a publicação incompleta; a retomada reconcilia o mesmo recibo em vez de
iniciar outra cópia. Os consumidores devem aguardar o estado **concluído** antes de usar essa
pasta. Utilitários de compactação emitem apenas bytes; eles não escolhem caminhos do sistema de arquivos nem
extraem entradas de arquivo compactado para diretórios públicos. O manifesto admitido determina
caminhos, tamanhos e hashes. Arquivos restaurados mantêm os bits básicos de permissão do manifesto. A codificação portátil de arquivos compactados preserva bits de execução/grupo/outros enquanto garante leitura para o proprietário em arquivos e leitura/gravação/busca para o proprietário em diretórios; propriedade, ACLs e atributos estendidos não são transportados.

Se a cópia ou o cancelamento tiver sido concluído, mas a remoção do snapshot de origem ou a limpeza do recibo de
destino não puder ser confirmada, o resultado permanece como concluído/cancelado com
**limpeza pendente**. **Tentar limpeza novamente** (CLI `files resume`) tenta executar novamente apenas essa limpeza. Isso não repete
a transferência nem sobrescreve o destino. Essas tarefas são retidas até que a limpeza
seja confirmada.

## CLI {#cli}

`omnitron files` usa o mesmo serviço. Todos os comandos suportam o modo global `--json`. A CLI local possui a identidade confiável do socket local; ela não herda a conta do navegador, portanto sua propriedade de transferências e lixeira é separada.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` solicita a próxima página do diretório. `files save <path> --from <local-file> --version <version>` executa um salvamento verificado; `--version new` cria sem substituição. Um `omnitron --json files save` bem-sucedido retorna os metadados do arquivo com sua nova revisão. Use essa revisão para a próxima edição verificada. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` exigem uma versão observada explícita; o destino da renomeação deve manter o mesmo diretório pai. Use `files trash-list --root <id>` e `files restore <trash-id> --node <id>` para recuperação. `files mkdir <path> --root <id>` cria um diretório.

`files upload <path> --from <local-file> --root <id>` envia blocos verificados em streaming. `files download <path> --to <new-local-file> --root <id>` faz staging localmente e recusa sobrescrever. Após um upload ambíguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` inspecionam/reconciliam seu recibo no `--node` selecionado. Finalizar não pode publicar dados incompletos; abortar não pode descartar um recibo com commit não resolvido.

## Clientes de API tipados {#typed-api-clients}

O mesmo serviço autenticado está disponível por meio de `IOmnitronFilesService` em
`@omnitron-dev/omnitron/dto/services`. Obtenha seu proxy `OmnitronFiles` por meio da sua
conexão Netron autenticada existente; chamadas humanas exigem a mesma sessão admin
ativa do Console. Não chame o endpoint interno da malha diretamente.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

A tarefa retornada é um resultado de admissão, não um recibo de conclusão. Leia `transfers`
e use `controlTransfer` para pausar, retomar ou cancelar. Aguarde **concluído** e
inspecione `cleanupPending` separadamente; `bytes === totalBytes` não confirma
restauração nem publicação. As capacidades podem mudar após a observação, portanto a admissão
e a execução validam novamente o formato selecionado.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nó registrado, raiz exportada e caminho relativo à raiz |
| `FileRoot`, `FileEntry` | Política da raiz e metadados/versão observados; metadados não concedem autorização |
| `FileDocument` | Conteúdo UTF-8 delimitado, BOM e versão usados para salvamentos verificados |
| `FileArchiveCapabilities` | Formatos observados no nó, modos de saída suportados e limitações |
| `FileTransfer` | Fase durável, progresso, evidência de publicação, erros e estado de limpeza |

`FILE_ARCHIVE_FORMATS` lista os formatos do protocolo; isso não afirma que eles estejam instalados
em um nó. `fileNameError` e `fileStructureError` dão suporte à validação consultiva na UI;
o nó aplica de forma independente as verificações de nome, estrutura e autorização.

## Referências de design e pontos de extensão {#design-references-and-extension-points}

O modelo de interação compara gerenciadores representativos em ambientes de desktop, terminal e navegador; não pretende inventariar todos os gerenciadores de arquivos.

| Referência | Princípio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [fila de transferência](https://winscp.net/eng/docs/ui_queue) | Painéis independentes, origem/destino explícitos, progresso em segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operações em dois painéis e trabalho servidor a servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegação produtiva por teclado e edição integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Abas, navegação rápida e detalhamento progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Clareza de origem/destino e visualizações independentes |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Um espaço de trabalho no navegador combinando navegação, transferência e edição |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidade remota visível durante a edição |

O Prism fornece abas com controles individuais de fechamento, viewports de tabela, diálogos de confirmação, tema e layout da aplicação. O MUI fornece tabelas, menus, breadcrumbs, diálogos responsivos e controles acessíveis. O CodeMirror fornece o mecanismo de edição de código carregado sob demanda, em vez de um segundo editor de texto rico. Nenhum pacote compartilhado do Titan/Prism é recompilado para adicionar o espaço de trabalho.

Trabalhos futuros são deliberadamente separados do contrato da v1: transferência binária autenticada direta, reconciliação persistente de envios pelo navegador, comparação/sincronização de diretórios, busca indexada recursiva, retenção/cotas configuráveis da lixeira, codecs de pré-visualização mais ricos e concessões delegadas opcionais por raiz para agentes. O acesso de agentes deve ser uma atenuação explícita da autoridade humana, não um token de administrador entregue a um SDK de provedor. Consulte [arquitetura de agentes](./agents.md) e [acesso](./access.md).

Snapshots de arquivos compactados e tarefas de restauração ativos bloqueiam a transferência de controle do backend até serem concluídos. O encerramento do daemon cancela e drena seus subprocessos antes de fechar o armazenamento privado de staging.
