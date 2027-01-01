---
sidebar_position: 3
id: "pt-br/frontend/prism/blocks"
slug: "/pt-br/docs/frontend/prism/blocks"
title: "Blocos"
description: "Composições de página inteira — adicione uma, preencha os slots e entregue uma tela."
locale: "pt-br"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "7796e8c166eaf1fb"
---

# Blocos {#blocks}

Os blocos ficam um nível acima dos [layouts](./layouts.md) e dos componentes.
Eles são composições de mais alto nível — formulários de autenticação + guards,
um painel de dashboard recolhível, uma tabela de dados completa — que você adiciona
a uma rota, conecta aos seus callbacks de dados e entrega em produção.

Importe `AuthBlock`, `DashboardBlock` e `DataGridBlock` de `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulários de autenticação + guards de rota {#authblock}

`AuthBlock` é um **namespace** de formulários de autenticação prontos —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (os mesmos
componentes também são exportados individualmente como `LoginForm`,
`RegisterForm`, etc.). Não existe um único componente `<AuthBlock mode="…">`
— renderize o formulário de que você precisa e conecte seu `onSubmit`:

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
| `loading` | `boolean` | Desabilita + exibe progresso. Opcional — veja abaixo |
| `disabled` | `boolean` | Desabilita o formulário |
| `schema` | `z.ZodSchema` | Sobrescreve a validação Zod integrada |
| `labels` | sobrescritas de rótulo por campo | i18n / personalização de textos |
| `sx` | `SxProps<Theme>` | Estilos para o wrapper do formulário |
| `slotProps` | `{ wrapper, submitButton, textField }` | Sobrescritas de slots do MUI |

Os formulários usam react-hook-form + Zod internamente — você obtém
validação de e-mail e erros por campo sem esforço adicional.

**Você não precisa passar `loading` para evitar um envio duplo.**
O formulário espera pela conclusão de `onSubmit` e utiliza automaticamente o próprio
`isSubmitting` do react-hook-form, mantendo todos os controles desabilitados
enquanto a promise estiver pendente. Passe `loading` quando o *componente pai* controlar
um estado pendente que o formulário não consegue enxergar — por exemplo, um redirecionamento
executado após o login, em que o botão deve permanecer desabilitado mesmo depois da resolução de
`onSubmit`.

**Mensagens de erro de `onSubmit` são exibidas de forma sanitizada.** Uma rejeição
é capturada e sua mensagem é renderizada acima do formulário, a menos que pareça
algo interno — um stack frame, um errno, um fragmento SQL, um
caminho de arquivo ou o valor vazado de uma credencial. A verificação analisa o *valor*, então
mensagens como "Password must contain at least 2 digits" e "Reset token expired"
chegam ao usuário; já `password=hunter2` e um JWT não.

### Props específicas por formulário {#per-form-props}

| Formulário | Prop | Observações |
| ---------- | ---- | ----------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` e `showForgotPassword` têm padrão `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` tem padrão `false`; `requireTerms` tem padrão `true` |
| Register / ResetPassword | `minPasswordLength` | Alimenta o schema integrado (padrão `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Padrão 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Segundos até o botão Reenviar ser habilitado novamente (padrão 60) |

O reenvio é protegido contra um segundo clique enquanto a primeira requisição
ainda estiver aberta, de modo que um clique duplo envia apenas um código em vez de dois — o que
faz diferença em um endpoint com limitação de taxa, onde a segunda tentativa é o que
bloqueia o usuário no fluxo que ele está concluindo.

### Guards de rota {#route-guards}

O bloco também exporta guards de rota componíveis (cada um recebe um
hook `useAuth` para que você possa conectar sua própria store de autenticação):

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
`authenticatedComponent`; e `RoleBasedGuard` aceita ainda
`permissionStrategy` (`'any' | 'all'`, padrão `'all'`),
`requireEmailVerified` (padrão `false`) e `onAccessDenied` (chamado com
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Os auxiliares `hasRole`, `hasPermission` e `createConditionalRender`
são exportados para verificações inline. `hasRole` e `hasPermission` falham de forma segura:
passar um array de requisitos vazio (`[]`) sempre retorna `false`.

## `<DashboardBlock>` — painel de conteúdo recolhível {#dashboardblock--collapsible-content-panel}

Use `DashboardBlock` para uma seção com título que carrega, falha ou recolhe de forma independente dos seus vizinhos. Forneça o conteúdo e coloque comandos secundários em `actions`.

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
| `footer` | `ReactNode` | Slot de rodapé |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Estilo visual |
| `loading` | `boolean` | Exibe o skeleton de carregamento |
| `loadingConfig` | `LoadingConfig` | Sobrescritas de skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Exibe o estado de erro (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configuração da UI de erro (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Exibe o estado vazio (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configuração da UI vazia (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Sobrescritas de texto (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Envolve o corpo em um `<ErrorBoundary>` interno com nova tentativa; padrão `true` |
| `disablePadding` | `boolean` | Remove o preenchimento do corpo; padrão `false` |
| `footerDivider` | `boolean` | Renderiza divisor acima de `footer`; padrão `true` |
| `collapsible` | `boolean` | Habilita controles de recolhimento; padrão `false` |
| `defaultCollapsed` | `boolean` | Estado inicial para um bloco não controlado |
| `mountOnEnter` | `boolean` | Monta na primeira expansão e preserva o estado nos recolhimentos seguintes |
| `slotProps` | `{ header?, content?, footer? }` | Sobrescritas de slots, incluindo `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Estado controlado e alterações solicitadas |
| `sx` | `SxProps<Theme>` | Estilos para o contêiner do bloco |

A partir do Prism 0.4.13, o título e a seta formam um único botão. Clique em qualquer um deles, toque na linha do cabeçalho ou foque com Tab e pressione Enter ou Espaço. Em seguida, Tab move o foco para ações secundárias como **Atualizar**, que mantêm o painel no estado atual. Leitores de tela anunciam o título e o estado de expansão. A mesma versão adiciona `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` são exportados para composição totalmente personalizada junto com os
tipos `EmptyConfig` e `DashboardBlockLabels`, e `useDashboardBlock` controla
os estados de recolhimento, carregamento e erro (incluindo `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` e `actions.reset()`).

Capacidade e estado são separados: sem `collapsible`, o bloco permanece
expandido, não renderiza botão de recolhimento e ignora ações de recolhimento do contexto, mesmo
que um estado recolhido tenha sido fornecido. Cabeçalhos personalizados leem a mesma flag `collapsible`
de `useDashboardBlockContext`. Um bloco habilitado recolhe todo o seu
corpo, incluindo os estados de carregamento, erro e vazio; seu cabeçalho permanece disponível.

Use `defaultCollapsed` para estado interno ou combine `collapsed` com
`onCollapseChange` quando o estado pertencer ao chamador. O callback informa as alterações
solicitadas em ambos os modos. O hook público fornece as props de estado, portanto habilite a
capacidade explicitamente ao espalhá-las:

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
`actions.toggleCollapse()` do hook para atualizar esse mesmo estado controlado.

## `<DataGridBlock>` — tabela com filtros, ordenação e paginação {#datagridblock--filterable--sortable--paginated-table}

O bloco mais utilizado. Ele encapsula o **MUI X DataGrid** e adiciona
barra de ferramentas, ações de linha, seleção e estados de vazio/erro por trás de
uma única API de props. As colunas são `GridColDef`s do MUI e as linhas são passadas
diretamente pela prop `rows`:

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
(Não um `ColumnDef` proprietário.) A visibilidade das colunas é controlada por
`columnVisibilityModel` / `onColumnVisibilityChange`, ou pelo
alternador `columnVisibility` da barra de ferramentas. Barras de ferramentas personalizadas ou filhos de slot dentro de
`<DataGridBlock>` podem ler o estado da grade via `useDataGridBlockContext()` de
`@omnitron-dev/prism/blocks`.

### Ações de linha {#row-actions}

Quando 1–2 ações estão visíveis para uma linha, `rowActions` são renderizadas como
`IconButton`s inline com `Tooltip`s; quando 3 ou mais ações estão visíveis, elas
se recolhem em um menu suspenso por linha. Cada ação possui uma chave e recebe a
linha e o evento de clique (use `rowActionsWidth`, padrão `80`, para ajustar a
largura da coluna de ações):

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

As ações oferecem suporte a `disabled` / `hidden` (booleano ou `(row) =>
boolean`), `color` e `divider`. (Não há campo
`confirm` integrado — abra seu próprio `<ConfirmDialog>` a partir de `onClick`.)

### Seleção e operações em massa {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` informa o `GridRowSelectionModel` do MUI; controle
sua própria barra de ações em massa a partir dessa seleção.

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

Por padrão, todos os controles da barra de ferramentas (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` e
`disableRowSelectionOnClick` têm padrão `true`, e `height` tem padrão `500`.
`export.excel`, `export.fileName` e `columnVisibility.defaultModel` estão
declarados em `DataGridToolbarConfig` para compatibilidade futura, mas não são conectados
ao `DataGrid` do MUI X na `v0.4.46`; passe `columnVisibilityModel` ou `slotProps`
diretamente em `<DataGridBlock>` quando precisar de visibilidade inicial personalizada ou opções
de exportação. Props adicionais de `<DataGridBlock>` incluem `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` e as opções
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dados no servidor — `useDataGridBlock` {#server-side-data--usedatagridblock}

Para paginação, ordenação e filtragem controladas pelo servidor, use o hook `useDataGridBlock`:
passe um `fetcher` e conecte o estado e os handlers retornados ao bloco no
modo de paginação no servidor. **Não** espalhe `grid` diretamente em `<DataGridBlock>`
— `grid.error` é `Error | null`, enquanto a prop `error` de `<DataGridBlock>` é um
`boolean` (converta com `error={!!grid.error}` e `errorMessage={grid.error?.message}`),
e `total`, `refresh` e `reset` não são props de `DataGridBlock`:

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

A barra de ferramentas aplica termos de busca separados por espaço a
`filterModel.quickFilterValues`. Grades no cliente filtram suas linhas imediatamente
após a janela de debounce. Grades no servidor passam os mesmos termos para o fetcher,
com `quickFilterValue` disponível como texto unido. Encaminhe o
`signal` da requisição ao seu cliente HTTP para cancelar trabalhos substituídos. A grade exibe
apenas a resposta mais recente, mesmo quando o servidor conclui uma requisição mais antiga
depois. Escape limpa a busca. Passe `toolbar={{ show: false }}` para omiti-la.

O hook também aceita `initialSortModel`, `initialFilterModel`, `autoFetch`
(padrão `true`) e `keepPreviousData` (padrão `true`), e retorna `error`
(`Error | null`), `refresh()` e `reset()`. Para dados no cliente, basta passar
o array `rows` completo e usar o modo de paginação padrão (`'client'`).

## Quando usar um bloco vs. compor seus próprios componentes {#when-to-use-a-block-vs-compose-your-own}

| Escolha um bloco quando… | Componha componentes quando… |
| ----------------------- | ------------------------ |
| A tela segue um padrão comum | O layout difere do modelo |
| Você quer consistência entre várias telas semelhantes | A tela é única |
| A velocidade de iteração importa mais do que o controle | A precisão de pixel importa mais do que a velocidade |
| Você está criando interfaces de administração / operação | Você está criando uma página de marketing / institucional |

Os blocos são composições de componentes públicos + hooks, então
abandoná-los tem baixo custo. Se o `<DataGridBlock>` não atender mais às suas necessidades, passe a usar o
`<DataGrid>` do MUI X diretamente (ou `<FilterToolbar>` + o
`<Table>` do Prism) sem alterar o restante da sua página.

## Importações por subcaminho {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Ponto de entrada exclusivo para guards {#guard-only-entry-point}

Use `@omnitron-dev/prism/auth` quando precisar de guards sem dependências de formulários ou layout:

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

Esse ponto de entrada exporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e seus tipos. Os guards são independentes de roteador. Forneça um hook de autenticação apoiado pela sessão da aplicação e pela política atual do servidor. O `RoleBasedGuard` avalia as permissões concedidas durante a renderização, de modo que filhos revogados não possam aparecer em uma renderização desatualizada enquanto um efeito atualiza o estado. Guards de interface nunca substituem a autorização no backend.

O Omnitron usa esse ponto de entrada com [capacidades derivadas de RPC](../../omnitron/access.md), preservando a mesma política de papéis no Console e na CLI.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — do que os blocos
  são compostos
- [Layouts](./layouts.md) — estruturas que abrigam os blocos
- [Formulários](./forms.md) — `<AuthBlock>` usa essas primitivas
