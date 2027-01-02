import { Link } from "react-router-dom";

const privacySections = [
  {
    title: "Information we handle",
    paragraphs: [
      "Account details: when you create an account we handle your name and email address. Sign-in is provided by Google Firebase Authentication (email and password, or a sign-in provider such as Google). We keep a basic account profile with your name, email, sign-in method, number of sign-ins and last sign-in time.",
      "Resume text: if you save a resume while signed in with a full account, its text is stored with your account so you can open it on another device. You can remove the saved copy from the My Resume page at any time.",
      "Plans and payments: if you buy a plan we keep your plan, its expiry date, monthly usage counts and order details. Payments are processed by Razorpay; we do not receive or store your card or UPI credentials.",
      "Contact form: if you send a message we store your name, email address, selected topic, message and submission time so our team can reply.",
    ],
  },
  {
    title: "What stays in your browser",
    paragraphs: [
      "The ATS Resume Checker runs entirely in your browser; the resume and job description you paste into it are not sent to our servers or to an AI provider. If you are signed in and have no saved resume yet, the first one you check is also kept in this browser so your other tools can use it. Drafts, tailored resume versions, preferences, assessment results, your research library and saved searches are kept in your browser's local storage on this device.",
    ],
  },
  {
    title: "AI features",
    paragraphs: [
      "Text is sent to an AI provider only when you choose an AI feature — for example AI resume review, job match and tailoring, AI mock interviews, skill assessments, or AI research paper help. Only the text needed for that request is sent, to generate the result you asked for. Review the on-screen notice before submitting; the provider's own terms also apply to that processing.",
      "AI results are guidance only. We do not add skills, metrics or other claims to your resume unless you choose to apply a suggestion.",
    ],
  },
  {
    title: "How information is used",
    paragraphs: [
      "We use information to provide and secure your account, run the tools you request, apply plan limits, send payment receipts, respond to support requests and maintain the service. The admin dashboard shows account activity and the size of stored resume text, not resume contents.",
    ],
  },
  {
    title: "Service providers and sharing",
    paragraphs: [
      "We use third-party services for hosting, sign-in and database storage (Google Firebase), payments (Razorpay), email delivery, AI features, and job listings (job search sends your search location to a job-listing provider). Information is shared with a provider only when needed for the function you use, or where disclosure is required by law.",
    ],
  },
  {
    title: "Cookies and browser storage",
    paragraphs: [
      "The site does not set advertising or analytics cookies. It uses essential browser storage (localStorage and sessionStorage) for core functionality: keeping you signed in, your resume drafts and builder settings, research library and saved searches, practice history and in-progress sessions, your last ATS check, the workspace sidebar width, and whether you dismissed the storage notice. Firebase sign-in, when used, keeps its own session data in your browser.",
      "You can clear this data in your browser settings at any time; doing so may sign you out or remove locally saved drafts, history and preferences.",
    ],
  },
  {
    title: "Retention and your choices",
    paragraphs: [
      "Information is kept for as long as needed to provide the service and meet applicable obligations. You can delete your saved resume from the My Resume page and clear browser data yourself. To ask about accessing, correcting or deleting your account information, contact us; we may need to verify your request and retain some records (such as payment records) where required.",
    ],
  },
  {
    title: "Security and changes",
    paragraphs: [
      "We use reasonable measures to protect information, but no online service or storage method can be guaranteed completely secure. We may update this policy as the service changes; the date at the top shows when it was last revised.",
    ],
  },
];

const termsSections = [
  {
    title: "Using Albero Recruitment AI",
    paragraphs: [
      "Albero Recruitment AI provides resume, ATS-check, interview-practice, assessment, research and career-guidance tools for students and job seekers. You agree to use the service lawfully, provide accurate account information, keep your sign-in details secure, and not interfere with the service or attempt unauthorized access.",
    ],
  },
  {
    title: "Your content",
    paragraphs: [
      "You are responsible for content you submit and must have the rights and permissions needed to use it. You keep your rights to your content. You allow Albero Recruitment AI and the service providers needed to operate a feature to process that content only to provide and maintain the features you request.",
      "Do not submit information you are not authorized to share. Before using an AI feature, read its on-screen notice about what will be sent to an AI provider.",
    ],
  },
  {
    title: "AI-generated and educational results",
    paragraphs: [
      "AI-generated responses, assessments, resume suggestions, and career information may be incomplete, inaccurate, or unsuitable for your situation. Review and verify results before relying on or sharing them.",
      "Albero Recruitment AI is a learning and career-support tool, not professional, legal, financial, medical, or hiring advice. It does not guarantee employment, admission, assessment outcomes, or other results.",
    ],
  },
  {
    title: "Accounts, plans, and third parties",
    paragraphs: [
      "Some features require an account or are subject to the plan limits and prices shown on the Pricing page. Paid plans are one-time purchases for the term you choose and do not renew automatically; when a term ends, your account returns to the Free plan. For billing or refund questions, contact us.",
      "Payment processing, sign-in providers, and linked third-party services may have their own terms; you are responsible for reviewing those terms when using them.",
    ],
  },
  {
    title: "Service and intellectual property",
    paragraphs: [
      "The service, its design, and its materials are owned by Albero Academy or its licensors and may be used only as permitted by these terms and applicable law. We may update, suspend, or discontinue features to maintain or improve the service.",
    ],
  },
  {
    title: "Changes and contact",
    paragraphs: [
      "We may revise these terms when the service or applicable requirements change. Continued use after an update means you accept the revised terms, to the extent permitted by law. If you have a question, contact us at",
    ],
    contact: true,
  },
];

function LegalDocument({ title, description, sections }) {
  return (
    <main className="page-shell legal-page">
      <article className="wrap legal-document">
        <header className="legal-heading">
          <h1>{title}</h1>
          <p>{description}</p>
          <p className="legal-updated">Last updated: December 2, 2026</p>
        </header>
        <div className="legal-sections">
          {sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}{section.contact && index === section.paragraphs.length - 1 && <> <a href="mailto:info@alberoacademy.com">info@alberoacademy.com</a>.</>}</p>
              ))}
            </section>
          ))}
        </div>
        <p className="legal-contact">Questions? <Link to="/contact">Contact us</Link>.</p>
      </article>
    </main>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      description="How Albero Recruitment AI handles information when you use our website and tools."
      sections={privacySections}
    />
  );
}

export function TermsOfServicePage() {
  return (
    <LegalDocument
      title="Terms of Service"
      description="The terms for accessing and using Albero Recruitment AI."
      sections={termsSections}
    />
  );
}
