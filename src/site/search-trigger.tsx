import { createContext, useContext } from 'react';
import { Button, IconButton, Tooltip } from '@omnitron-dev/prism/ui';
import { SearchIcon } from '@omnitron-dev/prism/icons';
import { SITE_STRINGS, type SiteLocale } from './i18n.ts';
import { SEARCH_DIALOG_LABEL } from './search-locales.ts';

export const OpenSearch = createContext<(() => void) | null>(null);

export function SearchTrigger({ full = false, locale = 'en' }: { full?: boolean; locale?: SiteLocale }) {
  const open = useContext(OpenSearch);
  const strings = SITE_STRINGS[locale];
  const label = SEARCH_DIALOG_LABEL[locale];
  const tooltipTitle = `${label} (/)`;
  return full
    ? <Button type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog">
      {strings.searchButtonFull}
    </Button>
    : <span className="site-search-control">
      <Tooltip title={tooltipTitle} describeChild>
        <Button type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog" variant="outlined"
          color="inherit" aria-label={label} startIcon={<SearchIcon />} className="wide-search">
          {strings.searchShort} <kbd aria-hidden="true">/</kbd>
        </Button>
      </Tooltip>
      <Tooltip title={tooltipTitle} describeChild>
        <IconButton type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog"
          aria-label={label} className="compact-search" data-open-search=""><SearchIcon /></IconButton>
      </Tooltip>
    </span>;
}
