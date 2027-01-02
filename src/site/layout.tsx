import React from 'react';
import manifest from '../../package.json' with { type: 'json' };
import { renderCodeBlockHtml } from '@omnitron-dev/lumen-ast';
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import { Link } from '@omnitron-dev/prism/ui';
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { DocSidebar, useDocSidebarPrepaint, type DocSidebarItem } from '@omnitron-dev/prism/components/doc-layout';
import { OmnitronBrand, omnitronTheme } from '@omnitron-dev/prism/identity';
import { staticPageLinkProps } from '@omnitron-dev/lumen-ui/layout';
import { DocLayout, DocSectionNav, DocPagination } from '@omnitron-dev/lumen-ui/layout';
import type { LumenPageLayoutProps, LumenSidebarItem } from '@omnitron-dev/lumen';
import { PortalIslandHost } from '@omnitron-dev/lumen-ui/runtime';
import { highlightedVersions, versionLiterals } from './version-literals.tsx';
import { TABLE_SCROLL_LABEL } from './island-ui-labels.ts';
import { documentNavigation } from './document-navigation.ts';
import { SearchTrigger } from './search-trigger.tsx';
import { Home, serviceExample, clientExample } from './home.tsx';
import { ThemeSelectorPlaceholder } from './theme-selector.tsx';
import { LocaleSelector } from './locale-selector.tsx';
import { MainNavigation, MobileNavigation, SectionNavigation, StaticLocaleNavigation, navigationSections } from './navigation.tsx';
import { alternateRoutes, corpusIndex } from './translations.ts';
import {
  DOCUMENT_STRINGS,
  LOCALE_INFO,
  SITE_STRINGS,
  SUPPORTED_LOCALES,
  localeFromRoute,
  localizeRoute,
  pageHref,
  resolveLocale,
  type SiteLocale,
} from './i18n.ts';

interface FooterGroup {
  id: string;
  title: string;
  links: readonly { label: string; href: string }[];
}

const FOOTER_LABELS_BY_LOCALE: Record<
  SiteLocale,
  {
    groups: [string, string, string];
    build: [string, string, string, string];
    operate: [string, string, string];
    project: [string, string, string, string];
  }
