import React, { Suspense, lazy, useRef, useState } from 'react';
import { Button, IconButton } from '@omnitron-dev/prism/ui';
import { MenuIcon } from '@omnitron-dev/prism/icons';
import { staticPageLinkProps } from '@omnitron-dev/lumen-ui/layout';
import type { DocSidebarItem } from '@omnitron-dev/prism/components/doc-layout';
import {
  LOCALE_INFO,
  SITE_STRINGS,
  SUPPORTED_LOCALES,
  localizeRoute,
  pageHref,
  type SiteLocale,
} from './i18n.ts';

const LazyMobileNavigationDrawer = lazy(() =>
  import('./navigation-drawers.tsx').then((m) => ({ default: m.MobileNavigationDrawer })),
);
const LazySectionNavigationDrawer = lazy(() =>
  import('./navigation-drawers.tsx').then((m) => ({ default: m.SectionNavigationDrawer })),
);

const destinations = [
  ['docs', '/docs/intro'],
  ['titan', '/docs/titan/overview'],
  ['frontend', '/docs/frontend/overview'],
  ['lumen', '/docs/lumen/overview'],
  ['omnitron', '/docs/omnitron/overview'],
  ['reference', '/docs/reference/api-index'],
] as const;

type SectionKey = typeof destinations[number][0];

const labels: Record<SiteLocale, Record<SectionKey, string>> = {
  en: { docs: 'Learn', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operations', reference: 'Reference' },
  ru: { docs: 'Изучение', titan: 'Titan', frontend: 'Фронтенд', lumen: 'Lumen', omnitron: 'Эксплуатация', reference: 'Справочник' },
  uk: { docs: 'Навчання', titan: 'Titan', frontend: 'Фронтенд', lumen: 'Lumen', omnitron: 'Експлуатація', reference: 'Довідник' },
  es: { docs: 'Aprender', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operaciones', reference: 'Referencia' },
  fr: { docs: 'Apprendre', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Opérations', reference: 'Référence' },
  de: { docs: 'Lernen', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Betrieb', reference: 'Referenz' },
  ja: { docs: '学ぶ', titan: 'Titan', frontend: 'フロントエンド', lumen: 'Lumen', omnitron: '運用', reference: 'リファレンス' },
  zh: { docs: '学习', titan: 'Titan', frontend: '前端', lumen: 'Lumen', omnitron: '运维', reference: '参考' },
  'pt-br': { docs: 'Aprender', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operações', reference: 'Referência' },
  ko: { docs: '학습', titan: 'Titan', frontend: '프론트엔드', lumen: 'Lumen', omnitron: '운영', reference: '레퍼런스' },
  'zh-tw': { docs: '學習', titan: 'Titan', frontend: '前端', lumen: 'Lumen', omnitron: '維運', reference: '參考' },
  pl: { docs: 'Nauka', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operacje', reference: 'Dokumentacja' },
  it: { docs: 'Impara', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operazioni', reference: 'Riferimento' },
  tr: { docs: 'Öğren', titan: 'Titan', frontend: 'Ön Yüz', lumen: 'Lumen', omnitron: 'İşletim', reference: 'Başvuru' },
  vi: { docs: 'Học tập', titan: 'Titan', frontend: 'Giao diện', lumen: 'Lumen', omnitron: 'Vận hành', reference: 'Tham chiếu' },
  id: { docs: 'Belajar', titan: 'Titan', frontend: 'Frontend', lumen: 'Lumen', omnitron: 'Operasi', reference: 'Referensi' },
};

export interface NavSection {
  key: SectionKey;
  id: string;
  href: string;
  label: string;
}

const sectionCache = new Map<SiteLocale, readonly NavSection[]>();

export function navigationSections(locale: SiteLocale): readonly NavSection[] {
  let items = sectionCache.get(locale);
  if (!items) {
    items = destinations.map(([key, route]) => ({
      key,
      id: locale === 'en' ? key : `${locale}-${key}`,
      href: localizeRoute(route, locale),
      label: labels[locale][key],
    }));
    sectionCache.set(locale, items);
  }
  return items;
}

export const sections = navigationSections('en');

export type NavigationLocation = {
  currentPath: string;
  sectionId: string | null;
  locale?: SiteLocale;
};

function normalizeNavPath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function currentLocation(href: string, id: string, { currentPath, sectionId }: NavigationLocation) {
  if (normalizeNavPath(href) === normalizeNavPath(currentPath)) return 'page' as const;
  if (id === sectionId) return 'location' as const;
  return undefined;
}

export function MainNavigation(location: NavigationLocation) {
  const locale = location.locale ?? 'en';
  const items = navigationSections(locale);
  const strings = SITE_STRINGS[locale];
  return <nav aria-label={strings.mainNavAria} className="main-navigation">
    {items.map(({ id, label, href }) => <Button key={id} component="a" variant="text" color="inherit" size="small"
      {...staticPageLinkProps(pageHref(href), currentLocation(href, id, location), { trailingSlash: 'ignore', fallback: 'label' })}>{label}</Button>)}
  </nav>;
}

export function StaticLocaleNavigation({
  locale,
  hrefs,
}: {
  locale: SiteLocale;
  hrefs: Record<string, string>;
}) {
  return (
    <nav className="static-locales" aria-label={SITE_STRINGS[locale].localeAria}>
      {SUPPORTED_LOCALES.map((loc) => (
        <a
          key={loc}
          {...staticPageLinkProps(hrefs[loc], locale === loc ? 'page' : undefined, { fallback: 'label' })}
          lang={loc}
          hrefLang={locale === loc ? undefined : LOCALE_INFO[loc].hrefLang}
        >
          {LOCALE_INFO[loc].nativeName}
        </a>
      ))}
    </nav>
  );
}

export function MobileNavigation({ disabled = false, ...location }: NavigationLocation & { disabled?: boolean }) {
  const locale = location.locale ?? 'en';
  const items = navigationSections(locale);
  const strings = SITE_STRINGS[locale];
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return <>
    <IconButton ref={triggerRef} type="button" aria-label={strings.openNav} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => { setMounted(true); setOpen(true); }}><MenuIcon /></IconButton>
    {mounted && (
      <Suspense fallback={null}>
        <LazyMobileNavigationDrawer open={open} onClose={() => setOpen(false)} triggerRef={triggerRef}
          items={items} locale={locale} location={location} />
      </Suspense>
    )}
  </>;
}

export function SectionNavigation({ items, activeId, title, locale = 'en', disabled = false }: {
  items: DocSidebarItem[]; activeId: string; title: string; locale?: SiteLocale; disabled?: boolean;
}) {
  const strings = SITE_STRINGS[locale];
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={triggerRef} type="button" variant="text" startIcon={<MenuIcon />} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => { setMounted(true); setOpen(true); }}>{strings.inThisSection}</Button>
    {mounted && (
      <Suspense fallback={null}>
        <LazySectionNavigationDrawer open={open} onClose={() => setOpen(false)} triggerRef={triggerRef}
          items={items} activeId={activeId} title={title} locale={locale} />
      </Suspense>
    )}
  </>;
}
