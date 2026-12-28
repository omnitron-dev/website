---
sidebar_position: 5
id: "tr/frontend/prism/forms"
slug: "/tr/docs/frontend/prism/forms"
title: "Formlar"
description: "react-hook-form + zod + Prism Field ile şema duyarlı formlar."
locale: "tr"
canonicalId: "frontend/prism/forms"
canonicalSha256: "a8777054ba8720ce"
---

# Formlar {#forms}

Prism'in form katmanı; **react-hook-form** + **zod** ikilisine ek olarak, RHF'ye bağlı girdi bileşenlerinden oluşan bir `Field` ad alanı ve yerelleştirilmiş doğrulama mesajları için isteğe bağlı bir i18n sağlayıcısı (`SchemaProvider`) sunar.

Şema güdümlü alan çıkarımı (schema-driven field inference) **yoktur**. Bir zod şeması yazarsınız, bunu `zodResolver` aracılığıyla `useForm`'a bağlarsınız ve `name` ile adreslenen `Field.*` bileşenlerini yerleştirirsiniz. Doğrulama, resolver üzerinden çalışır; her `Field` kendi hatasını react-hook-form durumundan okur ve satır içi olarak işler.

## Yapı taşları {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="tr" />

1. **Bir zod şeması** — biçim ve doğrulama için tek doğruluk kaynağıdır; `zodResolver` üzerinden bağlanır.
2. **react-hook-form** — form durumunu `useForm` + `FormProvider` yönetir. `Field.*` bileşenleri dahili olarak `useFormContext()` çağrısı yapar, bu nedenle bir `<FormProvider>` içinde işlenmeleri gerekir.
3. **`Field.*` bileşenleri** — `Field` ad alanından gelen, `name` ile adreslenen RHF'ye bağlı girdilerdir.

`Field`, paket kökünden ve `components` alt yolundan dışa aktarılır. `zodResolver` ise `@hookform/resolvers/zod` paketinden gelir — Prism'in bir bağımlılığıdır ancak yeniden dışa **aktarılmaz**, bu yüzden doğrudan içe aktarın (Prism'in kendi bloklarının kullandığı içe aktarma da budur):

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

:::note{title="FormAlert mesajı children olarak alır"}
`<FormAlert>` bir `error` prop'u kabul etmez. Mesaj, onun `children` içeriğidir. react-hook-form hataları `FieldError` nesneleridir; bu nedenle hata nesnesinin kendisini değil, `errors.root.message` değerini (bir dize) geçirin. Aşağıdaki [Hata gösterimi](#error-display) bölümüne bakın.
:::

## Yerelleştirilmiş doğrulama mesajları (isteğe bağlı) {#localized-validation-messages-optional}

`SchemaProvider` bir `schema` prop'u **almaz** ve alanların işlenmesini **yönlendirmez**. Önceden çevrilmiş bir dizi zod şema oluşturucu üreten bir i18n bağlamı — bir `t` çeviri işlevi, bir `locale` ve isteğe bağlı `messages` geçersiz kılmaları — sağlar. Bunları `{ t, locale, schema }` döndüren `useSchema()` ile okuyun ve doğrulama hatalarının yerelleştirilmiş olarak çıkması için form şemanızı `schema.*` yardımcılarından oluşturun.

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

