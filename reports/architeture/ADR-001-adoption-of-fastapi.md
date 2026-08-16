# ADR-001 -- Adoption of FastAPI as Backend Framework

Date: 2026-02-28
Author(s): Quickdesk Team

## 1. Context

Quickdesk is a ticket management system exposing a REST API responsible
for:

-   Ticket creation, retrieval, and update
-   Ticket assignment and reassignment
-   History management
-   Visibility control
-   State management (active, closed, reopened, etc.)

### System Constraints

-   Service-oriented architecture
-   Clear separation between API layer and service layer
-   Strong typing across the codebase
-   Maintainable and modular structure

### Functional Requirements

-   RESTful API
-   Automatic request/response validation
-   Clear error reporting
-   Standardized response contracts

### Non-functional Requirements

-   High performance
-   Low latency
-   Scalability readiness
-   Automatic API documentation
-   Reduced boilerplate code

### Assumptions

-   Python is the primary backend language
-   The project follows clean architecture principles

### Technical Limitations

-   Limited development resources
-   Need for rapid implementation without sacrificing robustness

### Business or Academic Constraints

-   The system must be maintainable and extensible
-   The API must be clearly documented for integration purposes

This decision is necessary to ensure that the backend framework aligns
with architectural, performance, and maintainability requirements.

------------------------------------------------------------------------

## 2. Decision

Adopt **FastAPI** as the primary backend framework for developing the
Quickdesk REST API.

Scope of this decision:

-   All HTTP endpoints will be implemented using FastAPI
-   Pydantic models will define request and response schemas
-   OpenAPI documentation will be automatically generated
-   ASGI server (e.g., Uvicorn) will be used for execution

This decision applies to the API layer only and does not mandate changes
to the internal service layer logic.

------------------------------------------------------------------------

## 3. Alternatives Considered

### 3.1 Alternative A -- Flask

Description: A lightweight Python web framework widely used for REST API
development.

Pros: - Simple and flexible - Large ecosystem

Cons: - No automatic validation via typing - OpenAPI documentation
requires additional libraries - Higher boilerplate - Less structural
guidance

Reason for rejection: Flask requires additional configuration and
libraries to achieve strong typing, validation, and automatic
documentation, increasing boilerplate and reducing architectural rigor.

------------------------------------------------------------------------

### 3.2 Alternative B -- Django REST Framework

Description: A powerful REST framework built on top of Django.

Pros: - Mature ecosystem - Built-in ORM integration - Authentication and
permission system

Cons: - Heavy framework overhead - Tight coupling with Django ORM -
Overkill for the scope of Quickdesk

Reason for rejection: Django REST Framework introduces unnecessary
complexity and coupling for a service-oriented architecture that does
not require a full-stack framework.

------------------------------------------------------------------------

### 3.3 Alternative C -- FastAPI (Chosen)

Description: A modern, high-performance Python framework based on ASGI
and Pydantic.

Pros: - Automatic validation via Pydantic - Native OpenAPI/Swagger
documentation generation - High performance (ASGI) - Strong typing
integration - Reduced boilerplate

Cons: - Initial learning curve - Requires strict typing discipline

Reason for selection: FastAPI aligns with performance, modularity,
validation, and documentation requirements while maintaining
architectural clarity.

------------------------------------------------------------------------

## 4. Consequences

### Positive Consequences

-   Reduced boilerplate
-   Automatically generated API documentation
-   Stronger request/response contracts
-   Improved robustness
-   Better developer productivity

### Negative Consequences

-   Initial learning curve
-   Strict reliance on typing models

### Risks

-   Misuse of typing may weaken validation guarantees
-   Incorrect async usage may impact performance

### Mitigation Strategies

-   Enforce type annotations in code reviews
-   Follow ASGI best practices
-   Maintain standardized Pydantic schemas

------------------------------------------------------------------------

## 5. Technical Impact

-   Modules: API layer, routing modules, schema definitions
-   APIs: All REST endpoints
-   Database: No direct impact
-   Network: ASGI-based execution model
-   Security: Leverages FastAPI dependency injection for authentication
-   Deployment: Requires ASGI server (e.g., Uvicorn or Gunicorn with
    Uvicorn workers)

------------------------------------------------------------------------

## 6. Compliance with Requirements

-   Functional requirements: Fully satisfied through REST endpoint
    structure and schema validation
-   Performance requirements: ASGI architecture ensures high throughput
-   Scalability requirements: Compatible with containerized and
    horizontal scaling
-   Fault tolerance requirements: Standardized exception handling and
    validation
-   Security requirements: Dependency injection allows structured
    authentication and authorization

------------------------------------------------------------------------

## 7. Validation Strategy

-   Unit tests: Validate endpoint logic and schema validation
-   Integration tests: Verify full request lifecycle
-   Monitoring metrics: Latency, error rate, throughput
-   Acceptance criteria: Successful validation, documentation
    availability, and performance benchmarks met

------------------------------------------------------------------------

## 8. References

-   Related ADRs: None
-   Design documents: Quickdesk Architecture Specification

