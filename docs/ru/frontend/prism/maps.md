---
sidebar_position: 8
id: "ru/frontend/prism/maps"
slug: "/ru/docs/frontend/prism/maps"
title: "Карты"
description: "Автономные карты MapLibre, маркеры, выбор точки и слой покрытия."
locale: "ru"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Карты {#maps}

Prism поставляется с переиспользуемыми компонентами карт на базе `react-map-gl/maplibre`. Они автоматически подхватывают тему Prism и разработаны для платформы с собственными тайлами — Prism не отправляет автоматических запросов к публичным провайдерам. Хост-приложение отвечает за каждый URL, на который ссылаются его стили, шрифты и источники тайлов.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Источник тайлов — под вашим контролем {#the-tile-source-is-yours}

Компонент `<Map>` никогда не переключается на внешний хостинг тайлов. Стиль должен поступать из одного из трёх источников в порядке приоритета:

1. `styleUrl` принимает URL JSON-файла стиля или встроенный объект `StyleSpecification`.
2. `styles={{ light, dark }}` задаёт полные стили для обеих тем Prism.
3. Хост-приложение может внедрить `window.__MAP_STYLE_URL__` при запуске.

При отсутствии стиля отображается локализуемое уведомление. Индикатор прогресса отслеживает загрузку, а предупреждение сообщает об ошибках источника.

Точка входа карты регистрирует протокол `pmtiles://` до создания карты. Ссылайтесь на собственный PMTiles-архив, раздаваемый по HTTP, из векторного или растрового источника в стиле.

## `<Map>` {#map}

| Параметр | Тип | По умолчанию | Назначение |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфигурация хоста, затем уведомление | Стиль векторных тайлов |
| `viewport` | `Partial<MapViewport>` | — | Управляемая камера; используется в паре с `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | весь мир, масштаб 1 | Начальные значения в неуправляемом режиме |
| `onViewportChange` | `(next: MapViewport) => void` | — | Вызывается при каждом перетаскивании, масштабировании и повороте |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клик по области карты |
| `showNavigation` | `boolean` | `true` | Элементы масштабирования и компас |
| `showScale` | `boolean` | `true` | Линейка масштаба |
| `showAttribution` | `boolean` | `true` | Элемент атрибуции |
| `style` | `CSSProperties` | высота 400 px | **Передавайте `height` сюда** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стили для конкретных тем |
| `messages` | `Partial<MapMessages>` | английский | Локализованные подписи и тексты статусов |

По умолчанию высота контейнера составляет 400 px, если вы не зададите иное, причём высота передаётся через `style`, а не отдельным свойством.

## `<MapMarker>` {#mapmarker}

Метка по заданным координатам, стилизованная в соответствии с темой по умолчанию и полностью заменяемая.

| Параметр | Тип | Назначение |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Координаты позиции |
| `color` | `string` | Цвет заливки; по умолчанию основной цвет темы |
| `children` | `ReactNode` | Пользовательский DOM вместо стандартной метки |
| `popup` | `ReactNode` | Содержимое всплывающего окна, открывается по клику |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | По умолчанию `bottom`, чтобы остриё метки указывало на координату |
| `onClick` | `() => void` | Обработчик клика |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ru" />

## `<MapPointPicker>` {#mappointpicker}

Управляемый выбор координат кликом по карте, перетаскиванием маркера или доступным с клавиатуры действием «Select map centre» (выбрать центр карты). Свойство `labels` локализует все подписи компонента выбора. `selectionZoom` (по умолчанию 10) управляет масштабом фокусировки после выбора точки. Параметры `readOnly`, `showDetails`, `onClear` и типизированное свойство `mapProps` позволяют адаптировать компонент без создания отдельной копии под приложение. Долгота переносится на антимеридиане, а широта проверяется в диапазоне [-90,90]. Ограничение камеры проекции Меркатора никогда не изменяет сохранённую географическую координату.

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

**Обратное геокодирование — задача хост-приложения.** Компонент выбора принимает `geocodeResult` и `geocodeLoading` и отображает их; он не знает, к какому бэкенду обращаться, и это сделано намеренно — иначе компонент зависел бы от RPC-клиента конкретного приложения.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` отрисовывает точки в одном слое окружностей MapLibre. Включите `showLabels`, чтобы добавить символьный слой для названий. Оба слоя используют один и тот же источник GeoJSON.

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

Палитра по умолчанию охватывает статусы `active`, `pending`, `expired`, `disabled` и `retired`. Используйте `colorByStatus`, чтобы добавить или переопределить цвета. Параметр `radius` по умолчанию равен 6 пикселям на любом масштабе.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ru" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост-приложение передаёт функцию-провайдер, как правило вызов Netron. Компонент ничего не знает об аутентификации, учётных данных провайдера или публичных сервисах. Режим по умолчанию `mode="submit"` выполняет запрос только после явной отправки; режим `mode="autocomplete"` включает поиск с задержкой (debounce), если провайдер это допускает. Новый ввод отменяет предыдущий запрос, а устаревшие ответы не могут заменить текущие результаты. Порядок ранжирования провайдера сохраняется; некорректные координаты отбрасываются.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Каждый результат содержит `id`, `label` и `point: { lng, lat }`. Обобщённые типы результатов сохраняют метаданные провайдера. Параметры `labels`, `minLength`, `limit`, `debounceMs` и `disabled` настраивают элемент управления. Ошибка, пустой результат и состояние загрузки чётко разделены. Хост-приложению следует пробрасывать отмену запроса на уровень своего транспорта, если он это поддерживает.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ru" />

## Связанные разделы {#related}

- [Каталог компонентов](./components.md) — остальные компоненты набора виджетов.
- [Тема](./theme.md) — палитра, которую используют эти компоненты.
