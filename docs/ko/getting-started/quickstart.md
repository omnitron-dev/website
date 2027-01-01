---
sidebar_position: 2
id: "ko/getting-started/quickstart"
slug: "/ko/docs/getting-started/quickstart"
title: "빠른 시작"
description: "Titan 서비스를 컴파일하고 HTTP 트랜스포트를 바인딩한 뒤 타입이 지정된 클라이언트에서 호출합니다."
locale: "ko"
canonicalId: "getting-started/quickstart"
canonicalSha256: "11873d76f9ed55b0"
---

# 첫 번째 서비스 {#your-first-service}

노트북에서 두 개의 Node 프로세스를 실행합니다. 하나는 `127.0.0.1:3000`에서 수신 대기합니다.
다른 하나는 `signals.read()`를 호출하며 `{ status: 'online' }`을 출력해야 합니다.

**Node.js 22+**, npm, 그리고 두 개의 터미널이 필요합니다. [레지스트리는 공개 읽기를 허용합니다](./package-registry.md#access).
이 예제는 데이터베이스, Docker 또는 슈퍼바이저 없이 실행됩니다.

## 호출 내부 동작 {#inside-the-call}

클라이언트는 `/netron/invoke`로 `POST` 요청을 보냅니다. 아래의 두 호출은 모두 동일한 서버에 도달했습니다.
SDK 0.4.45에서 기록된 응답을 비교하려면 버전을 전환해 보세요. 이 페이지는 사용자의 머신으로 어떠한 요청도 보내지 않습니다.

<RequestTrace hydrate="visible" locale="ko" />

`signals@1.0.0`을 사용하면 서버는 HTTP 200을 반환하고 클라이언트는 `{ status: 'online' }`으로 리졸브됩니다.
대신 `signals@2.0.0`을 요청하면 서버는 HTTP 404를 반환합니다. 두 호출 모두에서 메서드 이름은 유효합니다.
요청이 해당 메서드에 도달할지 여부는 서비스 버전이 결정합니다.

## 1. 프로젝트 생성 {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.45 @omnitron-dev/netron-browser@0.4.45
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

`package-lock.json`과 프로젝트 레지스트리 URL을 함께 유지하세요. 기존 워크스페이스의 경우
[스코프 라우팅](./package-registry.md#project)을 확인하세요. 프로젝트 루트에 `tsconfig.json`을 생성합니다.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

고정된 컴파일러는 `tsc6`을 제공하며 Titan이 사용하는 데코레이터 메타데이터를 생성합니다.
Node의 내장 TypeScript 스트리핑은 이러한 데코레이터를 컴파일하지 못합니다.

## 2. 서비스 선언 {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service`는 서비스에 네트워크 상의 식별자(wire identity)를 부여합니다. `@Public()`은
RPC 호출자에게 메서드를 노출합니다. 이 예제에는 인증이 없으며 인자도 받지 않습니다.
로컬 머신에서 실행하도록 의도되었습니다.

## 3. 모듈 및 트랜스포트 등록 {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

`app.start()` **이전에** 트랜스포트를 등록하세요. 등록 단계에서는 서버 구성을 저장하고,
시작 단계에서 리스너를 열어 서비스 인스턴스를 노출합니다.
애플리케이션은 기본적으로 정상 종료(graceful shutdown) 핸들러를 설치합니다.

컴파일 및 실행:

```bash
npm exec -- tsc6
node dist/main.js
```

이 터미널을 계속 실행 상태로 두세요. 시작이 완료되면 준비 완료 메시지가 표시됩니다.
완료되면 Ctrl+C로 프로세스를 중지하세요.

## 4. 타입이 지정된 호출 만들기 {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

두 번째 터미널에서 동일한 프로젝트 디렉터리로 이동해 다음을 실행합니다:

```bash
npm exec -- tsc6
node dist/client.js
```

예상 출력:

```text
{ status: 'online' }
```

클라이언트는 서비스의 **타입**만 임포트합니다. 백엔드 구현체는 서버에만 유지됩니다.

404 응답을 재현하려면 클라이언트 문자열만 `signals@2.0.0`으로 변경한 뒤
다시 컴파일하고 클라이언트를 실행하세요. 서버는 계속 실행 중인 상태를 유지해야 합니다. 원래 버전으로 되돌리고
클라이언트를 다시 실행하여 복구를 확인하세요. 첫 번째 터미널의 서버는 Ctrl+C로 중지합니다.

## 실패 시 확인 사항 {#if-it-fails}

| 증상 | 확인 사항 |
| --- | --- |
| 패키지 접근 거부됨 | 다시 시도하기 전에 [레지스트리 URL 및 스코프 규칙을 확인하세요](./package-registry.md#troubleshooting). |
| `EADDRINUSE` | 다른 프로세스가 3000번 포트를 점유하고 있습니다. 두 파일 모두에서 사용 가능한 다른 포트를 선택하세요. |
| 연결 거부됨 | 먼저 서버를 시작하고 준비 완료 메시지를 확인하세요. |
| 서비스를 찾을 수 없음 | `signals@1.0.0`을 정확히 일치시키고 클래스를 프로바이더로 등록하세요. |
| 데코레이터 컴파일 오류 | 위의 구성을 사용하고 `tsc6`로 컴파일하세요. |
| `Netron is unavailable` | 이 예제에서는 Titan의 코어 모듈을 활성화된 상태로 유지하세요. |

## 서비스 확장하기 {#extend-the-service}

신뢰할 수 없는 입력을 받기 전에 [유효성 검사](../titan/validation/overview.md)를 추가하고,
보호된 메서드를 노출하기 전에 [인증](../titan/netron/authentication.md)을 추가하세요. 타입만으로는 두 경계 중 어느 것도 강제하지 못합니다.

계속해서 [애플리케이션 라이프사이클](../titan/application/index.md),
[트랜스포트 레퍼런스](../titan/netron/transports.md) 또는
[React 바인딩](../frontend/netron/react.md)을 살펴보세요.
