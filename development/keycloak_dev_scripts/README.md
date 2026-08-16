# Keycloak Configuration Management

## ⚠️ Importante

Sempre que fizer alterações na configuração do Keycloak (realm, clients, scopes, mappers, etc.), você **DEVE** exportar o realm e fazer commit das alterações.

## Como exportar o realm após alterações

1. Execute o script de export:

   ```bash
   cd deployment/keycloak_dev_scripts
   ./export_realm.sh
   ```

2. O realm será exportado para `QuickDeskIT_REALM_export/QuickDeskIT_REALM-realm.json`

3. Faça commit e push das alterações:

   ```bash
   git add QuickDeskIT_REALM_export/QuickDeskIT_REALM-realm.json
   git commit -m "chore: update keycloak realm configuration"
   git push
   ```

## Como aplicar novas configurações (após pull)

Quando um colega fizer alterações no realm e você fizer pull, é necessário **eliminar o volume do Keycloak** para forçar a reimportação:

```bash
cd deployment
docker compose -f docker-compose.dev.yml down
docker volume rm deployment_keycloak_data 
docker compose -f docker-compose.dev.yml up --build
```

Ou de forma mais simples (remove todos os volumes):

```bash
cd deployment
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up --build
```

⚠️ **Atenção**: Isto vai eliminar todos os utilizadores e configurações manuais não exportadas.

## Por quê?

O ficheiro JSON exportado é importado automaticamente quando o docker-compose sobe o Keycloak. Isto garante que todos os membros da equipa tenham a mesma configuração.

Se não exportar após alterações, as suas mudanças ficarão apenas no seu ambiente local e serão perdidas quando o container for recriado.