`schema` yardımcısı; her biri çağrı bazında mesaj geçersiz kılmalarını kabul eden `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` ve `confirm()` gibi oluşturucular sunar. Bir i18n kütüphanesi olmadan da bağımsız fabrika işlevi üzerinden varsayılan İngilizce mesajları alabilirsiniz:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` hata fırlatmayan varyanttır — her iki şekilde de işlenebilecek bileşenler için bir sağlayıcı dışında `null` döndürür.

## Alan türleri {#field-types}

Her denetim `Field` ad alanının bir üyesidir. Her alan bir `name` (RHF yolu) alır, hatasını react-hook-form'dan okur ve hata mesajını denetimin altında satır içi olarak işler. Çoğu, ekstra prop'ları alttaki MUI bileşenine aktarır; metin benzeri alanlar satır içi doğrulama için isteğe bağlı bir `rules` prop'u (react-hook-form `RegisterOptions`) da kabul eder.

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

Tam ad alanı (`packages/prism/src/components/field/index.ts`):

| Üye | Bileşen | Notlar |
| ------ | --------- | ----- |
| `Field.Text` | metin girdisi | MUI `TextField`; `type`, `multiline`, `rows` doğrudan aktarılır |
| `Field.Number` | sayısal girdi | `min`/`max`/`decimals`/`allowNegative`; bir `number` değeri saklar |
| `Field.Select` | açılır liste | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | onay kutusu | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | anahtar (toggle) | `label`, `labelPlacement` |
| `Field.Radio` | radyo düğmesi grubu | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | aranabilir seçim | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | çipli çoklu seçim | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | yıldız derecelendirmesi | `showValue` |
| `Field.Slider` | aralık kaydırıcısı | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | tarih seçici (MUI X) | ISO dizesi saklar; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | saat seçici (MUI X) | |
| `Field.DateTimePicker` | birleşik tarih-saat seçici (MUI X) | |
| `Field.MultiCheckbox` | onay kutusu grubu | |
| `Field.MultiSwitch` | anahtar grubu | |
| `Field.Code` | OTP / PIN girdisi | `length`, `type` |
| `Field.Upload` | sürükle-bırak yükleme | `multiple`, `thumbnail`; değer `File`/`File[]`/URL'dir |
| `Field.UploadBox` | kompakt yükleme kutusu | |
| `Field.UploadAvatar` | dairesel avatar yükleme | |
| `Field.Phone` | uluslararası telefon | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | ülke seçici | |
| `Field.Editor` | zengin metin düzenleyici | textarea yedeği veya özel |
| `Field.CustomEditor` | başsız (headless) düzenleyici | render-prop |

Dar üst bilgiler için alana sınırlı bir genişlik ve erişilebilir bir etiket verin.
Prism 0.4.13 sürümünden itibaren tema, uzun bir
seçili değeri her iki okuma yönünde de aşağı ok (chevron) simgesinden önce kırpar. Menü yine de tam seçeneği gösterir. Tetikleyicinin satır düzenini koruması için özel bir değere ait simgeleri veya çipleri kendi alt öğesi içinde tutun.

(Select / Radio / MultiSelect / Autocomplete bir `options` dizisi alır; `<MenuItem>` alt öğeleri **almazlar**.)

`Field.*` sarmalayıcısı olmayan girdiler için `<Controller>` (veya `useController`) kullanın ve alanı manuel olarak bağlayın:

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

## Doğrulama modları {#validation-modes}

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

Öneriler:
- **`onSubmit`** — kısa formlar, düşük sürtünmeli UX
- **`onTouched`** — çoğu genel amaçlı kullanım için; kullanıcılar hataları yalnızca bir alanla etkileşime girdikten sonra görür
- **`onChange`** — yalnızca parola gücü göstergesi veya canlı önizleme durumları için

## Hata gösterimi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="tr" />

### Alan bazında satır içi {#inline-per-field}

Her `Field.*` bileşeni, `form.formState.errors[name]` ayarlandığında hata mesajını otomatik olarak girdinin altında işler — dahili `<Controller>` içinden `fieldState.error` değerini okur ve mesajı MUI denetiminin `helperText` özelliğine aktarır (`error`, `aria-invalid` ve `aria-describedby` bağlı olarak). Ek işaretleme gerekmez.

### Form düzeyinde {#form-level}

Kök hatalar (sunucu tarafı retleri, iş kuralı başarısızlıkları) için `<FormAlert>` kullanın. Form düzeyindeki hatalar için platformun standart satır içi yüzeyidir (Hata-UX politikasına göre: form hataları satır içi `FormAlert` ile, arka plan olayları toast ile gösterilir). Mesaj **children** olarak geçirilir:

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    const isAuthFailure =
      e instanceof TitanError && e.code === ErrorCode.UNAUTHORIZED;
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

`<FormAlert>` prop'ları (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Uyarı gövdesi — hata mesajı buraya gelir |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Mesajın üstünde isteğe bağlı başlık |
| `onClose` | `() => void` | — | Kapatma (×) düğmesi işler; hatayı temizlemelidir |
| `autoScroll` | `boolean` | `true` | Bağlandığında uyarıyı görünür alana kaydırır |
| `sx` | `SxProps` | — | Stil geçersiz kılmaları |

Ekran okuyucuların mesajı hemen duyurması için `role="alert"` + `aria-live="assertive"` ayarlar ve ekranın altında kalan bir hatanın gözden kaçmaması için görünür alana otomatik kaydırır.

**Toast değil, satır içi form hataları** — toast bildirimleri kaybolur; kullanıcının alanı düzeltirken hatayı görmeye devam etmesi gerekir.

### Sunucu doğrulamasını birleştirme {#server-validation-merging}

Tarayıcı RPC hataları `TitanError` / `NetronError` olarak gelir (`code`, `httpStatus` ve `details` içerir; sunucu doğrulama hataları burada `{ path, message, code }` öğelerinden oluşan bir dizi olan `details.validationErrors` alanını taşır):

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

catch (e) {
  const validationErrors =
    e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR
      ? (e.details?.validationErrors as Array<{ path: string; message: string }> | undefined)
      : undefined;

  if (validationErrors?.length) {
    for (const issue of validationErrors) {
      form.setError(issue.path as any, { type: 'server', message: issue.message });
    }
  } else {
    form.setError('root', { message: e instanceof Error ? e.message : 'Something went wrong' });
  }
}
```

