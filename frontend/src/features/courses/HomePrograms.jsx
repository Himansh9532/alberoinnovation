import { Link } from "react-router-dom";
import SitePhoto from "../../components/shared/SitePhoto.jsx";
import { ACADEMY_PROGRAMS } from "../explorer/academy-data.js";
import { COURSE_PHOTO_ALT } from "./course-photos.js";
import "./courses.css";

/** Home page: the eight Albero Academy programs, each linking to its own page. */
export default function HomePrograms() {
  return (
    <section className="wrap home-programs" aria-labelledby="home-programs-title">
      <div className="courses-head">
        <h2 id="home-programs-title">Career programs from Albero Academy</h2>
        <p>Paid programs from our own academy, 6 to 12 months long. <Link to="/courses">Compare programs and free lessons</Link></p>
      </div>
      <ul className="home-programs-grid">
        {ACADEMY_PROGRAMS.map((course) => (
          <li key={course.id}>
            <a href={course.url} target="_blank" rel="noopener noreferrer" aria-label={`${course.name}, opens Albero Academy in a new tab`}>
              <SitePhoto name={course.photo} alt={COURSE_PHOTO_ALT[course.photo]} crop={false} />
              <h3>{course.name}</h3>
              <p>{course.length}, {course.level.toLowerCase()}</p>
              <p>₹{course.fees.mentorLed}, live classes</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
