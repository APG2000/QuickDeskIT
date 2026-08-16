# ADR-010 — Automatic Ticket Assignment Algorithm

**Date:** 2026-03-21  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-003

---

## 1. Context

Until QUIC-9, tickets in QuickDesk were assigned manually by an `ORG_ADMIN` after creation. This created a bottleneck: tickets sat unassigned until an administrator noticed them and manually selected a technician. In organisations with multiple technicians and varied specialisations, manual assignment also required the administrator to know which technician was best suited for each category of problem.

The product owner requested automatic assignment of tickets to the most appropriate available technician at the moment of ticket creation, based on category specialisation and current workload.

### System Constraints

- The ticket model already has `categoryID` and `organizationID` — these are available at creation time.
- Categories are hierarchical (up to 3 levels: service → category → subcategory). A ticket is always created with a leaf-level category.
- Technicians are identified by their Keycloak UUID (`ORG_WORKER` role). Their availability and workload must be tracked in the application database (not in Keycloak — see ADR-002).
- The assignment must happen synchronously within the form submission request — asynchronous delayed assignment would leave tickets visibly unassigned in the UI.

### Functional Requirements

- Automatically assign a ticket to a technician at the moment of creation.
- Respect technician availability (absent, on leave, at workload cap).
- Prefer technicians specialised in the ticket's category.
- If no specialist is available, fall back to the next level of the category hierarchy.
- If no specialist exists at any level, assign to the least-loaded available technician.
- If no technician is available at all, leave the ticket unassigned without blocking creation.

### Non-functional Requirements

- The assignment must never block or fail ticket creation — errors in the assignment logic are logged and the ticket proceeds unassigned.
- The algorithm must be deterministic and auditable — the assignment rationale must be traceable from logs.
- Administrators must be able to configure technician specialisations and availability without code changes.

---

## 2. Decision

Implement an automatic ticket assignment algorithm using two new PostgreSQL tables (`worker_profiles`, `worker_specializations`) and a dedicated `AutoAssignmentService` that applies a multi-stage selection algorithm at ticket creation time.

Scope of this decision:
- `WorkerProfile` stores per-technician availability (`available`, `unavailableUntil`) and workload cap (`maxWorkload`).
- `WorkerSpecialization` stores the many-to-many relationship between technicians and categories they are qualified to handle.
- `AutoAssignmentService.find_best_worker()` is called from `formService.py` immediately after ticket creation.
- The algorithm: available pool → specialist filter (+ hierarchy traversal) → least-loaded selection.
- A new admin UI (Workers page) allows administrators to configure availability and specialisations per technician.
- New API endpoints (`/api/worker-specializations/`) expose CRUD operations for profiles and specialisations.

---

## 3. Alternatives Considered

### 3.1 Alternative A — Round-robin assignment

**Description:** Assign tickets to technicians in strict rotation, ignoring specialisation and workload.

**Pros:**
- Trivially simple to implement — maintain a pointer to the last assigned technician.
- Distributes tickets evenly over time.

**Cons:**
- Ignores specialisation — a technician can receive tickets for categories they have no expertise in.
- Ignores workload — a technician at 95% capacity receives the same number of new tickets as one with none.
- Ignores availability — an absent technician receives tickets they cannot handle.

**Reason for rejection:** Round-robin provides equal distribution but not appropriate distribution. Assigning a network security ticket to a hardware technician benefits no one, and assigning to an absent technician is actively harmful.

---

### 3.2 Alternative B — Priority queue based on custom scoring

**Description:** Assign tickets using a weighted score per technician: specialisation match (weight 0.5) + inverse workload (weight 0.3) + time since last assignment (weight 0.2).

**Pros:**
- Balances multiple criteria simultaneously.
- Produces a single ranked list without discrete fallback stages.

**Cons:**
- Weight tuning is arbitrary — there is no principled basis for 0.5/0.3/0.2 without empirical data.
- Scoring is opaque — administrators cannot understand why a specific technician was chosen.
- Hard to explain to end users or auditors.

**Reason for rejection:** The multi-stage algorithm (specialisation first, then hierarchy, then fallback) is more transparent and auditable than a weighted score. The decision can be explained in plain language: "João was assigned because he is a specialist in Hardware Repair and has the fewest open tickets."

---

### 3.3 Chosen — Multi-stage selection: available pool → specialist filter → hierarchy traversal → least-loaded

**Description:** A four-stage algorithm that filters candidates progressively, selecting the least-loaded technician among the best-qualified available candidates.

