/**
 * Albero Academy courses, shown as the featured section on Learning Resources.
 *
 * Source: https://www.alberoacademy.com/programs, /resources/tracks and
 * /resources/tutorials, read on 17 December 2026. Fees are the published
 * self-paced, mentor-led and Career Pro prices; update them here when the Academy changes
 * them. Batch dates, placement rates and salary figures are left out on purpose.
 *
 * Kept apart from RESOURCES because the programs are paid: the Career Explorer
 * recommends RESOURCES under the heading "Free resources for these skills".
 *
 * Same shape as RESOURCES, plus `kind`: program | track | tutorial
 */

const SITE = "https://www.alberoacademy.com";
const PROVIDER = "Albero Academy";
const DATA_FIELDS = ["engineering", "business", "science"];
const CODE_FIELDS = ["engineering"];

const program = (slug, name, length, level, [selfPaced, mentorLed, careerPro], fields, description, skills) => ({
  id: `academy-${slug}`, kind: "program", type: "course", provider: PROVIDER, url: `${SITE}/programs/${slug}`,
  name, length, level, photo: `course-${slug}`, fees: { selfPaced, mentorLed, careerPro }, cost: `₹${selfPaced} self-paced, ₹${mentorLed} mentor-led`, fields, description, skills,
});

export const ACADEMY_PROGRAMS = [
  program("data-analytics", "PGP in Data Analytics with Gen AI", "6 months", "Beginner", ["35,000", "65,000", "95,000"], DATA_FIELDS,
    "Work on real company datasets and build a portfolio for data analyst and BI interviews. No coding needed to start.",
    ["Excel", "SQL", "Power BI", "Tableau", "Python", "Statistics", "Generative AI", "Data Analysis"]),
  program("business-analytics", "PGP in Business Analytics with Gen AI", "6 months", "Beginner", ["35,000", "65,000", "95,000"], ["business"],
    "Read financial statements, gather requirements and back business decisions with data. No coding needed to start.",
    ["Excel", "SQL", "Power BI", "Tableau", "Business Analysis", "Financial Modeling", "Generative AI"]),
  program("data-science-ai", "PGP in Data Science & AI Engineering", "9 months", "Intermediate", ["55,000", "95,000", "1,35,000"], ["engineering", "science"],
    "Go from machine learning and deep learning to LLM apps, and learn to deploy and monitor them.",
    ["Python", "Machine Learning", "Deep Learning", "scikit-learn", "PyTorch", "LangChain", "RAG", "MLOps"]),
  program("software-engineering", "PGP in Software Engineering (SDE)", "12 months", "Advanced", ["75,000", "1,25,000", "1,75,000"], CODE_FIELDS,
    "Data structures, system design and a Java and TypeScript stack, aimed at product-company interviews.",
    ["Data Structures & Algorithms", "System Design", "Java", "Spring Boot", "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "AWS"]),
  program("forward-deployed-engineering", "PGP in Forward Deployed Engineering", "9 months", "Intermediate", ["55,000", "95,000", "1,35,000"], CODE_FIELDS,
    "Build and deploy AI systems for enterprise customers, with the consulting skills the role needs.",
    ["Python", "FastAPI", "RAG", "LangGraph", "CrewAI", "n8n", "PostgreSQL", "Consulting"]),
  program("full-stack", "PGP in Full Stack Development (MERN + AI)", "9 months", "Intermediate", ["55,000", "95,000", "1,35,000"], CODE_FIELDS,
    "Build and deploy complete web products on the MERN stack, using AI-assisted coding workflows.",
    ["React", "Node.js", "MongoDB", "Express.js", "TypeScript", "JavaScript", "HTML", "CSS", "Next.js"]),
  program("devops-cloud", "PGP in DevOps & Cloud Engineering", "9 months", "Advanced", ["55,000", "95,000", "1,35,000"], CODE_FIELDS,
    "Automate, containerise and monitor infrastructure across three major clouds.",
    ["Docker", "Kubernetes", "Terraform", "CI/CD", "AWS", "Azure", "GCP", "Linux", "Prometheus", "Git"]),
  program("cyber-security", "PGP in Cyber Security & AI Security Engineering", "9 months", "Advanced", ["55,000", "95,000", "1,35,000"], CODE_FIELDS,
    "Offensive and defensive security with labs, then securing AI and LLM systems.",
    ["Linux", "OWASP", "Burp Suite", "SIEM", "Splunk", "Wireshark", "Nmap", "Cloud Security", "Cybersecurity"]),
];

const lesson = (kind, path) => ([slug, name, fields, ...skills]) => ({
  id: `academy-${kind}-${slug}`, kind, type: "course", provider: PROVIDER, url: `${SITE}/resources/${path}/${slug}`,
  name, cost: "Free", fields, description: `${name} ${kind}`, skills: [name, ...skills],
});

export const ACADEMY_TRACKS = [
  ["python", "Python", DATA_FIELDS],
  ["numpy", "NumPy", DATA_FIELDS],
  ["pandas", "Pandas", DATA_FIELDS, "Data Analysis"],
  ["matplotlib", "Matplotlib", DATA_FIELDS, "Data Visualization"],
  ["seaborn", "Seaborn", DATA_FIELDS, "Data Visualization"],
  ["scikit-learn", "Scikit-learn", ["engineering", "science"], "Machine Learning"],
  ["sql", "SQL", DATA_FIELDS],
  ["excel", "Excel", DATA_FIELDS],
  ["power-bi", "Power BI", DATA_FIELDS],
  ["tableau", "Tableau", DATA_FIELDS],
  ["statistics", "Statistics", DATA_FIELDS],
  ["html", "HTML", ["engineering", "design"]],
].map(lesson("track", "tracks"));

export const ACADEMY_TUTORIALS = [
  ["python", "Python", DATA_FIELDS],
  ["power-bi", "Power BI", DATA_FIELDS],
  ["tableau", "Tableau", DATA_FIELDS],
  ["sql", "SQL", DATA_FIELDS],
  ["excel", "Excel", DATA_FIELDS],
  ["statistics", "Statistics", DATA_FIELDS],
  ["html", "HTML", ["engineering", "design"]],
  ["css", "CSS", ["engineering", "design"]],
  ["javascript", "JavaScript", CODE_FIELDS],
  ["react", "React", CODE_FIELDS],
  ["mysql", "MySQL", CODE_FIELDS, "SQL"],
  ["numpy", "NumPy", DATA_FIELDS],
  ["pandas", "Pandas", DATA_FIELDS, "Data Analysis"],
  ["nodejs", "Node.js", CODE_FIELDS],
  ["dsa", "DSA", CODE_FIELDS, "Data Structures & Algorithms"],
  ["gen-ai", "Generative AI", ["engineering", "science"]],
  ["scipy", "SciPy", ["engineering", "science"]],
  ["aws", "AWS", CODE_FIELDS],
  ["cybersecurity", "Cybersecurity", CODE_FIELDS],
  ["data-science", "Data Science", ["engineering", "science"], "Machine Learning"],
  ["bash", "Bash", CODE_FIELDS, "Linux"],
].map(lesson("tutorial", "tutorials"));

export const ACADEMY_COURSES = [...ACADEMY_PROGRAMS, ...ACADEMY_TRACKS, ...ACADEMY_TUTORIALS];
