import React, { useRef, useState } from 'react';
import { Button, Divider, IconButton, List, ListItemButton, ListItemText, ListSubheader } from '@omnitron-dev/prism/ui';
import { MenuIcon } from '@omnitron-dev/prism/icons';
import { Drawer } from '@omnitron-dev/prism/components';
import { staticPageLinkProps } from '@omnitron-dev/lumen-ui/layout';
import { DocSidebar, preventCurrentPageNavigation, type DocSidebarItem } from '@omnitron-dev/prism/components/doc-layout';
import {
  LOCALE_INFO,
  SITE_STRINGS,
  SUPPORTED_LOCALES,
  localePageHref,
  localeSwitchHref,
  localizeRoute,
  pageHref,
  type SiteLocale,
} from './i18n.ts';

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
  const triggerRef = useRef<HTMLButtonElement>(null);
  return <>
    <IconButton ref={triggerRef} type="button" aria-label={strings.openNav} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => setOpen(true)}><MenuIcon /></IconButton>
    <Drawer open={open} onClose={() => setOpen(false)} title={strings.mobileNavTitle}
      closeLabel={strings.closeNav} returnFocusRef={triggerRef}
      width="min(320px, 100vw)" PaperProps={{ role: 'dialog', 'aria-label': strings.mobileNavTitle, 'aria-modal': true }}>
      <nav aria-label={strings.mobileNavAria}><List disablePadding>
        {items.map(({ id, label, href }) => {
          const current = currentLocation(href, id, location);
          return <ListItemButton key={id} component="a" href={pageHref(href)} selected={Boolean(current)} aria-current={current}
            onClick={event => { if (preventCurrentPageNavigation(event, { trailingSlash: 'ignore' })) setOpen(false); }}>
            <ListItemText primary={label} />
          </ListItemButton>;
        })}
        <Divider sx={{ my: 1 }} />
        <ListSubheader component="div" sx={{ bgcolor: 'transparent', lineHeight: '2rem' }}>{strings.localeAria}</ListSubheader>
        {SUPPORTED_LOCALES.filter((loc) => loc !== locale).map((loc) => {
          const info = LOCALE_INFO[loc];
          return <ListItemButton key={loc} component="a" lang={loc} hrefLang={info.hrefLang}
            href={localeSwitchHref(localePageHref(location.currentPath, loc))}>
            <ListItemText primary={`${info.nativeName} (${info.shortLabel})`} />
          </ListItemButton>;
        })}
      </List></nav>
    </Drawer>
  </>;
}

export function SectionNavigation({ items, activeId, title, locale = 'en', disabled = false }: {
  items: DocSidebarItem[]; activeId: string; title: string; locale?: SiteLocale; disabled?: boolean;
}) {
  const strings = SITE_STRINGS[locale];
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={triggerRef} type="button" variant="text" startIcon={<MenuIcon />} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => setOpen(true)}>{strings.inThisSection}</Button>
    <Drawer open={open} onClose={() => setOpen(false)} title={title}
      closeLabel={strings.closeNav} returnFocusRef={triggerRef}
      anchor="left" width="min(360px, 100vw)"
      PaperProps={{ role: 'dialog', 'aria-label': strings.docSectionsAria, 'aria-modal': true }}>
      <nav aria-label={strings.mobileDocNavAria}><DocSidebar items={items} activeId={activeId} onCurrentPageClick={() => setOpen(false)} /></nav>
    </Drawer>
  </>;
}
