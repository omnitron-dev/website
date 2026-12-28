---
sidebar_position: 8
id: "uk/frontend/prism/maps"
slug: "/uk/docs/frontend/prism/maps"
title: "Мапи"
description: "Автономні мапи MapLibre, маркери, засіб вибору точки та шар покриття."
locale: "uk"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Мапи {#maps}

Prism постачає багаторазові компоненти мап, побудовані на базі `react-map-gl/maplibre`. Вони автоматично підхоплюють тему Prism і створені для платформи з власними тайлами — Prism не виконує жодних автоматичних запитів до публічних провайдерів. Хост відповідає за кожен URL, на який посилаються його стилі, шрифти та джерела тайлів.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Джерело тайлів визначаєте ви {#the-tile-source-is-yours}

`<Map>` ніколи не перемикається на стороннього хмарного провайдера тайлів. Стиль має надходити з одного з трьох джерел у такому порядку пріоритету:

1. `styleUrl` приймає URL-адресу JSON-файлу стилю або вбудований об'єкт `StyleSpecification`.
2. `styles={{ light, dark }}` надає повні стилі для обох тем Prism.
3. Хост може підставити `window.__MAP_STYLE_URL__` під час завантаження.

Якщо стиль відсутній, відображається сповіщення, яке можна локалізувати. Індикатор прогресу відстежує завантаження, а попередження повідомляє про помилки джерела.

Модуль мапи реєструє протокол `pmtiles://` перед створенням екземпляра мапи. Посилайтеся на власний архів PMTiles, що роздається через HTTP, із векторного або растрового джерела у стилі.

## `<Map>` {#map}

| Властивість | Тип | За замовчуванням | Призначення |
| ----------- | --- | ---------------- | ----------- |
| `styleUrl` | `string \| StyleSpecification` | конфігурація хосту, інакше сповіщення | Стиль векторних тайлів |
| `viewport` | `Partial<MapViewport>` | — | Керована камера; використовуйте разом з `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | увесь світ, масштаб 1 | Початкові значення в некерованому режимі |
| `onViewportChange` | `(next: MapViewport) => void` | — | Кожне перетягування, масштабування та обертання |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клік по полотну мапи |
| `showNavigation` | `boolean` | `true` | Елементи керування масштабом і компасом |
| `showScale` | `boolean` | `true` | Лінійка масштабу |
| `showAttribution` | `boolean` | `true` | Блок зазначення авторства |
| `style` | `CSSProperties` | висота 400 px | **Передавайте `height` сюди** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стилі для кожної теми |
| `messages` | `Partial<MapMessages>` | англійська | Локалізований текст підписів і статусів |

Контейнер має висоту 400 px, якщо ви не вказали інше; висота передається через `style`, а не окремою властивістю.

## `<MapMarker>` {#mapmarker}

Позначка за координатами, стилізована за замовчуванням і доступна для повної заміни.

| Властивість | Тип | Призначення |
| ----------- | --- | ----------- |
| `longitude` / `latitude` | `number` | Координати позиції |
| `color` | `string` | Колір заливки; за замовчуванням основний колір теми |
| `children` | `ReactNode` | Власний DOM-елемент замість стандартної позначки |
| `popup` | `ReactNode` | Вміст спливного вікна, що відкривається при натисканні |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | За замовчуванням `bottom`, щоб вістря позначки вказувало точно на координату |
| `onClick` | `() => void` | Обробник натискання |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="uk" />

## `<MapPointPicker>` {#mappointpicker}

Керований вибір координат кліком по мапі, перетягуванням маркера або доступною з клавіатури дією «Обрати центр мапи». Властивість `labels` локалізує кожен підпис елемента вибору. `selectionZoom` (за замовчуванням 10) керує наближенням після вибору точки. `readOnly`, `showDetails`, `onClear` та типізований `mapProps` адаптують компонент без створення окремої копії для конкретного застосунку. Довгота циклічно переноситься на антимеридіані; широта валідується в межах [-90,90]. Обмеження камери проєкції Меркатора ніколи не змінює збережену географічну координату.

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

**Зворотне геокодування — це завдання хост-застосунку.** Компонент вибору точки приймає `geocodeResult` і `geocodeLoading` та відображає їх; він не знає, до якого бекенду звертатися, і це зроблено навмисно — інакше компонент мав би залежність від RPC-клієнта одного конкретного застосунку.

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` відмальовує свої точки в єдиному шарі кіл (`circle`) MapLibre. Увімкніть `showLabels`, щоб додати символьний шар (`symbol`) для назв. Обидва шари використовують одне й те саме джерело GeoJSON.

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

Палітра за замовчуванням охоплює стани `active`, `pending`, `expired`, `disabled` та `retired`. Використовуйте `colorByStatus`, щоб додати або перевизначити кольори. Значення `radius` за замовчуванням становить 6 пікселів на будь-якому рівні масштабування.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="uk" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост передає функцію-провайдера, зазвичай виклик Netron. Компонент нічого не знає про автентифікацію, облікові дані провайдера або публічні сервіси. Режим за замовчуванням `mode="submit"` виконує запит лише після явного надсилання форми; `mode="autocomplete"` вмикає пошук із затримкою (debounce), якщо провайдер це дозволяє. Нове введення скасовує попередній запит, а застарілі відповіді не можуть замінити поточні результати. Ранжування провайдера зберігається; некоректні координати відхиляються.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Кожен результат містить `id`, `label` і `point: { lng, lat }`. Узагальнені типи результатів зберігають метадані провайдера. `labels`, `minLength`, `limit`, `debounceMs` і `disabled` налаштовують елемент керування. Стани помилки, порожнього результату та завантаження розрізняються окремо. Хост має передавати сигнали скасування у свій транспорт, якщо той їх підтримує.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="uk" />

## Власні шари MapLibre та допоміжні функції для координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` також повторно експортує `useMap`, `MapSource`, `MapLayer` і `MapPopup` для побудови власних накладань GeoJSON та векторних шарів усередині `<Map>`, а також допоміжні функції для валідації координат `isMapPoint(value)` і `normalizeMapPoint(point)`.

## Пов'язані розділи {#related}

- [Каталог компонентів](./components.md) — решта набору віджетів.
- [Тема](./theme.md) — палітра, яку використовують ці компоненти.
