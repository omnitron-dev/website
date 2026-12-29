---
sidebar_position: 2
id: "ko/titan/configuration/sources"
slug: "/ko/docs/titan/configuration/sources"
title: "설정 소스"
description: "파일, 환경 변수, argv, 객체, 원격 HTTP까지 — 설정을 불러오는 모든 방법을 알아봅니다."
locale: "ko"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# 설정 소스 {#configuration-sources}

소스는 부분 설정(partial config) 객체를 생성합니다. 여러 소스가 병합되며,
그 합집합이 애플리케이션에 실제로 노출되는 설정이 됩니다.

아래 형태들은 `@omnitron-dev/titan/module/config`에서 제공하는
실제 `ConfigSource` 유니언 타입입니다.

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 5가지 내장 소스 유형 {#five-built-in-source-types}

### 파일 — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

시작 시 파일을 읽습니다. `format`을 지정하지 않으면
확장자에서 형식을 자동으로 감지합니다.

> `format` 타입은 `'toml' | 'ini'`를 허용하지만, 현재
> `ConfigLoaderService`는 `json`, `yaml`, `env`, `properties`만
> 파싱합니다. 따라서 `toml`이나 `ini`를 전달하면 로드 시점에 예외가 발생합니다.
> 로더 지원이 추가될 때까지는 지원되는 형식 중 하나를 사용하세요.

#### `optional`이 허용하는 범위 {#what-optional-forgives}

`optional: true`는 파일이 **없을 수 있음**을 의미할 뿐, 파일 내용이
**잘못되어도 된다**는 뜻이 아닙니다.

존재하지 않는 경로는 `{}`를 반환하고 부팅이 계속 진행됩니다. 대부분의
개발 환경에 없는, git에서 제외된 `config/local.yaml`을 처리하는 것이 바로 이 옵션의
목적입니다. 하지만 파일이 **존재하는데도** 사용할 수 없는 경우(파싱할 수 없는 내용,
지원되지 않는 `format`, 읽을 수 없는 경로 등)에는 `optional` 여부와 관계없이
예외를 발생시킵니다.

로더가 이미 구분하고 있는 지점, 즉 파일 존재 여부 확인 단계에서 경계가 나뉩니다.
예전에는 선택적 YAML 파일의 오타도 파일이 누락된 경우와 마찬가지로 쉽게 건너뛰었기 때문에,
애플리케이션은 읽으라고 지정된 파일이 무시되었다는 아무런 표시 없이 기본값으로
부팅되곤 했습니다. 파일을 작성한 운영자는 해당 설정이 적용되었다고 믿고 있으므로,
이는 `optional` 옵션에서 가장 허용해서는 안 되는 실패 방식입니다.

두 경우는 오류 메시지 문구를 비교하는 대신 코드 상에서 구분되므로(로더가 해당 오류를
`malformed`로 표시함), 오류 문구가 변경되더라도 이 동작은 달라지지 않습니다.

### 환경 변수 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

`prefix`와 일치하는 환경 변수가 설정 키가 됩니다. `separator: '__'`일 때
`APP_DATABASE__URL`은 `database.url`이 됩니다.

### 명령줄 인자(Argv) {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

명령줄 플래그를 읽습니다.

### 인라인 객체 {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

(`value`가 아니라) `data`를 사용한다는 점에 유의하세요. 리터럴 객체이며,
별도 파일로 만들 필요까지는 없는 기본값에 유용합니다.

### 원격 HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

`load()` / `reload()`를 호출할 때마다 설정을 한 번씩 가져옵니다(주기적으로
폴링하지 **않습니다**). `ConfigLoaderService.loadRemote()`의 기본값은
`timeout: 5_000`ms이며, `5xx`, `408`, `429`, `AbortError` 및 일시적인
네트워크 오류 발생 시 200ms~2s의 지수 백오프(exponential backoff)와 지터(jitter)를
적용해 `retry: 3`회 재시도합니다.

## 소스 순서 지정 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

소스는 나열된 순서대로 병합됩니다(깊은 병합으로, 리프 키 기준으로
나중 소스가 우선합니다).

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

자연스러운 나열 순서로 표현하기 어색한 경우에는 기본 `IConfigSource`에
명시적으로 `priority`를 지정할 수도 있습니다.

## 관례적인 소스 배치 {#conventional-source-layout}

일반적인 구성 패턴은 다음과 같습니다.

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — git에 커밋되며 합리적인 기본값을 담습니다.
- `local.yaml` — git에서 제외되며 개발자별 재정의(override) 값을 담습니다.
- `APP_*` 환경 변수 — 프로덕션 시크릿 및 동적 인프라 매개변수를 담습니다.

환경별 파일(`production.yaml` 등)은 애플리케이션의 환경 감지 결과를 바탕으로
시작 시 `path`를 계산하여 추가 소스로 등록하면 불러올 수 있습니다.

## 커스텀 소스 {#custom-sources}

`ConfigLoaderService`를 확장하거나 `IConfigSource`와 등록 심(registration shim)을
함께 구현하여 자체 로더를 제공할 수 있습니다. 두 항목 모두
`@omnitron-dev/titan/module/config`에서 내보냅니다.

## 안티패턴 {#anti-patterns}

- **git에 커밋되는 파일에 시크릿 포함하기.** `config/default.yaml`에는
  프로덕션 시크릿이 포함되어서는 안 됩니다. 환경 변수나 시크릿 관리자를
  사용하세요.
- **사용자 입력으로 동적 설정 경로 구성하기.** 설정 인젝션(config-injection)
  취약점이 됩니다. 정적 경로나 신뢰할 수 있는 소스의 값만 사용하세요.
- **거대한 단일 설정 파일.** 500줄짜리 `default.yaml`은 파악하고 관리하기
  어렵습니다. 도메인별 파일로 분리하고 각각 로드하세요.
