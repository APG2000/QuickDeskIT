# Guia de Ambiente de Desenvolvimento

Este guia descreve como rodar o sistema QuickDeskRepo em ambiente de desenvolvimento utilizando Docker.

## Pré-requisitos

- [Docker](https://www.docker.com/get-started) instalado na sua máquina
- [Docker Compose](https://docs.docker.com/compose/install/) instalado (normalmente já incluso nas versões recentes do Docker)

## Passos para rodar o ambiente de desenvolvimento

1. **Clone o repositório:**

   ```bash
   git clone git@github.com:QuickDesk-IT-Support-Platform/QuickDeskRepo.git
   cd QuickDeskRepo
   ```

2. **Acesse a pasta de deployment:**

   ```bash
   cd deployment
   ```

   3. **Crie o arquivo de variáveis de ambiente (.env):**


      ```bash
      cp .env.example .env
      ```

  


3. **Suba os containers em modo desenvolvimento:**

   ```bash
   docker compose -f docker-compose.dev.yml up --build
   ```

   - O parâmetro `--build` garante que as imagens Docker serão reconstruídas com base nas últimas alterações do código.
   - O comando irá iniciar todos os serviços necessários para o ambiente de desenvolvimento.

4. **Acesse o sistema:**

   Após a inicialização, acesse os serviços nos seguintes endereços padrão:

   - **Frontend (web-dev):** http://localhost:5173
   - **API Swagger:** http://localhost:80/api/docs
   - **Keycloak:** http://localhost:8081
   - **MinIO Console:** http://localhost:9001
   - **RabbitMQ Management:** http://localhost:15672
   - **MongoDB:** mongodb://localhost:27017
   - **PostgreSQL:** postgresql://localhost:5432

   > Os endereços podem variar conforme alterações nas portas ou variáveis de ambiente. Consulte o terminal ou o arquivo docker-compose.dev.yml para detalhes.

## Dicas Úteis

- Para parar os containers, pressione `Ctrl+C` no terminal ou execute:
  ```bash
  docker compose -f docker-compose.dev.yml down
  ```
- Para visualizar os logs de um serviço específico:
  ```bash
  docker compose -f docker-compose.dev.yml logs <nome_do_serviço>
  ```
- Para acessar o terminal de um container:
  ```bash
  docker compose -f docker-compose.dev.yml exec <nome_do_serviço> /bin/sh
  ```

## Observações

- Certifique-se de que as portas necessárias estejam livres em sua máquina.
- Consulte a documentação dos serviços individuais para configurações específicas.
