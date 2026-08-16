import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { ReactKeycloakProvider } from "@react-keycloak/web";
// Import the generated route tree
import { routeTree } from './routeTree.gen'
import { Providers } from './lib/providers'
import Keycloak, { keycloakReady } from "./lib/keycloak"
import PlaySound from "@/components/PlaySound"
// Create a new router instance
const router = createRouter({ routeTree })

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Wait for keycloak to be ready before rendering
keycloakReady.then(() => {
  const rootElement = document.getElementById('root')!
  if (!rootElement.innerHTML) {
    const root = ReactDOM.createRoot(rootElement)
    root.render(
      <ReactKeycloakProvider authClient={Keycloak}>
      <StrictMode>
        <Providers>
            <PlaySound />
          <RouterProvider router={router}>
            {import.meta.env.DEV && <TanStackRouterDevtools />}
          </RouterProvider>
        </Providers>
      </StrictMode>
      </ReactKeycloakProvider>,
    )
  }
});