"""
Script to populate the database with initial data (mock/seed data)
Run with: python -m src.scripts.seed_data
"""
import asyncio
from sqlmodel import Session, select
from src.core.db import engine
from src.models.organization import Organization
from src.models.Services import Service

from src.models.Category import Category
from src.models.user import UserCreate
from src.models.Ticket import TicketAssignmentCreate, TicketCreate, TicketBase, TicketAssignment
from uuid import UUID, uuid4
from src.services.userService import UserService
from src.services.TicketServices import TicketBaseService, TicketAssignmentService
from src.services.formService import FormFieldService, FormService, FormSubmissionService
from src.Enums.RoleEnum import RoleEnum

from src.models.forms import FormFieldCreate, FormFieldRead, FormFieldUpdate, FormField, FormCreate, FormSubmissionCreate, FormSubmissionItemDTOCreate
from bson import ObjectId as PyObjectId
from src.Enums.FormFieldTypeEnum import FormFieldTypeEnum

from src.services.workerProfileService import WorkerProfileService
from src.models.worker_specialization import WorkerProfileCreate

import requests
import os
KEYCLOAK_BASE = os.getenv("KC_BASE_URL_INTERNAL", os.getenv("KEYCLOAK_BASE_URL"))
REALM = os.getenv("KC_REALM")

API_BASE_URL = "http://localhost:80/api"

async def seed_organizations():
    """Create initial organizations"""
    with Session(engine) as session:
        # Check if organizations already exist
        existing = session.exec(select(Organization)).first()
        if existing:
            print("✓ Organizations already exist, skipping...")
            return
        
        orgs = [
            Organization(name="QuickDesk IT", email="contact@quickdesk.com"),
            Organization(name="Tech Support Inc", email="info@techsupport.com"),
            Organization(name="Help Desk Pro", email="help@helpdeskpro.com")
        ]
        
        for org in orgs:
            session.add(org)
        
        session.commit()
        print(f"✓ Created {len(orgs)} organizations")


async def seed_services():
    """Create initial services"""
    with Session(engine) as session:
        # Check if services already exist
        existing = session.exec(select(Service)).first()
        if existing:
            print("✓ Services already exist, skipping...")
            return existing
        # Get first organization
        org = session.exec(select(Organization)).first()
        if not org:
            print("✗ No organization found. Run seed_organizations first.")
            return
        
        # Create only one main service "IT Support"
        service = Service(
            organizationID=org.id,
            name="IT Support",
            description="Complete IT support and technical assistance",
            color="text-blue-600",
            icon="Headset"
        )
        
        session.add(service)
        # session.commit()
        
        # ============================================
        #   OTHER SERVICES BESIDES IT SUPPORT
        # ============================================

        new_services = [
            Service(
                organizationID=org.id,
                name="Identity & Access Management",
                description="User accounts, permissions, credentials and security reviews",
                color="text-yellow-600",
                icon="KeyRound"
            ),
            Service(
                organizationID=org.id,
                name="Business Applications Support",
                description="Support for ERP, CRM, HR and Finance applications",
                color="text-cyan-600",
                icon="AppWindow"
            ),
            Service(
                organizationID=org.id,
                name="Employee Onboarding & Offboarding",
                description="Setup, provisioning and access management for new or departing employees",
                color="text-orange-600",
                icon="UserPlus"
            ),
            Service(
                organizationID=org.id,
                name="Telecommunications",
                description="Mobile devices, SIM cards, VoIP and phone extensions",
                color="text-blue-600",
                icon="Phone"
            ),
            Service(
                organizationID=org.id,
                name="Knowledge & Documentation Management",
                description="Company documentation, procedures, access and updates",
                color="text-red-600",
                icon="BookOpen"
            ),
            Service(
            organizationID=org.id,
            name="Asset Management",
            description="Management of IT assets, inventory, allocation, lifecycle and compliance",
            color="text-amber-600",
            icon="PackageSearch"
        )
        ]

        for s in new_services:
            session.add(s)

        session.commit()
        print("✓ Created additional services")

        session.refresh(service)
        print(f"✓ Created service: {service.name}")
        return service





        
