---
sidebar_position: 3
id: "pt-br/frontend/prism/blocks"
slug: "/pt-br/docs/frontend/prism/blocks"
title: "Blocos"
description: "Composições de página inteira — insira uma, preencha os slots e publique uma tela."
locale: "pt-br"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Blocos {#blocks}

Os blocos ficam um nível acima de [layouts](./layouts.md) e componentes.
São composições de mais alto nível — formulários e guards de autenticação,
um painel de dashboard recolhível e uma tabela de dados completa — que você
adiciona a uma rota, conecta aos seus callbacks de dados e publica.

Importe `AuthBlock`, `DashboardBlock` e `DataGridBlock` de `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulários de autenticação e guards de rota {#authblock}

`AuthBlock` é um **namespace** de formulários de autenticação prontos —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword` e `AuthBlock.VerifyCode` (os mesmos
componentes também são exportados individualmente como `LoginForm`,
`RegisterForm`, etc.). Não existe um único componente `<AuthBlock mode="…">`
— renderize o formulário de que você precisa e conecte o seu `onSubmit`:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="pt-br" />

### Os formulários {#the-forms}

| Membro (namespace) | Exportação avulsa | Payload de envio |
| ------------------ | ----------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props comuns dos formulários {#common-form-props}

| Prop | Tipo | Observações |
| ---- | ---- | ----------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Handler de envio do formulário |
| `loading` | `boolean` | Desabilita e exibe progresso. Opcional — veja abaixo |
| `disabled` | `boolean` | Desabilita o formulário |
| `schema` | `z.ZodSchema` | Substitui a validação Zod integrada |
| `labels` | substituição de rótulos por campo | Internacionalização (i18n) / personalização de textos |
| `sx` | `SxProps<Theme>` | Estilos para o wrapper do formulário |
| `slotProps` | `{ wrapper, submitButton, textField }` | Substituições de slots do MUI |

Os formulários usam react-hook-form + Zod internamente — você já recebe
validação de e-mail e erros por campo prontos.

**Você não precisa passar `loading` para evitar um envio duplo.**
O formulário aguarda a conclusão de `onSubmit` e recorre ao próprio
`isSubmitting` do react-hook-form, de modo que todos os controles ficam
desabilitados enquanto a promise estiver pendente. Passe `loading` caso
o componente *superior* controle uma pendência que o formulário não
consegue enxergar — por exemplo, um redirecionamento executado após o
login, em que o botão deve permanecer desabilitado depois que
`onSubmit` for resolvido.

**Mensagens de erro de `onSubmit` são exibidas de forma sanitizada.**
Uma rejeição é capturada e sua mensagem é renderizada acima do
formulário, a menos que pareça conter algo interno — um stack frame, um
errno, um trecho de SQL, um caminho de arquivo ou o valor de uma
credencial vazada. A verificação analisa o *valor*, portanto
"A senha deve conter pelo menos 2 dígitos" e "Token de redefinição
expirado" chegam ao usuário; `password=hunter2` e um JWT não.

### Props por formulário {#per-form-props}

| Formulário | Prop | Observações |
| ---------- | ---- | ----------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` e `showForgotPassword` têm padrão `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` tem padrão `false`; `requireTerms` tem padrão `true` |
| Register / ResetPassword | `minPasswordLength` | Alimenta o schema integrado (padrão `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Padrão 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Segundos até o botão Reenviar ser reabilitado (padrão 60) |

O reenvio é protegido contra um segundo clique enquanto a primeira
requisição ainda estiver aberta, então um clique duplo envia apenas um
código em vez de dois — o que importa em um endpoint com limite de taxa,
em que a segunda tentativa é justamente o que bloqueia o usuário fora do
fluxo que ele está concluindo.

### Guards de rota {#route-guards}

O bloco também exporta guards de rota componíveis (cada um recebe um
hook `useAuth` para que você possa conectar sua própria store de
autenticação):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

`AuthGuard` também aceita `loadingComponent` e `unauthenticatedComponent`;
`GuestGuard` aceita `loadingComponent`, `onAuthenticated` e
`authenticatedComponent`; e `RoleBasedGuard` aceita adicionalmente
`permissionStrategy` (`'any' | 'all'`, padrão `'all'`),
`requireEmailVerified` (padrão `false`) e `onAccessDenied` (chamado com
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Os helpers `hasRole`, `hasPermission` e `createConditionalRender`
são exportados para verificações inline. `hasRole` e `hasPermission`
seguem o comportamento fail-closed: passar um array obrigatório vazio
(`[]`) sempre retorna `false`.

## `<DashboardBlock>` — painel de conteúdo recolhível {#dashboardblock--collapsible-content-panel}

Use `DashboardBlock` para uma seção com título que carrega, falha ou recolhe de forma independente das seções vizinhas. Forneça o conteúdo e coloque os comandos secundários em `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="pt-br" />

| Prop | Tipo | Finalidade |
| ---- | ---- | ---------- |
| `title` / `subtitle` | `string` | Texto do cabeçalho |
| `icon` | `ReactNode` | Ícone inicial do cabeçalho |
| `actions` | `ReactNode` | Slot no canto superior direito do cabeçalho |
| `children` | `ReactNode` | Corpo do painel |
| `footer` | `ReactNode` | Slot do rodapé |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Estilo visual |
| `loading` | `boolean` | Exibe o skeleton de carregamento |
| `loadingConfig` | `LoadingConfig` | Substituições de skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Exibe o estado de erro (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configuração da UI de erro (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Exibe o estado vazio (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configuração da UI de estado vazio (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Substituições de textos (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Envolve o corpo em um `<ErrorBoundary>` interno com nova tentativa; padrão `true` |
| `disablePadding` | `boolean` | Remove o espaçamento interno do corpo; padrão `false` |
| `footerDivider` | `boolean` | Renderiza um divisor acima de `footer`; padrão `true` |
| `collapsible` | `boolean` | Habilita os controles de recolhimento; padrão `false` |
| `defaultCollapsed` | `boolean` | Estado inicial para um bloco não controlado |
| `mountOnEnter` | `boolean` | Monta na primeira expansão e mantém o estado em recolhimentos posteriores |
| `slotProps` | `{ header?, content?, footer? }` | Substituições de slots, incluindo `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Estado controlado e alterações solicitadas |
| `sx` | `SxProps<Theme>` | Estilos para o contêiner do bloco |

A partir do Prism 0.4.13, o título e o chevron formam um único botão. Clique em qualquer um dos dois, toque na linha do cabeçalho ou foque-a com Tab e pressione Enter ou Espaço. Em seguida, Tab move o foco para as ações secundárias, como **Atualizar**, que mantêm o painel no estado atual. Leitores de tela anunciam o título e o estado expandido. A mesma versão adiciona `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` são exportados para composições totalmente
personalizadas, e `useDashboardBlock` controla o estado de
recolhimento, carregamento e erro (incluindo `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` e `actions.reset()`).
Observe que `EmptyConfig` e `DashboardBlockLabels` são exportados pelo
módulo interno do componente, em vez de serem reexportados pelo barrel
`@omnitron-dev/prism/blocks`.

Capacidade e estado são separados: sem `collapsible`, o bloco permanece
expandido, não renderiza o botão de recolher e ignora ações de
recolhimento do contexto, mesmo que um estado recolhido tenha sido
fornecido. Cabeçalhos personalizados leem a mesma flag `collapsible` de
`useDashboardBlockContext`. Quando habilitado, o bloco recolhe todo o
corpo, incluindo os estados de carregamento, erro e vazio; seu cabeçalho
permanece disponível.

Use `defaultCollapsed` para estado interno ou combine `collapsed` com
`onCollapseChange` para um estado mantido por quem chama o componente.
O callback informa as alterações solicitadas em ambos os modos. O hook
público fornece props de estado, portanto habilite a capacidade
explicitamente ao fazer spread delas:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Controles externos podem usar `actions.expand()`, `actions.collapse()` e
`actions.toggleCollapse()` do hook para atualizar esse mesmo estado
controlado.

## `<DataGridBlock>` — tabela filtrável / ordenável / paginada {#datagridblock--filterable--sortable--paginated-table}

O bloco mais usado. Ele envolve o **MUI X DataGrid** e adiciona uma
barra de ferramentas, ações de linha, seleção e estados de vazio/erro
por trás de uma única API de props. As colunas são `GridColDef`s do MUI
e as linhas são passadas diretamente pela prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <span>{fDate(p.value)}</span> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="pt-br" />

### Colunas {#columns}

As colunas são `GridColDef`s padrão do MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, etc.
(Não um `ColumnDef` proprietário.) A visibilidade das colunas é
controlada via `columnVisibilityModel` / `onColumnVisibilityChange`, ou
pelo alternador `columnVisibility` da barra de ferramentas. Filhos
personalizados da barra de ferramentas ou de slots dentro de
`<DataGridBlock>` podem ler o estado da grade via
`useDataGridBlockContext()` de `@omnitron-dev/prism/blocks`.

### Ações de linha {#row-actions}

Quando 1 ou 2 ações estiverem visíveis para uma linha, `rowActions` são
renderizadas como `IconButton`s inline com `Tooltip`s; quando 3 ou mais
ações estiverem visíveis, elas são agrupadas em um menu suspenso por
linha. Cada ação possui uma chave e recebe a linha e o evento de clique
(use `rowActionsWidth`, padrão `80`, para ajustar a largura da coluna
de ações):

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

As ações aceitam `disabled` / `hidden` (booleano ou `(row) => boolean`),
`color` e `divider`. (Não há um campo `confirm` integrado — abra seu
próprio `<ConfirmDialog>` a partir de `onClick`.)

### Seleção e operações em lote {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` informa o `GridRowSelectionModel` do MUI; controle
sua própria barra de ações em lote a partir dessa seleção.

### Configuração da barra de ferramentas {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

Por padrão, todos os controles da barra de ferramentas (`quickFilter`,
`columnVisibility`, `densitySelector`, `export.csv`, `export.print`),
`selection.enabled` e `disableRowSelectionOnClick` vêm definidos como
`true`, e `height` tem padrão `500`.
`export.excel`, `export.fileName` e `columnVisibility.defaultModel` são
declarados em `DataGridToolbarConfig` para compatibilidade futura, mas
não estão conectados ao `DataGrid` do MUI X na `v0.4.43`; passe
`columnVisibilityModel` ou `slotProps` diretamente em `<DataGridBlock>`
quando precisar de visibilidade inicial ou opções de exportação
personalizadas. Outras props de `<DataGridBlock>` incluem `error`,
`errorMessage`, `onRetry`, `density`, `autoHeight`, `height`,
`hideFooter`, `rowHeight`, `onRowDoubleClick`, `selectionModel`,
`slots`, `slotProps` e as opções `disableColumnMenu` /
`disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dados no servidor — `useDataGridBlock` {#server-side-data--usedatagridblock}

Para paginação, ordenação e filtragem controladas pelo servidor, use o
hook `useDataGridBlock`: passe um `fetcher` e conecte o estado e os
handlers retornados ao bloco no modo de paginação no servidor. **Não**
faça spread de `grid` diretamente em `<DataGridBlock>` — `grid.error` é
`Error | null`, enquanto a prop `error` de `<DataGridBlock>` é um
`boolean` (converta com `error={!!grid.error}` e
`errorMessage={grid.error?.message}`), e `total`, `refresh` e `reset`
não são props de `DataGridBlock`:

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

A barra de ferramentas aplica termos de busca separados por espaço em
`filterModel.quickFilterValues`. Grades no cliente filtram suas linhas
imediatamente após a janela de debounce. Grades no servidor passam os
mesmos termos ao fetcher, com `quickFilterValue` disponível como texto
unido. Encaminhe o `signal` da requisição ao seu cliente HTTP para
cancelar trabalhos substituídos. A grade exibe apenas a resposta mais
recente, mesmo quando o servidor conclui uma requisição mais antiga
depois. A tecla Esc limpa a busca. Passe `toolbar={{ show: false }}`
para omitir a barra de ferramentas.

O hook também aceita `initialSortModel`, `initialFilterModel`,
`autoFetch` (padrão `true`) e `keepPreviousData` (padrão `true`), e
retorna `error` (`Error | null`), `refresh()` e `reset()`. Para dados
no cliente, basta passar o array `rows` completo e usar o modo de
paginação padrão (`'client'`).

## Quando usar um bloco vs. compor os seus próprios {#when-to-use-a-block-vs-compose-your-own}

| Escolha um bloco quando… | Componha componentes quando… |
| ----------------------- | ------------------------ |
| A tela segue um padrão comum | O layout difere do modelo |
| Você quer consistência entre várias telas semelhantes | A tela é única |
| A velocidade de iteração importa mais do que o controle | A precisão de pixel importa mais do que a velocidade |
| Você está criando superfícies administrativas / de operação | Você está criando uma página de marketing / institucional |

Os blocos são composições de componentes públicos e hooks, então
deixar de usá-los é simples. Se você superar os limites de `<DataGridBlock>`, passe a usar
diretamente o `<DataGrid>` do MUI X (ou `<FilterToolbar>` + `<Table>`
do Prism) sem alterar o restante da sua página.

## Importações por subcaminho {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Ponto de entrada exclusivo para guards {#guard-only-entry-point}

Use `@omnitron-dev/prism/auth` quando precisar de guards sem dependências de formulários ou de layout:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Esse ponto de entrada exporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e seus tipos. Os guards são independentes de roteador. Forneça um hook de autenticação baseado na sessão da aplicação e na política atual do servidor. O `RoleBasedGuard` avalia as permissões durante a renderização, de modo que componentes filhos revogados não possam aparecer em uma renderização desatualizada enquanto um efeito atualiza o estado. Guards de interface nunca substituem a autorização no backend.

O Omnitron usa esse ponto de entrada com [capacidades derivadas de RPC](../../omnitron/access.md), preservando a mesma política de papéis no Console e na CLI.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — do que os blocos são
  compostos
- [Layouts](./layouts.md) — estruturas que contêm os blocos
- [Formulários](./forms.md) — o `<AuthBlock>` usa essas primitivas