Alan bazlı sunucu hataları, tıpkı istemci tarafı hataları gibi eşleşen `Field.*` bileşenine aktarılır — özel bir UI yolu yoktur; alan bunları satır içi olarak işler.

## Gönderim durumu {#submit-state}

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

| Durum | Anlamı |
| ----- | ------- |
| `isSubmitting` | Gönderim devam ediyor |
| `isValid` | Mevcut değerler şemayı geçiyor |
| `isDirty` | En az bir alan varsayılan değerlerden değişti |
| `isSubmitted` | Form en az bir kez gönderildi |
| `isSubmitSuccessful` | Son gönderim hata fırlatmadı |
| `submitCount` | Toplam gönderim sayısı |

## Dinamik formlar {#dynamic-forms}

### Koşullu alanlar {#conditional-fields}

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

Şema, koşullu biçimi kabul etmelidir. Bunun en temiz yolu `z.discriminatedUnion` kullanmaktır:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Alan dizileri {#field-arrays}

`Field.*` bileşenleri dizi üyelerini dizin yoluyla (`items.0.label`, `items.1.label`, …) adresler, bu nedenle react-hook-form'un `useFieldArray` kancasıyla doğrudan birleşirler:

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

Dizi için şema:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Çok adımlı sihirbazlar {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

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

`form.trigger(name)` bir alt kümeyi doğrular — tam bir gönderim yapmadan "İleri" geçişini kontrol etmenizi sağlar. (Adım bileşenleri durumu `useFormContext()` aracılığıyla okur, dolayısıyla bir `form` prop'una ihtiyaç duymazlar.)

## Örüntüler {#patterns}

### Parola görünürlüğünü açma/kapama {#password-visibility-toggle}

`usePasswordVisibility()`, `{ visible, toggle, show, hide, type }` döndürür — yalnızca durum ve işleyiciler içerir, işlenmiş bir düğme **yoktur**. Alanın `endAdornment` özelliğinde kendi `IconButton` bileşeninizi sağlayın ve girdi `type` değerini bu kancadan yönetin:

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

### Eşzamansız alan doğrulaması {#async-field-validation}

"Bu e-posta adresi zaten alınmış mı?" kontrolleri için:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` kullanın — her tuş vuruşu sunucuya aşırı yük bindirir.

### İyimser gönderim {#optimistic-submit}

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

## Erişilebilirlik {#accessibility}

Her `Field.*` bileşeni:
- Programatik bir `<label>` öğesine sahiptir (MUI'nin `TextField` / `FormControlLabel` bileşenleri aracılığıyla).
- Hata durumundayken `aria-invalid` niteliğini ayarlar.
- Yardımcı/hata mesajına bağlanan `aria-describedby` niteliğini ayarlar.
- `required` geçildiğinde `aria-required` niteliğini ayarlar.
- Klavye gezintisini doğal olarak destekler.

`<Controller>` aracılığıyla bağlanan özel denetimler için aynı sözleşmeyi izleyin — ARIA niteliklerine eşlenen `error` + `helperText` prop'larını geçirin.

## Anti-örüntüler {#anti-patterns}

- **Kontrollü ve kontrolsüz alanları karıştırmak.** Birini seçin (`Field.*`, react-hook-form üzerinden kontrollüdür) ve ona sadık kalın.
- **Her şey için `mode: 'onChange'` kullanmak.** Rahatsız edici bir UX oluşturur; kullanıcılar yazmayı bitirmeden hataları görür. `onTouched` veya `onSubmit` kullanın.
- **Form hataları için toast kullanmak.** Satır içi `<FormAlert>` kullanın (mesajı children üzerinden verin).
- **`<FormAlert>` bileşenine bir `error` nesnesi geçirmek.** `error` prop'u yoktur — mesaj dizesini children olarak geçirin.
- **`SchemaProvider` bileşeninin alanları doğrulamasını veya işlemesini beklemek.** Yalnızca yerelleştirilmiş mesajları sağlar; doğrulamayı yine `zodResolver` yapar.
- **zod üzerine özel HTML5 doğrulaması eklemek.** zod'u seçin; şemadan gelen HTML5 nitelikleri yalnızca ergonomi içindir.
- **Her tuş vuruşunda eşzamansız yeniden doğrulama yapmak.** Gecikme (debounce) uygulayın veya `onBlur` moduna geçin.
- **Form durumunu global bir depoda saklamak.** Form durumu için react-hook-form kullanın; yalnızca son gönderilen değerleri yukarı taşıyın.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu / Field](./components.md#field) — `Field` API'si
- [Kancalar kataloğu](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` vb.
- [Bloklar / AuthBlock](./blocks.md#authblock) — önceden oluşturulmuş oturum açma akışı
- [zod belgeleri](https://zod.dev/) — şema yazımı
- [react-hook-form](https://react-hook-form.com/) — form durumu yönetimi