async def seed_categories():
    """Create ALL categories and subcategories for ALL services."""
    with Session(engine) as session:
        # ---------------------------------------------------------
        # CHECK IF CATEGORIES ALREADY EXIST
        # ---------------------------------------------------------
        existing = session.exec(select(Category)).first()
        if existing:
            print("✓ Categories already exist, skipping...")
            return

        # ---------------------------------------------------------
        # UTILITY: GET SERVICE BY NAME
        # ---------------------------------------------------------
        def get_service(name: str):
            return session.exec(select(Service).where(Service.name == name)).first()

        # ============================================================
        # ======================= IT SUPPORT ==========================
        # ============================================================
        it = get_service("IT Support")
        if not it:
            print("✗ IT Support service not found! Run seed_services first.")
            return

        # ===== 1. Hardware & Devices (Main Category) =====
        hardware_devices = Category(
            serviceID=it.id,
            name="Hardware & Devices",
            description="Troubleshooting devices and other hardware issues",
            parentID=None,
            color="text-orange-600",
            icon="Laptop",
        )
        session.add(hardware_devices)
        session.commit()
        session.refresh(hardware_devices)

        # 1.1. Computers & Laptops (Subcategory)
        computers_laptops = Category(
            serviceID=it.id,
            name="Computers & Laptops",
            description="Troubleshooting involving computers or laptops",
            parentID=hardware_devices.id,
            color="text-amber-500",
            icon="Monitor",
        )
        session.add(computers_laptops)
        session.commit()
        session.refresh(computers_laptops)

        # Sub-subcategories of Computers & Laptops
        computers_subs = [
            Category(
                serviceID=it.id,
                name="Hardware Repair",
                description="Keyboard, screen, battery, SSD/RAM, fan, or motherboard issues.",
                parentID=computers_laptops.id,
                color="text-yellow-500",
                icon="Wrench",
            ),
            Category(
                serviceID=it.id,
                name="OS & Updates",
                description="Windows/macOS installation, activation, drivers, or failed updates.",
                parentID=computers_laptops.id,
                color="text-orange-400",
                icon="Settings",
            ),
            Category(
                serviceID=it.id,
                name="Performance & Storage",
                description="Slow computer, overheating, cleanup, disk space, or disk checks.",
                parentID=computers_laptops.id,
                color="text-red-400",
                icon="HardDrive",
            ),
        ]
        session.add_all(computers_subs)

        # 1.2. Mobile Devices (Subcategory - leaf node)
        mobile_devices = Category(
            serviceID=it.id,
            name="Mobile Devices",
            description="Assistance with mobile devices, tablets, and smartphones",
            parentID=hardware_devices.id,
            color="text-pink-500",
            icon="Smartphone",
        )
        session.add(mobile_devices)
        session.commit()

        # ===== 2. Network & Connectivity (Main Category) =====
        network_connectivity = Category(
            serviceID=it.id,
            name="Network & Connectivity",
            description="Assistance with network access, VPN, and Wi-Fi connectivity issues.",
            parentID=None,
            color="text-blue-500",
            icon="Wifi",
        )
        session.add(network_connectivity)
        session.commit()
        session.refresh(network_connectivity)

        # Subcategories of Network & Connectivity
        network_subs = [
            Category(
                serviceID=it.id,
                name="VPN Configuration",
                description="Setup, troubleshooting, and credential updates for VPN access to corporate networks.",
                parentID=network_connectivity.id,
                color="text-indigo-500",
                icon="Shield",
            ),
            Category(
                serviceID=it.id,
                name="Wi-Fi Access & Performance",
                description="Issues related to Wi-Fi connectivity, speed, or authentication in the company network.",
                parentID=network_connectivity.id,
                color="text-sky-500",
                icon="Router",
            ),
            Category(
                serviceID=it.id,
                name="Network Drive & Shared Folders",
                description="Access, permission requests, or connection issues with shared drives or folders.",
                parentID=network_connectivity.id,
                color="text-cyan-600",
                icon="FolderOpen",
            ),
        ]
        session.add_all(network_subs)
        session.commit()

        # ===== 3. Software & Applications (Main Category) =====
        software_apps = Category(
            serviceID=it.id,
            name="Software & Applications",
            description="Installation, licensing, and troubleshooting for software and tools.",
            parentID=None,
            color="text-green-500",
            icon="AppWindow",
        )
        session.add(software_apps)
        session.commit()
        session.refresh(software_apps)

        # Subcategories of Software & Applications
        software_subs = [
            Category(
                serviceID=it.id,
                name="Software Installation & Updates",
                description="Requests to install, update, or repair approved company software and tools.",
                parentID=software_apps.id,
                color="text-emerald-500",
                icon="Download",
            ),
            Category(
                serviceID=it.id,
                name="License Management",
                description="Activation, renewal, or transfer of software licenses within the organization.",
                parentID=software_apps.id,
                color="text-lime-500",
                icon="KeyRound",
            ),
            Category(
                serviceID=it.id,
                name="Application Access & Permissions",
                description="Issues accessing internal tools or requesting new application permissions.",
                parentID=software_apps.id,
                color="text-teal-500",
                icon="LockKeyhole",
            ),
        ]
        session.add_all(software_subs)
        session.commit()

        # ===== 4. Security & Access (Main Category) =====
        security_access = Category(
            serviceID=it.id,
            name="Security & Access",
            description="Account security, password resets, and access management",
            parentID=None,
            color="text-purple-600",
            icon="ShieldCheck",
        )
        session.add(security_access)
        session.commit()
        session.refresh(security_access)

        # Subcategories of Security & Access
        security_subs = [
            Category(
                serviceID=it.id,
                name="Password Reset",
                description="Reset forgotten passwords for company accounts and systems.",
                parentID=security_access.id,
                color="text-purple-500",
                icon="KeySquare",
            ),
            Category(
                serviceID=it.id,
                name="Account Lockout",
                description="Unlock accounts that have been locked due to failed login attempts.",
                parentID=security_access.id,
                color="text-violet-500",
                icon="LockOpen",
            ),
            Category(
                serviceID=it.id,
                name="Multi-Factor Authentication",
                description="Setup or troubleshoot MFA/2FA for enhanced account security.",
                parentID=security_access.id,
                color="text-indigo-600",
                icon="Fingerprint",
            ),
        ]
        session.add_all(security_subs)
        session.commit()

        # ===== 5. Email & Communication (Main Category) =====
        email_comm = Category(
            serviceID=it.id,
            name="Email & Communication",
            description="Email issues, calendar problems, and communication tools",
            parentID=None,
            color="text-rose-600",
            icon="Mail",
        )
        session.add(email_comm)
        session.commit()
        session.refresh(email_comm)

        # Subcategories of Email & Communication
        email_subs = [
            Category(
                serviceID=it.id,
                name="Email Access Issues",
                description="Cannot access email, sync problems, or configuration issues.",
                parentID=email_comm.id,
                color="text-rose-500",
                icon="MailWarning",
            ),
            Category(
                serviceID=it.id,
                name="Calendar & Scheduling",
                description="Calendar sync issues, meeting invites, or shared calendar problems.",
                parentID=email_comm.id,
                color="text-pink-600",
                icon="Calendar",
            ),
            Category(
                serviceID=it.id,
                name="Messaging & Chat",
                description="Issues with Teams, Slack, or other messaging platforms.",
                parentID=email_comm.id,
                color="text-fuchsia-500",
                icon="MessageSquare",
            ),
        ]
        session.add_all(email_subs)
        session.commit()

        # ============================================================
        # 1. Identity & Access Management
        # ============================================================
        iam = get_service("Identity & Access Management")
        if iam:
            iam_cats = {
                "User Account Management": Category(
                    serviceID=iam.id,
                    name="User Account Management",
                    description="Account creation, update and deactivation workflows.",
                    parentID=None,
                    color="text-purple-500",
                    icon="UserCog",
                ),
                "Access Permissions": Category(
                    serviceID=iam.id,
                    name="Access Permissions",
                    description="Permissions, group assignment, role updates.",
                    parentID=None,
                    color="text-purple-400",
                    icon="LockKeyhole",
                ),
                "Credential Management": Category(
                    serviceID=iam.id,
                    name="Credential Management",
                    description="Password resets, MFA enrollment, token problems.",
                    parentID=None,
                    color="text-purple-300",
                    icon="KeySquare",
                ),
                "Security & Compliance Checks": Category(
                    serviceID=iam.id,
                    name="Security & Compliance Checks",
                    description="Access audits, privilege reviews.",
                    parentID=None,
                    color="text-purple-600",
                    icon="ShieldCheck",
                ),
            }

            session.add_all(iam_cats.values())
            session.commit()

            # Subcategories
            session.add_all(
                [
                    # User account
                    Category(
                        serviceID=iam.id,
                        name="Create New Account",
                        description="Provision a new user account.",
                        parentID=iam_cats["User Account Management"].id,
                        color="text-purple-200",
                        icon="UserPlus",
                    ),
                    Category(
                        serviceID=iam.id,
                        name="Update Account Details",
                        description="Modify name, department or contact information.",
                        parentID=iam_cats["User Account Management"].id,
                        color="text-purple-200",
                        icon="Pencil",
                    ),
                    Category(
                        serviceID=iam.id,
                        name="Deactivate Account",
                        description="Remove or disable an account.",
                        parentID=iam_cats["User Account Management"].id,
                        color="text-purple-200",
                        icon="UserX",
                    ),
                    # Permissions
                    Category(
                        serviceID=iam.id,
                        name="Request Application Access",
                        description="Request access to an internal system or application.",
                        parentID=iam_cats["Access Permissions"].id,
                        color="text-purple-200",
                        icon="KeyRound",
                    ),
                    Category(
                        serviceID=iam.id,
                        name="Modify Permissions",
                        description="Change user's permission sets or roles.",
                        parentID=iam_cats["Access Permissions"].id,
                        color="text-purple-200",
                        icon="SlidersHorizontal",
                    ),
                    # Credentials
                    Category(
                        serviceID=iam.id,
                        name="Reset Password",
                        description="Reset or unlock user credentials.",
                        parentID=iam_cats["Credential Management"].id,
                        color="text-purple-200",
                        icon="Key",
                    ),
                    Category(
                        serviceID=iam.id,
                        name="MFA Enrollment",
                        description="Enroll or troubleshoot MFA setup.",
                        parentID=iam_cats["Credential Management"].id,
                        color="text-purple-200",
                        icon="Fingerprint",
                    ),
                    # Audits
                    Category(
                        serviceID=iam.id,
                        name="Access Audit Review",
                        description="Review user access and permissions.",
                        parentID=iam_cats["Security & Compliance Checks"].id,
                        color="text-purple-200",
                        icon="SearchCheck",
                    ),
                ]
            )
            session.commit()

        # ============================================================
        # 2. Business Applications Support
        # ============================================================
        bas = get_service("Business Applications Support")
        if bas:
            bas_main = {
                "ERP Support": Category(
                    serviceID=bas.id,
                    name="ERP Support",
                    description="Issues, integrations and modules of ERP systems.",
                    parentID=None,
                    color="text-cyan-500",
                    icon="Workflow",
                ),
                "CRM Support": Category(
                    serviceID=bas.id,
                    name="CRM Support",
                    description="CRM dashboards, reports and data issues.",
                    parentID=None,
                    color="text-cyan-400",
                    icon="BarChart",
                ),
                "HR Systems": Category(
                    serviceID=bas.id,
                    name="HR Systems",
                    description="Employee data, payroll and timesheets.",
                    parentID=None,
                    color="text-cyan-600",
                    icon="Users",
                ),
                "Finance & Accounting": Category(
                    serviceID=bas.id,
                    name="Finance & Accounting",
                    description="Invoices, reconciliation and exports.",
                    parentID=None,
                    color="text-cyan-700",
                    icon="FileSpreadsheet",
                ),
                "Project Management Tools": Category(
                    serviceID=bas.id,
                    name="Project Management Tools",
                    description="Boards, automations and workflows.",
                    parentID=None,
                    color="text-cyan-300",
                    icon="Kanban",
                ),
            }

            session.add_all(bas_main.values())
            session.commit()

            # Subcategories
            session.add_all(
                [
                    # ERP
                    Category(
                        serviceID=bas.id,
                        name="ERP Access Request",
                        description="Grant or modify ERP access.",
                        parentID=bas_main["ERP Support"].id,
                        color="text-cyan-200",
                        icon="KeyRound",
                    ),
                    Category(
                        serviceID=bas.id,
                        name="ERP Module Issue",
                        description="Issue in a specific menu/module.",
                        parentID=bas_main["ERP Support"].id,
                        color="text-cyan-200",
                        icon="Bug",
                    ),
                    # CRM
                    Category(
                        serviceID=bas.id,
                        name="CRM Access Request",
                        description="Access to CRM tools.",
                        parentID=bas_main["CRM Support"].id,
                        color="text-cyan-200",
                        icon="Key",
                    ),
                    Category(
                        serviceID=bas.id,
                        name="CRM Data Correction",
                        description="Correct wrong lead or contact info.",
                        parentID=bas_main["CRM Support"].id,
                        color="text-cyan-200",
                        icon="ClipboardEdit",
                    ),
                    # HR Systems
                    Category(
                        serviceID=bas.id,
                        name="Attendance Correction",
                        description="Fix attendance/punch errors.",
                        parentID=bas_main["HR Systems"].id,
                        color="text-cyan-200",
                        icon="Clock",
                    ),
                    # Finance
                    Category(
                        serviceID=bas.id,
                        name="Invoice Issue",
                        description="Problem with invoice import/export.",
                        parentID=bas_main["Finance & Accounting"].id,
                        color="text-cyan-200",
                        icon="FileWarning",
                    ),
                    # PM Tools
                    Category(
                        serviceID=bas.id,
                        name="Board Issue",
                        description="Problem with project boards.",
                        parentID=bas_main["Project Management Tools"].id,
                        color="text-cyan-200",
                        icon="LayoutGrid",
                    ),
                ]
            )
            session.commit()

        # ============================================================
        # 3. Employee Onboarding & Offboarding
        # ============================================================
        eoo = get_service("Employee Onboarding & Offboarding")
        if eoo:
            eoo_main = {
                "Onboarding Preparation": Category(
                    serviceID=eoo.id,
                    name="Onboarding Preparation",
                    description="Preparation of equipment and accounts.",
                    parentID=None,
                    color="text-emerald-500",
                    icon="Laptop",
                ),
                "Access Setup": Category(
                    serviceID=eoo.id,
                    name="Access Setup",
                    description="Access to systems and groups.",
                    parentID=None,
                    color="text-emerald-400",
                    icon="KeyRound",
                ),
                "Offboarding Execution": Category(
                    serviceID=eoo.id,
                    name="Offboarding Execution",
                    description="Account removal, device return.",
                    parentID=None,
                    color="text-emerald-600",
                    icon="ClipboardX",
                ),
                "Internal Mobility": Category(
                    serviceID=eoo.id,
                    name="Internal Mobility",
                    description="Move to new department or role.",
                    parentID=None,
                    color="text-emerald-300",
                    icon="UserSwitch",
                ),
            }

            session.add_all(eoo_main.values())
            session.commit()

            # Subcategories
            session.add_all(
                [
                    Category(
                        serviceID=eoo.id,
                        name="Prepare Laptop & Equipment",
                        description="Laptop setup for new employee.",
                        parentID=eoo_main["Onboarding Preparation"].id,
                        color="text-emerald-200",
                        icon="Laptop",
                    ),
                    Category(
                        serviceID=eoo.id,
                        name="Create Email & Accounts",
                        description="Email and application accounts.",
                        parentID=eoo_main["Onboarding Preparation"].id,
                        color="text-emerald-200",
                        icon="MailPlus",
                    ),
                    Category(
                        serviceID=eoo.id,
                        name="Revoke User Access",
                        description="Remove all access rights.",
                        parentID=eoo_main["Offboarding Execution"].id,
                        color="text-emerald-200",
                        icon="UserX",
                    ),
                ]
            )
            session.commit()

        # ============================================================
        # 4. Telecommunications
        # ============================================================
        tel = get_service("Telecommunications")
        if tel:
            tel_main = {
                "Mobile Devices": Category(
                    serviceID=tel.id,
                    name="Mobile Devices",
                    description="Phones, tablets, accessories.",
                    parentID=None,
                    color="text-pink-500",
                    icon="Smartphone",
                ),
                "SIM Cards & Plans": Category(
                    serviceID=tel.id,
                    name="SIM Cards & Plans",
                    description="SIM activation, plan changes.",
                    parentID=None,
                    color="text-pink-400",
                    icon="CardSim",
                ),
                "VoIP & PBX": Category(
                    serviceID=tel.id,
                    name="VoIP & PBX",
                    description="Extensions, voicemail, routing.",
                    parentID=None,
                    color="text-pink-600",
                    icon="PhoneCall",
                ),
                "Conference Equipment": Category(
                    serviceID=tel.id,
                    name="Conference Equipment",
                    description="Headsets, room equipment.",
                    parentID=None,
                    color="text-pink-300",
                    icon="Headphones",
                ),
            }

            session.add_all(tel_main.values())
            session.commit()

            session.add_all(
                [
                    Category(
                        serviceID=tel.id,
                        name="New Mobile Device Request",
                        description="Request a new phone or device.",
                        parentID=tel_main["Mobile Devices"].id,
                        color="text-pink-200",
                        icon="Smartphone",
                    ),
                    Category(
                        serviceID=tel.id,
                        name="Lost or Stolen Device",
                        description="Security and replacement procedure.",
                        parentID=tel_main["Mobile Devices"].id,
                        color="text-pink-200",
                        icon="AlertTriangle",
                    ),
                ]
            )
            session.commit()

        # ============================================================
        # 5. Knowledge & Documentation Management
        # ============================================================
        kdm = get_service("Knowledge & Documentation Management")
        if kdm:
            kdm_main = {
                "New Documentation": Category(
                    serviceID=kdm.id,
                    name="New Documentation",
                    description="Create new guides or procedures.",
                    parentID=None,
                    color="text-indigo-500",
                    icon="FilePlus",
                ),
                "Documentation Update": Category(
                    serviceID=kdm.id,
                    name="Documentation Update",
                    description="Update existing content.",
                    parentID=None,
                    color="text-indigo-400",
                    icon="FileEdit",
                ),
                "Document Access": Category(
                    serviceID=kdm.id,
                    name="Document Access",
                    description="Access requests & permissions.",
                    parentID=None,
                    color="text-indigo-600",
                    icon="FolderOpen",
                ),
                "Archive & Governance": Category(
                    serviceID=kdm.id,
                    name="Archive & Governance",
                    description="Historic versions, retirement.",
                    parentID=None,
                    color="text-indigo-700",
                    icon="Archive",
                ),
            }

            session.add_all(kdm_main.values())
            session.commit()

        # ============================================================
        # 6. Asset Management
        # ============================================================
        asm = get_service("Asset Management")
        if asm:
            asm_main = {
                "Asset Inventory": Category(
                    serviceID=asm.id,
                    name="Asset Inventory",
                    description="Registration & updates of IT assets.",
                    parentID=None,
                    color="text-amber-500",
                    icon="ClipboardList",
                ),
                "Asset Assignment": Category(
                    serviceID=asm.id,
                    name="Asset Assignment",
                    description="Assign, transfer or return equipment.",
                    parentID=None,
                    color="text-amber-400",
                    icon="UserCheck",
                ),
                "Asset Lifecycle": Category(
                    serviceID=asm.id,
                    name="Asset Lifecycle",
                    description="Lifecycle, EOL, repairs and disposal.",
                    parentID=None,
                    color="text-amber-600",
                    icon="Recycle",
                ),
                "Audits & Compliance": Category(
                    serviceID=asm.id,
                    name="Audits & Compliance",
                    description="Asset tracking, compliance and audits.",
                    parentID=None,
                    color="text-amber-700",
                    icon="SearchCheck",
                ),
            }

            session.add_all(asm_main.values())
            session.commit()

            session.add_all(
                [
                    Category(
                        serviceID=asm.id,
                        name="Register New Asset",
                        description="Add new IT asset to inventory.",
                        parentID=asm_main["Asset Inventory"].id,
                        color="text-amber-200",
                        icon="PlusSquare",
                    ),
                    Category(
                        serviceID=asm.id,
                        name="Assign Asset to User",
                        description="Allocate an asset to an employee.",
                        parentID=asm_main["Asset Assignment"].id,
                        color="text-amber-200",
                        icon="UserPlus",
                    ),
                    Category(
                        serviceID=asm.id,
                        name="Asset Decommission",
                        description="Remove asset from active service.",
                        parentID=asm_main["Asset Lifecycle"].id,
                        color="text-amber-200",
                        icon="Trash2",
                    ),
                    Category(
                        serviceID=asm.id,
                        name="Physical Asset Audit",
                        description="Check physical presence of asset.",
                        parentID=asm_main["Audits & Compliance"].id,
                        color="text-amber-200",
                        icon="Search",
                    ),
                ]
            )
            session.commit()

        # ============================================================
        # ===================== FINAL PRINT ===========================
        # ============================================================
        total_categories = len(session.exec(select(Category)).all())
        print(f"✓ Created {total_categories} categories organized hierarchically")
        print("  - Hardware & Devices (with Computers & Laptops and subcategories)")
        print("  - Network & Connectivity (with 3 subcategories)")
        print("  - Software & Applications (with 3 subcategories)")
        print("  - Security & Access (with 3 subcategories)")
        print("  - Email & Communication (with 3 subcategories)")
        print("  - Identity & Access Management (accounts, permissions, credentials, audits)")
        print("  - Business Applications Support (ERP, CRM, HR, Finance, PM tools)")
        print("  - Employee Onboarding & Offboarding (onboarding, offboarding, mobility)")
        print("  - Telecommunications (mobile, SIM, VoIP, conference)")
        print("  - Knowledge & Documentation Management (docs, access, governance)")
        print("  - Asset Management (inventory, assignment, lifecycle, audits)")
        

        
