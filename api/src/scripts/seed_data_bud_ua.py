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
from src.services.workerProfileService import WorkerProfileService
from src.models.worker_specialization import WorkerProfileCreate

from src.models.forms import FormFieldCreate, FormFieldRead, FormFieldUpdate, FormField, FormCreate, FormSubmissionCreate, FormSubmissionItemDTOCreate
from bson import ObjectId as PyObjectId
from src.Enums.FormFieldTypeEnum import FormFieldTypeEnum
from src.scripts.seed_sla_rules import seed_sla_rules


import requests
import os
import re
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
    """Create initial services for the university context"""
    with Session(engine) as session:
        # Check if active services already exist
        existing = session.exec(
            select(Service).where(Service.isActive == True)
        ).first()
        if existing:
            print("✓ Services already exist, skipping...")
            return existing

        # If services exist but are soft-deleted, reactivate them
        inactive_services = session.exec(
            select(Service).where(Service.isActive == False)
        ).all()
        if inactive_services:
            for service in inactive_services:
                service.isActive = True
                service.deletedAt = None
                session.add(service)
            session.commit()
            print(f"✓ Reactivated {len(inactive_services)} existing services")
            return inactive_services[0]

        # Get first organization
        org = session.exec(select(Organization)).first()
        if not org:
            print("✗ No organization found. Run seed_organizations first.")
            return

        services = [
            Service(
                organizationID=org.id,
                name="Students",
                description="This service covers student support needs across academic procedures, digital access, financial matters and campus-related requests at the University of Aveiro.",
                color="text-blue-600",
                icon="GraduationCap"
            ),
            Service(
                organizationID=org.id,
                name="Professors",
                description="This service covers support for professors in teaching operations, academic platforms, classroom resources, research support and institutional procedures at the University of Aveiro.",
                color="text-emerald-600",
                icon="BookOpen"
            ),
            Service(
                organizationID=org.id,
                name="Staff",
                description="This service covers support for university staff in internal tools, administrative procedures, human resources matters and workplace-related issues at the University of Aveiro.",
                color="text-amber-600",
                icon="Briefcase"
            )
        ]

        for service in services:
            session.add(service)

        session.commit()

        print(f"✓ Created {len(services)} services:")
        for service in services:
            print(f"  - {service.name}")

        return services[0]

