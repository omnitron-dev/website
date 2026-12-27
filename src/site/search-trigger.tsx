import { createContext, useContext } from 'react';
import { getLumenSearchMessages } from '@omnitron-dev/lumen-ui/search';
import { Button, IconButton } from '@omnitron-dev/prism/ui';
import { Tooltip } from '@omnitron-dev/prism/components';
import { SearchIcon } from '@omnitron-dev/prism/icons';
import { SITE_STRINGS, type SiteLocale } from './i18n.ts';
import { SEARCH_MESSAGE_OVERRIDES } from './search-locales.ts';

export const OpenSearch = createContext<(() => void) | null>(null);

export function SearchTrigger({ full = false, locale = 'en' }: { full?: boolean; locale?: SiteLocale }) {
  const open = useContext(OpenSearch);
  const strings = SITE_STRINGS[locale];
  const label = getLumenSearchMessages(locale, SEARCH_MESSAGE_OVERRIDES[locale]).dialog;
  return full
    ? <Button type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog">
      {strings.searchButtonFull}
    </Button>
    : <Tooltip title={`${label} (/)`}><span className="site-search-control">
      <Button type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog" variant="outlined"
        color="inherit" aria-label={label} startIcon={<SearchIcon />} className="wide-search">
        {strings.searchShort} <kbd aria-hidden="true">/</kbd>
      </Button>
      <IconButton type="button" disabled={!open} onClick={open ?? undefined} aria-haspopup="dialog"
        aria-label={label} className="compact-search" data-open-search=""><SearchIcon /></IconButton>
    </span></Tooltip>;
}
