'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtemp, mkdir, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const { createFixtureDb, loadAppWithFixture, fixtureAccounts } = require('../dev/fixture-db');

const origin = 'http://127.0.0.1:5500';
process.env.NODE_ENV = 'test';
process.env.DENGO_ALLOWED_ORIGINS = origin;

test('login, pet, vacina, segregação de dois tutores e persistência após reabrir o banco', async t => {
    const temporary = await mkdtemp(join(tmpdir(), 'dengo-e2e-'));
    const pgPath = join(temporary, 'db');
    const dist = join(temporary, 'dist');
    await mkdir(dist);
    await writeFile(join(dist, 'index.html'), '<!doctype html><title>Bundle fictício</title>');
    await writeFile(join(dist, '.private'), 'not-for-clients');
    process.env.DENGO_STATIC_DIR = dist;
    let db = await createFixtureDb(pgPath);
    t.after(async () => {
        await db.close();
        await rm(temporary, { recursive: true, force: true });
    });
    // Test harness swaps only the db adapter. All session logic, SQL, HTTP routing and CSRF are production code.
    const app = loadAppWithFixture({ query: (...args) => db.query(...args) });
    const start = async () => {
        const server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        return server;
    };
    const stop = server => new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    let server = await start();
    t.after(async () => { if (server.listening) await stop(server); });

    const request = async (url, { method = 'GET', cookie, body, requestOrigin = origin } = {}) => {
        const headers = { Origin: requestOrigin };
        if (cookie) headers.Cookie = cookie;
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        const r = await fetch('http://127.0.0.1:' + server.address().port + url, {
            method, headers, body: body === undefined ? undefined : JSON.stringify(body)
        });
        return { status: r.status, headers: r.headers, body: r.headers.get('Content-Type')?.includes('application/json') ?
            await r.json() : await r.text() };
    };

    const login = async account => {
        const r = await request('/api/auth/login', { method: 'POST', body: { email: account.email, senha: account.password } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        const cookie = r.headers.get('Set-Cookie');
        assert.match(cookie, /^dengo_session=[a-f0-9]{64};/);
        assert.match(cookie, /HttpOnly/);
        return cookie.split(';')[0];
    };

    assert.match((await request('/')).body, /Bundle fictício/);
    assert.doesNotMatch((await request('/.private')).body, /not-for-clients/);
    assert.equal((await request('/api/nonexistent')).status, 404);
    assert.equal((await request('/api/pets')).status, 401);
    const [tutorA, tutorB] = await Promise.all(fixtureAccounts.map(login));
    assert.deepEqual((await request('/api/pets', { cookie: tutorA })).body, { pets: [] });

    const pet = { name: 'Bento fictício', species: 'Cachorro', sex: 'Macho', birth: '2022-04-05', weight: '5.25' };
    assert.equal((await request('/api/pets', { method: 'POST', cookie: tutorA, body: pet, requestOrigin: 'https://other.example.invalid' })).status, 403);
    assert.equal((await request('/api/pets', { method: 'POST', cookie: tutorA, body: { ...pet, customer_id: 2 } })).status, 400);
    assert.equal((await request('/api/pets', { method: 'POST', cookie: tutorA, body: { ...pet, birth: '2026-02-30' } })).status, 400);
    const created = await request('/api/pets', { method: 'POST', cookie: tutorA, body: pet });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(created.body.pet.name, pet.name);
    assert.equal(created.body.pet.birth, pet.birth);
    assert.equal(Number(created.body.pet.weight), 5.25);
    assert.deepEqual(Object.keys(created.body.pet).sort(), ['id','name','species','breed','sex','birth','weight','health'].sort());
    const url = '/api/pets/' + created.body.pet.id;
    const vaccines = { kind: 'vacina', title: 'Vacina fictícia', date: '2026-12-11', next: '2027-12-11', notes: 'Somente teste' };
    assert.equal((await request(url + '/records', { method: 'POST', cookie: tutorA, body: { ...vaccines, next: '2025-12-11' } })).status, 400);
    assert.equal((await request(url + '/records', { method: 'POST', cookie: tutorA, body: vaccines, requestOrigin: 'https://other.example.invalid' })).status, 403);
    const stored = await request(url + '/records', { method: 'POST', cookie: tutorA, body: vaccines });
    assert.equal(stored.status, 201, JSON.stringify(stored.body));
    assert.equal(stored.body.record.next, vaccines.next);
    assert.deepEqual((await request('/api/pets', { cookie: tutorB })).body, { pets: [] });
    const unauthorized = await request(url, { cookie: tutorB });
    const missing = await request('/api/pets/00000000-0000-0000-0000-000000000000', { cookie: tutorB });
    assert.equal(unauthorized.status, 404);
    assert.deepEqual(unauthorized.body, missing.body);
    assert.equal((await request(url + '/records', { method: 'POST', cookie: tutorB, body: vaccines })).status, 404);
    assert.equal((await request('/api/pets/invalid', { cookie: tutorA })).status, 404);

    // Shut down HTTP, reopen the disk-backed PostgreSQL data, and start HTTP again.
    await stop(server);
    await db.close();
    db = new PGlite(pgPath);
    server = await start();
    const before = await request(url, { cookie: tutorA });
    assert.equal(before.status, 200);
    assert.equal(before.body.pet.name, pet.name);
    assert.deepEqual(before.body.records, [stored.body.record]);
    assert.equal((await request(url, { cookie: tutorB })).status, 404);
    await db.query("UPDATE customer_sessions SET expires_at = now() - interval '5 seconds' WHERE customer_id = 1");
    assert.equal((await request(url, { cookie: tutorA })).status, 401);
});