async def seed_users():
    """Create mock users in Keycloak"""
    user_service = UserService()
    worker_profile_service = WorkerProfileService()
    
    with Session(engine) as session:

      
        # Get organization (the first existing one)
        org = session.exec(select(Organization)).first()
        if not org:
            print("No organization found. Run seed_organizations first.")
            return

        # List of mock users with final roles
        mock_users = [
            UserCreate(
                username="maria.silva",
                email="quickdesk11@gmail.com",  #senha emaail -> quickdesk123!
                firstName="Maria",
                lastName="Silva",
                enabled=True,
                emailVerified=True,
                password="Test123!",
                role=RoleEnum.ORG_ADMIN
            ),
            UserCreate(
                username="joao.costa",
                email="joao.costa@example.com",
                firstName="João",
                lastName="Costa",
                enabled=True,
                emailVerified=True,
                password="Test123!",
                role=RoleEnum.ORG_WORKER
            ),
            UserCreate(
                username="ana.santos",
                email="helpdeskpei87@gmail.com", #senha email -> N6.+K4_PdoyV
                firstName="Ana",
                lastName="Santos",
                enabled=True,
                emailVerified=True,
                password="Test123!",
                role=RoleEnum.ORG_WORKER
            ),
            UserCreate(
                username="pedro.ferreira",
                email="quickdeskuser@outlook.com",  #senha email -> Teste123!
                firstName="pedro",
                lastName="ferreira",
                enabled=True,
                emailVerified=True,
                password="Test123!",
                role=RoleEnum.USER
            )
        ]

        for user_data in mock_users:

            kc_user = user_service.create_user_in_keycloak(user_data)
            
            if kc_user is None:
                print(f"✗ Failed to create user {user_data.username} in Keycloak")
                continue
            
            if user_data.role == RoleEnum.ORG_WORKER:
                try:
                    worker_profile_service.create_profile(
                        session=session,
                        data=WorkerProfileCreate(
                            workerID=kc_user.userID,
                            workerName=f"{user_data.firstName} {user_data.lastName}",
                            organizationID=org.id,
                        ),
                    )
                    print(f"✓ WorkerProfile criado para {user_data.username}")
                except Exception as e:
                    print(f"✗ Erro ao criar WorkerProfile para {user_data.username}: {e}")

        print("✓ Users successfully created in Keycloak.")
        
        
