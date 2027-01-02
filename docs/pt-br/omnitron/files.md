---
id: "pt-br/omnitron/files"
slug: "/pt-br/docs/omnitron/files"
title: "Espaço de trabalho de arquivos"
description: "Navegue, edite e transfira arquivos entre nós do Omnitron por meio do mesmo contrato auditado no Console e na CLI."
locale: "pt-br"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Espaço de trabalho de arquivos {#file-workspace}

Abra **Arquivos** no Console. Os painéis **A** e **B** abrem ambos no daemon local. Cada painel pode conter abas para locais remotos e locais. Abrir Arquivos não entra em contato com nenhum sistema de arquivos remoto. Um nó precisa executar um daemon do Omnitron compatível. Após uma atualização de nó ou mudança de política, use o botão **Atualizar** do painel para recarregar suas raízes disponíveis e a listagem de diretórios. Falhas de conexão e permissão permanecem visíveis até uma nova tentativa bem-sucedida; um nó indisponível não é tratado como um sistema de arquivos vazio. As operações de arquivo usam a malha Netron autenticada; nenhum servidor SFTP ou credencial SSH armazenada no navegador é necessário.

**Local significa o host do daemon.** Upload e Download referem-se ao computador que executa o seu navegador. Selecionar um projeto não restringe a autoridade sobre o sistema de arquivos: este é um espaço de trabalho de administrador.

## Comece por um local {#start-with-a-location}

1. Para trabalhar localmente, navegue imediatamente em qualquer um dos painéis. Para abrir outro local, pressione **+** nesse painel e escolha um nó. Para comparar dois diretórios no mesmo nó, escolha esse nó novamente. A tecla Escape cancela a operação sem abrir uma aba nem ler o sistema de arquivos remoto.
2. Um nó que exporta uma única área de arquivos a abre diretamente. O **Sistema de arquivos** padrão é `/` no host do daemon, dentro das suas permissões de sistema operacional. Se um nó exportar várias áreas, escolha uma; áreas somente leitura ficam marcadas. A aba mantém seu histórico de nó, área e diretório. Para trocar de nó ou área, abra outra aba. Se o acesso a uma área for revogado, a aba informa isso e não muda para outra área.
3. Abra um diretório pelo nome, com Enter ou Seta para a direita. Toda listagem que não seja a raiz inclui **..**; pressionar Enter sobre ela ou Seta para a esquerda retorna ao diretório pai. A linha do diretório pai permanece disponível em diretórios vazios ou filtrados e nunca é alvo de seleção nem de modificação. Use a trilha de caminho (breadcrumbs), Voltar/Avançar, Diretório pai ou o editor de caminho para navegar. Cada painel suporta oito abas navegáveis de forma independente.
4. Selecione entradas com as caixas de seleção ou com Espaço; Shift+clique seleciona um intervalo. A barra de navegação compacta mantém a direção da cópia visível como **A → B** ou **B → A**, com ações de ícone nomeadas para Nova pasta, Upload e foco do painel. A opção Copiar revisa a origem e o destino exatos antes de iniciar um trabalho no daemon.
5. Abra **Transferências** para acompanhar a fase, o progresso de arquivos e bytes, o caminho atual, falhas e as ações Pausar/Retomar/Cancelar. Para um diretório selecionado, o diálogo de cópia também oferece Arquivar e Empacotar e restaurar. A fila distingue snapshot de origem, codificação, transferência de bytes codificados, restauração e publicação; bytes transferidos por si só não significam que o destino está pronto.

Em janelas estreitas, o seletor A/B exibe um painel por vez sem descartar o outro painel. Em janelas mais largas, arraste o separador — ou dê foco a ele e pressione Seta para a esquerda/Seta para a direita — para ajustar as larguras. As listas rolam dentro do painel. As páginas de diretório contêm até 200 entradas; **Carregar próximas 200 entradas** estende a lista atual. A filtragem e a ordenação aplicam-se às entradas carregadas; os diretórios aparecem primeiro na ordenação. Entradas ocultas estão disponíveis no menu do painel.

| Atalho, com o foco dentro de um painel | Ação |
| --- | --- |
| Tab / Shift+Tab | Alternar entre painéis de arquivos, após entrar via teclado ou ponteiro |
| Escape | Alternar entre a lista e as ferramentas do painel; Tab nas ferramentas segue os controles normais |
| F6 / Shift+F6 | Sair do painel para a próxima região / região anterior do Console |
| Enter / Espaço | Abrir / selecionar a entrada em foco |
| Seta para a esquerda / Seta para a direita | Diretório pai / abrir o diretório em foco |
| Seta para cima / Seta para baixo | Mover o foco entre linhas |
| Alt+Seta para a esquerda / Alt+Seta para a direita / Alt+Seta para cima | Voltar / avançar / diretório pai |
| Ctrl/Command+L | Editar o caminho relativo à raiz |
| F2 / F4 / F5 | Renomear / editar / revisar cópia para o outro painel |
| Delete | Revisar a movimentação das entradas selecionadas para a lixeira |

A entrada via teclado a partir da barra lateral chega ao mesmo alvo de foco na lista que a entrada via ponteiro. Clicar em um campo ou seletor mantém o comportamento nativo de entrada; diálogos e o editor controlam suas próprias teclas. O cursor ativo é exibido apenas no painel ao qual pertence, independentemente dos arquivos selecionados. Manter teclas de navegação pressionadas repete o movimento entre linhas.

Os menus dos painéis também oferecem Novo arquivo, Nova pasta, Upload, Download e Restaurar da lixeira. Links simbólicos são exibidos, mas não seguidos; navegue até o caminho de destino real. Arquivos especiais, sockets e dispositivos não são abertos como conteúdo comum.

## Edite sem perder a alteração de outro autor {#edit-without-losing-another-writers-change}

O editor carrega sob demanda e suporta arquivos UTF-8 de até 1 MiB, oito buffers, busca/substituição, desfazer, numeração de linhas e destaque de sintaxe para JSON/JavaScript/TypeScript. Ctrl/Command+S salva um buffer gravável modificado. Alterações de tema, quebra de linha, rótulo de linguagem e modo somente leitura preservam a instância do CodeMirror, o cursor e o histórico de desfazer. O editor foca o documento ativo, exibe linha/coluna e tamanho da seleção e oferece um controle de Quebra de linha (Wrap) para linhas longas. F6 alterna entre abas, ferramentas e documento dentro do diálogo; Escape pode minimizar o editor sem descartar os buffers. Os buffers permanecem na memória quando o editor é minimizado ou quando você navega para outra seção do Console; o descarregamento da página emite um aviso sobre buffers não salvos. Eles são limpos ao sair da sessão e não ficam salvos no armazenamento do navegador.

Salvar exige a versão retornada pela leitura. Uma versão desatualizada é rejeitada, mantendo o buffer intacto. **Salvar cópia** cria um nome de arquivo diferente sem sobrescrever o original. **Recarregar** exige confirmação antes de substituir o buffer atual. Fechar um buffer modificado exige confirmação. Renomear um arquivo ou seu diretório pai dentro do espaço de trabalho atualiza os locais dos buffers abertos sem perder o texto não salvo; uma versão já desatualizada continua desatualizada. BOM UTF-8 e quebras de linha uniformes LF/CRLF/CR são preservadas. Quebras de linha mistas são pré-visualizadas apenas para leitura. Dados binários e arquivos maiores usam transferências/download.

Um arquivo comum preparado em staging é sincronizado antes da publicação atômica. Arquivos de texto existentes mantêm proprietário/grupo e bits básicos de permissão. ACLs, atributos estendidos, layout esparso e relações de hard link não são preservados por substituição de texto ou cópia. As verificações de versão serializam as gravações do Omnitron; elas não constituem um compare-and-swap no nível do sistema operacional contra processos não relacionados. Evite editar um arquivo simultaneamente por meio de outro programa privilegiado.

## Configure o acesso por nó {#configure-access-per-node}

A exportação padrão de `/` não eleva o daemon a root. Diretórios e arquivos sem permissão de leitura retornam erros de permissão. Configure cada nó de forma independente em `~/.omnitron/config.json`, reinicie-o por meio da sua implantação controlada habitual e inspecione **Arquivos → Nó → Raiz**. Mescle o campo `files` no objeto JSON existente; preserve suas configurações de função, autenticação e transporte. Esta é uma configuração do daemon, não um bloco `daemon` no arquivo `omnitron.config.ts` de um projeto.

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
| `files.roots: [...]` | Substituir o padrão por exportações explícitas, até 32 raízes |
| `readOnly: true` em uma raiz | Negar edição, uploads, destino de cópia, renomeação, envio para a lixeira e restauração |
| `files.roots: []` ou `files.enabled: false` | Não exportar nenhum diretório |

Os IDs de raiz são identificadores estáveis da API; os rótulos são apenas para apresentação. Os caminhos devem ser absolutos. Caminhos de requisição relativos à raiz rejeitam travessia de diretórios (traversal), nomes reservados de staging, caracteres de controle e componentes de link simbólico. As raízes ficam fixadas ao seu caminho canônico e identidade de sistema de arquivos durante todo o ciclo de vida do daemon. Alterar um diretório fixado exige revisão de configuração e reinicialização. Essas verificações restringem clientes da API; elas não formam um sandbox de sistema operacional contra um processo local privilegiado em condição de corrida na substituição de diretórios. Use identidades do sistema operacional ou isolamento de montagem para cargas de trabalho locais hostis.

A segurança estrutural é aplicada em cada nó, independentemente do Console. A raiz exportada e os diretórios críticos fixos do host (incluindo `/etc`, `/usr`, `/var`, `/System` e `/Users` no macOS, e seus aliases/subdiretórios estruturais) não podem ser renomeados nem movidos para a lixeira. Adicione `protectedPaths` a uma raiz para entradas específicas da aplicação, usando caminhos relativos à raiz. Uma entrada protegida e seus ancestrais não podem ser realocados; os filhos comuns permanecem navegáveis, editáveis e renomeáveis de acordo com as permissões existentes da raiz. Trata-se de proteção estrutural, não de um bloqueio geral de gravação no sistema de arquivos nem de um sandbox de sistema operacional. Caminhos personalizados somam-se às salvaguardas fixas.

Renomear altera um único nome dentro do mesmo diretório pai. Tanto a interface quanto o nó rejeitam nomes vazios ou reservados, barras, caracteres de controle e nomes que excedam 255 bytes UTF-8. O formulário valida antes do envio; requisições diretas via API/CLI passam pelas mesmas verificações no nó. O campo `protectedPaths` retornado com as raízes é uma projeção informativa para a interface, não autorização. Nós mais antigos precisam de uma atualização do backend para aplicar a nova política.

Gravações temporárias e a lixeira recuperável ficam em um diretório privado `.omnitron-files` no diretório pai do item, no sistema de arquivos de destino. O diretório deve pertencer ao usuário do daemon e ter modo 0700. Ele fica oculto nas listagens e não pode ser endereçado pela API. Isso permite exportar `/` sem exigir permissão de gravação em `/`, evitando problemas de renomeação atômica entre sistemas de arquivos diferentes.

## Protocolo de transferência e recuperação {#transfer-protocol-and-recovery}

`OmnitronFiles` é o serviço voltado para usuários humanos compartilhado pelo Console e pela CLI. Todo método público exige `admin`; chamadas sensíveis revalidam a sessão humana atual independentemente da autorização de transporte em cache. Leituras de conteúdo e intenções de escrita são auditadas. A persistência de intenção obrigatória falha em modo fechado. Conteúdos de arquivos e payloads de chunks não são gravados nos detalhes de auditoria.

`OmnitronFileNode` é o endpoint autenticado da malha. Ele exige uma identidade `service_role` assinada com um subject `mesh:` e expõe `invoke` (a união tipada de requisições de arquivo v1, nunca nomes de RPC arbitrários ou comandos de shell) e `confirmArchiveRetirement` (aviso de recebimento exclusivo de slaves que verifica arquivos compactados de transferência aposentados após a promoção confirmada de release pelo controlador). O peer do plano de controle isola em namespace a identidade do ator; recibos de upload e itens da lixeira pertencem a esse ator. O nó mestre resolve IDs de nós registrados por meio do `SlaveConnector` existente. Credenciais humanas de navegador não podem chamar esse endpoint da malha. O transporte TCP da frota transporta a identidade verificada do peer para o mesmo contexto de invocação usado pelos guards de serviço e pela auditoria; uma identidade ausente falha em modo fechado.

A admissão de upload possui uma chave de idempotência gerada pelo chamador, persistida antes da requisição remota de início para que uma resposta perdida não aloque outra sessão. Uma cópia primeiro cria um manifesto limitado e, em seguida, transfere um bloco verificado por vez. O nó receptor sincroniza os bytes antes de avançar sua confirmação durável. Quadros duplicados só são aceitos quando seu conteúdo já confirmado corresponde. SHA-256 protege cada bloco; o commit registra o hash completo de destino. A publicação de arquivos regulares usa um link sem sobrescrita a partir da área de staging privada, de modo que arquivos parciais não ficam visíveis sob seu nome final. Uma resposta de commit perdida é reconciliada com o inode de destino e o recibo registrados, em vez de ser repetida cegamente como uma nova cópia.

Transferências comuns de arquivos usam quadros base64 seriais de 256 KiB sobre o RPC existente do Netron (`capacity = 1`), oferecendo memória limitada e backpressure explícito com cerca de um terço de sobrecarga de codificação. Transferências admitidas de arquivos compactados locais imutáveis negociam quadros base64 de até 2 MiB (em pipeline com até `min(6, floor(4 MiB / limit))` RPCs em trânsito com aposentadoria durável ordenada) e reutilização de membros TAR apenas por digest no lado do receptor de até 8 MiB (`reuseArchiveChunk`). Atualmente, os bytes entre nós passam pelo daemon coordenador, não pelo navegador. Streams binários diretos entre peers continuam sendo otimizações futuras do protocolo, não garantias atuais.

O coordenador persiste manifestos e progresso no armazenamento de estado existente do daemon. Jobs reiniciados tornam-se **interrompidos** (interrupted) e exigem Retomar (Resume) explícito. Novos jobs persistem sua requisição original, permitindo que o Resume explícito tente novamente o planejamento interrompido. Jobs legados sem essa requisição exigem uma nova cópia. Um plano de arquivo compactado já salvo sempre reutiliza seu snapshot imutável admitido, em vez de recapturar silenciosamente arquivos de origem alterados. Pausar entra em vigor no próximo ponto de verificação; o bloco em trânsito pode ser concluído. A autoridade atual é verificada novamente durante o planejamento e entre blocos de transferência. Cancelar remove a área de staging inacabada quando seu resultado é conhecido; nunca reverte arquivos já publicados. Um commit ambíguo precisa ser reconciliado antes do cancelamento.

No modo comum **Arquivos** (Files), arquivos de destino existentes nunca são sobrescritos e diretórios existentes podem receber entradas copiadas adicionais. A cópia é uma operação por arquivo, não um snapshot transacional da árvore: alterações na origem falham na verificação de versão do respectivo arquivo, e os arquivos concluídos anteriormente permanecem. Uma alteração no diretório de origem após a criação do manifesto não transforma o manifesto em um espelho em tempo real.

| Limite | Valor atual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 buffers no navegador |
| Diretório | 10.000 entradas; 200 por página |
| Manifesto de cópia | 200 origens selecionadas, 10.000 entradas, 32 componentes de caminho |
| Payload de arquivo / cópia | 100 GiB |
| Jobs simultâneos do coordenador | 4 |
| Preparação / restauração de arquivo compactado por nó | 2 / 2 |
| Requisições simultâneas por nó / escritas inacabadas | 32 / 32 |
| Jobs retidos | 100; jobs concluídos/cancelados com limpeza confirmada liberam espaço (recibos pendentes de transferência de diretório são preservados durante a remoção) |
| Recibos de upload/lixeira do nó | 1.000 cada; escritas inacabadas e itens não restaurados da lixeira nunca expiram automaticamente |
| Download portátil no navegador | 32 MiB; use a CLI para arquivos maiores |

O coordenador confirma os recibos finais somente após persistir seu próximo cursor; isso libera capacidade de recibos sem excluir os arquivos publicados. Uploads pelo navegador e pela CLI são confirmados após o recebimento de um commit bem-sucedido. Recibos concluídos ou abortados não confirmados podem ser recuperados após 30 dias quando o journal estiver cheio. Recibos de lixeira restaurados podem ser recuperados quando estiver cheio. Atingir o limite sem registros recuperáveis falha explicitamente; os arquivos não são descartados silenciosamente. A restauração reconcilia uma movimentação que foi bem-sucedida antes de sua confirmação no journal falhar, usando a identidade original do sistema de arquivos; um destino não relacionado permanece como conflito. A lixeira consome espaço em disco até que os itens sejam restaurados ou tratados por um administrador fora do workspace. A exclusão permanente e as cotas de disco configuráveis ainda não estão implementadas. Não use o workspace como um sistema de backup.

O progresso de upload/download no navegador pertence àquela página; sair dela ou fechá-la pode interromper essas operações, e desmontar o workspace (inclusive após a revogação de acesso) encerra a admissão de transferências de forma síncrona para que promises pendentes não emitam chamadas subsequentes. A lixeira para múltiplos itens relata o progresso parcial exato (`Moved to trash: X of Y confirmed... Z not attempted`) caso uma entrada falhe no meio do lote. Downloads no navegador leem e verificam o chunk inicial mesmo para arquivos vazios (0 byte) com limites estritos de EOF e tamanho. Transferências nó a nó pertencem ao daemon. Depois que um upload no navegador perde sua resposta de publicação, inspecione o recibo exibido antes de tentar novamente. Não presuma que um erro de rede significa que nenhum arquivo foi publicado.

## Copiar um diretório por meio de um arquivo compactado {#copy-a-directory-through-an-archive}

Selecione exatamente um diretório, escolha o destino no outro painel e abra Copiar.
O modo de saída é explícito:

| Modo | Resultado |
| --- | --- |
| **Arquivos** (Files) | Cópia recursiva comum; cada arquivo é publicado separadamente |
| **Arquivo compactado** (Archive) | Um novo arquivo compactado no destino, sem extração |
| **Empacotar e restaurar** (Pack & restore) | Um arquivo compactado de origem transferido e verificado e, em seguida, restaurado em uma nova pasta de destino |

O seletor de formato aparece após uma sondagem de capacidades nos nós escolhidos. Os adaptadores suportados abrangem TAR, TAR com gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando os codecs necessários passam na sondagem. A disponibilidade de compactação é verificada na origem; a restauração também exige o decodificador no destino. A sondagem atual de destino exige um par local funcional de codificador/decodificador; instalações somente com decodificador não são anunciadas. Atualmente, o 7-Zip produz apenas arquivos compactados. Os formatos nunca são inferidos a partir de extensões de arquivo nem exibidos como disponíveis apenas porque um executável existe. O nome do arquivo compactado escolhido deve terminar com a extensão do formato; uma pasta restaurada usa um nome simples validado. As capacidades mostram o horário em que foram observadas e podem ser verificadas novamente caso um nó esteja indisponível; a cópia comum continua disponível.

A origem cria um snapshot privado com um manifesto limitado, verifica cada arquivo e checa novamente a árvore antes da codificação. Apenas arquivos regulares e diretórios são aceitos: sem links simbólicos, dispositivos, raízes exportadas ou árvores estruturais protegidas. Os limites são de 10.000 entradas, 32 componentes de caminho e 100 GiB cada para bytes de origem e codificados. O armazenamento de snapshot de origem e os dados codificados consomem disco até a conclusão ou o cancelamento. Pausar interrompe o trabalho do coordenador nos pontos de verificação; trabalhos de snapshot/restauração já admitidos em um nó podem ser concluídos. Tarefas nativas ativas de arquivo compactado também bloqueiam o handoff do backend; o encerramento as cancela e drena antes de liberar seu journal. Cancelar solicita a limpeza e preserva uma publicação não resolvida para recuperação explícita.

Arquivos compactados usam o recibo regular de publicação atômica de arquivo. Diretórios restaurados usam uma reserva exclusiva de destino e identidades registradas do sistema de arquivos: entradas existentes nunca são substituídas, e a pasta pode ficar visível enquanto seu conteúdo verificado está sendo publicado. Isso **não** é uma renomeação atômica de árvore. Uploads de diretório pela malha confirmados em `~/.omnitron/releases/<release>` (quando `OMNITRON_RELEASES_DIR` não está definido) também registram recibos privados de publicação física (`files:release-ack:<uploadId>`) para que o controlador possa posteriormente notificar slaves ociosos via `OmnitronFileNode.confirmArchiveRetirement` a fim de recuperar com segurança arquivos compactados de release substituídos após a promoção confirmada. A fila marca a publicação incompleta; Retomar (Resume) reconcilia o mesmo recibo em vez de iniciar outra cópia. Os consumidores devem aguardar **concluído** (completed) antes de usar essa pasta. Utilitários de arquivamento emitem apenas bytes; eles não escolhem caminhos do sistema de arquivos nem extraem entradas de arquivo compactado em diretórios públicos. O manifesto admitido determina caminhos, tamanhos e hashes. Arquivos restaurados preservam os bits básicos de permissão do manifesto. A codificação portátil de arquivos compactados preserva os bits de execução/grupo/outros enquanto garante permissão de leitura pelo proprietário para arquivos e leitura/escrita/busca pelo proprietário para diretórios; propriedade, ACLs e atributos estendidos não são transportados.

Se a cópia ou o cancelamento tiver sido concluído, mas não for possível confirmar a remoção do snapshot de origem ou a limpeza do recibo de destino, o resultado permanece concluído/cancelado com **limpeza pendente** (cleanup pending). **Tentar limpeza novamente** (Retry cleanup, ou `files resume` na CLI) tenta novamente apenas essa limpeza. Ele não repete a transferência nem sobrescreve o destino. Esses jobs são retidos até que a limpeza seja confirmada.

## CLI {#cli}

`omnitron files` usa o mesmo serviço. Todos os comandos suportam o modo global `--json`. A CLI local possui a identidade confiável do socket local; ela não herda a conta do navegador, portanto a titularidade de suas transferências e itens na lixeira é separada.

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

`files upload <path> --from <local-file> --root <id>` envia chunks verificados via streaming. `files download <path> --to <new-local-file> --root <id>` faz o staging localmente e recusa sobrescritas. Após um upload ambíguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` inspecionam e reconciliam seu recibo no `--node` selecionado. O comando finish não pode publicar dados incompletos; o comando abort não pode descartar um recibo em processo de commit não resolvido.

## Clientes de API tipados {#typed-api-clients}

O mesmo serviço autenticado está disponível por meio de `IOmnitronFilesService` de
`@omnitron-dev/omnitron/dto/services`. Obtenha seu proxy `OmnitronFiles` por meio de sua
conexão Netron autenticada existente; chamadas humanas exigem a mesma sessão de administrador
ativa que o Console. Não chame o endpoint de mesh interno diretamente.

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

O job retornado é um resultado de admissão, não um comprovante de conclusão. Leia `transfers`
e use `controlTransfer` para pausar, retomar ou cancelar. Aguarde **completed** e
inspecione `cleanupPending` separadamente; `bytes === totalBytes` não confirma
restauração nem publicação. As capacidades podem mudar após a observação, portanto a admissão
e a execução validam novamente o formato selecionado.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nó registrado, raiz exportada e caminho relativo à raiz |
| `FileRoot`, `FileEntry` | Política da raiz e metadados/versão observados; metadados não concedem autoridade |
| `FileDocument` | Conteúdo UTF-8 delimitado, BOM e versão usados para salvamentos verificados |
| `FileArchiveCapabilities` | Formatos observados do nó, modos de saída suportados e limitações |
| `FileTransfer` | Fase durável, progresso, evidência de publicação, erros e estado de limpeza |

`FILE_ARCHIVE_FORMATS` lista formatos de protocolo; não afirma que eles estejam instalados
em um nó. `fileNameError` e `fileStructureError` oferecem suporte à validação consultiva da UI;
o nó impõe verificações de nome, estrutura e autorização de forma independente.

## Referências de design e pontos de extensão {#design-references-and-extension-points}

O modelo de interação compara gerenciadores representativos em ambientes de desktop, terminal e navegador; não pretende inventariar todos os gerenciadores de arquivos.

| Referência | Princípio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [fila de transferência](https://winscp.net/eng/docs/ui_queue) | Painéis independentes, origem/destino explícitos, progresso em segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operações em dois painéis e trabalho servidor-a-servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegação produtiva por teclado e edição integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Abas, navegação rápida e detalhamento progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Clareza de origem/destino e visualizações independentes |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Um espaço de trabalho no navegador combinando navegação, transferência e edição |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidade remota visível durante a edição |

O Prism fornece abas com controles individuais de fechamento, viewports de tabela, diálogos de confirmação, tema e layout da aplicação. O MUI fornece tabelas, menus, breadcrumbs, diálogos responsivos e controles acessíveis. O CodeMirror fornece o mecanismo de edição de código carregado sob demanda, em vez de um segundo editor de rich-text. Nenhum pacote compartilhado Titan/Prism é recompilado para adicionar o espaço de trabalho.

Trabalhos futuros são deliberadamente separados do contrato v1: transferência binária autenticada direta, reconciliação persistente de upload pelo navegador, comparação/sincronização de diretórios, busca indexada recursiva, retenção/cotas configuráveis de lixeira, codecs de visualização mais avançados e concessões opcionais delegadas a agentes por raiz. O acesso de agentes deve ser uma atenuação explícita da autoridade humana, não um token de administrador entregue a um SDK de provedor. Consulte [arquitetura de agentes](./agents.md) e [acesso](./access.md).

Snapshots de arquivo ativo e tarefas de restauração bloqueiam o handoff do backend até serem concluídos. O desligamento do daemon cancela e drena seus subprocessos antes de fechar o armazenamento de staging privado.
