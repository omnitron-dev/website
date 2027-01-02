import React from 'react';
import { MermaidDiagram, type MermaidDiagramProps } from '@omnitron-dev/lumen-ui';
import { resolveLocale, type SiteLocale } from './i18n.ts';

type DiagramMessages = NonNullable<MermaidDiagramProps['messages']>;

const DIAGRAM_MESSAGE_OVERRIDES: Partial<Record<SiteLocale, DiagramMessages>> = {
  'pt-br': {
    diagram: 'Diagrama',
    source: 'Código-fonte do diagrama',
    loading: 'Carregando diagrama…',
    unavailable: 'Não foi possível renderizar o diagrama',
    fit: 'Ajustar diagrama',
    readable: 'Tamanho legível',
  },
  ko: {
    diagram: '다이어그램',
    source: '다이어그램 소스',
    loading: '다이어그램 불러오는 중…',
    unavailable: '다이어그램을 렌더링할 수 없습니다',
    fit: '화면에 맞추기',
    readable: '읽기 좋은 크기',
  },
  'zh-tw': {
    diagram: '圖表',
    source: '圖表原始碼',
    loading: '正在載入圖表…',
    unavailable: '無法轉譯圖表',
    fit: '符合視窗大小',
    readable: '適合閱讀大小',
  },
  pl: {
    diagram: 'Diagram',
    source: 'Źródło diagramu',
    loading: 'Wczytywanie diagramu…',
    unavailable: 'Nie można wyrenderować diagramu',
    fit: 'Dopasuj diagram',
    readable: 'Czytelny rozmiar',
  },
  it: {
    diagram: 'Diagramma',
    source: 'Sorgente del diagramma',
    loading: 'Caricamento diagramma…',
    unavailable: 'Impossibile visualizzare il diagramma',
    fit: 'Adatta diagramma',
    readable: 'Dimensione leggibile',
  },
  tr: {
    diagram: 'Diyagram',
    source: 'Diyagram kaynağı',
    loading: 'Diyagram yükleniyor…',
    unavailable: 'Diyagram oluşturulamadı',
    fit: 'Diyagramı sığdır',
    readable: 'Okunabilir boyut',
  },
  vi: {
    diagram: 'Sơ đồ',
    source: 'Mã nguồn sơ đồ',
    loading: 'Đang tải sơ đồ…',
    unavailable: 'Không thể hiển thị sơ đồ',
    fit: 'Vừa khung nhìn',
    readable: 'Kích thước dễ đọc',
  },
  id: {
    diagram: 'Diagram',
    source: 'Sumber diagram',
    loading: 'Memuat diagram…',
    unavailable: 'Diagram tidak dapat dirender',
    fit: 'Sesuaikan diagram',
    readable: 'Ukuran mudah dibaca',
  },
};

export default function LocalizedMermaidDiagram({ locale: rawLocale, messages, ...props }: MermaidDiagramProps) {
  const docLang = typeof document !== 'undefined' ? document.documentElement.lang : undefined;
  const locale = resolveLocale(rawLocale ?? docLang);
  const localized = DIAGRAM_MESSAGE_OVERRIDES[locale];
  return React.createElement(MermaidDiagram, {
    ...props,
    locale,
    messages: localized ? { ...localized, ...messages } : messages,
  });
}
