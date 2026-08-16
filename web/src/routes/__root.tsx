// import { Navbar } from '@/components/navbar'
import { createRootRoute, Outlet } from '@tanstack/react-router';
// import useAuthStore from '@/Store/auth.store';
import NotFoundPage from '@/components/NotFoundPage';

const RootLayout = () => (
  
  // ver aqui para corrigir o problema de padding no topo em paginas filhas
  <div  className='min-h-screen bg-background   text-foreground '>
    <Outlet />
    {/* <TanStackRouterDevtools /> */}
    
  </div>

)

export const Route = createRootRoute({ 
  component: RootLayout,
  notFoundComponent:NotFoundPage,
})