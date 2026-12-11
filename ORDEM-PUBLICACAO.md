# Dengo de Pata — candidata de publicação no site oficial

Destino identificado no perfil do repositório lbdantas-creator/landing-pet: https://landing-pet-kappa.vercel.app/. Antes de qualquer alteração, confirmar projeto/branch de produção no painel de hospedagem e obter acesso autorizado ao serviço Express e ao banco correspondente. O endereço de demonstração do JR não é o destino.

1. Homologação: aplicar a migração aditiva 001_dengo_pets.sql primeiro em cópia isolada, preservando o esquema da conta existente. Testar com duas contas fictícias, sem usar dados de cliente. Confirmar cadastro e login existentes, criar pet e vacina, recarregar, repetição com conta B sem acesso, sair, testar novamente. Validar Chrome/Edge e Safari/iPhone; separar falha de cookie entre origens de falha de banco.
2. No oficial, confirmar o backup e um caminho de reversão da aplicação e das configurações. A migração é aditiva; não usar reversão destrutiva como rollback de deploy. Só aplicar no banco oficial depois da validação e pelo acesso de produção apropriado.
3. Atualizar primeiro o backend; checar saúde do serviço, sessão e rotas autenticadas. Só depois liberar a vitrine/Clube. Falha no teste: parar e manter o site na versão atual.
4. A tela pública e o login anterior foram preservados como base. A candidata inclui cadastro do pet e registros com persistência. O envio de fotos está desativado no Clube de produção desta candidata até existir armazenamento privado; não anunciar assinaturas, checkout, reservas ou fotos como integrados.
5. Nunca incluir segredos ou executar fixtures no ambiente oficial. O fluxo de teste usa apenas credenciais artificiais em localhost. O conteúdo desta pasta não é publicação.
