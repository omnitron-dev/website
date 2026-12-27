---
sidebar_position: 8
id: "ko/frontend/prism/maps"
slug: "/ko/docs/frontend/prism/maps"
title: "지도"
description: "자체 호스팅 MapLibre 지도, 마커, 좌표 선택기 및 커버리지 레이어입니다."
locale: "ko"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# 지도 {#maps}

Prism은 `react-map-gl/maplibre` 기반으로 구축된 재사용 가능한 지도 컴포넌트를 제공합니다. 이 컴포넌트들은 Prism 테마를 그대로 따르며, 자체 타일을 사용하는 플랫폼을 기준으로 작성되어 있어 Prism이 공개 제공자에 자동으로 요청을 보내지 않습니다. 스타일, 폰트, 타일 소스에서 참조하는 모든 URL에 대한 책임은 호스트에 있습니다.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 직접 관리하는 타일 소스 {#the-tile-source-is-yours}

`<Map>`은 호스팅된 타일 제공자로 폴백(fallback)하지 않습니다. 스타일은 다음 세 가지 소스 중 하나에서 우선순위에 따라 제공되어야 합니다.

1. `styleUrl`은 스타일 JSON URL 또는 인라인 `StyleSpecification`을 받습니다.
2. `styles={{ light, dark }}`는 두 Prism 테마 모두에 대한 전체 스타일을 제공합니다.
3. 호스트는 부팅 시 `window.__MAP_STYLE_URL__`을 주입할 수 있습니다.

스타일이 누락되면 현지화 가능한 알림이 표시됩니다. 진행률 표시기가 로딩 상태를 추적하며, 소스 오류가 발생하면 경고를 표시합니다.

지도 엔트리는 지도를 생성하기 전에 `pmtiles://`를 등록합니다. 스타일의 벡터 또는 래스터 소스에서 자체 HTTP로 제공되는 PMTiles 아카이브를 참조하십시오.

## `<Map>` {#map}

| Prop | 타입 | 기본값 | 동작 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 호스트 설정 후 알림 표시 | 벡터 타일 스타일 |
| `viewport` | `Partial<MapViewport>` | — | 제어되는(controlled) 카메라. `onViewportChange`와 함께 사용합니다 |
| `initialViewport` | `Partial<MapViewport>` | 전 세계, 줌 1 | 비제어(uncontrolled) 상태일 때의 기본값 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 모든 드래그, 줌, 회전 시 호출 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 캔버스 클릭 시 호출 |
| `showNavigation` | `boolean` | `true` | 줌 및 나침반 컨트롤 |
| `showScale` | `boolean` | `true` | 축척 컨트롤 |
| `showAttribution` | `boolean` | `true` | 저작권 표시 컨트롤 |
| `style` | `CSSProperties` | 높이 400 px | **여기에 `height`를 전달하십시오** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 테마별 스타일 |
| `messages` | `Partial<MapMessages>` | 영어 | 현지화된 레이블 및 상태 텍스트 |

별도로 지정하지 않으면 컨테이너 높이는 400 px이며, 높이는 별도의 prop이 아니라 `style`을 통해 전달합니다.

## `<MapMarker>` {#mapmarker}

좌표에 표시되는 핀으로, 기본 테마가 적용되어 있으며 전체를 커스텀 요소로 교체할 수 있습니다.

| Prop | 타입 | 동작 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 위치 |
| `color` | `string` | 채우기 색상. 기본값은 테마 기본 색상(primary) |
| `children` | `ReactNode` | 기본 핀 대신 사용할 커스텀 DOM |
| `popup` | `ReactNode` | 클릭 시 열리는 팝업 본문 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 기본값 `bottom`으로, 핀 끝이 좌표에 맞춰집니다 |
| `onClick` | `() => void` | 클릭 이벤트 핸들러 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ko" />

## `<MapPointPicker>` {#mappointpicker}

지도 클릭, 마커 드래그 또는 키보드 접근이 가능한 "Select map centre" 동작을 통해 좌표를 제어하며 선택합니다. `labels`로 선택기의 모든 레이블을 현지화할 수 있습니다. `selectionZoom`(기본값 10)은 지점 선택 후의 포커스 줌 레벨을 제어합니다. `readOnly`, `showDetails`, `onClear` 및 타입이 지정된 `mapProps`를 사용하면 애플리케이션 전용 복사본을 만들지 않고도 선택기를 조정할 수 있습니다. 경도는 날짜변경선(antimeridian)에서 래핑되며, 위도는 [-90,90] 범위로 검증됩니다. 메르카토르(Mercator) 카메라 제한은 저장된 지리 좌표에 영향을 주지 않습니다.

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

**역지오코딩(reverse geocoding)은 호스트 앱의 역할입니다.** 선택기는 `geocodeResult`와 `geocodeLoading`을 받아 렌더링만 수행하며, 어떤 백엔드에 요청할지는 알지 못합니다. 이는 컴포넌트가 특정 앱의 RPC 클라이언트에 의존하지 않도록 의도적으로 설계된 것입니다.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`는 단일 MapLibre 원형(circle) 레이어에 지점들을 그립니다. 이름 표시를 위해 심볼(symbol) 레이어를 추가하려면 `showLabels`를 활성화하십시오. 두 레이어는 동일한 GeoJSON 소스를 사용합니다.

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

호스트는 일반적으로 Netron 호출인 프로바이더(provider) 함수를 제공합니다. 이 컴포넌트는 인증, 프로바이더 자격 증명 또는 공개 서비스에 대해 알지 못합니다. 기본값인 `mode="submit"`은 명시적으로 제출한 경우에만 요청을 수행하며, 프로바이더가 허용하는 경우 `mode="autocomplete"`를 통해 디바운스(debounce)된 검색을 선택적으로 사용할 수 있습니다. 새로운 입력이 들어오면 이전 요청을 중단(abort)하므로, 오래된 응답이 현재 결과를 덮어쓰지 않습니다. 프로바이더의 순위(ranking)가 유지되며 유효하지 않은 좌표는 거부됩니다.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

모든 결과에는 `id`, `label`, `point: { lng, lat }`가 포함됩니다. 제네릭 결과 타입은 프로바이더 메타데이터를 보존합니다. `labels`, `minLength`, `limit`, `debounceMs`, `disabled`로 컨트롤을 구성할 수 있습니다. 실패, 빈 결과, 로딩 상태는 서로 구분됩니다. 호스트는 지원되는 경우 중단(abort) 신호를 트랜스포트(transport) 계층까지 전파해야 합니다.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ko" />

## 관련 문서 {#related}

- [컴포넌트 카탈로그](./components.md) — 나머지 위젯 모음입니다.
- [테마](./theme.md) — 이 컴포넌트들이 참조하는 팔레트입니다.