**Pros:**
- Transparent: each stage has a clear purpose and produces auditable log output.
- Specialisation-aware: leaf-category specialists are preferred; if none exist, the algorithm tries parent categories up to 3 levels.
- Workload-aware: among equally qualified candidates, the least-loaded is selected.
- Availability-aware: absent technicians (leave, cap reached) are excluded from the candidate pool.
- Auto-reactivation: `unavailableUntil` is checked at runtime — technicians returning from leave are automatically re-included without manual intervention.
- Fail-safe: if no technician is available, ticket creation succeeds with an unassigned ticket — the administrator is notified via the log.

**Cons:**
- More complex than round-robin — requires two new database tables and a service class.
- Hierarchy traversal adds up to 3 extra database queries in the worst case (leaf → parent → grandparent).

**Reason for selection:** The multi-stage algorithm is the most transparent, maintainable, and appropriate approach for an ITSM system where specialisation and workload are first-class concerns. The complexity is justified by the operational benefit.

---

## 4. Consequences

### Positive
- Tickets are assigned to the most appropriate available technician immediately at creation — no administrator intervention required for routine assignments.
- Technicians only receive tickets for categories they are qualified for — workload quality improves alongside workload distribution.
- The `unavailableUntil` field eliminates the "forgotten leave" problem — returning technicians are automatically re-included in the pool without manual re-activation.
- The `maxWorkload` cap prevents overloading individual technicians — the algorithm skips anyone at capacity.
- All assignment decisions are logged at `INFO` level with the selected worker, their workload, and the category depth at which they were matched.
- Manual override by administrators remains available — automatic assignment is the starting point, not the final word.

### Negative
- Two new tables (`worker_profiles`, `worker_specializations`) must be created and populated before automatic assignment produces useful results.
- If no technician has a `WorkerProfile`, all tickets fall back to unassigned — the feature requires explicit administrator setup.
- The algorithm adds database queries to the ticket creation path (worst case: 3 hierarchy lookups + N workload queries). For small organisations this is negligible; at scale, caching could reduce query count.

### Risks
- If `formService.py` is not updated to call `_auto_assign_ticket()`, tickets continue to be created unassigned — the algorithm exists but has no entry point.
- If `WorkerProfile` records exist but `WorkerSpecialization` records are empty, all tickets fall back to the full available pool (any technician) — intentional fallback, but may not match administrator expectations.

### Mitigation Strategies
- Log a `WARNING` when no specialist is found and a fallback is used — administrators can monitor this to improve specialisation coverage.
- Log a `WARNING` when no technician is available — surfaces the unassigned ticket immediately rather than silently.
- Wrap `_auto_assign_ticket()` in a try/except that catches all exceptions — assignment failure must never block ticket creation.
- Provide an admin dashboard metric showing "tickets assigned automatically vs. manually" to validate the feature's effectiveness post-deployment.

---

## 5. Technical Impact

- **Modules affected:** `models/worker_specialization.py` (new), `services/autoAssignmentService.py` (new), `services/workerProfileService.py` (new), `routers/worker_specializations.py` (new), `services/formService.py` (modified — calls `_auto_assign_ticket()`), `main.py` (modified — registers new router).
- **APIs affected:** New `/api/worker-specializations/` endpoints (profile CRUD, specialisation CRUD, availability toggle, composite reads). Indirectly: form submission endpoint now triggers auto-assignment.
- **Database impact:** Two new PostgreSQL tables created by SQLModel on startup. Alembic migration required for production schema changes (QUIC-78).
- **Network impact:** None.
- **Security impact:** All new endpoints are restricted to `OrgAdminRequired` except `GET /profile/me` which is available to `StaffRequired` (workers can view their own profile).
- **Deployment impact:** New tables are created automatically on API startup if they do not exist (SQLModel `create_all`). No data migration required — existing tickets remain unaffected.

---

## 6. Compliance with Requirements

- **Automatic assignment:** Satisfied — tickets are assigned at creation time without administrator intervention.
- **Specialisation-aware:** Satisfied — `WorkerSpecialization` table maps technicians to categories; hierarchy traversal handles edge cases.
- **Availability-aware:** Satisfied — `WorkerProfile.available` and `unavailableUntil` control pool membership; `maxWorkload` enforces capacity limits.
- **Fail-safe:** Satisfied — assignment errors are logged and never block ticket creation.
- **Auditability:** Satisfied — all assignment decisions logged with technician ID, name, workload, and category match depth.

---

## 7. References

- **Related ADRs:** ADR-001 (FastAPI), ADR-003 (PostgreSQL), ADR-005 (RabbitMQ — assignment triggers email notification)
- **Design documents:** QUIC-9 implementation files (`autoAssignmentService.py`, `workerProfileService.py`, `worker_specializations.py`)
- **External references:** N/A
