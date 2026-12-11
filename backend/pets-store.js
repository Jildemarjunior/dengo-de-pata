'use strict';

const { randomUUID } = require('node:crypto');

const petColumns = "id, name, species, breed, sex, to_char(birth, 'YYYY-MM-DD') AS birth, weight::text AS weight, health";
const recordColumns = "id, kind, title, to_char(record_date, 'YYYY-MM-DD') AS date, to_char(next_date, 'YYYY-MM-DD') AS next, notes";

function createPetsStore(pool) {
    return {
        async listPets(customerId) {
            const result = await pool.query(
                'SELECT ' + petColumns + ' FROM dengo_pets WHERE customer_id = $1 ORDER BY created_at, id',
                [customerId]
            );
            return result.rows;
        },
        async createPet(customerId, pet) {
            const result = await pool.query(
                'INSERT INTO dengo_pets (id, customer_id, name, species, breed, sex, birth, weight, health) ' +
                'VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ' + petColumns,
                [randomUUID(), customerId, pet.name, pet.species, pet.breed, pet.sex, pet.birth, pet.weight, pet.health]
            );
            return result.rows[0];
        },
        async getPet(customerId, petId) {
            const { rows: pets } = await pool.query(
                'SELECT ' + petColumns + ' FROM dengo_pets WHERE customer_id = $1 AND id = $2',
                [customerId, petId]
            );
            if (!pets.length) return null;

            const { rows: records } = await pool.query(
                'SELECT ' + recordColumns + ' FROM dengo_pet_records ' +
                'WHERE pet_id = $2 AND EXISTS (SELECT 1 FROM dengo_pets WHERE id = $2 AND customer_id = $1) ' +
                'ORDER BY record_date DESC, created_at DESC, id DESC',
                [customerId, petId]
            );
            return { pet: pets[0], records };
        },
        async createRecord(customerId, petId, record) {
            // One statement: account ownership is evaluated in the same SQL that writes.
            const result = await pool.query(
                'INSERT INTO dengo_pet_records (id, pet_id, kind, title, record_date, next_date, notes) ' +
                'SELECT $3::uuid, id, $4::text, $5::text, $6::date, $7::date, $8::text FROM dengo_pets ' +
                'WHERE customer_id = $1 AND id = $2 RETURNING ' + recordColumns,
                [customerId, petId, randomUUID(), record.kind, record.title, record.date, record.next, record.notes]
            );
            return result.rows[0] || null;
        }
    };
}

module.exports = { createPetsStore };
