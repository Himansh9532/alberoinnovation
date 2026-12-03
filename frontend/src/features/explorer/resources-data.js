/**
 * Curated free (or free-to-learn) resources for Indian students.
 *
 * Only official homepages are linked. `fields` uses Career Explorer field ids
 * (or "all"); `skills` uses the same skill names as career-data.js so a role can
 * recommend resources for the skills a student is missing.
 *
 * type: course | practice | interview | aptitude | reference
 */

export const RESOURCE_TYPES = [
  { id: "course", label: "Courses" },
  { id: "practice", label: "Practice" },
  { id: "interview", label: "Interview prep" },
  { id: "aptitude", label: "Aptitude & exams" },
  { id: "reference", label: "Data & references" },
];

export const RESOURCES = [
  // ── Courses ──
  {
    id: "nptel", name: "NPTEL", provider: "IITs & IISc (Ministry of Education)", url: "https://nptel.ac.in/", type: "course",
    fields: ["all"], cost: "Free to learn; certificate needs a paid proctored exam",
    description: "University-level video courses by IIT and IISc faculty across engineering, science, management and humanities.",
    skills: ["Data Structures & Algorithms", "Python", "Java", "DBMS", "Operating Systems", "Computer Networks", "Machine Learning", "Statistics", "Research", "Quality Control", "Lean Manufacturing", "Soil Science", "Crop Production", "Environmental Impact Assessment", "Molecular Biology", "Accounting"],
  },
  {
    id: "swayam", name: "SWAYAM", provider: "Government of India", url: "https://swayam.gov.in/", type: "course",
    fields: ["all"], cost: "Free to learn; exam fee for a certificate",
    description: "Government of India's MOOC platform with UGC, AICTE and university courses; some offer credit transfer.",
    skills: ["Teaching", "Instructional Design", "Lesson Planning", "Classroom Management", "Accounting", "Taxation", "Policy Analysis", "Crop Production", "Soil Science", "Communication", "English Proficiency"],
  },
  {
    id: "freecodecamp", name: "freeCodeCamp", provider: "freeCodeCamp.org", url: "https://www.freecodecamp.org/", type: "course",
    fields: ["engineering", "science"], cost: "Free, including certifications",
    description: "Self-paced web development, JavaScript, Python and data courses that you finish by building projects.",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Responsive Design", "Web Accessibility", "Python", "SQL", "Data Analysis", "Data Visualization", "Pandas"],
  },
  {
    id: "cs50", name: "CS50", provider: "Harvard University", url: "https://cs50.harvard.edu/x/", type: "course",
    fields: ["engineering", "science"], cost: "Free",
    description: "Harvard's introduction to computer science: C, Python, SQL, algorithms and web basics, with problem sets.",
    skills: ["C", "Python", "SQL", "Data Structures & Algorithms", "HTML", "CSS", "JavaScript", "Problem Solving"],
  },
  {
    id: "odin-project", name: "The Odin Project", provider: "The Odin Project", url: "https://www.theodinproject.com/", type: "course",
    fields: ["engineering"], cost: "Free",
    description: "A full-stack web curriculum (JavaScript or Ruby on Rails path) built around real projects and Git.",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Express.js", "Git", "SQL", "Responsive Design"],
  },
  {
    id: "khan-academy", name: "Khan Academy", provider: "Khan Academy", url: "https://www.khanacademy.org/", type: "course",
    fields: ["all"], cost: "Free",
    description: "Clear lessons in maths, statistics, science, economics, finance and computing — good for strengthening basics.",
    skills: ["Statistics", "Accounting", "Financial Analysis", "Molecular Biology", "Microbiology", "Analytical Skills"],
  },
  {
    id: "mit-ocw", name: "MIT OpenCourseWare", provider: "Massachusetts Institute of Technology", url: "https://ocw.mit.edu/", type: "course",
    fields: ["engineering", "science", "business"], cost: "Free",
    description: "Lecture notes, videos and assignments from MIT courses in engineering, science, economics and management.",
    skills: ["Data Structures & Algorithms", "Machine Learning", "Statistics", "Python", "Financial Analysis", "Research", "Scientific Writing"],
  },
  {
    id: "coursera", name: "Coursera", provider: "Coursera (universities and companies)", url: "https://www.coursera.org/", type: "course",
    fields: ["all"], cost: "Many courses free to audit; certificates paid (financial aid available)",
    description: "Courses and professional certificates from universities and companies, including Google, Meta, IBM and IITs.",
    skills: ["Data Analysis", "Excel", "SQL", "Power BI", "Tableau", "UX Design", "User Research", "Figma", "Digital Marketing", "Machine Learning", "Business Analysis", "Clinical Research", "Project Management", "Financial Modeling"],
  },
  {
    id: "microsoft-learn", name: "Microsoft Learn", provider: "Microsoft", url: "https://learn.microsoft.com/training/", type: "course",
    fields: ["engineering", "business", "science"], cost: "Free training; certification exams paid",
    description: "Free learning paths for Azure, Power BI, Excel, Python and more, mapped to Microsoft certifications.",
    skills: ["Azure", "Power BI", "Excel", "Python", "SQL", "Data Analysis", "Data Visualization", "Git", "Microsoft Office"],
  },
  {
    id: "aws-skill-builder", name: "AWS Skill Builder", provider: "Amazon Web Services", url: "https://skillbuilder.aws/", type: "course",
    fields: ["engineering"], cost: "Many free courses; certification exams paid",
    description: "Official AWS training, including Cloud Practitioner preparation and hands-on cloud fundamentals.",
    skills: ["AWS", "Linux", "Docker", "CI/CD", "Serverless", "Computer Networks"],
  },
  {
    id: "google-cloud-skills-boost", name: "Google Cloud Skills Boost", provider: "Google Cloud", url: "https://www.cloudskillsboost.google/", type: "course",
    fields: ["engineering", "science"], cost: "Some free courses and labs; others need credits",
    description: "Google Cloud courses and hands-on labs on cloud, data and machine learning.",
    skills: ["Google Cloud", "Kubernetes", "Docker", "BigQuery", "Machine Learning", "Linux"],
  },
  {
    id: "kaggle-learn", name: "Kaggle Learn", provider: "Kaggle (Google)", url: "https://www.kaggle.com/learn", type: "course",
    fields: ["engineering", "science", "business"], cost: "Free, with certificates",
    description: "Short hands-on courses in Python, Pandas, SQL, data visualisation and machine learning, run in the browser.",
    skills: ["Python", "Pandas", "SQL", "Machine Learning", "Data Visualization", "Feature Engineering", "Deep Learning", "Scikit-learn", "Data Analysis"],
  },
  {
    id: "skillshop", name: "Google Skillshop", provider: "Google", url: "https://skillshop.withgoogle.com/", type: "course",
    fields: ["business", "education"], cost: "Free, including certifications",
    description: "Official training and certifications for Google Ads and Google Analytics.",
    skills: ["SEM / Google Ads", "Google Analytics", "Digital Marketing", "Campaign Management"],
  },
  {
    id: "hubspot-academy", name: "HubSpot Academy", provider: "HubSpot", url: "https://academy.hubspot.com/", type: "course",
    fields: ["business", "education"], cost: "Free, including certifications",
    description: "Free courses and certificates in inbound marketing, content marketing, SEO, email marketing and sales.",
    skills: ["Content Marketing", "Digital Marketing", "SEO", "Email Marketing", "Social Media Marketing", "Sales", "CRM", "Copywriting"],
  },
  {
    id: "zerodha-varsity", name: "Zerodha Varsity", provider: "Zerodha", url: "https://zerodha.com/varsity/", type: "course",
    fields: ["business"], cost: "Free",
    description: "Plain-language modules on Indian stock markets, fundamental analysis, financial modelling and personal finance.",
    skills: ["Financial Analysis", "Valuation", "Financial Modeling", "Accounting", "Risk Management"],
  },
  {
    id: "github-skills", name: "GitHub Skills", provider: "GitHub", url: "https://skills.github.com/", type: "course",
    fields: ["engineering", "science"], cost: "Free",
    description: "Interactive courses that teach Git, GitHub, pull requests and GitHub Actions inside real repositories.",
    skills: ["Git", "CI/CD", "GitHub Actions"],
  },
  {
    id: "diksha", name: "DIKSHA", provider: "Ministry of Education", url: "https://diksha.gov.in/", type: "course",
    fields: ["education"], cost: "Free",
    description: "National platform with teacher-training courses and curriculum-linked teaching material.",
    skills: ["Teaching", "Lesson Planning", "Classroom Management", "Instructional Design"],
  },
  {
    id: "british-council-learnenglish", name: "LearnEnglish", provider: "British Council", url: "https://learnenglish.britishcouncil.org/", type: "course",
    fields: ["all"], cost: "Free (some paid courses)",
    description: "Grammar, vocabulary, listening and business-English practice for interviews and workplace communication.",
    skills: ["English Proficiency", "Communication", "Presentation Skills"],
  },

  // ── Practice ──
  {
    id: "geeksforgeeks", name: "GeeksforGeeks", provider: "GeeksforGeeks", url: "https://www.geeksforgeeks.org/", type: "practice",
    fields: ["engineering", "science"], cost: "Free articles and practice; some paid courses",
    description: "Tutorials and practice problems on DSA, DBMS, OS, networks and company-wise placement questions.",
    skills: ["Data Structures & Algorithms", "OOP", "DBMS", "Operating Systems", "Computer Networks", "SQL", "Java", "Python", "C++"],
  },
  {
    id: "leetcode", name: "LeetCode", provider: "LeetCode", url: "https://leetcode.com/", type: "practice",
    fields: ["engineering"], cost: "Free tier; premium optional",
    description: "Coding problems by topic and difficulty — the standard practice ground for online coding rounds.",
    skills: ["Data Structures & Algorithms", "Problem Solving", "SQL", "Java", "Python", "C++"],
  },
  {
    id: "hackerrank", name: "HackerRank", provider: "HackerRank", url: "https://www.hackerrank.com/", type: "practice",
    fields: ["engineering", "science"], cost: "Free practice",
    description: "Practice tracks for programming, SQL and problem solving; many companies run their online tests on it.",
    skills: ["Data Structures & Algorithms", "SQL", "Python", "Java", "Problem Solving"],
  },
  {
    id: "sqlbolt", name: "SQLBolt", provider: "SQLBolt", url: "https://sqlbolt.com/", type: "practice",
    fields: ["engineering", "business", "science"], cost: "Free",
    description: "Short interactive SQL lessons with exercises in the browser — a quick start for analysts.",
    skills: ["SQL", "DBMS", "Data Analysis"],
  },
  {
    id: "mdn", name: "MDN Web Docs", provider: "Mozilla", url: "https://developer.mozilla.org/", type: "reference",
    fields: ["engineering", "design"], cost: "Free",
    description: "The reference for HTML, CSS, JavaScript and web accessibility, with beginner learning guides.",
    skills: ["HTML", "CSS", "JavaScript", "Web Accessibility", "Responsive Design"],
  },
  {
    id: "material-design", name: "Material Design", provider: "Google", url: "https://m3.material.io/", type: "reference",
    fields: ["design"], cost: "Free",
    description: "Google's design system guidelines — useful for learning layout, components and accessible UI patterns.",
    skills: ["UI Design", "Design Systems", "Web Accessibility", "UX Design"],
  },
  {
    id: "qgis", name: "QGIS", provider: "QGIS project", url: "https://qgis.org/", type: "reference",
    fields: ["agriculture", "science"], cost: "Free and open source",
    description: "Free desktop GIS software with official training manuals for mapping and spatial analysis.",
    skills: ["GIS", "Remote Sensing", "Data Analysis"],
  },

  // ── Interview prep ──
  {
    id: "interviewbit", name: "InterviewBit", provider: "InterviewBit", url: "https://www.interviewbit.com/", type: "interview",
    fields: ["engineering"], cost: "Free practice",
    description: "Structured technical interview preparation with topic-wise coding problems and interview questions.",
    skills: ["Data Structures & Algorithms", "System Design", "DBMS", "Operating Systems", "Problem Solving"],
  },
  {
    id: "prepinsta", name: "PrepInsta", provider: "PrepInsta", url: "https://prepinsta.com/", type: "interview",
    fields: ["all"], cost: "Free articles; paid courses",
    description: "Placement preparation focused on Indian campus drives: company test patterns, aptitude and interview questions.",
    skills: ["Analytical Skills", "Problem Solving", "Communication"],
  },

  // ── Aptitude & exams ──
  {
    id: "indiabix", name: "IndiaBix", provider: "IndiaBix", url: "https://www.indiabix.com/", type: "aptitude",
    fields: ["all"], cost: "Free",
    description: "Quantitative aptitude, logical reasoning, verbal ability and technical MCQs with explanations.",
    skills: ["Analytical Skills", "Problem Solving", "English Proficiency"],
  },
  {
    id: "ncs", name: "National Career Service", provider: "Ministry of Labour & Employment", url: "https://www.ncs.gov.in/", type: "reference",
    fields: ["all"], cost: "Free",
    description: "Government job portal with listings, job fairs and career counselling resources.",
    skills: ["Communication"],
  },
  {
    id: "ibps", name: "IBPS", provider: "Institute of Banking Personnel Selection", url: "https://www.ibps.in/", type: "aptitude",
    fields: ["law", "business", "agriculture"], cost: "Official exam site",
    description: "Official notifications and syllabus for public-sector bank PO, Clerk and Specialist Officer exams.",
    skills: ["Banking Operations", "Analytical Skills", "English Proficiency"],
  },
  {
    id: "ssc", name: "Staff Selection Commission", provider: "Government of India", url: "https://ssc.gov.in/", type: "aptitude",
    fields: ["law"], cost: "Official exam site",
    description: "Official notices for SSC CGL, CHSL and other central government recruitment exams.",
    skills: ["Analytical Skills", "English Proficiency"],
  },
  {
    id: "upsc", name: "UPSC", provider: "Union Public Service Commission", url: "https://upsc.gov.in/", type: "aptitude",
    fields: ["law"], cost: "Official exam site",
    description: "Official notifications, syllabus and previous papers for civil services and other UPSC exams.",
    skills: ["Policy Analysis", "Analytical Skills", "English Proficiency"],
  },
  {
    id: "ctet", name: "CTET", provider: "CBSE", url: "https://ctet.nic.in/", type: "aptitude",
    fields: ["education"], cost: "Official exam site",
    description: "Official site of the Central Teacher Eligibility Test — notifications, syllabus and results.",
    skills: ["Teaching", "Lesson Planning", "Classroom Management"],
  },
  {
    id: "nism", name: "NISM", provider: "National Institute of Securities Markets (SEBI)", url: "https://www.nism.ac.in/", type: "aptitude",
    fields: ["business"], cost: "Certification exams paid",
    description: "SEBI-mandated securities-market certifications, including Research Analyst and Mutual Fund Distributor.",
    skills: ["Financial Analysis", "Valuation", "Compliance", "Risk Management"],
  },

  // ── Data & references ──
  {
    id: "data-gov-in", name: "Open Government Data Platform", provider: "Government of India", url: "https://data.gov.in/", type: "reference",
    fields: ["all"], cost: "Free",
    description: "Open datasets from Indian ministries and states — good raw material for analysis and policy projects.",
    skills: ["Data Analysis", "Data Visualization", "Excel", "Policy Analysis", "Statistics"],
  },
  {
    id: "indian-kanoon", name: "Indian Kanoon", provider: "Indian Kanoon", url: "https://indiankanoon.org/", type: "reference",
    fields: ["law"], cost: "Free",
    description: "Free search of Indian judgments, central acts and laws for legal research and case comments.",
    skills: ["Legal Research", "Compliance"],
  },
  {
    id: "prs", name: "PRS Legislative Research", provider: "PRS Legislative Research", url: "https://prsindia.org/", type: "reference",
    fields: ["law", "education"], cost: "Free",
    description: "Bill summaries, budget analyses and state legislative data — a strong base for policy research.",
    skills: ["Policy Analysis", "Research", "Legal Research"],
  },
  {
    id: "ncbi", name: "NCBI", provider: "US National Library of Medicine", url: "https://www.ncbi.nlm.nih.gov/", type: "reference",
    fields: ["healthcare", "science"], cost: "Free",
    description: "PubMed, GenBank, GEO and BLAST — the core databases for life-science research and bioinformatics.",
    skills: ["Molecular Biology", "Research", "Scientific Writing", "Clinical Research"],
  },
  {
    id: "bhuvan", name: "Bhuvan", provider: "ISRO (NRSC)", url: "https://bhuvan.nrsc.gov.in/", type: "reference",
    fields: ["agriculture", "science"], cost: "Free",
    description: "ISRO's geoportal for Indian satellite imagery and thematic maps.",
    skills: ["GIS", "Remote Sensing"],
  },
];
