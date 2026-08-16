# Quickdesk Architecture Specification

## 1. Overview

The QuickDesk platform architecture has been designed to ensure
modularity, scalability, and maintainability, addressing both functional
and non-functional requirements.

The system adopts a **layered architecture**, promoting a strict
separation of concerns between presentation, business logic,
integration, and data persistence. This architectural approach is widely
used in enterprise systems due to its support for maintainability,
testability, and incremental evolution of software systems.

The figure below presents a global view of the system architecture,
highlighting the main layers, their components, and the interactions
between them.

![QuickDesk Architecture](quickdesk_architeture.png)

------------------------------------------------------------------------

## 2. Architectural Layers

### 2.1 Presentation Layer

The Presentation Layer is responsible for direct interaction with end
users. It provides the web application's graphical user interface (GUI),
enabling:

-   Ticket submission and tracking
-   Dynamic form visualization
-   Interaction with system services in a transparent manner

This layer does not contain business logic; it strictly handles user
interaction and request forwarding.

------------------------------------------------------------------------

### 2.2 Authentication

Authentication is handled through an external identity service,
represented in the architecture as the **Authentication** component.

The system delegates authentication to an **Identity Provider (IDP)**,
which:

-   Enhances security
-   Simplifies credential management
-   Enables centralized authentication mechanisms
-   Supports integration with external identity systems

This decoupled approach improves security posture and reduces internal
authentication complexity.

------------------------------------------------------------------------

### 2.3 Reverse Proxy

The Reverse Proxy acts as the single entry point for external
communications.

Its responsibilities include:

-   Routing requests from the Presentation Layer and Authentication
    service to the internal API
-   Applying security policies
-   Supporting load balancing
-   Acting as a boundary between external and internal network layers

This component strengthens system security and scalability.

------------------------------------------------------------------------

### 2.4 Business Layer (API)

The Business Layer, implemented within the API, concentrates the core
domain logic of the application.

It is composed of specialized services:

-   `TicketService`
-   `UserService`
-   `CategoryService`
-   `ServicesService`
-   `FormService`
-   `OrganizationService`
-   `FilesService`
-   `MessageService`

Each service encapsulates specific domain rules and ensures that all
operations comply with system requirements and constraints.

This service-oriented structure promotes modularity and clear
responsibility boundaries.

------------------------------------------------------------------------

### 2.5 Integration Layer

The Integration Layer is responsible for communication with external
systems and for adapting internal events to various notification
mechanisms.

Within this layer, **Notification Adapters** abstract notification
delivery, enabling:

-   Multi-channel communication support
-   Decoupling of notification logic from business logic
-   Extensibility for future integration with additional communication
    channels

This abstraction improves flexibility and long-term maintainability.

------------------------------------------------------------------------

### 2.6 Database Layer

The Database Layer handles data persistence and reflects a hybrid
storage strategy.

The platform combines multiple storage models:

-   **Relational Database**: Stores structured and transactional data
    such as organizations, users, services, categories, and tickets.
-   **Document Database**: Stores dynamic data, including configurable
    forms, form submissions, and ticket-related messages.
-   **File Storage**: Dedicated component responsible for managing
    attachments and file-based resources.

The coexistence of relational and document-oriented persistence ensures
flexibility while preserving transactional consistency where required.

------------------------------------------------------------------------

## 3. Architectural Rationale

The adopted layered architecture enables:

-   Clear separation between presentation, business logic, integration,
    and persistence
-   Improved maintainability and testability
-   Incremental system evolution
-   Scalability through component isolation
-   Robust handling of customization requirements

By combining relational and non-relational persistence models, QuickDesk
achieves both structural consistency and dynamic flexibility.

This architectural foundation provides a robust and scalable basis for
supporting the platform's operational, customization, and extensibility
requirements.