# async def seed_form_submissions():
#     """
#     Create form submissions for users with RoleEnum.USER.
#     Tickets are automatically created by the form submissions service.
#     """
#     from src.core.mongo import mongo_db
    
#     user_service = UserService()
#     form_service = FormService(forms=mongo_db["forms"], fields=mongo_db["form_fields"])
#     submission_service = FormSubmissionService(
#         submissions=mongo_db["form_submissions"],
#         forms=mongo_db["forms"],
#         fields=mongo_db["form_fields"],
#         formService=form_service
#     )
    
#     with Session(engine) as session:

#         # ---------------------------------------------------------
#         # 1. Check if submissions already exist
#         # ---------------------------------------------------------
#         existing_submissions = await mongo_db["form_submissions"].find_one({})
#         if existing_submissions:
#             print("✓ Form submissions already exist, skipping...")
#             return

#         # ---------------------------------------------------------
#         # 2. Get all users with role USER
#         # ---------------------------------------------------------
#         users_db = user_service.get_all_users_in_organization(session=session, organization_id=1)

#         if not users_db:
#             print("No users found in the database.")
#             return
        
#         user_creators = []
        
#         for u in users_db:
#             keycloak_user = user_service.get_user_from_keycloak(str(u.userID))
            
#             if not keycloak_user:
#                 print(f"User {u.userID} does not exist in Keycloak — skipped.")
#                 continue
            
