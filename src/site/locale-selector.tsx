import React, { useId, useState } from 'react';
import { Button, Menu, MenuItem } from '@omnitron-dev/prism/ui';
import { preventCurrentPageNavigation } from '@omnitron-dev/lumen-ui/layout';
import { CheckIcon, ChevronDownIcon } from '@omnitron-dev/prism/icons';
import { LOCALE_INFO, SITE_STRINGS, SUPPORTED_LOCALES, localePageHref, localeSwitchHref, type SiteLocale } from './i18n.ts';

export interface LocaleSelectorProps {
  locale: SiteLocale;
  currentPath: string;
  disabled?: boolean;
}

export function LocaleSelector({ locale, currentPath, disabled = false }: LocaleSelectorProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const menuId = useId();
  const handleClose = () => setAnchorEl(null);
  const strings = SITE_STRINGS[locale];
  const currentCode = LOCALE_INFO[locale].shortLabel;

  return (
    <>
      <Button
        type="button"
        variant="outlined"
        color="inherit"
        size="small"
        disabled={disabled}
        className="locale-selector-button"
        aria-label={`${strings.localeAria}: ${currentCode}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        endIcon={<ChevronDownIcon fontSize="small" />}
        sx={{
          minWidth: 0,
          px: { xs: 0.75, sm: 1.1 },
          py: 0.35,
          minHeight: '2.25rem',
          fontFamily: 'var(--omni-font-mono)',
          fontSize: '0.75rem',
          borderColor: 'var(--omni-control-border, var(--omni-border))',
          color: 'var(--omni-text-muted)',
        }}
      >
        {currentCode}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: { 'aria-label': strings.localeAria },
          paper: {
            sx: {
              minWidth: 190,
              maxHeight: 'min(420px, 75dvh)',
              bgcolor: 'var(--omni-surface)',
              backgroundImage: 'none',
            },
          },
        }}
      >
        {SUPPORTED_LOCALES.map((loc) => {
          const info = LOCALE_INFO[loc];
          const current = locale === loc;
          const href = localePageHref(currentPath, loc);
          return (
            <MenuItem
              key={loc}
              component="a"
              href={current ? href : localeSwitchHref(href)}
              lang={loc}
              hrefLang={info.hrefLang}
              selected={current}
              aria-current={current ? 'page' : undefined}
              onClick={(event) => {
                if (current) preventCurrentPageNavigation(event, { trailingSlash: 'ignore' });
                handleClose();
              }}
            >
              {info.nativeName} ({info.shortLabel})
              {current && <CheckIcon fontSize="small" sx={{ ml: 'auto' }} />}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
