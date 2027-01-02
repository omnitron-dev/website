---
sidebar_position: 5
id: "es/frontend/prism/forms"
slug: "/es/docs/frontend/prism/forms"
title: "Formularios"
description: "Formularios basados en esquemas con react-hook-form + zod + Prism Field."
locale: "es"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formularios {#forms}

La capa de formularios de Prism es **react-hook-form** + **zod**, más un
espacio de nombres `Field` de componentes de entrada vinculados a RHF y un
proveedor opcional de i18n (`SchemaProvider`) para mensajes de validación
localizados.

**No** hay inferencia de campos dirigida por esquemas. Escribes un esquema de
zod, lo conectas a `useForm` mediante `zodResolver` y colocas componentes
`Field.*` identificados por `name`. La validación se ejecuta a través del
resolver; cada `Field` lee su propio error desde el estado de react-hook-form y
lo renderiza en línea.

## Las piezas {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="es" />

1. **Un esquema de zod** — la fuente de verdad para la forma y la validación,
   conectado mediante `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` poseen el estado del
   formulario. Los componentes `Field.*` llaman internamente a
   `useFormContext()`, por lo que deben renderizarse dentro de un
   `<FormProvider>`.
3. **Componentes `Field.*`** — entradas vinculadas a RHF del espacio de
   nombres `Field`, identificadas por `name`.

`Field` se exporta desde la raíz del paquete y desde la subruta `components`.
`zodResolver` proviene de `@hookform/resolvers/zod` — es una dependencia de
Prism pero **no** se reexporta, así que impórtalo directamente (es la misma
importación que usan los propios bloques de Prism):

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

:::note{title="FormAlert recibe el mensaje como children"}
`<FormAlert>` no acepta una prop `error`. El mensaje corresponde a sus
`children`. Los errores de react-hook-form son objetos `FieldError`, por lo que
debes pasar `errors.root.message` (una cadena), no el objeto de error en sí.
Consulta [Visualización de errores](#error-display) más abajo.
:::

## Mensajes de validación localizados (opcional) {#localized-validation-messages-optional}

`SchemaProvider` **no** recibe una prop `schema` y **no** controla el
renderizado de los campos. Proporciona un contexto i18n — una función de
traducción `t`, un `locale` y sobrescrituras opcionales de `messages` — que
produce un conjunto de constructores de esquemas de zod pretraducidos. Léelos
con `useSchema()`, que devuelve `{ t, locale, schema }`, y compón el esquema de
tu formulario a partir de los helpers `schema.*` para que los errores de
validación salgan localizados.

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

El helper `schema` expone constructores como `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()` y `confirm()` — cada uno acepta sobrescrituras de mensajes
por llamada. Sin una biblioteca de i18n, aun así puedes obtener mensajes
predeterminados en inglés mediante la fábrica independiente:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` es la variante que no lanza excepciones — devuelve `null`
fuera de un proveedor, para componentes que puedan renderizarse de cualquiera de
las dos formas.

## Tipos de campo {#field-types}

Cada control es un miembro del espacio de nombres `Field`. Todos los campos
reciben un `name` (la ruta de RHF), leen su error desde react-hook-form y
renderizan el mensaje de error en línea debajo del control. La mayoría pasan las
props adicionales directamente al componente de MUI subyacente; los campos de
tipo texto también aceptan una prop opcional `rules` (`RegisterOptions` de
react-hook-form) para validación en línea.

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

El espacio de nombres completo (`packages/prism/src/components/field/index.ts`):

| Miembro | Componente | Notas |
| ------- | ---------- | ----- |
| `Field.Text` | entrada de texto | `TextField` de MUI; `type`, `multiline`, `rows` se pasan directamente |
| `Field.Number` | entrada numérica | `min`/`max`/`decimals`/`allowNegative`; almacena un `number` |
| `Field.Select` | lista desplegable | `options: { value, label, disabled? }[]` + `placeholder`; usa el envoltorio `TextField` con restablecimiento de foco de Prism y combina `slotProps.formHelperText` / `slotProps.select` tanto en forma de objeto como de función |
| `Field.Checkbox` | casilla de verificación | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interruptor | `label`, `labelPlacement` |
| `Field.Radio` | grupo de botones de radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | selector con búsqueda | `options`, `loading`, `noOptionsText`, además de `disablePortal` y `slotProps` (por ejemplo, `slotProps={{ popper: { container: () => paperRef.current } }}` para mantener los menús emergentes dentro de los árboles de accesibilidad de diálogos modales; también se puede importar directamente como `FieldAutocomplete` desde `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | selección múltiple con chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | calificación con estrellas | `showValue` |
| `Field.Slider` | control deslizante de rango | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selector de fecha (MUI X) | almacena una cadena ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` esperan a que salga el diálogo móvil antes de restaurar el foco, ignoran cambios de vista tardíos al cerrar y evitan veredictos obsoletos de `onValidityChange`) |
| `Field.TimePicker` | selector de hora (MUI X) | |
| `Field.DateTimePicker` | fecha y hora combinadas (MUI X) | |
| `Field.MultiCheckbox` | grupo de casillas de verificación | |
| `Field.MultiSwitch` | grupo de interruptores | |
| `Field.Code` | entrada de OTP / PIN | `length`, `type` |
| `Field.Upload` | carga con zona de arrastre | `multiple`, `thumbnail`; el valor es `File`/`File[]`/URL; gestiona una URL de objeto por cada `File` activo (revocándola al reemplazar/eliminar/desmontar), descarta cargas asíncronas obsoletas o pendientes al ejecutar `form.reset()` o ante cambios de estado, limpia selecciones nativas obsoletas de `<input type="file">` en `reset()`, eliminación de archivos o cargas rechazadas coincidentes (para que la misma ruta de archivo pueda volver a seleccionarse mediante teclado o puntero sin afectar a los archivos conservados) y renderiza **Remove all** con `type="button"` para que nunca envíe un `<form>` envolvente. Importa `FieldUpload`, `FieldUploadBox` y `FieldUploadAvatar` desde `@omnitron-dev/prism/components/field/upload` para omitir los paquetes de selectores de fecha/hora y editores. |
| `Field.UploadBox` | cuadro de carga compacto | Comparte el mismo ciclo de vida de URL de objeto, protección contra cargas obsoletas y limpieza del input nativo en `reset()`/eliminación/rechazo |
| `Field.UploadAvatar` | carga circular de avatar | Comparte el mismo ciclo de vida de URL de objeto, protección contra cargas obsoletas y limpieza del input nativo en `reset()`/eliminación/rechazo |
| `Field.Phone` | teléfono internacional | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selector de país | |
| `Field.Editor` | editor de texto enriquecido | alternativa con textarea o personalizado |
| `Field.CustomEditor` | editor sin interfaz | render-prop |

Para encabezados estrechos, asigna al campo un ancho acotado y una etiqueta
accesible. A partir de Prism 0.4.13, el tema trunca un valor seleccionado largo
antes del chevron en ambas direcciones de lectura. El menú sigue exponiendo la
opción completa. Mantén los iconos o chips de un valor personalizado dentro de
su propio elemento hijo para que el disparador conserve su diseño en línea.

(Select / Radio / MultiSelect / Autocomplete reciben un arreglo `options`;
**no** reciben hijos `<MenuItem>`.)

Para entradas sin un envoltorio `Field.*`, recurre a `<Controller>` (o
`useController`) y conecta el campo manualmente:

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

## Modos de validación {#validation-modes}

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

Recomendaciones:
- **`onSubmit`** — formularios cortos, experiencia de usuario con baja fricción
- **`onTouched`** — el más versátil para uso general; los usuarios ven los
  errores solo después de interactuar con un campo
- **`onChange`** — solo para medidores de fortaleza de contraseña o casos de
  vista previa en vivo

## Visualización de errores {#error-display}

<PrismExample example="alert" hydrate="visible" locale="es" />

### En línea por campo {#inline-per-field}

Cada componente `Field.*` renderiza su mensaje de error automáticamente debajo
de la entrada cuando `form.formState.errors[name]` está definido — lee
`fieldState.error` desde el `<Controller>` interno y pasa el mensaje al
`helperText` del control de MUI (con `error`, `aria-invalid` y
`aria-describedby` conectados). No se necesita marcado adicional.

### A nivel de formulario {#form-level}

Para errores de raíz (rechazos del lado del servidor, fallos de reglas de
negocio), usa `<FormAlert>`. Es la superficie en línea canónica de la plataforma
para errores a nivel de formulario (según la política de UX de errores: fallos
de formulario en línea mediante `FormAlert`, eventos en segundo plano mediante
toast). El mensaje se pasa como **children**:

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

| Prop | Tipo | Predeterminado | Notas |
| ---- | ---- | -------------- | ----- |
| `children` | `ReactNode` | — | El cuerpo de la alerta — aquí va el mensaje de error |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Encabezado opcional sobre el mensaje |
| `onClose` | `() => void` | — | Renderiza un botón de cierre (×); debe limpiar el error |
| `autoScroll` | `boolean` | `true` | Desplaza la vista hasta la alerta al montar (respeta `prefers-reduced-motion: reduce`, usando `'instant'` en lugar de `'smooth'`) |
| `sx` | `SxProps` | — | Sobrescrituras de estilo |

Establece `role="alert"` + `aria-live="assertive"` para que los lectores de
pantalla anuncien el mensaje de inmediato, y se desplaza automáticamente a la
vista para que no pase desapercibido un error fuera del área visible.

**Errores de formulario en línea, no toasts** — los toasts desaparecen; el
usuario necesita tener el error visible mientras corrige el campo.

### Fusión de validaciones del servidor {#server-validation-merging}

Sobre HTTP, `HttpClient` rechaza con un `Error` plano que cumple la interfaz
`HttpRefusalError` (`{ status?, code?, details? }`), mientras que
`WebSocketClient` / `HttpRemotePeer` reconstruyen `TitanError` (ambos exponen
los problemas por campo en `details.errors` — un arreglo de elementos
`{ path, message, code }`). Usa `errorStatus(e)` de
`@omnitron-dev/netron-browser/middleware` para que el manejador funcione tanto
en transportes HTTP como WebSocket:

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

Los errores por campo del servidor llegan al `Field.*` correspondiente
exactamente igual que los errores del lado del cliente — sin ninguna ruta de UI
especial; el campo los renderiza en línea.

## Estado del envío {#submit-state}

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
| `isSubmitting` | Envío en curso |
| `isValid` | Los valores actuales pasan el esquema |
| `isDirty` | Al menos un campo cambió respecto a los valores predeterminados |
| `isSubmitted` | El formulario se ha enviado al menos una vez |
| `isSubmitSuccessful` | El último envío no lanzó una excepción |
| `submitCount` | Total de envíos |

## Formularios dinámicos {#dynamic-forms}

### Campos condicionales {#conditional-fields}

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

El esquema debe aceptar la forma condicional. `z.discriminatedUnion` es la
manera limpia de hacerlo:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Arreglos de campos {#field-arrays}

Los componentes `Field.*` direccionan elementos del arreglo mediante rutas por
índice (`items.0.label`, `items.1.label`, …), por lo que se componen
directamente con `useFieldArray` de react-hook-form:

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

El esquema para el arreglo:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Asistentes multipaso {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="es" />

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

`form.trigger(name)` valida un subconjunto — lo que te permite habilitar
"Siguiente" sin comprometerte a un envío completo. (Los componentes de paso leen
el estado mediante `useFormContext()`, por lo que no necesitan una prop
`form`.)

## Patrones {#patterns}

### Alternar visibilidad de la contraseña {#password-visibility-toggle}

`usePasswordVisibility()` devuelve `{ visible, toggle, show, hide, type }` — solo
estado y manejadores, **sin** botón renderizado. Aporta tu propio `IconButton`
en el `endAdornment` del campo y controla el `type` de la entrada desde el
hook:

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

### Validación asíncrona de campos {#async-field-validation}

Para comprobaciones del tipo "¿este correo ya está en uso?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Usa `mode: 'onBlur'` — cada pulsación de tecla saturaría el servidor.

### Envío optimista {#optimistic-submit}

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

## Accesibilidad {#accessibility}

Cada `Field.*`:
- Tiene una etiqueta `<label>` programática (mediante `TextField` /
  `FormControlLabel` de MUI).
- Establece `aria-invalid` cuando está en estado de error.
- Establece `aria-describedby` enlazado al mensaje de ayuda o error.
- Establece `aria-required` cuando se pasa `required`.
- Admite navegación por teclado de forma nativa.

Para controles personalizados conectados mediante `<Controller>`, sigue el mismo
contrato — pasa las props `error` + `helperText` que se asignan a los atributos
ARIA.

## Antipatrones {#anti-patterns}

- **Mezclar campos controlados y no controlados.** Elige uno (`Field.*` se
  controla mediante react-hook-form) y mantente en él.
- **`mode: 'onChange'` para todo.** Resulta molesto en la UX; los usuarios ven errores
  antes de terminar de escribir. Usa `onTouched` o `onSubmit`.
- **Toast para errores de formulario.** Usa `<FormAlert>` en línea (mensaje
  mediante children).
- **Pasar un objeto `error` a `<FormAlert>`.** No tiene una prop `error`:
  pasa la cadena del mensaje como children.
- **Esperar que `SchemaProvider` valide o renderice campos.** Solo proporciona
  mensajes localizados; la validación sigue estando a cargo de `zodResolver`.
- **Validación HTML5 personalizada sobre zod.** Elige zod; los atributos HTML5
  provenientes del esquema son únicamente por ergonomía.
- **Revalidar de forma asíncrona en cada pulsación de tecla.** Aplica debounce
  o muévelo a `onBlur`.
- **Almacenar el estado del formulario en un store global.** Usa react-hook-form
  para el estado del formulario; eleva únicamente los valores finales enviados.

## Véase también {#see-also}

- [Catálogo de componentes / Field](./components.md#field) — la API de `Field`
- [Catálogo de hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, etc.
- [Bloques / AuthBlock](./blocks.md#authblock) — flujo de inicio de sesión preconstruido
- [Documentación de zod](https://zod.dev/) — creación de esquemas
- [react-hook-form](https://react-hook-form.com/) — gestión de estado de formularios
