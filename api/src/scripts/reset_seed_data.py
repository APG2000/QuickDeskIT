"""
Script para limpar e recriar os dados do banco de dados
Execute com: python -m src.scripts.reset_seed_data
"""
import asyncio
from sqlmodel import Session, select, delete
from src.core.db import engine
from src.models.organization import Organization
from src.models.Services import Service
from src.models.Category import Category


async def clear_database():
    """Limpar todos os dados de categorias e serviços"""
    with Session(engine) as session:
        # Deletar categorias (devido ao cascade, isso deve limpar tudo)
        categories_deleted = session.exec(delete(Category)).rowcount
        session.commit()
        print(f"✓ Deletadas {categories_deleted} categorias")
        
        # Deletar serviços
        services_deleted = session.exec(delete(Service)).rowcount
        session.commit()
        print(f"✓ Deletados {services_deleted} serviços")
        
        print("\n✅ Banco de dados limpo!\n")


async def main():
    """Limpar e recriar dados"""
    print("\n🗑️  Limpando banco de dados...\n")
    await clear_database()
    
    print("🌱 Recriando dados...\n")
    from src.scripts.seed_data import seed_organizations, seed_services, seed_categories
    
    await seed_organizations()
    await seed_services()
    await seed_categories()
    
    print("\n✅ Banco de dados resetado e populado com sucesso!\n")


if __name__ == "__main__":
    asyncio.run(main())
