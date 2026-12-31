'use strict';

/**
 * Sanitasi HTML dari editor WYSIWYG (mencegah XSS) + utilitas validasi.
 * Pendekatan allowlist: hanya tag & atribut aman yang dipertahankan.
 */

const ALLOWED_TAGS = new Set([
    'p', 'br', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i',
    'u', 's', 'blockquote', 'a', 'img', 'figure', 'figcaption', 'hr', 'code',
    'pre', 'span', 'div', 'sub', 'sup'
]);

const VOID_TAGS = new Set(['br', 'img', 'hr']);

const DROP_WITH_CONTENT = [
    'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template',
    'noscript', 'textarea', 'select', 'option', 'form', 'button', 'input',
    'link', 'meta', 'base'
];

const ALLOWED_ATTRS = {
    a: new Set(['href', 'title', 'target', 'rel']),
    img: new Set(['src', 'alt', 'title', 'width', 'height', 'style']),
    '*': new Set(['style'])
};

function escapeText(value) {
    return String(value)
        .replace(/&(?!(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);)/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
    return String(value)
        .replace(/&(?!(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);)/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function decodeEntities(value) {
    return String(value)
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ');
}

function sanitizeUrl(value, isImage) {
    let url = decodeEntities(value).trim();
    url = url.replace(/[\u0000-\u001F\u007F]+/g, '');
    if (!url) return '';
    const lower = url.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
        return '';
    }
    if (isImage) {
        if (/^https?:\/\//i.test(url)) return url;
        if (/^\/\//.test(url)) return '';
        if (url.startsWith('/')) return url;
        if (/^assets\/images\/[a-z0-9._\-\/]+$/i.test(url)) return url;
        if (/^images\/[a-z0-9._\-\/]+$/i.test(url)) return url;
        return '';
    }
    if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
    if (/^(\/|\.\/|\.\.\/|#)/.test(url)) return url;
    if (/^[a-z0-9._\-\/%?#=&+~]+$/i.test(url) && !/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
    return '';
}

function sanitizeStyle(style, tag) {
    const output = [];
    const declarations = String(style || '').split(';');
    declarations.forEach(function (declaration) {
        const idx = declaration.indexOf(':');
        if (idx === -1) return;
        const prop = declaration.slice(0, idx).trim().toLowerCase();
        const value = declaration.slice(idx + 1).trim();
        if (tag === 'img') {
            if ((prop === 'width' || prop === 'max-width' || prop === 'height') &&
                /^\d+(\.\d+)?(%|px|em|rem)?$/i.test(value)) {
                output.push(prop + ': ' + value);
            }
        } else if (prop === 'text-align' && /^(left|center|right|justify)$/i.test(value)) {
            output.push('text-align: ' + value.toLowerCase());
        }
    });
    return output.join('; ');
}

function sanitizeTag(tag, attrString, closing) {
    if (closing) {
        return VOID_TAGS.has(tag) ? '' : '</' + tag + '>';
    }

    const attrs = [];
    const seen = new Set();
    let hasSrc = false;
    let targetBlank = false;
    const allowed = ALLOWED_ATTRS[tag] || ALLOWED_ATTRS['*'];
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match;

    while ((match = attrRe.exec(String(attrString || '')))) {
        const name = match[1].toLowerCase();
        const rawValue = match[2] !== undefined ? match[2]
            : (match[3] !== undefined ? match[3]
                : (match[4] !== undefined ? match[4] : ''));

        if (seen.has(name)) continue;
        seen.add(name);
        if (!allowed.has(name)) continue;

        let value = decodeEntities(rawValue).trim();

        if (name === 'href') {
            if (tag !== 'a') continue;
            value = sanitizeUrl(value, false);
            if (!value) continue;
        } else if (name === 'src') {
            if (tag !== 'img') continue;
            value = sanitizeUrl(value, true);
            if (!value) continue;
            hasSrc = true;
        } else if (name === 'style') {
            value = sanitizeStyle(value, tag);
            if (!value) continue;
        } else if (name === 'width' || name === 'height') {
            if (!/^\d+(%|px)?$/.test(value)) continue;
        } else if (name === 'target') {
            if (value !== '_blank') continue;
            targetBlank = true;
        } else if (name === 'rel') {
            continue; // dihitung ulang di bawah
        } else if (name === 'alt' || name === 'title') {
            value = value.slice(0, 300);
        }

        attrs.push(name + '="' + escapeAttr(value) + '"');
    }

    if (tag === 'a' && targetBlank) {
        attrs.push('rel="noopener noreferrer"');
    }
    if (tag === 'img' && !hasSrc) {
        return '';
    }

    return '<' + tag + (attrs.length ? ' ' + attrs.join(' ') : '') + '>';
}

function sanitizeHtml(dirty, options) {
    const maxLength = (options && options.maxLength) || 300000;
    let html = String(dirty === undefined || dirty === null ? '' : dirty);
    if (html.length > maxLength) html = html.slice(0, maxLength);

    html = html.replace(/<!--[\s\S]*?-->/g, '');

    DROP_WITH_CONTENT.forEach(function (tag) {
        const blockRe = new RegExp('<' + tag + '\\b[^>]*>[\\s\\S]*?<\\/' + tag + '\\s*>', 'gi');
        let previous;
        do {
            previous = html;
            html = html.replace(blockRe, '');
        } while (previous !== html);
        html = html.replace(new RegExp('<\\/?' + tag + '\\b[^>]*>', 'gi'), '');
    });

    html = html.replace(/<![^>]*>/g, '').replace(/<\?[^>]*\?>/g, '');

    let output = '';
    let lastIndex = 0;
    const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
    let match;

    while ((match = tagRe.exec(html))) {
        output += escapeText(html.slice(lastIndex, match.index));
        const closing = match[1] === '/';
        const name = match[2].toLowerCase();
        let attrs = match[3] || '';
        if (/\/\s*$/.test(attrs)) attrs = attrs.replace(/\/\s*$/, '');
        if (ALLOWED_TAGS.has(name)) {
            output += sanitizeTag(name, attrs, closing);
        }
        lastIndex = tagRe.lastIndex;
    }
    output += escapeText(html.slice(lastIndex));

    return output.trim();
}

function htmlToText(html) {
    return String(html || '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&apos;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

function cleanText(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength || 300);
}

function slugify(value) {
    return String(value === undefined || value === null ? '' : value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['\u2018\u2019]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .replace(/-{2,}/g, '-')
        .slice(0, 80)
        .replace(/-+$/g, '');
}

function isValidDate(value) {
    const str = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const parts = str.split('-').map(Number);
    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return date.getUTCFullYear() === parts[0] &&
        date.getUTCMonth() === parts[1] - 1 &&
        date.getUTCDate() === parts[2];
}

function sanitizeImagePath(value) {
    const raw = cleanText(value, 500);
    if (!raw) return '';
    const lower = raw.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
        return '';
    }
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^\/{2}/.test(raw)) return '';
    if (/^\/?(assets\/images\/(artikel|galeri)\/|images\/)[a-z0-9._\-\/]+$/i.test(raw)) {
        return raw.replace(/^\/+/, '');
    }
    return '';
}

module.exports = {
    sanitizeHtml,
    htmlToText,
    cleanText,
    slugify,
    isValidDate,
    sanitizeImagePath,
    escapeText
};