#             user_role = user_service.get_user_role_from_keycloak_by_user_id(keycloak_user.userID)
            
#             if RoleEnum.USER == user_role:
#                 user_creators.append(u)

#         if not user_creators:
#             print("No USER with role USER found in Keycloak.")
#             return

#         # ---------------------------------------------------------
#         # 3. Get available services and categories
#         # ---------------------------------------------------------
#         services = session.exec(select(Service)).all()
#         categories = session.exec(select(Category)).all()

#         if not services or not categories:
#             print("Services or categories not found")
#             return
        
#         # Only leaf categories (without children)
#         leaf_categories = []
#         for cat in categories:
#             has_children = session.exec(
#                 select(Category).where(Category.parentID == cat.id)
#             ).first()
#             if not has_children:
#                 leaf_categories.append(cat)
        
#         if not leaf_categories:
#             print("No leaf categories found.")
#             return
        
#         cats_by_service = {}
#         for c in leaf_categories:
#             cats_by_service.setdefault(c.serviceID, []).append(c)

#         # ---------------------------------------------------------
#         # 4. Create form submissions (which will create tickets automatically)
#         # ---------------------------------------------------------
#         print(f"\n=== Creating form submissions for {len(user_creators)} users ===\n")
        
#         total_created = 0
        
#         for user in user_creators:
#             user_info = session.exec(select(UserInfo).where(UserInfo.id == user.userID)).first()
#             if not user_info:
#                 print(f"UserInfo not found for {user.userID}")
#                 continue
                
