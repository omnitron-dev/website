---
sidebar_position: 8
id: "ko/frontend/prism/maps"
slug: "/ko/docs/frontend/prism/maps"
title: "지도"
description: "자체 호스팅 MapLibre 지도, 마커, 좌표 선택기 및 커버리지 레이어입니다."
locale: "ko"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# 지도 {#maps}

Prism은 `react-map-gl/maplibre`를 기반으로 구축된 재사용 가능한 지도 컴포넌트를 제공합니다. 이 컴포넌트들은 Prism 테마를 자동으로 반영하며, 자체 타일을 사용하는 플랫폼을 위해 작성되었습니다. Prism은 공개 제공업체에 자동으로 요청을 보내지 않으며, 스타일, 글꼴 및 타일 소스가 참조하는 모든 URL은 호스트가 책임집니다.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 자체 타일 소스 사용 {#the-tile-source-is-yours}

`<Map>`은 호스팅된 타일 제공업체로 절대 폴백하지 않습니다. 스타일은 다음 세 가지 소스 중 하나에서 우선순위에 따라 제공되어야 합니다.

1. `styleUrl`은 스타일 JSON URL 또는 인라인 `StyleSpecification`을 허용합니다.
2. `styles={{ light, dark }}`는 두 Prism 테마 모두에 대한 전체 스타일을 제공합니다.
3. 호스트는 부팅 시 `window.__MAP_STYLE_URL__`을 주입할 수 있습니다.

스타일이 누락된 경우 현지화 가능한 알림을 표시합니다. 진행 표시기는 로딩 상태를 추적하며, 소스 오류가 발생하면 경고를 보고합니다.

지도 엔트리는 지도를 생성하기 전에 `pmtiles://`를 등록합니다. 스타일 내 벡터 또는 래스터 소스에서 자체 HTTP 기반 PMTiles 아카이브를 참조하십시오.

## `<Map>` {#map}

| Prop | 타입 | 기본값 | 동작 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 호스트 구성, 미지정 시 알림 표시 | 벡터 타일 스타일 |
| `viewport` | `Partial<MapViewport>` | — | 제어된 카메라; `onViewportChange`와 함께 사용 |
| `initialViewport` | `Partial<MapViewport>` | 전 세계, 줌 1 | 비제어 상태일 때의 기본값 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 모든 드래그, 줌 및 회전 이벤트 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 캔버스 클릭 이벤트 |
| `showNavigation` | `boolean` | `true` | 줌 + 나침반 컨트롤 |
| `showScale` | `boolean` | `true` | 축척 컨트롤 |
| `showAttribution` | `boolean` | `true` | 저작권 표시(Attribution) 컨트롤 |
| `style` | `CSSProperties` | 높이 400 px | **`height`를 여기에 전달합니다** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 테마별 스타일 |
| `messages` | `Partial<MapMessages>` | 영어 | 현지화된 레이블 및 상태 텍스트 |

별도로 지정하지 않으면 컨테이너 높이는 400 px이며, 높이는 별도의 prop이 아니라 `style`을 통해 전달합니다.

## `<MapMarker>` {#mapmarker}

좌표 위치에 표시되는 핀으로, 기본적으로 테마가 적용되며 전체를 직접 교체할 수 있습니다.

| Prop | 타입 | 동작 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 위치 |
| `color` | `string` | 채우기 색상; 기본값은 테마 기본(primary) 색상 |
| `children` | `ReactNode` | 기본 핀 대신 사용할 사용자 정의 DOM |
| `popup` | `ReactNode` | 클릭 시 열리는 팝업 본문 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 기본값은 `bottom`으로, 핀 끝이 좌표에 맞춰집니다 |
| `onClick` | `() => void` | 클릭 통과(click-through) 핸들러 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ko" />

## `<MapPointPicker>` {#mappointpicker}

지도 클릭, 마커 드래그 또는 키보드로 접근 가능한 "Select map centre" 동작을 통해 제어되는 좌표를 선택합니다. `labels`는 선택기의 모든 레이블을 현지화합니다. `selectionZoom`(기본값 10)은 지점 선택 후의 포커스 줌 레벨을 제어합니다. `readOnly`, `showDetails`, `onClear` 및 타입이 지정된 `mapProps`를 통해 애플리케이션별 사본을 만들지 않고도 선택기를 조정할 수 있습니다. 경도는 날짜변경선(antimeridian)에서 래핑되며, 위도는 [-90,90] 범위로 검증됩니다. 메르카토르 카메라 제한은 저장된 지리적 좌표를 변경하지 않습니다.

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

**역지오코딩(reverse geocoding)은 호스트 앱의 역할입니다.** 선택기는 `geocodeResult`와 `geocodeLoading`을 전달받아 렌더링할 뿐, 어떤 백엔드에 요청해야 하는지는 알지 못합니다. 이는 컴포넌트가 특정 앱의 RPC 클라이언트에 의존하는 것을 방지하기 위한 의도적인 설계입니다.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`는 단일 MapLibre 서클(circle) 레이어에 지점들을 그립니다. 이름 표시를 위한 심볼(symbol) 레이어를 추가하려면 `showLabels`를 활성화하십시오. 두 레이어 모두 동일한 GeoJSON 소스를 사용합니다.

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

기본 팔레트는 `active`, `pending`, `expired`, `disabled` 및 `retired` 상태를 다룹니다. 색상을 추가하거나 재정의하려면 `colorByStatus`를 사용하십시오. `radius`의 기본값은 모든 줌 레벨에서 6픽셀입니다.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ko" />

## `<MapPlaceSearch>` {#mapplacesearch}

호스트는 일반적으로 Netron 호출인 제공자(provider) 함수를 전달합니다. 이 컴포넌트는 인증, 제공자 자격 증명 또는 공개 서비스에 대해 알지 못합니다. 기본값인 `mode="submit"`은 명시적으로 제출한 후에만 요청을 수행하며, 제공자가 허용하는 경우 `mode="autocomplete"`로 디바운스된 자동 완성 검색을 사용할 수 있습니다. 새로운 입력이 들어오면 이전 요청을 중단(abort)하며, 오래된 응답이 현재 결과를 덮어쓸 수 없습니다. 제공자의 순위가 보존되며 유효하지 않은 좌표는 거부됩니다.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

모든 결과는 `id`, `label` 및 `point: { lng, lat }`를 포함합니다. 제네릭 결과 타입은 제공자 메타데이터를 보존합니다. `labels`, `minLength`, `limit`, `debounceMs` 및 `disabled`로 컨트롤을 구성합니다. 실패, 빈 결과 및 로딩 상태는 서로 구분됩니다. 호스트는 지원되는 경우 전송 계층으로 중단(abort) 신호를 전파해야 합니다.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ko" />

## 사용자 정의 MapLibre 레이어 및 좌표 헬퍼 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`은 `<Map>` 내부에 사용자 정의 GeoJSON/벡터 오버레이를 구축할 수 있도록 `useMap`, `MapSource`, `MapLayer` 및 `MapPopup`을 다시 내보내며, 좌표 검증 헬퍼인 `isMapPoint(value)` 및 `normalizeMapPoint(point)`도 함께 제공합니다.

## 관련 문서 {#related}

- [컴포넌트 카탈로그](./components.md) — 나머지 위젯 모음입니다.
- [테마](./theme.md) — 이 컴포넌트들이 참조하는 팔레트입니다.