> = {
  en: {
    groups: ['Build', 'Operate', 'Project'],
    build: ['Package registry', 'Quickstart', 'Application tutorial', 'Public APIs'],
    operate: ['Node and fleet architecture', 'Production readiness', 'CLI reference'],
    project: ['Privacy and ownership', 'Release notes', 'Contributing', 'Source on GitHub ↗'],
  },
  ru: {
    groups: ['Разработка', 'Эксплуатация', 'Проект'],
    build: ['Реестр пакетов', 'Быстрый старт', 'Учебное приложение', 'Публичные API'],
    operate: ['Архитектура узлов и флота', 'Готовность к продакшену', 'Справочник CLI'],
    project: ['Приватность и контроль', 'Заметки о релизах', 'Участие в разработке', 'Исходники на GitHub ↗'],
  },
  uk: {
    groups: ['Розробка', 'Експлуатація', 'Проєкт'],
    build: ['Реєстр пакетів', 'Швидкий старт', 'Навчальний застосунок', 'Публічні API'],
    operate: ['Архітектура вузлів і флоту', 'Готовність до продакшену', 'Довідник CLI'],
    project: ['Приватність і контроль', 'Примітки до релізів', 'Участь у розробці', 'Вихідний код на GitHub ↗'],
  },
  es: {
    groups: ['Construir', 'Operar', 'Proyecto'],
    build: ['Registro de paquetes', 'Inicio rápido', 'Tutorial de aplicación', 'APIs públicas'],
    operate: ['Arquitectura de nodos y flota', 'Preparación para producción', 'Referencia CLI'],
    project: ['Privacidad y propiedad', 'Notas de versión', 'Contribuir', 'Código en GitHub ↗'],
  },
  fr: {
    groups: ['Construire', 'Exploiter', 'Projet'],
    build: ['Registre de paquets', 'Démarrage rapide', 'Tutoriel d’application', 'APIs publiques'],
    operate: ['Architecture nœuds et flotte', 'Prêt pour la production', 'Référence CLI'],
    project: ['Confidentialité et maîtrise', 'Notes de version', 'Contribuer', 'Code sur GitHub ↗'],
  },
  de: {
    groups: ['Entwickeln', 'Betreiben', 'Projekt'],
    build: ['Paket-Registry', 'Schnellstart', 'Anwendungs-Tutorial', 'Öffentliche APIs'],
    operate: ['Knoten- und Flottenarchitektur', 'Produktionsreife', 'CLI-Referenz'],
    project: ['Datenschutz und Kontrolle', 'Release-Hinweise', 'Mitwirken', 'Quellcode auf GitHub ↗'],
  },
  ja: {
    groups: ['構築', '運用', 'プロジェクト'],
    build: ['パッケージレジストリ', 'クイックスタート', 'アプリチュートリアル', '公開 API'],
    operate: ['ノードとフリート構成', '本番運用ガイド', 'CLI リファレンス'],
    project: ['プライバシーと所有権', 'リリースノート', 'コントリビュート', 'GitHub ソース ↗'],
  },
  zh: {
    groups: ['构建', '运维', '项目'],
    build: ['包仓库', '快速开始', '应用教程', '公开 API'],
    operate: ['节点与集群架构', '生产就绪指南', 'CLI 参考'],
    project: ['隐私与自主权', '发布说明', '参与贡献', 'GitHub 源码 ↗'],
  },
  'pt-br': {
    groups: ['Construir', 'Operar', 'Projeto'],
    build: ['Registro de pacotes', 'Início rápido', 'Tutorial de aplicação', 'APIs públicas'],
    operate: ['Arquitetura de nós e frota', 'Prontidão para produção', 'Referência CLI'],
    project: ['Privacidade e controle', 'Notas de versão', 'Contribuir', 'Código no GitHub ↗'],
  },
  ko: {
    groups: ['구축', '운영', '프로젝트'],
    build: ['패키지 레지스트리', '빠른 시작', '애플리케이션 튜토리얼', '공개 API'],
    operate: ['노드 및 플릿 아키텍처', '프로덕션 준비', 'CLI 레퍼런스'],
    project: ['프라이버시와 소유권', '릴리스 노트', '기여하기', 'GitHub 소스 ↗'],
  },
  'zh-tw': {
    groups: ['建置', '維運', '專案'],
    build: ['套件庫', '快速開始', '應用程式教學', '公開 API'],
    operate: ['節點與集群架構', '正式環境就緒指南', 'CLI 參考'],
    project: ['隱私與自主權', '版本說明', '參與貢獻', 'GitHub 原始碼 ↗'],
  },
  pl: {
    groups: ['Buduj', 'Zarządzaj', 'Projekt'],
    build: ['Rejestr pakietów', 'Szybki start', 'Samouczek aplikacji', 'Publiczne API'],
    operate: ['Architektura węzłów i floty', 'Gotowość produkcyjna', 'Dokumentacja CLI'],
    project: ['Prywatność i własność', 'Informacje o wydaniach', 'Współtworzenie', 'Kod na GitHubie ↗'],
  },
  it: {
    groups: ['Sviluppa', 'Opera', 'Progetto'],
    build: ['Registro pacchetti', 'Avvio rapido', 'Tutorial applicazione', 'API pubbliche'],
    operate: ['Architettura nodi e flotta', 'Prontezza in produzione', 'Riferimento CLI'],
    project: ['Privacy e controllo', 'Note di rilascio', 'Contribuire', 'Codice su GitHub ↗'],
  },
  tr: {
    groups: ['Geliştir', 'İşlet', 'Proje'],
    build: ['Paket deposu', 'Hızlı başlangıç', 'Uygulama eğitimi', 'Genel API’ler'],
    operate: ['Düğüm ve filo mimarisi', 'Üretime hazırlık', 'CLI başvurusu'],
    project: ['Gizlilik ve sahiplik', 'Sürüm notları', 'Katkıda bulunun', 'GitHub’da kaynak kod ↗'],
  },
  vi: {
    groups: ['Xây dựng', 'Vận hành', 'Dự án'],
    build: ['Kho gói', 'Bắt đầu nhanh', 'Hướng dẫn ứng dụng', 'API công khai'],
    operate: ['Kiến trúc nút và cụm', 'Sẵn sàng sản xuất', 'Tham chiếu CLI'],
    project: ['Quyền riêng tư và sở hữu', 'Ghi chú phát hành', 'Đóng góp', 'Mã nguồn trên GitHub ↗'],
  },
  id: {
    groups: ['Bangun', 'Operasikan', 'Proyek'],
    build: ['Registri paket', 'Mulai cepat', 'Tutorial aplikasi', 'API publik'],
    operate: ['Arsitektur node dan armada', 'Kesiapan produksi', 'Referensi CLI'],
    project: ['Privasi dan kepemilikan', 'Catatan rilis', 'Berkontribusi', 'Kode di GitHub ↗'],
  },
};

