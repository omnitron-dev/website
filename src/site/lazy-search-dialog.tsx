import React from 'react';
import { LumenSearchDialog, type LumenSearchDialogProps } from '@omnitron-dev/lumen-ui/search';
import { SEARCH_MESSAGE_OVERRIDES } from './search-locales.ts';
import type { SiteLocale } from './i18n.ts';

export interface LazySearchDialogProps extends Omit<LumenSearchDialogProps, 'locale' | 'messages'> {
  locale: SiteLocale;
}

export default function LazySearchDialog({ locale, ...props }: LazySearchDialogProps) {
  return React.createElement(LumenSearchDialog, {
    ...props,
    locale,
    messages: SEARCH_MESSAGE_OVERRIDES[locale],
  });
}
