import { Link } from "react-router-dom";
import ScoreRule from "../../components/shared/ScoreRule.jsx";
import SitePhoto from "../../components/shared/SitePhoto.jsx";
import HomePrograms from "../courses/HomePrograms.jsx";
import { SectionHeading } from "./StandardPage.jsx";

const tools = [
  { title: "ATS resume checker", copy: "Paste a job description, add your resume and see your match score, missing keywords and eligibility gaps.", to: "/ats-checker", badge: "Free, no sign-up" },
  { title: "Resume builder", copy: "Build a clean, single-column fresher resume with education, CGPA, projects and internships, then export it to PDF or Word.", to: "/resume-builder" },
  { title: "AI mock interview", copy: "Practise role-based and HR questions for campus placements and review feedback on your answers.", to: "/ai-interview" },
  { title: "Skill assessment", copy: "Test yourself on a subject or domain and get a list of topics to revise next.", to: "/skill-assessment" },
  { title: "Career explorer", copy: "Compare career fields, the skills they need and a step-by-step roadmap to get started.", to: "/career-guidance" },
  { title: "Research paper finder", copy: "Search scholarly papers by topic, year and type, and save citations as BibTeX or RIS.", to: "/research-assistant" },
];

const steps = [
  { title: "Paste the job description", copy: "From a placement-cell notice, LinkedIn or Naukri post: any role you want to apply for." },
  { title: "Add your resume", copy: "Upload a PDF or Word file, or paste the text. It is read in your browser." },
  { title: "Fix what is missing", copy: "Get the missing keywords, eligibility checks (CGPA, batch, degree) and a prioritised fix list." },
];

export default function HomePage() {
  return (
    <main className="page-shell mk-home">
      <div className="proof">
        <section className="wrap mk-hero" aria-labelledby="home-title">
          <div className="mk-hero-copy">
            <h1 id="home-title">Check your resume against any job description</h1>
            <p className="mk-lead">Get a free ATS score, the keywords you are missing and your eligibility before you apply.</p>
            <div className="mk-actions">
              <Link to="/ats-checker" className="primary-button">Check my resume free</Link>
              <Link to="/register" className="secondary-button">Create free account</Link>
            </div>
            <p className="mk-hero-note">No sign-up needed for the ATS check. Your resume is not uploaded.</p>
          </div>

          <figure className="mk-sample crop" aria-labelledby="mk-sample-caption">
            <figcaption id="mk-sample-caption">Example report: match score for one sample resume</figcaption>
            <p className="mk-sample-role">Data Analyst, fresher</p>
            <ScoreRule value={72} target={75} label="Example match score" size="lg" />
            <dl className="mk-sample-list">
              <div><dt>Missing keywords</dt><dd>Power BI, SQL joins, Excel pivot tables</dd></div>
              <div><dt>Eligibility</dt><dd>CGPA 7.0+ met, 2025 batch met</dd></div>
              <div><dt>Top fix</dt><dd>Add a project that shows SQL on real data.</dd></div>
            </dl>
          </figure>
        </section>
      </div>

      <section className="wrap mk-index" aria-labelledby="home-tools-title">
        <SectionHeading title="Everything you need to get placement-ready" description="Start with the free ATS check, then use the other tools when you need them." id="home-tools-title" />
        <div className="mk-tools">
          {tools.map(({ title, copy, to, badge }) => (
            <Link key={to} to={to} className="mk-tool">
              <h3>{title}{badge && <span className="sc-badge">{badge}</span>}</h3>
              <p>{copy}</p>
            </Link>
          ))}
        </div>
      </section>

      <HomePrograms />

      <section className="mk-band" aria-labelledby="home-steps-title">
        <div className="wrap">
          <SectionHeading title="Three steps to a stronger application" id="home-steps-title" />
          <ol className="mk-steps">
            {steps.map(({ title, copy }, index) => (
              <li key={title}>
                <span className="mk-step-number" aria-hidden="true">{index + 1}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
          <p className="mk-privacy"><strong>Your resume stays on your device.</strong> The ATS check runs in your browser. AI features such as interview practice and resume tailoring send text to our AI provider only when you choose to use them.</p>
        </div>
      </section>

      <section className="wrap mk-media-split" aria-labelledby="home-audience-title">
        <SitePhoto
          name="home-students"
          alt="Four college students around a laptop at a library table, talking through their work"
          fallback="/illustrations/students-team.webp"
          fallbackAlt="A group of college students gathered around a laptop, smiling at their results, with progress charts and checklists around them"
        />
        <div>
          <SectionHeading title="Placement season, without the guesswork" description="Built for students and freshers in India." id="home-audience-title" />
          <ul className="mk-rows">
            <li>Know exactly which keywords a job description expects before you apply.</li>
            <li>Check eligibility filters such as CGPA, batch and experience in one pass.</li>
            <li>Practise HR, technical and campus-style interviews at your own pace.</li>
            <li>Plan your next skills with the Career Explorer and free learning resources.</li>
          </ul>
        </div>
      </section>

      <div className="mk-close">
        <section className="wrap mk-cta" aria-labelledby="home-cta-title">
          <div>
            <h2 id="home-cta-title">Applying somewhere this week?</h2>
            <p>Check your resume against that job description first. It is free and takes under a minute.</p>
          </div>
          <Link to="/ats-checker" className="primary-button">Check my resume free</Link>
        </section>
      </div>
    </main>
  );
}
