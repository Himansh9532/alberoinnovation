import "./courses.css";

const GROUPS = [
  { id: "track", title: "Free learning tracks", note: "Full paths with exercises, quizzes and a capstone." },
  { id: "tutorial", title: "Free tutorials", note: "Short step-by-step lessons on one topic." },
];

/** Link lists of the free Albero Academy tracks and tutorials found in `courses`. */
export default function AcademyLessons({ courses }) {
  const groups = GROUPS.map((group) => ({ ...group, items: courses.filter((course) => course.kind === group.id) })).filter((group) => group.items.length);
  if (!groups.length) return null;
  return (
    <div className="academy-lessons">
      {groups.map((group) => (
        <div key={group.id}>
          <h3>{group.title}</h3>
          <p>{group.note}</p>
          <ul>
            {group.items.map((course) => (
              <li key={course.id}>
                <a href={course.url} target="_blank" rel="noopener noreferrer" aria-label={`${course.description}, opens Albero Academy in a new tab`}>{course.name}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
