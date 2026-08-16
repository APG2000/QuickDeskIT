# Meeting Minutes – Sprint 4
Date: 26/02/2026
Duration: 10:40 – 11:00

## Participants
- Vicente Barros (Advisor)
- João Ferreira (Development Team)
- Airton Moreira (Development Team)
- Bruno Charão (Development Team)
- Diogo Oliveira (Development Team)
- Pedro Rodrigues (Development Team)

## Agenda
1. Review of current state of art.
2. Discussion of deployment options.
3. Setting development priorities.
   

## Decisions

1. The system will adopt Keycloak native UI for authentication flows (email verification and password recovery).

2. Backend authorization will be enforced based on Keycloak role-based access control (RBAC), ensuring route-level protection aligned with user roles.

3. All API endpoints must follow standardized HTTP status code semantics according to REST best practices.

4. The system will be prepared for deployment in a production-ready environment, including authentication integration and access control validation.

## Tasks
1. Migrate Authentication to Native Keycloak UI with Email Verification and Password Recovery
   Responsible: Airton Moreira
   Deadline: 03/03/2026

2. Backend Route Authorization Based on Keycloak Roles
   Responsible: João Ferreira
   Deadline: 03/03/2026

3. Audit and Standardize API HTTP Status Codes
   Responsible: João Ferreira
   Deadline: 06/03/2026

4. System deploy
   Responsible: João Ferreira, Airton Moreira
   Deadline: 10/03/2026