#             print(f"\nCreating submissions for {user.firstName} {user.lastName}...")

#             for i in range(10):
#                 try:
#                     # Choose service rotationally
#                     service = services[(hash(str(user.userID)) + i) % len(services)]

#                     # Categories of the service
#                     service_categories = cats_by_service.get(service.id, [])

#                     if not service_categories:
#                         print(f"Service {service.name} has no leaf categories — skipped.")
#                         continue

#                     # Choose a different category for each submission
#                     category = service_categories[i % len(service_categories)]
                    
#                     # Fetch form for this category
#                     form = await form_service.get_form_by_category(category.id)
                    
#                     if not form:
#                         print(f"Form not found for category '{category.name}' — skipped.")
#                         continue
                    
#                     # Get form fields
#                     form_fields = await form_service.get_fields_by_form(str(form.id))
                    
#                     if not form_fields:
#                         print(f"Fields not found for form {form.id} — skipped.")
#                         continue
                    
#                     # Create responses using default field values (only non-FILE and required fields)
#                     responses = []
#                     for field in form_fields:
#                         # Skip file fields in seed
#                         if field.type == FormFieldTypeEnum.FILE:
#                             continue
                        
#                         # Skip non-required fields for simplicity
#                         if not field.required:
#                             continue
                        
#                         # Use defaultValue if exists, otherwise use first option (for SELECT)
#                         value = field.defaultValue
#                         if not value and field.type == FormFieldTypeEnum.SELECT and field.options:
#                             value = field.options[0]
                        
#                         # If still no value, use a simple default
#                         if not value:
#                             if field.type == FormFieldTypeEnum.EMAIL:
#                                 value = f"user{i}@example.com"
#                             elif field.type == FormFieldTypeEnum.CHECKBOX:
#                                 value = True
#                             else:
#                                 value = f"Response for {field.label}"
                        
#                         responses.append(
#                             FormSubmissionItemDTOCreate(
#                                 fieldID=str(field.id),
#                                 value=value
#                             )
#                         )
                    
#                     # Create submission data
#                     submission_data = FormSubmissionCreate(
#                         formID=str(form.id),
#                         organizationID=user_info.organization_id,
#                         serviceID=service.id,
#                         categoryID=category.id,
#                         userID=str(user.userID),
#                         responses=responses
#                     )
                    
#                     # Create the submission (which will create the ticket automatically)
#                     created_submission = await submission_service.create_submission(
#                         data=submission_data,
#                         session=session
#                     )
                    
#                     if created_submission:
#                         total_created += 1
#                         print(f"  ✓ Submission #{i+1} created for '{category.name}' (ticket created automatically)")
#                     else:
#                         print(f"  ✗ Failed to create submission #{i+1}")
                        
#                 except Exception as e:
#                     print(f"  ✗ Error creating submission #{i+1}: {e}")
#                     import traceback
#                     traceback.print_exc()

