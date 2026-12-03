import { ArrowRight, ClipboardCheck, ClipboardPaste, Compass, FileUp, Library, ListChecks, MessagesSquare, PenLine, ScanSearch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { SectionHeading } from "./StandardPage.jsx";

const tools = [
  { icon: ScanSearch, title: "ATS resume checker", copy: "Paste a job description, add your resume and see your match score, missing keywords and eligibility gaps.", to: "/ats-checker", badge: "Free · no sign-up" },
  { icon: PenLine, title: "Resume builder", copy: "Build a clean, single-column fresher resume with education, CGPA, projects and internships — export to PDF or Word.", to: "/resume-builder" },
  { icon: MessagesSquare, title: "AI mock interview", copy: "Practise role-based and HR questions for campus placements and review feedback on your answers.", to: "/ai-interview" },
  { icon: ClipboardCheck, title: "Skill assessment", copy: "Test yourself on a subject or domain and get a list of topics to revise next.", to: "/skill-assessment" },
  { icon: Compass, title: "Career explorer", copy: "Compare career fields, the skills they need and a step-by-step roadmap to get started.", to: "/career-guidance" },
  { icon: Library, title: "Research paper finder", copy: "Search scholarly papers by topic, year and type, and save citations as BibTeX or RIS.", to: "/research-assistant" },
];

const steps = [
  { icon: ClipboardPaste, title: "Paste the job description", copy: "From a placement-cell notice, LinkedIn or Naukri post — any role you want to apply for." },
  { icon: FileUp, title: "Add your resume", copy: "Upload a PDF or Word file, or paste the text. It is read in your browser." },
  { icon: ListChecks, title: "Fix what is missing", copy: "Get the missing keywords, eligibility checks (CGPA, batch, degree) and a prioritised fix list." },
];

export default function HomePage() {
  return (
    <main className="page-shell mk-home">
      <section className="wrap mk-hero" aria-labelledby="home-title">
        <div className="mk-hero-copy">
          <span className="eyebrow">Free ATS resume checker</span>
          <h1 id="home-title">Check your resume against any job description — free ATS score in seconds.</h1>
          <p className="mk-lead">See your match score, the exact keywords you are missing and whether you meet the eligibility criteria — before you apply. Built for students and freshers in India.</p>
          <div className="mk-actions">
            <Link to="/ats-checker" className="primary-button">Check my resume free <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link to="/register" className="secondary-button">Create free account</Link>
          </div>
          <p className="mk-hero-note"><ShieldCheck size={16} aria-hidden="true" /> No sign-up needed for the ATS check. Your resume is not uploaded.</p>
        </div>

        <figure className="mk-sample" aria-labelledby="mk-sample-caption">
          <figcaption id="mk-sample-caption">Example report</figcaption>
          <div className="mk-sample-score">
            <span className="mk-sample-ring" aria-hidden="true"><strong>72</strong><small>/100</small></span>
            <div>
              <strong>Data Analyst — Fresher</strong>
              <small>Match score for one sample resume</small>
            </div>
          </div>
          <dl className="mk-sample-list">
            <div><dt>Missing keywords</dt><dd><span>Power BI</span><span>SQL joins</span><span>Excel pivot tables</span></dd></div>
            <div><dt>Eligibility</dt><dd>CGPA 7.0+ <b className="ok">met</b> · 2025 batch <b className="ok">met</b></dd></div>
            <div><dt>Top fix</dt><dd>Add a project that shows SQL on real data.</dd></div>
          </dl>
        </figure>
      </section>

      <section className="mk-band" aria-labelledby="home-tools-title">
        <div className="wrap">
          <SectionHeading eyebrow="Tools" title="Everything you need to get placement-ready" description="Start with the free ATS check, then use the other tools when you need them." id="home-tools-title" />
          <div className="mk-tools">
            {tools.map(({ icon: Icon, title, copy, to, badge }) => (
              <Link key={to} to={to} className="mk-tool">
                <span className="mk-tool-icon" aria-hidden="true"><Icon size={20} /></span>
                <h3>{title}{badge && <em className="sc-badge">{badge}</em>}</h3>
                <p>{copy}</p>
                <span className="mk-tool-link">Learn more <ArrowRight size={15} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap mk-section" aria-labelledby="home-steps-title">
        <SectionHeading eyebrow="How it works" title="Three steps to a stronger application" id="home-steps-title" />
        <ol className="mk-steps">
          {steps.map(({ icon: Icon, title, copy }, index) => (
            <li key={title}>
              <span className="mk-step-number" aria-hidden="true">{index + 1}</span>
              <Icon size={20} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
        <p className="mk-privacy"><ShieldCheck size={18} aria-hidden="true" /> <span><strong>Your resume stays on your device.</strong> The ATS check runs in your browser. AI features such as interview practice and resume tailoring send text to our AI provider only when you choose to use them.</span></p>
      </section>

      <section className="wrap mk-media-split" aria-labelledby="home-audience-title">
        <img
          className="mk-illustration"
          src="/illustrations/students-team.webp"
          alt="A group of college students gathered around a laptop, smiling at their results, with progress charts and checklists around them"
          width={1040}
          height={693}
          loading="lazy"
          decoding="async"
        />
        <div>
          <SectionHeading eyebrow="Built for students and freshers" title="Placement season, without the guesswork" id="home-audience-title" />
          <ul className="mk-checklist">
            <li>Know exactly which keywords a job description expects before you apply.</li>
            <li>Check eligibility filters such as CGPA, batch and experience in one pass.</li>
            <li>Practise HR, technical and campus-style interviews at your own pace.</li>
            <li>Plan your next skills with the Career Explorer and free learning resources.</li>
          </ul>
        </div>
      </section>

      <section className="wrap mk-cta" aria-labelledby="home-cta-title">
        <div>
          <h2 id="home-cta-title">Applying somewhere this week?</h2>
          <p>Check your resume against that job description first. It is free and takes under a minute.</p>
        </div>
        <Link to="/ats-checker" className="primary-button">Check my resume free <ArrowRight size={17} aria-hidden="true" /></Link>
      </section>
    </main>
  );
}
