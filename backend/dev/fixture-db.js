'use strict';

// Only development/test; never reads credentials and never opens a remote connection.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const bcrypt = require('bcryptjs');

const fixtureAccounts = [
    { name: 'Tutora A Fictícia', email: 'a@example.invalid', password: 'apenas-teste-A-2026' },
    { name: 'Tutor B Fictício', email: 'b@example.invalid', password: 'apenas-teste-B-2026' }
];

async function createFixtureDb(directory) {
    const db = new PGlite(directory);
    try {
        await db.exec(
            'CREATE TABLE customers (id bigserial PRIMARY KEY, full_name text NOT NULL, email text UNIQUE NOT NULL, whatsapp text, password_hash text NOT NULL); ' +
            'CREATE TABLE customer_sessions (customer_id bigint NOT NULL REFERENCES customers(id), token_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL);'
        );
        await db.exec(readFileSync(join(__dirname, '../migrations/001_dengo_pets.sql'), 'utf8'));
        for (const user of fixtureAccounts) {
            await db.query('INSERT INTO customers (full_name, email, password_hash) VALUES ($1,$2,$3)',
                [user.name, user.email, await bcrypt.hash(user.password, 4)]);
        }
        return db;
    } catch (error) {
        await db.close();
        throw error;
    }
}

function loadAppWithFixture(pool) {
    if (process.env.NODE_ENV === 'production') throw new Error('Fixture proibida em produção.');
    const dbModule = require.resolve('../database');
    if (require.cache[dbModule]) throw new Error('A fixture exige um processo limpo.');
    require.cache[dbModule] = { id: dbModule, filename: dbModule, loaded: true, exports: pool };
    return require('../server');
}

module.exports = { createFixtureDb, loadAppWithFixture, fixtureAccounts };
