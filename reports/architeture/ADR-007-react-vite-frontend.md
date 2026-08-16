# ADR-007 — React with Vite as the Frontend Stack

**Date:** 2026-02-28  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-002, ADR-008

---

## 1. Context

QuickDesk requires a web frontend that serves three distinct user interfaces under a role-based access model:

- **End users** (`USER` role): submit tickets via dynamic forms, track ticket status, and exchange messages with technicians.
- **Technicians** (`ORG_WORKER` role): manage assigned tickets, update statuses, and communicate with users.
- **Administrators** (`ORG_ADMIN` role): manage users, categories, services, forms, and view organisation-wide ticket analytics.

The frontend must integrate with Keycloak for authentication (ADR-002), call the FastAPI REST API (ADR-001), and handle file uploads to MinIO via the API (ADR-006).

### System Constraints

- TypeScript is required — the team has chosen strong typing across the full stack.
- The frontend is served as a static bundle (SPA) from an nginx container — there is no server-side rendering.
- `VITE_*` environment variables are baked into the bundle at build time — they cannot be injected at runtime.
- The routing library must support file-based routing conventions with type-safe navigation.

### Functional Requirements

- Role-based rendering: different layouts and pages per role.
- Dynamic forms: form field configurations loaded from the API at runtime.
- File upload with progress feedback.
- Responsive design suitable for both desktop and mobile browsers.

### Non-functional Requirements

- Fast development feedback loop (hot module replacement).
- Production bundle size minimised.
- Type safety across the entire codebase.

---

## 2. Decision

Adopt **React 18** with **Vite** as the build tool, **TypeScript**, **TanStack Router** for file-based routing, and **shadcn/ui + Tailwind CSS** for UI components.

Scope of this decision:
- All frontend views are React functional components using hooks.
- TanStack Router handles client-side routing with type-safe `Link` and `useNavigate`.
- shadcn/ui provides the component library (accessible, unstyled base components styled via Tailwind).
- `keycloak-js` handles Keycloak authentication; a custom `apiClient` (axios-based) attaches the Bearer token to every request and handles 401 refresh transparently.
- The production bundle is built by `npm run build` inside the Docker multi-stage build and served by nginx.

---

## 3. Alternatives Considered

### 3.1 Alternative A — Next.js (React with SSR)

**Description:** A React meta-framework with server-side rendering, file-based routing, and API routes.

**Pros:**
- Built-in routing, SSR, and static generation.
- Large ecosystem and community.

**Cons:**
- SSR requires a Node.js server process — the deployment model (nginx serving a static bundle) would need to change, adding operational complexity.
- The authentication flow with Keycloak (`keycloak-js`) is a client-side library — SSR complicates its integration.
- Next.js features (SSR, ISR, API routes) are not needed for a SPA served from a Docker container.

**Reason for rejection:** The deployment model is a static SPA served by nginx — SSR adds complexity without benefit. Vite + React provides equivalent DX with a simpler deployment model.

---

### 3.2 Alternative B — Vue 3 + Vite

**Description:** A progressive JavaScript framework with its own composition API.

**Pros:**
- Excellent reactivity model and single-file components.
- Vite is also the recommended build tool for Vue.

**Cons:**
- The team has stronger React experience — switching to Vue introduces a learning curve during a time-constrained project.
- The Keycloak JavaScript adapter (`keycloak-js`) has stronger community examples and patterns for React integration.
- shadcn/ui (the chosen component library) is React-specific.

**Reason for rejection:** React is the team's primary frontend technology. Switching to Vue provides no technical advantage and introduces unnecessary risk during the project timeline.

---

### 3.3 Chosen — React 18 + Vite + TypeScript + TanStack Router

**Description:** A client-side SPA built with React 18, bundled by Vite, typed with TypeScript, and routed by TanStack Router.

