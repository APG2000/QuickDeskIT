import { createFileRoute, Outlet ,redirect} from '@tanstack/react-router'
import useAuthStore from '@/Store/auth.store';
import { Navbar } from '@/components/navbar';
import { USER_ROLES } from '@/consts/userRolesConsts';
export const Route = createFileRoute('/services')({
  
  
  beforeLoad:()=>{
    const {user}=useAuthStore.getState();
    
    if(user?.role===USER_ROLES.ORG_WORKER){
        throw redirect({
          to:"/staff",
        });
      }else if (user?.role ===USER_ROLES.ORG_ADMIN){
        throw redirect({
          to:"/admin",
        });
      }else{
        if(user?.role !== USER_ROLES.USER){
          throw redirect({
            to:"/ForbiddenAcces"
          })
        }
      }
    
  },
  component: Index,
})

function Index() {
  

  return (
    <div>
      <Navbar />
      <Outlet/>
    </div>
  )
}