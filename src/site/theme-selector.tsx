import React from 'react';
import { IconButton } from '@omnitron-dev/prism/ui';
import { Menu, useMenu } from '@omnitron-dev/prism/components';
import { usePrismContext } from '@omnitron-dev/prism/core';
import type { ThemeMode } from '@omnitron-dev/prism/theme';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';
import { SITE_STRINGS, type SiteLocale } from './i18n.ts';

export function ThemeSelector({ locale = 'en' }: { locale?: SiteLocale }) {
  const { settings, setMode } = usePrismContext();
  const { open, handleOpen, menuProps } = useMenu();
  const strings = SITE_STRINGS[locale];
  const modes: ThemeMode[] = ['light', 'dark', 'system'];
  const label = (mode: ThemeMode) =>
    mode === 'light' ? strings.themeLight : mode === 'dark' ? strings.themeDark : strings.themeSystem;
  return <>
    <IconButton aria-label={`${strings.themeLabel}: ${label(settings.mode)}`}
      title={`${strings.themeLabel}: ${label(settings.mode)}`} aria-haspopup="menu" aria-expanded={open} onClick={handleOpen}>
      <ThemeModeIcon mode={settings.mode} data-theme-icon={settings.mode} />
    </IconButton>
    <Menu {...menuProps} aria-label={strings.themeLabel} minWidth={190} items={modes.map(mode => ({ key: mode,
      label: label(mode) + (settings.mode === mode ? ` · ${strings.themeCurrent}` : ''),
      icon: <ThemeModeIcon mode={mode} />, onClick: () => setMode(mode),
    }))} />
  </>;
}

export function ThemeSelectorPlaceholder({ locale = 'en' }: { locale?: SiteLocale }) {
  const strings = SITE_STRINGS[locale];
  return <IconButton disabled aria-label={strings.themeChoose} title={strings.themeChoose}>
    <ThemeModeIcon mode="system" />
  </IconButton>;
}