#     print(f"\n✓ Total of {total_created} form submissions created successfully!")
#     print("  (Tickets were created automatically by the service)")



async def seed_assignments():
    """
    Assign all tickets to users with role ORG_WORKER.
    Each ticket receives a worker (in round-robin).
    """
    user_service = UserService()
    assignment_service = TicketAssignmentService()

    with Session(engine) as session:

        # ------------------------------------------
        # 1. Get UsersInfo from database
        # ------------------------------------------
        users_db = user_service.get_all_users_in_organization(session=session, organization_id=1)

        if not users_db:
            print("No users found in DB.")
            return

        # ------------------------------------------
        # 2. Filter who has role ORG_WORKER in Keycloak
        # ------------------------------------------
        workers = []

        for u in users_db:

            kc_user = user_service.get_user_from_keycloak(str(u.userID))
            if not kc_user:
                print(f"User {u.userID} does not exist in Keycloak — skipped.")
                continue

            role = user_service.get_user_role_from_keycloak_by_user_id(kc_user.userID)

            if RoleEnum.ORG_WORKER == role:
                workers.append(u)

        if not workers:
            print("No ORG_WORKER found in Keycloak.")
            return

        print(f"\nWorkers found: {len(workers)}")

        # ------------------------------------------
        # 3. Get all existing tickets
        # ------------------------------------------
        tickets = session.exec(select(TicketBase)).all()

        if not tickets:
            print("No tickets found to assign.")
            return

        print(f"Total tickets found: {len(tickets)}")

        # ------------------------------------------
        # 4. Assign tickets
        # ------------------------------------------
        
        # if session.exec(select(TicketAssignment)).first():
        #     print("✓ Assignments already exist, skipping...")
        #     return
        for i, ticket in enumerate(tickets):

            worker = workers[i % len(workers)]  # round-robin
            worker_name=f"{worker.firstName} {worker.lastName}"
            data = TicketAssignmentCreate(
                ticketId=ticket.id,
                assignedTo=worker.userID,
                assignedWorkerName=worker_name
            )

            assigned = assignment_service.assign_ticket(
                session=session,
                data=data,
                
            )

            if assigned:
                print(f"Ticket {ticket.id} assigned to worker {worker.userID} {worker_name}")
            else:
                print(f"Failed to assign ticket {ticket.id}")

    print("\nAssignments seed completed successfully.")


