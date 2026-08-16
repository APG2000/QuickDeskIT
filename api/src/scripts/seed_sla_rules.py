"""
Seed de regras SLA realistas para a University of Aveiro helpdesk.

Hierarquia de resolução aplicada:
  1. Regra de categoria (mais específica) — definida aqui para cada leaf category
  2. Regra de serviço (fallback por serviço) — 4 prioridades por serviço
  3. Regra de organização (fallback global) — 4 prioridades

Critérios de prioridade:
  CRITICAL: bloqueio total com impacto imediato (exame a decorrer, acesso bloqueado)
  HIGH:     impacto directo sem workaround razoável
  MEDIUM:   importante mas não urgente, workaround possível
  LOW:      pedido administrativo, documento, informação
"""

import asyncio
from sqlmodel import Session, select

from src.core.db import engine
from src.models.organization import Organization
from src.models.Services import Service
from src.models.Category import Category
from src.models.sla import SLARule
from src.Enums.TicketPriorityEnum import TicketPriorityEnum


# ---------------------------------------------------------------------------
# SLA targets por leaf category
# Formato: "Category Name": (priority, first_response_hours, resolution_hours)
# ---------------------------------------------------------------------------

CATEGORY_SLA: dict[str, tuple] = {

    # ── STUDENTS ─────────────────────────────────────────────────────────────

    "Enrollment Issue":                              (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Course Add/Drop Request":                       (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Academic Record Correction":                    (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Class Schedule Issue":                          (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Exam Schedule Clarification":                   (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Grade Review Request":                          (TicketPriorityEnum.MEDIUM,   24.0,  96.0),
    "Enrollment Certificate Request":                (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Transcript or Grade Statement Request":         (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Other Academic Document Request":               (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Student Account Access Issue":                  (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Password Reset Request":                        (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Multi-Factor Authentication Issue":             (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "University Email Issue":                        (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Moodle Access or Content Issue":                (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Student Portal Issue":                          (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Campus Wi-Fi Access Issue":                     (TicketPriorityEnum.MEDIUM,    8.0,  48.0),
    "VPN or Remote Access Issue":                    (TicketPriorityEnum.MEDIUM,    8.0,  48.0),
    "Student Software Request or Issue":             (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Tuition Fee Clarification":                     (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Instalment Plan Request":                       (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Outstanding Balance or Payment Block":          (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Payment Reference Request":                     (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Receipt or Proof of Payment Request":           (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Refund or Credit Balance Request":              (TicketPriorityEnum.MEDIUM,   24.0,  96.0),
    "Scholarship Application Support":               (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Scholarship Payment Issue":                     (TicketPriorityEnum.HIGH,      8.0,  48.0),
    "Accommodation Support Request":                 (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Mobility or Erasmus Request":                   (TicketPriorityEnum.MEDIUM,   24.0,  96.0),
    "Accessibility and Inclusion Support":           (TicketPriorityEnum.HIGH,      8.0,  48.0),
    "Well-being and Psychological Support Referral": (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Classroom Condition Report":                    (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Classroom Equipment Issue":                     (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Library Access or Service Issue":               (TicketPriorityEnum.MEDIUM,    8.0,  48.0),
    "Student Card Issue":                            (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Building Access Issue":                         (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Campus Maintenance or Safety Report":           (TicketPriorityEnum.HIGH,      2.0,   8.0),

    # ── PROFESSORS ───────────────────────────────────────────────────────────

    "Course Unit Setup Request":                     (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Teaching Schedule Issue":                       (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Class List or Enrollment Issue":                (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Exam Setup or Schedule Issue":                  (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Grade Submission or Correction Request":        (TicketPriorityEnum.CRITICAL,  2.0,   8.0),
    "Assessment Procedure Clarification":            (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Professor Account Access Issue":                (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Professor Password Reset Request":              (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Professor Email Issue":                         (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Moodle Course Access or Editing Issue":         (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Online Class Tool Issue":                       (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Teaching Software Request or Issue":            (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Projector or Display Issue":                    (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Classroom Computer Issue":                      (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Sound or Microphone Issue":                     (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Class Recording Request or Issue":              (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Hybrid Classroom Support Request":              (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Room Condition Report":                         (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Research Software Request or Issue":            (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Research Data Storage Issue":                   (TicketPriorityEnum.HIGH,      8.0,  48.0),
    "Academic Platform Access Issue":                (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Attendance or Leave Record Issue":              (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Internal System Administrative Issue":          (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Faculty Declaration or Document Request":       (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Faculty Card or Identification Issue":          (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Building or Restricted Area Access Request":    (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Printer or Office Device Issue":                (TicketPriorityEnum.MEDIUM,   24.0,  72.0),

    # ── STAFF ────────────────────────────────────────────────────────────────

    "Attendance Record Issue":                       (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Leave or Absence Request Support":              (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Work Schedule Clarification":                   (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Personal Data Update Request":                  (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Employment Declaration or Document Request":    (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "New Employee Onboarding Request":               (TicketPriorityEnum.HIGH,      8.0,  48.0),
    "Staff Account Access Issue":                    (TicketPriorityEnum.CRITICAL,  1.0,   4.0),
    "Staff Password Reset Request":                  (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Staff Multi-Factor Authentication Issue":       (TicketPriorityEnum.HIGH,      2.0,   8.0),
    "Staff Email Issue":                             (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Internal Platform Issue":                       (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "Business Software Request or Issue":            (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Wi-Fi or Printing Service Issue":               (TicketPriorityEnum.MEDIUM,    8.0,  48.0),
    "Computer or Laptop Issue":                      (TicketPriorityEnum.HIGH,      4.0,  24.0),
    "New Equipment or Replacement Request":          (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Software Installation Request":                 (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Printer or Office Phone Issue":                 (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Office Condition Report":                       (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Maintenance Request for Office Space":          (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Employee Identification Card Issue":            (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Access Permission Request":                     (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Parking Permit or Access Issue":                (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Mobility or Transport Support Request":         (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Campus Service Operational Issue":              (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Administrative Document Request":               (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Internal Process Clarification":                (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Administrative Problem Report":                 (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
    "Office Supplies Request":                       (TicketPriorityEnum.LOW,      48.0, 120.0),
    "Procurement or Purchase Request":               (TicketPriorityEnum.MEDIUM,   24.0,  96.0),
    "Supplier or Delivery Follow-Up":                (TicketPriorityEnum.MEDIUM,   24.0,  72.0),
}


# ---------------------------------------------------------------------------
# Fallbacks por serviço
# ---------------------------------------------------------------------------

SERVICE_SLA_FALLBACKS: dict[str, dict] = {
    "Students": {
        TicketPriorityEnum.CRITICAL: (1.0,   4.0),
        TicketPriorityEnum.HIGH:     (4.0,  24.0),
        TicketPriorityEnum.MEDIUM:  (24.0,  72.0),
        TicketPriorityEnum.LOW:     (48.0, 120.0),
    },
    "Professors": {
        TicketPriorityEnum.CRITICAL: (1.0,   4.0),
        TicketPriorityEnum.HIGH:     (2.0,   8.0),
        TicketPriorityEnum.MEDIUM:  (24.0,  72.0),
        TicketPriorityEnum.LOW:     (48.0, 120.0),
    },
    "Staff": {
        TicketPriorityEnum.CRITICAL: (1.0,   4.0),
        TicketPriorityEnum.HIGH:     (4.0,  24.0),
        TicketPriorityEnum.MEDIUM:  (24.0,  72.0),
        TicketPriorityEnum.LOW:     (48.0, 120.0),
    },
}


# ---------------------------------------------------------------------------
# Fallback global de organização
# ---------------------------------------------------------------------------

ORG_SLA_FALLBACK: dict = {
    TicketPriorityEnum.CRITICAL: (1.0,   4.0),
    TicketPriorityEnum.HIGH:     (4.0,  24.0),
    TicketPriorityEnum.MEDIUM:  (24.0,  72.0),
    TicketPriorityEnum.LOW:     (48.0, 120.0),
}


# ---------------------------------------------------------------------------
# Seed function
# ---------------------------------------------------------------------------

async def seed_sla_rules():
    with Session(engine) as session:

        existing = session.exec(select(SLARule)).first()
        if existing:
            print("✓ SLA rules already exist, skipping...")
            return

        org = session.exec(select(Organization)).first()
        if not org:
            print("✗ No organization found. Run seed_organizations first.")
            return

        org_id = org.id

        # 1. Org-level fallbacks
        for priority, (fr_h, res_h) in ORG_SLA_FALLBACK.items():
            session.add(SLARule(
                organizationID=org_id, serviceID=None, categoryID=None,
                priority=priority, firstResponseHours=fr_h, resolutionHours=res_h, isActive=True,
            ))
            print(f"  ORG   [{priority.value:8}] {fr_h:5.1f}h / {res_h:6.1f}h")
        session.commit()
        print("✓ Created 4 org-level fallback rules\n")

        # 2. Service-level fallbacks
        svc_created = 0
        for svc_name, priorities in SERVICE_SLA_FALLBACKS.items():
            service = session.exec(
                select(Service).where(Service.name == svc_name, Service.isActive == True)
            ).first()
            if not service:
                print(f"  ✗ Service '{svc_name}' not found")
                continue
            for priority, (fr_h, res_h) in priorities.items():
                session.add(SLARule(
                    organizationID=org_id, serviceID=service.id, categoryID=None,
                    priority=priority, firstResponseHours=fr_h, resolutionHours=res_h, isActive=True,
                ))
                print(f"  SVC   {svc_name:12} [{priority.value:8}] {fr_h:5.1f}h / {res_h:6.1f}h")
                svc_created += 1
        session.commit()
        print(f"✓ Created {svc_created} service-level fallback rules\n")

        # 3. Category-level rules
        all_categories = session.exec(select(Category).where(Category.isActive == True)).all()
        leaf_categories = [
            cat for cat in all_categories
            if not session.exec(
                select(Category).where(Category.parentID == cat.id, Category.isActive == True)
            ).first()
        ]

        cat_created = 0
        no_definition = []

        for cat in leaf_categories:
            sla_def = CATEGORY_SLA.get(cat.name)
            if sla_def is None:
                no_definition.append(cat.name)
                continue
            priority, fr_h, res_h = sla_def
            session.add(SLARule(
                organizationID=org_id, serviceID=cat.serviceID, categoryID=cat.id,
                priority=priority, firstResponseHours=fr_h, resolutionHours=res_h, isActive=True,
            ))
            print(f"  CAT   {cat.name[:50]:50} [{priority.value:8}] {fr_h:5.1f}h / {res_h:6.1f}h")
            cat_created += 1

        session.commit()
        print(f"\n✓ Created {cat_created} category-level SLA rules")

        if no_definition:
            print(f"\n⚠  No specific SLA defined for {len(no_definition)} categories (service fallback applies):")
            for name in no_definition:
                print(f"   - {name}")

        total = 4 + svc_created + cat_created
        print(f"\n✓ Total SLA rules created: {total}")


async def main():
    print("\nSeeding SLA rules...\n")
    await seed_sla_rules()
    print("\nDone.\n")


if __name__ == "__main__":
    asyncio.run(main())