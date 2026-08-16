export const TERMS_VERSION = '1.0';
export const TERMS_EFFECTIVE_DATE = '2026-05-30';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    content: (
      <p>
        By accessing or using the QuickDesk IT helpdesk platform you agree to be bound by these Terms
        and Conditions. If you do not agree, you may not use the platform. These terms apply to all
        users, including end users, support workers, and organization administrators.
      </p>
    ),
  },
  {
    title: '2. Acceptable Use',
    content: (
      <>
        <p className="mb-2">
          You agree to use QuickDesk only for its intended purpose — submitting, managing, and
          resolving IT support requests within your organization. Permitted uses include:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
          <li>Submitting tickets for legitimate IT issues or service requests.</li>
          <li>Communicating professionally with support staff through the messaging system.</li>
          <li>Reviewing the status of your own tickets and support history.</li>
          <li>Uploading files directly related to the reported issue, within the allowed size limits.</li>
        </ul>
      </>
    ),
  },
  {
    title: '3. Prohibited Conduct and Misuse',
    content: (
      <>
        <p className="mb-2">
          The following actions are strictly prohibited and may result in account suspension or
          termination:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
          <li>Submitting false, fraudulent, or malicious support tickets.</li>
          <li>Harassing, threatening, or using abusive language towards support staff or other users.</li>
          <li>Attempting to exploit or abuse the ticketing system to gain unauthorized access or benefits.</li>
          <li>Uploading malicious files, scripts, or executables through ticket attachments.</li>
          <li>Using the platform to distribute spam, malware, or any form of harmful content.</li>
          <li>Attempting to access other users' tickets or data without authorization.</li>
          <li>Reverse engineering, scraping, or interfering with the platform's functionality.</li>
        </ul>
      </>
    ),
  },
  {
    title: '4. Responsibilities of Users',
    content: (
      <p>
        You are responsible for maintaining the confidentiality of your account credentials and for
        all activity that occurs under your account. You must notify your organization administrator
        immediately if you suspect unauthorized access. You are responsible for providing accurate
        information when submitting support requests to enable efficient resolution.
      </p>
    ),
  },
  {
    title: '5. Responsibilities of Organization Administrators',
    content: (
      <p>
        Organization administrators are responsible for managing user accounts within their
        organization, including granting and revoking access. Administrators must ensure that users
        within their organization comply with these Terms and Conditions. Administrators are
        accountable for the configuration of services, categories, and forms deployed on the platform.
      </p>
    ),
  },
  {
    title: '6. Limitation of Liability',
    content: (
      <>
        <p className="mb-2">
          QuickDesk is provided on an "as is" and "as available" basis. The platform does not
          guarantee uninterrupted or error-free service. To the fullest extent permitted by applicable
          law, QuickDesk and its operators shall not be liable for:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-3">
          <li>Service interruptions, downtime, or data loss arising from technical failures.</li>
          <li>Delays in ticket resolution caused by factors outside the platform's control.</li>
          <li>
            Indirect, incidental, or consequential damages resulting from the use or inability to use
            the platform.
          </li>
        </ul>
        <p>
          Planned maintenance windows will be communicated in advance wherever possible. Emergency
          maintenance may be performed without prior notice.
        </p>
      </>
    ),
  },
  {
    title: '7. Data and Privacy',
    content: (
      <p>
        Information submitted through support tickets, including descriptions, attachments, and
        messages, is stored and processed to facilitate IT support. Access to this data is restricted
        to the submitting user, assigned support workers, and organization administrators. QuickDesk
        does not sell or share personal data with third parties outside the scope of service delivery.
      </p>
    ),
  },
  {
    title: '8. Intellectual Property',
    content: (
      <p>
        All content, trademarks, logos, and software comprising the QuickDesk platform are the
        property of their respective owners. You may not reproduce, distribute, or create derivative
        works from any part of the platform without explicit written permission.
      </p>
    ),
  },
  {
    title: '9. Applicable Law and Jurisdiction',
    content: (
      <p>
        These Terms and Conditions are governed by and construed in accordance with the laws of
        Portugal and applicable European Union regulations, including the General Data Protection
        Regulation (GDPR). Any disputes arising from the use of the platform shall be subject to the
        exclusive jurisdiction of the competent courts of Portugal.
      </p>
    ),
  },
  {
    title: '10. Right to Update Terms',
    content: (
      <p>
        QuickDesk reserves the right to modify these Terms and Conditions at any time. Users will be
        notified of material changes and may be required to re-accept updated terms before continuing
        to use the platform. Continued use of the platform after notification constitutes acceptance
        of the revised terms. The version number and effective date at the top of this document
        reflect the current revision.
      </p>
    ),
  },
];

export function TermsContent() {
  return (
    <article className="w-full max-w-3xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Terms and Conditions</h1>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 px-3 py-1 rounded-full font-medium">
            Version {TERMS_VERSION}
          </span>
          <span>Effective {TERMS_EFFECTIVE_DATE}</span>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-8">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-base font-semibold text-foreground mb-3 pb-2 border-b border-border">
              {section.title}
            </h2>
            <div className="text-sm leading-relaxed text-foreground/80">{section.content}</div>
          </section>
        ))}
      </div>
    </article>
  );
}