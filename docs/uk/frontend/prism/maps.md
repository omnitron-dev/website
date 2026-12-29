---
sidebar_position: 8
id: "uk/frontend/prism/maps"
slug: "/uk/docs/frontend/prism/maps"
title: "Мапи"
description: "Мапи MapLibre на власному хостингу, маркери, засіб вибору точки та шар покриття."
locale: "uk"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Мапи {#maps}

Prism постачає багаторазові компоненти мап, побудовані на основі `react-map-gl/maplibre`. Вони підхоплюють тему Prism і створені для платформи, яка використовує власні тайли — Prism не робить автоматичних запитів до публічних постачальників. Хост-застосунок відповідає за кожен URL, на який посилаються його стилі, шрифти та джерела тайлів.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Джерело тайлів належить вам {#the-tile-source-is-yours}

`<Map>` ніколи не перемикається на сторонній сервіс тайлів. Стиль має надходити з одного з трьох джерел у порядку пріоритету:

1. `styleUrl` приймає URL JSON-стилю або вбудований об'єкт `StyleSpecification`.
2. `styles={{ light, dark }}` надає повні стилі для обох тем Prism.
3. Хост може передати `window.__MAP_STYLE_URL__` під час завантаження.

За відсутності стилю відображається сповіщення з підтримкою локалізації. Індикатор прогресу відстежує завантаження, а попередження повідомляє про помилки джерела.

Імпорт `@omnitron-dev/prism/components/map` не підвантажує `maplibre-gl` або `pmtiles` під час імпорту. Монтування налаштованого `<Map>` динамічно завантажує `maplibre-gl` та `pmtiles` один раз і реєструє `pmtiles://` перед зчитуванням стилю. Посилайтеся на власний архів PMTiles, що роздається через HTTP, із векторного або растрового джерела у стилі. Якщо ви передаєте власний проп `mapLib`, зареєструйте всі необхідні протоколи на цьому рушії до монтування.

## `<Map>` {#map}

| Властивість | Тип | За замовчуванням | Дія |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфігурація хоста, інакше сповіщення | Стиль векторних тайлів |
| `viewport` | `Partial<MapViewport>` | — | Керована камера; використовуйте в парі з `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | увесь світ, масштаб 1 | Початкові значення для некерованого режиму |
| `onViewportChange` | `(next: MapViewport) => void` | — | Кожне перетягування, масштабування та обертання |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клік на полотні мапи |
| `showNavigation` | `boolean` | `true` | Керування масштабом і компасом |
| `showScale` | `boolean` | `true` | Шкала масштабу |
| `showAttribution` | `boolean` | `true` | Блок атрибуції |
| `style` | `CSSProperties` | висота 400 px | **Передавайте `height` сюди** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стилі для конкретної теми |
| `messages` | `Partial<MapMessages>` | англійська | Локалізовані підписи та тексти стану |

Контейнер має висоту 400 px, якщо не вказано інше, і висота задається в `style`, а не окремим пропом.

## `<MapMarker>` {#mapmarker}

Мітка на координаті, стилізована за темою за замовчуванням і повністю замінна.

| Властивість | Тип | Дія |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Позиція |
| `color` | `string` | Колір заливки; за замовчуванням основний колір теми |
| `children` | `ReactNode` | Власний DOM замість стандартної мітки |
| `popup` | `ReactNode` | Вміст спливного вікна, що відкривається по кліку |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | За замовчуванням `bottom`, щоб вістря мітки вказувало точно на координату |
| `interactive` | `boolean` | За замовчуванням `true`. Встановіть `false` для декоративних міток: застосовує `pointer-events: none` та `inert` до контейнера маркера MapLibre, щоб кліки проходили крізь нього, виключає піддерево з порядку табуляції та дерева доступності, закриває будь-яке відкрите спливне вікно і вимикає `onClick` |
| `onClick` | `() => void` | Обробник кліку |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="uk" />

## `<MapPointPicker>` {#mappointpicker}

Керований вибір координат кліком по мапі, перетягуванням маркера або доступною з клавіатури дією «Select map centre». `labels` локалізує кожен підпис засобу вибору. `selectionZoom` (за замовчуванням 10) керує фокусуванням після вибору точки. `readOnly`, `showDetails`, `onClear` і типізований `mapProps` дають змогу адаптувати засіб вибору без копіювання компонента під конкретний застосунок. Довгота циклічно переноситься на антимеридіані; широта перевіряється в діапазоні [-90,90]. Обмеження камери проєкції Меркатора ніколи не змінює збережену географічну координату.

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

**Зворотне геокодування є завданням хост-застосунку.** Засіб вибору приймає `geocodeResult` і `geocodeLoading` та відображає їх; він не знає, до якого бекенду звертатися, і це зроблено навмисно — інакше компонент мав би залежність від RPC-клієнта одного конкретного застосунку.

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` відображає свої точки в єдиному шарі кіл MapLibre. Увімкніть `showLabels`, щоб додати символьний шар для назв. Обидва шари використовують одне й те саме джерело GeoJSON.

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

Палітра за замовчуванням охоплює `active`, `pending`, `expired`, `disabled` та `retired`. Використовуйте `colorByStatus`, щоб додати або перевизначити кольори. `radius` за замовчуванням становить 6 пікселів на будь-якому рівні масштабування.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="uk" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост надає функцію провайдера, зазвичай виклик Netron. Компонент нічого не знає про автентифікацію, облікові дані провайдера чи публічні сервіси. Режим за замовчуванням `mode="submit"` виконує запит лише після явного надсилання форми; `mode="autocomplete"` вмикає пошук із затримкою (debounce), коли провайдер це дозволяє. Нове введення перериває попередній запит, і застарілі відповіді не можуть замінити поточні результати. Ранжування провайдера зберігається; некоректні координати відхиляються.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Кожен результат містить `id`, `label` і `point: { lng, lat }`. Узагальнені типи результатів зберігають метадані провайдера. `labels`, `minLength`, `limit`, `debounceMs` і `disabled` налаштовують елемент керування. Передавайте `searchKey`, щоб розмежовувати очікувані пошукові запити при зміні провайдера або контексту (зміна `searchKey` скасовує активні запити й очищає підказки, зберігаючи чернетку тексту; сама лише зміна посилання на функцію `search` не скасовує і не перезапускає затримку). Використовуйте `inputValue` та `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для керованої чернетки, а `onClearSelection(place)` — для відстеження явного очищення (кнопка очищення або Escape при закритому списку — але ніколи при редагуванні чернетки, закритті списку чи зміні `searchKey`). Автодоповнення призупиняється під час композиції IME і зупиняється при втраті фокусу, очищаючи очікувані підказки, щоб застарілі відповіді не могли з'явитися знову навіть при поверненні до того самого провайдера й тексту запиту. Помилка, порожній результат і завантаження розрізняються між собою. Хост повинен передавати сигнали переривання (abort) до свого транспорту, якщо це підтримується.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="uk" />

## Власні шари MapLibre та допоміжні функції для координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` також повторно експортує `useMap`, `MapSource`, `MapLayer` і `MapPopup` для побудови власних GeoJSON/векторних накладень усередині `<Map>`, а також допоміжні функції для перевірки координат `isMapPoint(value)` і `normalizeMapPoint(point)`.

## Пов'язані розділи {#related}

- [Каталог компонентів](./components.md) — решта набору віджетів.
- [Тема](./theme.md) — палітра, яку зчитують ці компоненти.
