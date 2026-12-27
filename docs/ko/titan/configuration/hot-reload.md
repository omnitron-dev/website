---
sidebar_position: 4
id: "ko/titan/configuration/hot-reload"
slug: "/ko/docs/titan/configuration/hot-reload"
title: "설정 핫 리로드"
description: "재시작 없이 설정 변경하기 — 사용 시점, 방법, 그리고 주의사항."
locale: "ko"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# 설정 핫 리로드 {#configuration-hot-reload}

`ConfigWatcherService`는 파일 소스의 변경 사항을 감시합니다. 변경이 감지되면 `ConfigService.reload()`를 트리거하여 **모든** 소스를 다시 로드하고, 선택적으로 스키마에 대해 재검증을 수행한 뒤, `ConfigService.onChange()`를 통해 등록된 구독자들에게 알립니다.

이 모델은 의도적으로 단순하게 설계되었으므로, 이를 기반으로 개발하기 전에 그 구조를 파악해 두는 것이 좋습니다.

- 구독 방식은 `onChange(listener)` 콜백입니다 — 애플리케이션 버스에는 `config:changed` 이벤트가 **없습니다**.
- 워처(watcher)는 Node의 `fs.watch`를 사용합니다 — 폴링(polling)이나 디바운스(debounce) 옵션은 **없습니다**.
- 파일이 변경되면 **전체** 설정을 다시 로드하고 재검증한 뒤 **단 하나의** 이벤트를 발생시킵니다 — 리프 키(leaf key)별 디핑(diffing)은 수행하지 않습니다.

이 문서의 나머지 부분에서는 [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config)의 소스 참조와 함께 각 항목을 자세히 살펴봅니다.

## 핫 리로드가 적합한 경우 {#when-hot-reload-is-the-right-tool}

재시작 주기를 줄일 수 있어 다음과 같은 경우에 유용합니다.

- **기능 플래그.** 재배포 없이 기능을 켜거나 끕니다.
- **속도 제한(Rate limit) 임계값.** 장애 대응 중에 제한을 강화하거나 완화합니다.
- **로그 레벨.** 실시간 이슈를 조사하기 위해 `debug`로 올립니다.
- **캐시 TTL.** 캐시를 무효화하지 않고 조정합니다.

반면 다음과 같은 경우에는 **적합하지 않습니다**.

- **데이터베이스 연결 문자열.** 처리 중인 호출을 끊지 않고는 실행 중인 커넥션 풀을 교체할 수 없습니다.
- **서비스 식별자.** 실행 도중에 `users@1.0.0`의 이름을 바꾸면 연결된 모든 클라이언트에 장애가 발생합니다.
- **스키마 변경.** 프레임워크는 부팅부터 종료까지 스키마가 안정적으로 유지될 것을 기대합니다.

"적합하지 않은" 경우에는 프로세스를 재시작하십시오.

## 활성화하기 {#enabling}

파일 감시는 **선택 사항(opt-in)**입니다. `watchForChanges`로 활성화할 수 있습니다.

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

감시를 비활성화하려면 이 옵션을 생략하거나 `false`로 설정하십시오. `onInit` 시점에 `ConfigService`는 `watchForChanges`가 truthy 값이고 워처 서비스가 존재하는 경우에만 워처를 연결하며, 워처의 변경 핸들러가 `reload()`를 호출합니다(`ConfigService.initialize`의 워처 연결 및 `ConfigService.handleConfigChange` 참조). `file` 소스만 감시 대상이 됩니다 — `ConfigWatcherService`는 소스 목록을 `type === 'file'`로 필터링하고 나머지는 무시합니다(`ConfigWatcherService.watch`).

## 변경 사항 구독하기 {#subscribing-to-changes}

`ConfigService.onChange()`로 리스너를 등록합니다. 이 메서드는 내부 `Set`에 리스너를 추가하고 이를 제거하는 구독 취소 함수를 반환합니다(`ConfigService.onChange`) — 메모리 누수를 방지하려면 `onDestroy`에서 이 함수를 호출하십시오. 애플리케이션 버스에는 `config:changed` 이벤트가 **없으며**, 이 콜백이 유일한 구독 경로입니다.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

리스너는 `IConfigChangeEvent`를 전달받습니다.

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## 발생하는 이벤트 내용 {#what-gets-emitted}

파일이 변경되면 전체 `reload()`가 트리거되며, `path: ''`, `source: 'reload'`이고 `oldValue` / `newValue`에 이전 / 새 전체 설정 객체가 담긴 **단 하나의** 이벤트를 발생시킵니다 — 리프 키별로 차이를 비교하여 개별 이벤트를 발생시키지 **않습니다**(`ConfigService.reload`). 프로그래밍 방식으로 `config.set(path, value)`를 호출하는 것이 또 다른 이벤트 발생 경로이며, 이 경우 해당 `path`를 대상으로 `source: 'runtime'`과 해당 경로의 이전 값 및 새 값을 담은 이벤트를 발생시킵니다(`ConfigService.set`).

