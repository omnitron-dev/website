import React from 'react';
import { Divider, List, ListItemButton, ListItemText, ListSubheader } from '@omnitron-dev/prism/ui';
import { Drawer } from '@omnitron-dev/prism/components';
import { DocSidebar, preventCurrentPageNavigation, type DocSidebarItem } from '@omnitron-dev/prism/components/doc-layout';
import {
  LOCALE_INFO,
  SITE_STRINGS,
  SUPPORTED_LOCALES,
  localePageHref,
  localeSwitchHref,
  pageHref,
  type SiteLocale,
} from './i18n.ts';
import type { NavSection, NavigationLocation } from './navigation.tsx';

function normalizeNavPath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function currentLocation(href: string, id: string, { currentPath, sectionId }: NavigationLocation) {
  if (normalizeNavPath(href) === normalizeNavPath(currentPath)) return 'page' as const;
  if (id === sectionId) return 'location' as const;
  return undefined;
}

export function MobileNavigationDrawer({
  open,
  onClose,
  triggerRef,
  items,
  locale,
  location,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  items: readonly NavSection[];
  locale: SiteLocale;
  location: NavigationLocation;
}) {
  const strings = SITE_STRINGS[locale];
  return (
    <Drawer open={open} onClose={onClose} title={strings.mobileNavTitle}
      closeLabel={strings.closeNav} returnFocusRef={triggerRef}
      width="min(320px, 100vw)" PaperProps={{ role: 'dialog', 'aria-label': strings.mobileNavTitle, 'aria-modal': true }}>
      <nav aria-label={strings.mobileNavAria}><List disablePadding>
        {items.map(({ id, label, href }) => {
          const current = currentLocation(href, id, location);
          return <ListItemButton key={id} component="a" href={pageHref(href)} selected={Boolean(current)} aria-current={current}
            onClick={event => { if (preventCurrentPageNavigation(event, { trailingSlash: 'ignore' })) onClose(); }}>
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
  );
}

export function SectionNavigationDrawer({
  open,
  onClose,
  triggerRef,
  items,
  activeId,
  title,
  locale,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  items: DocSidebarItem[];
  activeId: string;
  title: string;
  locale: SiteLocale;
}) {
  const strings = SITE_STRINGS[locale];
  return (
    <Drawer open={open} onClose={onClose} title={title}
      closeLabel={strings.closeNav} returnFocusRef={triggerRef}
      anchor="left" width="min(360px, 100vw)"
      PaperProps={{ role: 'dialog', 'aria-label': strings.docSectionsAria, 'aria-modal': true }}>
      <nav aria-label={strings.mobileDocNavAria}><DocSidebar items={items} activeId={activeId} onCurrentPageClick={onClose} /></nav>
    </Drawer>
  );
}
