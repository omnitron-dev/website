---
sidebar_position: 2
id: "pt-br/frontend/prism/components"
slug: "/pt-br/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referência por componente para os widgets do Prism."
locale: "pt-br"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Catálogo de componentes {#components-catalog}

Escolha uma tarefa, teste o exemplo e abra **Código-fonte** para inspecionar o TypeScript.
A referência continua disponível com JavaScript desativado.

| Tarefa | Ir para |
| --- | --- |
| Explicar um erro ou mostrar progresso | [Status e feedback](#status--feedback) |
| Oferecer um recarregamento sem perder um rascunho | [Avisos de atualização](#update-notices) |
| Apresentar registros | [Exibição de dados](#data-display) |
| Navegar entre telas | [Navegação](#navigation) |
| Coletar entradas | [Formulários](#input--form) |
| Organizar uma página | [Utilitários de layout](#layout--utility) ou [layouts de página](./layouts.md) |
| Montar um espaço de trabalho de documentos | [Layout de documentos](#doclayout) ou [espaços de trabalho de pesquisa](./research.md) |

Use [blocos](./blocks.md) para seções completas de tela.
Consulte [importações](#per-component-subpaths) e [comportamento de teclado](#accessibility--across-the-catalog)
antes de integrar um componente.

## Status e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este exemplo começa em um estado válido. Selecione **Show validation error** para inspecionar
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Define o ícone e a cor |
| `title` | `ReactNode` | — | Linha inicial em negrito |
| `onClose` | `() => void` | — | Callback de descarte (renderiza o botão de descartar apenas quando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Substituição (ou `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostra o botão de descartar (necessário para que `onClose` renderize um botão) |

**`<FormAlert>`** é a superfície canônica para erros de formulário **inline**
— toast/snackbar é reservado para eventos transitórios em segundo
plano. Ele usa `severity="error"` por padrão; passe a mensagem como
**children** (não há prop `error`). Combine com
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
de status confiável que autorize ou encerre explicitamente a retenção. Decida como
exibir cada estado antes de habilitar uma resposta bloqueante.

| Snapshot | O que o usuário vê | Quando muda |
| --- | --- | --- |
| `current` | Nenhum aviso | Também é o snapshot inicial do servidor, antes da primeira leitura. |
| `scheduled` | Um anúncio não bloqueante | Um `checkAt` opcional em milissegundos de epoch solicita outra leitura. Atingi-lo não pode iniciar uma retenção. |
| `holding` | Um modal com um `title` obrigatório | Um status verificado ou `updates.hold(data)` após uma recusa autenticada por manutenção. |
| `unconfirmed` | O aviso bloqueante permanece aberto | Uma leitura falhou ou a conectividade foi perdida durante a retenção. Ofereça `updates.refresh()`. |
| `available` / `load-error` | Um aviso não bloqueante com a ação fornecida por você | Um build diferente ou um erro de pré-carregamento do Vite. Um erro de recurso sozinho não prova uma atualização. |

`useUpdateMonitor` inicia e libera o observador junto com seu componente.
Os intervalos padrão são de 60 segundos normalmente e 5 segundos durante o bloqueio.
As leituras expiram após 5 segundos. Abas ocultas ou offline interrompem o polling e
verificam novamente ao retornar. Uma leitura com falha sozinha não pode limpar uma retenção. Mantenha o
formulário montado atrás do modal. Cliques em Escape e no backdrop não podem
descartá-lo. O monitor nunca recarrega a aba nem repete uma operação do usuário.
Para inicializar o monitor em um módulo de bootstrap inicial ou em código neutro de servidor
sem puxar React ou MUI, importe `createUpdateMonitor` (e seus tipos
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
de `@omnitron-dev/prism/update-monitor` — ele exporta exatamente a mesma factory
que `@omnitron-dev/prism/components/alert`, mantendo `useUpdateMonitor` e
`UpdateNotice` dentro da entrada de UI.
Veja como o [Console trata uma rota com falha](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` também exporta `<NotificationCenter>`, um
diálogo de notificações acessível por teclado usado pelo Console e por espaços
de trabalho colaborativos de pesquisa. Abrir o diálogo nunca marca itens como lidos automaticamente;
o host fornece `items: NotificationCenterItem[]` autorizados e paginados,
`unreadCount`, o estado de filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e os
callbacks opcionais `onMarkAllRead`.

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

`useSnackbar()` também expõe atalhos `success` / `error` / `warning` /
`info` / `close`. Configure `defaultDuration`, `defaultPosition`
e `sx` em `<SnackbarProvider>` (`maxSnackbars` é declarado no tipo das props
por compatibilidade, mas ignorado em tempo de execução: no máximo um snackbar é renderizado por
vez, e cada `show()` substitui o atual).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pt-br" />

`<ConfirmDialog>` é um componente controlado — passe `open` /
`onClose` / `onConfirm` (não existe hook `useConfirmDialog`):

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

`onConfirm` pode ser assíncrono — passe `loading` para mostrar um spinner
enquanto ele resolve. Internamente, `<ConfirmDialog>` protege tanto `onConfirm` quanto
`onClose` com uma ref síncrona `acting` para que cliques duplos rápidos ou callbacks
reentrantes sejam ignorados antes de o React confirmar o estado desabilitado, suprime repetições
de `Enter` pressionado (`event.repeat`) em `DialogActions` e move o foco para
`[role="dialog"]` em `useLayoutEffect` sempre que `open && loading` desabilitar um
botão de ação focado para que o foco nunca caia para `document.body` (mantendo `Escape`
preso dentro do diálogo mesmo em rejeição imediata). Um preset `<DeleteDialog>` também é exportado. Passe
`mobileSheet` (padrão `false`) em `<ConfirmDialog>` ou `<DeleteDialog>` — ou
aplique o helper exportado `mobileDialogSheetSx` de
`@omnitron-dev/prism/components/confirm-dialog` em um `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` customizado do MUI
— para renderizar um bottom sheet abaixo de `sm` (até `90dvh`, com suporte a safe-area e
`env(keyboard-inset-height)`, conteúdo rolável e ações com quebra de linha), mantendo inalterados desktop, `fullScreen`
e `scroll="body"`.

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

Omita `onClose` enquanto uma revisão não puder ser descartada com segurança; o foco retorna ao
acionador após a saída por meio de `useOverlayFocusReturn`.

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

Tooltip padrão do MUI com integração ao tema do Prism. Envolva um
único elemento filho (não um fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pt-br" />

Barra de carregamento em tela inteira — o uso típico é como fallback de Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passe `portal` para renderizar por meio de um portal, ou substitua o
indicador de progresso via `slots.progress` / `slotProps.progress`.
`SplashScreen` (tela inteira com marca) e `Spinner` (inline) também
são exportados.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pt-br" />

Placeholder animado enquanto os dados carregam.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` envolve o Skeleton do MUI (`variant`: `text` /
`circular` / `rectangular`). Para placeholders compostos, use as
exportações dedicadas `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pt-br" />

Card amigável de estado vazio. Use em toda lista que possa ficar vazia.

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

`illustration` e `icon` aceitam um `ReactNode` (não existem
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

Captura erros síncronos de renderização. Não captura erros assíncronos nem de
manipuladores de eventos — esses passam pelos manipuladores globais de erro do `window`.
Omita `fallback` para usar a tela de erro integrada (com detalhes da
pilha em modo de desenvolvimento).

Coloque uma boundary de rota ao redor do outlet e mantenha editores persistentes
fora dela. Se um novo valor de `resetKeys` causar a falha, a boundary
mostrará o fallback uma vez. Uma alteração subsequente nas chaves redefine um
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

`CountdownRing` faz contagem regressiva até um **prazo** (`Date` ou string
ISO), não por uma duração: ele sobrevive a uma remontagem e a uma
aba em segundo plano, situações em que um temporizador de duração falha.
`totalMs` é apenas o denominador da fração preenchida — omita-o
e o anel começa cheio. Ele muda para `warningColor` abaixo de
`warningThresholdMs` e para `expiredColor` após o prazo.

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
estatística vazia abaixo dele, razão pela qual o par incorreto não parece
quebrado à primeira vista. Em contêineres estreitos, `StatCard` usa uma
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando `icon` é fornecido): a coluna de texto quebra de forma limpa (`minWidth: 0`,
`overflowWrap: 'anywhere'`), os skeletons de carregamento ficam limitados a `maxWidth: '100%'` e
o wrapper decorativo de `icon` (`aria-hidden="true"`) é ocultado automaticamente abaixo de
`10rem`.

| Prop | Tipo | Padrão | Notas |
| ---- | ---- | ------ | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título do cabeçalho do card |
| `subheader` | `ReactNode` | — | Subtítulo do cabeçalho do card |
| `headerAction` | `ReactNode` | — | Slot superior direito do cabeçalho |
| `actions` | `ReactNode` | — | Linha de ações do rodapé |
| `disablePadding` | `boolean` | `false` | Remover padding do conteúdo |

Card estende o `Card` do MUI, então as props do MUI (`onClick`, `elevation`,
`sx`, …) são repassadas diretamente. `CardSection` e `StatCard` também são
exportados. Os cards geralmente são organizados em um `<Grid>` — o `<Card>`
em si não gerencia layout.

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
| `src` | `string` | — | URL da imagem; recorre às iniciais como fallback |
| `name` | `string` | — | Usado para iniciais + texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Ponto indicador de status |
| `badge` | `ReactNode` | — | Badge de canto (por exemplo, contagem) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

O fallback é **determinístico** — o mesmo nome sempre produz
a mesma cor e as mesmas iniciais, garantindo que os usuários sejam visualmente identificáveis
mesmo sem foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pt-br" />

`<Badge>` envolve o Badge do MUI (use `badgeContent` / `variant="dot"`).
Para uma sobreposição de contagem, o auxiliar `<CountBadge>` (com `count` /
`max`) é mais ergonômico; `<StatusDot>` renderiza um ponto de status
independente:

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

`max` limita o valor exibido com o sufixo `+` (`99+`);
`variant="dot"` mostra um ponto colorido sem número.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pt-br" />

A tabela de baixo nível. Para a maioria das tabelas de aplicação, prefira
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (reexportado de `components/admin-filters`),
que adicionam filtragem, ordenação, paginação e ações por linha.

`<Table>` é orientada por configuração — passe `columns` + `data` (ela não é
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

A partir do Prism 0.4.13, defina `rowHeader: true` na coluna que identifica cada registro. Suas células se tornam cabeçalhos de linha nativos, permitindo que um leitor de tela identifique o registro ao ler uma métrica em outra coluna.
O componente também aceita as props `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderizando um `<tbody>`
rotulado por grupo na página atual, com linhas `data-group-header` não selecionáveis
ignoradas pela navegação por setas do `TableViewport` e excluídas das
contagens de paginação, preservando os índices originais da página nos callbacks de linha)
e `loading` (consulte `TableProps`). Tanto `Table` quanto `AdminDataTable` usam um
`TableViewport` delimitado e focável por teclado com um `scrollLabel` localizável.
A paginação permanece fora da região de rolagem e se adapta à largura do contêiner
(ocultando o seletor de linhas por página quando `onRowsPerPageChange` é omitido,
deduplicando o tamanho de página ativo e redefinindo o foco móvel do menu de paginação
ao reabrir);
`maxHeight` limita as linhas. Células de cabeçalho fixas (sticky) usam uma superfície opaca do tema.
Linhas com `onRowClick` aceitam `Enter` e `Space` não repetidos quando a própria linha
está focada (ignorando `event.repeat` de tecla mantida pressionada); eventos de teclado vindos de
controles interativos aninhados (incluindo `[role="combobox"]` e `[role="option"]`)
mantêm seu comportamento original.

Use `TableColumn.minWidth` ou o `sx` da tabela para manter colunas legíveis.
`AdminDataTable` aceita `minWidth` para a tabela e `ColumnDef.minWidth` para
colunas individuais. Para uma tabela MUI composta, reutilize diretamente o mesmo viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenha a paginação fora de `TableViewport`. Ele fornece a região de rolagem, não os dados
das linhas, a ordenação ou uma segunda implementação de paginação.

Para comparações numéricas de intervalo compartilhado em que usuários de leitores de tela e leitores
visuais precisam dos valores exatos ao lado de marcadores visuais, `@omnitron-dev/prism/components/table`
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
decorativa de gráfico de pontos em SVG (`aria-hidden="true"`) e valores `<bdi>`. Cada linha usa
um de quatro formatos distintos de marcador (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` é renderizado no início do intervalo, `null` renderiza `missingLabel` (padrão
`'—'`) sem marcador, e limites inválidos, IDs duplicados, formatos não suportados ou
valores fora do intervalo lançam `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (também
reexportado de `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` e `@omnitron-dev/prism`) fornece uma
tabela administrativa paginada no servidor, ordenável e selecionável, construída sobre
`TableViewport` com separação explícita de estados de leitura para que linhas obsoletas e totais
prematuros nunca vazem entre alterações de consulta ou autorização.

| Estado | Props | Comportamento renderizado |
| --- | --- | --- |
| Primeira leitura ou mudança de escopo | `loading={true}` (tem precedência sobre `refreshing`) | Define `aria-busy="true"` na tabela, renderiza um rótulo `role="status"` (`loadingLabel`, padrão `'Loading data…'`) fora da tabela ocupada, exibe linhas skeleton com `aria-hidden` e oculta linhas anteriores, `loadError`, `renderExpanded`, `bulkActions` e `TablePagination` (suprimindo totais prematuros `0–0 of 0`). |
| Atualização da mesma página autorizada | `refreshing={true}` com `data` confirmado (`loading={false}`) | Define `aria-busy="true"`, anuncia `refreshingLabel` (padrão `'Refreshing data…'`, com quebra limpa em viewports estreitos) fora da tabela, mantém as linhas atuais e o intervalo visíveis em modo somente leitura, desabilita ordenação, seleção, navegação por teclado do `TableViewport` e paginação (dispensando imediatamente qualquer menu de linhas por página aberto em portal via `<TablePagination key={busy ? 'pending' : 'ready'}>`), oculta `bulkActions` e `loadError` parcial, define `inert` em `<tbody>`, estaciona o foco do teclado de uma linha com chave ou linha de detalhe expandida com chave (`rowKey` ou `row.id != null` / `data-keyed`, mantendo linhas interativas em `tabIndex={-1}` e prefixando chaves de fragmento de grupo com `group:`) no `TableViewport` (`[role="region"]`) e restaura o foco para esse nó DOM exato após uma atualização limpa (cancelando a restauração em mudanças de paginação/ordenação, interação do usuário ou linha ausente), além de bloquear ponteiro, clique, alteração, envio e ativação por teclado vindos de **portais React** dentro de células ou linhas expandidas (mantendo `Tab` e `Escape` ativos para movimentação de foco e fechamento). |
| Atualização sem linhas utilizáveis | `refreshing={true}` com `data={[]}` | Renderiza apenas o status `refreshingLabel` e skeletons com `aria-hidden`; oculta `emptyMessage`, `loadError`, paginação e `Previous page`. |
| Consulta vazia confirmada | `data={[]}`, `total={0}`, `!loading && !refreshing`, sem `loadError` | Renderiza `<EmptyIcon />` e `emptyMessage` (`role="status"`), sem intervalo de paginação e com cabeçalhos de ordenação simples não interativos. |
| Página posterior vazia | `data={[]}`, `total > 0}`, `!loading && !refreshing`, sem `loadError` | Anuncia `paginationLabels.emptyPage` (padrão `'No rows on this page'`) e renderiza um botão focável `Previous page` (`paginationLabels.previousPage`) quando `page > 0` sem um intervalo enganoso. |
| Falha na leitura | `loadError` não vazio, `!loading && !refreshing` | Com `data={[]}`: exibe `loadErrorLabels.empty` (`'Could not load this data'`) + detalhes do erro, suprime `emptyMessage` e a paginação, e mantém `Previous page` habilitado quando `page > 0`. Com `data.length > 0`: renderiza um banner de aviso (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) acima das linhas existentes. |

`AdminDataTable` não mantém cache interno de páginas anteriores. Seu controle de
paginação oculta o seletor de tamanho de página quando `onPageSizeChange` é omitido,
deduplica o `pageSize` ativo, redefine o foco do menu ao reabrir, dispensa menus de
tamanho de página abertos caso uma leitura os interrompa, estaciona o foco de paginação
iniciado pelo teclado em `TableViewport` enquanto `busy`/`loading` estiverem ativos e restaura o foco para o
botão de paginação correspondente assim que a página solicitada chegar (ou para o botão de página vazia
**Previous page** quando uma página posterior ficar vazia). Habilite
`refreshing` **apenas** quando o usuário autenticado, as permissões, o workspace,
os filtros, a ordenação e a página permanecerem inalterados. Sempre que qualquer um deles mudar, limpe
`data`, `total`, `selectedKeys`, menus de linha abertos e `loadError` anteriores, defina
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

`useChart` mescla suas sobrescrições nos padrões com tema do Prism
(cores, linhas de grade, tooltips, fontes). Sempre passe por ele
em vez de passar opções brutas do ApexCharts — isso mantém o tema
consistente.

O ponto de entrada independente `components/chart` mantém os gráficos fora do
barrel de componentes principal de uma aplicação. A biblioteca de plotagem carrega
sob demanda (lazily). Alturas numéricas reservam o espaço do gráfico durante o
carregamento; o wrapper pode encolher dentro de workspaces flex/grid.
Tooltips e legendas herdam o tema ativo, incluindo prefixos de variáveis CSS
personalizados. `prefers-reduced-motion` desativa animações mesmo se um chamador
as habilitar.

Para séries temporais operacionais, use linhas retas, unidades explícitas e rótulos
de horário local/UTC. `ChartSeries` aceita `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` e
`Array<{ x: string | number; y: [number, number] | null }>` (para intervalos de
`rangeBar` e `rangeArea`, enquanto `number[]` de nível superior permanece numérico
para gráficos de pizza/rosca). Use `null` (`y: null`) para amostras ausentes; não
substitua por zero nem conecte lacunas longas. Forneça um nome acessível
(`role="img"`, `aria-label`) e uma alternativa tabular quando valores exatos
importarem. Controles de seleção devem ser botões comuns operáveis por teclado fora
da imagem. `ChartLegends` quebra rótulos longos em várias linhas.

Valores de `type` suportados: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Não existe um tipo `column` — use `bar`.)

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

Controle o estado de abertura e índice com `useLightbox` e, em seguida,
espalhe `getLightboxProps()` em `<Lightbox>` (que recebe um array `slides`).
Não há prop `controller`:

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

Navegação por teclado (setas, Esc), controles de zoom, miniaturas,
contador e botões opcionais de download/compartilhamento.

### Seletor de ponto no mapa {#map-point-picker}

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

Adiciona: contêiner de proporção via `ratio` (sem deslocamento de layout),
fallback em caso de erro (URL `fallbackSrc` ou um ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderizado mesmo ao
exibir `fallback` ou quando `src`/`srcSet` estão vazios),
carregamento lento (lazy-load) por padrão (desative com `disableLazy`) e um
`placeholder` de carregamento opcional. (`ratio` é o nome da prop — não
`aspectRatio`.) Atualizações de origem (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) avançam uma geração de renderização interna que remonta o
`<img>` subjacente de forma síncrona e ignora callbacks `onLoad`/`onError`
obsoletos de requisições substituídas, evitando flashes de pixels antigos em
transições rápidas `A → B → A`.

Para superfícies interativas de upload/alteração de avatar ou banner, importe
`<ImageAction>` (junto com `Image` e `ImageWithDefault`) de
`@omnitron-dev/prism/components/image`:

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

`ImageAction` envolve `<Image>` em um `ButtonBase` acessível com um `CameraIcon`
centralizado (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); mantenha qualquer ação de
remoção como um botão irmão em vez de aninhar elementos interativos dentro dele.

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

Cada tag tem o formato `{ id, name, slug, postCount, … }`; a nuvem dimensiona
as tags proporcionalmente a `postCount`. `variant="list"` renderiza uma lista
ranqueada em vez disso. `onTagClick` recebe o objeto completo da tag.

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

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | A trilha de navegação |
| `heading` | `string` | — | Título da página acima da trilha |
| `activeLast` | `boolean` | `false` | Mantém o último item clicável |
| `backHref` | `string` | — | Exibe uma seta de voltar antes do título |
| `action` | `ReactNode` | — | Slot de ação à direita |
| `linkComponent` | `ElementType` | — | `Link` do roteador para navegação no cliente |

Passe `linkComponent` (por exemplo, o `Link` do react-router) para manter os
links de breadcrumb no cliente. Dê destinos reais aos itens ancestrais e deixe
a página atual sem `href`. A página atual é anunciada com `aria-current="page"`.
Links de voltar, breadcrumb e overflow recolhido garantem um tamanho mínimo de
alvo interativo de `24 × 24` px. Este site inclui a correção do Prism que mantém
ambos os níveis legíveis no tema ativo antes da hidratação.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pt-br" />

Menu suspenso. Combina com `<IconButton>` ou qualquer gatilho:

`<Menu>` é orientado a configuração — passe `items` (um `MenuItemDef[]`) e
controle o estado de abertura/âncora com o hook `useMenu`. Não existem
componentes filhos `<MenuItem>` / `<MenuDivider>`:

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

Formato do item: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Uma variante `<ContextMenu>` também é exportada para menus de clique com o botão direito.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pt-br" />

Menu suspenso em várias colunas para sites com navegação profunda. Ele é
orientado a configuração — passe um array `data` (não existe componente filho
`<MegaMenuColumn>`). Use `MegaMenu` (automático) ou as variantes explícitas
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Cards compactos para centrais de navegação. `<NavCard>` navega via `to` +
`linkComponent` (não `href`); `icon` é um `ReactNode`.
`<NavCardGrid>` quebra linhas automaticamente com base em `minTileWidth`
(não uma contagem fixa de `columns`):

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

Construtor de navegação lateral. O `<DashboardLayout>` usa este componente
internamente; você pode usá-lo de forma independente:

Orientado por uma prop `data` — um array de seções, cada uma com um
`subheader` opcional e um array `items` (o estado ativo é derivado
automaticamente do roteador):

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

Passe elementos de ícone React diretamente ou passe chaves de ícone em string
junto com um mapa `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`
(sem `render.navIcon`, chaves em string são renderizadas como texto literal).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
são as variantes explícitas de layout.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pt-br" />

Barra de carregamento no topo da página — aparece durante transições de rota.
Forneça a ela o `pathname` atual (e opcionalmente `search`) do roteador;
ela é concluída quando esses valores mudam:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (padrão 100ms) evita flashes em transições rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pt-br" />

`<Stepper>` é orientado a configuração — passe um array `steps` (não existe
um componente `<Step>` separado):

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

Horizontal por padrão; passe `orientation="vertical"` para um stepper lateral.
`StepperActions` + `useStepper` cobrem a ligação de avançar/voltar/redefinir.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pt-br" />

Não existe um componente `<Tab>` separado. Passe um array `tabs` de
`{ value, label, content }` ou componha filhos `<TabPanel>` — `<Tabs>`
constrói a faixa de abas a partir de `value` / `label` de cada painel e
renderiza o painel ativo. `onChange` recebe o novo valor diretamente.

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

O hook `useTabs` gerencia o estado do valor ativo para você quando precisar
dele fora do componente. As sobrescrições de tema `MuiTab` do Prism aplicam um
contorno interno de foco de teclado (`outlineOffset: -4`) em `:focus-visible` /
`.Mui-focusVisible` para que os anéis de foco não sejam cortados dentro de
faixas de abas roláveis (`.MuiTabs-scroller`) em ambas as extremidades sem
alterar os alvos de clique.

Abas não controladas selecionam um item habilitado. Se todos os itens estiverem
desabilitados, não há painel ativo. Abas controladas cujo `value` está ausente
ou desabilitado também deixam todos os painéis inline inativos. Para uma
pré-visualização somente leitura ou uma visualização aguardando hidratação,
mantenha a seleção no estado controlado de `value` e `onChange` enquanto
renderiza o conteúdo inicial fora da faixa de abas desabilitada (ou por meio de
um `panelId` externo); habilitar as abas então ativa essa seleção. Passe
`panelId` em um `TabItem` para vincular uma aba a um painel externo quando
`content` for omitido e defina `compactBelow` (`Breakpoint | number`) para medir
o slot flex da faixa de abas (excluindo `action`) via `ResizeObserver` e
alternar para um `NativeSelect` abaixo do limite — transferindo o foco de forma
limpa na troca de modo, preservando a seleção sem disparar `onChange` e
alternando os papéis dos painéis para `role="region"` (abas fecháveis permanecem
como abas em todas as larguras).

Para abas fecháveis individualmente, defina `closable: true` em cada item e
forneça `onClose(value)`. O ícone de fechar faz parte dessa aba, e **Delete**
solicita o fechamento quando a aba tem foco. Clicar em fechar não seleciona uma
aba inativa. `closeDisabled` suspende o fechamento enquanto mantém a seleção
disponível; `closeLabel` fornece um nome acessível localizado. As mesmas opções
funcionam nos filhos `TabPanel`. O fechamento é uma solicitação: o chamador é
responsável pela confirmação e remoção, além da seleção no modo controlado. O
foco move para a próxima aba disponível após a remoção, ou para a aba anterior
ao fechar a última. Quando todas as abas forem removidas, o chamador deve focar o
controle de criação ou outra próxima ação lógica. Por padrão, as abas permanecem
não fecháveis.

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

Envolva o conteúdo em `<ScrollSpyProvider>`, marque cada região rastreada com
`<ScrollSpySection id="…">` e leia a seção visível no momento a partir do
hook `useScrollSpy()` (`activeId`) para controlar sua própria navegação. Não
existe um widget de navegação tudo-em-um `<ScrollSpy items={…}>`:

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

Rola a janela de volta para o topo sempre que a rota muda — passe o `pathname`
atual do roteador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Isso redefine a rolagem na navegação — não é um botão flutuante de
"voltar ao topo". Para isso, veja o hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pt-br" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilização entre navegadores da rolagem nativa. Em um ponteiro preciso, o
indicador (thumb) fica transparente enquanto ocioso e aparece ao passar o cursor
sobre o contêiner ou quando há foco de teclado no interior. A visibilidade não
altera o tamanho da área de rolagem. Entrada por toque e modo de cores
forçadas (forced-colors) mantêm os controles nativos visíveis.

`autoHide` tem `true` como padrão; defina `autoHide={false}` para um indicador
persistente. `hideScrollbar` ainda oculta explicitamente a barra preservando a
rolagem. A base CSS compartilhada dá às regiões de overflow aninhadas o mesmo
comportamento.

## Entrada e formulários {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

`Field` é um **namespace** de campos integrados ao react-hook-form —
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

Cada campo de texto estende as props de `TextField` do MUI, além de:

| Prop | Tipo | Observações |
| ---- | ---- | ----- |
| `name` | `string` | Mapeia para o campo do react-hook-form (obrigatório) |
| `rules` | `RegisterOptions` | Regras de validação do react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Herdadas do `TextField` do MUI |

Quando você envolve o formulário em [`<SchemaProvider>`](./forms.md), as
mensagens do schema Zod fluem para os campos (com suporte a i18n); `rules`
faz a sobrescrita por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pt-br" />

Um pequeno chip de status/categoria (não é um `<label>` de formulário HTML). Use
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
`paper` do tema, e não apenas sobre a cor do `paper`. Eles selecionam um tom com
contraste de pelo menos 4,5:1 para texto pequeno, usando a escala tonal estendida do Prism quando
necessário. Isso também trata predefinições com papéis tonais invertidos no modo escuro. Rótulos
`inverted` usam sua superfície branca para a comparação.

As cores permanecem vinculadas às variáveis CSS do tema e ao prefixo personalizado. Paletas simples do MUI
sem um tom adequado, ou cores de marca que só podem ser resolvidas pelo
navegador, recorrem a texto semântico. `sx` pode sobrescrever a apresentação;
ao alterar a superfície ou a cor do texto, verifique o contraste resultante. Mantenha um
estado escrito junto à cor e use tamanhos de texto legíveis dentro de visualizações
com escala reduzida.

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

Quando `debounce > 0`, `onChange` é disparado após essa quantidade de ms depois que o
usuário para de digitar (recebe a string bruta) — evitando que você
precise conectar `useDebounce` em cada ponto de chamada. Um botão de limpar já vem
integrado. `aria-label` nomeia o campo independentemente do seu placeholder;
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
`retry` para o bundle sob demanda de `@mui/x-date-pickers` que carrega quando o
diálogo é aberto pela primeira vez — Escape e Cancelar permanecem habilitados durante o carregamento, Aplicar aguarda
até que os campos carreguem e sejam validados, e uma falha de carregamento exibe um banner `role="alert"`
com um controle de Tentar novamente). Um `<DateRangeInput>` (o
formulário inline de dois campos, que abre o diálogo com Enter ou Espaço e sincroniza atualizações externas de
`startDate`/`endDate` mesmo durante o carregamento) também é exportado.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pt-br" />

Para entradas de duração ("quanto tempo", como TTLs e timeouts). O valor é uma duração
**em segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` recebe um `number | null` (segundos). Passe `labels`
para localizar as strings das unidades.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pt-br" />

Seletor suspenso de países ISO 3166 com bandeiras + busca. Ele é
**livre de assets** — o consumidor fornece a lista `options` (e
opcionalmente um resolvedor `getFlagSrc`); o Prism não empacota dados de
países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

O valor e a alteração usam o código ISO 3166-1 alpha-2 em letras minúsculas.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pt-br" />

Editor de texto rico baseado em TipTap e renderizador somente leitura. A
prop `toolbar` recebe uma **predefinição** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou uma configuração explícita
`{ items: [...] }` — não um array simples:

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

Para bundles menores quando uma rota não precisa de destaque de sintaxe ou edição:

- Importe `Editor` de `@omnitron-dev/prism/components/editor/plain` para ter as
  mesmas predefinições de barra de ferramentas e blocos de código editáveis simples (preservando o atributo
  de linguagem do bloco de código) sem empacotar gramáticas do lowlight ou o seletor
  de linguagem.
- Importe `TipTapRenderer` e `registerTipTapNode` de
  `@omnitron-dev/prism/components/tiptap-renderer` para exibição somente leitura
  sem incluir dependências do editor.

O formato de armazenamento é o documento JSON do TipTap — portátil entre
edição e visualização, indexável para busca de texto completo e mais seguro que HTML bruto.
(A exportação do renderizador é `TipTapRenderer` — observe o T maiúsculo.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pt-br" />

Use o ponto de entrada dedicado para exibir documentos TipTap salvos, Markdown ou HTML. Importe a folha de estilos uma vez na entrada da aplicação se o conteúdo incluir código destacado. O renderizador seleciona o formato a partir do conteúdo que recebe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passe um
`Link` integrado ao roteador para manter os links internos no lado do cliente).

Ao renderizar Markdown e HTML sanitizado sem gramáticas de destaque de sintaxe,
importe `MarkdownView` (com `MarkdownProps`) de
`@omnitron-dev/prism/components/markdown-view` — ele executa `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizados e oferece suporte a `embeddedMedia="text"`
e `math` opcional (carregando o KaTeX sob demanda junto com
`@omnitron-dev/prism/components/research/styles.css` para `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` e blocos cercados `math`/`latex`/`tex`, protegendo
valores monetários como `\$5` e copiando TeX limpo para a área de transferência)
enquanto omite `rehype-highlight` (`Markdown` em `content-renderer` envolve
`MarkdownView` com destaque de sintaxe e compartilha a mesma prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pt-br" />

Paleta de comandos no estilo `Cmd+K`. Ela gerencia automaticamente o estado de abertura via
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
shortcut?, onSelect }`. Faz correspondência aproximada (fuzzy match) por title + keywords; setas do teclado
+ Enter navegam e selecionam; Esc fecha. Passe `open` / `onOpenChange` para o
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
a barra de filtros completa e o barrel de ícones fora do chunk da rota). Passe
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) em
`AdminDataTable` para localizar as caixas de seleção de linhas e os anúncios de seleção.
(Não há exportação `<AdminFilters>` nem recurso integrado de salvar visualização.)
Os controles quebram de linha dentro da largura disponível. Um filtro `search`
cresce para aproveitar o espaço livre; controles de seleção e intervalo encolhem antes de
transbordar. Use um campo de busca com debounce por barra de ferramentas — edições pendentes com debounce
ficam vinculadas à sua `searchKey`, portanto alternar entre campos de busca, receber
atualizações externas de `values` ou chamar a redefinição cancela edições pendentes obsoletas
imediatamente; envios ecoados mantêm digitações mais recentes intactas, e o disparo mescla
os valores de filtro não relacionados à busca mais recentes sem reiniciar o temporizador de debounce em
renderizações de filtros não relacionadas.

Intervalos de datas armazenam `<key>From` e `<key>To`; intervalos numéricos armazenam `<key>Min` e
`<key>Max`. Atualizar um intervalo de datas emite ambas as extremidades em um único `onChange`, preservando
os demais valores de filtro. Passe `dateRangeTranslations` e
`dateRangePickerTranslations` em `<FilterToolbar>` para localizar entradas `date-range`
e popovers de calendário; um `placeholder` por filtro em uma entrada `date-range`
sobrescreve o placeholder compartilhado de intervalo de datas. Um intervalo parcial, incluindo
zero numérico, conta como ativo e pode ser redefinido. `onReset` permite que o host restaure
seus próprios padrões.

## Layout e utilitários {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pt-br" />

Painel lateral — esquerda, direita, topo, base:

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

Use `width` para âncoras à esquerda/direita e `height` para topo/base
(não há prop `size` predefinida). Variantes via prop `variant`:
- `temporary` (padrão) — sobrepõe o conteúdo, fecha ao clicar no backdrop
- `persistent` — empurra o conteúdo
- `permanent` — sempre visível

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pt-br" />

Um wrapper de conteúdo em pilha vertical (`gap` consistente entre seções,
`fill` opcional). Ele **não** renderiza um cabeçalho de título/breadcrumb
— componha `<Breadcrumbs>` + um título acima dele, ou use um layout.
Para breadcrumbs, use o componente autônomo `<Breadcrumbs>` (acima):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

Use `DocSidebar` para páginas e `DocSectionNav` para títulos dentro da página
atual. Dê a cada página um ID estável e um `href` para que ela possa abrir em
outra aba. Passe o ID da página atual como `activeId`. Para um capítulo que
apenas agrupa tópicos, forneça `children` e omita `href`.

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

Com um layout estático do Lumen, o `DocSidebar` registra automaticamente o
inicializador para a página atual. Um índice personalizado pode usar o mesmo
comportamento. Posicione sua raiz **dentro** de um `nav` ou `aside` rolável.
Use um título e um ID do primeiro item estáveis no servidor e no cliente.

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
alvos de fragmento dentro da barra lateral e a rolagem manual do leitor. O
hook do servidor retorna um objeto vazio sem um renderizador coletor ou quando
desabilitado. Com scripts desabilitados, o link atual permanece marcado e
utilizável.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pt-br" />

O `<Accordion>` é orientado a configuração — passe um array `items` (não há
componente filho `<Accordion.Item>`). Apenas um painel aberto por padrão; passe
`multiple` para permitir vários painéis abertos:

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
`id` e `aria-controls` determinísticos baseados em `useId()` no
`AccordionSummary`, mantendo intacto qualquer `id` externo de deep link entre
SSR e hidratação.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pt-br" />

O módulo `animate` exporta `AnimateBorder` — um `Box` com borda em gradiente
animado — e `MotionLazy`, um provider que carrega recursos do framer-motion
sob demanda (não há um wrapper genérico de entrada `<Animate type="fade-up">`):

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

Incorpora um SVG inline e aplica uma cor via máscara CSS (usa
`currentColor` por padrão — passe qualquer cor CSS, por exemplo um token de
tema via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permite colorir ícones sem exportar cópias por cor.

### Gaveta de configurações — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pt-br" />

Gaveta de configurações no aplicativo (modo de tema, layout, predefinição de
cor). Envolva o aplicativo em `<SettingsProvider>`, monte `<SettingsDrawer>`
uma única vez e abra-o pelo hook `useSettingsDrawer` — não há um componente
único `<Settings>` com props `open`/`onClose`:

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

O estado é mantido pela store de configurações do Prism (`useSettingsStore`
de `@omnitron-dev/prism/state`) — persistido no localStorage. Passe `labels`
em `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) para localizar o
título da gaveta (conectado ao `aria-labelledby` do paper), os controles do
painel e os nomes dos modos de tema.

### Registro de alterações — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pt-br" />

Renderiza um feed de alterações (não há um componente único `<Changelog>`
— componha um `<ChangelogTimeline>` com filhos `<ChangelogEntry>`):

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
- **Navegação por teclado** — completa para menus, abas, steppers, paleta
  de comandos e lightbox.
- **Papéis ARIA** — atributos `role` / `aria-*` corretos.
- **Texto para leitores de tela** — helper de estilo `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) para botões apenas com
  ícone e indicadores de estado.
- **Movimento reduzido** — animações respeitam `prefers-reduced-motion`.

Botões / campos de entrada / selects herdam a base de acessibilidade do MUI v9,
que está em conformidade com WCAG 2.1 AA por padrão.

## Refs (React 19) {#refs-react-19}

Todo componente do Prism expõe seu elemento DOM subjacente pela prop padrão
`ref`. O React 19 roteia `ref` diretamente pelas props — **não há wrapper
`forwardRef`** para atravessar, e os pontos de chamada consumidores também não
precisam de `React.forwardRef`.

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

Componentes que expõem um handle imperativo anexam o tipo do handle por meio
de um campo `ref?: Ref<HandleType>` na interface de props — mesma ergonomia
no ponto de chamada, sem cerimônia de `useImperativeHandle` no lado
consumidor.

## Props de slot do MUI v9 {#mui-v9-slot-props}

Para componentes com slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …), o
Prism reexporta a API `slotProps` do MUI v9. As formas legadas
`InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` ainda funcionam por
compatibilidade retroativa, mas emitem um aviso de descontinuação no modo de
desenvolvimento do MUI v9 — migre para `slotProps={{ input: { … } }}` etc.
conforme for alterando cada consumidor.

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

Estes são exportados de `@omnitron-dev/prism/components` e não tinham uma
entrada aqui. Estão listados com suas assinaturas reais em vez de exemplos
inventados — o que faltava era registrar que eles existem.

### Listas e layout {#lists-and-layout}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista em janela sobre `@tanstack/react-virtual`. Mede as linhas conforme são montadas, portanto **alturas variáveis funcionam** e uma linha pode expandir sem quebrar a rolagem. Mantenha `getKey` estável e passe um novo array `items` ao reordenar para que as medições de linhas em cache sobrevivam a rolagens e re-renderizações não relacionadas do pai. Defina `maxHeight` quando o pai não tiver altura limitada, por exemplo dentro de um Dialog (aplica `contain: 'content'` em vez de `'strict'` para que viewports de altura automática permaneçam visíveis). `onEndReached` mede a distância real de rolagem em relação a `loadMoreThreshold` e dispara uma vez por visita ao limiar (e novamente quando uma cauda anexada permanece dentro do alcance) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envolve cada filho direto em uma célula de grade |
| `ContentRoot` | `div` estilizada | O contêiner tipográfico no qual o renderizador de conteúdo desenha |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegação de documentos](#doclayout) com trilho compacto opcional |

### Conteúdo {#content}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (em `@omnitron-dev/prism/components` e `content-renderer`) adiciona realce de sintaxe; `MarkdownView` é exportado **apenas** de `@omnitron-dev/prism/components/markdown-view` (não de `@omnitron-dev/prism/components`) e renderiza Markdown + HTML sanitizados sem gramáticas de realce; ambos aceitam `math` para KaTeX sob demanda |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Um emoji de um conjunto sem carregar o dataset do seletor (subcaminho autônomo `@omnitron-dev/prism/components/emoji`; o estado de falha de SVG do Twemoji permanece isolado por glifo `native`) |
| `FlagIcon` | `{ code, … }` | Bandeira de país, como usada por `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recorre a um ícone quando a origem falha |

### Feedback e sobreposições {#feedback-and-overlays}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro do fluxo em vez de na borda da página. Para erros de formulário, veja a política em [Formulários](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sem o provider — para uma superfície que não possui um `<PrismProvider>` acima dela |
| `CustomPopover` | `{ … }` | O popover para o qual `usePopover()` foi construído |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares sobrepostos com contagem de excedentes |

### Gráficos {#charts}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Linhas de legenda, utilizáveis separadamente de um gráfico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton no formato de gráfico |

### Internos de navegação {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
formam a API de navegação e estão documentados acima. As partes a partir das
quais eles são montados — `Nav`, `NavList`, `NavSubList`, `NavItem`,
`NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`,
`NavSubheader` — são exportadas para que um projeto possa construir um formato
de navegação que os quatro presets não cubram. Recorra a eles apenas nesses
casos; os presets trazem o comportamento de acessibilidade.

### Em outros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` têm sua própria
página: [Mapas](./maps.md). Os inputs `Field.*` estão em [Formulários](./forms.md).

## Documentos de pesquisa {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

`@omnitron-dev/prism/components/research` adiciona um caminho que preserva o código-fonte de Markdown → documento tipado → React (e exporta o componente autônomo `ResearchDiagram` com suporte a `embeddedMedia?: 'inline' | 'text'` para aceitar fluxogramas estritamente somente texto antes de carregar o Mermaid, mantendo mecanismos que não são Mermaid como blocos de código-fonte). Importe `@omnitron-dev/prism/components/research/styles.css` uma vez. Ele oferece suporte a GFM, âncoras de título Unicode estáveis, avisos (admonitions), abas, KaTeX e diagramas Mermaid estritos. `parseResearchMarkdown(source, documentId)` retorna a árvore do documento, o sumário de títulos e diagnósticos; os atributos de nó retêm as posições no código-fonte.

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

Use `$...$` / `$$...$$` para fórmulas matemáticas, um bloco delimitado `mermaid` para diagramas e um bloco delimitado `prism` contendo `{"type":"quantity","version":1,"props":{"value":3}}` para um widget registrado. `:::note`, `:::warning` e `:::tabs` com `:::tab{label="..."}` aninhado usam sintaxe de diretivas. Widgets personalizados são componentes React comuns pertencentes ao host, com validação explícita e versionada de props. O código-fonte não pode importar JavaScript, registrar componentes nem conceder acesso. Os registros pertencem a cada documento, não a um estado global do processo. `TipTapRenderer` também expõe `nodeRenderers` e `inheritRegisteredNodes`; os registros globais existentes continuam suportados por padrão, enquanto `ResearchDocument` desativa a herança.

HTML bruto e construções não suportadas permanecem inertes com diagnósticos do código-fonte. Mecanismos de diagrama não suportados retêm seu código-fonte; Pintora não é interpretado como Mermaid. O TeX é executado com `trust` desabilitado e limites de expansão/tamanho. O código-fonte Mermaid não pode alterar a configuração do renderizador; o SVG renderizado é sanitizado e exibido como uma imagem SVG isolada, preservando os estilos de layout sem inserir CSS controlado pelo documento na página. Elementos ativos e links são removidos; a fronteira de imagem do navegador desativa scripts e recursos externos. Alterações de tema são serializadas. Os diagramas são centralizados até sua largura natural e encolhem até 75% em telas estreitas antes de rolar horizontalmente; renderizadores personalizados podem reutilizar `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passe `sourceProfile="docusaurus"` ao renderizar conteúdo que usa âncoras de título `{#id}` explícitas, links de fragmento com namespace e callouts no estilo Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callouts aninhados com dois-pontos extras, aberturas literais sem fechamento correspondente, blocos delimitados intactos dentro de código/matemática/HTML bruto e callouts imediatamente após um comentário HTML completo ou `<div>` pareado simples). Para renderização de mensagens não confiáveis ou privadas, `Markdown` de `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` de `@omnitron-dev/prism/components/markdown-view` suportam `embeddedMedia="text"` para exibir descrições de imagens mantendo os links comuns clicáveis. Os limites de código-fonte/AST/bloco/aresta restringem a entrada aceita, **não o tempo de execução**: o Mermaid é executado na thread principal do navegador. Widgets pertencentes ao host devem obedecer de forma independente às políticas de acessibilidade, recursos, rede e permissões do host. Este renderizador fornece apresentação, não verificação de provas ou semântica de provas específica de domínio. O host é responsável pela identidade imutável da revisão, verificação de digest, autorização e publicação. Blocos desconhecidos ou com falha preservam o código-fonte em vez de se disfarçarem como uma verificação bem-sucedida.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

Um editor científico orientado a blocos que usa Tiptap/ProseMirror e o mesmo contrato de Markdown, fórmulas matemáticas, diagramas e widgets do `ResearchDocument`.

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

`initialSource` é intencionalmente apenas inicial, não uma string controlada a cada pressionamento de tecla. Substitua a `key` do React ao carregar outra edição ou ao reconciliar explicitamente um conflito. `onChange` recebe um `ResearchSnapshot` síncrono e imutável (`format`, `blocks`, `getSource()`); uma operação de salvamento não aguarda uma atualização com debounce. Persista o Markdown retornado, não o JSON interno do ProseMirror. O host é responsável por revisões, autorização, requisições de salvamento, conflitos e colaboração.

| Prop | Finalidade |
| ---- | ---------- |
| `initialSource` | Markdown inicial. O código-fonte original é mantido para blocos inalterados. |
| `onChange` | Snapshot da transação; mantenha o snapshot mais recente em uma ref para evitar re-renderizar toda a aplicação. |
| `ref` | `getSnapshot()`, `focus()` e `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Bloqueia tanto os controles quanto a superfície editável. |
| `maxSourceLength` | Limite de comprimento do código-fonte em unidades de código UTF-16, limitado pelo limite global do parser de pesquisa. |
| `labels`, `previewLabels` | Controles do editor e rótulos científicos de pré-visualização compartilhados. |
| `widgets` | Registro `ResearchWidgets` explícito e com escopo definido. |
| `insertions` | Receitas de bloco adicionais `{ id, label, source, keywords? }` fornecidas pelo host. |
| `blockControls` | Exibe uma margem contextual de bloco (padrão `true`). Os comandos de teclado permanecem disponíveis quando oculta. |
| `className`, `sx` | Personalização de apresentação compatível com o tema. |

Digite `/` em um parágrafo vazio para abrir a paleta de inserção. Títulos, listas, listas de tarefas, código, equações em linha e tabelas GFM simples têm estrutura editável. Equações em bloco, diagramas, widgets registrados e sintaxe não suportada preservam o código-fonte como blocos atômicos com uma pré-visualização científica e um diálogo de código-fonte. A margem contextual oferece inserção e um menu de bloco no bloco sob o cursor ou selecionado. Arraste a alça para reordenar; use o menu em dispositivos sensíveis ao toque. Ctrl/Command + Alt + Seta para cima/baixo move o bloco atual sem um ponteiro. Todos os três caminhos compartilham transações ProseMirror baseadas em identidade, rejeitam identidades obsoletas e preservam o cursor dentro de um parágrafo movido. Cada operação discreta de bloco é uma etapa de desfazer independente, separada da digitação adjacente. Os rótulos `blockMenu` e `dragBlock` podem ser localizados. Apenas uma margem é montada para o documento; o conteúdo científico não é copiado para uma segunda árvore DOM editável. Edições do documento inteiro e do código-fonte de um bloco são operações explícitas. Alternar para `readOnly` fecha os diálogos de edição abertos e bloqueia comandos de transação. Mesclagens de células de tabela não suportadas e operações acima do orçamento são rejeitadas, não achatadas ou truncadas silenciosamente; se um filtro ProseMirror rejeitar uma transação de edição de documento, de código-fonte de bloco ou de link, o editor gera `source_rejected` e mantém o diálogo aberto com a entrada do usuário intacta.

Blocos intocados preservam as quebras de linha e a sintaxe originais. Blocos suportados editados são serializados com escape de Markdown. Isso **não** é uma garantia de preservação exata de bytes após cada edição: a transferência pela área de transferência em HTML pode canonizar Markdown comum. Átomos de fórmula, código-fonte científico opaco e formatação suportada são mantidos. Links no estilo de referência, tabelas alinhadas e construções desconhecidas permanecem como blocos de código-fonte em vez de serem aproximados de forma destrutiva. IDs de bloco da sessão não são IDs estáveis de publicação ou citação; mantenha a identidade imutável da edição e os localizadores de código-fonte no modelo da aplicação.

As pré-visualizações científicas são ativadas próximo à viewport. O React não re-renderiza o documento pai a cada transação; a serialização de blocos inalterados fica em cache por nó imutável do ProseMirror. A serialização e a validação estrutural ainda têm custos proporcionais ao documento, e as visualizações de nós React têm um custo. Meça a latência de entrada do navegador separadamente do parsing ou da serialização; não há garantia de edição em tempo constante ou de tamanho arbitrário de documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

Uma superfície React Flow configurável para relações de conhecimento tipadas. O modelo de dados é independente das coordenadas dos nós do React Flow. Uma relação é um nó de primeira classe com ocorrências de entrada e saída ordenadas e nomeadas; ela não é achatada em arestas em pares não relacionadas.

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

O componente não certifica a relação. O host determina se ela representa citação, hipótese, derivação ou outra relação. Participantes repetidos em diferentes papéis são preservados e ciclos são permitidos. A validação de entrada rejeita identidades duplicadas e referências pendentes. IDs de entidade e de relação têm namespaces independentes.

| Prop | Finalidade |
| ---- | ---------- |
| `data` | `KnowledgeGraphData` com entidades e relações. |
| `visibleBudget` | Máximo de nós de entidade + relação visíveis; padrão 300. |
| `labels` | Controles, instruções e diagnósticos localizados. |
| `onSelect` | Seleção de entidade ou relação, incluindo limpeza da seleção. |
| `layout` | Coordenadas fornecidas pelo host para uma `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuais após um arrasto; não é uma mutação semântica do grafo. |
| `renderDetails` | Inspetor do host para o objeto selecionado. |
| `height` | Altura do mapa, padrão 560px. |
| `edgeLabelGap` | Espaçamento mínimo no espaço do canvas entre rótulos de papel medidos e nós; padrão 8. |
| `edgeLabelMaxWidth` | Largura máxima do rótulo antes da quebra de linha, em unidades do canvas; padrão 240. |
| `className`, `sx` | Estilização e integração com o tema. |

O índice pesquisável e o mapa compartilham a seleção. O controle de expandir abre um espaço de trabalho acessível em tela cheia cujo diálogo recebe seu nome acessível a partir do título visível do grafo (`aria-labelledby`), mantendo a seleção e o layout; Escape ou Recolher fecha o diálogo e restaura o foco do teclado para o botão de expandir (`labels.title`, `labels.expand` e `labels.collapse` localizam esses controles). Controles de índice acessíveis por teclado e uma visualização em lista oferecem alternativas à navegação espacial. Uma vizinhança limitada admite uma relação apenas em conjunto com todas as suas extremidades. A interface relata relações omitidas explicitamente. Um grafo grande começa com um índice a partir do qual o usuário escolhe uma vizinhança; uma aresta ausente nessa visualização não significa uma relação ausente. Passe apenas dados autorizados: esse orçamento de apresentação não é controle de acesso, limite de armazenamento nem substituto para paginação no lado do servidor. A grade padrão é um layout inicial determinístico, não uma ordenação causal. Use `entityNodeId` e `relationNodeId` ao fornecer coordenadas.

Os rótulos de papel compartilham uma única camada de posicionamento medida. Cada ocorrência ordenada mantém seu texto completo e identidade, incluindo participantes repetidos. O Prism mede a caixa de rótulo renderizada, quebra a linha de papéis longos e posiciona as caixas livres de outros rótulos e nós. Rótulos deslocados têm uma linha guia pontilhada até o ponto médio de seu próprio caminho. O posicionamento é determinístico para a geometria medida; ele não garante um layout globalmente mínimo nem codifica prioridade semântica por meio da posição.

O componente recalcula o posicionamento quando caminhos, textos, fontes ou dimensões dos nós mudam. Pan e zoom transformam a mesma geometria de mundo. O controle de ajuste inclui rótulos fora dos limites do nó; edições subsequentes preservam a viewport do usuário. Todas as arestas admitidas permanecem montadas para que o descarte por viewport (viewport culling) não possa descartar papéis silenciosamente nem alterar seu posicionamento. `visibleBudget` ainda limita a projeção de incidência admitida. Selecione uma linha para inspecionar sua relação e sua lista ordenada completa de portas; o índice pesquisável permanece como uma alternativa por teclado. Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` para gerenciar navegação em vizinhanças aninhadas (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando o foco.

### Escolhas de motor e escopo {#engine-choices-and-scope}

O editor científico estende a stack existente de Tiptap/ProseMirror, evitando um segundo modelo de documento incompatível. O BlockNote oferece uma experiência de blocos pronta sobre o ProseMirror; o Lexical fornece outro sistema de estado de editor e plugins; o Slate/Plate, o Milkdown, o Editor.js e o Quill oferecem contratos de integração diferentes. Nenhum deles é automaticamente mais rápido para essa carga de trabalho. O caminho escolhido mantém o design MUI controlado pelo host do Prism, a preservação de Markdown e a renderização científica sob um único contrato. As [orientações de desempenho](https://tiptap.dev/docs/guides/performance) do Tiptap embasaram as assinaturas de transação e a renderização isolada em React.

O React Flow é usado para diagramas de relações interativos e inspecionáveis. Suas [orientações de desempenho](https://reactflow.dev/learn/advanced-use/performance) embasam componentes de nó estáveis, projeções memoizadas e visualizações delimitadas. Renderizadores Canvas ou WebGL, como Cytoscape ou Sigma, continuam sendo escolhas possíveis no nível do host para visões gerais agregadas após medir a escala real. O componente atual não é um canvas irrestrito de milhões de nós nem um motor de raciocínio semântico. Ambos os componentes oferecem suporte a rótulos, dados, políticas e registros de extensão controlados pela aplicação; nenhum dos dois exige um backend de domínio específico.

O editor de pesquisa do Prism é uma interface implementada de forma independente sobre o núcleo aberto do Tiptap/ProseMirror. Ele não inclui o template pago Notion da Tiptap. O estilo de interação por blocos não é um formato de armazenamento nem um modelo de prova. Colaboração em tempo real, identidades duráveis de blocos, rascunhos offline, comandos semânticos específicos de domínio e verificação de provas exigem protocolos explícitos do host e não estão implícitos nos controles de bloco. A suíte de aceitação em navegador cobre arrasto real, movimentação por teclado, layouts escuros estreitos, acessibilidade e snapshots exatos do código-fonte serializado. Uma amostra separada de digitação com 2.000 blocos registra tempos de beforeinput até o quadro de animação; essas são medições locais de diagnóstico, não INP de campo nem uma alegação de editor mais rápido.

### Componentes exportados adicionais {#additional-exported-components}

| Componente / auxiliar | Ponto de entrada | Finalidade |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Seletor de emojis pesquisável (conjunto de dados de ~80 kB gz; importe por seu subcaminho para mantê-lo restrito à rota) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderizador de glifo de emoji único sem o catálogo de busca do seletor |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderizador sanitizado de Markdown + HTML sem gramáticas de realce de sintaxe (oferece suporte a `math` para KaTeX sob demanda) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Imagens com proporção preservada e botões de ação acessíveis para avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campos de formulário isolados para upload de arquivos sem seletores de data/hora ou pacotes de editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Estilos reutilizáveis de folha inferior móvel abaixo de `sm` para `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Auxiliar de estilo opcional para chips que permite quebrar rótulos longos sem espaços enquanto mantém ícones e controles de exclusão sem encolher |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Bloco independente de diagrama Mermaid com lista de permissão de fluxograma em texto `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Disposição de rótulos de mapa ordenada por prioridade e sem sobreposição ao redor dos controles do MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Exibição estruturada somente leitura do TipTap sem dependências do editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabela acessível de comparação numérica em escala compartilhada com formas SVG distintas |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra acessível de paginação por cursor opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) com preservação de foco |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Auxiliares neutros ao servidor para formatação exata de decimais e valores de moeda (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Fábrica neutra ao servidor de monitor de atualizações sem React ou MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Trilho horizontal de itens com encaixe de rolagem via CSS, `itemWidth` responsivo e setas de rolagem sensíveis ao foco do mouse |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip de status de contagem regressiva com suporte a localidade que transita por `later` → `soon` → `urgent` → `overdue` com um tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Espaço de posicionamento recolhível `tile`/`banner`/`compact` com estado de carregamento que preserva o layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Auxiliar de estado de acordeão controlado/não controlado |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Acionador imperativo de boundary e auxiliares de análise de quadros de pilha |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin de spoiler para Markdown e auxiliares de conversão HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitivos e extensões personalizáveis da barra de ferramentas do TipTap |

## Importações opcionais de componentes {#opt-in-component-imports}

O Console importa seus componentes por meio de pontos de entrada dedicados no pacote. Cada entrada possui tanto JavaScript quanto declarações de tipo na compilação publicada, permitindo que as aplicações utilizem navegação, feedback e tabelas de dados sem carregar mapas ou editores de texto rico.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Os seguintes grupos de componentes podem ser importados de forma independente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (além de subcaminhos dedicados de folha de estilos `*/styles.css` para `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Use `@omnitron-dev/prism/core` (ou `@omnitron-dev/prism/core/ltr` para apps LTR fixos sem `stylis-plugin-rtl`) para `PrismProvider` e seus hooks principais, `@omnitron-dev/prism/ui` para primitivos leves de MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` para composição de layouts, `@omnitron-dev/prism/state` para stores, `@omnitron-dev/prism/netron` para RPC e guardas de autenticação, e os pacotes neutros ao servidor `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` ao evitar dependências de UI do cliente. O barrel raiz continua compatível, mas as importações opcionais dão ao consumidor um controle mais rigoroso do seu grafo de dependências.

## Veja também {#see-also}

- [Blocos](./blocks.md) — compostos de página inteira construídos a partir de componentes
- [Layouts](./layouts.md) — componentes de shell
- [Formulários](./forms.md) — `<Field>` + formulários orientados por esquema
- [Catálogo de hooks](./hooks-catalog.md) — todos os 55 hooks React
- [Tema](./theme.md) — cores, tipografia, modo escuro
