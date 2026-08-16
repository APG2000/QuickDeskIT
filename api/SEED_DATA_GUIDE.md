# Guia de Seed Data

Este documento explica como popular e resetar o banco de dados com dados iniciais.

## Estrutura de Dados

O seed data cria a seguinte estrutura hierárquica:

### Serviço Principal
- **IT Support** - Suporte técnico completo e assistência

### Categorias Principais e Subcategorias

#### 1. Hardware & Devices
- **Computers & Laptops**
  - Hardware Repair (folha)
  - OS & Updates (folha)
  - Performance & Storage (folha)
- **Mobile Devices** (folha)

#### 2. Network & Connectivity
- VPN Configuration (folha)
- Wi-Fi Access & Performance (folha)
- Network Drive & Shared Folders (folha)

#### 3. Software & Applications
- Software Installation & Updates (folha)
- License Management (folha)
- Application Access & Permissions (folha)

#### 4. Security & Access
- Password Reset (folha)
- Account Lockout (folha)
- Multi-Factor Authentication (folha)

#### 5. Email & Communication
- Email Access Issues (folha)
- Calendar & Scheduling (folha)
- Messaging & Chat (folha)

## Scripts Disponíveis

### Usando Docker (Recomendado)

> **Nota**: Execute todos os comandos a partir da raiz do projeto (QuickDeskRepo)


#### 1. Popular Banco de Dados (Primeira Vez)

```bash
# Rebuild e start do container da API
docker compose -f deployment/docker-compose.dev.yml build api && docker compose -f deployment/docker-compose.dev.yml up api -d

# Executar o script de seed data dentro do container
docker compose -f deployment/docker-compose.dev.yml exec api uv run python -m src.scripts.seed_data
```

Este script:
- Verifica se já existem dados
- Cria organizações (se não existirem)
- Cria serviço IT Support (se não existir)
- Cria todas as categorias e subcategorias (se não existirem)


Quando o sistema já estiver sido iniciado, esperar cerca de 30s e executar o script
```bash
 docker compose -f deployment/docker-compose.dev.yml exec api uv run python -m src.scripts.seed_users_and_tickets
 ```

Este script: 
- Lista os users criados na db
- Verifica o user role no keycloak
- São criados Tickets para end users
- Os tickets criados são atribuídos aos org workers

#### 2. Resetar Banco de Dados (Limpar e Recriar)

```bash
# Executar o script de reset dentro do container
docker compose -f deployment/docker-compose.dev.yml exec api uv run python -m src.scripts.reset_seed_data
```

Este script:
- Deleta todas as categorias existentes
- Deleta todos os serviços existentes
- Recria os serviços e categorias do zero

> ATENÇÃO: Este script remove TODOS os serviços e categorias existentes!

### Usando Python Diretamente (Desenvolvimento Local)

#### 1. Popular Banco de Dados

```bash
cd api
python -m src.scripts.seed_data
```

#### 2. Resetar Banco de Dados

```bash
cd api
python -m src.scripts.reset_seed_data
```

## Ícones Lucide React Utilizados

Todos os ícones são do pacote `lucide-react` e são válidos:

- `Laptop`, `Monitor`, `Smartphone`
- `Wrench`, `Settings`, `HardDrive`
- `Wifi`, `Shield`, `Router`, `FolderOpen`
- `AppWindow`, `Download`, `KeyRound`, `LockKeyhole`
- `ShieldCheck`, `KeySquare`, `LockOpen`, `Fingerprint`
- `Mail`, `MailWarning`, `Calendar`, `MessageSquare`
- `Headset` (ícone do serviço)

## Cores Tailwind Utilizadas

As cores seguem a paleta Tailwind CSS e correspondem aos ícones:

- Hardware: `text-orange-600`, `text-amber-500`, `text-yellow-500`
- Network: `text-blue-500`, `text-indigo-500`, `text-sky-500`, `text-cyan-600`
- Software: `text-green-500`, `text-emerald-500`, `text-lime-500`, `text-teal-500`
- Security: `text-purple-600`, `text-purple-500`, `text-violet-500`, `text-indigo-600`
- Email: `text-rose-600`, `text-rose-500`, `text-pink-600`, `text-fuchsia-500`

## Verificação no Frontend

Após executar o seed data, você pode verificar os dados:

1. Inicie a API com Docker:

```bash
docker compose -f deployment/docker-compose.dev.yml up
```

2. Acesse o endpoint no navegador:

```url
http://localhost:80/api/services/get_service_by_id/1
```

3. O frontend irá carregar automaticamente os dados da API através do componente `CategoryNavigator`

## Estrutura do JSON Retornado

```json
{
  "id": 1,
  "organizationID": 1,
  "name": "IT Support",
  "description": "Complete IT support and technical assistance",
  "icon": "Headset",
  "color": "text-blue-600",
  "createdAt": "2025-11-30T...",
  "children": [
    {
      "id": 1,
      "serviceID": 1,
      "parentID": null,
      "name": "Hardware & Devices",
      "description": "Troubleshooting devices and other hardware issues",
      "icon": "Laptop",
      "color": "text-orange-600",
      "children": [...]
    },
    ...
  ]
}
```

## Troubleshooting

### Erro: "Categorias já existem"

Execute o script de reset:

```bash
docker compose -f deployment/docker-compose.dev.yml exec api uv run python -m src.scripts.reset_seed_data
```

### Erro: "Nenhuma organização encontrada"

Execute primeiro o seed completo:

```bash
docker compose -f deployment/docker-compose.dev.yml exec api uv run python -m src.scripts.seed_data
```

(ele criará as organizações automaticamente)

### Ícones não aparecem no frontend

Verifique se o nome do ícone no banco de dados corresponde exatamente ao nome exportado do `lucide-react`
