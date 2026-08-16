
from src.models.role import Role
from src.Enums.RoleEnum import RoleEnum
class RoleService:
    # def __init__(self, role_repository):
    #     self.role_repository = role_repository

    def get_all_roles(self):
        rolse = []
        for role in RoleEnum:
            if role != RoleEnum.QUICK_DESK_ADMIN:
                rolse.append({"name": role.value})
        return rolse

    # def get_role_by_id(self, role_id):
    #     return self.role_repository.get_by_id(role_id)

    # def create_role(self, role_data):
    #     return self.role_repository.create(role_data)

    # def update_role(self, role_id, role_data):
    #     return self.role_repository.update(role_id, role_data)

    # def delete_role(self, role_id):
    #     return self.role_repository.delete(role_id)


    