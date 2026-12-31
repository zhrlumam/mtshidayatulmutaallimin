'use strict';

/**
 * Utilitas SEO sisi server: URL absolut, metadata, dan JSON-LD.
 */

const SITE_ORIGIN = String(process.env.SITE_URL || 'https://mtshidayatulmutaallimin.vercel.app').replace(/\/+$/, '');

function absUrl(pathOrUrl) {
    if (!pathOrUrl) return SITE_ORIGIN + '/';
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    return SITE_ORIGIN + '/' + String(pathOrUrl).replace(/^\/+/, '');
}

function organizationJsonLd(site) {
    const sameAs = Object.keys(site.social || {})
        .map(function (key) { return site.social[key]; })
        .filter(Boolean);
    return {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        '@id': SITE_ORIGIN + '/#organization',
        name: site.siteNameFull,
        alternateName: site.siteName,
        url: SITE_ORIGIN + '/',
        logo: { '@type': 'ImageObject', url: absUrl('/images/logo.png') },
        email: site.email,
        telephone: site.phoneIntl,
        address: {
            '@type': 'PostalAddress',
            streetAddress: site.streetAddress,
            addressLocality: site.locality,
            addressRegion: site.region,
            postalCode: site.postalCode,
            addressCountry: 'ID'
        },
        sameAs: sameAs
    };
}

function websiteJsonLd(site) {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': SITE_ORIGIN + '/#website',
        name: site.siteNameFull,
        url: SITE_ORIGIN + '/',
        inLanguage: 'id',
        publisher: { '@id': SITE_ORIGIN + '/#organization' }
    };
}

function webpageJsonLd(name, url, description) {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: name,
        url: absUrl(url),
        description: description,
        inLanguage: 'id',
        isPartOf: { '@type': 'WebSite', name: 'MTs Hidayatul Muta\'allimin Bugoharjo', url: SITE_ORIGIN + '/' }
    };
}

function breadcrumbJsonLd(items) {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: (items || []).map(function (item, index) {
            return {
                '@type': 'ListItem',
                position: index + 1,
                name: item.name,
                item: absUrl(item.url)
            };
        })
    };
}

function articleJsonLd(article, site) {
    const url = absUrl('/artikel/' + encodeURIComponent(article.slug));
    const image = article.gambar ? absUrl(article.gambar) : absUrl('/images/logo.png');
    const data = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.judul,
        description: article.ringkasan,
        datePublished: article.tanggal,
        dateModified: article.updatedAt || article.tanggal,
        author: { '@type': 'Person', name: article.penulis || 'Admin Madrasah' },
        publisher: {
            '@type': 'EducationalOrganization',
            name: site.siteNameFull,
            logo: { '@type': 'ImageObject', url: absUrl('/images/logo.png') }
        },
        mainEntityOfPage: url,
        image: [image],
        articleSection: article.kategori || 'Artikel',
        inLanguage: 'id'
    };
    return data;
}

/**
 * Menyusun objek `meta` yang dipakai views/partials/head.ejs.
 */
function buildMeta(site, opts) {
    const o = opts || {};
    const title = o.title || (site.seo && site.seo.title) || (site.siteNameFull + ' — ' + site.tagline);
    const description = o.description || (site.seo && site.seo.description) || site.description;
    const canonical = absUrl(o.canonicalPath || '/');
    const image = absUrl(o.image || (site.seo && site.seo.ogImage) || '/images/logo.png');
    const meta = {
        title: title,
        description: description,
        keywords: o.keywords || site.keywords,
        canonical: canonical,
        robots: o.robots || 'index, follow',
        ogType: o.ogType || 'website',
        ogTitle: o.ogTitle || title,
        ogDescription: o.ogDescription || description,
        ogImage: image,
        twitterTitle: o.twitterTitle || o.ogTitle || title,
        twitterDescription: o.twitterDescription || o.ogDescription || description,
        twitterImage: o.twitterImage || image,
        css: o.css || ['/css/home.css', '/css/pages.css'],
        jsonLd: o.jsonLd || [],
        extraHead: o.extraHead || ''
    };
    if (o.article) meta.article = o.article;
    return meta;
}

module.exports = {
    SITE_ORIGIN,
    absUrl,
    organizationJsonLd,
    websiteJsonLd,
    webpageJsonLd,
    breadcrumbJsonLd,
    articleJsonLd,
    buildMeta
};