function buildFooterGroups(locale: SiteLocale): readonly FooterGroup[] {
  const labels = FOOTER_LABELS_BY_LOCALE[locale];
  const l = (route: string) => localizeRoute(route, locale);
  return [
    {
      id: 'build',
      title: labels.groups[0],
      links: [
        { label: labels.build[0], href: l('/docs/getting-started/package-registry') },
        { label: labels.build[1], href: l('/docs/getting-started/quickstart') },
        { label: labels.build[2], href: l('/docs/tutorial') },
        { label: labels.build[3], href: l('/docs/reference/api-index') },
      ],
    },
    {
      id: 'operate',
      title: labels.groups[1],
      links: [
        { label: labels.operate[0], href: l('/docs/omnitron/architecture') },
        { label: labels.operate[1], href: l('/docs/deployment/production-readiness') },
        { label: labels.operate[2], href: l('/docs/omnitron/cli') },
      ],
    },
    {
      id: 'project',
      title: labels.groups[2],
      links: [
        { label: labels.project[0], href: l('/docs/foundations/privacy') },
        { label: labels.project[1], href: l('/docs/community/changelog') },
        { label: labels.project[2], href: l('/docs/community/contributing') },
        { label: labels.project[3], href: 'https://github.com/omnitron-dev/omni' },
      ],
    },
  ];
}

const LOCALE_SIDEBAR_PREFIX_RE = /^(?:pt-br|zh-tw|ru|uk|es|fr|de|ja|zh|ko|pl|it|tr|vi|id)-/;

// Keep the native rail outside the island tree. A click, keyboard focus or
// disclosure change made while the entry script loads belongs to the reader.
function SectionIndex({ items, activeId, title, locale }: {
  items: DocSidebarItem[]; activeId: string; title: string; locale: SiteLocale;
}) {
  const prepaint = useDocSidebarPrepaint({ title, firstItem: items[0]?.id });
  function renderRows(rows: DocSidebarItem[]): React.ReactNode {
    return rows.map(({ id, label, href, children }) => {
      if (children && !href) {
        return <details key={id} open>
          <summary>{label}</summary>
          {renderRows(children)}
        </details>;
      }
      if (!href || children) throw new Error('Invalid documentation navigation entry: ' + id);
      return <a key={id} {...staticPageLinkProps(href, id === activeId ? 'page' : undefined, {
        trailingSlash: 'ignore', fallback: 'label',
      })}>{label}</a>;
    });
  }
  return <nav {...prepaint} id="section-index" aria-label={SITE_STRINGS[locale].docSectionsAria}>
    <strong>{title}</strong>
    {renderRows(items)}
  </nav>;
}

const OG_LOCALE_BY_LOCALE: Record<SiteLocale, string> = {
  en: 'en_US', ru: 'ru_RU', uk: 'uk_UA', es: 'es_ES', fr: 'fr_FR', de: 'de_DE',
  ja: 'ja_JP', zh: 'zh_CN', 'pt-br': 'pt_BR', ko: 'ko_KR', 'zh-tw': 'zh_TW',
  pl: 'pl_PL', it: 'it_IT', tr: 'tr_TR', vi: 'vi_VN', id: 'id_ID',
};

