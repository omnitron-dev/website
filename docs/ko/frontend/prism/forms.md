---
sidebar_position: 5
id: "ko/frontend/prism/forms"
slug: "/ko/docs/frontend/prism/forms"
title: "폼"
description: "react-hook-form + zod + Prism Field 기반의 스키마 인식 폼입니다."
locale: "ko"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# 폼 {#forms}

Prism의 폼 레이어는 **react-hook-form** + **zod**에 더해, RHF에 바인딩된 입력 컴포넌트 네임스페이스인 `Field`와 다국어 유효성 검사 메시지를 위한 선택적 i18n 프로바이더(`SchemaProvider`)로 구성됩니다.

스키마 기반 필드 자동 추론은 **지원하지 않습니다**. 직접 zod 스키마를 작성하고, `zodResolver`를 통해 `useForm`에 연결한 뒤, `name`으로 지정한 `Field.*` 컴포넌트를 배치합니다. 유효성 검사는 리졸버를 통해 실행되며, 각 `Field`는 react-hook-form 상태에서 자신의 오류를 읽어 인라인으로 렌더링합니다.

## 구성 요소 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ko" />

1. **zod 스키마** — 데이터 구조와 유효성 검사의 단일 진실 공급원(source of truth)으로, `zodResolver`를 통해 연결합니다.
2. **react-hook-form** — `useForm` + `FormProvider`가 폼 상태를 소유합니다. `Field.*` 컴포넌트는 내부적으로 `useFormContext()`를 호출하므로 반드시 `<FormProvider>` 안에서 렌더링해야 합니다.
3. **`Field.*` 컴포넌트** — `Field` 네임스페이스에서 제공하는 RHF 바인딩 입력 컴포넌트로, `name`으로 대상을 지정합니다.

`Field`는 패키지 루트와 `components` 서브패스에서 모두 내보내집니다. `zodResolver`는 `@hookform/resolvers/zod`에서 제공되며, Prism의 의존성이기는 하지만 다시 내보내지 **않으므로** 직접 임포트해야 합니다(Prism 자체 블록에서도 동일한 임포트 방식을 사용합니다):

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

