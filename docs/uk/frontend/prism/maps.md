---
sidebar_position: 8
id: "uk/frontend/prism/maps"
slug: "/uk/docs/frontend/prism/maps"
title: "Мапи"
description: "Мапи MapLibre на власному хостингу, маркери, засіб вибору точки та шар покриття."
locale: "uk"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Мапи {#maps}

Prism постачає багаторазові компоненти мап, побудовані на основі `react-map-gl/maplibre`. Вони підхоплюють тему Prism і розроблені для платформи, яка використовує власні тайли — Prism не робить жодних автоматичних запитів до публічних провайдерів. Хост-застосунок відповідає за кожен URL, на який посилаються його стилі, шрифти та джерела тайлів.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Джерело тайлів належить вам {#the-tile-source-is-yours}

`<Map>` ніколи не перемикається на стороннього провайдера тайлів за замовчуванням. Стиль має надходити з одного з трьох джерел у порядку пріоритету:

1. `styleUrl` приймає URL-адресу JSON-файлу стилю або вбудований об'єкт `StyleSpecification`.
2. `styles={{ light, dark }}` передає повні стилі для обох тем Prism.
3. Хост може вбудувати `window.__MAP_STYLE_URL__` під час завантаження.

За відсутності стилю відображається попередження з підтримкою локалізації. Індикатор прогресу відстежує завантаження, а сповіщення повідомляє про помилки джерела.

Імпорт `@omnitron-dev/prism/components/map` не підтягує `maplibre-gl` чи `pmtiles` під час імпорту. Монтування налаштованого `<Map>` динамічно завантажує `maplibre-gl` та `pmtiles` один раз і реєструє протокол `pmtiles://` перед читанням стилю. Посилайтеся на власний архів PMTiles, що роздається через HTTP, із векторного або растрового джерела у стилі. Якщо ви передаєте власний проп `mapLib`, зареєструйте всі потрібні протоколи в цьому рушії до монтування.

## `<Map>` {#map}

| Проп | Тип | За замовчуванням | Дія |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфігурація хоста, потім попередження | Стиль векторних тайлів |
| `viewport` | `Partial<MapViewport>` | — | Керована камера; використовуйте в парі з `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | світ, масштаб 1 | Значення за замовчуванням у некерованому режимі |
| `onViewportChange` | `(next: MapViewport) => void` | — | Кожне перетягування, масштабування та обертання |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клік на полотні мапи |
| `showNavigation` | `boolean` | `true` | Елементи масштабування та компас |
| `showScale` | `boolean` | `true` | Лінійка масштабу |
| `showAttribution` | `boolean` | `true` | Блок атрибуції |
| `style` | `CSSProperties` | висота 400 px | **Передавайте `height` сюди** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стилі для окремих тем |
| `messages` | `Partial<MapMessages>` | Англійська | Локалізовані підписи та тексти станів |

За замовчуванням висота контейнера становить 400 px, і задавати висоту потрібно через `style`, а не окремим пропом.

## `<MapMarker>` {#mapmarker}

Мітка за координатою, стилізована відповідно до теми за замовчуванням і повністю замінна.

| Проп | Тип | Дія |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Позиція |
| `color` | `string` | Колір заливки; за замовчуванням основний колір теми |
| `children` | `ReactNode` | Власний DOM замість стандартної мітки |
| `popup` | `ReactNode` | Вміст спливного вікна, що відкривається при кліку |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | За замовчуванням `bottom`, щоб вістря мітки вказувало точно на координату |
| `interactive` | `boolean` | За замовчуванням `true`. Встановіть `false` для декоративних підписів: застосовує `pointer-events: none` та `inert` до хоста маркера MapLibre, щоб кліки проходили крізь нього, вилучає піддерево з порядку навігації клавішею Tab і дерева доступності, закриває будь-яке відкрите спливне вікно та вимикає `onClick` |
| `onClick` | `() => void` | Обробник кліку |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="uk" />

## `<MapPointPicker>` {#mappointpicker}

Керований вибір координат кліком по мапі, перетягуванням маркера або через доступну з клавіатури дію «Вибрати центр мапи». Проп `labels` локалізує кожен підпис засобу вибору. `selectionZoom` (за замовчуванням 10) керує фокусуванням після вибору точки. `readOnly`, `showDetails`, `onClear` та типізований `mapProps` адаптують засіб вибору без потреби створювати копію під конкретний застосунок. Довгота циклічно переноситься на антимеридіані; широта валідується в межах [-90,90]. Обмеження камери проєкції Меркатора ніколи не змінює збережену географічну координату. У проєкціях `globe` та `vertical-perspective` кліки або перетягування маркера за межі видимої земної кулі (у небо) відхиляються — некоректні перетягування зберігають зміщення захоплення й повертають попереднє значення `value` (за допомогою `map.isPointOnSurface`, коли доступно, або перевірок перепроєктування у CSS-пікселях).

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

**Зворотне геокодування — завдання хост-застосунку.** Засіб вибору приймає `geocodeResult` та `geocodeLoading` і відображає їх; він не знає, до якого бекенду звертатися, і це зроблено навмисно — інакше компонент мав би залежність від RPC-клієнта одного застосунку.

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` малює свої точки в одному шарі кіл MapLibre. Увімкніть `showLabels`, щоб додати символьний шар для назв. Обидва шари використовують одне й те саме джерело GeoJSON.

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

Палітра за замовчуванням охоплює стани `active`, `pending`, `expired`, `disabled` і `retired`. Використовуйте `colorByStatus`, щоб додати або перевизначити кольори. `radius` за замовчуванням становить 6 пікселів на будь-якому рівні масштабу.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="uk" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост передає функцію провайдера, зазвичай виклик Netron. Компонент нічого не знає про автентифікацію, облікові дані провайдера чи публічні сервіси. Режим за замовчуванням `mode="submit"` виконує запит лише після явного надсилання; `mode="autocomplete"` вмикає пошук із затримкою (debounce), коли провайдер це дозволяє. Нове введення скасовує попередній запит, а застарілі відповіді не можуть замінити поточні результати. Ранжування провайдера зберігається; некоректні координати відхиляються.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Кожен результат містить `id`, `label` та `point: { lng, lat }`. Узагальнені типи результатів зберігають метадані провайдера. `labels`, `minLength`, `limit`, `debounceMs` і `disabled` налаштовують елемент керування. Передавайте `searchKey`, щоб обмежувати незавершені пошукові запити в межах змін провайдера або контексту (зміна `searchKey` скасовує активні запити й очищує підказки, зберігаючи текст чернетки; саме лише нове посилання на функцію `search` не скасовує й не перезапускає затримку debounce). Використовуйте `inputValue` та `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для керованої чернетки, а `onClearSelection(place)` — для відстеження явного очищення (кнопка очищення або клавіша Escape при закритому списку — ніколи при редагуванні чернетки, закритті списку чи зміні `searchKey`). Автодоповнення призупиняється під час композиції IME і зупиняється при втраті фокуса, очищуючи очікувані підказки, щоб застарілі відповіді не могли з'явитися знову навіть при поверненні до того самого провайдера й тексту запиту. Помилка, порожній результат і стан завантаження розрізняються. Хост має передавати скасування запитів до свого транспорту, якщо це підтримується.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="uk" />

## Розміщення підписів на мапі (`placeMapLabels` і `placeMapLabelsOnMap`) {#map-label-placement}

Щоб розміщувати впорядковані за пріоритетом підписи на мапі в CSS-пікселях без накладання один на одного або на елементи керування MapLibre, імпортуйте `placeMapLabels` і `placeMapLabelsOnMap` (а також `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) з `@omnitron-dev/prism/components/map` (або `@omnitron-dev/prism/components`):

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

## Власні шари MapLibre та допоміжні функції координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` також повторно експортує `useMap`, `MapSource`, `MapLayer` і `MapPopup` для створення власних GeoJSON/векторних накладань усередині `<Map>`, поряд із допоміжними функціями валідації координат `isMapPoint(value)` та `normalizeMapPoint(lng, lat)`.

## Пов'язані розділи {#related}

- [Каталог компонентів](./components.md) — решта набору віджетів.
- [Тема](./theme.md) — палітра, яку зчитують ці компоненти.
