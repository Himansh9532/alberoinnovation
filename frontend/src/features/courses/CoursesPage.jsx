import { ExternalLink } from "lucide-react";
import SitePhoto, { hasSitePhoto } from "../../components/shared/SitePhoto.jsx";
import { ACADEMY_COURSES, ACADEMY_PROGRAMS } from "../explorer/academy-data.js";
import AcademyLessons from "./AcademyLessons.jsx";
import { COURSE_PHOTO_ALT } from "./course-photos.js";
import "./courses.css";

export default function CoursesPage() {
  return (
    <main className="page-shell courses-page">
      <div className="proof">
        <section className={`wrap mk-page-hero${hasSitePhoto("courses-hero") ? "" : " no-art"}`} aria-labelledby="courses-title">
          <div className="mk-page-hero-copy">
            <h1 id="courses-title">Learn the skills the job asks for.</h1>
            <p className="mk-lead">Career programs in data, AI, software, cloud and security from Albero Academy, plus free lessons.</p>
            <div className="mk-actions">
              <a href="#programs" className="primary-button">See the programs</a>
              <a href="#free-lessons" className="secondary-button">Start with free lessons</a>
            </div>
          </div>
          <SitePhoto name="courses-hero" alt="Students working together at a long table with laptops and notebooks" lazy={false} />
        </section>
      </div>

      <div className="wrap mk-page-content">
        <section id="programs" className="courses-section" aria-labelledby="programs-title">
          <div className="courses-head">
            <h2 id="programs-title">Career programs</h2>
            <p>These are paid. Fees were last checked in December 2026, so confirm them on the program page before you enrol.</p>
          </div>
          <div className="courses-grid">
            {ACADEMY_PROGRAMS.map((course) => (
              <article key={course.id} className="course">
                <SitePhoto name={course.photo} alt={COURSE_PHOTO_ALT[course.photo]} crop={false} />
                <h3>{course.name}</h3>
                <p>{course.description}</p>
                <dl>
                  <div><dt>Length</dt><dd>{course.length}</dd></div>
                  <div><dt>Level</dt><dd>{course.level}</dd></div>
                  <div><dt>Self-paced</dt><dd>₹{course.fees.selfPaced}</dd></div>
                  <div><dt>Mentor-led</dt><dd>₹{course.fees.mentorLed}</dd></div>
                  <div><dt>Career Pro</dt><dd>₹{course.fees.careerPro}</dd></div>
                  <div><dt>Covers</dt><dd>{course.skills.join(", ")}</dd></div>
                </dl>
                <a href={course.url} target="_blank" rel="noopener noreferrer" className="course-link" aria-label={`${course.name}, opens Albero Academy in a new tab`}>View program <ExternalLink size={14} aria-hidden="true" /></a>
              </article>
            ))}
          </div>
        </section>

        <section id="free-lessons" className="courses-section" aria-labelledby="free-lessons-title">
          <div className="courses-head">
            <h2 id="free-lessons-title">Start for free</h2>
            <p>Open any of these on the Albero Academy site. You can read the lessons without signing in.</p>
          </div>
          <AcademyLessons courses={ACADEMY_COURSES} />
        </section>
      </div>
    </main>
  );
}
