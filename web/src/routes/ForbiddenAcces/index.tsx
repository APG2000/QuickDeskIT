import { createFileRoute, redirect } from '@tanstack/react-router'
import ForbiddenAcccess from '@/components/ForbiddenAccess'
import useAuthStore from '@/Store/auth.store'
import { USER_ROLES } from '@/consts/userRolesConsts'
export const Route = createFileRoute('/ForbiddenAcces/')({
  beforeLoad: ()=>{
    const {user}  = useAuthStore.getState()
    if(user?.role == USER_ROLES.USER){
      throw redirect({
        to:"/"
      })
    }else if (user?.role == USER_ROLES.ORG_ADMIN){
      throw redirect({
        to:"/admin"
      })
    }else if (user?.role==USER_ROLES.ORG_WORKER){
      throw redirect({
        to:"/staff"
      })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <ForbiddenAcccess/>
}