:::note{title="FormAlert는 메시지를 children으로 받습니다"}
`<FormAlert>`는 `error` prop을 받지 않습니다. 메시지는 `children`으로 전달해야 합니다. react-hook-form의 오류는 `FieldError` 객체이므로 오류 객체 자체가 아니라 `errors.root.message`(문자열)를 전달하세요. 아래 [오류 표시](#error-display)를 참고하세요.
:::

## 다국어 유효성 검사 메시지(선택 사항) {#localized-validation-messages-optional}

`SchemaProvider`는 `schema` prop을 받지 **않으며** 필드 렌더링을 제어하지도 **않습니다**. 대신 번역 함수 `t`, `locale`, 그리고 선택적 `messages` 오버라이드를 포함한 i18n 컨텍스트를 제공하여, 미리 번역된 zod 스키마 빌더 집합을 생성합니다. `useSchema()`를 호출하면 `{ t, locale, schema }`가 반환되며, `schema.*` 헬퍼로 폼 스키마를 구성하면 유효성 검사 오류가 현지화된 메시지로 출력됩니다.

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

`schema` 헬퍼는 `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()`, `confirm()` 등의 빌더를 제공하며, 각 빌더는 호출 단위로 메시지 오버라이드를 받을 수 있습니다. 별도의 i18n 라이브러리가 없더라도 독립형 팩토리를 통해 기본 영어 메시지를 사용할 수 있습니다:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()`은 예외를 던지지 않는 변형으로, 프로바이더 외부에서 호출하면 `null`을 반환하므로 프로바이더 유무와 관계없이 렌더링될 수 있는 컴포넌트에 적합합니다.

## 필드 유형 {#field-types}

각 컨트롤은 `Field` 네임스페이스의 멤버입니다. 모든 필드는 `name`(RHF 경로)을 받아 react-hook-form에서 오류를 읽고, 컨트롤 아래에 오류 메시지를 인라인으로 렌더링합니다. 대부분은 추가 prop을 하위 MUI 컴포넌트로 그대로 전달하며, 텍스트 계열 필드는 인라인 유효성 검사를 위한 선택적 `rules` prop(react-hook-form `RegisterOptions`)도 지원합니다.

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

전체 네임스페이스(`packages/prism/src/components/field/index.ts`):

| 멤버 | 컴포넌트 | 비고 |
| ------ | --------- | ----- |
| `Field.Text` | 텍스트 입력 | MUI `TextField`; `type`, `multiline`, `rows`가 그대로 전달됨 |
| `Field.Number` | 숫자 입력 | `min`/`max`/`decimals`/`allowNegative`; `number` 타입으로 저장 |
| `Field.Select` | 드롭다운 | `options: { value, label, disabled? }[]` + `placeholder`; 포커스를 초기화하는 Prism의 `TextField` 래퍼를 사용하며 객체 형태와 함수 형태의 `slotProps.formHelperText` / `slotProps.select`를 모두 병합함 |
| `Field.Checkbox` | 체크박스 | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | 토글 스위치 | `label`, `labelPlacement` |
| `Field.Radio` | 라디오 그룹 | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | 검색 가능한 선택 입력 | `options`, `loading`, `noOptionsText`에 더해 `disablePortal` 및 `slotProps` 지원(예: 모달 다이얼로그 접근성 트리 내부에 팝업을 유지하기 위한 `slotProps={{ popper: { container: () => paperRef.current } }}`; `@omnitron-dev/prism/components`에서 `FieldAutocomplete`로 직접 임포트 가능) |
| `Field.MultiSelect` | 칩(Chip) 기반 다중 선택 | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | 별점 | `showValue` |
| `Field.Slider` | 범위 슬라이더 | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | 날짜 선택기(MUI X) | ISO 문자열 저장; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker`는 모바일 다이얼로그가 닫힌 뒤 포커스를 복원하고, 늦은 닫힘 뷰 변경을 무시하며, 오래된 `onValidityChange` 판정을 방지함) |
| `Field.TimePicker` | 시간 선택기(MUI X) | |
| `Field.DateTimePicker` | 날짜-시간 통합 선택기(MUI X) | |
| `Field.MultiCheckbox` | 체크박스 그룹 | |
| `Field.MultiSwitch` | 스위치 그룹 | |
| `Field.Code` | OTP / PIN 입력 | `length`, `type` |
| `Field.Upload` | 드롭존 업로드 | `multiple`, `thumbnail`; 값은 `File`/`File[]`/URL; 살아 있는 `File`마다 하나의 object URL을 관리하고(교체/제거/언마운트 시 해제), `form.reset()` 또는 상태 변경 시 오래되거나 대기 중인 비동기 드롭을 폐기하며, `reset()`, 파일 제거 또는 일치하는 거부된 드롭 시 오래된 네이티브 `<input type="file">` 선택을 비워(유지된 파일에 영향을 주지 않고 키보드나 포인터로 같은 파일 경로를 다시 선택할 수 있도록 함) **Remove all** 버튼을 `type="button"`으로 렌더링해 상위 `<form>`이 제출되지 않게 함. 날짜/시간 선택기와 에디터 번들을 제외하려면 `@omnitron-dev/prism/components/field/upload`에서 `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar`를 임포트하세요. |
| `Field.UploadBox` | 컴팩트 업로드 박스 | 동일한 object-URL 수명 주기, 오래된 드롭 방지, `reset()`/제거/거부 시 네이티브 입력 정리 동작을 공유함 |
| `Field.UploadAvatar` | 원형 아바타 업로드 | 동일한 object-URL 수명 주기, 오래된 드롭 방지, `reset()`/제거/거부 시 네이티브 입력 정리 동작을 공유함 |
| `Field.Phone` | 국제 전화번호 입력 | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | 국가 선택기 | |
| `Field.Editor` | 리치 텍스트 에디터 | textarea 폴백 또는 커스텀 에디터 |
| `Field.CustomEditor` | 헤드리스 에디터 | render-prop 방식 |

좁은 헤더에서는 필드에 제한된 너비와 접근 가능한 레이블을 지정하세요. Prism 0.4.13부터 테마는 양방향 읽기 순서(LTR/RTL) 모두에서 긴 선택값을 셰브론(chevron) 앞에서 말줄임 처리합니다. 메뉴에는 여전히 전체 옵션이 표시됩니다. 커스텀 값에 아이콘이나 칩을 포함할 때는 트리거의 한 줄 레이아웃이 유지되도록 자체 자식 요소 안에 배치하세요.

