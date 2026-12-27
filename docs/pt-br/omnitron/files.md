---
id: "pt-br/omnitron/files"
slug: "/pt-br/docs/omnitron/files"
title: "Espaço de trabalho de arquivos"
description: "Navegue, edite e transfira arquivos entre nós do Omnitron por meio do mesmo contrato auditado no Console e na CLI."
locale: "pt-br"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Espaço de trabalho de arquivos {#file-workspace}

Abra **Arquivos** no Console. Os painéis **A** e **B** abrem ambos no daemon local. Cada painel pode conter abas para locais locais e remotos. Abrir Arquivos não entra em contato com um sistema de arquivos remoto. Um nó deve executar um daemon Omnitron compatível. Após uma atualização de nó ou alteração de política, use o botão **Atualizar** do painel para recarregar as raízes disponíveis e a listagem de diretórios. Falhas de conexão e permissão permanecem visíveis até uma nova tentativa bem-sucedida; um nó indisponível não é tratado como um sistema de arquivos vazio. As operações de arquivo usam a malha autenticada do Netron; nenhum servidor SFTP ou credencial SSH armazenada no navegador é necessária.

**Local significa o host do daemon.** Upload e Download referem-se ao computador que executa o seu navegador. Selecionar um projeto não restringe a autoridade sobre o sistema de arquivos: este é um espaço de trabalho de administrador.

## Comece com um local {#start-with-a-location}

1. Para trabalhar localmente, navegue imediatamente em qualquer um dos painéis. Para abrir outro local, pressione **+** nesse painel e escolha um nó. Para comparar dois diretórios no mesmo nó, escolha esse nó novamente. Escape cancela sem abrir uma aba nem ler o sistema de arquivos remoto.
2. Um nó que exporta uma única área de arquivos a abre diretamente. O **Sistema de arquivos** padrão é `/` no host do daemon, dentro das suas permissões do sistema operacional. Se um nó exportar várias áreas, escolha uma; áreas somente leitura ficam marcadas. A aba mantém seu nó, área e histórico de diretórios. Para mudar de nó ou área, abra outra aba. Se o acesso a uma área for revogado, a aba informa isso e não muda para outra área.
3. Abra um diretório pelo nome, com Enter ou Direita. Toda listagem que não seja a raiz inclui **..**; pressionar Enter sobre ela ou Esquerda retorna ao diretório pai. A linha do diretório pai permanece disponível em diretórios vazios ou filtrados e nunca é alvo de seleção ou mutação. Use os breadcrumbs de caminho, Voltar/Avançar, Pai ou o editor de caminho para navegar. Cada painel suporta oito abas navegáveis de forma independente.
4. Selecione entradas com as caixas de seleção ou Espaço; Shift+clique seleciona um intervalo. A barra de navegação compacta mantém a direção da cópia visível como **A → B** ou **B → A**, com ações de ícone nomeadas para Nova pasta, Upload e foco do painel. Copiar revisa a origem e o destino exatos antes de iniciar um trabalho no daemon.
5. Abra **Transferências** para acompanhar a fase, o progresso de arquivos/bytes, o caminho atual, falhas e Pausar/Retomar/Cancelar. Para um diretório selecionado, a caixa de diálogo de cópia também oferece Arquivar e Empacotar e restaurar. A fila distingue snapshot da origem, codificação, transferência de bytes codificados, restauração e publicação; bytes transferidos por si só não significam que o destino está pronto.

Em janelas estreitas, o seletor A/B exibe um painel por vez sem descartar o outro. Em janelas mais largas, arraste o separador — ou coloque o foco nele e pressione Esquerda/Direita — para ajustar as larguras. As listas rolam dentro do painel. As páginas de diretório contêm até 200 entradas; **Carregar próximas 200 entradas** estende a lista atual. A filtragem e a ordenação aplicam-se às entradas carregadas; os diretórios são ordenados primeiro. Entradas ocultas estão disponíveis no menu do painel.

| Atalho, com o foco dentro de um painel | Ação |
| --- | --- |
| Tab / Shift+Tab | Alternar entre painéis de arquivos, após entrar pelo teclado ou ponteiro |
| Escape | Alternar entre a lista e as ferramentas do painel; Tab nas ferramentas segue os controles normais |
| F6 / Shift+F6 | Sair do painel para a região seguinte/anterior do Console |
| Enter / Espaço | Abrir / selecionar a entrada em foco |
| Esquerda / Direita | Diretório pai / abrir o diretório em foco |
| Cima / Baixo | Mover o foco da linha |
| Alt+Esquerda / Alt+Direita / Alt+Cima | Voltar / avançar / diretório pai |
| Ctrl/Command+L | Editar o caminho relativo à raiz |
| F2 / F4 / F5 | Renomear / editar / revisar cópia para o outro painel |
| Delete | Revisar a movimentação das entradas selecionadas para a lixeira |

A entrada pelo teclado a partir da barra lateral cai no mesmo alvo de foco da lista que a entrada pelo ponteiro. Clicar em um campo ou seletor mantém o comportamento nativo de entrada; caixas de diálogo e o editor controlam suas próprias teclas. O cursor ativo é mostrado apenas no painel ao qual pertence, independentemente dos arquivos selecionados. Manter as teclas de navegação pressionadas repete o movimento entre linhas.

Os menus dos painéis também oferecem Novo arquivo, Nova pasta, Upload, Download e Restaurar da lixeira. Links simbólicos são exibidos, mas não seguidos; navegue até o caminho de destino real. Arquivos especiais, sockets e dispositivos não são abertos como conteúdo comum.

## Edite sem perder a alteração de outro autor {#edit-without-losing-another-writers-change}

O editor é carregado sob demanda e oferece suporte a arquivos UTF-8 de até 1 MiB, oito buffers, busca/substituição, desfazer, números de linha e realce de sintaxe para JSON/JavaScript/TypeScript. Ctrl/Command+S salva um buffer gravável alterado. Alterações de tema, quebra de linha, rótulo de idioma e modo somente leitura preservam a instância do CodeMirror, o cursor e o histórico de desfazer. O editor foca o documento ativo, exibe linha/coluna e tamanho da seleção, e oferece um controle de Quebra de linha para linhas longas. F6 alterna entre abas, ferramentas e o documento dentro da caixa de diálogo; Escape pode minimizar o editor sem descartar os buffers. Os buffers permanecem na memória quando o editor é minimizado ou quando você navega para outra seção do Console; o descarregamento da página avisa sobre buffers não salvos. Eles são limpos ao sair da sessão e não são armazenados no armazenamento do navegador.

Salvar exige a versão retornada pela leitura. Uma versão desatualizada é rejeitada, mantendo o buffer intacto. **Salvar cópia** cria um nome de arquivo diferente sem sobrescrever. **Recarregar** exige confirmação antes de substituir o buffer atual. Fechar um buffer modificado exige confirmação. Renomear um arquivo ou seu diretório pai dentro do espaço de trabalho atualiza os locais dos buffers abertos sem perder o texto não salvo; uma versão já desatualizada continua desatualizada. BOM UTF-8 e quebras de linha uniformes LF/CRLF/CR são preservados. Quebras de linha mistas são pré-visualizadas apenas para leitura. Dados binários e arquivos maiores utilizam transferências/download.

Um arquivo comum preparado é sincronizado antes da publicação atômica. Arquivos de texto existentes mantêm o proprietário/grupo e os bits básicos de permissão. ACLs, atributos estendidos, layout esparso e relações de hard link não são preservados por substituição de texto ou cópia. Verificações de versão serializam as gravações do Omnitron; elas não são um compare-and-swap do sistema operacional contra processos não relacionados. Evite editar um arquivo simultaneamente por meio de outro programa privilegiado.

## Configure o acesso por nó {#configure-access-per-node}

A exportação padrão de `/` não eleva o daemon para root. Diretórios e arquivos ilegíveis retornam erros de permissão. Configure cada nó de forma independente em `~/.omnitron/config.json`, reinicie-o por meio do seu rollout controlado normal e inspecione **Arquivos → Nó → Raiz**. Mescle o campo `files` no objeto JSON existente; preserve suas configurações de função, autenticação e transporte. Esta é uma configuração do daemon, não um bloco `daemon` no arquivo `omnitron.config.ts` de um projeto.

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
| `files` omitido, ou `files: { enabled: true }` | Acesso de administrador à raiz `/` do sistema de arquivos |
| `files.roots: [...]` | Substitui o padrão por exportações explícitas, até 32 raízes |
| `readOnly: true` em uma raiz | Nega edição, uploads, destino de cópia, renomeação, lixeira e restauração |
| `files.roots: []` ou `files.enabled: false` | Não exporta nenhum diretório |

Os IDs de raiz são identificadores estáveis de API; os rótulos são apenas para apresentação. Os caminhos devem ser absolutos. Caminhos de requisição relativos à raiz rejeitam travessia de diretórios, nomes de preparação reservados, caracteres de controle e componentes de link simbólico. As raízes são fixadas ao seu caminho canônico e à identidade do sistema de arquivos durante todo o ciclo de vida do daemon. Alterar um diretório fixado exige revisão de configuração e reinicialização. Essas verificações restringem clientes da API; elas não formam um sandbox do sistema operacional contra um processo local privilegiado em condição de corrida na substituição de diretórios. Use identidades do sistema operacional ou isolamento de montagem para cargas de trabalho locais hostis.

A segurança estrutural é imposta em cada nó, independentemente do Console. A raiz exportada e os diretórios críticos fixos do host (incluindo `/etc`, `/usr`, `/var`, `/System` e `/Users` no macOS, além de seus aliases estruturais/subdiretórios) não podem ser renomeados nem movidos para a lixeira. Adicione `protectedPaths` a uma raiz para entradas específicas da aplicação, usando caminhos relativos à raiz. Uma entrada protegida e seus ancestrais não podem ser realocados; filhos comuns continuam navegáveis, editáveis e renomeáveis conforme as permissões existentes da raiz. Trata-se de proteção estrutural, não de um bloqueio geral de gravação no sistema de arquivos ou de um sandbox do sistema operacional. Caminhos personalizados somam-se às salvaguardas fixas.

Renomear altera um nome dentro do mesmo diretório pai. Tanto a interface quanto o nó rejeitam nomes vazios/reservados, barras, caracteres de controle e nomes que excedam 255 bytes UTF-8. O formulário valida antes do envio; requisições diretas de API/CLI recebem as mesmas verificações no nó. O campo `protectedPaths` retornado com as raízes é uma projeção consultiva para a interface, não autorização. Nós mais antigos precisam de uma atualização de backend para aplicar a nova política.

Gravações temporárias e a lixeira recuperável ficam em um diretório privado `.omnitron-files` no diretório pai do item, no sistema de arquivos de destino. O diretório deve pertencer ao usuário do daemon e ter modo 0700. Ele fica oculto nas listagens e não pode ser endereçado pela API. Isso permite exportar `/` sem exigir permissão de gravação em `/` e evita problemas de renomeação atômica entre sistemas de arquivos diferentes.

## Protocolo de transferência e recuperação {#transfer-protocol-and-recovery}

`OmnitronFiles` é o serviço voltado para usuários humanos compartilhado pelo Console e pela CLI. Todo método público exige `admin`; chamadas sensíveis revalidam a sessão humana atual de forma independente da autorização em cache no transporte. Leituras de conteúdo e intenções de escrita são auditadas. A persistência obrigatória de intenções falha de modo fechado. O conteúdo dos arquivos e os payloads de chunks não são gravados nos detalhes da auditoria.

`OmnitronFileNode` é o endpoint autenticado da malha (*mesh*). Ele exige uma identidade `service_role` assinada com um subject `mesh:` e aceita apenas a união tipada de requisições de arquivo v1, nunca nomes de RPC arbitrários ou comandos de shell. O peer do plano de controle define o namespace da identidade do ator; recibos de upload e itens da lixeira pertencem a esse ator. O master resolve os IDs de nós registrados por meio do `SlaveConnector` existente. Credenciais humanas de navegador não podem chamar esse endpoint interno. O transporte TCP da frota conduz a identidade verificada do peer para o mesmo contexto de invocação usado pelos guards de serviço e pela auditoria; a ausência de identidade falha de modo fechado.

A admissão de upload possui uma chave de idempotência gerada pelo chamador, persistida antes da requisição remota de início para que uma resposta perdida não aloque outra sessão. Uma cópia primeiro cria um manifesto limitado e, em seguida, transfere um bloco verificado por vez. O nó receptor sincroniza os bytes antes de avançar sua confirmação durável. Quadros duplicados são aceitos apenas quando seu conteúdo já confirmado corresponde. SHA-256 protege cada bloco; o commit registra o hash completo de destino. A publicação de arquivos regulares usa um link sem sobrescrita a partir da área de preparação (*staging*) privada, de modo que arquivos parciais não fiquem visíveis sob seu nome final. Uma resposta de commit perdida é reconciliada com o inode de destino e o recibo registrados, em vez de ser repetida cegamente como uma nova cópia.

O transporte atual utiliza quadros base64 de 256 KiB sobre o RPC existente do Netron. Ele oferece uso limitado de memória e contrapressão (*backpressure*) explícita com aproximadamente um terço de sobrecarga de codificação. Atualmente, os bytes entre nós passam pelo daemon coordenador, não pelo navegador. Streams binários diretos entre peers e vias de transferência paralelas adaptativas são otimizações futuras do protocolo, não garantias atuais.

O coordenador persiste os manifestos e o progresso no armazenamento de estado existente do daemon. Trabalhos reiniciados ficam como **interrompidos** e exigem Retomar explicitamente. Novos trabalhos persistem sua requisição original, de modo que Retomar explicitamente possa tentar novamente o planejamento interrompido. Trabalhos legados sem essa requisição exigem uma nova cópia. Um plano de arquivo compactado já salvo sempre reutiliza seu snapshot imutável admitido, em vez de recapturar silenciosamente arquivos de origem alterados. Pausar entra em vigor no próximo ponto de verificação; o bloco em trânsito pode terminar. A autorização atual é verificada novamente durante o planejamento e entre os blocos de transferência. Cancelar remove a área de preparação inacabada quando seu resultado é conhecido; nunca reverte arquivos já publicados. Um commit ambíguo precisa ser reconciliado antes do cancelamento.

No modo comum **Arquivos**, arquivos já existentes no destino nunca são sobrescritos, e diretórios existentes podem receber entradas copiadas adicionais. A cópia é uma operação por arquivo, não um snapshot transacional da árvore: alterações na origem fazem com que a verificação de versão daquele arquivo falhe, e os arquivos concluídos anteriormente permanecem. Uma alteração no diretório de origem após a criação do manifesto não transforma o manifesto em um espelho em tempo real.

| Limite | Valor atual |
| --- | --- |
| Editor de texto | 1 MiB UTF-8, 8 buffers do navegador |
| Diretório | 10.000 entradas; 200 por página |
| Manifesto de cópia | 200 origens selecionadas, 10.000 entradas, 32 componentes de caminho |
| Payload de arquivo / cópia | 100 GiB |
| Trabalhos simultâneos do coordenador | 4 |
| Preparação / restauração de arquivo compactado por nó | 2 / 2 |
| Requisições simultâneas por nó / escritas inacabadas | 32 / 32 |
| Trabalhos retidos | 100; trabalhos concluídos/cancelados com limpeza confirmada liberam espaço |
| Recibos de upload/lixeira por nó | 1.000 de cada; escritas inacabadas e itens não restaurados da lixeira nunca expiram automaticamente |
| Download portátil no navegador | 32 MiB; use a CLI para arquivos maiores |

O coordenador confirma os recibos finais somente após persistir seu próximo cursor; isso libera capacidade de recibos sem excluir os arquivos publicados. Uploads pelo navegador e pela CLI são confirmados após receberem um commit bem-sucedido. Recibos concluídos ou abortados não confirmados podem ser recuperados após 30 dias quando o diário (*journal*) estiver cheio. Recibos de lixeira restaurados podem ser recuperados quando estiver cheio. Atingir o limite sem registros recuperáveis falha explicitamente; os arquivos não são expurgados silenciosamente. A restauração reconcilia uma movimentação que teve sucesso antes da falha na confirmação do diário, usando a identidade original do sistema de arquivos; um destino não relacionado permanece como conflito. A lixeira consome espaço em disco até ser restaurada ou tratada por um administrador fora do workspace. O expurgo permanente e cotas de disco configuráveis ainda não estão implementados. Não use o workspace como um sistema de backup.

O progresso de upload/download no navegador pertence àquela página; sair dela ou fechá-la pode interromper essas operações, e desmontar o workspace (inclusive após revogação de acesso) fecha a admissão de transferências de forma síncrona para que promessas pendentes não emitam chamadas subsequentes. O envio de múltiplos itens para a lixeira relata o progresso parcial exato (`Moved to trash: X of Y confirmed... Z not attempted`) se alguma entrada falhar no meio do lote. Downloads no navegador leem e verificam o chunk inicial mesmo para arquivos vazios (0 byte), com limites rigorosos de EOF e tamanho. Transferências nó a nó pertencem ao daemon. Depois que um upload no navegador perder sua resposta de publicação, inspecione o recibo exibido antes de tentar novamente. Não presuma que um erro de rede signifique que nenhum arquivo foi publicado.

## Copiar um diretório por meio de um arquivo compactado {#copy-a-directory-through-an-archive}

Selecione exatamente um diretório, escolha o destino no outro painel e abra Copiar.
O modo de saída é explícito:

| Modo | Resultado |
| --- | --- |
| **Arquivos** | Cópia recursiva comum; cada arquivo é publicado separadamente |
| **Arquivo compactado** | Um novo arquivo compactado no destino, sem extração |
| **Empacotar e restaurar** | Um arquivo compactado de origem transferido e verificado e, em seguida, restaurado em uma nova pasta de destino |

O seletor de formato aparece após uma sondagem de capacidades nos nós escolhidos. Os
adaptadores suportados abrangem TAR, TAR com gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando os
codecs necessários passam na sondagem. A disponibilidade de arquivamento é verificada na origem;
a restauração também exige o decodificador no destino. A sondagem atual do destino exige um par codificador/decodificador local funcional; instalações somente com decodificador não são anunciadas. Atualmente, o 7-Zip produz apenas arquivos compactados. Os formatos nunca são inferidos a partir de
extensões de arquivo nem exibidos como disponíveis apenas porque um executável existe.
O nome escolhido para o arquivo compactado deve terminar na extensão do formato; uma pasta restaurada
usa um nome simples validado. As capacidades mostram seu horário de observação e podem ser
testadas novamente após um nó indisponível; a cópia comum continua disponível.

A origem cria um snapshot privado com um manifesto limitado, verifica cada arquivo
e reverifica a árvore antes da codificação. Apenas arquivos regulares e diretórios são
aceitos: nada de links simbólicos, dispositivos, raízes exportadas ou árvores estruturais protegidas. Os limites
são 10.000 entradas, 32 componentes de caminho e 100 GiB tanto para bytes de origem quanto para bytes
codificados. O armazenamento do snapshot de origem e os dados codificados consomem disco até a conclusão ou o
cancelamento. Pausar interrompe o trabalho do coordenador nos pontos de verificação; trabalhos de snapshot/restauração já admitidos
em um nó podem ser concluídos. Tarefas nativas de arquivamento ativas também bloqueiam a passagem de controle (*handoff*) do backend; o encerramento as cancela e drena antes de liberar seu diário. Cancelar solicita a limpeza e preserva
uma publicação não resolvida para recuperação explícita.

Arquivos compactados usam o recibo normal de publicação atômica de arquivo. Diretórios restaurados
usam uma reserva exclusiva no destino e identidades registradas do sistema de arquivos:
entradas existentes nunca são substituídas, e a pasta pode ficar visível enquanto seu
conteúdo verificado é publicado. Isso **não** é uma renomeação atômica de árvore. A fila
marca a publicação incompleta; Retomar reconcilia o mesmo recibo em vez de
iniciar outra cópia. Os consumidores devem aguardar o estado **concluído** antes de usar essa
pasta. Os utilitários de arquivamento emitem apenas bytes; eles não escolhem caminhos do sistema de arquivos nem
extraem entradas do arquivo compactado em diretórios públicos. O manifesto admitido determina
caminhos, tamanhos e hashes. Os arquivos restaurados mantêm os bits básicos de permissão do manifesto. A codificação portátil de arquivo compactado preserva os bits de execução/grupo/outros (*world*), garantindo leitura pelo proprietário para arquivos e leitura/escrita/busca pelo proprietário para diretórios; propriedade (*ownership*), ACLs e atributos estendidos não são transportados.

Se a cópia ou o cancelamento tiver sido concluído, mas a remoção do snapshot de origem ou a
limpeza do recibo de destino não puder ser confirmada, o resultado permanece como concluído/cancelado com
**limpeza pendente**. **Tentar limpeza novamente** (CLI `files resume`) tenta executar novamente apenas essa limpeza. Ele não repete
a transferência nem sobrescreve o destino. Esses trabalhos são retidos até que a limpeza
seja confirmada.

## CLI {#cli}

`omnitron files` usa o mesmo serviço. Todos os comandos oferecem suporte ao modo global `--json`. A CLI local possui a identidade confiável do socket local; ela não herda a conta do navegador, portanto a titularidade de suas transferências e itens da lixeira é separada.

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

`files list --after <name> --revision <version>` solicita a próxima página do diretório. `files save <path> --from <local-file> --version <version>` realiza um salvamento verificado; `--version new` cria sem substituição. Um comando `omnitron --json files save` bem-sucedido retorna os metadados do arquivo com sua nova revisão. Use essa revisão para a próxima edição verificada. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` exigem uma versão observada explícita; o destino da renomeação deve manter o mesmo diretório pai. Use `files trash-list --root <id>` e `files restore <trash-id> --node <id>` para recuperação. `files mkdir <path> --root <id>` cria um diretório.

`files upload <path> --from <local-file> --root <id>` transmite chunks verificados em fluxo contínuo. `files download <path> --to <new-local-file> --root <id>` faz a preparação local e recusa sobrescrever. Após um upload ambíguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` inspecionam/reconciliam seu recibo no `--node` selecionado. O comando finish não pode publicar dados incompletos; o comando abort não pode descartar um recibo não resolvido em processo de commit.

## Clientes de API tipados {#typed-api-clients}

O mesmo serviço autenticado está disponível por meio de `IOmnitronFilesService` em
`@omnitron-dev/omnitron/dto/services`. Obtenha seu proxy `OmnitronFiles` por meio da sua
conexão autenticada existente do Netron; chamadas humanas exigem a mesma sessão de administrador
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

O trabalho retornado é um resultado de admissão, não um recibo de conclusão. Leia `transfers`
e use `controlTransfer` para pausar, retomar ou cancelar. Aguarde o estado **concluído** e
inspecione `cleanupPending` separadamente; `bytes === totalBytes` não confirma
restauração ou publicação. As capacidades podem mudar após a observação, portanto a admissão
e a execução validam o formato selecionado novamente.

| Contrato | Significado |
| --- | --- |
| `FileLocation` | Nó registrado, raiz exportada e caminho relativo à raiz |
| `FileRoot`, `FileEntry` | Política da raiz e metadados/versão observados; metadados não concedem autoridade |
| `FileDocument` | Conteúdo UTF-8 limitado, BOM e versão usados para salvamentos verificados |
| `FileArchiveCapabilities` | Formatos observados do nó, modos de saída suportados e limitações |
| `FileTransfer` | Fase durável, progresso, evidência de publicação, erros e estado de limpeza |

`FILE_ARCHIVE_FORMATS` lista os formatos do protocolo; não afirma que eles estão instalados
em um nó. `fileNameError` e `fileStructureError` dão suporte à validação consultiva na UI;
o nó impõe de forma independente as verificações de nome, estrutura e autorização.

## Referências de design e pontos de extensão {#design-references-and-extension-points}

O modelo de interação compara gerenciadores representativos em ambientes de desktop, terminal e navegador; não se trata de uma tentativa de inventariar todos os gerenciadores de arquivos.

| Referência | Princípio aplicado |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [fila de transferência](https://winscp.net/eng/docs/ui_queue) | Painéis independentes, origem/destino explícitos, progresso em segundo plano |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operações em dois painéis e trabalho servidor para servidor |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navegação produtiva por teclado e edição integrada |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Abas, navegação rápida e detalhamento progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Clareza de origem/destino e visualizações independentes |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Um workspace no navegador que combina navegação, transferência e edição |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identidade remota visível durante a edição |

O Prism fornece abas com controles de fechamento individuais, viewports de tabela, caixas de diálogo de confirmação, tema e layout da aplicação. O MUI fornece tabelas, menus, breadcrumbs, caixas de diálogo responsivas e controles acessíveis. O CodeMirror fornece o mecanismo de edição de código carregado sob demanda, em vez de um segundo editor de texto rico. Nenhum pacote compartilhado do Titan/Prism é reconstruído para adicionar o workspace.

O trabalho futuro é deliberadamente separado do contrato da v1: transferência binária autenticada direta, reconciliação persistente de uploads via navegador, comparação/sincronização de diretórios, busca indexada recursiva, retenção/cotas configuráveis de lixeira, codecs de visualização mais avançados e concessões delegadas opcionais por raiz para agentes. O acesso de agentes deve ser uma atenuação explícita da autoridade humana, e não um token de administrador entregue a um SDK de provedor. Consulte [arquitetura de agentes](./agents.md) e [acesso](./access.md).

Snapshots de arquivo compactado e tarefas de restauração ativos bloqueiam o handoff do backend até serem concluídos. O encerramento do daemon cancela e drena seus subprocessos antes de fechar o repositório privado de staging.