**Pros:**
- Vite's HMR provides near-instant feedback during development — critical for a UI-heavy project.
- TypeScript enforces type contracts between the frontend and the FastAPI API response schemas.
- TanStack Router's file-based routing convention is explicit and avoids the implicit magic of some alternatives; type-safe navigation prevents broken links at compile time.
- shadcn/ui provides accessible, unstyled base components that can be styled consistently with Tailwind without fighting a framework's default styles.
- `keycloak-js` integrates cleanly with React via a provider pattern — token attachment and refresh are handled transparently in `apiClient`.

**Cons:**
- `VITE_*` environment variables are baked at build time — changing `VITE_API_URL` or `VITE_KEYCLOAK_BASE_URL` in production requires a full image rebuild.
- Vite's production build uses Rollup under the hood — build-time code splitting configuration is less obvious than webpack.

**Reason for selection:** React + Vite is the most productive combination for the team's existing skills, TypeScript support, and the deployment model (static bundle + nginx). TanStack Router and shadcn/ui were selected for type safety and design consistency respectively.

---

## 4. Consequences

### Positive
- TypeScript catches type mismatches between API response shapes and frontend component props at compile time.
- Vite's HMR reduces the development feedback loop from seconds (webpack) to milliseconds.
- TanStack Router's file-based routing makes the routing structure explicit and navigable in the file system.
- shadcn/ui components are copy-pasted into the codebase — they can be customised without fighting a third-party component's internals.

### Negative
- `VITE_*` variables baked at build time mean that changing the API URL or Keycloak URL in production requires `docker compose build web` and a full redeploy of the web container.
- The `yarn.lock` and `package-lock.json` co-existing in the repository creates ambiguity about which package manager to use — resolved by deleting `yarn.lock` and standardising on npm.

### Risks
- If `VITE_KEYCLOAK_BASE_URL` or `VITE_API_URL` are incorrect at build time, the entire application fails silently (blank page or login loop) — no runtime recovery is possible without a rebuild.
- Large dependency trees (shadcn/ui, TanStack Router, Radix UI) can increase bundle size if tree-shaking is not effective.

### Mitigation Strategies
- Always validate `VITE_*` variables in the `.env` before running `docker compose build`.
- Use `npm ci` (not `npm install`) in the Dockerfile to ensure reproducible builds from `package-lock.json`.
- Run `npm run build` locally and inspect the bundle size report (`vite --reporter`) before production deployments.

---

## 5. Technical Impact

- **Modules affected:** Entire `web/src/` directory — routes, components, services, hooks, types.
- **APIs affected:** All FastAPI endpoints are consumed from the frontend via `apiClient`.
- **Database impact:** None.
- **Network impact:** The SPA is served by nginx on port 80 inside Docker, exposed externally at `quickdesk.online` via Traefik (ADR-009). API calls go to `api.quickdesk.online`; Keycloak to `auth.quickdesk.online`.
- **Security impact:** Bearer token attached to all API requests by `apiClient`; 401 responses trigger transparent token refresh via `keycloak-js`.
- **Deployment impact:** Multi-stage Docker build — Node 22 build stage (ARG VITE_* vars), nginx serving stage. See `web/Dockerfile`.

---

## 6. Compliance with Requirements

- **Role-based UI:** TanStack Router route guards enforce role-based access at the navigation layer; API RBAC enforces it at the server layer.
- **Type safety:** TypeScript interfaces defined in `web/src/types/` mirror FastAPI response schemas.
- **Performance:** Vite code-splits by route automatically — users only download JS for the pages they visit.
- **Accessibility:** shadcn/ui components are built on Radix UI, which is ARIA-compliant by default.

---

## 7. References

- **Related ADRs:** ADR-002 (Keycloak), ADR-008 (Deployment)
- **Design documents:** QuickDesk Architecture Specification
- **External references:** [Vite](https://vitejs.dev), [TanStack Router](https://tanstack.com/router), [shadcn/ui](https://ui.shadcn.com), [keycloak-js](https://www.npmjs.com/package/keycloak-js)
