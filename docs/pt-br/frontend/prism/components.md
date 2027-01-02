---
sidebar_position: 2
id: "pt-br/frontend/prism/components"
slug: "/pt-br/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referência por componente para os widgets no Prism."
locale: "pt-br"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Catálogo de componentes {#components-catalog}

Escolha uma tarefa, teste o exemplo e abra **Código-fonte** para inspecionar o TypeScript.
A referência continua disponível com o JavaScript desabilitado.

| Tarefa | Ir para |
| --- | --- |
| Explicar um erro ou mostrar progresso | [Status e feedback](#status--feedback) |
| Oferecer um recarregamento sem perder um rascunho | [Avisos de atualização](#update-notices) |
| Apresentar registros | [Exibição de dados](#data-display) |
| Navegar entre telas | [Navegação](#navigation) |
| Coletar entrada de dados | [Formulários](#input--form) |
| Organizar uma página | [Utilitários de layout](#layout--utility) ou [layouts de página](./layouts.md) |
| Montar uma área de trabalho de documentos | [Layout de documentos](#doclayout) ou [áreas de trabalho de pesquisa](./research.md) |

Use [blocos](./blocks.md) para seções de tela completas.
Verifique as [importações](#per-component-subpaths) e o [comportamento de teclado](#accessibility--across-the-catalog)
antes de integrar um componente.

## Status e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este exemplo começa em um estado válido. Selecione **Mostrar erro de validação** para inspecionar o
`FormAlert`; a mensagem pertence a este exemplo.

<PrismExample example="alert" hydrate="visible" locale="pt-br" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Define ícone e cor |
| `title` | `ReactNode` | — | Linha inicial em negrito |
| `onClose` | `() => void` | — | Callback de fechamento (renderiza o botão de fechar apenas quando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Substitui (ou `false` para ocultar) |
| `closable` | `boolean` | `false` | Exibe o botão de fechar (obrigatório para que `onClose` renderize um botão) |

**`<FormAlert>`** é a superfície canônica para erros de formulário **inline**
— toast/snackbar é reservado para eventos transitórios em segundo plano.
Por padrão, usa `severity="error"`; passe a mensagem como
**children** (não há uma prop `error`). Quando `autoScroll` está habilitado, ele
respeita `prefers-reduced-motion: reduce` (usando `behavior: 'instant'` em vez
de `'smooth'`). Combine com
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Avisos de atualização {#update-notices}

Mantenha o editor montado quando um novo build chegar. Crie um monitor por
aplicação e renderize seu aviso acima do roteador. O leitor pertence à
sua aplicação. Neste exemplo, o servidor publica `{ "version": "…" }`
em `/build.json` e o HTML contém uma tag `<meta name="build">` correspondente.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

O leitor acima apenas compara IDs de build. Para manutenção, use um endpoint
de status confiável que autorize ou encerre explicitamente o bloqueio (hold). Decida como
exibir cada estado antes de habilitar uma resposta bloqueante.

| Snapshot | O que o usuário vê | Quando muda |
| --- | --- | --- |
| `current` | Nenhum aviso | Também é o snapshot inicial do servidor, antes da primeira leitura. |
| `scheduled` | Um anúncio não bloqueante | O campo opcional `checkAt` em milissegundos de época solicita outra leitura. Atingi-lo não inicia um bloqueio. |
| `holding` | Um modal com um `title` obrigatório | Um status verificado ou `updates.hold(data)` após uma recusa de manutenção autenticada. |
| `unconfirmed` | O aviso bloqueante permanece aberto | Uma leitura falhou ou a conectividade foi perdida durante o bloqueio. Ofereça `updates.refresh()`. |
| `available` / `load-error` | Um aviso não bloqueante com a ação fornecida por você | Um build diferente ou um erro de pré-carregamento do Vite. Um erro de recurso sozinho não comprova uma atualização. |

`useUpdateMonitor` inicia e libera o observador junto com seu componente.
Os intervalos padrão são de 60 segundos normalmente e 5 segundos enquanto bloqueado.
As leituras expiram após 5 segundos. Abas ocultas ou offline interrompem o polling e
verificam novamente ao retornar. Uma falha de leitura por si só não pode limpar um bloqueio. Mantenha o
formulário montado atrás do modal. A tecla Escape e cliques no fundo não podem dispensá-lo.
O monitor nunca recarrega a aba nem tenta repetir uma operação do usuário.
Para inicializar o monitor em um módulo de bootstrap inicial ou em código neutro de servidor
sem incluir React ou MUI, importe `createUpdateMonitor` (e seus tipos
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
de `@omnitron-dev/prism/update-monitor` — ele exporta exatamente a mesma factory
que `@omnitron-dev/prism/components/alert`, mantendo `useUpdateMonitor` e
`UpdateNotice` dentro do ponto de entrada de UI.
Veja como o [Console lida com uma rota com falha](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` também exporta `<NotificationCenter>`, uma
caixa de diálogo de notificações acessível por teclado usada pelo Console e por áreas
de trabalho de pesquisa colaborativas. Abrir o diálogo nunca marca os itens como lidos automaticamente;
o host fornece os `items: NotificationCenterItem[]` autorizados e paginados,
`unreadCount`, o estado de filtro `unreadOnly`, os callbacks `onOpenItem`, `onMarkRead` e o
opcional `onMarkAllRead`.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="pt-br" />

Notificações globais transitórias. `<PrismProvider>` **não** monta um
host de snackbar automaticamente — envolva sua aplicação com `<SnackbarProvider>` (de
`@omnitron-dev/prism/components/snackbar` ou `@omnitron-dev/prism`) antes de
chamar `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Tipo | Padrão |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` do MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` também expõe os atalhos `success` / `error` / `warning` /
`info` / `close`. Configure `defaultDuration`, `defaultPosition`
e `sx` em `<SnackbarProvider>` (`maxSnackbars` é declarado no tipo das props
por compatibilidade, mas ignorado em tempo de execução: no máximo um snackbar é renderizado por
vez, e cada `show()` substitui o atual).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pt-br" />

`<ConfirmDialog>` é um componente controlado — passe `open` /
`onClose` / `onConfirm` (não existe um hook `useConfirmDialog`):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` pode ser assíncrono — passe `loading` para exibir um spinner
enquanto é resolvido. Internamente, `<ConfirmDialog>` protege tanto `onConfirm` quanto
`onClose` com uma ref síncrona `acting` para que cliques duplos rápidos ou callbacks
reentrantes sejam ignorados antes que o React aplique o estado desabilitado, suprime repetições
de `Enter` pressionado (`event.repeat`) em `DialogActions`, e move o foco para
`[role="dialog"]` em `useLayoutEffect` sempre que `open && loading` desabilitar um
botão de ação focado — ou quando `disabled` revogar a confirmação enquanto **Confirmar**
estiver em foco (mantendo **Cancelar** em foco se **Cancelar** estivesse focado) — para que o foco nunca
caia em `document.body` (mantendo `Escape` retido dentro do diálogo mesmo em
rejeição imediata ou mudanças de permissão no meio da revisão). Uma predefinição `<DeleteDialog>` também é exportada. Passe
`mobileSheet` (padrão `false`) em `<ConfirmDialog>` ou `<DeleteDialog>` — ou
aplique o auxiliar exportado `mobileDialogSheetSx` de
`@omnitron-dev/prism/components/confirm-dialog` em um `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`
personalizado do MUI — para renderizar um bottom sheet abaixo de `sm` (até `90dvh`, ciente de safe-area e
`env(keyboard-inset-height)`, com conteúdo rolável e ações com quebra de linha), mantendo desktop, `fullScreen`
e `scroll="body"` inalterados.

For long operational reviews, ops — traduzindo:
Para revisões operacionais longas em que o título e os botões de decisão devem permanecer
visíveis durante a rolagem das evidências, `@omnitron-dev/prism/components/confirm-dialog`
também exporta `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Omita `onClose` enquanto uma revisão não puder ser dispensada com segurança; o foco retorna ao
gatilho após a saída via `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="pt-br" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip padrão do MUI integrado ao tema do Prism. Envolva um
único elemento filho (não um fragmento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pt-br" />

Barra de carregamento em tela inteira — o uso típico é como fallback do Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passe `portal` para renderizar por meio de um portal ou substitua o
indicador de progresso via `slots.progress` / `slotProps.progress`.
`SplashScreen` (tela inteira com identidade visual) e `Spinner` (inline) também são
exportados.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pt-br" />

Espaço reservado animado enquanto os dados carregam.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` envolve o Skeleton do MUI (`variant`: `text` /
`circular` / `rectangular`). Para espaços reservados compostos, use os
componentes dedicados exportados `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pt-br" />

Cartão amigável para estado vazio. Use em todas as listas que possam ficar vazias.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

`illustration` e `icon` aceitam um `ReactNode` (não há
ilustrações nomeadas integradas). `icon` é renderizado dentro de um
contêiner circular colorido; `illustration` é renderizado como está.
`SearchEmptyContent` e `LoadingEmptyContent` são variantes
predefinidas.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="pt-br" />

`fallback` recebe um único objeto `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Captura erros síncronos de renderização. Não captura erros assíncronos ou de manipuladores
de eventos — estes passam pelos manipuladores globais de erro de `window`.
Omita `fallback` para usar a tela de erro integrada (com detalhes da stack em modo de desenvolvimento).

Posicione um limite de rota ao redor do outlet e mantenha os editores persistentes
fora dele. Se um novo valor em `resetKeys` causar a falha, o limite
exibirá o fallback uma vez. Uma alteração subsequente nas chaves redefine um
fallback já visível. Isso evita tentar novamente a rota com falha durante
a mesma atualização.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="pt-br" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Variantes lineares e circulares; modos determinado e indeterminado.
(Não existe uma única exportação `<Progress>` — escolha o
componente específico.)

`CountdownRing` faz contagem regressiva até um **prazo final** (`Date` ou string
ISO), e não por uma duração: ele sobrevive a uma remontagem e a uma
aba em segundo plano, situações em que um temporizador de duração falha.
`totalMs` é apenas o denominador da fração preenchida — omita-o
e o anel começará cheio. Ele muda para `warningColor` abaixo de
`warningThresholdMs` e para `expiredColor` após o prazo final.

## Exibição de dados {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="pt-br" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` recebe `label` e `value` (ambos obrigatórios), além de
`change` (uma porcentagem, renderizada com direção), `icon`,
`color`, `subtitle` e `loading`. Ele estende
`Omit<CardProps, 'children'>`, portanto `title` é uma prop válida —
herdada de `Card` —, mas corresponde ao *cabeçalho do card*, e não à
estatística. Um bloco que recebe `title` e `total` renderiza um cabeçalho com uma
estatística vazia abaixo dele, motivo pelo qual o par errado não parece
quebrado à primeira vista. Em contêineres estreitos, `StatCard` usa uma
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando `icon` é fornecido): a coluna de texto quebra de forma limpa (`minWidth: 0`,
`overflowWrap: 'anywhere'`), os skeletons de carregamento respeitam o limite de `maxWidth: '100%'` e
o wrapper decorativo de `icon` (`aria-hidden="true"`) é ocultado automaticamente abaixo de
`10rem`.

| Prop | Tipo | Padrão | Notas |
| ---- | ---- | ------ | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título do cabeçalho do card |
| `subheader` | `ReactNode` | — | Subtítulo do cabeçalho do card |
| `headerAction` | `ReactNode` | — | Slot superior direito do cabeçalho |
| `actions` | `ReactNode` | — | Linha de ações do rodapé |
| `disablePadding` | `boolean` | `false` | Remove o preenchimento interno do conteúdo |

`Card` estende o `Card` do MUI, portanto as props do MUI (`onClick`, `elevation`,
`sx`, …) são repassadas diretamente. `CardSection` e `StatCard` também são
exportados. Cards geralmente são organizados em um `<Grid>` — o `<Card>`
em si não gerencia o layout.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="pt-br" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tipo | Padrão | Notas |
| ---- | ---- | ------ | ----- |
| `src` | `string` | — | URL da imagem; usa as iniciais como fallback |
| `name` | `string` | — | Usado para as iniciais + texto alternativo (`alt`) |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Ponto indicador de status |
| `badge` | `ReactNode` | — | Badge de canto (por exemplo, contagem) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

O fallback é **determinístico** — o mesmo nome sempre produz
a mesma cor e as mesmas iniciais, de modo que os usuários sejam visualmente identificáveis
mesmo sem fotos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pt-br" />

`<Badge>` encapsula o `Badge` do MUI (use `badgeContent` / `variant="dot"`).
Para uma sobreposição de contagem, o helper `<CountBadge>` (com `count` /
`max`) é mais ergonômico; `<StatusDot>` renderiza um ponto de status
isolado:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` limita o valor exibido com um sufixo `+` (`99+`);
`variant="dot"` exibe um ponto colorido sem número.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pt-br" />

A tabela de baixo nível. Para a maioria das tabelas de aplicação, prefira
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (reexportado de `components/admin-filters`),
que adicionam filtragem, ordenação, paginação e ações de linha.

`<Table>` é orientado a configuração — passe `columns` + `data` (não é
uma composição no estilo MUI de `<TableRow>` / `<TableCell>`):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

A partir do Prism 0.4.13, defina `rowHeader: true` na coluna que identifica cada registro. Suas células tornam-se cabeçalhos de linha nativos, permitindo que um leitor de tela identifique o registro ao ler uma medida em outra coluna.
O componente também oferece suporte às props `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderizando um `<tbody>`
rotulado por grupo na página atual, com linhas `data-group-header` não selecionáveis
ignoradas pela navegação por setas do `TableViewport` e excluídas das
contagens de paginação, preservando os índices originais da página nos callbacks de linha)
e `loading` (consulte `TableProps`). Tanto `Table` quanto `AdminDataTable` utilizam um
`TableViewport` delimitado e focável via teclado com um `scrollLabel` localizável.
A paginação permanece fora da região de rolagem e se adapta à largura do contêiner
(ocultando o seletor de linhas por página quando `onRowsPerPageChange` é omitido,
removendo duplicatas do tamanho de página ativo e redefinindo o foco móvel do menu de paginação
ao reabrir);
`maxHeight` limita as linhas. Células de cabeçalho fixo usam uma superfície opaca do tema.
Linhas com `onRowClick` aceitam `Enter` e `Space` sem repetição quando a própria linha
está focada (ignorando `event.repeat` de tecla pressionada continuamente); eventos de teclado provenientes de
controles interativos aninhados (incluindo `[role="combobox"]` e `[role="option"]`)
mantêm seu comportamento original.

Use `TableColumn.minWidth` ou a prop `sx` da tabela para manter colunas legíveis.
`AdminDataTable` aceita `minWidth` para a tabela e `ColumnDef.minWidth` para
colunas individuais. Para uma tabela MUI composta, reutilize a mesma viewport diretamente:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenha a paginação fora de `TableViewport`. Ela fornece a região de rolagem, não os dados
de linha, a ordenação ou uma segunda implementação de paginação.

Para comparações numéricas em uma faixa compartilhada em que usuários de leitores de tela e leitores
videntes precisam de valores exatos junto aos marcadores visuais, `@omnitron-dev/prism/components/table`
(também reexportado de `@omnitron-dev/prism/components` e da raiz) exporta
`ComparisonScale` (com `ComparisonScaleProps` e `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` renderiza uma `<table>` nativa com cabeçalhos de linha, uma trilha
SVG decorativa de gráfico de pontos (`aria-hidden="true"`) e valores em `<bdi>`. Cada linha usa
uma de quatro formas distintas de marcador (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` é renderizado no início da faixa, `null` renderiza `missingLabel` (padrão
`'—'`) sem marcador, e limites inválidos, IDs duplicados, formas não suportadas ou
valores fora da faixa lançam `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (também
reexportado de `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` e `@omnitron-dev/prism`) fornece uma
tabela administrativa paginada no servidor, ordenável e selecionável, construída sobre
`TableViewport` com separação explícita de estado de leitura para que linhas obsoletas e totais
prematuros nunca vazem entre alterações de consulta ou autorização.

| Estado | Props | Comportamento renderizado |
| --- | --- | --- |
| Primeira leitura ou mudança de escopo | `loading={true}` (tem precedência sobre `refreshing`) | Define `aria-busy="true"` na tabela, renderiza um rótulo `role="status"` (`loadingLabel`, padrão `'Loading data…'`) fora da tabela ocupada, exibe linhas skeleton com `aria-hidden` e oculta linhas anteriores, `loadError`, `renderExpanded`, `bulkActions` e `TablePagination` (suprimindo totais prematuros `0–0 of 0`). |
| Atualização da mesma página autorizada | `refreshing={true}` com `data` confirmado (`loading={false}`) | Define `aria-busy="true"`, anuncia `refreshingLabel` (padrão `'Refreshing data…'`, com quebra de linha limpa em viewports estreitas) fora da tabela, mantém as linhas e o intervalo atuais visíveis em modo somente leitura, desabilita ordenação, seleção, navegação por teclado do `TableViewport` e paginação (fechando imediatamente qualquer menu de linhas por página aberto em portal via `<TablePagination key={busy ? 'pending' : 'ready'}>`), oculta `bulkActions` e `loadError` parcial, define `inert` em `<tbody>`, renderiza linhas de detalhes expandidas como elementos irmãos planos `<TableRow key="detail:...">` (de modo que expandir, recolher ou ordenar linhas preserva controles focados e edições não salvas sem remontar a linha principal), estaciona o foco de teclado de uma linha com chave, linha de detalhe expandida com chave (`rowKey` ou `row.id != null` / `data-keyed`, mantendo linhas interativas com `tabIndex={-1}`), controle de cabeçalho desabilitado (`<StyledTableHead>`) ou ação em lote que desaparece no `TableViewport` (`[role="region"]`) — deixando a restauração de foco para diálogos em portal abertos a partir de ações em lote — e restaura o foco para esse exato nó do DOM após uma atualização limpa (cancelando a restauração em mudanças de paginação/ordenação, interação do usuário ou linha ausente), além de bloquear ativação por ponteiro, clique, alteração, envio e teclado vinda de **portais React** dentro de células ou linhas expandidas (mantendo `Tab` e `Escape` ativos para movimentação de foco e fechamento). |
| Atualização sem linhas utilizáveis | `refreshing={true}` com `data={[]}` | Renderiza apenas o status `refreshingLabel` e skeletons com `aria-hidden`; oculta `emptyMessage`, `loadError`, paginação e `Previous page`. |
| Consulta vazia confirmada | `data={[]}`, `total={0}`, `!loading && !refreshing`, sem `loadError` | Renderiza `<EmptyIcon />` e `emptyMessage` (`role="status"`), sem intervalo de paginação e com cabeçalhos de ordenação simples não interativos. |
| Página posterior vazia | `data={[]}`, `total > 0`, `!loading && !refreshing`, sem `loadError` | Anuncia `paginationLabels.emptyPage` (padrão `'No rows on this page'`) e renderiza um botão focável `Previous page` (`paginationLabels.previousPage`) quando `page > 0` sem um intervalo enganoso. |
| Falha na leitura | `loadError` não vazio, `!loading && !refreshing` | Com `data={[]}`: exibe `loadErrorLabels.empty` (`'Could not load this data'`) + detalhe do erro, suprime `emptyMessage` e a paginação, e mantém `Previous page` habilitado quando `page > 0`. Com `data.length > 0`: renderiza um banner de aviso (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) acima das linhas existentes. |

`AdminDataTable` não mantém cache interno de páginas anteriores. Passe `viewportRef`
(`Ref<HTMLDivElement>`) para referenciar a região de rolagem persistente `TableViewport`
(excluindo a paginação) entre estados de carregamento, atualização, vazio e erro —
por exemplo, como `fallbackFocusRef` de uma sobreposição quando uma linha de abertura sai da
tabela enquanto um painel de detalhes está aberto. Dentro de um `TableViewport`
rolável horizontalmente, controles `:focus-visible` (`button`, `a[href]`,
`[role="button"]`) cuja caixa ou anel de foco esteja cortado em qualquer borda horizontal
rolam para a área visível horizontalmente (`behavior: 'instant'`, tanto em LTR quanto em RTL)
sem rolar a página nem mover o foco novamente (ignorado durante a restauração programática
de foco após atualização). Sua barra de ferramentas de ações em lote usa quebra flexível com
`marginInlineEnd: 'auto'` na contagem de selecionados e `scrollMarginBlock: '6px'`
nos controles da barra em lote e da paginação, de modo que as ações em lote quebrem de forma limpa em
LTR e RTL a `320px` e 200% de tamanho de texto sem cortar anéis de foco; além disso,
limpar a seleção, excluir todas as linhas ou atualizar retorna o foco de um botão
em lote removido para `TableViewport`, a menos que o foco tenha se movido para outro lugar. Seu
controle de paginação oculta o seletor de tamanho de página quando `onPageSizeChange` é omitido,
remove duplicatas do `pageSize` ativo, redefine o foco do menu ao reabrir, fecha menus de
tamanho de página abertos se uma leitura os interromper, estaciona o foco de paginação iniciado via
teclado em `TableViewport` enquanto estiver em `busy`/`loading` e restaura o foco para o
botão de paginação correspondente assim que a página solicitada chegar (ou para o botão de página vazia
**Previous page** quando uma página posterior ficar vazia). Habilite
`refreshing` **somente** quando o usuário autenticado, as permissões, o workspace,
os filtros, a ordenação e a página permanecerem inalterados. Sempre que qualquer um desses mudar, limpe
`data` anterior, `total`, `selectedKeys`, menus de linha abertos e `loadError`, defina
`loading={true}` e descarte respostas tardias de requisições substituídas.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pt-br" />

Wrapper do ApexCharts com padrões sensíveis ao tema.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` mescla suas substituições aos padrões com tema do Prism (cores, linhas de grade, tooltips, fontes). Sempre passe por ele em vez de passar opções brutas do ApexCharts — isso mantém o tema consistente.

A entrada autônoma `components/chart` mantém os gráficos fora do barrel principal de componentes de uma aplicação. A biblioteca de plotagem é carregada de forma preguiçosa. Alturas numéricas reservam o espaço do gráfico durante o carregamento; o wrapper pode encolher dentro de áreas de trabalho flex/grid. Tooltips e legendas herdam o tema ativo, incluindo prefixos personalizados de variáveis CSS. `prefers-reduced-motion` desativa as animações mesmo que o chamador as habilite.

Para séries temporais operacionais, use linhas retas, unidades explícitas e rótulos de horário local/UTC. `ChartSeries` aceita `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` e `Array<{ x: string | number; y: [number, number] | null }>` (para intervalos de `rangeBar` e `rangeArea`, enquanto `number[]` no nível superior permanece numérico para gráficos de pizza/rosca). Use `null` (`y: null`) para amostras ausentes; não substitua por zero nem conecte lacunas longas. Forneça um nome acessível (`role="img"`, `aria-label`) e uma alternativa tabular quando valores exatos importarem. Os controles de seleção devem ser botões comuns operáveis por teclado fora da imagem. `ChartLegends` quebra rótulos longos em várias linhas.

Valores de `type` suportados: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Não há um tipo `column` — use `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pt-br" />

Os slides são passados como **children** (não como uma prop de array `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` (slides) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="pt-br" />

Controle o estado de abertura/índice com `useLightbox` e, em seguida, faça o spread de `getLightboxProps()` em `<Lightbox>` (que recebe um array `slides`). Não há prop `controller`:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Navegação por teclado (setas, Esc), controles de zoom, miniaturas, contador e botões opcionais de download/compartilhamento.

### Seletor de pontos no mapa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pt-br" />

Escolha um ponto na camada GeoJSON local, mova o mapa ou limpe a seleção. O exemplo é executado com o worker de mapa empacotado e seus próprios dados.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="pt-br" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Adiciona: contêiner de proporção via `ratio` (sem deslocamento de layout), fallback em caso de erro (URL `fallbackSrc` ou um `fallback` ReactNode), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderizado mesmo ao exibir `fallback` ou quando `src`/`srcSet` estiverem vazios), carregamento preguiçoso por padrão (desative com `disableLazy`) e um `placeholder` opcional de carregamento. (`ratio` é o nome da prop — não `aspectRatio`.) Atualizações de origem (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) avançam uma geração de renderização interna que remonta o `<img>` subjacente de forma síncrona e ignora callbacks `onLoad`/`onError` obsoletos de requisições substituídas, evitando flashes de pixels desatualizados em transições rápidas `A → B → A`.

Para superfícies interativas de upload/alteração de avatar ou banner, importe `<ImageAction>` (junto com `Image` e `ImageWithDefault`) de `@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` envolve `<Image>` em um único `ButtonBase` acessível com um `CameraIcon` centralizado (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); mantenha qualquer ação de remoção como um botão irmão em vez de aninhar elementos interativos dentro dele.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="pt-br" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Cada tag é `{ id, name, slug, postCount, … }`; a nuvem dimensiona as tags proporcionalmente a `postCount`. `variant="list"` renderiza uma lista classificada em vez da nuvem. `onTagClick` recebe o objeto completo da tag.

## Navegação {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="pt-br" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Tipo | Padrão | Notas |
| ---- | ---- | ------ | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | A trilha de breadcrumbs |
| `heading` | `string` | — | Título da página acima dos breadcrumbs |
| `activeLast` | `boolean` | `false` | Mantém o último breadcrumb clicável |
| `backHref` | `string` | — | Exibe uma seta de voltar antes do título |
| `action` | `ReactNode` | — | Slot de ação à direita |
| `linkComponent` | `ElementType` | — | `Link` do roteador para navegação no lado do cliente |

Passe `linkComponent` (por exemplo, `Link` do react-router) para manter os links de breadcrumb no lado do cliente. Dê destinos reais aos itens ancestrais e deixe a página atual sem um `href`. A página atual é anunciada com `aria-current="page"`. Os links de voltar, breadcrumb e overflow recolhido aplicam um tamanho mínimo de alvo interativo de `24 × 24` px. Este site inclui a correção do Prism que mantém ambos os níveis legíveis no tema ativo antes da hidratação.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pt-br" />

Menu suspenso. Combina com `<IconButton>` ou qualquer gatilho:

`<Menu>` é orientado por configuração — passe `items` (um `MenuItemDef[]`) e controle o estado de abertura/âncora com o hook `useMenu`. Não há componentes filhos `<MenuItem>` / `<MenuDivider>`:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Formato do item: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Uma variante `<ContextMenu>` também é exportada para menus de clique com o botão direito.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pt-br" />

Menu suspenso em várias colunas para sites com navegação profunda. É orientado por configuração — passe um array `data` (não há componente filho `<MegaMenuColumn>`). Use `MegaMenu` (automático) ou as variantes explícitas `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="pt-br" />

Cards compactos para hubs de navegação. `<NavCard>` navega via `to` + `linkComponent` (não `href`); `icon` é um `ReactNode`. `<NavCardGrid>` quebra linha automaticamente com base em `minTileWidth` (não em uma contagem fixa de `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="pt-br" />

Construtor de navegação da barra lateral. O `<DashboardLayout>` usa isso internamente; você pode usá-lo de forma autônoma:

Orientado por uma prop `data` — um array de seções, cada uma com um `subheader` opcional e um array `items` (o estado ativo é derivado do roteador automaticamente):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

Passe elementos de ícone React diretamente ou passe chaves de ícone em string junto com um mapa `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (sem `render.navIcon`, chaves em string são renderizadas como texto literal).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` são as variantes explícitas de layout.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pt-br" />

Barra de carregamento no topo da página — exibida durante transições de rota. Passe a ela o `pathname` atual (e opcionalmente `search`) do roteador; ela é concluída quando esses valores mudam:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (padrão 100ms) evita flashes em transições rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pt-br" />

`<Stepper>` é orientado por configuração — passe um array `steps` (não há um componente `<Step>` separado):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Horizontal por padrão; passe `orientation="vertical"` para um stepper lateral. `StepperActions` + `useStepper` cobrem a conexão de avançar/voltar/redefinir.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pt-br" />

Não há um componente `<Tab>` separado. Passe um array `tabs` de `{ value, label, content }` ou componha filhos `<TabPanel>` — `<Tabs>` constrói a faixa de abas a partir de `value` / `label` de cada painel e renderiza o painel ativo. `onChange` recebe o novo valor diretamente.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

O hook `useTabs` gerencia o estado do valor ativo para você quando for necessário fora do componente. As substituições de tema `MuiTab` do Prism aplicam um contorno interno de foco por teclado (`outlineOffset: -4`) em `:focus-visible` / `.Mui-focusVisible` para que os anéis de foco não sejam cortados dentro de faixas de abas roláveis (`.MuiTabs-scroller`) em nenhuma das bordas sem alterar os alvos de clique.

Abas não controladas selecionam um item habilitado. Se todos os itens estiverem desabilitados, não haverá painel ativo. Abas controladas cujo `value` esteja ausente ou desabilitado também deixam todos os painéis embutidos inativos. Para uma pré-visualização somente leitura ou uma visualização aguardando hidratação, mantenha a seleção no estado controlado de `value` e `onChange` enquanto renderiza o conteúdo inicial fora da faixa de abas desabilitada (ou via um `panelId` externo); habilitar as abas ativa essa seleção. Passe `panelId` em um `TabItem` para vincular uma aba a um painel externo quando `content` for omitido e defina `compactBelow` (`Breakpoint | number`) para medir o slot flexível da faixa de abas (excluindo `action`) via `ResizeObserver` e alternar para um `NativeSelect` abaixo do limite — transferindo o foco de forma limpa na troca de modo, preservando a seleção sem disparar `onChange` e alternando os papéis dos painéis para `role="region"` (abas fecháveis permanecem como abas em todas as larguras).

Para abas individualmente fecháveis, defina `closable: true` em cada item e forneça `onClose(value)`. O ícone de fechar faz parte da aba, e **Delete** solicita o fechamento quando a aba tem foco. Clicar em fechar não seleciona uma aba inativa. `closeDisabled` suspende o fechamento mantendo a seleção disponível; `closeLabel` fornece um nome acessível localizado. As mesmas opções funcionam em filhos `TabPanel`. O fechamento é uma solicitação: o chamador é responsável pela confirmação e remoção, além da seleção no modo controlado. O foco se move para a próxima aba disponível após a remoção, ou para a aba anterior ao fechar a última — somente se o foco tiver permanecido na aba que está sendo fechada ou em `document.body`. Mover o foco para outro lugar (ou cancelar um fechamento adiado) cancela a restauração pendente de foco da aba para que uma remoção posterior nunca roube o foco. Quando todas as abas forem removidas, o chamador deve focar seu controle de criação ou outra próxima ação lógica. Abas padrão permanecem não fecháveis.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="pt-br" />

Envolva o conteúdo em `<ScrollSpyProvider>`, marque cada região rastreada com `<ScrollSpySection id="…">` e leia a seção visível no momento a partir do hook `useScrollSpy()` (`activeId`) para controlar sua própria navegação. Não há um widget de navegação completo `<ScrollSpy items={…}>`:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Rastreia qual seção está visível via `activeId`. Usado por páginas de documentação.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pt-br" />

Rola a janela de volta para o topo sempre que a rota muda — passe o `pathname` atual do roteador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Isso redefine a rolagem na navegação — não é um botão flutuante de "voltar ao topo". Para isso, veja o hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pt-br" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilização entre navegadores da rolagem nativa. Em um ponteiro fino, o polegar da barra fica transparente enquanto ocioso e aparece ao passar o cursor sobre o contêiner ou ao focar com o teclado dentro dele. A visibilidade não altera o tamanho da área de rolagem. Entrada por toque e modo de cores forçadas mantêm os controles nativos detectáveis.

`autoHide` tem padrão `true`; defina `autoHide={false}` para um polegar persistente. `hideScrollbar` ainda oculta explicitamente a barra preservando a rolagem. A linha de base de CSS compartilhada dá às regiões de overflow aninhadas o mesmo comportamento.

## Entrada e formulário {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

`Field` é um **namespace** de entradas integradas ao react-hook-form —
você usa `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
e não um único elemento polimórfico `<Field>`. Cada campo lê do
`FormProvider` do react-hook-form ao redor por meio de `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Os membros disponíveis incluem `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` e outros.

Cada campo de texto estende as props do `TextField` do MUI, além de:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Mapeia para o campo do react-hook-form (obrigatório) |
| `rules` | `RegisterOptions` | Regras de validação do react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Herdadas do `TextField` do MUI |

Quando você envolve o formulário em [`<SchemaProvider>`](./forms.md), as mensagens
do schema Zod fluem para os campos (com suporte a i18n); `rules`
permite sobrescrever por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pt-br" />

Um pequeno chip de status/categoria (não um `<label>` de formulário HTML). Use
`color` + `variant` para pílulas de status; `StatusLabel` e
`BooleanLabel` são predefinições:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

O ponto de entrada isolado é `@omnitron-dev/prism/components/label`. As variantes são
`soft` (padrão), `filled`, `outlined` e `inverted`. Rótulos `soft` coloridos
medem o contraste em relação ao seu preenchimento translúcido composto sobre a superfície
`paper` do tema, em vez de considerar apenas a cor do `paper`. Eles selecionam um tom com
contraste mínimo de 4,5:1 para texto pequeno, usando a escala tonal estendida do Prism quando
necessário. Isso também trata predefinições com papéis tonais invertidos no modo escuro. Rótulos
`inverted` usam sua superfície branca para a comparação.

As cores permanecem vinculadas às variáveis CSS do tema e ao prefixo personalizado. Paletas MUI
simples sem um tom adequado, ou cores de marca que só podem ser resolvidas pelo
navegador, recorrem ao texto semântico. `sx` pode sobrescrever a apresentação;
ao alterar a cor da superfície ou do texto, verifique o contraste resultante. Mantenha um
estado textual junto com a cor e use tamanhos de texto legíveis dentro de visualizações
em escala.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="pt-br" />

Campo de busca com debounce e botão de limpar:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Quando `debounce > 0`, `onChange` dispara após essa quantidade de ms depois que o
usuário para de digitar (recebendo a string bruta) — poupando você de
conectar `useDebounce` em cada ponto de chamada. Um botão de limpar já vem
integrado. `aria-label` nomeia o campo independentemente do placeholder;
`clearTooltip` nomeia o botão de limpar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pt-br" />

`<DateRangePicker>` é um diálogo controlado pelo
hook `useDateRangePicker` — faça o spread do retorno do hook nele
(as datas são valores Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` é `'input'` (padrão) ou `'calendar'`; passe
`translations` para localizar o diálogo (incluindo `loading`, `loadError` e
`retry` para o bundle sob demanda `@mui/x-date-pickers` carregado quando o
diálogo é aberto pela primeira vez — Escape e Cancelar permanecem habilitados durante o carregamento, Aplicar aguarda
até que os campos sejam carregados e validados, e uma falha no carregamento exibe um banner `role="alert"`
com um controle de Tentar novamente). Um `<DateRangeInput>` (o
formulário inline de dois campos, que abre o diálogo com Enter ou Espaço e sincroniza atualizações externas de
`startDate`/`endDate` mesmo durante o carregamento) também é exportado.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pt-br" />

Para entradas de "quanto tempo" (TTLs, timeouts). O valor é uma duração
**em segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` recebe um `number | null` (segundos). Quantidades personalizadas exigem um número
inteiro em `1..9999` (`/^\d+$/`); rascunhos vazios, zero, negativos, decimais, em notação científica ou
fora do intervalo permanecem inválidos sem emitir `onChange` — nem perder o foco
nem alterar a unidade de tempo reativa um valor válido antigo. Rascunhos inválidos renderizam uma
mensagem `role="alert"` visível vinculada via `aria-describedby`, definem a validação nativa
de restrição via `setCustomValidity` (bloqueando o envio do formulário com
`Enter`) e notificam `onValidityChange?: (valid: boolean) => void` de forma síncrona
para que formulários e diálogos pais possam desabilitar a confirmação enquanto for `false`. Atualizações
ecoadas pelo pai mantêm o modo personalizado editável mesmo quando os segundos correspondem a uma predefinição,
enquanto uma alteração externa de `value` substitui o rascunho sem arredondar
valores não representáveis (por exemplo, `1.5` horas exibe `1.5` e reporta
`onValidityChange(false)` até ser corrigido ou substituído por uma predefinição).

O seletor de unidade usa o `Select` com redefinição de foco do Prism (para que cancelar com
`Escape` e reabrir redefina o foco itinerante para a opção ativa), com dimensionamento responsivo
`min(...)` e `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'` para que
rótulos de unidade traduzidos longos e mensagens de validação `role="alert"` quebrem de forma limpa
em `320px` e tamanho de texto de 200% sem transbordamento horizontal. O grupo de predefinições
recebe `aria-label={labels?.title ?? 'Duration'}`, e a quebra flexível baseada em `rem`
mantém os controles sem cortes. Passe `labels`
(`DurationPickerLabels`) para localizar as legendas das predefinições (`presets`), strings das
unidades personalizadas (`hours`, `days`, `weeks`, `months`), nomes acessíveis dos campos
(`amount`, `unit`) e a mensagem de validação (`invalidAmount`, padrão
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pt-br" />

Dropdown de países ISO 3166 com bandeiras + busca. É
**livre de assets** — o consumidor fornece a lista `options` (e
opcionalmente um resolvedor `getFlagSrc`); o Prism não empacota nenhum dado
de países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

O valor / alteração é o código ISO 3166-1 alpha-2 em minúsculas (passe `null` para limpar,
e `worldwideValue` / `worldwideLabel` opcionais para uma opção global). Dentro
do seletor, cada nome de país é anunciado **uma vez** a partir do valor do campo e do
texto visível da opção (os contêineres da bandeira e do globo possuem `aria-hidden="true"` com
`alt=""`), os rótulos das opções quebram de forma limpa (`overflowWrap: 'anywhere'`) em `320px`
e tamanho de texto de 200%, e as legendas de código ISO usam contraste `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pt-br" />

Editor de rich-text baseado em TipTap e renderizador somente leitura. A
prop `toolbar` aceita uma **predefinição** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou uma configuração explícita
`{ items: [...] }` — não um array puro:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

As alterações são entregues de forma síncrona na transação do editor; aplique debounce em persistências ou pré-visualizações custosas no host, não no rascunho autoritativo.
Itens desabilitados da barra de ferramentas encaminham `disabled` diretamente para `ButtonBase` para que
comandos indisponíveis sejam ignorados na navegação por Tab e não possam ser ativados;
`useToolbarState` avalia `canUndo` e `canRedo` de forma independente para que uma pilha de desfazer
vazia nunca desabilite o refazer.

Para bundles menores quando uma rota não precisa de realce de sintaxe ou edição:

- Importe `Editor` de `@omnitron-dev/prism/components/editor/plain` para obter as
  mesmas predefinições de barra de ferramentas e blocos de código editáveis simples (preservando o atributo
  de linguagem do bloco de código) sem empacotar gramáticas lowlight nem o seletor de
  linguagem.
- Importe `TipTapRenderer` e `registerTipTapNode` de
  `@omnitron-dev/prism/components/tiptap-renderer` para exibição somente leitura
  sem trazer dependências do editor.

O formato de armazenamento é o documento JSON do TipTap — portável entre
edição e visualização, indexável para busca em texto completo e mais seguro que HTML bruto.
(A exportação do renderizador é `TipTapRenderer` — observe o T maiúsculo.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pt-br" />

Use o ponto de entrada dedicado para exibir documentos TipTap salvos, Markdown ou HTML. Importe a folha de estilos uma vez na entrada da aplicação se o conteúdo incluir código com realce de sintaxe. O renderizador seleciona o formato com base no conteúdo que recebe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passe um
`Link` integrado ao roteador para manter links internos no lado do cliente).

Ao renderizar Markdown e HTML sanitizado sem gramáticas de realce de sintaxe,
importe `MarkdownView` (com `MarkdownProps`) de
`@omnitron-dev/prism/components/markdown-view` — ele executa `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizados e oferece suporte a `embeddedMedia="text"`
e `math` opcional (carregando o KaTeX sob demanda junto com
`@omnitron-dev/prism/components/research/styles.css` para `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` e blocos cercados `math`/`latex`/`tex`, protegendo
valores monetários como `\$5` e copiando TeX limpo para a área de transferência)
enquanto omite `rehype-highlight` (`Markdown` em `content-renderer` envolve
`MarkdownView` com realce de sintaxe e compartilha a mesma prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pt-br" />

Paleta de comandos no estilo `Cmd+K`. Ela autogerencia o estado de abertura via
`triggerKey` (padrão `'k'` + a tecla meta da plataforma) — basta passar
`actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Cada ação tem o formato `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Faz correspondência aproximada (fuzzy match) por título + palavras-chave; teclas
de seta + Enter; Esc fecha. Passe `open` / `onOpenChange` para o
modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pt-br" />

Barra de ferramentas de filtros acima de tabelas administrativas — tipos de filtro `search`, `select`,
`multi-select`, `date-range`, `boolean` e `number-range`. O estado é centralizado: declare `filters` (um
`FilterConfig[]`), mantenha um único objeto `values` e atualize por meio de
um único `onChange`:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Cada filtro tem o formato `{ key, type, label, options?, … }`. O módulo
também exporta `AdminDataTable`, `StatusChip` e `AmountCell` para
superfícies de tabelas administrativas (ou importe apenas `AdminDataTable` de
`@omnitron-dev/prism/components/admin-filters/admin-data-table` e apenas `StatusChip`
de `@omnitron-dev/prism/components/admin-filters/status-chip` para manter
a barra de filtros completa e o barrel de ícones fora de um chunk de rota). Passe
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) em
`AdminDataTable` para localizar as caixas de seleção de linha e os anúncios de seleção.
(Não existe exportação `<AdminFilters>` nem recurso integrado para
salvar como visualização.) Os controles quebram de linha dentro da largura disponível. Um filtro `search`
cresce para aproveitar o espaço livre; controles de seleção e intervalo encolhem antes de
transbordar. Use um campo de busca com debounce por barra de ferramentas — edições pendentes com debounce
ficam vinculadas à sua `searchKey`, portanto alternar entre campos de busca, receber
atualizações externas de `values` ou chamar a redefinição cancela imediatamente edições pendentes
antigas, envios ecoados preservam teclas digitadas mais recentemente e o disparo mescla
os valores de filtro não relacionados à busca mais recentes sem reiniciar o temporizador de debounce em
renderizações de filtros não relacionados.

Intervalos de datas armazenam `<key>From` e `<key>To`; intervalos numéricos armazenam `<key>Min` e
`<key>Max`. Atualizar um intervalo de datas emite ambas as extremidades em um único `onChange`, preservando
outros valores de filtro. Passe `dateRangeTranslations` e
`dateRangePickerTranslations` em `<FilterToolbar>` para localizar entradas `date-range`
e popovers de calendário; um `placeholder` por filtro em uma entrada `date-range`
sobrescreve o placeholder compartilhado de intervalo de datas. Chips de alternância `boolean` expõem
`aria-pressed` e quebram de forma limpa via `multilineChipSx` (`minHeight: '2rem'`),
enquanto filtros `number-range` renderizam um `<fieldset>`/`<legend>` semântico com uma
grade auto-fit de campos `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) que permanecem legíveis em `320px` e tamanho de texto de 200%. Um intervalo
parcial, incluindo o zero numérico, conta como ativo e pode ser redefinido. `onReset` permite
que o host restaure seus próprios padrões.

## Layout e utilitários {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pt-br" />

Painel lateral — esquerda, direita, superior, inferior:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Use `width` para âncoras esquerda/direita e `height` para superior/inferior
(não há uma prop `size` predefinida). Variantes por meio da prop `variant`:
- `temporary` (padrão) — sobrepõe o conteúdo, fecha ao clicar no backdrop
- `persistent` — empurra o conteúdo
- `permanent` — sempre visível

Gavetas temporárias definem automaticamente `aria-labelledby` para o cabeçalho
`title` visível, a menos que você forneça `PaperProps['aria-label']` ou
`PaperProps['aria-labelledby']`. Passe `closeLabel` (padrão `'Close drawer'`) para
localizar o botão de fechar de `44×44` do cabeçalho; `transitionDuration={0}` é
aplicado automaticamente quando `prefers-reduced-motion: reduce` está ativo. Passe
`returnFocusRef` e `fallbackFocusRef` (seja uma única ref ou um array ordenado
de refs, como `[viewportRef, searchRef]`) para delegar a restauração de foco no
fechamento ao `useOverlayFocusReturn`, que verifica a visibilidade em relação ao
`visualViewport`, aos ancestrais com rolagem que recortam o elemento e aos irmãos
sobrepostos antes de escolher o primeiro alvo visível.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pt-br" />

Um wrapper de conteúdo com empilhamento vertical (`gap` consistente entre
seções, `fill` opcional). Ele **não** renderiza um cabeçalho de
título/breadcrumb — componha `<Breadcrumbs>` + um título acima dele, ou use um
layout. Para breadcrumbs, use o componente autônomo `<Breadcrumbs>` (acima):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

Use `DocSidebar` para páginas e `DocSectionNav` para títulos dentro da página
atual. Dê a cada página um ID estável e um `href` para que ela possa ser aberta
em outra aba. Passe o ID da página atual como `activeId`. Para um capítulo que
apenas agrupa tópicos, forneça seu `children` e omita `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Restaurar a página atual antes da ativação {#sidebar-position}

Com um layout estático do Lumen, o `DocSidebar` registra o inicializador para a
página atual automaticamente. Um índice personalizado pode usar o mesmo
comportamento. Coloque sua raiz **dentro** de um `nav` ou `aside` rolável. Use
um título e um ID de primeiro item estáveis no servidor e no cliente.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

O Lumen coleta um inicializador por documento. Ele respeita o foco do teclado,
alvos de fragmento na barra lateral e a rolagem manual de quem está lendo. O
hook de servidor retorna um objeto vazio sem um renderizador coletor ou quando
desabilitado. Com scripts desabilitados, o link atual permanece marcado e
utilizável.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pt-br" />

`<Accordion>` é orientado por configuração — passe um array `items` (não há um
filho `<Accordion.Item>`). Abre apenas um por vez por padrão; passe `multiple`
para permitir vários painéis abertos:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Formato do item: `{ id, title, subtitle?, content, icon?, disabled? }`.
Um wrapper de conveniência `<SimpleAccordion>` também é exportado; ele atribui
`id` e `aria-controls` determinísticos baseados em `useId()` no `AccordionSummary`,
mantendo intacto qualquer `id` externo de deep-link durante SSR e hidratação.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pt-br" />

O módulo `animate` exporta `AnimateBorder` — um `Box` com uma borda em
gradiente animada — e `MotionLazy`, um provedor que carrega sob demanda recursos
do framer-motion (não há um wrapper de entrada genérico
`<Animate type="fade-up">`):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="pt-br" />

Incorpora um SVG inline e aplica uma cor via máscara CSS (usa `currentColor` por
padrão — passe qualquer cor CSS, por exemplo um token do tema via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permite colorir ícones sem precisar exportar cópias para cada cor.

### Gaveta de configurações — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pt-br" />

Gaveta de configurações integrada ao aplicativo (modo de tema, layout,
predefinição de cor). Envolva o aplicativo com `<SettingsProvider>`, monte
`<SettingsDrawer>` uma única vez e abra-o por meio do hook `useSettingsDrawer`
— não há um componente único `<Settings>` com props `open`/`onClose`:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

O estado é mantido pela store de configurações do Prism (`useSettingsStore` de
`@omnitron-dev/prism/state`) — persistido em localStorage. Passe `labels` em
`<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`,
`mode`, `colorMode`, `light`, `dark`, `system`) para localizar o título da gaveta
(conectado ao `aria-labelledby` do paper), os controles do painel e os nomes dos
modos de tema.

### Registro de alterações — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pt-br" />

Renderiza um feed de alterações (não há um componente único `<Changelog>` —
componha um `<ChangelogTimeline>` com filhos `<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Acessibilidade — em todo o catálogo {#accessibility--across-the-catalog}

Todo componente interativo:

- **Gerenciamento de foco** — `useFocusTrap` em modais/gavetas,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) ao fechar.
- **Navegação por teclado** — completa para menus, abas, steppers, paleta de
  comandos e lightbox.
- **Papéis ARIA** — atributos `role` / `aria-*` corretos.
- **Texto para leitores de tela** — utilitário de estilo `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) para botões somente com
  ícone e indicadores com estado.
- **Movimento reduzido** — animações respeitam `prefers-reduced-motion`.

Botões / inputs / selects herdam a base de acessibilidade do MUI v9, que já vem
em conformidade com WCAG 2.1 AA por padrão.

## Refs (React 19) {#refs-react-19}

Todo componente do Prism expõe seu elemento DOM subjacente por meio da prop
padrão `ref`. O React 19 encaminha `ref` diretamente pelas props — **não há
nenhum wrapper `forwardRef`** para atravessar, e os pontos de chamada do
consumidor também não precisam de `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Componentes que expõem um handle imperativo anexam o tipo do handle por meio de
um campo `ref?: Ref<HandleType>` na sua interface de props — ergonomia idêntica
no ponto de chamada, sem cerimônia de `useImperativeHandle` no lado do
consumidor.

## Props de slot do MUI v9 {#mui-v9-slot-props}

Para componentes com suporte a slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), o Prism reexporta a API `slotProps` do MUI v9. As formas
legadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` ainda
funcionam para compatibilidade retroativa, mas emitem um aviso de
descontinuação no modo dev do MUI v9 — migre para
`slotProps={{ input: { … } }}` etc. à medida que você alterar cada consumidor.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

A mesma migração se aplica a Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) e Autocomplete
(`componentsProps` → `slotProps`).

## Importações de componentes {#per-component-subpaths}

Use o barrel de componentes para os controles abaixo. O [índice de pacotes](../../reference/api-index.mdx) lista pontos de entrada dedicados para recursos maiores, como o mapa e o editor de pesquisa.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Também exportados {#also-exported}

Estes são exportados por `@omnitron-dev/prism/components` e não tinham uma
entrada aqui. Listados com suas assinaturas reais em vez de exemplos inventados
— o que faltava era apenas saber que eles existem.

### Listas e layout {#lists-and-layout}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista virtualizada sobre `@tanstack/react-virtual`. Mede as linhas conforme são montadas, portanto **alturas variáveis funcionam** e uma linha pode expandir sem quebrar a rolagem. Mantenha `getKey` estável e passe um novo array `items` ao reordenar para que as medições em cache sobrevivam a rolagens e a re-renderizações não relacionadas do pai. Defina `maxHeight` quando o pai não tiver altura limitada, por exemplo dentro de um Dialog (aplica `contain: 'content'` em vez de `'strict'` para que viewports com altura automática permaneçam visíveis). `onEndReached` mede a distância real de rolagem em relação a `loadMoreThreshold` e dispara uma vez por passagem pelo limiar (e novamente quando uma cauda anexada permanecer dentro do intervalo) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envolve cada filho direto em uma célula de grade |
| `ContentRoot` | `div` estilizada | O contêiner tipográfico no qual o renderizador de conteúdo desenha |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegação de documentos](#doclayout) com uma barra compacta opcional |

### Conteúdo {#content}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (em `@omnitron-dev/prism/components` e `content-renderer`) adiciona realce de sintaxe; `MarkdownView` é exportado **apenas** de `@omnitron-dev/prism/components/markdown-view` (não de `@omnitron-dev/prism/components`) e renderiza Markdown + HTML sanitizados sem gramáticas de realce; ambos aceitam `math` para carregamento tardio do KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Um emoji de um conjunto sem carregar o conjunto de dados do seletor (subcaminho autônomo `@omnitron-dev/prism/components/emoji`; o estado de falha de SVG do Twemoji permanece isolado por glifo `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Bandeira de país usada por `CountrySelect` / `Field.CountrySelect`. Para uso autônomo, defina um `alt` localizado (omiti-lo recorre ao `code` em maiúsculas, enquanto `alt=""` explícito mantém o ícone decorativo mesmo com `code`); se `src` estiver ausente ou falhar ao carregar, uma bandeira nomeada mantém `role="img"` e `aria-label` no `<span>` de fallback com um SVG de globo `aria-hidden="true" focusable="false"`, e alterar `src` redefine o estado de erro |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recorre a um ícone quando a origem falha |

### Feedback e sobreposições {#feedback-and-overlays}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro do fluxo em vez de na borda da página. Para erros de formulário, veja a política em [Formulários](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sem o provedor — para uma superfície que não tenha `<PrismProvider>` acima dela |
| `CustomPopover` | `{ … }` | O popover para o qual `usePopover()` foi construído |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares sobrepostos com contagem de excedentes |

### Gráficos {#charts}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Linhas de legenda, utilizáveis fora de um gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto em formato de gráfico |

### Componentes internos de navegação {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
compõem a API de navegação e estão documentados acima. As partes a partir das
quais eles são montados — `Nav`, `NavList`, `NavSubList`, `NavItem`,
`NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`,
`NavSubheader` — são exportadas para que um projeto possa construir um formato
de navegação que as quatro predefinições não cubram. Recorra a elas somente
nesse caso; as predefinições já trazem o comportamento de acessibilidade.

### Em outros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` têm sua própria
página: [Mapas](./maps.md). Os inputs `Field.*` estão em [Formulários](./forms.md).

## Documentos de pesquisa {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

`@omnitron-dev/prism/components/research` adiciona um caminho de Markdown que preserva a origem → documento tipado → React (e exporta `ResearchDiagram` de forma independente, com suporte a `embeddedMedia?: 'inline' | 'text'` para aceitar fluxogramas estritamente somente texto antes de carregar o Mermaid, mantendo motores que não são Mermaid como blocos de código-fonte). Importe `@omnitron-dev/prism/components/research/styles.css` uma vez. Ele oferece suporte a GFM, âncoras de título Unicode estáveis, avisos (admonitions), abas, KaTeX e diagramas Mermaid estritos. `parseResearchMarkdown(source, documentId)` retorna a árvore do documento, o sumário de títulos e os diagnósticos; os atributos dos nós mantêm as posições de origem.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Use `$...$` / `$$...$$` para fórmulas matemáticas, um bloco cercado `mermaid` para diagramas e um bloco cercado `prism` contendo `{"type":"quantity","version":1,"props":{"value":3}}` para um widget registrado. `:::note`, `:::warning` e `:::tabs` com `:::tab{label="..."}` aninhado usam sintaxe de diretivas. Widgets personalizados são componentes React comuns pertencentes ao host, com validação explícita e versionada de props. O código-fonte não pode importar JavaScript, registrar componentes nem conceder acesso. Os registros pertencem a cada documento, não a um estado global do processo. `TipTapRenderer` também expõe `nodeRenderers` e `inheritRegisteredNodes`; registros globais existentes continuam suportados por padrão, enquanto `ResearchDocument` desabilita a herança.

HTML bruto e construções sem suporte permanecem inertes com diagnósticos de origem. Motores de diagrama sem suporte mantêm seu código-fonte; Pintora não é interpretado como Mermaid. O TeX é executado com o modo de confiança desabilitado e com limites de expansão e tamanho. O código-fonte Mermaid não pode alterar a configuração do renderizador; o SVG renderizado é sanitizado e exibido como uma imagem SVG isolada, preservando os estilos de layout sem inserir CSS controlado pelo documento na página. Elementos ativos e links são removidos; a fronteira de imagem do navegador desabilita scripts e recursos externos. Alterações de tema são serializadas. Diagramas ficam centralizados até sua largura natural e encolhem para 75% em telas estreitas antes de rolar horizontalmente; renderizadores personalizados podem reutilizar `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passe `sourceProfile="docusaurus"` ao renderizar conteúdo que usa âncoras de título explícitas `{#id}`, links de fragmento com namespace e callouts no estilo Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callouts aninhados com dois-pontos extras, aberturas literais sem fechamento correspondente, cercas intactas dentro de código/matemática/HTML bruto e callouts imediatamente após um comentário HTML completo ou um `<div>` simples pareado). Para renderização de mensagens não confiáveis ou privadas, `Markdown` de `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` de `@omnitron-dev/prism/components/markdown-view` oferecem suporte a `embeddedMedia="text"` para exibir descrições de imagem mantendo links comuns clicáveis. Os limites de código-fonte/AST/blocos/arestas restringem a entrada aceita, **não o tempo de execução**: o Mermaid é executado na thread principal do navegador. Widgets pertencentes ao host devem obedecer de forma independente às políticas de acessibilidade, recursos, rede e permissões do host. Este renderizador fornece apresentação, não verificação formal nem semântica de prova específica de domínio. O host é responsável pela identidade imutável de revisão, verificação de digest, autorização e publicação. Blocos desconhecidos ou com falha preservam o código-fonte em vez de se disfarçarem como verificação bem-sucedida.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

Um editor científico orientado a blocos que usa Tiptap/ProseMirror e o mesmo contrato de Markdown, matemática, diagramas e widgets de `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` é intencionalmente apenas inicial, não uma string controlada a cada tecla pressionada. Substitua a `key` do React ao carregar outra edição ou reconciliar um conflito explicitamente. `onChange` recebe um `ResearchSnapshot` síncrono e imutável (`format`, `blocks`, `getSource()`); uma operação de salvamento não aguarda uma atualização com debounce. Persista o Markdown retornado, não o JSON interno do ProseMirror. O host é responsável por revisões, autorização, solicitações de salvamento, conflitos e colaboração.

| Prop | Finalidade |
| ---- | ------- |
| `initialSource` | Markdown inicial. O código-fonte original é mantido para blocos não alterados. |
| `onChange` | Snapshot da transação; mantenha o snapshot mais recente em uma ref para evitar renderizar novamente toda a aplicação. |
| `ref` | `getSnapshot()`, `focus()` e `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Bloqueia tanto os controles quanto a superfície editável. |
| `maxSourceLength` | Limite de comprimento do código-fonte em unidades de código UTF-16, limitado pelo limite global do analisador de pesquisa. |
| `labels`, `previewLabels` | Controles do editor e rótulos compartilhados da pré-visualização científica. |
| `widgets` | Registro `ResearchWidgets` explícito e com escopo definido. |
| `insertions` | Receitas de bloco adicionais `{ id, label, source, keywords? }` fornecidas pelo host. |
| `blockControls` | Exibe uma calha contextual de bloco (padrão `true`). Os comandos de teclado permanecem disponíveis quando oculta. |
| `className`, `sx` | Personalização de apresentação compatível com o tema. |

Digite `/` em um parágrafo vazio para abrir a paleta de inserção. Títulos, listas, listas de tarefas, código, equações em linha e tabelas GFM simples possuem estrutura editável. Equações em bloco, diagramas, widgets registrados e sintaxe sem suporte preservam o código-fonte como blocos atômicos com uma pré-visualização científica e um diálogo de código-fonte. A calha contextual oferece inserção e um menu de bloco no bloco selecionado ou sob o cursor. Arraste a alça para reordenar; use o menu em dispositivos sensíveis ao toque. Ctrl/Command + Alt + Seta para cima/baixo move o bloco atual sem ponteiro. Todos os três caminhos compartilham transações ProseMirror baseadas em identidade, rejeitam identidades obsoletas e preservam o cursor dentro de um parágrafo movido. Cada operação discreta de bloco é uma etapa independente de desfazer, separada da digitação adjacente. Os rótulos `blockMenu` e `dragBlock` são localizáveis. Apenas uma calha é montada para o documento; o conteúdo científico não é copiado para uma segunda árvore DOM editável. Edições de documento inteiro e de código-fonte do bloco são operações explícitas. Alternar para `readOnly` fecha os diálogos de edição abertos e bloqueia comandos de transação. Mesclagens de tabela sem suporte e operações acima do orçamento são rejeitadas, não achatadas ou truncadas silenciosamente; se um filtro do ProseMirror rejeitar uma transação de edição de documento, código-fonte do bloco ou link, o editor dispara `source_rejected` e mantém o diálogo aberto com a entrada do usuário intacta.

Blocos intocados preservam as quebras de linha e a sintaxe originais. Blocos editados com suporte são serializados com escape de Markdown. Isso **não** é uma garantia de preservação exata de bytes após cada edição: a transferência via área de transferência em HTML pode canonicalizar Markdown comum. Átomos de fórmula, código-fonte científico opaco e formatação suportada são mantidos. Links por referência, tabelas alinhadas e construções desconhecidas permanecem como blocos de código-fonte em vez de serem aproximados de forma destrutiva. IDs de bloco de sessão não são IDs estáveis de publicação ou citação; mantenha a identidade imutável da edição e os localizadores de origem no modelo da aplicação.

Pré-visualizações científicas são ativadas próximo à viewport. O React não renderiza novamente o documento pai a cada transação; a serialização de blocos não alterados é armazenada em cache por nó imutável do ProseMirror. A serialização e a validação estrutural ainda têm custos proporcionais ao documento, e as visualizações de nós do React têm um custo. Meça a latência de entrada do navegador separadamente da análise ou da serialização; não há garantia de edição em tempo constante nem de suporte a tamanho arbitrário de documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

Uma superfície React Flow configurável para relações de conhecimento tipadas. O modelo de dados é independente das coordenadas dos nós do React Flow. Uma relação é um nó de primeira classe com ocorrências de entrada e saída ordenadas e nomeadas; ela não é achatada em arestas em pares sem relação entre si.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

O componente não certifica a relação. O host determina se ela representa citação, hipótese, derivação ou outra relação. Participantes repetidos em papéis diferentes são preservados, e ciclos são permitidos. A validação de entrada rejeita identidades duplicadas e referências pendentes. IDs de entidade e de relação possuem namespaces independentes.

| Prop | Finalidade |
| ---- | ------- |
| `data` | `KnowledgeGraphData` com entidades e relações. |
| `visibleBudget` | Máximo de nós visíveis (entidades + relações); padrão 300. |
| `labels` | Controles, instruções e diagnósticos localizados. |
| `onSelect` | Seleção de entidade ou relação, incluindo limpeza da seleção. |
| `layout` | Coordenadas fornecidas pelo host para uma `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuais após um arraste; não é uma mutação semântica do grafo. |
| `renderDetails` | Inspetor do host para o objeto selecionado. |
| `height` | Altura do mapa; padrão 560px. |
| `edgeLabelGap` | Espaçamento mínimo no espaço do canvas entre rótulos de papel medidos e nós; padrão 8. |
| `edgeLabelMaxWidth` | Largura máxima do rótulo antes da quebra de linha, em unidades do canvas; padrão 240. |
| `className`, `sx` | Estilização e integração com o tema. |

O índice pesquisável e o mapa compartilham a seleção. O controle de expandir abre um espaço de trabalho acessível em tela cheia cujo diálogo obtém seu nome acessível do título visível do grafo (`aria-labelledby`) mantendo a seleção e o layout; Escape ou Recolher fecha o diálogo e restaura o foco do teclado para o botão de expandir (`labels.title`, `labels.expand` e `labels.collapse` localizam esses controles). Controles de índice acessíveis por teclado e uma visualização em lista oferecem alternativas à navegação espacial. Uma vizinhança limitada admite uma relação somente junto com todas as suas extremidades. A interface relata relações omitidas explicitamente. Um grafo grande começa com um índice a partir do qual o usuário escolhe uma vizinhança; uma aresta ausente nessa visualização não significa um relacionamento ausente. Passe apenas dados autorizados: esse orçamento de apresentação não é controle de acesso, limite de armazenamento nem substituto para paginação no servidor. A grade padrão é um layout inicial determinístico, não uma ordenação causal. Use `entityNodeId` e `relationNodeId` ao fornecer coordenadas.

Os rótulos de papel compartilham uma única camada de posicionamento medida. Cada ocorrência ordenada mantém seu texto completo e sua identidade, incluindo participantes repetidos. O Prism mede a caixa do rótulo renderizado, quebra papéis longos em várias linhas e posiciona as caixas sem sobrepor outros rótulos e nós. Rótulos deslocados têm uma linha guia pontilhada até o ponto médio do seu próprio caminho. O posicionamento é determinístico para a geometria medida; ele não garante um layout globalmente mínimo nem codifica prioridade semântica por meio da posição.

O componente recalcula o posicionamento quando caminhos, textos, fontes ou dimensões dos nós mudam. Pan e zoom transformam a mesma geometria do mundo. O controle de ajustar à tela inclui rótulos fora dos limites dos nós; edições subsequentes preservam a viewport do usuário. Todas as arestas admitidas permanecem montadas para que o culling de viewport não possa descartar papéis silenciosamente nem alterar seu posicionamento. `visibleBudget` continua limitando a projeção de incidência admitida. Selecione uma linha para inspecionar sua relação e sua lista completa e ordenada de portas; o índice pesquisável permanece como alternativa por teclado. Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` para gerenciar a navegação aninhada por vizinhanças (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando o foco.

### Escolhas de motor e escopo {#engine-choices-and-scope}

O editor científico estende a stack Tiptap/ProseMirror existente, evitando
um segundo modelo de documento incompatível. O BlockNote oferece uma experiência
de blocos pronta sobre o ProseMirror; o Lexical fornece outro sistema de estado
de editor e plugins; Slate/Plate, Milkdown, Editor.js e Quill oferecem contratos
de integração diferentes. Nenhum deles é automaticamente mais rápido para essa
carga de trabalho. O caminho escolhido mantém o design MUI controlado pelo host
do Prism, a preservação de Markdown e a renderização científica sob um único
contrato. As [diretrizes de desempenho](https://tiptap.dev/docs/guides/performance)
do Tiptap orientaram as assinaturas de transação e a renderização isolada no React.

O React Flow é utilizado para diagramas de relações interativos e inspecionáveis.
Suas [diretrizes de desempenho](https://reactflow.dev/learn/advanced-use/performance)
orientam componentes de nó estáveis, projeções memoizadas e visualizações
delimitadas. Renderizadores Canvas ou WebGL como Cytoscape ou Sigma continuam
sendo opções possíveis no nível do host para visões agregadas após a medição da
escala real. O componente atual não é um canvas irrestrito para milhões de nós
nem um motor de raciocínio semântico. Ambos os componentes oferecem suporte a
rótulos, dados, políticas e registros de extensão controlados pela aplicação;
nenhum deles exige um backend de domínio específico.

O editor de pesquisa do Prism é uma interface implementada de forma independente
sobre o núcleo aberto Tiptap/ProseMirror. Ele não inclui o template pago Tiptap
Notion. O estilo de interação por blocos não é um formato de armazenamento nem
um modelo de prova. Colaboração em tempo real, identidades de bloco duráveis,
rascunhos offline, comandos semânticos específicos de domínio e verificação de
provas exigem protocolos explícitos do host e não estão implícitos nos controles
de bloco. A suíte de aceitação em navegador cobre arrasto real, movimentação por
teclado, layouts escuros estreitos, acessibilidade e snapshots exatos da fonte
serializada. Uma amostra separada de digitação com 2000 blocos registra os tempos
de beforeinput até o frame de animação; essas são medições diagnósticas locais,
não INP de campo nem uma alegação de editor mais rápido.

### Componentes exportados adicionais {#additional-exported-components}

| Componente / auxiliar | Ponto de entrada | Finalidade |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Seletor de emojis pesquisável (conjunto de dados ~80 kB gz; importe via seu subcaminho para mantê-lo restrito à rota) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderizador de glifo único de emoji sem o catálogo de busca do seletor |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderizador de Markdown + HTML sanitizado sem gramáticas de destaque de sintaxe (suporta `math` para KaTeX sob demanda) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Imagens com proporção de aspecto e botões de ação acessíveis para avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campos de formulário de upload de arquivo isolados, sem seletores de data/hora ou pacotes do editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Estilos reutilizáveis de bottom-sheet móvel abaixo de `sm` para `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Auxiliar opcional de estilo de chip para quebra de linha em rótulos longos sem espaços, mantendo ícones e controles de exclusão sem encolhimento |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Bloco de diagrama Mermaid autônomo com lista de permissões de fluxograma de texto `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Disposição de rótulos de mapa ordenada por prioridade e sem sobreposição ao redor dos controles MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Exibição estruturada somente leitura de TipTap sem dependências do editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabela de comparação numérica acessível com intervalo compartilhado e formas SVG distintas |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra de paginação acessível baseada em cursor opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) com preservação de foco |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Auxiliares de formatação exata de decimais e quantidades de moedas independentes de servidor (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Fábrica de monitor de atualizações independente de servidor, sem React ou MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Trilho horizontal de itens com scroll-snap em CSS, `itemWidth` responsivo e setas de rolagem sensíveis ao hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip de status de contagem regressiva com suporte a localidade, transitando entre `later` → `soon` → `urgent` → `overdue` com uma dica de ferramenta `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Espaço de posicionamento recolhível (`tile`/`banner`/`compact`) com estado de carregamento que preserva o layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Auxiliar de estado controlado/não controlado para accordion |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Gatilho imperativo de boundary e auxiliares de análise de stack frames |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin de spoiler em Markdown e auxiliares de conversão HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitivas e extensões personalizáveis da barra de ferramentas TipTap |

## Importações opcionais de componentes {#opt-in-component-imports}

O Console importa seus componentes por meio de pontos de entrada dedicados do pacote. Cada entrada possui tanto JavaScript quanto declarações de tipo no build publicado, permitindo que as aplicações utilizem navegação, feedback e tabelas de dados sem carregar mapas ou editores de texto rico.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Os seguintes grupos de componentes podem ser importados de forma independente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (além de subcaminhos dedicados de folha de estilos `*/styles.css` para `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Use `@omnitron-dev/prism/core` (ou `@omnitron-dev/prism/core/ltr` para aplicações LTR fixas sem `stylis-plugin-rtl`) para `PrismProvider` e seus hooks principais, `@omnitron-dev/prism/ui` para primitivas leves do MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` para composição de layouts, `@omnitron-dev/prism/state` para stores, `@omnitron-dev/prism/netron` para RPC e guards de autenticação, e os pacotes independentes de servidor `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` quando quiser evitar dependências de UI no cliente. O barrel raiz continua compatível, mas as importações opcionais oferecem ao consumidor um controle mais rigoroso do seu grafo de dependências.

## Veja também {#see-also}

- [Blocos](./blocks.md) — compostos de página inteira construídos a partir de componentes
- [Layouts](./layouts.md) — componentes de shell
- [Formulários](./forms.md) — `<Field>` + formulários orientados por schema
- [Catálogo de hooks](./hooks-catalog.md) — todos os 55 hooks do React
- [Tema](./theme.md) — cores, tipografia, modo escuro
