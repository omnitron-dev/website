---
sidebar_position: 8
id: "uk/frontend/prism/maps"
slug: "/uk/docs/frontend/prism/maps"
title: "Карти"
description: "Самостійно розміщені карти MapLibre, маркери, вибір точки та шар покриття."
locale: "uk"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Карти {#maps}

Prism постачає багаторазові компоненти карт, побудовані на базі `react-map-gl/maplibre`. Вони
підхоплюють тему Prism і створені для платформи, тайли якої належать їй самій —
Prism не робить жодних автоматичних запитів до публічних провайдерів. Хост
відповідає за кожну URL-адресу, на яку посилаються його стилі, шрифти та джерела тайлів.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Джерело тайлів належить вам {#the-tile-source-is-yours}

`<Map>` ніколи не перемикається на сторонній хмарний провайдер тайлів. Стиль має надходити
з одного з трьох джерел у порядку пріоритету:

1. `styleUrl` приймає URL-адресу JSON-файлу стилю або вбудовану специфікацію `StyleSpecification`.
2. `styles={{ light, dark }}` надає повні стилі для обох тем Prism.
3. Хост може вбудувати `window.__MAP_STYLE_URL__` під час запуску.

За відсутності стилю відображається локалізоване сповіщення. Індикатор перебігу відстежує завантаження, а попередження повідомляє про помилки джерела.

Імпортування `@omnitron-dev/prism/components/map` не завантажує `maplibre-gl` або
`pmtiles` під час імпорту. Монтування налаштованого `<Map>` динамічно завантажує
`maplibre-gl` і `pmtiles` один раз та реєструє `pmtiles://` перед читанням його
стилю. Посилайтеся на власний архів PMTiles, що обслуговується через HTTP, з векторного
або растрового джерела в стилі. Якщо ви передаєте власний проп `mapLib`, зареєструйте
всі необхідні протоколи в цьому рушії перед монтуванням.

## `<Map>` {#map}

| Проп | Тип | Типове значення | Ефект |
| ---- | --- | --------------- | ----- |
| `styleUrl` | `string \| StyleSpecification` | конфігурація хоста, потім сповіщення | Стиль векторних тайлів |
| `viewport` | `Partial<MapViewport>` | — | Керована камера; використовуйте в парі з `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | увесь світ, масштаб 1 | Типові значення, якщо компонент некерований |
| `onViewportChange` | `(next: MapViewport) => void` | — | Кожне перетягування, масштабування та обертання |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клацання на полотні карти |
| `showNavigation` | `boolean` | `true` | Елемент керування масштабом і компасом |
| `showScale` | `boolean` | `true` | Елемент керування масштабом |
| `showAttribution` | `boolean` | `true` | Елемент керування атрибуцією |
| `style` | `CSSProperties` | висота 400 px | **Передайте `height` сюди** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стилі для конкретної теми |
| `messages` | `Partial<MapMessages>` | англійська | Локалізовані підписи та тексти стану |

Контейнер має висоту 400 px, якщо не вказано інше, і висота передається в
`style`, а не окремим пропом.

## `<MapMarker>` {#mapmarker}

Позначка за координатами, стилізована темою за замовчуванням і повністю замінна.

| Проп | Тип | Ефект |
| ---- | --- | ----- |
| `longitude` / `latitude` | `number` | Позиція |
| `color` | `string` | Заливка; за замовчуванням використовується основний колір теми |
| `children` | `ReactNode` | Власний DOM замість стандартної позначки |
| `popup` | `ReactNode` | Вміст спливного вікна, що відкривається при натисканні |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Типово `bottom`, щоб вістря позначки знаходилося на координаті |
| `interactive` | `boolean` | Типово `true`. Установіть `false` для декоративних підписів: застосовує `pointer-events: none` та `inert` до хост-елемента маркера MapLibre, щоб кліки проходили наскрізь, видаляє піддерево з порядку табуляції та дерева доступності, закриває будь-яке відкрите спливне вікно та вимикає `onClick` |
| `onClick` | `() => void` | Обробник натискання |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="uk" />

## `<MapPointPicker>` {#mappointpicker}

Керований вибір координат натисканням на карту, перетягуванням маркера або доступною
з клавіатури дією «Вибрати центр карти». `labels` локалізує кожен підпис засобу вибору. `selectionZoom`
(типово 10) керує фокусуванням після вибору точки. `readOnly`, `showDetails`,
`onClear` та типізовані `mapProps` адаптують компонент без створення копії для конкретного застосунку.
Довгота переноситься на антимеридіані; широта валідується в діапазоні [-90,90]. Обмеження
камери Меркатора ніколи не змінює збережену географічну координату. У проєкціях
`globe` та `vertical-perspective` натискання або перетягування маркера за межі
видимого глобуса (у небо) відхиляються — некоректне перетягування зберігає зміщення захоплення та
повертає маркер до попереднього значення `value` (використовуючи `map.isPointOnSurface`, коли вона доступна, або
перевірки перепроєктування в CSS-пікселях).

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

**Зворотне геокодування — завдання хост-застосунку.** Компонент вибору приймає
`geocodeResult` і `geocodeLoading` та відображає їх; він не знає, до якого
бекенду звертатися, і це зроблено навмисно — інакше компонент мав би
залежність від RPC-клієнта конкретного застосунку.

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` відмальовує свої точки в єдиному шарі кіл MapLibre. Увімкніть
`showLabels`, щоб додати символьний шар для назв. Обидва шари використовують одне й те саме джерело GeoJSON.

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

Типова палітра охоплює статуси `active`, `pending`, `expired`, `disabled` і `retired`.
Використовуйте `colorByStatus`, щоб додати або перевизначити кольори. `radius` за замовчуванням дорівнює 6 пікселям на будь-якому масштабі.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="uk" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост надає функцію-провайдер, зазвичай це виклик Netron. Компонент
не має жодної інформації про автентифікацію, облікові дані провайдера або публічні сервіси.
Типовий режим `mode="submit"` виконує запит лише після явного надсилання форми;
`mode="autocomplete"` вмикає пошук із затримкою (debounce), коли провайдер це дозволяє.
Нове введення скасовує попередній запит, а застарілі відповіді не можуть замінити
поточні результати. Ранжування провайдера зберігається; некоректні координати відхиляються.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Кожен результат містить `id`, `label` та `point: { lng, lat }`. Узагальнені типи результатів
зберігають метадані провайдера. `labels`, `minLength`, `limit`, `debounceMs` та
`disabled` налаштовують елемент керування. Передайте `searchKey`, щоб обмежувати область дії очікуваних пошуків
при зміні провайдера або контексту (зміна `searchKey` скасовує поточні
запити та очищує підказки, зберігаючи чернетку тексту; сама лише зміна посилання на функцію
`search` не скасовує і не перезапускає затримку debounce). Використовуйте `inputValue`
та `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для
керованої чернетки, а також `onClearSelection(place)` для відстеження явного очищення
(кнопка очищення або Escape при закритому списку — ніколи при редагуванні чернетки, закритті списку
або зміні `searchKey`). Автодоповнення призупиняється під час композиції IME і зупиняється при втраті фокусу,
очищуючи очікувані підказки, щоб застарілі відповіді не могли з’явитися знову навіть при
поверненні до того самого провайдера й тексту запиту. Помилка, порожній результат і завантаження
розрізняються. Хост має передавати сигнали скасування своєму транспорту, якщо це підтримується.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="uk" />

## Розміщення підписів на карті (`placeMapLabels` і `placeMapLabelsOnMap`) {#map-label-placement}

Щоб розташувати впорядковані за пріоритетом підписи карти в CSS-пікселях без накладання один на одного
або на елементи керування MapLibre, імпортуйте `placeMapLabels` і `placeMapLabelsOnMap`
(а також `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`,
`MapLabelPlacement`, `MapLabelRect`) із `@omnitron-dev/prism/components/map`
(або `@omnitron-dev/prism/components`):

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
// Use placeMapLabelsOnMap(map, candidates, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## Власні шари MapLibre та допоміжні функції координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` також повторно експортує `useMap`, `MapSource`,
`MapLayer` і `MapPopup` для створення власних накладань GeoJSON/векторних шарів усередині
`<Map>`, разом із допоміжними функціями валідації координат `isMapPoint(value)` та
`normalizeMapPoint(point)`.

## Пов’язані матеріали {#related}

- [Каталог компонентів](./components.md) — решта набору віджетів.
- [Тема](./theme.md) — палітра, яку зчитують ці компоненти.