async def seed_form_fields():
    # Import mongo_db the same way routers use
    from src.core.mongo import mongo_db
    
    # Create FormFieldService with the correct collection (not the entire db)
    form_field_service = FormFieldService(mongo_db["form_fields"])
    
    # Check if fields already exist
    existing_fields = await form_field_service.list_fields()
    if existing_fields:
        print(f"✓ {len(existing_fields)} form fields already exist, skipping...")        
        return

    with Session(engine) as session:
        # Get all leaf categories (without children)
        all_categories = session.exec(select(Category)).all()
        
        leaf_categories = []
        for cat in all_categories:
            # Check if category has no children
            has_children = session.exec(
                select(Category).where(Category.parentID == cat.id)
            ).first()
            if not has_children:
                leaf_categories.append(cat)
        
        if not leaf_categories:
            print("No leaf categories found.")
            return

        print(f"Creating form fields for {len(leaf_categories)} leaf categories...")
        
        # Dictionary with specific fields per category
        category_fields = {
            "Hardware Repair": [
                FormFieldCreate(
                    name="device_type",
                    label="Device Type",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Laptop", "Desktop", "Monitor", "Keyboard", "Mouse"],
                    order=1,
                ),
                FormFieldCreate(
                    name="issue_description",
                    label="Issue Description",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=True,
                    order=2,
                ),
                FormFieldCreate(
                    name="asset_tag",
                    label="Asset Tag",
                    type=FormFieldTypeEnum.TEXT,
                    required=False,
                    order=3,
                ),
                FormFieldCreate(
                    name="photo_of_issue",
                    label="Photo of Issue",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=4,
                    description="Upload an image of the issue (optional)"
                ),
            ],

            "OS & Updates": [
                FormFieldCreate(
                    name="operating_system",
                    label="Operating System",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Windows 10", "Windows 11", "macOS", "Linux"],
                    order=1,
                ),
                FormFieldCreate(
                    name="issue_type",
                    label="Issue Type",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Installation", "Update Failed", "Drivers", "Activation", "Other"],
                    order=2,
                ),
                FormFieldCreate(
                    name="error_message",
                    label="Error Message",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=False,
                    order=3,
                ),
                FormFieldCreate(
                    name="screenshot",
                    label="Error Screenshot",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=4,
                    description="Optional — upload a screenshot of the error"
                ),
            ],

            "Password Reset": [
                FormFieldCreate(
                    name="account_email",
                    label="Account Email",
                    type=FormFieldTypeEnum.EMAIL,
                    required=True,
                    order=1,
                ),
                FormFieldCreate(
                    name="system_name",
                    label="System/Application",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Email", "ERP", "CRM", "VPN", "Windows/AD", "Other"],
                    order=2,
                ),
                FormFieldCreate(
                    name="urgency",
                    label="Urgency",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Low", "Medium", "High", "Critical"],
                    order=3,
                ),
                FormFieldCreate(
                    name="evidence",
                    label="Evidence (optional)",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=4,
                ),
            ],

            "VPN Configuration": [
                FormFieldCreate(
                    name="vpn_client",
                    label="VPN Client",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Cisco AnyConnect", "OpenVPN", "FortiClient", "Other"],
                    order=1,
                ),
                FormFieldCreate(
                    name="connection_error",
                    label="Connection Error",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=True,
                    order=2,
                ),
                FormFieldCreate(
                    name="log_file",
                    label="VPN Log (optional)",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=3,
                ),
            ],

            "Email Access Issues": [
                FormFieldCreate(
                    name="email_client",
                    label="Email Client",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["Outlook Desktop", "Outlook Web", "Gmail", "Mobile", "Other"],
                    order=1,
                ),
                FormFieldCreate(
                    name="problem_description",
                    label="Problem Description",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=True,
                    order=2,
                ),
                FormFieldCreate(
                    name="screenshot",
                    label="Problem Screenshot",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=3,
                ),
            ],

            "Software Installation & Updates": [
                FormFieldCreate(
                    name="software_name",
                    label="Software Name",
                    type=FormFieldTypeEnum.TEXT,
                    required=True,
                    order=1,
                ),
                FormFieldCreate(
                    name="request_type",
                    label="Request Type",
                    type=FormFieldTypeEnum.SELECT,
                    required=True,
                    options=["New Installation", "Update", "Reinstallation", "Repair"],
                    order=2,
                ),
                FormFieldCreate(
                    name="business_justification",
                    label="Business Justification",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=True,
                    order=3,
                ),
                FormFieldCreate(
                    name="attachment",
                    label="Attachment (installer, license, etc.)",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=4,
                ),
            ],

            "Create New Account": [
                FormFieldCreate(
                    name="full_name",
                    label="Full Name",
                    type=FormFieldTypeEnum.TEXT,
                    required=True,
                    order=1,
                ),
                FormFieldCreate(
                    name="department",
                    label="Department",
                    type=FormFieldTypeEnum.TEXT,
                    required=True,
                    order=2,
                ),
                FormFieldCreate(
                    name="job_title",
                    label="Job Title",
                    type=FormFieldTypeEnum.TEXT,
                    required=True,
                    order=3,
                ),
                FormFieldCreate(
                    name="manager_email",
                    label="Manager Email",
                    type=FormFieldTypeEnum.EMAIL,
                    required=True,
                    order=4,
                ),
                FormFieldCreate(
                    name="id_scan",
                    label="ID Document (optional)",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=5,
                ),
            ],

            "default": [
                FormFieldCreate(
                    name="subject",
                    label="Subject",
                    type=FormFieldTypeEnum.TEXT,
                    required=True,
                    order=1,
                ),
                FormFieldCreate(
                    name="description",
                    label="Description",
                    type=FormFieldTypeEnum.TEXTAREA,
                    required=True,
                    order=2,
                ),

                FormFieldCreate(
                    name="attachment",
                    label="Attachment (optional)",
                    type=FormFieldTypeEnum.FILE,
                    required=False,
                    order=4,
                ),
            ],
        }

        
        created_count = 0
        category_field_ids = {}  # Store field IDs per category
        
        for category in leaf_categories:
            # Get specific fields or use defaults
            fields_template = category_fields.get(category.name, category_fields["default"])
            
            category_created_fields = []
            for field_data in fields_template:
                try:
                    # Use FormFieldService to create the field
                    created_field = await form_field_service.create_field(field_data)
                    
                    if created_field:
                        created_count += 1
                        category_created_fields.append(created_field.id)
                        print(f"✓ Field '{field_data.label}' created for category '{category.name}'")
                    else:
                        print(f"✗ Failed to create field '{field_data.label}' for '{category.name}'")
                except Exception as e:
                    print(f"✗ Error creating field '{field_data.label}': {e}")
            
            # Store created field IDs for this category
            if category_created_fields:
                category_field_ids[category.id] = category_created_fields
        
        print(f"\n✓ Total of {created_count} form fields created successfully!")
        
        # Create forms for each category
        print(f"\nCreating forms for {len(category_field_ids)} categories...")
        try:
            await seed_forms_using_form_field_ids(category_field_ids, session)
        except Exception as e:
            print(f"✗ Error creating forms: {e}")
            import traceback
            traceback.print_exc()

async def seed_forms_using_form_field_ids(form_field_ids_by_category: dict[int, list[str]], session: Session):
    from src.core.mongo import mongo_db
    
    print(f"Starting form creation for {len(form_field_ids_by_category)} categories...")
    
    form_service = FormService(
        forms=mongo_db["forms"],
        fields=mongo_db["form_fields"]
    )

    created_forms_count = 0
    for category_id, field_ids in form_field_ids_by_category.items():
        try:
            service_id = session.exec(
                select(Category.serviceID).where(Category.id == category_id)
            ).first()
            
            category_name = session.exec(
                select(Category.name).where(Category.id == category_id)
            ).first()
            
            if not service_id or not category_name:
                print(f"✗ Category {category_id} not found")
                continue
            
            form_data = FormCreate(
                organizationID=1,
                serviceID=service_id,
                categoryID=category_id,
                name=f"Form - {category_name}",
                description=f"Automatic form for category {category_name}",
                fieldIDs=field_ids  # Already strings, no conversion needed
            )
            
            created_form = await form_service.create_form(form_data)
            if created_form:
                created_forms_count += 1
                print(f"✓ Form created for '{category_name}' (ID: {created_form.id})")
            else:
                print(f"✗ Failed to create form for '{category_name}'")
        except Exception as e:
            print(f"✗ Error creating form for category {category_id}: {e}")
            import traceback
            traceback.print_exc()
    
    print(f"\n✓ Total of {created_forms_count} forms created successfully!")

async def main():
    """Run all seeds in order"""
    print("\nStarting database population...\n")
    
    await seed_organizations()
    await seed_services()
    await seed_categories()
    await seed_users()
    await seed_form_fields()
    #await seed_form_submissions()  # Replaces seed_tickets - creates submissions that generate tickets automatically
    #await seed_assignments()

    print("\nDatabase populated successfully!\n")


if __name__ == "__main__":
    asyncio.run(main())