(Select / Radio / MultiSelect / Autocomplete는 `options` 배열을 받으며, `<MenuItem>` 자식을 받지 **않습니다**.)

`Field.*` 래퍼가 없는 입력 요소의 경우 `<Controller>`(또는 `useController`)를 사용하여 필드를 수동으로 연결하세요:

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

## 유효성 검사 모드 {#validation-modes}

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

권장 설정:
- **`onSubmit`** — 짧은 폼, 마찰이 적은 UX에 적합합니다.
- **`onTouched`** — 가장 범용적인 설정으로, 사용자가 필드를 조작한 이후에만 오류가 표시됩니다.
- **`onChange`** — 비밀번호 강도 측정기나 실시간 미리보기 같은 경우에만 사용합니다.

## 오류 표시 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ko" />

### 필드별 인라인 오류 {#inline-per-field}

모든 `Field.*` 컴포넌트는 `form.formState.errors[name]`이 설정되면 입력 아래에 오류 메시지를 자동으로 렌더링합니다. 내부 `<Controller>`에서 `fieldState.error`를 읽어 MUI 컨트롤의 `helperText`로 전달합니다(`error`, `aria-invalid`, `aria-describedby`도 함께 연결됨). 별도의 마크업이 필요하지 않습니다.

### 폼 수준 오류 {#form-level}

루트 오류(서버 측 거부, 비즈니스 규칙 실패 등)에는 `<FormAlert>`를 사용하세요. 이는 플랫폼의 표준 인라인 폼 오류 표시 수단입니다(오류 UX 정책에 따라 폼 실패는 `FormAlert`로 인라인 표시하고, 백그라운드 이벤트는 토스트로 표시합니다). 메시지는 **children**으로 전달합니다:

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

`<FormAlert>` props (`packages/prism/src/components/alert/alert.tsx`):

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 알림 본문 — 오류 메시지를 여기에 전달 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 메시지 위에 표시할 선택적 제목 |
| `onClose` | `() => void` | — | 닫기(×) 버튼을 렌더링함; 오류를 초기화하도록 구현해야 함 |
| `autoScroll` | `boolean` | `true` | 마운트 시 알림이 화면에 보이도록 스크롤함(`prefers-reduced-motion: reduce`를 존중하여 `'smooth'` 대신 `'instant'` 사용) |
| `sx` | `SxProps` | — | 스타일 오버라이드 |

`role="alert"` + `aria-live="assertive"`를 설정하므로 스크린 리더가 메시지를 즉시 읽어주며, 뷰포트 아래쪽에 있는 오류를 놓치지 않도록 자동으로 스크롤합니다.

**토스트가 아닌 인라인 폼 오류를 사용하세요** — 토스트는 금방 사라지지만, 사용자는 필드를 수정하는 동안 오류 메시지를 계속 볼 수 있어야 합니다.

### 서버 유효성 검사 병합 {#server-validation-merging}

HTTP 환경에서 `HttpClient`는 `HttpRefusalError` 인터페이스(`{ status?, code?, details? }`)와 일치하는 일반 `Error`로 reject하는 반면, `WebSocketClient` / `HttpRemotePeer`는 `TitanError`를 재구성합니다(두 경우 모두 `details.errors` 아래에 `{ path, message, code }` 항목 배열로 필드 오류를 노출합니다). HTTP와 WebSocket 전송 계층 모두에서 동작하는 핸들러를 작성하려면 `@omnitron-dev/netron-browser/middleware`의 `errorStatus(e)`를 사용하세요:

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

필드별 서버 오류는 클라이언트 측 오류와 정확히 같은 방식으로 일치하는 `Field.*`에 매핑되며, 별도의 UI 경로 없이 필드가 이를 인라인으로 렌더링합니다.

## 제출 상태 {#submit-state}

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

| 상태 | 의미 |
| ----- | ------- |
| `isSubmitting` | 제출 요청이 진행 중임 |
| `isValid` | 현재 값이 스키마를 통과함 |
| `isDirty` | 하나 이상의 필드가 기본값에서 변경됨 |
| `isSubmitted` | 폼이 최소 한 번 이상 제출됨 |
| `isSubmitSuccessful` | 마지막 제출에서 예외가 발생하지 않음 |
| `submitCount` | 총 제출 횟수 |

