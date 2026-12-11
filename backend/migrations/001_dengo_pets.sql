-- Execute explicitamente no banco isolado depois de criar customers.
-- Esta migração não roda no start nem pede extensões.
BEGIN;

-- Mantém o tipo real da chave customers.id (bigint, uuid etc.),
-- sem duplicar informação dos clientes nem copiar linhas.
CREATE TABLE dengo_pets AS
    SELECT customers.id AS customer_id FROM customers WITH NO DATA;

ALTER TABLE dengo_pets
    ALTER COLUMN customer_id SET NOT NULL,
    ADD COLUMN id uuid PRIMARY KEY,
    ADD COLUMN name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    ADD COLUMN species text NOT NULL CHECK (species IN ('Cachorro', 'Gato', 'Outro')),
    ADD COLUMN breed text CHECK (char_length(breed) <= 100),
    ADD COLUMN sex text CHECK (sex IN ('Macho', 'Fêmea')),
    ADD COLUMN birth date,
    ADD COLUMN weight numeric(7,3) CHECK (weight >= 0),
    ADD COLUMN health text CHECK (char_length(health) <= 1000),
    ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
    ADD CONSTRAINT dengo_pets_customer_fk
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;

CREATE INDEX dengo_pets_customer_created_idx ON dengo_pets (customer_id, created_at, id);

CREATE TABLE dengo_pet_records (
    id uuid PRIMARY KEY,
    pet_id uuid NOT NULL REFERENCES dengo_pets(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('vacina', 'servico', 'nota')),
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 90),
    record_date date NOT NULL,
    next_date date,
    notes text CHECK (char_length(notes) <= 300),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (next_date IS NULL OR (kind = 'vacina' AND next_date >= record_date))
);
CREATE INDEX dengo_pet_records_pet_date_idx ON dengo_pet_records (pet_id, record_date DESC, created_at DESC, id DESC);

COMMIT;
