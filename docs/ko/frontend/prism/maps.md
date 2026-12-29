---
sidebar_position: 8
id: "ko/frontend/prism/maps"
slug: "/ko/docs/frontend/prism/maps"
title: "지도"
description: "자체 호스팅 MapLibre 지도, 마커, 위치 선택기 및 커버리지 레이어입니다."
locale: "ko"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# 지도 {#maps}

Prism은 `react-map-gl/maplibre` 기반의 재사용 가능한 지도 컴포넌트를 제공합니다. 이 컴포넌트들은 Prism 테마를 따르며 자체 타일을 사용하는 플랫폼을 위해 설계되었으므로, Prism은 공개 타일 제공자에게 자동으로 요청을 보내지 않습니다. 스타일, 폰트, 타일 소스에서 참조하는 모든 URL은 호스트 애플리케이션이 직접 제공해야 합니다.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 타일 소스는 직접 제공합니다 {#the-tile-source-is-yours}

`<Map>`은 호스팅된 타일 제공자로 폴백하지 않습니다. 스타일은 다음 우선순위에 따라 세 가지 소스 중 하나에서 제공되어야 합니다.

1. `styleUrl`은 스타일 JSON URL 또는 인라인 `StyleSpecification`을 받습니다.
2. `styles={{ light, dark }}`는 두 Prism 테마 모두에 대한 전체 스타일을 제공합니다.
3. 호스트는 부트 시점에 `window.__MAP_STYLE_URL__`을 주입할 수 있습니다.

스타일이 누락되면 현지화 가능한 알림이 표시됩니다. 진행률 표시기가 로딩 상태를 추적하며, 소스 오류가 발생하면 경고가 보고됩니다.

`@omnitron-dev/prism/components/map`을 임포트해도 임포트 시점에 `maplibre-gl`이나 `pmtiles`를 불러오지 않습니다. 구성된 `<Map>`을 마운트할 때 `maplibre-gl`과 `pmtiles`를 한 번 동적으로 로드하고, 스타일을 읽기 전에 `pmtiles://` 프로토콜을 등록합니다. 스타일의 벡터 또는 래스터 소스에서 자체 HTTP로 서빙되는 PMTiles 아카이브를 참조하십시오. 커스텀 `mapLib` prop을 전달하는 경우, 마운트하기 전에 해당 엔진에 필요한 프로토콜을 직접 등록해야 합니다.

## `<Map>` {#map}

| Prop | 타입 | 기본값 | 동작 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 호스트 설정, 미설정 시 알림 표시 | 벡터 타일 스타일 |
| `viewport` | `Partial<MapViewport>` | — | 제어되는 카메라; `onViewportChange`와 함께 사용 |
| `initialViewport` | `Partial<MapViewport>` | 전 세계, 줌 1 | 비제어 모드일 때의 기본값 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 모든 드래그, 줌 및 회전 시 호출 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 캔버스 클릭 시 호출 |
| `showNavigation` | `boolean` | `true` | 줌 및 나침반 컨트롤 |
| `showScale` | `boolean` | `true` | 축척 컨트롤 |
| `showAttribution` | `boolean` | `true` | 저작자 표시 컨트롤 |
| `style` | `CSSProperties` | 높이 400 px | **여기에 `height`를 전달** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 테마별 스타일 |
| `messages` | `Partial<MapMessages>` | 영어 | 현지화된 레이블 및 상태 텍스트 |

별도로 지정하지 않으면 컨테이너 높이는 400 px이며, 높이는 별도의 prop이 아니라 `style`을 통해 전달합니다.

## `<MapMarker>` {#mapmarker}

좌표 위에 표시되는 핀으로, 기본적으로 테마가 적용되며 전체를 커스텀 요소로 교체할 수 있습니다.

| Prop | 타입 | 동작 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 위치 |
| `color` | `string` | 채우기 색상; 기본값은 테마 기본(primary) 색상 |
| `children` | `ReactNode` | 기본 핀 대신 사용할 커스텀 DOM |
| `popup` | `ReactNode` | 클릭 시 열리는 팝업 본문 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 기본값 `bottom`, 핀 끝이 좌표에 맞춰짐 |
| `interactive` | `boolean` | 기본값 `true`. 장식용 레이블에는 `false`로 설정: MapLibre 마커 호스트에 `pointer-events: none`과 `inert`를 적용해 클릭이 통과되도록 하고, 탭 순서와 접근성 트리에서 하위 트리를 제거하며, 열린 팝업을 닫고 `onClick`을 비활성화함 |
| `onClick` | `() => void` | 클릭 통과 핸들러 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ko" />

## `<MapPointPicker>` {#mappointpicker}

지도 클릭, 마커 드래그 또는 키보드로 접근 가능한 "Select map centre" 동작을 통해 제어되는 좌표 선택 컴포넌트입니다. `labels`는 모든 선택기 레이블을 현지화합니다. `selectionZoom`(기본값 10)은 지점을 선택한 후의 포커스 줌 레벨을 제어합니다. `readOnly`, `showDetails`, `onClear` 및 타입이 지정된 `mapProps`를 사용하면 애플리케이션별 복제본 없이 선택기를 맞춤 구성할 수 있습니다. 경도는 날짜변경선(antimeridian)에서 래핑되며, 위도는 [-90,90] 범위에서 검증됩니다. 메르카토르(Mercator) 카메라 제한은 저장된 지리 좌표를 절대 변경하지 않습니다.

```tsx
const [point, setPoint] = useState<MapPointPickerValue | null>(null);

<MapPointPicker
  value={point}
  onChange={setPoint}
  height={480}
  geocodeResult={address}        // your RPC result, rendered in the side panel
  geocodeLoading={isGeocoding}
  placeholder="Click the map to choose a location"
/>
```

**역지오코딩은 호스트 앱의 역할입니다.** 선택기는 `geocodeResult`와 `geocodeLoading`을 받아 렌더링할 뿐 어떤 백엔드에 요청해야 하는지 알지 못하며, 이는 컴포넌트가 특정 앱의 RPC 클라이언트에 의존하지 않도록 의도적으로 설계된 것입니다.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`는 단일 MapLibre 서클 레이어에 지점들을 그립니다. 이름을 표시할 심볼 레이어를 추가하려면 `showLabels`를 활성화하십시오. 두 레이어 모두 동일한 GeoJSON 소스를 사용합니다.

```tsx
<MapCoverageLayer
  id="drops"
  points={drops.map((d) => ({
    id: d.id,
    longitude: d.lng,
    latitude: d.lat,
    status: d.status,     // bucket → colour
    label: d.title,       // shown at zoom 11+ when showLabels is enabled
  }))}
  colorByStatus={{ active: 'green', expired: 'grey' }}
  showLabels
/>
```

기본 팔레트는 `active`, `pending`, `expired`, `disabled`, `retired` 상태를 다룹니다. 색상을 추가하거나 재정의하려면 `colorByStatus`를 사용하십시오. `radius`의 기본값은 모든 줌 레벨에서 6픽셀입니다.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ko" />

## `<MapPlaceSearch>` {#mapplacesearch}

호스트는 일반적으로 Netron 호출인 프로바이더 함수를 제공합니다. 이 컴포넌트는 인증, 프로바이더 자격 증명 또는 공개 서비스에 대해 알지 못합니다. 기본값인 `mode="submit"`은 명시적으로 제출한 후에만 요청을 수행하며, `mode="autocomplete"`는 프로바이더가 허용할 때 디바운스 검색을 선택적으로 활성화합니다. 새 입력이 들어오면 이전 요청을 중단(abort)하며, 오래된 응답이 현재 결과를 덮어쓸 수 없습니다. 프로바이더의 순위(ranking)는 유지되며, 유효하지 않은 좌표는 거부됩니다.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

모든 결과에는 `id`, `label` 및 `point: { lng, lat }`가 포함됩니다. 제네릭 결과 타입은 프로바이더 메타데이터를 보존합니다. `labels`, `minLength`, `limit`, `debounceMs` 및 `disabled`로 컨트롤을 구성할 수 있습니다. 프로바이더나 컨텍스트 전환 간에 대기 중인 검색 범위를 지정하려면 `searchKey`를 전달하십시오(`searchKey`가 변경되면 입력 중인 텍스트는 유지한 채 진행 중인 요청을 취소하고 추천 목록을 지웁니다. 단순히 새 `search` 함수 참조만 전달된 경우에는 디바운스를 취소하거나 재시작하지 않습니다). 제어되는 입력 초안을 위해서는 `inputValue`와 `onInputChange(value, reason)`(`'input' | 'clear' | 'selectOption'`)을 사용하고, 명시적인 초기화(목록이 닫힌 상태에서 Clear 버튼 클릭 또는 Escape 키 입력 — 초안 편집, 목록 닫기, `searchKey` 변경 시에는 절대 호출되지 않음)를 감지하려면 `onClearSelection(place)`을 사용하십시오. 자동 완성은 IME 조합 중에는 일시 중지되고 포커스를 잃으면(blur) 중단되며, 대기 중인 추천 목록을 지워 동일한 프로바이더와 검색어로 돌아가더라도 오래된 응답이 다시 나타나지 않도록 합니다. 실패, 빈 결과, 로딩 상태는 서로 구분됩니다. 호스트는 지원되는 경우 전송 계층(transport)으로 중단(abort) 신호를 전파해야 합니다.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ko" />

## 커스텀 MapLibre 레이어 및 좌표 헬퍼 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`은 `<Map>` 내부에 커스텀 GeoJSON/벡터 오버레이를 구축하기 위한 `useMap`, `MapSource`, `MapLayer`, `MapPopup`과 함께 좌표 검증 헬퍼인 `isMapPoint(value)` 및 `normalizeMapPoint(point)`도 다시 내보냅니다(re-export).

## 관련 문서 {#related}

- [컴포넌트 카탈로그](./components.md) — 나머지 위젯 모음입니다.
- [테마](./theme.md) — 이 컴포넌트들이 참조하는 팔레트입니다.
