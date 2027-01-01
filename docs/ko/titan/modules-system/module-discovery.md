---
sidebar_position: 3
id: "ko/titan/modules-system/module-discovery"
slug: "/ko/docs/titan/modules-system/module-discovery"
title: "모듈 탐색"
description: "모듈이 어떻게 탐색, 로드 및 정렬되는지 설명합니다."
locale: "ko"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# 모듈 탐색 {#module-discovery}

`Application.create(...)`에서는 모듈 탐색이 **기본적으로 명시적(explicit)**으로 동작합니다.
`autoDiscovery: true` / `scanPaths` 또는 `app.discoverModules()`를 통해 파일 시스템 탐색을 별도로 활성화하지 않는 한, 애플리케이션이 로드하는 모든 모듈은 루트 모듈의 `imports` 그래프에서 도달 가능해야 합니다(단, `titan()` 간편 API는 기본적으로 `autoDiscovery: true`를 활성화합니다).

## 탐색 순회 과정 {#the-discovery-walk}

`Application.create(RootModule)`가 실행되면 다음 순서로 동작합니다.

1. 루트 모듈이 레지스트리에 추가됩니다.
2. 루트 모듈의 각 `import`를 순회합니다.
3. 임포트된 각 모듈에 대해 해당 모듈의 `import`들을 순회합니다.
4. 새로운 모듈이 더 이상 나타나지 않을 때까지 너비 우선(breadth-first)으로 탐색을 계속합니다.
5. 고유한 각 모듈은 정확히 한 번만 등록됩니다.

그 결과 위상 정렬(topologically sorted)된 모듈 목록이 생성됩니다. 의존성 대상이 의존하는 쪽보다 먼저 오도록 이 순서대로 프로바이더들이 컨테이너에 등록됩니다.

## 명시적 방식을 사용하는 이유 {#why-this-is-explicit}

대안인 자동 파일 시스템 스캔에는 세 가지 심각한 문제가 있습니다.

- **예측 불가능성:** 잘못된 디렉터리에 파일을 추가하면 코드가 조용히 로드됩니다. 파일 이름을 바꾸면 `git diff`에 드러나지 않는 방식으로 런타임 동작이 달라집니다.
- **테스트 취약성:** 모듈의 일부 집합만 로드하는 테스트는 부팅 시점에 프로덕션 환경과 동작이 달라집니다.
- **느린 시작 속도:** 파일 시스템 순회는 규모가 커질수록 성능이 저하됩니다. 반면 명시적 임포트는 O(저장소 크기)가 아니라 O(실제로 로드되는 모듈 수)에 비례합니다.

명시적 그래프는 몇 줄의 `imports: [...]`를 추가로 작성하는 대신, 코드에 명시된 그대로의 런타임을 보장합니다.

## 등록된 모듈 정보 {#the-registered-set}

탐색이 완료되면 레지스트리에는 다음 정보가 저장됩니다.

| 속성 | 타입 |
| --- | --- |
| 모듈 클래스 참조 | `Function` |
| 모듈 이름 (기본값: 클래스 이름) | `string` |
| 모듈 버전 (선택 사항) | `string` |
| 정적 또는 동적 여부 플래그 | `boolean` |
| 해석된 임포트 목록 (중복 제거 후) | `IModule[]` |
| 해석된 프로바이더 목록 | `Provider[]` |
| 해석된 익스포트 목록 | `Token[]` |

이 정보는 `module:registered` 이벤트를 통해 확인하거나 `app.modules`로 프로그래밍 방식에서 조회할 수 있습니다.

## 순환 참조 감지 {#detecting-cycles}

탐색 순회 과정에서는 모듈 간의 순환 참조를 감지합니다. 순환 참조가 발견되면 부팅 시 전체 순환 경로와 함께 예외를 발생시킵니다.

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(모듈 임포트 순환은 `TitanError`로 발생합니다. DI 컨테이너 내부의 프로바이더 수준 의존성 순환은 Nexus에서 발생하는 별도의 `CircularDependencyError`입니다.)

해결 방법은 구조적입니다. 공유되는 부분을 제3의 모듈로 추출하거나, 의존성 중 하나를 역전시켜야 합니다(주로 콜백이나 인터페이스를 활용). [순환 의존성](../di/circular-dependencies.md)을 참고하시기 바랍니다.

## 지연 로딩 {#lazy-loading}

일부 애플리케이션에서는 필요할 때만 모듈을 로드하고자 할 수 있습니다(예: 프로덕션에 함께 배포되지만 매 부팅 시마다 실행될 필요는 없는 관리자 기능, 기능 플래그로 활성화되는 선택적 연동 기능 등).

시작 이후에 동적으로 모듈을 등록하려면 `Application`에서 제공하는 `app.registerDynamic(module)`을 사용할 수 있습니다. 부팅 시점의 선택적 로딩에는 다음 패턴을 권장합니다.

- **조건부 임포트:** 부팅 시 조건에 따라 루트 모듈의 `imports` 배열을 구성합니다.

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **조건부 프로바이더:** 모듈 내부에서 설정 플래그가 지정된 경우에만 프로바이더를 등록하도록 Nexus의 `ConditionalProvider` 타입을 사용합니다.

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

  조건부 필드는 `condition`(`ResolutionContext`를 인자로 받는 술어 함수)과 `fallback`(조건이 false일 때 사용되는 프로바이더)으로 구성됩니다. `@omnitron-dev/titan/nexus`의 `createConditionalProvider` 헬퍼도 동일한 형태의 객체를 생성합니다.

이러한 구성은 `Application.create` 시점에 결정됩니다. 런타임 중 진정한 의미의 동적 로드/언로드는 멀티 앱(multi-app) 영역의 관심사이므로, 이를 위해서는 Omnitron 오케스트레이터를 사용하시기 바랍니다.

프로바이더 등록과 해석에 대해서는 [의존성 주입](../di/overview.md)을 참고하시기 바랍니다.