## 동적 폼 {#dynamic-forms}

### 조건부 필드 {#conditional-fields}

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

스키마 역시 조건부 형태를 허용해야 합니다. `z.discriminatedUnion`을 사용하면 깔끔하게 표현할 수 있습니다:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 필드 배열 {#field-arrays}

`Field.*` 컴포넌트는 인덱스 경로(`items.0.label`, `items.1.label`, …)로 배열 요소를 지정할 수 있으므로 react-hook-form의 `useFieldArray`와 직접 조합됩니다:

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

배열을 위한 스키마는 다음과 같습니다:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## 다단계 마법사 {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="ko" />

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

`form.trigger(name)`은 일부 필드만 부분 검증하므로 전체 제출을 확정하지 않고도 "다음" 단계 이동을 제어할 수 있습니다. (단계 컴포넌트는 `useFormContext()`로 상태를 읽으므로 `form` prop이 필요하지 않습니다.)

## 패턴 {#patterns}

### 비밀번호 표시 전환 {#password-visibility-toggle}

`usePasswordVisibility()`는 `{ visible, toggle, show, hide, type }`을 반환하며, 상태와 핸들러만 제공하고 버튼 UI는 렌더링하지 **않습니다**. 필드의 `endAdornment`에 직접 `IconButton`을 배치하고 이 훅으로 입력 `type`을 제어하세요:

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

### 비동기 필드 유효성 검사 {#async-field-validation}

"이미 사용 중인 이메일인지" 확인하는 경우:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'`를 사용하세요 — 키 입력마다 검증하면 서버에 과도한 요청이 발생합니다.

### 낙관적 제출 {#optimistic-submit}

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

## 접근성 {#accessibility}

모든 `Field.*` 컴포넌트는 다음을 제공합니다:
- 프로그래밍 방식의 `<label>` 연결(MUI의 `TextField` / `FormControlLabel` 기반).
- 오류 상태일 때 `aria-invalid` 설정.
- 도움말/오류 메시지를 가리키는 `aria-describedby` 설정.
- `required`가 전달되면 `aria-required` 설정.
- 기본 키보드 내비게이션 지원.

`<Controller>`로 연결한 커스텀 컨트롤의 경우에도 동일한 규약을 따라 ARIA 속성으로 매핑되는 `error` + `helperText` prop을 전달하세요.

## 안티패턴 {#anti-patterns}

- **제어 필드와 비제어 필드의 혼용.** 한 가지를 선택하고(`Field.*`는
  react-hook-form을 통해 제어됨) 일관되게 유지하세요.
- **모든 곳에 `mode: 'onChange'` 사용.** 사용자가 입력을 마치기도 전에
  오류가 표시되어 UX가 불편해집니다. `onTouched` 또는 `onSubmit`을 사용하세요.
- **폼 오류에 토스트 사용.** 인라인으로 `<FormAlert>`를 사용하세요(children을
  통해 메시지 전달).
- **`<FormAlert>`에 `error` 객체 전달.** `<FormAlert>`에는 `error`
  prop이 없습니다. 메시지 문자열을 children으로 전달하세요.
- **`SchemaProvider`가 필드를 검증하거나 렌더링할 것이라 기대함.**
  `SchemaProvider`는 현지화된 메시지만 제공하며, 검증은 여전히 `zodResolver`가 담당합니다.
- **zod 위에 커스텀 HTML5 검증 추가.** zod를 선택하세요. 스키마에서
  파생되는 HTML5 속성은 사용 편의성만을 위한 것입니다.
- **키 입력마다 비동기 재검증 실행.** 디바운스(debounce)를 적용하거나
  `onBlur`로 옮기세요.
- **전역 스토어에 폼 상태 저장.** 폼 상태에는 react-hook-form을 사용하고,
  최종 제출된 값만 상위로 끌어올리세요.

## 참고 자료 {#see-also}

- [컴포넌트 카탈로그 / Field](./components.md#field) — `Field` API
- [훅 카탈로그](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap` 등
- [블록 / AuthBlock](./blocks.md#authblock) — 사전 구축된 로그인 흐름
- [zod 문서](https://zod.dev/) — 스키마 작성
- [react-hook-form](https://react-hook-form.com/) — 폼 상태 관리
