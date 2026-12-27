---
sidebar_position: 8
id: "uk/frontend/prism/maps"
slug: "/uk/docs/frontend/prism/maps"
title: "Карти"
description: "Самостійно розгорнуті карти MapLibre, маркери, засіб вибору точок і шар покриття."
locale: "uk"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Карти {#maps}

Prism постачає багаторазові компоненти карт, побудовані на основі `react-map-gl/maplibre`. Вони підхоплюють тему Prism і розроблені для платформи, яка використовує власні тайли — Prism не виконує жодних автоматичних запитів до публічних провайдерів. Хост відповідає за кожну URL-адресу, на яку посилаються його стилі, шрифти та джерела тайлів.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Джерело тайлів належить вам {#the-tile-source-is-yours}

`<Map>` ніколи не перемикається на зовнішній сервіс тайлів. Стиль має надходити з одного з трьох джерел у такому порядку пріоритетності:

1. `styleUrl` приймає URL-адресу JSON-стилю або вбудовану специфікацію `StyleSpecification`.
2. `styles={{ light, dark }}` надає повні стилі для обох тем Prism.
3. Хост може підставити `window.__MAP_STYLE_URL__` під час завантаження.

За відсутності стилю відображається попередження з підтримкою локалізації. Індикатор перебігу відстежує завантаження, а сповіщення повідомляє про помилки джерела.

Точка входу карти реєструє протокол `pmtiles://` перед створенням карти. Посилайтеся на власний архів PMTiles, що роздається через HTTP, з векторного або растрового джерела у стилі.

## `<Map>` {#map}

| Властивість | Тип | За замовчуванням | Дія |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфігурація хоста, потім попередження | Стиль векторних тайлів |
| `viewport` | `Partial<MapViewport>` | — | Керована камера; використовуйте в парі з `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | увесь світ, масштаб 1 | Початкові значення, якщо компонент некерований |
| `onViewportChange` | `(next: MapViewport) => void` | — | Кожне перетягування, масштабування та обертання |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клік на полотні |
| `showNavigation` | `boolean` | `true` | Елемент керування масштабом і компасом |
| `showScale` | `boolean` | `true` | Індикатор масштабу |
| `showAttribution` | `boolean` | `true` | Позначка авторства |
| `style` | `CSSProperties` | висота 400 px | **Передавайте `height` сюди** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стилі для конкретних тем |
| `messages` | `Partial<MapMessages>` | англійська | Локалізовані підписи та тексти станів |

Контейнер має висоту 400 px, якщо ви не вказали інше, і висота задається через `style`, а не окремою властивістю.

## `<MapMarker>` {#mapmarker}

Мітка за координатами, що за замовчуванням використовує тему та може бути повністю замінена.

| Властивість | Тип | Дія |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Позиція |
| `color` | `string` | Колір заливки; за замовчуванням основний колір теми |
| `children` | `ReactNode` | Власний DOM замість стандартної мітки |
| `popup` | `ReactNode` | Вміст спливного вікна, що відкривається при кліку |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | За замовчуванням `bottom`, щоб вістря мітки вказувало на координату |
| `onClick` | `() => void` | Обробник кліку |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="uk" />

## `<MapPointPicker>` {#mappointpicker}

Керований вибір координат за кліком на карті, перетягуванням маркера або доступною з клавіатури дією «Select map centre». `labels` локалізує кожен підпис засобу вибору. `selectionZoom` (за замовчуванням 10) керує фокусуванням після вибору точки. `readOnly`, `showDetails`, `onClear` та типізований `mapProps` адаптують компонент без створення копії під конкретний застосунок. Довгота циклічно переноситься на антимеридіані; широта валідується в межах [-90,90]. Обмеження камери проєкції Меркатора ніколи не змінює збережену географічну координату.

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

**Зворотне геокодування — завдання хост-застосунку.** Засіб вибору приймає `geocodeResult` та `geocodeLoading` і відображає їх; він не знає, до якого бекенду звертатися, і це зроблено навмисно — інакше компонент мав би залежність від RPC-клієнта конкретного застосунку.

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` відмальовує свої точки в єдиному шарі кіл MapLibre. Увімкніть `showLabels`, щоб додати символьний шар для назв. Обидва шари використовують те саме джерело GeoJSON.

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

Палітра за замовчуванням охоплює `active`, `pending`, `expired`, `disabled` і `retired`. Використовуйте `colorByStatus`, щоб додати або перевизначити кольори. `radius` за замовчуванням дорівнює 6 пікселям на будь-якому рівні масштабу.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="uk" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост передає функцію провайдера, зазвичай виклик Netron. Компонент нічого не знає про автентифікацію, облікові дані провайдера чи публічні сервіси. Значення за замовчуванням `mode="submit"` виконує запит лише після явного надсилання форми; `mode="autocomplete"` вмикає пошук із затримкою (debounce), коли провайдер це дозволяє. Нове введення скасовує попередній запит, і застарілі відповіді не можуть замінити поточні результати. Порядок ранжування провайдера зберігається; некоректні координати відхиляються.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Кожен результат містить `id`, `label` і `point: { lng, lat }`. Узагальнені типи результатів зберігають метадані провайдера. `labels`, `minLength`, `limit`, `debounceMs` і `disabled` налаштовують елемент керування. Помилка, порожній результат і завантаження розрізняються. Хост повинен передавати сигнали скасування у свій транспорт, якщо це підтримується.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="uk" />

## Пов'язані розділи {#related}

- [Каталог компонентів](./components.md) — решта набору віджетів.
- [Тема](./theme.md) — палітра, яку зчитують ці компоненти.
