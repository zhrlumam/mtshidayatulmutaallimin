'use strict';

const { sendJson, methodNotAllowed, withErrorHandling } = require('../../lib/http');
const { getSession, credentialsConfigured } = require('../../lib/auth');

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
    const session = getSession(req);
    sendJson(res, 200, {
        authenticated: Boolean(session),
        username: session ? session.username : null,
        configured: credentialsConfigured()
    });
});
