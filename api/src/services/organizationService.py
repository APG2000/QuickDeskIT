from sqlmodel import Session, select
from typing import List, Optional
from src.models.organization import Organization, OrganizationCreate, OrganizationUpdate
from uuid import UUID
from sqlalchemy.orm import selectinload



class OrganizationService:
    
    def create_organization(self,session: Session, data: OrganizationCreate) -> Organization:
        ## get org by email , if exists raise exception
        existing_org = session.exec(select(Organization).where(Organization.email == data.email)).first()
        if existing_org:
            raise Exception("Organization with this email already exists")
        
        try:
            new_org = Organization(
                name=data.name,
                email=data.email
            )
            session.add(new_org)
            session.commit()
            session.refresh(new_org)
            return new_org

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to create organization: {e}")

    def get_organization(self,session: Session, org_id: int) -> Optional[Organization]:
        query = select(Organization).where(Organization.id == org_id).options(selectinload(Organization.usersInfo))
        organization = session.exec(query).first()
        return organization
    
    def list_organizations(self, session: Session) -> List[Organization]:
        query = select(Organization).options(selectinload(Organization.usersInfo), selectinload(Organization.services))
        result = session.exec(query).all()
        
        return result
    
    def update_organization(self, session: Session, org_id: int, data: OrganizationUpdate) -> Optional[Organization]:
        organization = session.get(Organization, org_id)

        if not organization:
            return None

        try:
            if data.name is not None:
                organization.name = data.name

            if data.email is not None:
                organization.email = data.email

            session.add(organization)
            session.commit()
            session.refresh(organization)
            return organization

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to update organization: {e}")
    
    def delete_organization(self,session: Session, org_id: int) -> bool:
        organization = session.get(Organization, org_id)

        if not organization:
            return False

        try:
            session.delete(organization)
            session.commit()
            return True

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to delete organization: {e}")
    

    