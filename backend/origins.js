'use strict';

// No ambiente isolado, indique só a origem da cópia de homologação.
const legacyOrigins = [
    'https://landing-pet-kappa.vercel.app',
    'https://lbdantas-creator.github.io',
    'http://127.0.0.1:5500',
    'http://localhost:5500'
];

function parseAllowedOrigins(value) {
    if (value === undefined) return [...legacyOrigins];

    const configured = value.split(',').map(item => item.trim()).filter(Boolean);
    if (!configured.length) throw new Error('DENGO_ALLOWED_ORIGINS está vazio.');

    return [...new Set(configured.map(origin => {
        const url = new URL(origin);
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (origin !== url.origin || !(url.protocol === 'https:' || (url.protocol === 'http:' && local))) {
            throw new Error('DENGO_ALLOWED_ORIGINS deve conter origens HTTPS ou HTTP local, sem caminho.');
        }
        return origin;
    }))];
}

const allowedOrigins = Object.freeze(parseAllowedOrigins(process.env.DENGO_ALLOWED_ORIGINS));

module.exports = { allowedOrigins, parseAllowedOrigins };