async def seed_categories():
    """Create a realistic hierarchical service catalog for a university helpdesk."""
    with Session(engine) as session:
        existing = session.exec(
            select(Category).where(Category.isActive == True)
        ).first()
        if existing:
            print("✓ Categories already exist, skipping...")
            return

        inactive_categories = session.exec(
            select(Category).where(Category.isActive == False)
        ).all()
        if inactive_categories:
            for category in inactive_categories:
                category.isActive = True
                category.deletedAt = None
                session.add(category)
            session.commit()
            print(f"✓ Reactivated {len(inactive_categories)} existing categories")
            return

        def get_service(name: str):
            return session.exec(
                select(Service).where(
                    Service.name == name,
                    Service.isActive == True,
                )
            ).first()

        def create_category_tree(service_id: int, nodes: list[dict], parent_id=None):
            for node in nodes:
                category = Category(
                    serviceID=service_id,
                    name=node["name"],
                    description=node["description"],
                    parentID=parent_id,
                    color=node.get("color", "text-slate-500"),
                    icon=node.get("icon", "Folder"),
                    isActive=True,
                    deletedAt=None,
                )
                session.add(category)
                session.commit()
                session.refresh(category)

                children = node.get("children", [])
                if children:
                    create_category_tree(service_id, children, category.id)

        students = get_service("Students")
        professors = get_service("Professors")
        staff = get_service("Staff")

        missing_services = []
        if not students:
            missing_services.append("Students")
        if not professors:
            missing_services.append("Professors")
        if not staff:
            missing_services.append("Staff")

        if missing_services:
            print(f"✗ Missing services: {', '.join(missing_services)}. Run seed_services first.")
            return

        students_catalog = [
            {
                "name": "Academic Records and Enrollment",
                "description": "Support for enrollment, course registration, academic records, certificates and formal academic procedures throughout the student lifecycle.",
                "color": "text-blue-600",
                "icon": "GraduationCap",
                "children": [
                    {
                        "name": "Enrollment and Registration",
                        "description": "Requests related to enrollment, semester registration, curricular changes and correction of registration data.",
                        "color": "text-sky-500",
                        "icon": "BookOpenCheck",
                        "children": [
                            {
                                "name": "Enrollment Issue",
                                "description": "Select this category when you cannot complete enrollment, the system blocks registration, or your academic status prevents normal enrollment actions.",
                                "color": "text-sky-400",
                                "icon": "AlertCircle",
                            },
                            {
                                "name": "Course Add/Drop Request",
                                "description": "Select this category to request adding, dropping or replacing course units after the initial registration period or when a curricular adjustment is needed.",
                                "color": "text-sky-400",
                                "icon": "BookMarked",
                            },
                            {
                                "name": "Academic Record Correction",
                                "description": "Select this category to report incorrect personal, curricular or historical information shown in your academic record.",
                                "color": "text-sky-400",
                                "icon": "FilePenLine",
                            },
                        ],
                    },
                    {
                        "name": "Schedules, Exams and Assessments",
                        "description": "Support related to schedules, exam calendars, assessment dates, grade publication and formal review procedures.",
                        "color": "text-indigo-500",
                        "icon": "CalendarDays",
                        "children": [
                            {
                                "name": "Class Schedule Issue",
                                "description": "Select this category when you detect timetable conflicts, incorrect class allocations or missing schedule information for enrolled classes.",
                                "color": "text-indigo-400",
                                "icon": "CalendarRange",
                            },
                            {
                                "name": "Exam Schedule Clarification",
                                "description": "Select this category for doubts or problems related to exam dates, rooms, overlaps, missing exam information or special assessment scheduling.",
                                "color": "text-indigo-400",
                                "icon": "ClipboardList",
                            },
                            {
                                "name": "Grade Review Request",
                                "description": "Select this category to request clarification, revision or formal follow-up regarding a published mark, grading element or final result.",
                                "color": "text-indigo-400",
                                "icon": "FileSearch",
                            },
                        ],
                    },
                    {
                        "name": "Certificates and Formal Requests",
                        "description": "Requests for official documents, declarations, transcripts and other institutional confirmations issued by academic services.",
                        "color": "text-violet-500",
                        "icon": "FileBadge",
                        "children": [
                            {
                                "name": "Enrollment Certificate Request",
                                "description": "Select this category to request proof of current enrollment for scholarships, visas, internships, banks or other external entities.",
                                "color": "text-violet-400",
                                "icon": "BadgeCheck",
                            },
                            {
                                "name": "Transcript or Grade Statement Request",
                                "description": "Select this category to request an academic transcript, grade statement or official summary of completed curricular units.",
                                "color": "text-violet-400",
                                "icon": "ScrollText",
                            },
                            {
                                "name": "Other Academic Document Request",
                                "description": "Select this category for official academic documents or declarations that do not fit the standard certificate or transcript requests.",
                                "color": "text-violet-400",
                                "icon": "FileText",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Digital Access and Learning Platforms",
                "description": "Support for student accounts, authentication, institutional email, Moodle, digital classrooms and access to university systems.",
                "color": "text-green-600",
                "icon": "Laptop",
                "children": [
                    {
                        "name": "Account Access and Identity",
                        "description": "Requests related to sign-in issues, password recovery, multifactor authentication and activation of institutional credentials.",
                        "color": "text-emerald-500",
                        "icon": "KeyRound",
                        "children": [
                            {
                                "name": "Student Account Access Issue",
                                "description": "Select this category when you cannot sign in to institutional systems with your student account or receive account-related error messages.",
                                "color": "text-emerald-400",
                                "icon": "LockKeyhole",
                            },
                            {
                                "name": "Password Reset Request",
                                "description": "Select this category when you need to reset, recover or unlock your university password to regain access to services.",
                                "color": "text-emerald-400",
                                "icon": "Key",
                            },
                            {
                                "name": "Multi-Factor Authentication Issue",
                                "description": "Select this category for problems setting up or using two-step verification, authentication apps or verification codes.",
                                "color": "text-emerald-400",
                                "icon": "ShieldCheck",
                            },
                        ],
                    },
                    {
                        "name": "Email and Academic Platforms",
                        "description": "Support for email, Moodle, student portals and other systems used to access classes, content and academic information.",
                        "color": "text-teal-500",
                        "icon": "MonitorPlay",
                        "children": [
                            {
                                "name": "University Email Issue",
                                "description": "Select this category when you cannot access institutional email or experience problems sending, receiving or syncing messages.",
                                "color": "text-teal-400",
                                "icon": "Mail",
                            },
                            {
                                "name": "Moodle Access or Content Issue",
                                "description": "Select this category for missing course pages, inaccessible activities, unavailable resources or other Moodle-related problems.",
                                "color": "text-teal-400",
                                "icon": "BookOpen",
                            },
                            {
                                "name": "Student Portal Issue",
                                "description": "Select this category when a student-facing portal or online academic service displays errors, missing information or unavailable features.",
                                "color": "text-teal-400",
                                "icon": "Globe",
                            },
                        ],
                    },
                    {
                        "name": "Connectivity and Licensed Software",
                        "description": "Support for campus Wi-Fi, remote access tools and software that the university provides to students for study purposes.",
                        "color": "text-cyan-500",
                        "icon": "Wifi",
                        "children": [
                            {
                                "name": "Campus Wi-Fi Access Issue",
                                "description": "Select this category when you cannot connect to campus wireless networks or have unstable access in university spaces.",
                                "color": "text-cyan-400",
                                "icon": "Wifi",
                            },
                            {
                                "name": "VPN or Remote Access Issue",
                                "description": "Select this category for difficulties accessing university systems from outside campus through VPN or other remote access solutions.",
                                "color": "text-cyan-400",
                                "icon": "Shield",
                            },
                            {
                                "name": "Student Software Request or Issue",
                                "description": "Select this category to request access to licensed academic software or report installation, activation or compatibility problems.",
                                "color": "text-cyan-400",
                                "icon": "AppWindow",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Fees, Payments and Financial Matters",
                "description": "Support for tuition, invoices, receipts, payment references, instalment plans, reimbursements and other financial obligations.",
                "color": "text-amber-600",
                "icon": "CreditCard",
                "children": [
                    {
                        "name": "Tuition and Instalment Plans",
                        "description": "Requests related to tuition calculation, due dates, payment plans and outstanding balance clarification.",
                        "color": "text-amber-500",
                        "icon": "BadgeEuro",
                        "children": [
                            {
                                "name": "Tuition Fee Clarification",
                                "description": "Select this category to clarify tuition values, charges, deadlines, exemptions or how your academic situation affects fees.",
                                "color": "text-amber-400",
                                "icon": "CircleDollarSign",
                            },
                            {
                                "name": "Instalment Plan Request",
                                "description": "Select this category to request or regularize a tuition instalment plan, including justification and financial scheduling needs.",
                                "color": "text-amber-400",
                                "icon": "CalendarClock",
                            },
                            {
                                "name": "Outstanding Balance or Payment Block",
                                "description": "Select this category when overdue amounts, payment blocks or account restrictions are preventing academic actions.",
                                "color": "text-amber-400",
                                "icon": "WalletCards",
                            },
                        ],
                    },
                    {
                        "name": "References, Receipts and Reimbursements",
                        "description": "Requests for payment references, receipts, proof of payment validation and reimbursement follow-up.",
                        "color": "text-orange-500",
                        "icon": "Receipt",
                        "children": [
                            {
                                "name": "Payment Reference Request",
                                "description": "Select this category when you need a new payment reference, the reference is invalid or the system did not generate one correctly.",
                                "color": "text-orange-400",
                                "icon": "QrCode",
                            },
                            {
                                "name": "Receipt or Proof of Payment Request",
                                "description": "Select this category to request a receipt, validate a payment already made or obtain financial proof for third parties.",
                                "color": "text-orange-400",
                                "icon": "ReceiptText",
                            },
                            {
                                "name": "Refund or Credit Balance Request",
                                "description": "Select this category to request a reimbursement, follow up a refund or clarify a credit balance in your student account.",
                                "color": "text-orange-400",
                                "icon": "Undo2",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Student Support and Mobility",
                "description": "Support for scholarships, accommodation, mobility, accessibility, well-being and other student assistance programmes.",
                "color": "text-rose-600",
                "icon": "HeartHandshake",
                "children": [
                    {
                        "name": "Scholarships and Financial Support",
                        "description": "Requests related to scholarships, grants, social action and financial support mechanisms for students.",
                        "color": "text-rose-500",
                        "icon": "HandCoins",
                        "children": [
                            {
                                "name": "Scholarship Application Support",
                                "description": "Select this category for doubts, missing documents, deadlines or procedural support regarding scholarship applications.",
                                "color": "text-rose-400",
                                "icon": "FileCheck",
                            },
                            {
                                "name": "Scholarship Payment Issue",
                                "description": "Select this category when a scholarship payment is delayed, missing, incorrect or requires financial clarification.",
                                "color": "text-rose-400",
                                "icon": "PiggyBank",
                            },
                        ],
                    },
                    {
                        "name": "Accommodation, Mobility and Inclusion",
                        "description": "Support for housing, exchange programmes, accessibility arrangements and individual support needs.",
                        "color": "text-pink-500",
                        "icon": "Plane",
                        "children": [
                            {
                                "name": "Accommodation Support Request",
                                "description": "Select this category for matters related to university housing, residence placement, accommodation allocation or housing incidents.",
                                "color": "text-pink-400",
                                "icon": "House",
                            },
                            {
                                "name": "Mobility or Erasmus Request",
                                "description": "Select this category for outgoing or incoming mobility, Erasmus procedures, learning agreements and exchange-related documentation.",
                                "color": "text-pink-400",
                                "icon": "PlaneTakeoff",
                            },
                            {
                                "name": "Accessibility and Inclusion Support",
                                "description": "Select this category to request accommodations, accessibility adjustments or specialized support for inclusive participation in academic life.",
                                "color": "text-pink-400",
                                "icon": "Accessibility",
                            },
                            {
                                "name": "Well-being and Psychological Support Referral",
                                "description": "Select this category when you need guidance, referral or follow-up for psychological, social or well-being support services.",
                                "color": "text-pink-400",
                                "icon": "HeartPulse",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Campus Life and Physical Services",
                "description": "Requests concerning classrooms, campus spaces, cards, library access, maintenance, safety and daily student experience on campus.",
                "color": "text-purple-600",
                "icon": "Building2",
                "children": [
                    {
                        "name": "Classrooms, Library and Study Spaces",
                        "description": "Support for learning spaces, libraries and equipment used in classrooms or study areas.",
                        "color": "text-purple-500",
                        "icon": "School",
                        "children": [
                            {
                                "name": "Classroom Condition Report",
                                "description": "Select this category to report problems with classroom furniture, lighting, climate control, cleanliness or general room usability.",
                                "color": "text-purple-400",
                                "icon": "School",
                            },
                            {
                                "name": "Classroom Equipment Issue",
                                "description": "Select this category when projectors, classroom PCs, audio systems or other teaching equipment are not working properly.",
                                "color": "text-purple-400",
                                "icon": "Monitor",
                            },
                            {
                                "name": "Library Access or Service Issue",
                                "description": "Select this category for library account, borrowing, fines, access control or service availability issues.",
                                "color": "text-purple-400",
                                "icon": "Library",
                            },
                        ],
                    },
                    {
                        "name": "Cards, Access and Campus Operations",
                        "description": "Support for student cards, access permissions, parking, maintenance and essential campus operational services.",
                        "color": "text-fuchsia-500",
                        "icon": "IdCard",
                        "children": [
                            {
                                "name": "Student Card Issue",
                                "description": "Select this category for damaged cards, lost cards, failed validations or requests related to student identification credentials.",
                                "color": "text-fuchsia-400",
                                "icon": "IdCard",
                            },
                            {
                                "name": "Building Access Issue",
                                "description": "Select this category when access to buildings, laboratories, study rooms or authorized spaces is blocked or misconfigured.",
                                "color": "text-fuchsia-400",
                                "icon": "DoorOpen",
                            },
                            {
                                "name": "Campus Maintenance or Safety Report",
                                "description": "Select this category to report maintenance, safety or incident situations in campus facilities, circulation areas or shared spaces.",
                                "color": "text-fuchsia-400",
                                "icon": "ShieldAlert",
                            },
                        ],
                    },
                ],
            },
        ]

        professors_catalog = [
            {
                "name": "Teaching Operations",
                "description": "Support for course setup, teaching schedules, assessments, class records and the operational side of academic delivery.",
                "color": "text-emerald-600",
                "icon": "BookOpen",
                "children": [
                    {
                        "name": "Course Setup and Teaching Load",
                        "description": "Requests related to course units, class allocations, enrolment lists and teaching responsibilities.",
                        "color": "text-emerald-500",
                        "icon": "NotebookPen",
                        "children": [
                            {
                                "name": "Course Unit Setup Request",
                                "description": "Select this category to create, update or correct a course unit configuration, teaching assignment or class structure.",
                                "color": "text-emerald-400",
                                "icon": "BookMarked",
                            },
                            {
                                "name": "Teaching Schedule Issue",
                                "description": "Select this category for timetable conflicts, missing teaching allocations or room planning issues affecting classes.",
                                "color": "text-emerald-400",
                                "icon": "CalendarDays",
                            },
                            {
                                "name": "Class List or Enrollment Issue",
                                "description": "Select this category when class rosters, student groups or enrolment data do not match the teaching context.",
                                "color": "text-emerald-400",
                                "icon": "Users",
                            },
                        ],
                    },
                    {
                        "name": "Exams, Grades and Academic Records",
                        "description": "Support for evaluation setup, grade submission, exam logistics and correction of academic records tied to teaching.",
                        "color": "text-green-500",
                        "icon": "ClipboardList",
                        "children": [
                            {
                                "name": "Exam Setup or Schedule Issue",
                                "description": "Select this category to report problems with exam scheduling, room allocation, invigilation needs or assessment logistics.",
                                "color": "text-green-400",
                                "icon": "AlarmClock",
                            },
                            {
                                "name": "Grade Submission or Correction Request",
                                "description": "Select this category when grades cannot be submitted, require correction or need validation in academic systems.",
                                "color": "text-green-400",
                                "icon": "PenSquare",
                            },
                            {
                                "name": "Assessment Procedure Clarification",
                                "description": "Select this category for procedural clarification about assessment rules, special exams or formal grading workflows.",
                                "color": "text-green-400",
                                "icon": "MessageSquareMore",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Academic Platforms and Digital Tools",
                "description": "Support for faculty accounts, institutional email, Moodle, videoconferencing and digital tools used in teaching and academic work.",
                "color": "text-blue-600",
                "icon": "Laptop",
                "children": [
                    {
                        "name": "Identity, Email and Access",
                        "description": "Requests related to authentication, password recovery, email access and access to institutional platforms.",
                        "color": "text-blue-500",
                        "icon": "Mail",
                        "children": [
                            {
                                "name": "Professor Account Access Issue",
                                "description": "Select this category when you cannot sign in to institutional systems or your faculty account is blocked or misconfigured.",
                                "color": "text-blue-400",
                                "icon": "LockKeyhole",
                            },
                            {
                                "name": "Professor Password Reset Request",
                                "description": "Select this category to request password reset, unlock credentials or restore access to institutional platforms.",
                                "color": "text-blue-400",
                                "icon": "KeyRound",
                            },
                            {
                                "name": "Professor Email Issue",
                                "description": "Select this category when institutional email is unavailable, misconfigured or failing on desktop, web or mobile access.",
                                "color": "text-blue-400",
                                "icon": "MailWarning",
                            },
                        ],
                    },
                    {
                        "name": "Moodle, Online Classes and Educational Tools",
                        "description": "Support for Moodle spaces, online teaching tools, content publication and digital teaching workflows.",
                        "color": "text-cyan-500",
                        "icon": "MonitorPlay",
                        "children": [
                            {
                                "name": "Moodle Course Access or Editing Issue",
                                "description": "Select this category when you cannot access, edit or manage a Moodle course page or its teaching resources.",
                                "color": "text-cyan-400",
                                "icon": "BookOpen",
                            },
                            {
                                "name": "Online Class Tool Issue",
                                "description": "Select this category for problems with virtual classrooms, video sessions, collaboration tools or attendance in online classes.",
                                "color": "text-cyan-400",
                                "icon": "Video",
                            },
                            {
                                "name": "Teaching Software Request or Issue",
                                "description": "Select this category to request or troubleshoot licensed software and digital tools used in teaching activities.",
                                "color": "text-cyan-400",
                                "icon": "AppWindow",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Classrooms, Equipment and Hybrid Teaching",
                "description": "Support for physical classrooms, audiovisual equipment, teaching workstations and hybrid or recorded class environments.",
                "color": "text-amber-600",
                "icon": "Projector",
                "children": [
                    {
                        "name": "Classroom Equipment",
                        "description": "Requests related to projectors, classroom computers, microphones and equipment used during teaching sessions.",
                        "color": "text-amber-500",
                        "icon": "Monitor",
                        "children": [
                            {
                                "name": "Projector or Display Issue",
                                "description": "Select this category when classroom projection or display equipment is unavailable, misaligned or not functioning properly.",
                                "color": "text-amber-400",
                                "icon": "Projector",
                            },
                            {
                                "name": "Classroom Computer Issue",
                                "description": "Select this category when the teaching workstation, classroom PC or connected peripherals are not operational.",
                                "color": "text-amber-400",
                                "icon": "Computer",
                            },
                            {
                                "name": "Sound or Microphone Issue",
                                "description": "Select this category for audio failures, microphone issues or poor sound capture in teaching spaces.",
                                "color": "text-amber-400",
                                "icon": "Mic",
                            },
                        ],
                    },
                    {
                        "name": "Hybrid and Recorded Classes",
                        "description": "Support for recording, streaming, videoconferencing and hybrid delivery scenarios in academic spaces.",
                        "color": "text-orange-500",
                        "icon": "Video",
                        "children": [
                            {
                                "name": "Class Recording Request or Issue",
                                "description": "Select this category to request lecture recording support or report failures in scheduled recording workflows.",
                                "color": "text-orange-400",
                                "icon": "CirclePlay",
                            },
                            {
                                "name": "Hybrid Classroom Support Request",
                                "description": "Select this category for setup, operational support or failures affecting hybrid classes with onsite and remote participants.",
                                "color": "text-orange-400",
                                "icon": "MonitorUp",
                            },
                            {
                                "name": "Room Condition Report",
                                "description": "Select this category to report furniture, lighting, climate control or general room condition problems affecting teaching.",
                                "color": "text-orange-400",
                                "icon": "School",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Research and Academic Resources",
                "description": "Support for research software, storage, platforms, remote access and digital resources used in academic and scientific work.",
                "color": "text-violet-600",
                "icon": "FlaskConical",
                "children": [
                    {
                        "name": "Research Systems and Data",
                        "description": "Requests related to data storage, research platforms, shared resources and technical tools used in academic work.",
                        "color": "text-violet-500",
                        "icon": "Database",
                        "children": [
                            {
                                "name": "Research Software Request or Issue",
                                "description": "Select this category to request installation, licensing or troubleshooting of software used in research and academic analysis.",
                                "color": "text-violet-400",
                                "icon": "Binary",
                            },
                            {
                                "name": "Research Data Storage Issue",
                                "description": "Select this category for problems with shared drives, storage quotas, data access permissions or backup concerns.",
                                "color": "text-violet-400",
                                "icon": "HardDrive",
                            },
                            {
                                "name": "Academic Platform Access Issue",
                                "description": "Select this category when institutional or external academic platforms required for research are inaccessible or misconfigured.",
                                "color": "text-violet-400",
                                "icon": "Database",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Administrative and Institutional Requests",
                "description": "Support for declarations, internal systems, access permissions, identification and routine institutional procedures for faculty.",
                "color": "text-rose-600",
                "icon": "Briefcase",
                "children": [
                    {
                        "name": "Internal Services and Documentation",
                        "description": "Requests related to attendance records, internal systems and formal institutional documents.",
                        "color": "text-rose-500",
                        "icon": "ClipboardCheck",
                        "children": [
                            {
                                "name": "Attendance or Leave Record Issue",
                                "description": "Select this category when attendance records, leave records or workload tracking information require correction.",
                                "color": "text-rose-400",
                                "icon": "Clock3",
                            },
                            {
                                "name": "Internal System Administrative Issue",
                                "description": "Select this category for problems in internal systems used for teaching administration, workflow approval or institutional procedures.",
                                "color": "text-rose-400",
                                "icon": "Settings",
                            },
                            {
                                "name": "Faculty Declaration or Document Request",
                                "description": "Select this category to request formal declarations, certificates or institutional documents related to your role as a professor.",
                                "color": "text-rose-400",
                                "icon": "FileText",
                            },
                        ],
                    },
                    {
                        "name": "Access, Identification and Printing",
                        "description": "Support for access cards, building permissions, printers and identification services available to faculty members.",
                        "color": "text-pink-500",
                        "icon": "IdCard",
                        "children": [
                            {
                                "name": "Faculty Card or Identification Issue",
                                "description": "Select this category for damaged cards, failed validations or corrections related to faculty identification credentials.",
                                "color": "text-pink-400",
                                "icon": "IdCard",
                            },
                            {
                                "name": "Building or Restricted Area Access Request",
                                "description": "Select this category to request or correct access permissions to buildings, rooms, laboratories or restricted academic spaces.",
                                "color": "text-pink-400",
                                "icon": "DoorOpen",
                            },
                            {
                                "name": "Printer or Office Device Issue",
                                "description": "Select this category when faculty printing services or shared office devices are unavailable or malfunctioning.",
                                "color": "text-pink-400",
                                "icon": "Printer",
                            },
                        ],
                    },
                ],
            },
        ]

        staff_catalog = [
            {
                "name": "People, HR and Employment Services",
                "description": "Support for attendance, leave, onboarding, employment documents, payroll clarification and maintenance of employee records.",
                "color": "text-amber-600",
                "icon": "Briefcase",
                "children": [
                    {
                        "name": "Attendance, Leave and Schedules",
                        "description": "Requests related to attendance records, absences, schedules and leave management processes.",
                        "color": "text-amber-500",
                        "icon": "Clock3",
                        "children": [
                            {
                                "name": "Attendance Record Issue",
                                "description": "Select this category when clock-in, working time, attendance records or presence validations are incorrect.",
                                "color": "text-amber-400",
                                "icon": "ClipboardCheck",
                            },
                            {
                                "name": "Leave or Absence Request Support",
                                "description": "Select this category for support related to leave requests, absences, vacation registration or approval workflow issues.",
                                "color": "text-amber-400",
                                "icon": "CalendarDays",
                            },
                            {
                                "name": "Work Schedule Clarification",
                                "description": "Select this category to clarify working schedules, shifts, working hours or organizational timetable rules.",
                                "color": "text-amber-400",
                                "icon": "Clock",
                            },
                        ],
                    },
                    {
                        "name": "Employee Records and Onboarding",
                        "description": "Support for personal data, employment documents and onboarding tasks for new staff members.",
                        "color": "text-yellow-500",
                        "icon": "UserPlus",
                        "children": [
                            {
                                "name": "Personal Data Update Request",
                                "description": "Select this category to update employee personal data, tax details, bank details or other information held by HR.",
                                "color": "text-yellow-400",
                                "icon": "FilePenLine",
                            },
                            {
                                "name": "Employment Declaration or Document Request",
                                "description": "Select this category to request employment declarations, salary statements, contract-related documents or proof of employment.",
                                "color": "text-yellow-400",
                                "icon": "FileText",
                            },
                            {
                                "name": "New Employee Onboarding Request",
                                "description": "Select this category to coordinate initial access, equipment, documentation and setup required for a new staff member.",
                                "color": "text-yellow-400",
                                "icon": "UserPlus",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Accounts, Systems and Digital Workplace",
                "description": "Support for staff credentials, email, internal platforms, software, Wi-Fi and day-to-day digital work tools.",
                "color": "text-blue-600",
                "icon": "Laptop",
                "children": [
                    {
                        "name": "Authentication and Institutional Access",
                        "description": "Requests related to login issues, password reset, multi-factor authentication and access to digital services.",
                        "color": "text-blue-500",
                        "icon": "KeyRound",
                        "children": [
                            {
                                "name": "Staff Account Access Issue",
                                "description": "Select this category when a staff account cannot access institutional systems or presents sign-in errors.",
                                "color": "text-blue-400",
                                "icon": "LockKeyhole",
                            },
                            {
                                "name": "Staff Password Reset Request",
                                "description": "Select this category to reset, unlock or recover institutional credentials used by staff members.",
                                "color": "text-blue-400",
                                "icon": "Key",
                            },
                            {
                                "name": "Staff Multi-Factor Authentication Issue",
                                "description": "Select this category for problems configuring or using multi-factor authentication on staff accounts.",
                                "color": "text-blue-400",
                                "icon": "ShieldCheck",
                            },
                        ],
                    },
                    {
                        "name": "Email, Portals and Business Applications",
                        "description": "Support for institutional email, internal portals and administrative applications used by staff.",
                        "color": "text-cyan-500",
                        "icon": "Mail",
                        "children": [
                            {
                                "name": "Staff Email Issue",
                                "description": "Select this category when email access, synchronization, sending or receiving is not functioning correctly for staff users.",
                                "color": "text-cyan-400",
                                "icon": "MailWarning",
                            },
                            {
                                "name": "Internal Platform Issue",
                                "description": "Select this category for failures in internal portals, administrative systems or digital procedures used in daily work.",
                                "color": "text-cyan-400",
                                "icon": "Globe",
                            },
                            {
                                "name": "Business Software Request or Issue",
                                "description": "Select this category to request installation, licensing or support for work software needed to perform staff duties.",
                                "color": "text-cyan-400",
                                "icon": "AppWindow",
                            },
                            {
                                "name": "Wi-Fi or Printing Service Issue",
                                "description": "Select this category when campus Wi-Fi, secure printing or related digital workplace services are unavailable.",
                                "color": "text-cyan-400",
                                "icon": "Printer",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Office Equipment and Facilities",
                "description": "Support for computers, peripherals, offices, environmental conditions and maintenance of staff workspaces.",
                "color": "text-emerald-600",
                "icon": "Monitor",
                "children": [
                    {
                        "name": "Computers and Peripherals",
                        "description": "Requests related to workstations, laptops, peripherals, software setup and replacement of defective equipment.",
                        "color": "text-emerald-500",
                        "icon": "Laptop",
                        "children": [
                            {
                                "name": "Computer or Laptop Issue",
                                "description": "Select this category when a desktop or laptop used for work presents hardware or operating issues affecting productivity.",
                                "color": "text-emerald-400",
                                "icon": "Computer",
                            },
                            {
                                "name": "New Equipment or Replacement Request",
                                "description": "Select this category to request a new workstation, monitor, accessory or replacement equipment for operational reasons.",
                                "color": "text-emerald-400",
                                "icon": "PackagePlus",
                            },
                            {
                                "name": "Software Installation Request",
                                "description": "Select this category to request software installation, upgrade, reinstallation or correction on a staff device.",
                                "color": "text-emerald-400",
                                "icon": "Download",
                            },
                        ],
                    },
                    {
                        "name": "Office Conditions and Shared Devices",
                        "description": "Support for office environment, shared printers, telephony and general facility conditions affecting staff work.",
                        "color": "text-green-500",
                        "icon": "Building2",
                        "children": [
                            {
                                "name": "Printer or Office Phone Issue",
                                "description": "Select this category for malfunctioning printers, office phones, extensions or shared communication devices.",
                                "color": "text-green-400",
                                "icon": "Phone",
                            },
                            {
                                "name": "Office Condition Report",
                                "description": "Select this category to report furniture, lighting, temperature, cleanliness or workspace condition problems.",
                                "color": "text-green-400",
                                "icon": "Building2",
                            },
                            {
                                "name": "Maintenance Request for Office Space",
                                "description": "Select this category to request maintenance or repair in offices, service counters or staff work areas.",
                                "color": "text-green-400",
                                "icon": "Wrench",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Access, Mobility and Campus Operations",
                "description": "Support for identification cards, building access, parking, mobility and access permissions required by staff.",
                "color": "text-purple-600",
                "icon": "IdCard",
                "children": [
                    {
                        "name": "Identification and Access Permissions",
                        "description": "Requests related to employee cards, physical access permissions and circulation in university spaces.",
                        "color": "text-purple-500",
                        "icon": "DoorOpen",
                        "children": [
                            {
                                "name": "Employee Identification Card Issue",
                                "description": "Select this category when an employee card is damaged, lost, not recognized by readers or requires correction.",
                                "color": "text-purple-400",
                                "icon": "IdCard",
                            },
                            {
                                "name": "Building Access Issue",
                                "description": "Select this category when access to offices, buildings or restricted operational spaces is blocked or configured incorrectly.",
                                "color": "text-purple-400",
                                "icon": "DoorOpen",
                            },
                            {
                                "name": "Access Permission Request",
                                "description": "Select this category to request new access permissions for buildings, rooms, service areas or secured spaces.",
                                "color": "text-purple-400",
                                "icon": "KeySquare",
                            },
                        ],
                    },
                    {
                        "name": "Parking, Mobility and Campus Logistics",
                        "description": "Support for parking permits, circulation, transport-related access and operational campus logistics.",
                        "color": "text-fuchsia-500",
                        "icon": "Car",
                        "children": [
                            {
                                "name": "Parking Permit or Access Issue",
                                "description": "Select this category for problems with parking authorization, vehicle registration, parking barriers or assigned permits.",
                                "color": "text-fuchsia-400",
                                "icon": "Car",
                            },
                            {
                                "name": "Mobility or Transport Support Request",
                                "description": "Select this category for campus mobility needs, transport coordination or access conditions affecting work-related movement.",
                                "color": "text-fuchsia-400",
                                "icon": "MapPin",
                            },
                            {
                                "name": "Campus Service Operational Issue",
                                "description": "Select this category for operational issues in campus support services that affect staff activity but do not fit other access categories.",
                                "color": "text-fuchsia-400",
                                "icon": "CircleHelp",
                            },
                        ],
                    },
                ],
            },
            {
                "name": "Administrative Processes and Procurement",
                "description": "Support for internal requests, administrative procedures, purchasing, supplies and institutional workflow follow-up.",
                "color": "text-rose-600",
                "icon": "ClipboardList",
                "children": [
                    {
                        "name": "Documents and Internal Procedures",
                        "description": "Requests for declarations, support with internal procedures and clarification of administrative workflows.",
                        "color": "text-rose-500",
                        "icon": "FileText",
                        "children": [
                            {
                                "name": "Administrative Document Request",
                                "description": "Select this category to request declarations, supporting documents or internal documents required for institutional processes.",
                                "color": "text-rose-400",
                                "icon": "FileBadge",
                            },
                            {
                                "name": "Internal Process Clarification",
                                "description": "Select this category for guidance on procedures, approvals, internal rules or unresolved workflow questions.",
                                "color": "text-rose-400",
                                "icon": "MessageSquareMore",
                            },
                            {
                                "name": "Administrative Problem Report",
                                "description": "Select this category to report an administrative issue that affects a workflow, service delivery or internal record.",
                                "color": "text-rose-400",
                                "icon": "Inbox",
                            },
                        ],
                    },
                    {
                        "name": "Purchasing and Materials",
                        "description": "Requests for office materials, procurement follow-up, purchasing approvals and stock-related operational needs.",
                        "color": "text-red-500",
                        "icon": "ShoppingCart",
                        "children": [
                            {
                                "name": "Office Supplies Request",
                                "description": "Select this category to request stationery, consumables or standard office materials needed for daily operations.",
                                "color": "text-red-400",
                                "icon": "Package",
                            },
                            {
                                "name": "Procurement or Purchase Request",
                                "description": "Select this category to request a new purchase, procurement support or follow-up on a pending acquisition process.",
                                "color": "text-red-400",
                                "icon": "ShoppingCart",
                            },
                            {
                                "name": "Supplier or Delivery Follow-Up",
                                "description": "Select this category for delivery delays, missing materials or supplier follow-up related to an institutional purchase.",
                                "color": "text-red-400",
                                "icon": "Truck",
                            },
                        ],
                    },
                ],
            },
        ]

        create_category_tree(students.id, students_catalog)
        create_category_tree(professors.id, professors_catalog)
        create_category_tree(staff.id, staff_catalog)

        total_categories = len(
            session.exec(select(Category).where(Category.isActive == True)).all()
        )
        print(f"✓ Created {total_categories} categories organized hierarchically")
        print("  - Students: academic records, digital access, financial matters, student support, campus life")
        print("  - Professors: teaching operations, academic platforms, classrooms, research, administrative support")
        print("  - Staff: HR, digital workplace, office equipment, access and mobility, administrative processes")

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

                continue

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
    from src.core.mongo import mongo_db

    async def ensure_mongo_ready(max_attempts: int = 5, delay_seconds: float = 2.0) -> bool:
        for attempt in range(1, max_attempts + 1):
            try:
                await mongo_db.command("ping")
                return True
            except Exception as exc:
                if attempt == max_attempts:
                    print(f"⚠ MongoDB is not available after {max_attempts} attempts. Skipping form fields seed. Last error: {exc}")
                    return False
                print(f"⚠ MongoDB not ready for form fields seed (attempt {attempt}/{max_attempts}): {exc}")
                await asyncio.sleep(delay_seconds)
        return False

    if not await ensure_mongo_ready():
        return

    form_field_service = FormFieldService(mongo_db["form_fields"])

    try:
        existing_fields = await form_field_service.list_fields()
    except Exception as exc:
        print(f"⚠ Could not list existing form fields. Skipping form fields seed. Error: {exc}")
        return

    if existing_fields:
        print(f"✓ {len(existing_fields)} form fields already exist, skipping...")
        return

    def text_field(name: str, label: str, order: int, required: bool = True, description: str | None = None, default: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.TEXT,
            required=required,
            order=order,
            description=description,
            defaultValue=default,
        )

    def textarea_field(name: str, label: str, order: int, required: bool = True, description: str | None = None, default: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.TEXTAREA,
            required=required,
            order=order,
            description=description,
            defaultValue=default,
        )

    def select_field(name: str, label: str, options: list[str], order: int, required: bool = True, description: str | None = None, default: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.SELECT,
            required=required,
            options=options,
            order=order,
            description=description,
            defaultValue=default,
        )

    def email_field(name: str, label: str, order: int, required: bool = True, description: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.EMAIL,
            required=required,
            order=order,
            description=description,
        )

    def date_field(name: str, label: str, order: int, required: bool = True, description: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.DATE,
            required=required,
            order=order,
            description=description,
        )

    def file_field(name: str, label: str, order: int, required: bool = False, description: str | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.FILE,
            required=required,
            order=order,
            description=description,
        )

    def checkbox_field(name: str, label: str, order: int, required: bool = False, description: str | None = None, default: bool | None = None):
        return FormFieldCreate(
            name=name,
            label=label,
            type=FormFieldTypeEnum.CHECKBOX,
            required=required,
            order=order,
            description=description,
            defaultValue=default,
        )

    def access_issue_template(audience: str):
        return [
            text_field("institutional_id", f"{audience} Number / Identifier", 1, description="Enter the institutional identifier linked to the account that is failing."),
            email_field("alternative_contact_email", "Alternative Contact Email", 2, required=False, description="Use a personal or secondary address if the institutional mailbox is unavailable."),
            select_field("affected_system", "Affected System", ["Student Portal", "Academic Management System", "Institutional Account", "Email", "Moodle", "Other"], 3, description="Select the main system where the authentication failure occurs."),
            textarea_field("issue_details", "Access Issue Details", 4, description="Describe the error, what happens after sign-in and any step already attempted."),
            file_field("evidence", "Screenshot or Evidence", 5, description="Attach a screenshot that shows the access error if available."),
        ]

    def password_reset_template(audience: str):
        return [
            text_field("institutional_id", f"{audience} Number / Identifier", 1, description="Enter the institutional identifier associated with the password issue."),
            email_field("institutional_email", "Institutional Email", 2, required=False, description="Provide the affected institutional email address if known."),
            select_field("password_problem", "Password Problem", ["Forgot Password", "Account Locked", "Password Expired", "Cannot Complete Reset", "Other"], 3, description="Choose the situation that best matches the reset problem."),
            checkbox_field("urgent_access_needed", "Urgent Access Needed", 4, description="Mark this only when the account is blocking an imminent deadline or class-related task."),
            textarea_field("context", "Additional Context", 5, required=False, description="Add relevant context such as failed attempts, blocked services or pending deadlines."),
        ]

    def mfa_template(audience: str):
        return [
            text_field("institutional_id", f"{audience} Number / Identifier", 1, description="Enter the institutional identifier linked to the MFA problem."),
            select_field("mfa_issue_type", "Authentication Issue Type", ["Setup", "Code Not Received", "Authenticator App", "Device Change", "Token Lost", "Other"], 2, description="Select the main MFA problem you are experiencing."),
            text_field("device_used", "Device or App Used", 3, required=False, description="Example: Android, iPhone, Microsoft Authenticator or Google Authenticator."),
            textarea_field("issue_details", "Issue Details", 4, description="Describe what fails during MFA setup or verification and include visible messages if possible."),
            file_field("evidence", "Screenshot or Evidence", 5, description="Attach a screenshot of the MFA screen or error when useful."),
        ]

    def email_issue_template(audience: str):
        return [
            email_field("institutional_email", "Institutional Email", 1, description="Provide the mailbox affected by the problem."),
            select_field("email_issue_type", "Email Issue Type", ["Cannot Sign In", "Cannot Send", "Cannot Receive", "Sync Problem", "Mailbox Full", "Other"], 2, description="Select the behavior that best describes the issue."),
            select_field("email_client", "Where the Problem Occurs", ["Webmail", "Outlook Desktop", "Mobile App", "Apple Mail", "Other"], 3, required=False, description="Indicate where the issue is visible."),
            textarea_field("issue_details", "Issue Details", 4, description="Explain when the problem started and how it affects normal email usage."),
            file_field("evidence", "Screenshot or Evidence", 5, description="Attach a screenshot of the error or misconfiguration if available."),
        ]

    def platform_issue_template(platform_name: str):
        return [
            text_field("institutional_id", "Institutional Number / Identifier", 1, description="Enter the institutional identifier of the affected user."),
            select_field("platform_issue_type", f"{platform_name} Issue Type", ["Cannot Access", "Missing Content", "Permission Problem", "Submission Problem", "Error Message", "Other"], 2, description=f"Choose the type of issue occurring in {platform_name}."),
            text_field("course_or_area", "Course, Area or Section", 3, required=False, description="Identify the course unit, page, section or service area involved."),
            textarea_field("issue_details", "Issue Details", 4, description="Describe the missing content, failed action or message shown on the platform."),
            file_field("evidence", "Screenshot or Evidence", 5, description="Attach a screenshot that helps reproduce or understand the platform issue."),
        ]

    def network_or_remote_template(service_name: str):
        return [
            select_field("issue_location", "Where the Issue Occurs", ["On Campus", "At Home", "Other Remote Location"], 1, description="Indicate where the connection or access issue is happening."),
            text_field("building_or_location", "Building, Room or Remote Location", 2, required=False, description="Specify the campus building and room, or describe the remote context."),
            text_field("device_used", "Device Used", 3, required=False, description="State the device involved, such as laptop, phone or lab workstation."),
            textarea_field("issue_details", f"{service_name} Issue Details", 4, description="Describe the connection failure, instability or remote access error in practical terms."),
            file_field("evidence", "Screenshot or Evidence", 5, description="Attach error screens or connection messages if available."),
        ]

    def software_request_template(context_label: str):
        return [
            text_field("software_name", "Software Name", 1, description="Enter the application, suite or licensed tool involved."),
            select_field("request_type", "Request Type", ["New Installation", "License Activation", "Update", "Repair", "Access to Existing License", "Other"], 2, description="Choose the type of software support required."),
            textarea_field("business_or_academic_justification", f"{context_label} Justification", 3, description="Explain why the software is needed and how it supports teaching, study, research or operational work."),
            text_field("device_or_equipment", "Device or Equipment", 4, required=False, description="Identify the workstation or device where the software must be available."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach approval, technical note, license information or related evidence if available."),
        ]

    def enrollment_template():
        return [
            text_field("student_number", "Student Number", 1, description="Enter the number of the student whose enrollment is affected."),
            select_field("cycle_of_study", "Cycle of Study", ["Bachelor", "Master", "Integrated Master", "Doctorate", "Postgraduate", "Other"], 2, description="Select the study cycle linked to the request."),
            select_field("enrollment_issue_type", "Enrollment Issue Type", ["Cannot Enroll", "Incorrect Status", "Missing Course Units", "Blocked Enrollment", "Other"], 3, description="Choose the enrollment scenario that best matches the problem."),
            textarea_field("issue_details", "Issue Details", 4, description="Describe what is preventing enrollment and indicate the curricular context involved."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach a screenshot or document that helps confirm the enrollment issue."),
        ]

    def course_change_template():
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number linked to the curricular change request."),
            text_field("programme_name", "Programme / Degree", 2, description="Identify the degree or programme where the curricular change should be applied."),
            textarea_field("requested_change", "Requested Curricular Change", 3, description="Specify which course units must be added, removed or replaced and explain why."),
            checkbox_field("advisor_approval_available", "I have approval or supporting guidance", 4, description="Mark this if you already have guidance or approval from the relevant academic authority."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach approval, study plan or other academic evidence if available."),
        ]

    def record_correction_template():
        return [
            text_field("institutional_number", "Student or Employee Number", 1, description="Enter the identifier linked to the record that must be corrected."),
            select_field("record_area", "Record Area", ["Personal Data", "Course Enrollment", "Grade", "Programme Information", "Other"], 2, description="Select the part of the institutional record that is incorrect."),
            textarea_field("current_incorrect_information", "Current Incorrect Information", 3, description="Write the information exactly as it appears today."),
            textarea_field("requested_correction", "Requested Correction", 4, description="State the correct information that should replace the current record."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach documentary proof that supports the requested correction."),
        ]

    def schedule_exam_template():
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number related to the schedule or exam request."),
            select_field("request_topic", "Topic", ["Class Schedule", "Exam Schedule", "Assessment Date", "Room Information", "Other"], 2, description="Choose the timetable or assessment topic involved."),
            text_field("course_unit", "Course Unit", 3, required=False, description="Identify the course unit affected, if applicable."),
            date_field("relevant_date", "Relevant Date", 4, required=False, description="Provide the class or exam date when the issue is tied to a specific day."),
            textarea_field("issue_or_question", "Issue or Question", 5, description="Describe the conflict, missing information or clarification needed."),
            file_field("attachment", "Supporting Document", 6, description="Attach a timetable, screenshot or notice related to the request."),
        ]

    def grade_review_template():
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number linked to the published grade."),
            text_field("course_unit", "Course Unit", 2, description="Identify the course unit for which the review is being requested."),
            select_field("assessment_component", "Assessment Component", ["Exam", "Project", "Assignment", "Practical Component", "Final Grade", "Other"], 3, description="Choose the grading element under review."),
            date_field("publication_date", "Grade Publication Date", 4, required=False, description="Provide the date when the grade became available, if known."),
            textarea_field("reason_for_request", "Reason for Request", 5, description="Explain objectively what should be clarified or reviewed in the published result."),
            file_field("supporting_document", "Supporting Document", 6, description="Attach published results, prior communication or other relevant evidence."),
        ]

    def document_request_template(document_context: str):
        return [
            text_field("requester_identifier", "Student or Employee Number", 1, description="Enter the institutional identifier of the person requesting the document."),
            select_field("document_purpose", "Purpose of the Document", ["Scholarship", "Visa / Immigration", "Bank", "Employment", "Internship", "Personal Record", "Other"], 2, description="Select the external or internal purpose that justifies the document."),
            textarea_field("request_details", f"{document_context} Details", 3, description="Specify the document needed, preferred language, format and any mandatory content."),
            checkbox_field("digital_copy_is_enough", "A digital copy is sufficient", 4, description="Mark this when a digitally issued version is enough for the intended use."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach an external request, template or previous document if it helps clarify the need."),
        ]

    def finance_template(topic: str):
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number associated with the financial matter."),
            select_field("financial_topic", "Financial Topic", [topic, "Other"], 2, default=topic, description="Confirm the financial topic that best matches the request."),
            textarea_field("financial_context", "Financial Context", 3, description="Explain the values, charges, references or account situation that should be analysed."),
            date_field("payment_date", "Payment Date", 4, required=False, description="Provide the payment date when the request depends on a completed transaction."),
            file_field("proof_of_payment", "Proof of Payment or Supporting Document", 5, description="Attach proof of payment, invoice, receipt or another financial document."),
        ]

    def scholarship_template(topic: str):
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number related to the scholarship matter."),
            select_field("scholarship_topic", "Scholarship Topic", [topic, "Other"], 2, default=topic, description="Confirm the scholarship subject for this request."),
            text_field("academic_year", "Academic Year", 3, required=False, description="State the academic year or funding period involved."),
            textarea_field("request_details", "Request Details", 4, description="Explain the situation, missing step, payment issue or support needed."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach notices, application evidence or requested documents if available."),
        ]

    def accommodation_mobility_template(topic: str):
        return [
            text_field("student_number", "Student Number", 1, description="Enter the student number associated with the request."),
            select_field("topic", "Topic", [topic, "Other"], 2, default=topic, description="Choose the support area that best matches the request."),
            text_field("relevant_period", "Relevant Period or Semester", 3, required=False, description="Indicate the semester, mobility window or accommodation period involved."),
            textarea_field("request_details", "Request Details", 4, description="Describe the practical need, issue or support expected from the service."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach agreements, approvals or supporting documents when relevant."),
        ]

    def campus_issue_template(topic: str):
        return [
            select_field("campus_area", "Campus Area", ["Classroom", "Library", "Laboratory", "Study Room", "Residence", "Outdoor Area", "Other"], 1, description="Identify the campus environment where the issue occurs."),
            text_field("building_room", "Building / Room", 2, required=False, description="Specify the exact building, floor or room when known."),
            select_field("issue_priority", "Priority", ["Low", "Medium", "High", "Urgent"], 3, description="Indicate how strongly the issue affects normal academic or operational activity."),
            textarea_field("issue_details", f"{topic} Details", 4, description="Describe the physical condition, failure or service disruption that should be addressed."),
            file_field("photo_or_evidence", "Photo or Evidence", 5, description="Attach a photo or document that helps locate or confirm the issue."),
        ]

    def teaching_operations_template(topic: str):
        return [
            text_field("faculty_number", "Faculty Number / Identifier", 1, description="Enter the professor identifier linked to the request."),
            text_field("course_unit", "Course Unit", 2, required=False, description="Indicate the course unit or teaching context involved."),
            select_field("topic", "Topic", [topic, "Other"], 3, default=topic, description="Confirm the teaching operation that needs support."),
            textarea_field("request_details", "Request Details", 4, description="Describe the operational issue or change required for teaching activities."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach schedule extracts, lists, approvals or related evidence if available."),
        ]

    def grade_submission_template():
        return [
            text_field("faculty_number", "Faculty Number / Identifier", 1, description="Enter the identifier of the professor submitting the request."),
            text_field("course_unit", "Course Unit", 2, description="Identify the course unit where the grading action is failing."),
            select_field("issue_type", "Issue Type", ["Cannot Submit Grades", "Need Grade Correction", "Import Error", "Missing Student", "Other"], 3, description="Choose the grading workflow issue that applies."),
            date_field("relevant_deadline", "Relevant Deadline", 4, required=False, description="Provide the submission deadline when the request is time sensitive."),
            textarea_field("issue_details", "Issue Details", 5, description="Explain the grading problem, the step that fails and the expected correction."),
            file_field("supporting_document", "Supporting Document", 6, description="Attach spreadsheets, screenshots or extracts that illustrate the grading issue."),
        ]

    def room_equipment_template(topic: str):
        return [
            text_field("building_room", "Building / Room", 1, description="Identify the room where the equipment or teaching condition issue occurs."),
            select_field("equipment_type", "Equipment Type", ["Projector", "Classroom Computer", "Microphone", "Camera", "Display", "Other"], 2, description="Select the equipment most directly affected."),
            select_field("impact_level", "Impact on Teaching", ["Low", "Medium", "High", "Class Cannot Proceed"], 3, description="Indicate the operational impact on the class session."),
            textarea_field("issue_details", f"{topic} Details", 4, description="Describe the fault, missing setup or room condition affecting the class."),
            file_field("photo_or_evidence", "Photo or Evidence", 5, description="Attach a photo or screenshot that helps identify the issue."),
        ]

    def research_template(topic: str):
        return [
            text_field("faculty_number", "Faculty Number / Identifier", 1, description="Enter the professor identifier linked to the research support request."),
            text_field("project_or_unit", "Project, Research Unit or Department", 2, required=False, description="Identify the project, unit or department connected to the request."),
            select_field("request_topic", "Request Topic", [topic, "Other"], 3, default=topic, description="Confirm the research support topic involved."),
            textarea_field("request_details", "Request Details", 4, description="Explain the technical need, access issue or support expected for research activity."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach approvals, technical notes or evidence relevant to the request."),
        ]

    def admin_staff_template(topic: str, audience_label: str = "Employee Number / Identifier"):
        return [
            text_field("requester_identifier", audience_label, 1, description="Enter the institutional identifier associated with this request."),
            select_field("topic", "Topic", [topic, "Other"], 2, default=topic, description="Confirm the administrative or operational topic involved."),
            textarea_field("request_details", "Request Details", 3, description="Describe the need, issue or procedural clarification required."),
            checkbox_field("urgent_follow_up_needed", "Urgent Follow-Up Needed", 4, description="Mark this when the matter is blocking a formal deadline or a critical activity."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach approvals, declarations, screenshots or other relevant evidence."),
        ]

    category_fields = {
        "Enrollment Issue": enrollment_template(),
        "Course Add/Drop Request": course_change_template(),
        "Academic Record Correction": record_correction_template(),
        "Class Schedule Issue": schedule_exam_template(),
        "Exam Schedule Clarification": schedule_exam_template(),
        "Grade Review Request": grade_review_template(),
        "Enrollment Certificate Request": document_request_template("Enrollment Certificate"),
        "Transcript or Grade Statement Request": document_request_template("Transcript or Grade Statement"),
        "Other Academic Document Request": document_request_template("Academic Document Request"),
        "Student Account Access Issue": access_issue_template("Student"),
        "Password Reset Request": password_reset_template("Student"),
        "Multi-Factor Authentication Issue": mfa_template("Student"),
        "University Email Issue": email_issue_template("Student"),
        "Moodle Access or Content Issue": platform_issue_template("Moodle"),
        "Student Portal Issue": platform_issue_template("Student Portal"),
        "Campus Wi-Fi Access Issue": network_or_remote_template("Wi-Fi Access"),
        "VPN or Remote Access Issue": network_or_remote_template("VPN or Remote Access"),
        "Student Software Request or Issue": software_request_template("Academic"),
        "Tuition Fee Clarification": finance_template("Tuition Fee Clarification"),
        "Instalment Plan Request": finance_template("Instalment Plan Request"),
        "Outstanding Balance or Payment Block": finance_template("Outstanding Balance"),
        "Payment Reference Request": finance_template("Payment Reference"),
        "Receipt or Proof of Payment Request": finance_template("Receipt / Proof of Payment"),
        "Refund or Credit Balance Request": finance_template("Refund / Credit Balance"),
        "Scholarship Application Support": scholarship_template("Scholarship Application"),
        "Scholarship Payment Issue": scholarship_template("Scholarship Payment"),
        "Accommodation Support Request": accommodation_mobility_template("Accommodation"),
        "Mobility or Erasmus Request": accommodation_mobility_template("Mobility / Erasmus"),
        "Accessibility and Inclusion Support": accommodation_mobility_template("Accessibility / Inclusion"),
        "Well-being and Psychological Support Referral": accommodation_mobility_template("Well-being Support"),
        "Classroom Condition Report": campus_issue_template("Classroom Condition"),
        "Classroom Equipment Issue": campus_issue_template("Classroom Equipment"),
        "Library Access or Service Issue": campus_issue_template("Library Access / Service"),
        "Student Card Issue": campus_issue_template("Student Card"),
        "Building Access Issue": campus_issue_template("Building Access"),
        "Campus Maintenance or Safety Report": campus_issue_template("Maintenance / Safety"),
        "Course Unit Setup Request": teaching_operations_template("Course Unit Setup"),
        "Teaching Schedule Issue": teaching_operations_template("Teaching Schedule"),
        "Class List or Enrollment Issue": teaching_operations_template("Class List / Enrollment"),
        "Exam Setup or Schedule Issue": teaching_operations_template("Exam Setup / Schedule"),
        "Grade Submission or Correction Request": grade_submission_template(),
        "Assessment Procedure Clarification": teaching_operations_template("Assessment Procedure Clarification"),
        "Professor Account Access Issue": access_issue_template("Faculty"),
        "Professor Password Reset Request": password_reset_template("Faculty"),
        "Professor Email Issue": email_issue_template("Faculty"),
        "Moodle Course Access or Editing Issue": platform_issue_template("Moodle Course"),
        "Online Class Tool Issue": platform_issue_template("Online Class Tool"),
        "Teaching Software Request or Issue": software_request_template("Teaching"),
        "Projector or Display Issue": room_equipment_template("Projector / Display"),
        "Classroom Computer Issue": room_equipment_template("Classroom Computer"),
        "Sound or Microphone Issue": room_equipment_template("Sound / Microphone"),
        "Class Recording Request or Issue": room_equipment_template("Class Recording"),
        "Hybrid Classroom Support Request": room_equipment_template("Hybrid Classroom"),
        "Room Condition Report": room_equipment_template("Room Condition"),
        "Research Software Request or Issue": research_template("Research Software"),
        "Research Data Storage Issue": research_template("Research Data Storage"),
        "Academic Platform Access Issue": research_template("Academic Platform Access"),
        "Attendance or Leave Record Issue": admin_staff_template("Attendance / Leave Record", "Faculty Number / Identifier"),
        "Internal System Administrative Issue": admin_staff_template("Internal Administrative System", "Faculty Number / Identifier"),
        "Faculty Declaration or Document Request": document_request_template("Faculty Declaration / Document"),
        "Faculty Card or Identification Issue": admin_staff_template("Faculty Card / Identification", "Faculty Number / Identifier"),
        "Building or Restricted Area Access Request": admin_staff_template("Access Request", "Faculty Number / Identifier"),
        "Printer or Office Device Issue": admin_staff_template("Printer / Office Device", "Faculty Number / Identifier"),
        "Attendance Record Issue": admin_staff_template("Attendance Record"),
        "Leave or Absence Request Support": admin_staff_template("Leave / Absence Request"),
        "Work Schedule Clarification": admin_staff_template("Work Schedule"),
        "Personal Data Update Request": record_correction_template(),
        "Employment Declaration or Document Request": document_request_template("Employment Declaration / Document"),
        "New Employee Onboarding Request": [
            text_field("new_employee_name", "New Employee Name", 1, description="Identify the new staff member who requires onboarding."),
            email_field("manager_or_requester_email", "Manager or Requester Email", 2, description="Provide the contact email for coordination of the onboarding process."),
            text_field("department", "Department / Service", 3, description="Indicate the department or service where the employee will work."),
            date_field("start_date", "Start Date", 4, required=False, description="Provide the expected start date to help prioritize the onboarding timeline."),
            textarea_field("onboarding_needs", "Onboarding Needs", 5, description="List the accesses, equipment and initial setup required for the new employee."),
            file_field("supporting_document", "Supporting Document", 6, description="Attach approval, onboarding checklist or other supporting information if available."),
        ],
        "Staff Account Access Issue": access_issue_template("Staff"),
        "Staff Password Reset Request": password_reset_template("Staff"),
        "Staff Multi-Factor Authentication Issue": mfa_template("Staff"),
        "Staff Email Issue": email_issue_template("Staff"),
        "Internal Platform Issue": platform_issue_template("Internal Platform"),
        "Business Software Request or Issue": software_request_template("Operational"),
        "Wi-Fi or Printing Service Issue": network_or_remote_template("Wi-Fi / Printing"),
        "Computer or Laptop Issue": [
            select_field("device_type", "Device Type", ["Laptop", "Desktop", "Docking Station", "Monitor", "Peripheral", "Other"], 1, description="Select the equipment affected by the issue."),
            text_field("asset_tag", "Asset Tag", 2, required=False, description="Enter the asset or inventory tag if it is available on the device."),
            select_field("issue_impact", "Impact", ["Low", "Medium", "High", "Work Stopped"], 3, description="Indicate how strongly the issue affects normal work."),
            textarea_field("issue_details", "Issue Details", 4, description="Describe the malfunction, error or operational limitation affecting the device."),
            file_field("photo_or_evidence", "Photo or Evidence", 5, description="Attach a photo or screenshot that helps diagnose the issue."),
        ],
        "New Equipment or Replacement Request": [
            select_field("equipment_type", "Equipment Type", ["Laptop", "Desktop", "Monitor", "Keyboard", "Mouse", "Headset", "Other"], 1, description="Choose the type of equipment being requested."),
            textarea_field("business_justification", "Operational Justification", 2, description="Explain why the equipment is necessary for the employee or service."),
            text_field("department", "Department / Service", 3, description="Identify the department or service that will receive the equipment."),
            checkbox_field("replacement_of_existing_equipment", "This is a replacement of existing equipment", 4, description="Mark this if the request replaces equipment already assigned."),
            file_field("supporting_document", "Supporting Document", 5, description="Attach approval, inventory note or technical recommendation if available."),
        ],
        "Software Installation Request": software_request_template("Operational"),
        "Printer or Office Phone Issue": admin_staff_template("Printer / Office Phone"),
        "Office Condition Report": campus_issue_template("Office Condition"),
        "Maintenance Request for Office Space": campus_issue_template("Office Maintenance"),
        "Employee Identification Card Issue": admin_staff_template("Employee Identification Card"),
        "Access Permission Request": admin_staff_template("Access Permission"),
        "Parking Permit or Access Issue": admin_staff_template("Parking Permit / Access"),
        "Mobility or Transport Support Request": admin_staff_template("Mobility / Transport"),
        "Campus Service Operational Issue": admin_staff_template("Campus Service Operational Issue"),
        "Administrative Document Request": document_request_template("Administrative Document"),
        "Internal Process Clarification": admin_staff_template("Internal Process Clarification"),
        "Administrative Problem Report": admin_staff_template("Administrative Problem"),
        "Office Supplies Request": [
            text_field("requester_identifier", "Employee Number / Identifier", 1, description="Enter the identifier of the employee submitting the request."),
            textarea_field("materials_needed", "Materials Needed", 2, description="List the materials or consumables required and estimate quantities when possible."),
            textarea_field("justification", "Operational Justification", 3, description="Explain why the requested materials are necessary for the service."),
            date_field("needed_by_date", "Needed By Date", 4, required=False, description="Provide the date by which the materials are needed if there is a deadline."),
            text_field("delivery_location", "Delivery Location", 5, required=False, description="Indicate where the requested materials should be delivered."),
            file_field("supporting_document", "Supporting Document", 6, description="Attach approval or stock reference if available."),
        ],
        "Procurement or Purchase Request": [
            text_field("requester_identifier", "Employee Number / Identifier", 1, description="Enter the identifier of the employee initiating the procurement request."),
            textarea_field("item_or_service_requested", "Item or Service Requested", 2, description="Describe clearly what must be purchased or contracted."),
            textarea_field("procurement_justification", "Procurement Justification", 3, description="Explain the operational need that justifies the purchase."),
            text_field("estimated_value", "Estimated Value", 4, required=False, description="Provide an estimated amount if this information is already known."),
            date_field("needed_by_date", "Needed By Date", 5, required=False, description="State the target date for delivery or availability when relevant."),
            file_field("quotation_or_supporting_document", "Quotation or Supporting Document", 6, description="Attach quotations, specifications or approvals if available."),
        ],
        "Supplier or Delivery Follow-Up": [
            text_field("requester_identifier", "Employee Number / Identifier", 1, description="Enter the identifier of the employee following up the order or delivery."),
            text_field("purchase_reference", "Purchase Reference", 2, required=False, description="Provide the purchase or order reference if available."),
            textarea_field("follow_up_details", "Follow-Up Details", 3, description="Describe the delay, missing delivery or supplier issue that requires follow-up."),
            text_field("supplier_name", "Supplier Name", 4, required=False, description="Identify the supplier involved if known."),
            date_field("expected_delivery_date", "Expected Delivery Date", 5, required=False, description="Provide the expected delivery date when there is one."),
            file_field("supporting_document", "Supporting Document", 6, description="Attach the purchase order, quotation or delivery evidence if available."),
        ],
        "default": [
            text_field("request_title", "Request Title", 1, description="Provide a short and objective title for the request."),
            textarea_field("request_description", "Request Description", 2, description="Describe the situation, what is needed and any relevant system, location or context."),
            select_field("request_priority", "Priority", ["Low", "Medium", "High", "Urgent"], 3, required=False, description="Indicate the operational importance of the request if known."),
            file_field("attachment", "Attachment", 4, description="Attach any document, screenshot or evidence that can help analyse the request."),
        ],
    }

    with Session(engine) as session:
        all_categories = session.exec(
            select(Category).where(Category.isActive == True)
        ).all()

        leaf_categories = []
        for cat in all_categories:
            has_children = session.exec(
                select(Category).where(
                    Category.parentID == cat.id,
                    Category.isActive == True,
                )
            ).first()
            if not has_children:
                leaf_categories.append(cat)

        if not leaf_categories:
            print("No leaf categories found.")
            return

        print(f"Creating form fields for {len(leaf_categories)} leaf categories...")

        created_count = 0
        category_field_ids = {}

        for category in leaf_categories:
            fields_template = category_fields.get(category.name, category_fields["default"])

            category_created_fields = []
            for field_data in fields_template:
                try:
                    created_field = await form_field_service.create_field(field_data)
                    if created_field:
                        created_count += 1
                        category_created_fields.append(created_field.id)
                        print(f"✓ Field '{field_data.label}' created for category '{category.name}'")
                    else:
                        print(f"✗ Failed to create field '{field_data.label}' for '{category.name}'")
                except Exception as e:
                    print(f"✗ Error creating field '{field_data.label}': {e}")

            if category_created_fields:
                category_field_ids[category.id] = category_created_fields

        print(f"\n✓ Total of {created_count} form fields created successfully!")
        print(f"\nCreating forms for {len(category_field_ids)} categories...")
        try:
            await seed_forms_using_form_field_ids(category_field_ids, session)
        except Exception as e:
            print(f"✗ Error creating forms: {e}")
            import traceback
            traceback.print_exc()


async def seed_forms_using_form_field_ids(form_field_ids_by_category: dict[int, list[str]], session: Session):
    from src.core.mongo import mongo_db

    async def ensure_mongo_ready(max_attempts: int = 5, delay_seconds: float = 2.0) -> bool:
        for attempt in range(1, max_attempts + 1):
            try:
                await mongo_db.command("ping")
                return True
            except Exception as exc:
                if attempt == max_attempts:
                    print(f"⚠ MongoDB is not available after {max_attempts} attempts. Skipping form creation. Last error: {exc}")
                    return False
                print(f"⚠ MongoDB not ready for form creation (attempt {attempt}/{max_attempts}): {exc}")
                await asyncio.sleep(delay_seconds)
        return False

    print(f"Starting form creation for {len(form_field_ids_by_category)} categories...")

    if not await ensure_mongo_ready():
        return

    form_service = FormService(
        forms=mongo_db["forms"],
        fields=mongo_db["form_fields"]
    )

    def get_category_path(category: Category) -> list[str]:
        path = [category.name]
        current = category
        while current.parentID:
            parent = session.exec(
                select(Category).where(
                    Category.id == current.parentID,
                    Category.isActive == True,
                )
            ).first()
            if not parent:
                break
            path.append(parent.name)
            current = parent
        path.reverse()
        return path

    def build_form_description(category: Category) -> str:
        path = get_category_path(category)
        service = session.exec(
            select(Service).where(
                Service.id == category.serviceID,
                Service.isActive == True,
            )
        ).first()
        service_name = service.name if service else "this service"

        category_summary = category.description.strip().rstrip(".")
        category_summary = re.sub(r"^(Select this category when|Select this category to|Select this category for)\s+", "", category_summary, flags=re.IGNORECASE)
        category_summary = category_summary[:1].lower() + category_summary[1:] if category_summary else category.name.lower()

        parent_context = path[-2] if len(path) > 1 else service_name

        return (
            f"Complete this form to request support for {category.name.lower()} within {service_name}. "
            f"Use it when the request relates to {category_summary}. "
            f"Include the operational or academic context needed for the helpdesk to validate the case under {parent_context} at the University of Aveiro and route it correctly."
        )

    created_forms_count = 0
    for category_id, field_ids in form_field_ids_by_category.items():
        try:
            category = session.exec(
                select(Category).where(
                    Category.id == category_id,
                    Category.isActive == True,
                )
            ).first()
            if not category:
                print(f"✗ Category {category_id} not found")
                continue

            form_data = FormCreate(
                organizationID=1,
                serviceID=category.serviceID,
                categoryID=category.id,
                name=f"{category.name} Request Form",
                description=build_form_description(category),
                fieldIDs=field_ids
            )

            created_form = await form_service.create_form(form_data)
            if created_form:
                created_forms_count += 1
                print(f"✓ Form created for '{category.name}' (ID: {created_form.id})")
            else:
                print(f"✗ Failed to create form for '{category.name}'")
        except Exception as e:
            print(f"✗ Error creating form for category {category_id}: {e}")
            import traceback
            traceback.print_exc()

    print(f"\n✓ Total of {created_forms_count} forms created successfully!")


async def main():
    print("\nStarting database population...\n")

    await seed_organizations()
    await seed_services()
    await seed_categories()
    await seed_users()
    await seed_form_fields()
    await seed_sla_rules()


    print("\nDatabase populated successfully!\n")


if __name__ == "__main__":
    asyncio.run(main())