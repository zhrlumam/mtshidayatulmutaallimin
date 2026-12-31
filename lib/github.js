'use strict';

/**
 * Klien GitHub Contents API untuk menyimpan artikel & gambar di repository.
 * Token hanya dibaca dari Environment Variables (tidak pernah dikirim ke browser).
 */

const { HttpError } = require('./http');

const ARTIKEL_PATH = 'data/artikel.json';

function config() {
    const token = process.env.GITHUB_TOKEN ? String(process.env.GITHUB_TOKEN).trim() : '';
    const repo = process.env.GITHUB_REPO ? String(process.env.GITHUB_REPO).trim() : '';
    const branch = process.env.GITHUB_BRANCH ? String(process.env.GITHUB_BRANCH).trim() : 'main';
    const apiBase = (process.env.GITHUB_API_URL ? String(process.env.GITHUB_API_URL).trim() : 'https://api.github.com').replace(/\/+$/, '');

    if (!token || !repo) {
        const missing = missingGithubEnv();
        throw new HttpError(500, 'Konfigurasi GitHub belum lengkap di Environment Variables Vercel: ' + missing.join(', ') + '. Isi variabel tersebut untuk environment Production, lalu Redeploy.', 'NOT_CONFIGURED');
    }
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
        throw new HttpError(500, 'Format GITHUB_REPO harus berupa owner/repo.', 'NOT_CONFIGURED');
    }
    return { token, repo, branch, apiBase };
}

/**
 * Daftar Environment Variable GitHub yang belum diisi / tidak valid.
 * Hanya berisi NAMA variabel (tidak pernah berisi token).
 */
function missingGithubEnv() {
    const missing = [];
    const token = process.env.GITHUB_TOKEN ? String(process.env.GITHUB_TOKEN).trim() : '';
    if (!token) missing.push('GITHUB_TOKEN');
    const repo = process.env.GITHUB_REPO ? String(process.env.GITHUB_REPO).trim() : '';
    if (!repo) {
        missing.push('GITHUB_REPO');
    } else if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
        missing.push('GITHUB_REPO (format owner/repo)');
    }
    return missing;
}

function encodePath(path) {
    return String(path).split('/').map(encodeURIComponent).join('/');
}

async function ghFetch(path, options) {
    const cfg = config();
    const opts = options || {};
    const headers = Object.assign({
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + cfg.token,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'mts-hidmut-cms'
    }, opts.headers || {});

    let response;
    try {
        response = await fetch(cfg.apiBase + path, {
            method: opts.method || 'GET',
            headers: headers,
            body: opts.body
        });
    } catch (err) {
        throw new HttpError(502, 'Tidak dapat terhubung ke GitHub. Coba lagi beberapa saat.', 'GITHUB_UNREACHABLE');
    }

    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch (err) {
            data = text;
        }
    }
    return { response: response, data: data };
}

/**
 * Keterangan singkat dari respons error GitHub (tanpa data rahasia) untuk
 * membantu diagnosis: kode HTTP + pesan GitHub, mis. "HTTP 401: Bad credentials".
 */
function ghErrorDetail(response, data) {
    const msg = data && typeof data === 'object' && data.message
        ? String(data.message).replace(/\s+/g, ' ').trim().slice(0, 160)
        : '';
    return 'HTTP ' + response.status + (msg ? ': ' + msg : '');
}

function githubAuthHint(response) {
    if (response.status === 401) {
        return 'GITHUB_TOKEN tidak valid, kedaluwarsa, atau sudah dicabut. Perbarui nilainya di Vercel (Production) lalu Redeploy.';
    }
    return 'Pastikan GITHUB_TOKEN punya izin Contents: Read and write pada repo ' +
        (process.env.GITHUB_REPO ? String(process.env.GITHUB_REPO).trim() : '') + '.';
}

async function getFile(path) {
    const cfg = config();
    const result = await ghFetch('/repos/' + cfg.repo + '/contents/' + encodePath(path) + '?ref=' + encodeURIComponent(cfg.branch));
    const response = result.response;
    const data = result.data;

    if (response.status === 404) return null;
    if (response.status === 401 || response.status === 403) {
        throw new HttpError(502, 'Akses ke GitHub ditolak (' + ghErrorDetail(response, data) + '). ' + githubAuthHint(response), 'GITHUB_AUTH');
    }
    if (!response.ok) {
        throw new HttpError(502, 'Gagal membaca data dari GitHub (HTTP ' + response.status + ').', 'GITHUB_ERROR');
    }
    if (!data || typeof data !== 'object' || data.type !== 'file') {
        throw new HttpError(502, 'Respons GitHub tidak valid untuk file ' + path + '.', 'GITHUB_ERROR');
    }
    if (data.encoding !== 'base64' || typeof data.content !== 'string') {
        throw new HttpError(502, 'Isi file ' + path + ' tidak dapat dibaca dari GitHub (mungkin terlalu besar).', 'GITHUB_ERROR');
    }

    return {
        content: Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8'),
        sha: data.sha,
        path: data.path
    };
}

async function putFile(path, content, message, sha) {
    const cfg = config();
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
    const body = {
        message: String(message || 'Update melalui CMS'),
        content: buffer.toString('base64'),
        branch: cfg.branch
    };
    if (sha) body.sha = sha;

    const result = await ghFetch('/repos/' + cfg.repo + '/contents/' + encodePath(path), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const response = result.response;
    const data = result.data;

    if (response.status === 409 || response.status === 422) {
        const ghMessage = data && data.message ? String(data.message) : '';
        if (response.status === 409 || /sha/i.test(ghMessage)) {
            throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
        }
        throw new HttpError(422, 'GitHub menolak perubahan: ' + (ghMessage || 'tidak diketahui') + '.', 'GITHUB_REJECTED');
    }
    if (response.status === 401 || response.status === 403) {
        throw new HttpError(502, 'Akses ke GitHub ditolak (' + ghErrorDetail(response, data) + '). ' + githubAuthHint(response), 'GITHUB_AUTH');
    }
    if (!response.ok) {
        throw new HttpError(502, 'Gagal menyimpan ke GitHub (HTTP ' + response.status + ').', 'GITHUB_ERROR');
    }

    return {
        sha: data && data.content ? data.content.sha : null,
        commit: data && data.commit ? data.commit.sha : null
    };
}

async function readArtikelStore() {
    const file = await getFile(ARTIKEL_PATH);
    if (!file) {
        return { articles: [], sha: null };
    }
    let parsed;
    try {
        parsed = JSON.parse(file.content);
    } catch (err) {
        throw new HttpError(500, 'File data/artikel.json rusak atau bukan JSON yang valid.', 'DATA_CORRUPT');
    }
    const articles = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.articles) ? parsed.articles : null);
    if (!articles) {
        throw new HttpError(500, 'Struktur data/artikel.json tidak dikenali.', 'DATA_CORRUPT');
    }
    return { articles: articles, sha: file.sha };
}

async function writeArtikelStore(articles, sha, message) {
    const content = JSON.stringify({ articles: articles }, null, 2) + '\n';
    return putFile(ARTIKEL_PATH, content, message, sha);
}

module.exports = {
    ARTIKEL_PATH,
    missingGithubEnv,
    getFile,
    putFile,
    readArtikelStore,
    writeArtikelStore
};
