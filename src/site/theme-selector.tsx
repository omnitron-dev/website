import React, { useId, useState } from 'react';
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem } from '@omnitron-dev/prism/ui';
import { usePrismContext } from '@omnitron-dev/prism/core';
import type { ThemeMode } from '@omnitron-dev/prism/theme';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';
import { SITE_STRINGS, type SiteLocale } from './i18n.ts';

export function ThemeSelector({ locale = 'en' }: { locale?: SiteLocale }) {
  const { settings, setMode } = usePrismContext();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const menuId = useId();
  const handleClose = () => setAnchorEl(null);
  const strings = SITE_STRINGS[locale];
  const modes: ThemeMode[] = ['light', 'dark', 'system'];
  const label = (mode: ThemeMode) =>
    mode === 'light' ? strings.themeLight : mode === 'dark' ? strings.themeDark : strings.themeSystem;
  return <>
    <IconButton type="button" aria-label={`${strings.themeLabel}: ${label(settings.mode)}`}
      title={`${strings.themeLabel}: ${label(settings.mode)}`} aria-haspopup="menu" aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      onClick={(event) => setAnchorEl(event.currentTarget)}>
      <ThemeModeIcon mode={settings.mode} data-theme-icon={settings.mode} />
    </IconButton>
    <Menu
      id={menuId}
      variant="menu"
      anchorEl={anchorEl}
      open={open}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        list: { 'aria-label': strings.themeLabel },
        paper: {
          sx: {
            minWidth: 190,
            bgcolor: 'var(--omni-surface)',
            backgroundImage: 'none',
          },
        },
      }}
    >
      {modes.map((mode) => (
        <MenuItem
          key={mode}
          selected={settings.mode === mode}
          onClick={() => {
            setMode(mode);
            handleClose();
          }}
        >
          <ListItemIcon><ThemeModeIcon mode={mode} /></ListItemIcon>
          <ListItemText primary={label(mode) + (settings.mode === mode ? ` · ${strings.themeCurrent}` : '')} />
        </MenuItem>
      ))}
    </Menu>
  </>;
}

export function ThemeSelectorPlaceholder({ locale = 'en' }: { locale?: SiteLocale }) {
  const strings = SITE_STRINGS[locale];
  return <IconButton disabled aria-label={strings.themeChoose} title={strings.themeChoose}>
    <ThemeModeIcon mode="system" />
  </IconButton>;
}
