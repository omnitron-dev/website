---
sidebar_position: 8
id: "ko/frontend/prism/maps"
slug: "/ko/docs/frontend/prism/maps"
title: "지도"
description: "자체 호스팅 MapLibre 지도, 마커, 위치 선택기 및 커버리지 레이어입니다."
locale: "ko"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# 지도 {#maps}

Prism은 `react-map-gl/maplibre` 기반으로 구축된 재사용 가능한 지도 컴포넌트를 제공합니다. 이 컴포넌트들은 Prism 테마를 자동으로 반영하며, 자체 타일을 사용하는 플랫폼을 위해 설계되었습니다. Prism은 공개 타일 제공자에게 자동으로 요청을 보내지 않으며, 스타일, 폰트 및 타일 소스에서 참조하는 모든 URL은 호스트가 직접 관리해야 합니다.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 타일 소스는 직접 구성합니다 {#the-tile-source-is-yours}

`<Map>`은 외부 호스팅 타일 제공자로 폴백하지 않습니다. 스타일은 우선순위에 따라 다음 세 가지 소스 중 하나에서 제공되어야 합니다.

1. `styleUrl`은 스타일 JSON URL 또는 인라인 `StyleSpecification`을 받습니다.
2. `styles={{ light, dark }}`는 두 Prism 테마 모두에 대한 전체 스타일을 제공합니다.
3. 호스트가 부팅 시 `window.__MAP_STYLE_URL__`을 주입할 수 있습니다.

스타일이 누락되면 현지화 가능한 알림이 표시됩니다. 진행률 표시기가 로딩 상태를 추적하며, 소스 오류가 발생하면 경고를 보고합니다.

`@omnitron-dev/prism/components/map`를 임포트하더라도 임포트 시점에 `maplibre-gl`이나 `pmtiles`를 함께 불러오지 않습니다. 설정된 `<Map>`을 마운트하면 `maplibre-gl`과 `pmtiles`를 한 번 동적으로 로드하고, 스타일을 읽기 전에 `pmtiles://` 프로토콜을 등록합니다. 스타일 내 벡터 또는 래스터 소스에서 HTTP로 제공되는 자체 PMTiles 아카이브를 참조하세요. 커스텀 `mapLib` prop을 전달하는 경우에는 마운트하기 전에 해당 엔진에 필요한 프로토콜을 미리 등록해야 합니다.

## `<Map>` {#map}

| 속성 | 타입 | 기본값 | 효과 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 호스트 설정, 없으면 알림 표시 | 벡터 타일 스타일 |
| `viewport` | `Partial<MapViewport>` | — | 제어(Controlled) 카메라; `onViewportChange`와 함께 사용 |
| `initialViewport` | `Partial<MapViewport>` | 전 세계, 줌 1 | 비제어(Uncontrolled) 모드에서의 기본값 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 모든 드래그, 줌 및 회전 시 호출 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 캔버스 클릭 시 호출 |
| `showNavigation` | `boolean` | `true` | 줌 + 나침반 컨트롤 |
| `showScale` | `boolean` | `true` | 축척 컨트롤 |
| `showAttribution` | `boolean` | `true` | 출처 표기 컨트롤 |
| `style` | `CSSProperties` | 높이 400 px | **여기에 `height`를 전달합니다** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 테마별 스타일 |
| `messages` | `Partial<MapMessages>` | 영어 | 현지화된 레이블 및 상태 텍스트 |

별도로 지정하지 않으면 컨테이너의 높이는 400 px이며, 높이는 전용 prop이 아니라 `style`을 통해 전달합니다.

## `<MapMarker>` {#mapmarker}

지정된 좌표에 표시되는 핀으로, 기본적으로 테마가 적용되며 전체를 커스텀 요소로 교체할 수 있습니다.

| 속성 | 타입 | 효과 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 위치 좌표 |
| `color` | `string` | 채우기 색상; 기본값은 테마 기본 색상(primary) |
| `children` | `ReactNode` | 기본 핀 대신 사용할 커스텀 DOM |
| `popup` | `ReactNode` | 클릭 시 열리는 팝업 본문 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 기본값 `bottom`으로, 핀 끝부분이 좌표에 위치함 |
| `interactive` | `boolean` | 기본값 `true`. 장식용 레이블인 경우 `false`로 설정하면 MapLibre 마커 호스트에 `pointer-events: none` 및 `inert`를 적용하여 클릭이 통과하도록 하고, 탭 순서와 접근성 트리에서 하위 트리를 제거하며, 열린 팝업을 닫고 `onClick`을 비활성화함 |
| `onClick` | `() => void` | 클릭 핸들러 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ko" />

## `<MapPointPicker>` {#mappointpicker}

지도 클릭, 마커 드래그 또는 키보드로 접근 가능한 "Select map centre" 동작을 통해 좌표를 제어 방식으로 선택합니다. `labels`는 선택기의 모든 레이블을 현지화합니다. `selectionZoom`(기본값 10)은 지점을 선택한 후의 포커스 줌 수준을 제어합니다. `readOnly`, `showDetails`, `onClear` 및 타입이 지정된 `mapProps`를 사용하면 애플리케이션별 사본을 만들지 않고도 선택기를 커스터마이즈할 수 있습니다. 경도는 날짜 변경선(antimeridian)에서 래핑되며, 위도는 [-90, 90] 범위에서 검증됩니다. 메르카토르 카메라 제한은 저장된 지리 좌표를 변경하지 않습니다. `globe` 및 `vertical-perspective` 투영법에서는 보이는 지구본 바깥(하늘 영역)의 클릭이나 마커 드래그가 거부되며, 유효하지 않은 드래그는 잡기 오프셋(grab offset)을 유지한 채 이전 `value`로 되돌아갑니다(가능한 경우 `map.isPointOnSurface`를 사용하거나 CSS 픽셀 재투영 검사를 사용).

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

**역지오코딩(Reverse geocoding)은 호스트 앱의 역할입니다.** 선택기는 `geocodeResult`와 `geocodeLoading`을 받아 렌더링할 뿐, 어떤 백엔드에 요청해야 하는지는 알지 못합니다. 이는 컴포넌트가 특정 앱의 RPC 클라이언트에 종속되는 것을 방지하기 위한 의도적인 설계입니다.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`는 단일 MapLibre 서클(circle) 레이어에 지점들을 그립니다. `showLabels`를 활성화하면 이름을 표시하는 심볼(symbol) 레이어가 추가됩니다. 두 레이어는 동일한 GeoJSON 소스를 사용합니다.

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

기본 팔레트는 `active`, `pending`, `expired`, `disabled` 및 `retired` 상태를 지원합니다. 색상을 추가하거나 재정의하려면 `colorByStatus`를 사용하세요. `radius`의 기본값은 모든 줌 레벨에서 6픽셀입니다.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ko" />

## `<MapPlaceSearch>` {#mapplacesearch}

호스트는 일반적으로 Netron 호출 형태인 제공자(provider) 함수를 전달합니다. 이 컴포넌트는 인증, 제공자 자격 증명 또는 공개 서비스에 대해 알지 못합니다. 기본값인 `mode="submit"`은 명시적으로 제출한 후에만 요청을 수행하며, `mode="autocomplete"`는 제공자가 허용하는 경우 디바운스된 자동 완성 검색을 활성화합니다. 새 입력이 들어오면 이전 요청이 중단되며, 오래된(stale) 응답은 현재 결과를 대체할 수 없습니다. 제공자의 정렬 순서는 그대로 유지되며, 유효하지 않은 좌표는 거부됩니다.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

모든 결과에는 `id`, `label` 및 `point: { lng, lat }`가 포함됩니다. 제네릭 결과 타입은 제공자 메타데이터를 보존합니다. `labels`, `minLength`, `limit`, `debounceMs` 및 `disabled`로 컨트롤을 설정할 수 있습니다. 제공자나 컨텍스트 변경에 따라 진행 중인 검색 범위를 지정하려면 `searchKey`를 전달하세요(`searchKey`가 변경되면 입력 중인 초안 텍스트는 유지한 채 진행 중인 요청을 취소하고 추천 목록을 지우며, `search` 함수 참조만 새로 바뀌는 경우에는 디바운스를 취소하거나 다시 시작하지 않습니다). 제어되는(controlled) 입력 초안에는 `inputValue`와 `onInputChange(value, reason)`(`'input' | 'clear' | 'selectOption'`)을 사용하고, 명시적 지우기 동작(지우기 버튼 클릭 또는 목록이 닫힌 상태에서 Escape 키 입력 — 입력 초안 수정, 목록 닫기 또는 `searchKey` 변경 시에는 절대 호출되지 않음)을 감지하려면 `onClearSelection(place)`를 사용하세요. 자동 완성은 IME 조합 중에는 일시 중지되고 포커스를 잃으면(blur) 중지되며 대기 중인 추천 목록을 지워, 동일한 제공자와 검색어로 돌아오더라도 오래된 응답이 다시 나타나지 않도록 합니다. 실패, 빈 결과 및 로딩 상태는 명확히 구분됩니다. 호스트는 전송 계층이 지원하는 경우 중단(abort) 신호를 전파해야 합니다.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ko" />

## 지도 레이블 배치 (`placeMapLabels` 및 `placeMapLabelsOnMap`) {#map-label-placement}

우선순위가 지정된 지도 레이블이 서로 겹치거나 MapLibre 컨트롤과 겹치지 않도록 CSS 픽셀 단위로 배치하려면 `@omnitron-dev/prism/components/map`(또는 `@omnitron-dev/prism/components`)에서 `placeMapLabels`와 `placeMapLabelsOnMap`(및 `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`)을 임포트하세요.

```typescript
import {
  placeMapLabels,
  type MapLabelCandidate,
  type MapLabelRect,
} from '@omnitron-dev/prism/components/map';

const viewport: MapLabelRect = { left: 8, top: 8, right: 632, bottom: 472 };
const candidates: MapLabelCandidate[] = [
  {
    id: 'hub',
    placements: [
      { anchor: 'top', bounds: { left: 132, top: 96, right: 228, bottom: 120 } },
      { anchor: 'bottom', bounds: { left: 132, top: 128, right: 228, bottom: 152 } },
    ],
  },
];

const layout = placeMapLabels(candidates, viewport);
// layout.getPlacement('hub') and layout.hitTest(x, y) share exact placed rects.
// Use placeMapLabelsOnMap(candidates, map, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## 커스텀 MapLibre 레이어 및 좌표 헬퍼 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`는 `<Map>` 내부에 커스텀 GeoJSON/벡터 오버레이를 구축하기 위한 `useMap`, `MapSource`, `MapLayer`, `MapPopup`과 함께 좌표 검증 헬퍼인 `isMapPoint(value)` 및 `normalizeMapPoint(lng, lat)`도 다시 내보냅니다.

## 관련 문서 {#related}

- [컴포넌트 카탈로그](./components.md) — 나머지 위젯 모음입니다.
- [테마](./theme.md) — 이 컴포넌트들이 참조하는 팔레트입니다.
