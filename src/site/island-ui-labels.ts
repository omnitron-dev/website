import type { SiteLocale } from './i18n.ts';

export interface ComponentExampleLabels {
  source: string;
  reset: string;
  copy: string;
  copied: string;
  copyFailed: string;
}

export const COMPONENT_EXAMPLE_LABELS: Record<SiteLocale, ComponentExampleLabels> = {
  en: { source: 'Source code', reset: 'Reset example', copy: 'Copy code', copied: 'Code copied', copyFailed: 'Copy failed' },
  ru: { source: 'Исходный код', reset: 'Сбросить пример', copy: 'Копировать код', copied: 'Скопировано', copyFailed: 'Не удалось скопировать' },
  uk: { source: 'Вихідний код', reset: 'Скинути приклад', copy: 'Копіювати код', copied: 'Скопійовано', copyFailed: 'Не вдалося скопіювати' },
  es: { source: 'Código fuente', reset: 'Restablecer ejemplo', copy: 'Copiar código', copied: 'Copiado', copyFailed: 'Error al copiar' },
  fr: { source: 'Code source', reset: 'Réinitialiser l’exemple', copy: 'Copier le code', copied: 'Copié', copyFailed: 'Échec de la copie' },
  de: { source: 'Quellcode', reset: 'Beispiel zurücksetzen', copy: 'Code kopieren', copied: 'Kopiert', copyFailed: 'Kopieren fehlgeschlagen' },
  ja: { source: 'ソースコード', reset: 'サンプルをリセット', copy: 'コードをコピー', copied: 'コピーしました', copyFailed: 'コピーに失敗しました' },
  zh: { source: '源代码', reset: '重置示例', copy: '复制代码', copied: '已复制', copyFailed: '复制失败' },
  'pt-br': { source: 'Código-fonte', reset: 'Redefinir exemplo', copy: 'Copiar código', copied: 'Copiado', copyFailed: 'Falha ao copiar' },
  ko: { source: '소스 코드', reset: '예제 재설정', copy: '코드 복사', copied: '복사됨', copyFailed: '복사 실패' },
  'zh-tw': { source: '原始碼', reset: '重設範例', copy: '複製程式碼', copied: '已複製', copyFailed: '複製失敗' },
  pl: { source: 'Kod źródłowy', reset: 'Resetuj przykład', copy: 'Kopiuj kod', copied: 'Skopiowano', copyFailed: 'Nie udało się skopiować' },
  it: { source: 'Codice sorgente', reset: 'Ripristina esempio', copy: 'Copia codice', copied: 'Copiato', copyFailed: 'Copia non riuscita' },
  tr: { source: 'Kaynak kodu', reset: 'Örneği sıfırla', copy: 'Kodu kopyala', copied: 'Kopyalandı', copyFailed: 'Kopyalama başarısız' },
  vi: { source: 'Mã nguồn', reset: 'Đặt lại ví dụ', copy: 'Sao chép mã', copied: 'Đã sao chép', copyFailed: 'Sao chép thất bại' },
  id: { source: 'Kode sumber', reset: 'Atur ulang contoh', copy: 'Salin kode', copied: 'Disalin', copyFailed: 'Gagal menyalin' },
};

export const DISK_FLOW_EFFECT_LABELS: Record<SiteLocale, { low: string; recovered: string }> = {
  en: { low: 'Disk space is low', recovered: 'Disk space recovered' },
  ru: { low: 'Мало места на диске', recovered: 'Место на диске восстановлено' },
  uk: { low: 'Мало місця на диску', recovered: 'Місце на диску відновлено' },
  es: { low: 'Poco espacio en disco', recovered: 'Espacio en disco recuperado' },
  fr: { low: 'Espace disque faible', recovered: 'Espace disque rétabli' },
  de: { low: 'Wenig Speicherplatz', recovered: 'Speicherplatz wiederhergestellt' },
  ja: { low: 'ディスク容量が不足しています', recovered: 'ディスク容量が回復しました' },
  zh: { low: '磁盘空间不足', recovered: '磁盘空间已恢复' },
  'pt-br': { low: 'Espaço em disco baixo', recovered: 'Espaço em disco recuperado' },
  ko: { low: '디스크 공간 부족', recovered: '디스크 공간 복구됨' },
  'zh-tw': { low: '磁碟空間不足', recovered: '磁碟空間已恢復' },
  pl: { low: 'Mało miejsca na dysku', recovered: 'Odzyskano miejsce na dysku' },
  it: { low: 'Spazio su disco insufficiente', recovered: 'Spazio su disco ripristinato' },
  tr: { low: 'Disk alanı düşük', recovered: 'Disk alanı normale döndü' },
  vi: { low: 'Dung lượng đĩa thấp', recovered: 'Dung lượng đĩa đã phục hồi' },
  id: { low: 'Ruang disk hampir penuh', recovered: 'Ruang disk pulih' },
};

export function localizeDiskEffect(locale: SiteLocale, effect: string | null | undefined, fallback: string): string {
  if (!effect) return fallback;
  const labels = DISK_FLOW_EFFECT_LABELS[locale];
  if (effect === 'Disk space is low') return labels.low;
  if (effect === 'Disk space recovered') return labels.recovered;
  return effect;
}

const SLAVIC_RESULT_FORMS: Partial<Record<SiteLocale, { one: string; few: string; many: string }>> = {
  ru: { one: 'результат', few: 'результата', many: 'результатов' },
  uk: { one: 'результат', few: 'результати', many: 'результатів' },
  pl: { one: 'wynik', few: 'wyniki', many: 'wyników' },
};

export function formatApiResultUnit(locale: SiteLocale, count: number, singular: string, plural: string): string {
  const slavic = SLAVIC_RESULT_FORMS[locale];
  if (slavic) {
    const category = new Intl.PluralRules(locale).select(count);
    if (category === 'one') return slavic.one;
    if (category === 'few') return slavic.few;
    return slavic.many;
  }
  return count === 1 ? singular : plural;
}

export const TABLE_SCROLL_LABEL: Record<SiteLocale, string> = {
  en: 'Scrollable table',
  ru: 'Прокручиваемая таблица',
  uk: 'Таблиця з прокручуванням',
  es: 'Tabla desplazable',
  fr: 'Tableau défilant',
  de: 'Scrollbare Tabelle',
  ja: 'スクロール可能な表',
  zh: '可滚动表格',
  'pt-br': 'Tabela rolável',
  ko: '스크롤 가능한 표',
  'zh-tw': '可捲動表格',
  pl: 'Przewijana tabela',
  it: 'Tabella scorrevole',
  tr: 'Kaydırılabilir tablo',
  vi: 'Bảng có thể cuộn',
  id: 'Tabel dapat digulir',
};
