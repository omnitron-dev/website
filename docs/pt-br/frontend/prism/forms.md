---
sidebar_position: 5
id: "pt-br/frontend/prism/forms"
slug: "/pt-br/docs/frontend/prism/forms"
title: "Formulários"
description: "Formulários orientados a schema com react-hook-form + zod + Prism Field."
locale: "pt-br"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formulários {#forms}

A camada de formulários do Prism combina **react-hook-form** + **zod**, além de um namespace `Field` com componentes de entrada vinculados ao RHF e um provider de i18n opcional (`SchemaProvider`) para mensagens de validação localizadas.

**Não** há inferência de campos orientada por schema. Você escreve um schema zod, conecta-o ao `useForm` via `zodResolver` e posiciona os componentes `Field.*` endereçados por `name`. A validação é executada pelo resolver; cada `Field` lê seu próprio erro do estado do react-hook-form e o renderiza inline.

## As peças {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

1. **Um schema zod** — a fonte da verdade para estrutura + validação, conectado via `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` controlam o estado do formulário. Os componentes `Field.*` chamam `useFormContext()` internamente, portanto precisam ser renderizados dentro de um `<FormProvider>`.
3. **Componentes `Field.*`** — entradas vinculadas ao RHF do namespace `Field`, endereçadas por `name`.

`Field` é exportado a partir da raiz do pacote e do subcaminho `components`. `zodResolver` vem de `@hookform/resolvers/zod` — ele é uma dependência do Prism, mas **não** é reexportado, portanto importe-o diretamente (essa é a mesma importação usada pelos próprios blocos do Prism):

```tsx
import { Field } from '@omnitron-dev/prism/components';
import { FormAlert } from '@omnitron-dev/prism';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const SignInSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(8).max(128),
  remember: z.boolean().optional(),
});

type SignInInput = z.infer<typeof SignInSchema>;

function SignInForm() {
  const form = useForm<SignInInput>({
    resolver:      zodResolver(SignInSchema),
    defaultValues: { email: '', password: '', remember: false },
  });

  const onSubmit = (data: SignInInput) => authService.signIn(data);

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {form.formState.errors.root && (
          <FormAlert>{form.formState.errors.root.message}</FormAlert>
        )}
        <Field.Text     name="email"    label="Email"    type="email" />
        <Field.Text     name="password" label="Password" type="password" />
        <Field.Checkbox name="remember" label="Remember me" />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          Sign in
        </Button>
      </form>
    </FormProvider>
  );
}
```

:::note{title="FormAlert recebe a mensagem como children"}
`<FormAlert>` não aceita uma prop `error`. A mensagem é passada em seus `children`. Os erros do react-hook-form são objetos `FieldError`, portanto passe `errors.root.message` (uma string), e não o objeto de erro em si. Veja [Exibição de erros](#error-display) abaixo.
:::

## Mensagens de validação localizadas (opcional) {#localized-validation-messages-optional}

`SchemaProvider` **não** recebe uma prop `schema` e **não** controla a renderização dos campos. Ele fornece um contexto de i18n — uma função de tradução `t`, um `locale` e substituições opcionais de `messages` — que produz um conjunto de construtores de schema zod pré-traduzidos. Leia-os com `useSchema()`, que retorna `{ t, locale, schema }`, e componha o schema do seu formulário a partir dos auxiliares `schema.*` para que os erros de validação saiam localizados.

```tsx
import { SchemaProvider, useSchema } from '@omnitron-dev/prism/forms';
import { useTranslation } from 'react-i18next';

function App() {
  const { t, i18n } = useTranslation();
  return (
    <SchemaProvider t={t} locale={i18n.language}>
      <SignInForm />
    </SchemaProvider>
  );
}

// inside a form, build the schema with translated messages:
function useSignInSchema() {
  const { schema } = useSchema();           // throws if no provider
  return z.object({
    email:    schema.email(),               // localized "required"/"invalid"
    password: schema.password({ minLength: 8 }),
  });
}
```

O auxiliar `schema` expõe construtores como `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` e `confirm()` — cada um aceitando substituições de mensagem por chamada. Sem uma biblioteca de i18n, você ainda pode obter as mensagens padrão em inglês pela factory independente:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` é a variante que não lança erro — ela retorna `null` fora de um provider, para componentes que podem ser renderizados de ambas as formas.

## Tipos de campo {#field-types}

Cada controle é um membro do namespace `Field`. Todo campo recebe um `name` (o caminho no RHF), lê seu erro do react-hook-form e renderiza a mensagem de erro inline abaixo do controle. A maioria repassa props extras para o componente MUI subjacente; campos de texto também aceitam uma prop opcional `rules` (`RegisterOptions` do react-hook-form) para validação inline.

```tsx
<Field.Text   name="title"    label="Title" />
<Field.Text   name="bio"      label="Bio" multiline rows={4} />
<Field.Text   name="email"    label="Email" type="email" />
<Field.Text   name="password" label="Password" type="password" />
<Field.Number name="age"      label="Age" min={0} max={150} />
<Field.Phone  name="phone"    label="Phone" defaultCountry="US" />
<Field.DatePicker name="dob"  label="Date of birth" />
<Field.Checkbox   name="active"     label="Active" />
<Field.Switch     name="newsletter" label="Subscribe" />
<Field.Select name="role" label="Role" options={[
  { value: 'admin', label: 'Admin' },
  { value: 'user',  label: 'User' },
]} />
<Field.Radio name="plan" label="Plan" options={[
  { value: 'free', label: 'Free' },
  { value: 'pro',  label: 'Pro' },
]} />
<Field.MultiSelect name="tags" label="Tags" options={tagOptions} />
<Field.Code   name="otp" length={6} />
<Field.Upload name="avatar" />
```

O namespace completo (`packages/prism/src/components/field/index.ts`):

| Membro | Componente | Observações |
| ------ | ---------- | ----------- |
| `Field.Text` | entrada de texto | MUI `TextField`; `type`, `multiline`, `rows` são repassados |
| `Field.Number` | entrada numérica | `min`/`max`/`decimals`/`allowNegative`; armazena um `number` |
| `Field.Select` | lista suspensa | `options: { value, label, disabled? }[]` + `placeholder`; usa o wrapper `TextField` com redefinição de foco do Prism e mescla tanto a forma de objeto quanto a forma de função de `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | caixa de seleção | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | alternador | `label`, `labelPlacement` |
| `Field.Radio` | grupo de opções | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | seleção pesquisável | `options`, `loading`, `noOptionsText`, além de `disablePortal` e `slotProps` (por exemplo, `slotProps={{ popper: { container: () => paperRef.current } }}` para manter popups dentro das árvores de acessibilidade de diálogos modais; também importável diretamente como `FieldAutocomplete` de `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | seleção múltipla com chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | avaliação por estrelas | `showValue` |
| `Field.Slider` | controle deslizante de intervalo | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | seletor de data (MUI X) | armazena string ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` aguardam a saída do diálogo móvel antes de restaurar o foco, ignoram alterações tardias de visualização no fechamento e evitam veredictos obsoletos de `onValidityChange`) |
| `Field.TimePicker` | seletor de hora (MUI X) | |
| `Field.DateTimePicker` | data e hora combinadas (MUI X) | |
| `Field.MultiCheckbox` | grupo de caixas de seleção | |
| `Field.MultiSwitch` | grupo de alternadores | |
| `Field.Code` | entrada de OTP / PIN | `length`, `type` |
| `Field.Upload` | upload por dropzone | `multiple`, `thumbnail`; o valor é `File`/`File[]`/URL; gerencia uma object URL por `File` ativo (revogando na substituição/remoção/desmontagem), descarta drops assíncronos obsoletos/pendentes em `form.reset()` ou mudanças de estado, limpa seleções nativas obsoletas de `<input type="file">` em `reset()`, remoção de arquivo ou drops rejeitados correspondentes (para que o mesmo caminho de arquivo possa ser selecionado novamente por teclado ou ponteiro sem perturbar os arquivos mantidos), e renderiza **Remove all** com `type="button"` para que nunca envie um `<form>` envolvente. Importe `FieldUpload`, `FieldUploadBox` e `FieldUploadAvatar` de `@omnitron-dev/prism/components/field/upload` para omitir seletores de data/hora e pacotes do editor. |
| `Field.UploadBox` | caixa de upload compacta | Compartilha o mesmo ciclo de vida de object URL, proteção contra drops obsoletos e limpeza do input nativo em `reset()`/remoção/rejeição |
| `Field.UploadAvatar` | upload de avatar circular | Compartilha o mesmo ciclo de vida de object URL, proteção contra drops obsoletos e limpeza do input nativo em `reset()`/remoção/rejeição |
| `Field.Phone` | telefone internacional | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | seletor de país | |
| `Field.Editor` | editor de texto rico | fallback de textarea ou personalizado |
| `Field.CustomEditor` | editor headless | render-prop |

Para cabeçalhos estreitos, dê ao campo uma largura limitada e um rótulo acessível.
A partir do Prism 0.4.13, o tema trunca um valor selecionado longo antes da seta em ambas as direções de leitura. O menu continua expondo a opção completa. Mantenha ícones ou chips de um valor personalizado dentro do próprio elemento filho para que o acionador preserve o layout de linha.

(Select / Radio / MultiSelect / Autocomplete recebem um array `options`; eles **não** recebem filhos `<MenuItem>`.)

Para entradas sem um wrapper `Field.*`, recorra ao `<Controller>` (ou `useController`) e conecte o campo manualmente:

```tsx
import Button from '@mui/material/Button';
import { useController, type Control } from 'react-hook-form';
import { DateRangePicker, formatDateString, parseDateString, useDateRangePicker } from '@omnitron-dev/prism';

type Filters = { range: { start: string | null; end: string | null } };

function RangeField({ control }: { control: Control<Filters> }) {
  const { field } = useController({ control, name: 'range', defaultValue: { start: null, end: null } });
  const picker = useDateRangePicker();
  function open() {
    picker.setStartDate(parseDateString(field.value.start));
    picker.setEndDate(parseDateString(field.value.end));
    picker.onOpen();
  }
  return (
    <>
      <Button onClick={open}>Choose dates</Button>
      <DateRangePicker {...picker} onSubmit={() => {
        field.onChange({ start: formatDateString(picker.startDate) || null, end: formatDateString(picker.endDate) || null });
        field.onBlur();
      }} />
    </>
  );
}
```

## Modos de validação {#validation-modes}

```typescript
useForm({
  resolver: zodResolver(Schema),
  mode:     'onSubmit',    // default — validate on submit only
  // 'onChange'   — validate every keystroke
  // 'onBlur'     — validate when field loses focus
  // 'onTouched'  — onChange after first blur (recommended for sign-in)
  // 'all'        — onChange + onBlur
});
```

Recomendações:
- **`onSubmit`** — formulários curtos, UX de baixo atrito
- **`onTouched`** — mais indicado para uso geral; os usuários veem erros apenas após interagir com um campo
- **`onChange`** — apenas para casos de medidor de força de senha ou pré-visualização ao vivo

## Exibição de erros {#error-display}

<PrismExample example="alert" hydrate="visible" locale="pt-br" />

### Inline por campo {#inline-per-field}

Todo componente `Field.*` renderiza sua mensagem de erro automaticamente abaixo da entrada quando `form.formState.errors[name]` está definido — ele lê `fieldState.error` do `<Controller>` interno e passa a mensagem para o `helperText` do controle MUI (com `error`, `aria-invalid` e `aria-describedby` conectados). Nenhuma marcação extra é necessária.

### No nível do formulário {#form-level}

Para erros raiz (rejeições do lado do servidor, falhas de regras de negócio), use `<FormAlert>`. Ele é a superfície inline canônica da plataforma para erros em nível de formulário (conforme a política de Error-UX: falhas de formulário inline via `FormAlert`, eventos em segundo plano via toast). A mensagem é passada como **children**:

```tsx
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    const isAuthFailure = errorStatus(e) === ErrorCode.UNAUTHORIZED;
    form.setError('root', {
      type:    'server',
      message: isAuthFailure ? 'Invalid credentials' : (e instanceof Error ? e.message : 'Request failed'),
    });
  }
};

return (
  <form onSubmit={form.handleSubmit(submit)}>
    {form.formState.errors.root && (
      <FormAlert onClose={() => form.clearErrors('root')}>
        {form.formState.errors.root.message}
      </FormAlert>
    )}
    {/* fields */}
  </form>
);
```

Props de `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `children` | `ReactNode` | — | O corpo do alerta — a mensagem de erro vai aqui |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Título opcional acima da mensagem |
| `onClose` | `() => void` | — | Renderiza um botão de fechar (×); deve limpar o erro |
| `autoScroll` | `boolean` | `true` | Rola o alerta para dentro da área visível ao montar (respeita `prefers-reduced-motion: reduce`, usando `'instant'` em vez de `'smooth'`) |
| `sx` | `SxProps` | — | Sobrescritas de estilo |

Ele define `role="alert"` + `aria-live="assertive"` para que leitores de tela anunciem a mensagem imediatamente, e rola automaticamente para a área visível para que um erro abaixo da dobra não passe despercebido.

**Erros de formulário inline, não toasts** — toasts desaparecem; o usuário precisa que o erro permaneça visível enquanto corrige o campo.

### Mesclagem de validação do servidor {#server-validation-merging}

Sobre HTTP, `HttpClient` rejeita com um `Error` simples compatível com a interface `HttpRefusalError` (`{ status?, code?, details? }`), enquanto `WebSocketClient` / `HttpRemotePeer` reconstroem `TitanError` (ambos expõem problemas por campo em `details.errors` — um array de itens `{ path, message, code }`). Use `errorStatus(e)` de `@omnitron-dev/netron-browser/middleware` para que o manipulador funcione tanto no transporte HTTP quanto no WebSocket:

```tsx
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

catch (e) {
  const details = (e as HttpRefusalError)?.details as
    | { errors?: Array<{ path: string; message: string }> }
    | undefined;
  const validationErrors =
    errorStatus(e) === ErrorCode.VALIDATION_ERROR ? details?.errors : undefined;

  if (validationErrors?.length) {
    for (const issue of validationErrors) {
      form.setError(issue.path as any, { type: 'server', message: issue.message });
    }
  } else {
    form.setError('root', { message: e instanceof Error ? e.message : 'Something went wrong' });
  }
}
```

Os erros por campo vindos do servidor chegam ao `Field.*` correspondente exatamente como os erros do lado do cliente — sem nenhum caminho de UI especial; o campo os renderiza inline.

## Estado de envio {#submit-state}

```tsx
const { formState: { isSubmitting, isValid, isDirty } } = form;

<Button
  type="submit"
  disabled={isSubmitting || !isValid || !isDirty}
  loading={isSubmitting}
>
  Save
</Button>
```

| Estado | Significado |
| ------ | ----------- |
| `isSubmitting` | Envio em andamento |
| `isValid` | Valores atuais passam pelo schema |
| `isDirty` | Pelo menos um campo foi alterado em relação aos valores padrão |
| `isSubmitted` | O formulário foi enviado pelo menos uma vez |
| `isSubmitSuccessful` | O último envio não lançou erro |
| `submitCount` | Total de envios |

## Formulários dinâmicos {#dynamic-forms}

### Campos condicionais {#conditional-fields}

```tsx
const role = form.watch('role');

<>
  <Field.Select name="role" label="Role" options={[
    { value: 'admin', label: 'Admin' },
    { value: 'user',  label: 'User' },
  ]} />

  {role === 'admin' && (
    <Field.Text name="adminScope" label="Admin scope" />
  )}
</>
```

O schema deve aceitar a estrutura condicional. `z.discriminatedUnion` é a maneira limpa de fazer isso:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Arrays de campos {#field-arrays}

Os componentes `Field.*` endereçam membros do array por caminho de índice (`items.0.label`, `items.1.label`, …), portanto se compõem diretamente com o `useFieldArray` do react-hook-form:

```tsx
import { useFieldArray } from 'react-hook-form';

const { fields, append, remove } = useFieldArray({
  control: form.control,
  name:    'items',
});

<>
  {fields.map((field, index) => (
    <div key={field.id}>
      <Field.Text name={`items.${index}.label`} label="Label" />
      <Field.Text name={`items.${index}.value`} label="Value" />
      <IconButton onClick={() => remove(index)}>
        <DeleteIcon />
      </IconButton>
    </div>
  ))}
  <Button onClick={() => append({ label: '', value: '' })}>
    Add row
  </Button>
</>
```

O schema para o array:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Assistentes em múltiplas etapas {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="pt-br" />

```tsx
import { Stepper } from '@omnitron-dev/prism';

const Schema = z.object({
  account: z.object({ email: z.string().email(), password: z.string().min(8) }),
  profile: z.object({ name: z.string().min(1) }),
  plan:    z.enum(['free', 'pro', 'enterprise']),
});

const steps = ['account', 'profile', 'plan'] as const;

function Wizard() {
  const [step, setStep] = useState(0);
  const form = useForm({ resolver: zodResolver(Schema) });

  const next = async () => {
    // validate just this step's fields before advancing
    const ok = await form.trigger(steps[step] as any);
    if (ok) setStep(s => s + 1);
  };

  return (
    <FormProvider {...form}>
      <Stepper
        activeStep={step}
        steps={[
          { label: 'Account', description: 'Email and password' },
          { label: 'Profile', description: 'Your name' },
          { label: 'Plan' },
        ]}
      />

      {step === 0 && <AccountStep />}
      {step === 1 && <ProfileStep />}
      {step === 2 && <PlanStep />}

      <Stack direction="row" spacing={2}>
        {step > 0 && <Button onClick={() => setStep(s => s - 1)}>Back</Button>}
        {step < 2 && <Button variant="contained" onClick={next}>Next</Button>}
        {step === 2 && <Button type="submit" variant="contained">Finish</Button>}
      </Stack>
    </FormProvider>
  );
}
```

`form.trigger(name)` valida um subconjunto — permitindo habilitar "Next" sem comprometer um envio completo. (Os componentes de etapa leem o estado via `useFormContext()`, portanto não precisam de uma prop `form`.)

## Padrões {#patterns}

### Alternância de visibilidade de senha {#password-visibility-toggle}

`usePasswordVisibility()` retorna `{ visible, toggle, show, hide, type }` — apenas estado e manipuladores, **nenhum** botão renderizado. Forneça seu próprio `IconButton` no `endAdornment` do campo e controle o `type` do input a partir do hook:

```tsx
import { usePasswordVisibility } from '@omnitron-dev/prism/hooks';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';

function PasswordField() {
  const password = usePasswordVisibility();   // { visible, toggle, type, ... }
  const value    = form.watch('password');
  const strength = getPasswordStrength(value);

  return (
    <Field.Text
      name="password"
      label="Password"
      type={password.type}                      // 'text' | 'password'
      helperText={<PasswordStrengthBar score={strength} />}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton onClick={password.toggle} aria-label="Toggle password visibility">
                {password.visible ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
```

### Validação assíncrona de campo {#async-field-validation}

Para verificações do tipo "este e-mail já está em uso?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Use `mode: 'onBlur'` — validar a cada tecla digitada sobrecarregaria o servidor.

### Envio otimista {#optimistic-submit}

```tsx
const submit = async (data: ProfileInput) => {
  // Optimistic local update
  setLocalUser({ ...user, ...data });
  try {
    await users.update.mutateAsync(data);
  } catch (e) {
    setLocalUser(user);  // rollback
    form.setError('root', { message: 'Could not save changes' });
  }
};
```

## Acessibilidade {#accessibility}

Todo `Field.*`:
- Possui um `<label>` programático (via `TextField` / `FormControlLabel` do MUI).
- Define `aria-invalid` quando está em estado de erro.
- Define `aria-describedby` vinculando à mensagem auxiliar/de erro.
- Define `aria-required` quando `required` é passado.
- Suporta navegação por teclado nativamente.

Para controles personalizados conectados via `<Controller>`, siga o mesmo contrato — passe as props `error` + `helperText` que mapeiam para os atributos ARIA.

## Antipadrões {#anti-patterns}

- **Misturar campos controlados e não controlados.** Escolha uma abordagem (`Field.*` é
  controlado via react-hook-form) e mantenha a consistência.
- **`mode: 'onChange'` para tudo.** UX irritante; os usuários veem erros
  antes de terminarem de digitar. Use `onTouched` ou `onSubmit`.
- **Toast para erros de formulário.** Use `<FormAlert>` inline (mensagem via
  children).
- **Passar um objeto `error` para `<FormAlert>`.** Ele não possui uma prop `error`
  — passe a string da mensagem como children.
- **Esperar que `SchemaProvider` valide ou renderize campos.** Ele apenas
  fornece mensagens localizadas; a validação continua sendo feita pelo `zodResolver`.
- **Validação HTML5 personalizada em cima do zod.** Escolha o zod; os atributos HTML5
  derivados do schema servem apenas para ergonomia.
- **Revalidar de forma assíncrona a cada tecla pressionada.** Aplique debounce ou mova para
  `onBlur`.
- **Armazenar o estado do formulário em uma store global.** Use o react-hook-form para o estado
  do formulário; eleve apenas os valores finais enviados.

## Veja também {#see-also}

- [Catálogo de componentes / Field](./components.md#field) — a API de `Field`
- [Catálogo de hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, etc.
- [Blocos / AuthBlock](./blocks.md#authblock) — fluxo de login pré-construído
- [Documentação do zod](https://zod.dev/) — criação de schemas
- [react-hook-form](https://react-hook-form.com/) — gerenciamento de estado de formulários
