---
sidebar_position: 2
id: "ko/tutorial/scaffold"
slug: "/ko/docs/tutorial/scaffold"
title: "1. 스캐폴딩"
description: "빈 폴더에서 시작해 동작하는 모노레포와 \"hello world\" Titan 앱을 만듭니다."
locale: "ko"
canonicalId: "tutorial/scaffold"
canonicalSha256: "5fe265de179bdd4d"
---

# 1단계 — 스캐폴딩 {#step-1-scaffold}

시작하기 전에 [패키지 접근 권한을 확인](../getting-started/package-registry.md#access)하세요. 아래에서 생성할 워크스페이스 파일에 [레지스트리 매핑](../getting-started/package-registry.md#pnpm)을 포함해야 합니다.

이 단계를 완료하면 빈 폴더가 인사말을 응답하는 Titan 앱 하나를 포함한 pnpm 워크스페이스로 구성됩니다.

## 모노레포 생성 {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

pnpm 워크스페이스를 초기화합니다:

```bash
pnpm init
```

생성된 `package.json`을 수정합니다:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

`pnpm-workspace.yaml`을 생성합니다:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

루트 `tsconfig.json`을 생성합니다:

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

데코레이터 관련 플래그는 Titan에서 필수입니다.

## 첫 번째 앱 생성 {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.41"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## 첫 번째 Titan 앱 {#the-first-titan-app}

`apps/api/src/main.ts`:

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

설치 및 실행:

```bash
cd ../..
pnpm install
pnpm dev
```

다음과 같은 출력이 표시되어야 합니다:

```
api ready on http://127.0.0.1:3001
```

개발 명령은 Node를 시작하기 전에 메타데이터와 함께 데코레이터를 컴파일합니다. 두 번째 터미널에서 `pnpm -F api exec tsc6 --watch`를 실행하면 수정 사항이 자동으로 다시 컴파일되며, 생성된 JavaScript가 변경될 때 Node가 재시작됩니다.

## 동작 확인 {#verify}

다른 터미널의 워크스페이스 루트에서 실행합니다:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.41
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

출력:

```text
Hello, World!
```

서비스 시그니처가 그대로 연결되었습니다. 서버의 `hello(name: string): Promise<string>` 메서드는 `:3001` 포트에 접근할 수 있는 어디에서나 호출할 수 있습니다.

## 방금 일어난 일 {#what-just-happened}

시작 시퀀스는 네 가지 명확한 역할을 수행합니다:

| 작성한 코드 | 실행되는 동작 |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | 클래스를 `greetings@1.0.0`으로 식별되는 Netron RPC 서비스로 등록합니다 |
| `@Public()` | 메서드를 네트워크에 노출합니다(기본값: 익명 호출 허용) |
| `@Module({providers: [...]})` | 클래스를 DI 컨테이너에 등록합니다 |
| `Application.create` → 트랜스포트 등록 → `app.start()` | 모듈 그래프를 생성한 뒤 라이프사이클 훅을 시작하고 등록된 리스너를 엽니다 |

이 구성은 다음을 제공합니다:
- 명시적 서비스 식별자를 갖춘 RPC
- [기록된 호출 예시](../getting-started/quickstart.md#inside-the-call)와 같은 JSON 페이로드 기반 HTTP 요청
- ✓ DI 컨테이너
- ✓ 라이프사이클 관리
- ✓ 우아한 종료(Graceful shutdown) 연결

## 커밋 {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## 문제 해결 {#troubleshooting}

| 증상 | 해결 방법 |
| ------- | --- |
| `Cannot use import statement outside a module` | `apps/api/package.json`에 `"type": "module"`이 있는지 확인합니다 |
| `Decorators are not valid here` | `tsconfig.json`의 `experimentalDecorators` 및 `emitDecoratorMetadata` 설정을 확인합니다 |
| `EADDRINUSE :::3001` | 3001 포트를 다른 프로세스가 사용 중입니다. 서버와 클라이언트에서 사용 가능한 다른 포트를 선택합니다 |
| `@Service` 관련 TypeScript 오류 | `pnpm install`을 다시 실행하고 `@omnitron-dev/titan`이 정상적으로 해석되는지 확인합니다 |