export function SiteLayout({ children, document: doc, documents, config }: LumenPageLayoutProps) {
  if (!doc.routePath) throw new Error(`Page document has no public route: ${doc.id}`);
  const locale = resolveLocale(doc.locale ?? localeFromRoute(doc.routePath));
  const strings = DOCUMENT_STRINGS[locale];
  const siteStrings = SITE_STRINGS[locale];
  const sections = navigationSections(locale);
  const footerGroups = buildFooterGroups(locale);
  const { byId, byRoute } = corpusIndex(documents);
  const hrefs = alternateRoutes(doc, documents);
  for (const loc of SUPPORTED_LOCALES) {
    if (hrefs[loc] !== localizeRoute(doc.routePath, loc)) throw new Error('Inconsistent alternate for ' + doc.path);
    hrefs[loc] = pageHref(hrefs[loc]);
  }

  const contains = (items: LumenSidebarItem[]): boolean => items.some(item =>
    item.type === 'doc' ? item.id === doc.id : item.type === 'category' &&
      (item.href === doc.routePath || contains(item.items)));

  const group = Object.entries(config.sidebars).find(([name, items]) => {
    const sidebarLocale = name.match(LOCALE_SIDEBAR_PREFIX_RE)?.[0].slice(0, -1) ?? 'en';
    return sidebarLocale === locale && contains(items);
  });
  const items = group?.[1] ?? [];
  const home = doc.frontmatter?.layout === 'home';
  const homeProps = home ? {
    locale,
    sdkVersion: manifest.dependencies['@omnitron-dev/lumen'],
    serverCode: highlightedVersions(renderCodeBlockHtml(serviceExample, 'typescript')),
    clientCode: highlightedVersions(renderCodeBlockHtml(clientExample, 'typescript')),
  } : null;
  const headings = (doc.headers ?? []).filter(h => h.depth === 2 || h.depth === 3).map(h => ({ ...h, level: h.depth }));
  const section = sections.find(entry => entry.id === group?.[0]);
  const overviewHeadings = headings.filter(heading => heading.level === 2);
  const navigationTitle = section?.label ?? strings.documentationLabel;
  const { navigation, pagination, parents } = documentNavigation(items, byId, byRoute, doc.id, navigationTitle, locale);
  const sidebarProps = { items: navigation, activeId: doc.id, title: navigationTitle, locale };
  const location = { currentPath: doc.routePath, sectionId: section?.id ?? null, locale };

  const homeHref = locale === 'en' ? '/' : `/${locale}`;
  const docsIntroHref = localizeRoute('/docs/intro', locale);
  const ancestors = new Map<string, string>();
  if (section) {
    ancestors.set(docsIntroHref, strings.documentationLabel);
    if (section.href !== docsIntroHref) ancestors.set(section.href, section.label);
    for (const parent of parents) {
      if (parent.href && byRoute.has(parent.href)) ancestors.set(parent.href, parent.label);
    }
  } else {
    ancestors.set(homeHref, strings.homeLabel);
    const segments = doc.routePath.split('/').filter(Boolean);
    const startDepth = locale === 'en' ? 1 : 2;
    for (let depth = startDepth; depth < segments.length; depth++) {
      const href = '/' + segments.slice(0, depth).join('/');
      const parent = byRoute.get(href);
      if (parent) ancestors.set(href, parent.title);
    }
  }
  ancestors.delete(doc.routePath);
  const breadcrumbLinks = [...ancestors].map(([href, name]) => ({ href, name }));
  const pageExports = (
    <div className="page-exports">
      <Link href={`${doc.routePath}.md`} target="_blank" rel="noopener noreferrer">{strings.readAsMarkdown}</Link>
      <Link href="/llms.txt" target="_blank" rel="noopener noreferrer">{strings.agentIndex}</Link>
    </div>
  );

  const sdkVersion = manifest.dependencies['@omnitron-dev/lumen'];
  const siteUrl = config.url?.replace(/\/$/, '') ?? 'https://omnitron.dev';
  const alternateUrl = (path: string) => siteUrl + path;
  const baseRoute = locale === 'en' ? doc.routePath : (doc.routePath === `/${locale}` ? '/' : doc.routePath.slice(locale.length + 1) || '/');
  const noindex = baseRoute === '/404' || baseRoute === '/search';
  const ogImageUrl = `${siteUrl}/img/og-default.png`;
  const pageTitle = doc.title || config.title || 'Omnitron';
  const pageDescription =
    (typeof doc.frontmatter?.description === 'string' && doc.frontmatter.description) ||
    config.tagline ||
    '';
  const canonicalPageUrl = alternateUrl(hrefs[locale]);
  const orgNode = {
    '@type': 'Organization',
    '@id': `${siteUrl}/#organization`,
    name: 'Omnitron',
    url: siteUrl,
    logo: `${siteUrl}/img/logo-mark.png`,
    sameAs: ['https://github.com/omnitron-dev/omni'],
  };
  const isBlogPost =
    baseRoute.startsWith('/blog/') &&
    baseRoute !== '/blog/archive' &&
    baseRoute !== '/blog/authors' &&
    baseRoute !== '/blog/tags' &&
    !baseRoute.startsWith('/blog/tags/') &&
    !baseRoute.startsWith('/blog/authors/');
  const structuredData = home
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          orgNode,
          {
            '@type': 'WebSite',
            '@id': `${siteUrl}/#website`,
            name: 'Omnitron',
            url: canonicalPageUrl,
            inLanguage: LOCALE_INFO[locale].hrefLang,
            description: pageDescription,
            publisher: { '@id': `${siteUrl}/#organization` },
            potentialAction: {
              '@type': 'SearchAction',
              target: {
                '@type': 'EntryPoint',
                urlTemplate: `${alternateUrl(pageHref(localizeRoute('/search', locale)))}?q={search_term_string}`,
              },
              'query-input': 'required name=search_term_string',
            },
          },
          {
            '@type': 'SoftwareApplication',
            name: 'Omnitron',
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Linux, macOS',
            softwareVersion: sdkVersion,
            url: canonicalPageUrl,
            description: pageDescription,
            license: 'https://github.com/omnitron-dev/omni/blob/main/LICENSE',
            publisher: { '@id': `${siteUrl}/#organization` },
          },
        ],
      }
    : !noindex
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            ...(breadcrumbLinks.length > 0
              ? [{
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    ...breadcrumbLinks.map((item, idx) => ({
                      '@type': 'ListItem',
                      position: idx + 1,
                      name: item.name,
                      item: alternateUrl(pageHref(item.href)),
                    })),
                    {
                      '@type': 'ListItem',
                      position: breadcrumbLinks.length + 1,
                      name: pageTitle,
                      item: canonicalPageUrl,
                    },
                  ],
                }]
              : []),
            {
              '@type': isBlogPost ? 'BlogPosting' : 'TechArticle',
              headline: pageTitle,
              description: pageDescription,
              url: canonicalPageUrl,
              inLanguage: LOCALE_INFO[locale].hrefLang,
              image: ogImageUrl,
              ...(isBlogPost ? { datePublished: '2026-05-15' } : {}),
              author: { '@type': 'Organization', name: 'Omnitron', url: siteUrl },
              publisher: orgNode,
            },
          ],
        }
      : null;

  return <PrismProvider modeStorageKey="omnitron-theme" themeOverrides={omnitronTheme}>
    {home && <title>{`${config.title} — ${pageTitle}`}</title>}
    {/* Release the first paint at the article opening, even for streamed long pages. */}
    <link rel="expect" href="#content-start" blocking="render" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/img/logo.svg" />
    <link rel="apple-touch-icon" href="/img/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="alternate" type="application/rss+xml" title="Omnitron Engineering Notes" href={`${siteUrl}/blog/rss.xml`} />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F3F6F7" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0B0F12" />
    {noindex && <meta name="robots" content="noindex, follow" />}
    {noindex && <meta property="og:type" content="website" />}
    <meta property="og:site_name" content="Omnitron" />
    <meta property="og:locale" content={OG_LOCALE_BY_LOCALE[locale]} />
    {!noindex && SUPPORTED_LOCALES.filter((loc) => loc !== locale).map((loc) => (
      <meta key={`og-alt-${loc}`} property="og:locale:alternate" content={OG_LOCALE_BY_LOCALE[loc]} />
    ))}
    <meta property="og:url" content={canonicalPageUrl} />
    <meta property="og:image" content={ogImageUrl} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content={pageTitle} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={pageTitle} />
    {pageDescription && <meta name="twitter:description" content={pageDescription} />}
    <meta name="twitter:image" content={ogImageUrl} />
    {SUPPORTED_LOCALES.map((loc) => (
      <link key={loc} rel="alternate" hrefLang={LOCALE_INFO[loc].hrefLang} href={alternateUrl(hrefs[loc])} />
    ))}
    <link rel="alternate" hrefLang="x-default" href={alternateUrl(hrefs.en)} />
    {structuredData && (
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
    )}
    {/* Start decoding the variable faces in the shared CSS before the first
        text layout. No waiting, visibility change or dependency on hydration. */}
    <script dangerouslySetInnerHTML={{ __html: locale === 'ru' || locale === 'uk'
      ? "document.fonts?.load?.('600 16px Inter','AЯ').catch(()=>{});"
      : "document.fonts?.load?.('600 16px Inter','A').catch(()=>{});" }} />
    <PrismThemeScript modeStorageKey="omnitron-theme" />
    <div className="omnitron-site" data-locale={locale}>
      <a className="skip-link" href="#main-content">{strings.skipToContent}</a>
      <header className="site-header">
        <a {...staticPageLinkProps(pageHref(homeHref), home ? 'page' : undefined, { trailingSlash: 'ignore', fallback: 'label' })} className="brand" aria-label={strings.homeAria}>
          <OmnitronBrand size={30} />
        </a>
        <MainNavigation {...location} />
        <div className="header-actions">
          <PortalIslandHost islandId="site-locale" component="LocaleSelector" hydrate="load" props={{ locale, currentPath: doc.routePath }}>
            <LocaleSelector locale={locale} currentPath={doc.routePath} disabled />
          </PortalIslandHost>
          <PortalIslandHost islandId="site-search" component="SearchTrigger" hydrate="load" props={{ locale }}>
            <SearchTrigger locale={locale} />
          </PortalIslandHost>
          <PortalIslandHost islandId="site-theme" component="ThemeSelector" hydrate="load" props={{ locale }}>
            <ThemeSelectorPlaceholder locale={locale} />
          </PortalIslandHost>
          <div className="mobile-nav">
            <PortalIslandHost islandId="site-navigation" component="MobileNavigation" hydrate="load" props={location}>
              <MobileNavigation {...location} disabled />
            </PortalIslandHost>
          </div>
        </div>
      </header>
      <noscript>
        <style>{'.omnitron-site .header-actions,.mobile-document-nav > .lumen-portal-island{display:none}'}</style>
        <StaticLocaleNavigation locale={locale} hrefs={hrefs} />
        <details className="static-navigation">
          <summary>{strings.browseSections}</summary>
          <MainNavigation {...location} />
        </details>
      </noscript>
      {homeProps ? <Home {...homeProps} /> : <>
        <Breadcrumbs className="document-context" links={[...breadcrumbLinks, { name: doc.title }]}
          slotProps={{ breadcrumbs: { 'aria-label': strings.breadcrumbAria, maxItems: breadcrumbLinks.length + 1 } }} />
        <DocLayout className={items.length ? undefined : 'document-standalone'}
          sidebar={items.length ? <SectionIndex {...sidebarProps} /> : undefined}
          sectionNav={<>{headings.length > 0 && <><p className="sidebar-label">{strings.onThisPage}</p><PortalIslandHost islandId="page-sections" component="DocSectionNav" hydrate="visible" props={{ headings, ariaLabel: strings.tocAria }}><DocSectionNav headings={headings} ariaLabel={strings.tocAria} /></PortalIslandHost></>}{pageExports}</>}>
          <div className="document-tools">
            {items.length > 0 && <div className="mobile-document-nav"><PortalIslandHost islandId="section-navigation" component="SectionNavigation" hydrate="load" props={sidebarProps}><SectionNavigation {...sidebarProps} disabled /></PortalIslandHost><noscript><details className="static-section"><summary>{siteStrings.inThisSection}</summary><nav aria-label={siteStrings.mobileDocNavAria}><DocSidebar items={navigation} activeId={doc.id} title={navigationTitle} /></nav></details></noscript></div>}
            <details className="page-outline">
              <summary>{headings.length ? strings.onThisPage : strings.pageOptions}</summary>
              <div className="page-outline-body">
                {headings.length > 0 && <DocSectionNav headings={overviewHeadings.length ? overviewHeadings : headings} ariaLabel={strings.pageSectionsAria} />}
                {pageExports}
              </div>
            </details>
          </div>
          <div id="main-content" tabIndex={-1}>
            <span id="content-start" hidden />
            {versionLiterals(children, TABLE_SCROLL_LABEL[locale])}
          </div>
          {(pagination.prev || pagination.next) && <div id={pagination.next ? 'next' : undefined}>
            <DocPagination className="page-pagination" {...pagination} />
          </div>}
        </DocLayout>
      </>}
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-about">
            <Link className="footer-name" href={homeHref}>OMNITRON</Link>
            <p>{strings.footerTagline}</p>
            <Link className="footer-architecture" href={localizeRoute('/docs/foundations/architecture', locale)}>{strings.footerArchLink}</Link>
          </div>
          <nav className="footer-navigation" aria-label={strings.footerNavAria}>
            {footerGroups.map(groupItem => <section className="footer-group" key={groupItem.id} aria-labelledby={`footer-${groupItem.id}`}>
              <h2 id={`footer-${groupItem.id}`}>{groupItem.title}</h2>
              <ul>{groupItem.links.map(link => <li key={link.href}>
                <Link href={link.href} {...(link.href.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{link.label}</Link>
              </li>)}</ul>
            </section>)}
          </nav>
        </div>
        <div className="site-colophon">
          <span>{strings.colophonLeft}</span>
          <div className="footer-meta"><Link href={localizeRoute('/docs/lumen/this-site', locale)}>{strings.colophonBuiltWithLumen}</Link><Link href="/llms.txt" target="_blank" rel="noopener noreferrer">{strings.colophonAgent}</Link></div>
        </div>
      </footer>
      <div id="lumen-interactive-root" />
    </div>
  </PrismProvider>;
}
