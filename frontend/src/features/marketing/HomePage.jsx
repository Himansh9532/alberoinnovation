import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ScoreRule from "../../components/shared/ScoreRule.jsx";
import SitePhoto from "../../components/shared/SitePhoto.jsx";
import HomePrograms from "../courses/HomePrograms.jsx";
import { SectionHeading } from "./StandardPage.jsx";

const stages = [
  { title: "Get your resume right", tools: [
    { title: "ATS resume checker", copy: "Your match score, missing keywords and eligibility gaps for any job description.", to: "/ats-checker", badge: "Free, no sign-up" },
    { title: "Resume builder", copy: "A clean, single-column fresher resume with CGPA, projects and internships. Export to PDF or Word.", to: "/resume-builder" },
  ] },
  { title: "Prepare for one job", tools: [
    { title: "Tailored resume", copy: "A version of your resume for that job, written only from what you already have.", to: "/jd-match" },
    { title: "AI mock interview", copy: "Questions from the job description and your resume, with feedback and a model answer for each.", to: "/ai-interview" },
    { title: "Skill assessment", copy: "Test a subject and get a list of topics to revise next.", to: "/skill-assessment" },
  ] },
  { title: "Decide what comes next", tools: [
    { title: "Career explorer", copy: "Entry-level roles, the skills they need and a step-by-step roadmap.", to: "/career-guidance" },
    { title: "Research paper finder", copy: "Scholarly papers by topic, year and type, with BibTeX and RIS citations.", to: "/research-assistant" },
  ] },
];

const steps = [
  { title: "Add the job", copy: "Paste the description from a placement-cell notice, LinkedIn or Naukri." },
  { title: "Add your resume once", copy: "Upload a PDF or Word file, or paste the text. With an account, every tool uses the same one." },
  { title: "Close the gaps", copy: "Fix what is missing, tailor your resume, then rehearse the interview for that job." },
];

/** The job description box: the first step of the product, on the first screen. */
function JobStart() {
  const navigate = useNavigate();
  const [job, setJob] = useState("");
  return (
    <form className="mk-start crop" onSubmit={(event) => { event.preventDefault(); navigate("/ats-checker", { state: { jobDescription: job.trim() } }); }}>
      <label htmlFor="home-job">Paste a job description</label>
      <textarea id="home-job" rows={8} maxLength={15000} value={job} onChange={(event) => setJob(event.target.value)} placeholder="Responsibilities, requirements, eligibility…" />
      <button type="submit" className="primary-button">{job.trim() ? "Check my resume for this job" : "Check my resume free"}</button>
      <p>Next you add your resume. No sign-up, and it is not uploaded.</p>
    </form>
  );
}

export default function HomePage() {
  return (
    <main className="page-shell mk-home">
      <div className="proof">
        <section className="wrap mk-hero" aria-labelledby="home-title">
          <div className="mk-hero-copy">
            <h1 id="home-title">Check your resume against any job description</h1>
            <p className="mk-lead">See your match score and missing keywords, tailor your resume, then practise the interview for that same job.</p>
            <div className="mk-actions">
              <Link to="/register" className="secondary-button">Create free account</Link>
            </div>
          </div>
          <JobStart />
        </section>
      </div>

      <section className="mk-band" aria-labelledby="home-steps-title">
        <div className="wrap">
          <SectionHeading title="From job post to interview-ready" id="home-steps-title" />
          <div className="mk-how">
            <ol className="mk-steps">
              {steps.map(({ title, copy }, index) => (
                <li key={title}>
                  <span className="mk-step-number" aria-hidden="true">{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </li>
              ))}
            </ol>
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
          </div>
        </div>
      </section>

      <section className="wrap mk-index" aria-labelledby="home-tools-title">
        <SectionHeading title="A tool for each stage" description="They share one resume, so you never start over." id="home-tools-title" />
        <div className="mk-stages">
          {stages.map((stage) => (
            <div key={stage.title} className="mk-stage">
              <h3>{stage.title}</h3>
              <div className="mk-tools">
                {stage.tools.map(({ title, copy, to, badge }) => (
                  <Link key={to} to={to} className="mk-tool">
                    <h4>{title}{badge && <span className="sc-badge">{badge}</span>}</h4>
                    <p>{copy}</p>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <HomePrograms />

      <section className="wrap mk-media-split" aria-labelledby="home-audience-title">
        <SitePhoto
          name="home-students"
          alt="Four college students around a laptop at a library table, talking through their work"
          fallback="/illustrations/students-team.webp"
          fallbackAlt="A group of college students gathered around a laptop, smiling at their results, with progress charts and checklists around them"
        />
        <div>
          <SectionHeading title="What happens to your resume" id="home-audience-title" />
          <ul className="mk-rows">
            <li><strong>Without an account</strong> it is read in your browser for the check, then forgotten.</li>
            <li><strong>With an account</strong> it is saved once for every tool. You can replace or remove it at any time.</li>
            <li><strong>AI features</strong> send its text to our AI provider only when you choose to use them.</li>
            <li><strong>Nothing is invented.</strong> No skill or result is added unless you confirm it.</li>
          </ul>
        </div>
      </section>

      <div className="mk-close">
        <section className="wrap mk-cta" aria-labelledby="home-cta-title">
          <div>
            <h2 id="home-cta-title">Add your resume once. Use it for every application.</h2>
            <p>A free account keeps it ready for checks, tailored versions, job matches and mock interviews.</p>
          </div>
          <Link to="/register" className="primary-button">Create free account</Link>
        </section>
      </div>
    </main>
  );
}
