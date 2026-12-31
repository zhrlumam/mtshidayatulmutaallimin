'use strict';

const { sendJson, methodNotAllowed, withErrorHandling } = require('../../lib/http');
const { getSession, missingAuthEnv } = require('../../lib/auth');
const { missingGithubEnv } = require('../../lib/github');

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
    const session = getSession(req);
    // Hanya nama variabel yang dikembalikan (tanpa nilai) untuk membantu diagnosis.
    const missingAdmin = missingAuthEnv();
    const missingGithub = missingGithubEnv();

    sendJson(res, 200, {
        authenticated: Boolean(session),
        username: session ? session.username : null,
        configured: missingAdmin.length === 0,
        missingAdmin: missingAdmin,
        githubConfigured: missingGithub.length === 0,
        missingGithub: missingGithub
    });
});
