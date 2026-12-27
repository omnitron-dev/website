---
sidebar_position: 3
id: "ko/titan/modules-system/module-discovery"
slug: "/ko/docs/titan/modules-system/module-discovery"
title: "모듈 탐색"
description: "모듈을 찾고, 로드하며, 정렬하는 방법입니다."
locale: "ko"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# 모듈 탐색 {#module-discovery}

모듈 탐색은 **명시적**으로 동작합니다. Titan은 부팅 시 파일시스템을 스캔하여 모듈을 찾지 않습니다. 애플리케이션이 로드하는 모든 모듈은 루트 모듈의 `imports` 그래프에서 도달할 수 있어야 합니다.

## 탐색 순회 {#the-discovery-walk}

`Application.create(RootModule)`가 실행되면 다음과 같이 진행됩니다:

1. 루트 모듈이 레지스트리에 추가됩니다.
2. 루트 모듈의 각 `import`를 순회합니다.
3. 임포트된 각 모듈에 대해 해당 모듈의 `import`를 순회합니다.
4. 새로운 모듈이 더 이상 나타나지 않을 때까지 너비 우선(breadth-first)으로 탐색을 계속합니다.
5. 고유한 각 모듈은 정확히 한 번만 등록됩니다.

그 결과 위상 정렬된(topologically sorted) 모듈 목록이 생성됩니다. 의존성이 의존 대상보다 먼저 오도록 이 순서대로 프로바이더가 컨테이너에 등록됩니다.

## 명시적 방식을 사용하는 이유 {#why-this-is-explicit}

대안인 자동 파일시스템 스캔 방식에는 세 가지 심각한 문제가 있습니다:

- **예기치 않은 동작.** 잘못된 디렉터리에 파일을 추가하면 코드가 조용히 로드됩니다. 파일 이름을 변경하면 `git diff`에 드러나지 않는 방식으로 런타임이 바뀝니다.
- **테스트 취약성.** 일부 모듈 집합만 로드하는 테스트는 부팅 시 프로덕션 환경과 달라집니다.
- **느린 시작 속도.** 파일시스템 순회는 확장성이 떨어집니다. 반면 명시적 임포트는 저장소 크기에 비례하는 O(repo-size)가 아니라 실제로 로드되는 모듈 수에 비례하는 O(actually-loaded-modules)로 동작합니다.

`imports: [...]` 몇 줄을 추가로 작성하는 대신, 코드에 작성한 그대로 정확히 동작하는 런타임을 얻을 수 있습니다.

## 등록된 모듈 정보 {#the-registered-set}

탐색이 완료되면 레지스트리는 다음 정보를 보유합니다:

| 속성 | 타입 |
| ------------------------------------- | --------------------- |
| 모듈 클래스 참조 | `Function` |
| 모듈 이름(기본값은 클래스 이름) | `string` |
| 모듈 버전(선택 사항) | `string` |
| 정적 또는 동적 플래그 | `boolean` |
| 해결된 임포트(중복 제거 후) | `IModule[]` |
| 해결된 프로바이더 | `Provider[]` |
| 해결된 익스포트 | `Token[]` |

`module:registered` 이벤트를 통해 확인하거나 `app.modules`를 통해 프로그래밍 방식으로 조회할 수 있습니다.

## 순환 참조 감지 {#detecting-cycles}

탐색 순회는 모듈 간의 순환 참조를 감지합니다. 순환이 발생하면 부팅 시 전체 순환 경로와 함께 예외를 발생시킵니다:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(모듈 임포트 순환은 `TitanError`로 나타납니다. DI 컨테이너 내부의 프로바이더 수준 의존성 순환은 Nexus에서 발생하는 별도의 `CircularDependencyError`입니다.)

해결 방법은 구조적입니다. 공유되는 부분을 제3의 모듈로 추출하거나, (주로 콜백이나 인터페이스를 통해) 의존성 중 하나의 방향을 반전시키면 됩니다. 자세한 내용은 [순환 의존성](../di/circular-dependencies.md)을 참고하십시오.

## 지연 로딩 {#lazy-loading}

일부 애플리케이션에서는 필요할 때만 모듈을 로드하고 싶을 수 있습니다(프로덕션에 포함되지만 매 부팅마다 실행될 필요는 없는 관리자 기능, 기능 플래그로 활성화되는 선택적 연동 등).

Titan에는 런타임 시점의 내장 지연 모듈 로딩 기능이 없습니다. 권장되는 패턴은 다음과 같습니다:

- **조건부 임포트.** 부팅 시 루트 모듈의 `imports` 배열을 조건에 따라 구성합니다:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **조건부 프로바이더.** 모듈 내부에서 Nexus의 `ConditionalProvider` 타입을 사용하여 설정 플래그가 설정된 경우에만 프로바이더를 등록합니다:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  조건부 필드는 `condition`(`ResolutionContext`에 대한 술어 함수)과 `fallback`(조건이 false일 때 사용되는 프로바이더)입니다. `@omnitron-dev/titan/nexus`의 `createConditionalProvider` 헬퍼도 동일한 형태를 생성합니다.

이러한 구성은 `Application.create` 시점에 결정됩니다. 런타임에 모듈을 진정으로 동적 로드/언로드하는 것은 멀티 앱 수준의 관심사이므로, 이를 위해서는 Omnitron 오케스트레이터를 사용하십시오.

프로바이더 등록 및 해결에 대한 자세한 내용은 [의존성 주입](../di/overview.md)을 참고하십시오.
