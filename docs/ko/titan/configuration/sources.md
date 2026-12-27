---
sidebar_position: 2
id: "ko/titan/configuration/sources"
slug: "/ko/docs/titan/configuration/sources"
title: "설정 소스"
description: "파일, 환경 변수, argv, 객체, 원격 소스까지 — 설정을 불러오는 모든 방법."
locale: "ko"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# 설정 소스 {#configuration-sources}

소스는 부분 설정 객체를 생성합니다. 여러 소스가 병합되며,
그 합집합이 애플리케이션에 전달됩니다.

아래 형태는 `@omnitron-dev/titan/module/config`의
실제 `ConfigSource` 유니온 타입입니다:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 다섯 가지 내장 소스 타입 {#five-built-in-source-types}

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

시작 시 파일을 읽습니다. `format`을 지정하지 않으면 확장자를
기준으로 형식이 자동 감지됩니다.

> `format` 타입은 `'toml' | 'ini'`를 허용하지만, 현재
> `ConfigLoaderService`는 `json`, `yaml`, `env`,
> `properties`만 파싱합니다 — `toml`/`ini`를 전달하면 로드 시점에
> 예외가 발생합니다. 로더 지원이 추가될 때까지는 지원되는 형식 중
> 하나를 사용하세요.

#### `optional`이 허용하는 범위 {#what-optional-forgives}

`optional: true`는 파일이 없을 수 있음을 의미하지, 잘못된 파일이어도
된다는 뜻은 아닙니다.

경로에 파일이 없으면 `{}`를 반환하고 부팅을 계속합니다. 이것이 이 옵션의
목적인데, 예를 들어 대부분의 머신에는 없는 git-ignore 처리된 `config/local.yaml`
같은 경우입니다. 하지만 파일이 존재하는데도 사용할 수 없는 경우 — 파싱할 수
없는 내용, 지원하지 않는 `format`, 읽을 수 없는 경로 등 — 에는 `optional`
여부와 관계없이 예외가 발생합니다.

기준선은 로더가 이미 구분하고 있는 지점, 즉 존재 여부 확인에 그어집니다.
과거에는 선택적 YAML 파일에 오타가 있어도 파일이 없을 때와 마찬가지로
건너뛰어졌기 때문에, 읽으라고 지정한 파일이 무시되었다는 아무런 표시 없이
기본값만으로 애플리케이션이 부팅되곤 했습니다. 파일을 작성한 운영자는 해당
설정이 적용되고 있다고 믿기 때문에, 이런 실패야말로 `optional`에서 가장
용납할 수 없는 상황입니다.

이 두 경우는 오류 메시지 문구를 비교하는 대신 코드상에서 구분되며 — 로더가
오류를 `malformed`로 표시합니다 — 문구가 바뀌더라도 이 동작은 변하지 않습니다.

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

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

커맨드라인 플래그를 읽습니다.

### 인라인 객체 {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

(`value`가 아니라) `data`임을 유의하세요. 리터럴 객체이며,
별도 파일로 둘 필요 없는 기본값에 유용합니다.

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

URL에서 설정을 가져옵니다. 주기적 재조회는 구현에 따라 다르므로,
현재 동작은 `ConfigLoaderService` 소스를 확인하세요.

## 소스 순서 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

소스는 나열된 순서대로 병합됩니다(딥 머지 — 리프 키 단위로
나중 값이 우선합니다):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

자연스러운 나열 순서를 쓰기 어색한 경우에는 기반 `IConfigSource`에
`priority`를 명시적으로 지정할 수도 있습니다.

## 관례적인 소스 구성 {#conventional-source-layout}

일반적인 패턴은 다음과 같습니다:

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

- `default.yaml` — git에 커밋되는 합리적인 기본값입니다.
- `local.yaml` — git-ignore 처리되는 개발자 재정의 설정입니다.
- `APP_*` 환경 변수 — 프로덕션 비밀 정보, 동적 인프라 매개변수입니다.

애플리케이션의 환경 감지를 통해 시작 시 `path`를 계산하는 소스를
추가하면 환경별 파일(`production.yaml` 등)도 로드할 수 있습니다.

## 커스텀 소스 {#custom-sources}

`ConfigLoaderService`를 확장하거나 `IConfigSource`와 등록 심(registration shim)을
함께 구현하여 직접 로더를 제공할 수 있습니다. 소스 인터페이스와 로더는
`@omnitron-dev/titan/module/config/config-loader.service.ts`에 있습니다.

## 안티패턴 {#anti-patterns}

- **git에 커밋되는 파일에 비밀 정보 저장.** `config/default.yaml`에는
  프로덕션 비밀 정보를 넣지 마세요. 환경 변수나 시크릿 매니저를
  사용하세요.
- **사용자 입력으로 동적 설정 경로 구성.** 설정 인젝션(config-injection)
  취약점이 됩니다. 정적 경로나 신뢰할 수 있는 소스의 값만
  사용하세요.
- **거대한 모놀리식 설정 파일.** 500줄짜리 `default.yaml`은 파악하기
  어렵습니다. 도메인별 파일로 나누어 개별적으로 로드하세요.