따라서 `onChange` 핸들러 내부에서는 파일 리로드 시 키별 페이로드에 의존하기보다 `event.source`(또는 `event.path === ''`)로 분기하고 `ConfigService`에서 필요한 특정 키를 다시 읽어 들이십시오.

## 리로드 시 검증 {#validation-on-reload}

`reload()`는 `validateOnStartup`이 설정되어 있고 스키마가 존재할 때만 재검증을 수행합니다(`ConfigService`의 `validateOnStartup`). 이 경우 검증에 실패한 리로드는 **거부되며**, `reload()`가 이전 설정을 복원하고 예외를 던지므로 실행 중인 애플리케이션은 마지막으로 정상 확인된(last-known-good) 값을 유지합니다(`ConfigService.reload`의 검증 분기). 리로드는 워처의 변경 핸들러(`handleConfigChange`)에서 트리거되며, 이 핸들러는 `try/catch` 블록 안에서 `reload()`를 `await`하고 실패를 전파하는 대신 로그로 기록합니다(`ConfigService.handleConfigChange`).

즉, 설정 파일에 오타가 있더라도 실행 중인 애플리케이션이 중단되지 않습니다. 로그에서 오류를 확인하고 파일을 수정하면 다음 변경 사항이 적용됩니다.

> 참고: `validateOnStartup`이 활성화되어 있지 **않으면** 리로드 시 새 설정이 무조건 교체 적용됩니다. 잘못된 리로드를 거부하려면 `validateOnStartup`을 활성화하십시오.

## 원자성 {#atomicity}

`reload()`는 *전체 설정*을 다시 로드하고 병합한 뒤 검증을 실행하고, 그 결과를 원자적으로 교체합니다. 일부 키만 업데이트되고 나머지는 업데이트되지 않은 중간 상태는 존재하지 않습니다. 교체가 완료된 후 단일 전체 설정 `onChange` 이벤트가 발생합니다.

## 감시 메커니즘 {#watch-mechanism}

워처는 각 파일 소스의 경로를 확인하고 중복 감시를 피하면서 해당 경로에 Node의 `fs.watch`를 엽니다(`ConfigWatcherService.watch`). `eventType`이 `'change'`인 `fs.watch` 이벤트에 반응하여 `ConfigService`에 리로드를 요청합니다. 폴링 간격이나 디바운스 옵션은 없으며 변경 이벤트가 리로드를 직접 트리거하므로, 짧은 시간에 여러 번 쓰기가 발생하면 여러 차례 리로드가 실행될 수 있습니다. `unwatch()`는 모든 `FSWatcher`를 닫고 추적 목록을 비웁니다(`ConfigWatcherService.unwatch`). `ConfigService`는 `onStop`과 `onDestroy` 모두에서 이 메서드를 호출합니다. `fs.watch`가 안정적으로 동작하지 않는 파일 시스템(일부 NFS 마운트 등)에서는 변경 시 재시작하는 배포 방식이나 `remote` 소스를 사용하는 것이 좋습니다.

## 멀티 파드 환경에서의 고려 사항 {#multi-pod-considerations}

핫 리로드는 **파일이 수정된 파드(pod)에서만** 설정을 변경합니다. 멀티 파드 배포 환경에서는 다음 방법을 사용하십시오.

- 모든 파드에 설정을 푸시하는 도구를 사용합니다(예: K8s ConfigMap + 파드 재시작, 또는 폴링 방식의 원격 소스).
- 또는 설정 변경 시 파드를 재시작합니다 — 핫 리로드의 이점은 포기하는 대신 파드 간 일관성을 확보할 수 있습니다.

`remote` 소스 타입(실험적 기능)은 모든 파드에 푸시하는 사례를 위해 설계되었으며 중앙 서버를 폴링합니다.

## 안티패턴 {#anti-patterns}

- **`onChange` 콜백을 트랜잭션처럼 취급하기.** 핸들러가 중간에 실패하면 상태가 일관되지 않게 됩니다. 핸들러는 멱등성(idempotent)을 갖도록 작성하십시오.
- **모든 리로드 이벤트마다 풀(pool) 재시작하기.** 파일 리로드는 관심 있는 키가 변경되지 않았더라도 전체 설정 이벤트를 발생시킵니다. 작업을 수행하기 전에 읽어 들인 값을 현재 값과 비교하십시오.
- **핫 패스(hot path)에서 가변 싱글턴이 설정 읽기.** `onInit`에서 한 번 읽고 `onChange` 내부에서 업데이트하십시오. 호출할 때마다 읽으면 조회 비용이 계속 발생합니다.
- **구독 취소 잊기.** `onChange`는 해제 함수(disposer)를 반환하므로 `onDestroy`에서 반드시 호출하십시오.

→ [설정 개요](./overview.md)로 돌아가기.
