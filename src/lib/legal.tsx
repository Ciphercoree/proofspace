import Link from "next/link";

export const LEGAL_UPDATED = "5 December 2026";

type Doc = { title: string; summary: string; body: React.ReactNode };

export const legalDocs: Record<string, Doc> = {
  privacy: {
    title: "Privacy policy",
    summary: "What we collect, why, and the control you have over it.",
    body: (
      <>
        <h2>What this covers</h2>
        <p>
          This policy explains how PROOFSPACE handles personal data on this website and, once accounts launch, on the
          platform. PROOFSPACE is in early development. Today the only personal data we collect is what you send us
          through the contact and early-access forms.
        </p>
        <h2>What we collect today</h2>
        <ul>
          <li><strong>Contact form:</strong> your name, email address, topic, optional organisation and your message.</li>
          <li><strong>Early access:</strong> your name, email address, the role that describes you best and the plan you are interested in.</li>
          <li><strong>Technical data:</strong> your IP address is used briefly in memory to limit abuse of the forms. It is not stored with your submission.</li>
        </ul>
        <h2>What we will collect when accounts open</h2>
        <ul>
          <li>Account details: name, email address and an authentication credential (managed by our authentication provider).</li>
          <li>Profile content you choose to add: skills, projects, evidence files, links and roadmap goals.</li>
          <li>Assessment records: the evidence submitted, the rubric used, the result and which engine produced it.</li>
          <li>Verification records: method, issuer, status, dates and the evidence they refer to.</li>
        </ul>
        <p>We will never ask for, infer or use protected characteristics (such as ethnicity, religion, health or sexual orientation) to rank, filter or match people.</p>
        <h2>How we use it</h2>
        <ul>
          <li>To reply to your message, or to tell you when accounts open.</li>
          <li>To run the platform features you choose to use.</li>
          <li>To keep the service secure and prevent abuse.</li>
        </ul>
        <p>We do not sell personal data. We do not use advertising trackers.</p>
        <h2>AI processing</h2>
        <p>
          When you request an AI assessment, the evidence you submit is sent to an AI model provider to produce the
          assessment. We use providers under terms that do not allow them to train models on your submissions. Each
          assessment records which engine produced it.
        </p>
        <h2>Who processes data for us</h2>
        <p>
          Our database and file storage are hosted by Supabase, and the website is hosted by our hosting provider. If you subscribe to a paid plan,
          Stripe processes the payment. If email notifications are switched on, Resend delivers them. These providers process data only on our instructions.
        </p>
        <h2>How long we keep it</h2>
        <p>Contact messages are kept for up to 24 months. Early-access sign-ups are kept until accounts launch and you have been notified, or until you ask us to remove them.</p>
        <h2>Your rights</h2>
        <p>
          You can ask to access, correct, export or delete your data, or object to how it is used. Send the request
          through the <Link href="/contact">contact form</Link> and we will respond within 30 days.
        </p>
        <h2>Changes</h2>
        <p>If we change this policy in a meaningful way, we will update the date above and, for account holders, tell you by email.</p>
      </>
    ),
  },
  terms: {
    title: "Terms of service",
    summary: "The rules for using PROOFSPACE, in plain language.",
    body: (
      <>
        <h2>About these terms</h2>
        <p>These terms apply to your use of the PROOFSPACE website and, once launched, the platform. By using it, you agree to them.</p>
        <h2>Your content</h2>
        <ul>
          <li>You keep ownership of everything you upload. You give us permission to host and display it as your visibility settings direct.</li>
          <li>Only submit work you created or have the right to share. If you worked on something with others, credit them.</li>
          <li>Do not upload confidential material belonging to an employer or client without their permission.</li>
        </ul>
        <h2>Honesty</h2>
        <ul>
          <li>Do not misrepresent who you are, what you made or what you have been verified for.</li>
          <li>Do not attempt to manipulate assessments, for example with hidden instructions aimed at an AI system.</li>
        </ul>
        <h2>What assessments and verifications are</h2>
        <p>
          AI assessments are automated feedback against a published rubric. They are not qualifications, accreditation
          or a guarantee of competence. A verification confirms only the specific fact it describes, by the method it
          names: a repository check shows control of a repository, not authorship; a human review is a named reviewer’s judgement of the
          evidence; an organisation credential is that organisation’s statement. Employers remain responsible for their own hiring decisions.
        </p>
        <h2>Employers and organisations</h2>
        <ul>
          <li>Opportunities must be real, lawful and accurately described.</li>
          <li>You may not use PROOFSPACE to discriminate on the basis of protected characteristics.</li>
          <li>Candidate data may be used only for the recruitment purpose it was shared for.</li>
        </ul>
        <h2>Acceptable use</h2>
        <p>Follow the <Link href="/legal/community">community guidelines</Link>. Do not attack, scrape, overload or attempt unauthorised access to the service.</p>
        <h2>Paid plans</h2>
        <p>
          Prices, billing period and what each plan includes are shown before you pay. Payments are taken by Stripe; we never see or store
          your card details. You can cancel at any time from the billing portal, and paid features last until the end of the period you paid for.
          Verification can’t be bought: no plan makes a skill, project or organisation verified.
        </p>
        <h2>Availability and liability</h2>
        <p>PROOFSPACE is in development and provided “as is”. We work to keep it reliable and secure, but we cannot promise it will always be available or error-free. Nothing in these terms limits liability that cannot be limited by law.</p>
        <h2>Ending your use</h2>
        <p>You can delete your account at any time. We may suspend accounts that break these terms, and we will explain why unless the law prevents it.</p>
      </>
    ),
  },
  cookies: {
    title: "Cookie policy",
    summary: "We keep this short because we use very little.",
    body: (
      <>
        <h2>What we use today</h2>
        <p>This website does not set advertising or analytics cookies. It uses your browser’s session storage for one thing:</p>
        <ul>
          <li><strong>ps-intro</strong> (session storage): remembers that the opening animation has played, so it does not repeat on every page. It is deleted when you close the tab.</li>
        </ul>
        <h2>When accounts launch</h2>
        <p>Signing in will use strictly necessary cookies to keep you logged in securely. These are required for the service to work and are not used for tracking.</p>
        <h2>Changes</h2>
        <p>If we ever add optional cookies, such as privacy-respecting analytics, we will list them here and ask for your consent first where the law requires it.</p>
      </>
    ),
  },
  community: {
    title: "Community guidelines",
    summary: "PROOFSPACE is for meaningful work and professional growth.",
    body: (
      <>
        <h2>The spirit</h2>
        <p>PROOFSPACE exists to help people show real ability and get better. Treat others the way you would in a good workplace: be direct, generous and honest.</p>
        <h2>Be truthful</h2>
        <ul>
          <li>Represent your skills and your contributions accurately. Credit collaborators.</li>
          <li>Never submit someone else’s work as your own.</li>
          <li>Do not fake verifications, reviews or endorsements.</li>
        </ul>
        <h2>Be respectful</h2>
        <ul>
          <li>No harassment, hate speech, threats or discrimination.</li>
          <li>Give feedback about the work, not the person.</li>
          <li>Respect people’s privacy. Do not share someone’s personal information without their permission.</li>
        </ul>
        <h2>Keep it professional</h2>
        <ul>
          <li>No spam, unsolicited bulk messages or misleading opportunities.</li>
          <li>No illegal content, malware or sexually explicit material.</li>
        </ul>
        <h2>Reporting and enforcement</h2>
        <p>You can report profiles, projects, comments, opportunities and organisations, and block other members. Reports are reviewed by people, and we never tell someone who reported them. Depending on severity, we may remove content, restrict features or suspend accounts. You can appeal any decision through the <Link href="/contact">contact form</Link>.</p>
      </>
    ),
  },
};
