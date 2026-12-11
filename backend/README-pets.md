# Dengo de Pata · backend de pets (primeiro recorte)

O pacote reaproveita o login Express e a sessão da plataforma. A publicação
de demonstração não se conecta a este backend.

## Contrato JSON

A sessão existente usa um cookie HttpOnly. Para a mesma origem, envie fetch
com credentials include. A origem explícita é verificada nas escritas.

| Método | Rota | Dados/retorno |
|---|---|---|
| GET | /api/pets | { pets }, sem registros |
| POST | /api/pets | { name, species, breed?, sex?, birth?, weight?, health? } → 201 { pet } |
| GET | /api/pets/:petId | { pet, records } |
| POST | /api/pets/:petId/records | { kind, title, date, next?, notes? } → 201 { record } |

O ID do pet é um UUID do servidor. Espécies: Cachorro, Gato e Outro.
O sexo é opcional: Macho ou Fêmea. Peso em kg aceita número ou string
decimal com ponto e até três casas; volta como string decimal ou null.
Datas usam AAAA-MM-DD. Tipos de registro: vacina, servico e nota. A data
da próxima dose só se aplica a vacina e não pode anteceder o registro.
Os opcionais voltam com null quando não preenchidos.

401: sessão ausente/expirada. 403: origem de escrita não autorizada.
404: pet inexistente ou de outra conta, sem distinguir os dois.
400: validação. Respostas autenticadas não entram em cache. IDs de tutor,
fotos e campos não previstos não são aceitos no JSON deste recorte.

## Teste sem dados reais

No diretório backend, execute npm ci e npm test. O teste faz login de
duas contas sintéticas, roda a migração em PostgreSQL embarcado em pasta
temporária, testa as rotas reais via HTTP e reabre o banco em disco para
confirmar persistência. Não lê .env, não usa Neon, não exige um PostgreSQL
previamente instalado e não modifica banco de produção.

Para ensaio de interface, use node dev/staging-fixtures.js com
DENGO_STATIC_DIR apontando para o bundle e, se necessário, DENGO_TEST_PORT
(padrão 4317) e DENGO_TEST_PROXY_PORT (proxy local opcional). O script liga
somente em 127.0.0.1, autoriza apenas as portas de loopback indicadas,
usa contas e banco descartáveis e é proibido em NODE_ENV=production.
O terminal imprime os dois logins fictícios. Reiniciar esse launcher
descarta o banco; recarregar a página dentro do mesmo processo não.

## Preparação de homologação

- Use serviço e banco fora do ambiente da dupla e da demonstração.
  Configure DENGO_ALLOWED_ORIGINS explicitamente para a origem HTTPS
  autorizada de homologação. O padrão preserva a lista legada e não deve
  ser adotado para um novo ambiente público.
- Na mesma origem, use DENGO_STATIC_DIR com caminho absoluto de um bundle
  confiável (dist, build ou public), com index.html. Não aponte para a cópia
  do repositório, pasta que contenha segredos ou bundle com links simbólicos.
  Sem essa opção, / continua verificando a API. Use DENGO_BIND_HOST=127.0.0.1
  para testes locais e /api/health para saber se o processo responde
  (não é um teste de conectividade do banco).
- Confirme as tabelas customers e customer_sessions no banco isolado e
  aplique migrations/001_dengo_pets.sql explicitamente. A aplicação não
  roda migrações no startup. O campo do tutor reutiliza o tipo de
  customers.id. Execute só uma vez, com controle de versão da migração.
- Confirme login e recarregamento de ficha, teste do segundo tutor,
  origem/HTTPS e ausência de chamadas ao backend da dupla. Registre o
  aceite antes de disponibilizar para contas com dados reais.
- Fotos são outro recorte: objetos privados, autorização do tutor antes
  de links temporários e nada de base64 no JSON ou buckets públicos.
  Pagamentos, agendamento real e permissões de lojas não estão aqui.
