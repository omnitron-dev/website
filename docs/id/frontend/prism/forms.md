---
sidebar_position: 5
id: "id/frontend/prism/forms"
slug: "/id/docs/frontend/prism/forms"
title: "Formulir"
description: "Formulir yang memahami skema dengan react-hook-form + zod + Prism Field."
locale: "id"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formulir {#forms}

Lapisan formulir Prism adalah **react-hook-form** + **zod**, ditambah namespace `Field` yang berisi komponen input terikat RHF serta penyedia i18n opsional (`SchemaProvider`) untuk pesan validasi yang dilokalkan.

Tidak **ada** inferensi field berbasis skema. Anda menulis skema zod, menghubungkannya ke `useForm` melalui `zodResolver`, dan menempatkan komponen `Field.*` yang dialamatkan berdasarkan `name`. Validasi berjalan melalui resolver; setiap `Field` membaca error-nya sendiri dari state react-hook-form dan merendernya secara inline.

## Bagian-bagian utama {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="id" />

1. **Skema zod** — sumber kebenaran untuk bentuk data + validasi, yang dihubungkan melalui `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` memiliki state formulir. Komponen `Field.*` memanggil `useFormContext()` secara internal, sehingga harus dirender di dalam `<FormProvider>`.
3. **Komponen `Field.*`** — input yang terikat RHF dari namespace `Field`, yang dialamatkan berdasarkan `name`.

`Field` diekspor dari root paket dan dari subpath `components`. `zodResolver` berasal dari `@hookform/resolvers/zod` — ini adalah dependensi Prism tetapi **tidak** diekspor ulang, jadi impor secara langsung (ini adalah impor yang sama dengan yang digunakan oleh blok Prism sendiri):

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

:::note{title="FormAlert menerima pesan sebagai children"}
`<FormAlert>` tidak menerima prop `error`. Pesannya adalah `children`. Error react-hook-form berupa objek `FieldError`, jadi teruskan `errors.root.message` (sebuah string), bukan objek error itu sendiri. Lihat [Tampilan error](#error-display) di bawah.
:::

## Pesan validasi yang dilokalkan (opsional) {#localized-validation-messages-optional}

`SchemaProvider` **tidak** menerima prop `schema` dan **tidak** mengendalikan rendering field. Komponen ini menyediakan konteks i18n — fungsi penerjemah `t`, sebuah `locale`, dan penimpaan `messages` opsional — yang menghasilkan sekumpulan pembangun skema zod yang sudah diterjemahkan. Baca nilainya dengan `useSchema()`, yang mengembalikan `{ t, locale, schema }`, dan susun skema formulir Anda dari helper `schema.*` agar error validasi tampil dalam bahasa yang dilokalkan.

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

Helper `schema` mengekspos pembangun seperti `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()`, dan `confirm()` — masing-masing menerima penimpaan pesan per pemanggilan. Tanpa pustaka i18n, Anda tetap bisa mendapatkan pesan bahasa Inggris bawaan melalui factory mandiri:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` adalah varian yang tidak melempar error — ia mengembalikan `null` di luar penyedia, untuk komponen yang dapat dirender dalam kedua kondisi.

## Jenis field {#field-types}

Setiap kontrol merupakan anggota namespace `Field`. Setiap field menerima `name` (path RHF), membaca error-nya dari react-hook-form, dan merender pesan error secara inline di bawah kontrol. Sebagian besar meneruskan prop tambahan ke komponen MUI yang mendasarinya; field bertipe teks juga menerima prop `rules` opsional (`RegisterOptions` react-hook-form) untuk validasi inline.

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

Namespace lengkap (`packages/prism/src/components/field/index.ts`):

| Anggota | Komponen | Catatan |
| ------- | -------- | ------- |
| `Field.Text` | input teks | MUI `TextField`; `type`, `multiline`, `rows` diteruskan |
| `Field.Number` | input numerik | `min`/`max`/`decimals`/`allowNegative`; menyimpan `number` |
| `Field.Select` | dropdown | `options: { value, label, disabled? }[]` + `placeholder`; menggunakan pembungkus `TextField` Prism yang mereset fokus dan menggabungkan `slotProps.formHelperText` / `slotProps.select` baik dalam bentuk objek maupun fungsi |
| `Field.Checkbox` | kotak centang | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | sakelar | `label`, `labelPlacement` |
| `Field.Radio` | grup radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | pilihan yang dapat dicari | `options`, `loading`, `noOptionsText`, ditambah `disablePortal` dan `slotProps` (mis. `slotProps={{ popper: { container: () => paperRef.current } }}` untuk menjaga popup tetap berada di dalam pohon aksesibilitas dialog modal; juga dapat diimpor langsung sebagai `FieldAutocomplete` dari `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | multi-pilih dengan chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | peringkat bintang | `showValue` |
| `Field.Slider` | penggeser rentang | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | pemilih tanggal (MUI X) | menyimpan string ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` menunggu dialog seluler keluar sebelum memulihkan fokus, mengabaikan perubahan tampilan penutupan yang terlambat, dan mencegah putusan `onValidityChange` yang usang) |
| `Field.TimePicker` | pemilih waktu (MUI X) | |
| `Field.DateTimePicker` | gabungan tanggal-waktu (MUI X) | |
| `Field.MultiCheckbox` | grup kotak centang | |
| `Field.MultiSwitch` | grup sakelar | |
| `Field.Code` | input OTP / PIN | `length`, `type` |
| `Field.Upload` | unggah dropzone | `multiple`, `thumbnail`; nilainya berupa `File`/`File[]`/URL; mengelola satu URL objek per `File` yang aktif (mencabutnya saat penggantian/penghapusan/unmount), membuang drop asinkron yang usang/tertunda saat `form.reset()` atau perubahan state, membersihkan pilihan `<input type="file">` bawaan yang usang saat `reset()`, penghapusan file, atau drop yang ditolak yang cocok (sehingga path file yang sama dapat dipilih ulang melalui keyboard atau pointer tanpa mengganggu file yang dipertahankan), dan merender **Remove all** dengan `type="button"` agar tidak pernah mengirimkan `<form>` yang melingkupinya. Impor `FieldUpload`, `FieldUploadBox`, dan `FieldUploadAvatar` dari `@omnitron-dev/prism/components/field/upload` untuk mengecualikan pemilih tanggal/waktu dan bundel editor. |
| `Field.UploadBox` | kotak unggah ringkas | Berbagi siklus hidup URL objek yang sama, perlindungan drop usang, dan pembersihan input bawaan saat `reset()`/penghapusan/penolakan |
| `Field.UploadAvatar` | unggah avatar melingkar | Berbagi siklus hidup URL objek yang sama, perlindungan drop usang, dan pembersihan input bawaan saat `reset()`/penghapusan/penolakan |
| `Field.Phone` | telepon internasional | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | pemilih negara | |
| `Field.Editor` | editor teks kaya | fallback textarea atau kustom |
| `Field.CustomEditor` | editor headless | render-prop |

Untuk header yang sempit, berikan lebar yang terbatas dan label yang mudah diakses pada field. Mulai dari Prism 0.4.13, tema memotong nilai terpilih yang panjang sebelum chevron di kedua arah baca. Menu tetap menampilkan opsi secara lengkap. Simpan ikon atau chip untuk nilai kustom di dalam elemen anaknya sendiri agar pemicu tetap mempertahankan tata letak barisnya.

(Select / Radio / MultiSelect / Autocomplete menerima array `options`; komponen tersebut **tidak** menerima anak `<MenuItem>`.)

Untuk input tanpa pembungkus `Field.*`, turun ke `<Controller>` (atau `useController`) dan hubungkan field secara manual:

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

## Mode validasi {#validation-modes}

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

Rekomendasi:
- **`onSubmit`** — formulir pendek, UX minim hambatan
- **`onTouched`** — paling cocok untuk penggunaan umum; pengguna hanya melihat error setelah berinteraksi dengan field
- **`onChange`** — hanya untuk pengukur kekuatan kata sandi atau kasus pratinjau langsung

## Tampilan error {#error-display}

<PrismExample example="alert" hydrate="visible" locale="id" />

### Inline per field {#inline-per-field}

Setiap komponen `Field.*` merender pesan error-nya secara otomatis di bawah input ketika `form.formState.errors[name]` ditetapkan — komponen membaca `fieldState.error` dari `<Controller>` internal dan memasukkan pesan tersebut ke `helperText` kontrol MUI (dengan `error`, `aria-invalid`, dan `aria-describedby` yang sudah terhubung). Tidak diperlukan markup tambahan.

### Tingkat formulir {#form-level}

Untuk error root (penolakan sisi server, kegagalan aturan bisnis), gunakan `<FormAlert>`. Ini adalah permukaan inline kanonis platform untuk error tingkat formulir (sesuai kebijakan Error-UX: kegagalan formulir ditampilkan secara inline melalui `FormAlert`, peristiwa latar belakang melalui toast). Pesan diteruskan sebagai **children**:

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

Prop `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipe | Bawaan | Catatan |
| ---- | ---- | ------ | ------- |
| `children` | `ReactNode` | — | Isi peringatan — pesan error ditempatkan di sini |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Judul opsional di atas pesan |
| `onClose` | `() => void` | — | Merender tombol tutup (×); sebaiknya membersihkan error |
| `autoScroll` | `boolean` | `true` | Menggulir peringatan ke dalam tampilan saat mount (mematuhi `prefers-reduced-motion: reduce`, menggunakan `'instant'` alih-alih `'smooth'`) |
| `sx` | `SxProps` | — | Penimpaan gaya |

Komponen ini menetapkan `role="alert"` + `aria-live="assertive"` sehingga pembaca layar langsung mengumumkan pesan tersebut, dan menggulir otomatis ke dalam tampilan agar error di bagian bawah halaman tidak terlewat.

**Error formulir inline, bukan toast** — toast akan menghilang; pengguna membutuhkan error tetap terlihat saat mereka memperbaiki field.

### Penggabungan validasi server {#server-validation-merging}

Melalui HTTP, `HttpClient` menolak dengan `Error` biasa yang cocok dengan antarmuka `HttpRefusalError` (`{ status?, code?, details? }`), sedangkan `WebSocketClient` / `HttpRemotePeer` merekonstruksi `TitanError` (keduanya mengekspos masalah field di bawah `details.errors` — array berisi item `{ path, message, code }`). Gunakan `errorStatus(e)` dari `@omnitron-dev/netron-browser/middleware` agar handler bekerja pada transport HTTP maupun WebSocket:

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

Error server per field masuk ke `Field.*` yang cocok persis seperti error sisi klien — tanpa jalur UI khusus; field merendernya secara inline.

## State pengiriman {#submit-state}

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

| State | Arti |
| ----- | ---- |
| `isSubmitting` | Pengiriman sedang berlangsung |
| `isValid` | Nilai saat ini lolos skema |
| `isDirty` | Setidaknya satu field berubah dari nilai bawaan |
| `isSubmitted` | Formulir telah dikirim setidaknya satu kali |
| `isSubmitSuccessful` | Pengiriman terakhir tidak melempar error |
| `submitCount` | Total pengiriman |

## Formulir dinamis {#dynamic-forms}

### Field kondisional {#conditional-fields}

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

Skema harus menerima bentuk kondisional tersebut. `z.discriminatedUnion` adalah cara yang bersih:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Array field {#field-arrays}

Komponen `Field.*` mengalamatkan anggota array berdasarkan path indeks (`items.0.label`, `items.1.label`, …), sehingga dapat langsung disusun bersama `useFieldArray` dari react-hook-form:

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

Skema untuk array:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Wizard multi-langkah {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="id" />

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

`form.trigger(name)` memvalidasi sebagian field — memungkinkan Anda membatasi tombol "Next" tanpa melakukan pengiriman penuh. (Komponen langkah membaca state melalui `useFormContext()`, sehingga tidak memerlukan prop `form`.)

## Pola {#patterns}

### Pengalih visibilitas kata sandi {#password-visibility-toggle}

`usePasswordVisibility()` mengembalikan `{ visible, toggle, show, hide, type }` — hanya state dan handler, **tanpa** tombol yang dirender. Sediakan `IconButton` Anda sendiri di `endAdornment` field dan kendalikan `type` input dari hook:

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

### Validasi field asinkron {#async-field-validation}

Untuk pemeriksaan "apakah email ini sudah digunakan?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Gunakan `mode: 'onBlur'` — validasi pada setiap ketikan akan membebani server.

### Pengiriman optimistik {#optimistic-submit}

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

## Aksesibilitas {#accessibility}

Setiap `Field.*`:
- Memiliki `<label>` terprogram (melalui `TextField` / `FormControlLabel` milik MUI).
- Menetapkan `aria-invalid` saat dalam kondisi error.
- Menetapkan `aria-describedby` yang tertaut ke pesan bantuan/error.
- Menetapkan `aria-required` saat `required` diteruskan.
- Mendukung navigasi keyboard secara bawaan.

Untuk kontrol kustom yang dihubungkan melalui `<Controller>`, ikuti kontrak yang sama — teruskan prop `error` + `helperText` yang dipetakan ke atribut ARIA.

## Anti-pattern {#anti-patterns}

- **Mencampur field controlled dan uncontrolled.** Pilih salah satu
  (`Field.*` bersifat controlled melalui react-hook-form) dan gunakan
  secara konsisten.
- **`mode: 'onChange'` untuk semuanya.** UX yang mengganggu; pengguna
  melihat error sebelum selesai mengetik. Gunakan `onTouched` atau
  `onSubmit`.
- **Toast untuk error formulir.** Gunakan `<FormAlert>` secara inline
  (pesan melalui children).
- **Mengoper objek `error` ke `<FormAlert>`.** Komponen ini tidak
  memiliki prop `error` — oper string pesan sebagai children.
- **Mengharapkan `SchemaProvider` memvalidasi atau merender field.**
  Provider ini hanya menyediakan pesan terlokalisasi; validasi tetap
  dilakukan oleh `zodResolver`.
- **Validasi HTML5 kustom di atas zod.** Pilih zod; atribut HTML5 dari
  skema hanya untuk kenyamanan penggunaan.
- **Melakukan validasi ulang async pada setiap penekanan tombol.** Lakukan
  debounce atau pindahkan ke `onBlur`.
- **Menyimpan state formulir di global store.** Gunakan react-hook-form
  untuk state formulir; angkat hanya nilai akhir yang dikirim.

## Lihat juga {#see-also}

- [Katalog komponen / Field](./components.md#field) — API `Field`
- [Katalog hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, dll.
- [Blok / AuthBlock](./blocks.md#authblock) — alur masuk bawaan
- [Dokumentasi zod](https://zod.dev/) — penulisan skema
- [react-hook-form](https://react-hook-form.com/) — manajemen state
  formulir
