'use strict';
// Runs only against local embedded PostgreSQL, with fake data and localhost binding.
const { createFixtureDb, loadAppWithFixture, fixtureAccounts } = require('./fixture-db');
const port = Number(process.env.DENGO_TEST_PORT || 4317);
if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) throw new Error('Porta de teste inválida.');
if (!process.env.DENGO_STATIC_DIR) throw new Error('Aponte DENGO_STATIC_DIR para o bundle de teste.');
if (process.env.NODE_ENV === 'production') throw new Error('Fixture proibida em produção.');
process.env.NODE_ENV = 'test';
const proxyPort = process.env.DENGO_TEST_PROXY_PORT === undefined ? null : Number(process.env.DENGO_TEST_PROXY_PORT);
if (proxyPort !== null && (!Number.isSafeInteger(proxyPort) || proxyPort < 1024 || proxyPort > 65535)) {
    throw new Error('Porta de proxy de teste inválida.');
}
const loopbackPorts = proxyPort === null ? [port] : [...new Set([port, proxyPort])];
process.env.DENGO_ALLOWED_ORIGINS = loopbackPorts.flatMap(p =>
    ['http://127.0.0.1:' + p, 'http://localhost:' + p]).join(',');

(async () => {
    const db = await createFixtureDb();
    const app = loadAppWithFixture(db);
    const server = app.listen(port, '127.0.0.1', () => {
        console.log('Ambiente descartável: http://127.0.0.1:' + port + '/');
        for (const account of fixtureAccounts) console.log(account.email + ' / ' + account.password);
    });
    server.on('error', async error => {
        console.error(error.code || error.message);
        await db.close();
        process.exitCode = 1;
    });
    const stop = () => server.close(async () => { await db.close(); });
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
