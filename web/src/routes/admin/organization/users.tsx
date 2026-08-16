import { createFileRoute } from "@tanstack/react-router"
import { use, useEffect, useState } from "react"

import type { UserResponse } from "@/types/types"
import {
  TableEndUserManagement,
  type EndUser,
} from "@/components/admin/Tables/TableEndUserManagement"
import GenericModal from "@/components/genericModal"
import { Button } from "@/components/ui/button"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { get_all_roles } from "@/Services/RolesService"
import { getUsersByOrgId, updateUserRole } from "@/Services/UserServices"
import { toast } from "sonner"

function mapUserToEndUser(u: UserResponse): EndUser {
  const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()

  return {
    id: u.userID,
    name: name || u.username,
    email: u.email ?? "",
    active: u.enabled,
    role: String(u.role),
  }
}






export const Route = createFileRoute("/admin/organization/users")({

  component: UsersPage,
})



export default function UsersPage() {

  //queiry client
  const queryClient = useQueryClient();

  //queries
  const Roles = useQuery({ queryKey: ['AllRoles'], queryFn: get_all_roles });

  const users=useQuery({queryKey:['organizationUsers'],queryFn:getUsersByOrgId.bind(null,1)});


   //mutations 
  const updateUserRoleMutation = useMutation({
    mutationFn: ({userId,role}: {userId:string,role:string}) => updateUserRole(userId,role),
    onSuccess:()=>{
      queryClient.invalidateQueries( {queryKey:['organizationUsers'] });
      setModalOpen(false);
      toast.success('User Role updated successfully!',{
            style:{
              backgroundColor:"green",
              color:"white",
              fontSize:"16px",
            },
     });

    },
    onError:(error)=>{
      toast.error('Error updating user role. Please try again.',{
            style:{
              backgroundColor:"red",
              color:"white",
              fontSize:"16px",
            },
          })
      console.error("Error updating user role:",error);
    }
  });


  const [userList, setUserList] = useState<EndUser[]>( []);
  const [newRole, setNewRole] = useState<string>("");

  useEffect(() => {
    if (users.data) {
      const mappedUsers = users.data.map(mapUserToEndUser);
      setUserList(mappedUsers);
    }
  }, [users.data]);
  const handleChangeRole = (user: EndUser) => {
    setUserToEdit(user);
    setModalOpen(true);
  }

  // const handleToggleActive = async (user: EndUser) => {
  //   try {
  //     const updated = await updateUserActive(user.id, !user.active)
  //     setUserList((prev) =>
  //       prev.map((u) => (u.id === updated.id ? updated : u)),
  //     )
  //   } catch (err) {
  //     console.error(err)
  //   }
  // }
   
  const [modalOpen, setModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<EndUser | null>(null);

  useEffect(()=>{
        if (userToEdit && Roles.data && Roles.data.length > 0) {
            const currentRole = Roles.data.find((role: any) => role.name === userToEdit.role);
            setNewRole(currentRole ? currentRole.name : Roles.data[0].name);
          }
      }, [userToEdit, Roles.data]);
 

  const ChangeUserRoleModalContent = () => {
  if (!userToEdit) return null;
  return (
    <div className="flex flex-col"> 
      <div className="flex items-center gap-3 bg-amber-50 p-4 rounded-lg shadow-sm">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-200 text-amber-700 text-xl font-bold">
          {userToEdit.name?.[0] ?? "?"}
        </span>
        <div>
          <div className="font-semibold text-amber-900">{userToEdit.name}</div>
          <div className="text-sm text-amber-700">
            <span className="font-medium">Role:</span> {userToEdit.role}
          </div>
          <div className="text-xs text-amber-600 mt-1">
            Status:{" "}
            <span className={userToEdit.active ? "text-green-600" : "text-red-600"}>
              {userToEdit.active ? "Ativo" : "Inativo"}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-4">
        <label className="mb-2 font-semibold text-amber-700 flex items-center gap-2">
          <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0-1.657-1.343-3-3-3s-3 1.343-3 3 1.343 3 3 3 3-1.343 3-3zm0 0c0-1.657 1.343-3 3-3s3 1.343 3 3-1.343 3-3 3-3-1.343-3-3zm0 0v2m0 4h.01"></path>
          </svg>
          Select New Role:
        </label>
        <select
          className="w-full p-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition-all bg-white shadow-sm hover:border-amber-400"
          value={newRole} 
          onChange={(e) => setNewRole(e.target.value)}
        >
          {Roles.data?.map((role: any) => (
            <option key={role.id} value={role.name}>
              {role.name}
            </option>
          ))}
        </select>
      </div>
    
    
    
    </div>

    
  );
}
  const handleSave =  (newRole :string) => {
    if (newRole === userToEdit?.role ) {
      setModalOpen(false);
    }
    if (userToEdit && newRole!= "") {
      updateUserRoleMutation.mutate({userId:userToEdit.id,role:newRole});
    }
  }
  return (
    <div className="flex items-center justify-center h-full">
      
      <TableEndUserManagement
        users={userList}
        onChangeRole={handleChangeRole}
      />
      <GenericModal
              isOpen={modalOpen}
              onClose={() => setModalOpen(false)}
              title="Change User Role"
              description="Select a new role for the user."
              footer={
          <div className="flex flex-row justify-around gap-4">

            <Button
              className="px-4 py-2 bg-black text-white rounded cursor-pointer"
              onClick={() => setModalOpen(false)}
            >
              Close
            </Button>


            
            {newRole !== userToEdit?.role && (
              <Button
                          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 cursor-pointer"
                          onClick={() => {
                            handleSave(newRole);
                          }}
                        >

                          Save Changes
                </Button>

            )}

            
          </div>
        
        }
            >
              <ChangeUserRoleModalContent />
      </GenericModal>
    </div>
  )
}
