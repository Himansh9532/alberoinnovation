import { Link } from "react-router-dom";
import { StandardPage } from "./StandardPage.jsx";

export const FEATURE_LANDING_PAGES = {
  "/resume-builder": {
    name: "the resume builder",
    secondary: { to: "/ats-checker", label: "Check my ATS score free" },
    cta: { title: "Turn your details into a clean resume.", copy: "Free to start. Check the result against a job description before you apply." },
    title: "Build a clear fresher resume and check it before applying.",
    description: "Create a structured student or fresher resume, choose an ATS-friendly template, then review resume sections and job-description keywords. The checks are guidance, not an employer ATS score.",
    photo: "tool-resume-builder",
    photoAlt: "A student writing notes beside a laptop and printed resume pages",
    illustration: "/career-resources.svg",
    illustrationAlt: "A learner organizing career resources and resume details",
    startTo: "/resume/builder",
    startLabel: "Open Resume Builder",
    benefits: [
      ["Build from your details", "Add education, projects, internships, experience, and skills in a clear resume structure."],
      ["Choose a visual template", "Preview six optional photo-ready styles, adjust the accent color, and reorder sections."],
      ["Export on your device", "Review the finished preview, then print to PDF or download a Word document."],
    ],
    privacy: "Resume text is stored in your account and an optional profile photo stays in this browser. Resume text is sent to an AI service only when you choose an AI feature; the builder does not send your photo to AI.",
    related: [{ to: "/ats-checker", label: "Check your resume's ATS score" }, { to: "/ai-interview", label: "Practise for an interview" }],
  },
  "/ai-interview": {
    name: "interview practice",
    secondary: { to: "/ats-checker", label: "Check my ATS score free" },
    cta: { title: "Your next interview is a practice session away.", copy: "Pick a role, answer at your own pace, and review the feedback." },
    title: "Practice AI mock interviews for fresher roles in India.",
    description: "Prepare for role-focused and behavioral interviews with generated questions, a guided practice session, and feedback you can review. Useful for students and freshers preparing for opportunities in India.",
    photo: "tool-ai-interview",
    photoAlt: "A student in a formal shirt speaking to a laptop during a practice video interview",
    illustration: "/illustrations/ai-interview.webp",
    illustrationAlt: "A student practising a video interview with a friendly AI interviewer, with feedback stars and a rising progress chart beside her",
    startTo: "/interview/start",
    startLabel: "Start Interview Practice",
    benefits: [
      ["Choose your direction", "Set a field, domain, and interview length before starting a practice session."],
      ["Use your resume only by choice", "Resume text is sent for question generation only after you provide consent in the interview setup."],
      ["Review your answers", "Practice at your pace and review feedback for strengths and areas to improve."],
    ],
    privacy: "Your original resume file stays on your device. The app asks before sending extracted resume text to the AI provider for tailored questions.",
    related: [{ to: "/ats-checker", label: "Check your resume's ATS score" }, { to: "/resume-builder", label: "Build a resume first" }],
  },
  "/skill-assessment": {
    name: "skill assessments",
    secondary: { to: "/ats-checker", label: "Check my ATS score free" },
    cta: { title: "Find out what to revise before placements.", copy: "Choose a subject, answer the questions and get a list of topics to work on." },
    title: "Explore a free online skill assessment for students in India.",
    description: "Answer subject- or domain-based practice questions, then review AI feedback and suggested learning steps. The free plan includes one lifetime AI practice start shared between skill assessments and interview practice; check pricing for current limits.",
    photo: "tool-skill-assessment",
    photoAlt: "A student concentrating on a laptop test with a pen and rough paper",
    illustration: "/illustrations/skill-assessment.webp",
    illustrationAlt: "Two students taking an online multiple-choice quiz together, with a timer and a skills radar chart",
    startTo: "/assessment",
    startLabel: "Explore Skill Assessment",
    benefits: [
      ["Choose a subject or field", "Select from available academic branches, courses, and domains to focus your practice."],
      ["Review learning feedback", "Use the result summary to identify topics to revisit and practical next steps."],
      ["Treat results as guidance", "The practice assessment is for self-improvement, not a certified qualification or hiring decision."],
    ],
    privacy: "Assessment requests are processed according to your account and the Albero Recruitment AI privacy policy. Review the consent and plan information shown before starting.",
    related: [{ to: "/ats-checker", label: "Check your resume's ATS score" }, { to: "/career-guidance", label: "Explore career guidance tools" }, { to: "/ai-interview", label: "Practise a mock interview" }],
    faqs: [
      ["What does an online skill assessment for students cover?", "Choose from the available academic branches, courses, and domains. Questions and feedback focus on the selected subject or field."],
      ["Is the Albero Recruitment AI skill assessment free?", "The Free plan includes one lifetime AI practice start shared between skill assessments and interview practice. Check the pricing page for current plan limits."],
      ["Does an assessment certify my skills?", "No. It is a practice and self-improvement tool, not a certified qualification or hiring decision. Use the feedback to plan what to study next."],
    ],
  },
  "/career-guidance": {
    name: "career guidance",
    secondary: { to: "/ats-checker", label: "Check my ATS score free" },
    cta: { title: "Not sure which direction to take?", copy: "Compare fields, the skills they need and a roadmap you can start this week." },
    title: "Practical career guidance tools for college students in India.",
    description: "Explore your skills, practice interviews, build a resume, and review career roadmaps. Use these tools to consider next steps; your choices and goals remain your own.",
    photo: "tool-career-guidance",
    photoAlt: "A student and a mentor talking over a notebook on a campus bench",
    illustration: "/illustrations/career-guidance.webp",
    illustrationAlt: "A student at a crossroads of paths leading to technology, business, healthcare, design, law and agriculture, holding a phone with a step-by-step plan",
    startTo: "/domains",
    startLabel: "Explore Career Fields",
    benefits: [
      ["Understand skills to build", "Try a subject- or domain-based assessment and use its feedback to identify topics for further practice."],
      ["Prepare for opportunities", "Practice role-focused interview questions and organize relevant projects, education, and experience in your resume."],
      ["Explore possible next steps", "Review career pathways and learning resources as starting points, then verify important decisions with trusted advisors."],
    ],
    privacy: "Albero Recruitment AI offers practice and planning tools, not professional placement or guaranteed career outcomes. Review each tool's plan, consent, and privacy details before use.",
    related: [{ to: "/ats-checker", label: "Check your resume's ATS score" }, { to: "/skill-assessment", label: "Try a skill assessment" }, { to: "/resume-builder", label: "Build a fresher resume" }],
    faqs: [
      ["What career guidance tools are useful for college students?", "Skill assessments, resume-building tools, mock interview practice, and career roadmaps can help organize questions and possible next steps."],
      ["Can a career tool choose the right career for me?", "No tool can make that decision for you. Use suggestions as a starting point and consider your interests, circumstances, and advice from people you trust."],
      ["Can freshers use these tools?", "Yes. Students and early-career users can practice interview answers, review skills, and organize education, projects, internships, and experience."],
    ],
  },
  "/research-assistant": {
    name: "the research paper finder",
    secondary: { to: "/ats-checker", label: "Check my ATS score free" },
    cta: { title: "Start your literature review with better papers.", copy: "Search by topic, filter by year and type, and export your citations." },
    title: "Find research papers and explore their abstracts.",
    description: "Search scholarly work by subject, field, year, and publication type. An optional AI assistant can summarize an available abstract or answer a question about it.",
    photo: "tool-research-assistant",
    photoAlt: "A researcher reading papers at a library desk with a laptop open",
    illustration: "/illustrations/research-assistant.webp",
    illustrationAlt: "A researcher searching for papers on her laptop, surrounded by bookmarked papers, a citation card and an AI summary",
    startTo: "/research",
    startLabel: "Explore Research Papers",
    benefits: [
      ["Search scholarly work", "Filter papers by field, subject, dates, work type, and open access."],
      ["Save your research locally", "Keep searches, paper notes, and citations in this browser and export BibTeX or RIS."],
      ["Ask about an abstract", "When available, request an AI summary or ask a follow-up grounded in the abstract."],
    ],
    privacy: "The AI assistant sends paper metadata, the available abstract, and your question only when you choose an AI action. AI availability depends on your account plan.",
    related: [{ to: "/ats-checker", label: "Check your resume's ATS score" }, { to: "/ai-interview", label: "Practise an interview" }, { to: "/resume-builder", label: "Build your resume" }],
  },
  "/jd-match": {
    name: "the resume and job match",
    title: "Compare your resume with a job description.",
    description: "Paste a job description and your resume to see a match score, matched and missing keywords, and eligibility checks such as CGPA, batch and degree. It runs in your browser, free, with no sign-up.",
    photo: "tool-jd-match",
    photoAlt: "Hands comparing two printed pages side by side with a marker",
    illustration: "/illustrations/jd-match.webp",
    illustrationAlt: "A resume and a job description side by side, with matching keywords connected and two missing keywords outlined",
    startTo: "/ats-checker",
    startLabel: "Check my resume free",
    secondary: { to: "/resume-builder", label: "Build a resume first" },
    benefits: [
      ["See exactly what is missing", "Matched and missing job-description keywords, grouped by importance, so you know what to add or reword."],
      ["Check eligibility early", "Experience, degree, CGPA/percentage and batch requirements are compared with your resume before you apply."],
      ["Tailor only if you choose", "After signing in you can create a role-focused draft and keep it as its own version. Check every line against your real experience before using it."],
      ["Rehearse for the same job", "See which skills to prove and which gaps to revise, then start a mock interview written from that job description."],
    ],
    privacy: "The comparison runs on your device and your resume is not uploaded. Resume text is sent to the AI provider only if you sign in and choose the tailoring action.",
    cta: { title: "Have a job description open?", copy: "Paste it with your resume and see your score in seconds." },
    related: [{ to: "/resume-builder", label: "Build or edit your resume" }, { to: "/ai-interview", label: "Practise for the job interview" }],
  },
};

