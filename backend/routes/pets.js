'use strict';

const species = new Set(['Cachorro', 'Gato', 'Outro']);
const sexes = new Set(['Macho', 'Fêmea']);
const kinds = new Set(['vacina', 'servico', 'nota']);

const petKeys = ['name', 'species', 'breed', 'sex', 'birth', 'weight', 'health'];
const recordKeys = ['kind', 'title', 'date', 'next', 'notes'];

class InputError extends Error {}

function validateShape(value, allowed) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).some(key => !allowed.includes(key))) {
        throw new InputError('Dados inválidos ou campo não aceito.');
    }
}

function text(value, label, max, required = false) {
    if (value === null || value === undefined || value === '') {
        if (required) throw new InputError('Preencha ' + label + '.');
        return null;
    }
    if (typeof value !== 'string' || value.includes('\0')) throw new InputError('Informe ' + label + ' válido.');
    const clean = value.trim();
    if (!clean && required) throw new InputError('Preencha ' + label + '.');
    if ([...clean].length > max) throw new InputError('O campo ' + label + ' é longo demais.');
    return clean || null;
}

function date(value, label, required = false) {
    const clean = text(value, label, 10, required);
    if (clean === null) return null;
    if (!/^(?!0000)[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(clean)) {
        throw new InputError('Informe ' + label + ' no formato AAAA-MM-DD.');
    }
    const parsed = new Date(clean + 'T00:00:00Z');
    if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== clean) {
        throw new InputError('Informe ' + label + ' válido.');
    }
    return clean;
}

function weight(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value !== 'number' && typeof value !== 'string') throw new InputError('Informe um peso válido.');
    const clean = String(value).trim();
    if (!/^[0-9]{1,4}(?:\.[0-9]{1,3})?$/.test(clean)) {
        throw new InputError('Informe o peso em kg, com até três casas decimais.');
    }
    return clean;
}

function readPet(body) {
    validateShape(body, petKeys);
    const pet = {
        name: text(body.name, 'o nome do pet', 100, true),
        species: text(body.species, 'a espécie', 20, true),
        breed: text(body.breed, 'a raça', 100),
        sex: text(body.sex, 'o sexo', 10),
        birth: date(body.birth, 'o nascimento'),
        weight: weight(body.weight),
        health: text(body.health, 'as observações', 1000)
    };
    if (!species.has(pet.species) || (pet.sex !== null && !sexes.has(pet.sex))) {
        throw new InputError('Selecione uma espécie e um sexo válidos.');
    }
    return pet;
}

function readRecord(body) {
    validateShape(body, recordKeys);
    const record = {
        kind: text(body.kind, 'o tipo do registro', 10, true),
        title: text(body.title, 'o título do registro', 90, true),
        date: date(body.date, 'a data do registro', true),
        next: date(body.next, 'a data da próxima dose'),
        notes: text(body.notes, 'as observações', 300)
    };
    if (!kinds.has(record.kind)) throw new InputError('Selecione um tipo de registro válido.');
    if (record.next && (record.kind !== 'vacina' || record.next < record.date)) {
        throw new InputError('Próxima dose só pode ser informada para vacina e não pode ser anterior ao registro.');
    }
    return record;
}

function createPetsRouter({ express, store, exigirAutenticacao, verificarOrigem }) {
    const router = express.Router();
    router.use((req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        next();
    });
    router.use(exigirAutenticacao);
    router.param('petId', (req, res, next, id) => {
        if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return notFound(res);
        return next();
    });

    function notFound(res) {
        // Do not distinguish an unknown pet from a different account's pet.
        return res.status(404).json({ mensagem: 'Pet não encontrado.' });
    }

    const safe = action => async (req, res) => {
        try {
            return await action(req, res);
        } catch (error) {
            if (error instanceof InputError) return res.status(400).json({ mensagem: error.message });
            // Authentication and PostgreSQL errors must not leak account or database details.
            console.error('Falha ao acessar pets:', error.code || 'erro interno');
            return res.status(500).json({ mensagem: 'Não foi possível concluir a solicitação.' });
        }
    };

    router.get('/', safe(async (req, res) =>
        res.json({ pets: await store.listPets(req.cliente.id) })
    ));
    router.post('/', verificarOrigem, safe(async (req, res) =>
        res.status(201).json({ pet: await store.createPet(req.cliente.id, readPet(req.body)) })
    ));
    router.get('/:petId', safe(async (req, res) => {
        const result = await store.getPet(req.cliente.id, req.params.petId);
        return result ? res.json(result) : notFound(res);
    }));
    router.post('/:petId/records', verificarOrigem, safe(async (req, res) => {
        const record = await store.createRecord(req.cliente.id, req.params.petId, readRecord(req.body));
        return record ? res.status(201).json({ record }) : notFound(res);
    }));
    return router;
}

module.exports = { createPetsRouter, readPet, readRecord };