/** The hero carries the first sentence; the rest of the description sits beside the benefits. */
function splitDescription(text) {
  const end = text.indexOf(". ");
  return end < 0 ? [text, ""] : [text.slice(0, end + 1), text.slice(end + 2)];
}

export default function FeatureLandingPage({ page }) {
  const [lead, detail] = splitDescription(page.description);
  return (
    <StandardPage
      title={page.title}
      description={lead}
      illustration={page.illustration}
      illustrationAlt={page.illustrationAlt}
      photo={page.photo}
      photoAlt={page.photoAlt}
      startTo={page.startTo}
      startLabel={page.startLabel}
      secondary={page.secondary}
      cta={page.cta}
    >
      <section className="mk-split" aria-labelledby="feature-landing-benefits">
        <div className="mk-split-head">
          <h2 id="feature-landing-benefits">What you can do with {page.name}</h2>
          {detail && <p>{detail}</p>}
        </div>
        <div>
          <ul className="mk-rows mk-benefits">
            {page.benefits.map(([title, copy]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ul>
          <p className="mk-privacy">{page.privacy}</p>
        </div>
      </section>
      {page.faqs?.length > 0 && (
        <section className="mk-split" aria-labelledby="feature-landing-faq">
          <h2 id="feature-landing-faq">Frequently asked questions</h2>
          <div className="mk-faqs">
            {page.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
          </div>
        </section>
      )}
      <nav className="mk-split mk-related" aria-labelledby="feature-landing-related">
        <h3 id="feature-landing-related">Related tools</h3>
        <ul className="mk-rows">
          {page.related.map((item) => <li key={item.to}><Link to={item.to} className="mk-related-link">{item.label}</Link></li>)}
        </ul>
      </nav>
    </StandardPage>
  );
}
