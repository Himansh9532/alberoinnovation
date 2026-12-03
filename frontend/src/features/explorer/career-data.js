/**
 * Career Explorer data: fields → entry-level roles common for Indian freshers.
 *
 * Adding a role = adding one object to ROLES. Fields:
 *   id            url-safe, unique
 *   field         one of FIELDS[].id
 *   title         the title most job posts use for freshers
 *   alsoCalled    other titles you will see on job portals / campus drives
 *   summary       one or two plain sentences on the work
 *   interview     { branch, domain } — keys/values from data/academic-paths.js, used to
 *                 prefill the AI interview and skill assessment set-up
 *   coreSkills    skills most fresher job posts for this role ask for. Use canonical names
 *                 from shared/ats/skills-taxonomy.js where one exists so the resume match
 *                 works; anything else is matched as a custom keyword.
 *   extraSkills   good-to-have skills
 *   tools         software and platforms to get hands-on with
 *   projects      starter projects a fresher can build to prove the skills
 *   credentials   optional certifications / qualifying exams worth considering. Only real,
 *                 currently offered credentials. Empty = none usually expected.
 *
 * Salary numbers are deliberately not included: published fresher ranges vary widely by
 * city, company and college and go stale quickly.
 */

export const FIELDS = [
  { id: "engineering", name: "Engineering & Technology", summary: "Software, data, cloud and core engineering roles (mechanical, civil)." },
  { id: "business", name: "Business & Finance", summary: "Analysis, accounting, finance, marketing, HR and sales roles." },
  { id: "healthcare", name: "Healthcare & Life Sciences", summary: "Clinical research, drug safety, medical coding, lab and bioinformatics roles." },
  { id: "science", name: "Science & Research", summary: "Research assistant, data science, quality control and science writing roles." },
  { id: "design", name: "Design & Creative Arts", summary: "UI/UX, graphic, video and product design roles." },
  { id: "law", name: "Law & Public Service", summary: "Legal practice, compliance, policy research and government/banking exams." },
  { id: "agriculture", name: "Agriculture & Environment", summary: "Agronomy, agribusiness, environment & safety and GIS roles." },
  { id: "education", name: "Education & Humanities", summary: "Teaching, instructional design, content writing and counselling roles." },
];

export const ROLES = [
  // ── Engineering & Technology ──────────────────────────────────────────────
  {
    id: "software-developer",
    field: "engineering",
    title: "Software Developer",
    alsoCalled: ["Associate Software Engineer", "Graduate Engineer Trainee (IT)", "SDE-1"],
    summary: "Writes, tests and maintains application code as part of a product or services team. Campus drives usually test DSA, a programming language, DBMS, OS and networks.",
    interview: { branch: "Computer Science & IT", domain: "Software Development" },
    coreSkills: ["Data Structures & Algorithms", "OOP", "Java", "Python", "SQL", "DBMS", "Git", "Problem Solving"],
    extraSkills: ["Operating Systems", "Computer Networks", "REST APIs", "Unit Testing", "Linux"],
    tools: ["VS Code or IntelliJ IDEA", "Git & GitHub", "Postman", "MySQL or PostgreSQL"],
    projects: [
      "A CRUD web app with login and a database (e.g. a library or hostel-room manager)",
      "A REST API with input validation and unit tests, documented in a README",
      "A public GitHub repo of 150+ solved DSA problems, organised by topic",
    ],
    credentials: [
      { name: "NPTEL course in Programming / Data Structures", by: "NPTEL (IIT/IISc faculty)", note: "Optional proctored exam gives a certificate recruiters recognise." },
      { name: "Oracle Java SE certification", by: "Oracle", note: "Optional; projects and DSA matter more for freshers." },
    ],
  },
  {
    id: "web-developer",
    field: "engineering",
    title: "Web Developer",
    alsoCalled: ["Front-end Developer", "Full Stack Developer (Fresher)", "MERN Stack Developer"],
    summary: "Builds the pages and features users interact with, and often the APIs behind them. Startups and agencies hire on the strength of a portfolio.",
    interview: { branch: "Computer Science & IT", domain: "Web Development" },
    coreSkills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "REST APIs", "Git", "Responsive Design"],
    extraSkills: ["TypeScript", "Express.js", "MongoDB", "SQL", "Tailwind CSS", "Web Accessibility"],
    tools: ["VS Code", "Chrome DevTools", "Git & GitHub", "Netlify / Vercel / Render free tiers"],
    projects: [
      "A personal portfolio site that works well on mobile, deployed on a free host",
      "A full-stack app (e.g. expense splitter for roommates) with auth, a database and a deployed API",
      "A responsive clone of a familiar app screen, with an accessibility check written up",
    ],
    credentials: [
      { name: "Responsive Web Design / JavaScript certifications", by: "freeCodeCamp", note: "Free; earned by finishing the projects." },
      { name: "Meta Front-End Developer Professional Certificate", by: "Coursera", note: "Paid certificate; can be audited free." },
    ],
  },
  {
    id: "data-analyst",
    field: "engineering",
    title: "Data Analyst",
    alsoCalled: ["Junior Data Analyst", "MIS Executive", "Business Intelligence Analyst (Fresher)"],
    summary: "Cleans data, answers business questions with SQL and spreadsheets, and presents findings in dashboards. Open to graduates from most streams who can show the skills.",
    interview: { branch: "Data Analytics", domain: "Business Intelligence" },
    coreSkills: ["Excel", "SQL", "Python", "Power BI", "Data Analysis", "Data Visualization", "Statistics", "Communication"],
    extraSkills: ["Pandas", "Tableau", "Business Intelligence", "A/B Testing", "Attention to Detail"],
    tools: ["Microsoft Excel or Google Sheets", "MySQL / PostgreSQL", "Power BI Desktop", "Jupyter Notebook"],
    projects: [
      "Analyse a dataset from data.gov.in (e.g. district-wise data) and publish the findings with charts",
      "A Power BI dashboard for a sales or e-commerce dataset with 3–4 clear business questions answered",
      "A SQL case study: 15 business questions answered with queries, shared on GitHub",
    ],
    credentials: [
      { name: "Google Data Analytics Professional Certificate", by: "Coursera", note: "Paid certificate; can be audited free." },
      { name: "Microsoft Certified: Power BI Data Analyst Associate (PL-300)", by: "Microsoft", note: "Paid exam; free prep on Microsoft Learn." },
    ],
  },
  {
    id: "cloud-devops-engineer",
    field: "engineering",
    title: "Cloud Support / DevOps Engineer",
    alsoCalled: ["Cloud Support Associate", "DevOps Engineer Trainee", "System Administrator (Fresher)"],
    summary: "Keeps applications running on cloud infrastructure: deployments, monitoring, automation and troubleshooting.",
    interview: { branch: "Computer Science & IT", domain: "Cloud & DevOps" },
    coreSkills: ["Linux", "AWS", "Docker", "CI/CD", "Git", "Bash", "Computer Networks"],
    extraSkills: ["Kubernetes", "Terraform", "Python", "Azure", "Monitoring & Observability"],
    tools: ["AWS Free Tier", "Docker Desktop", "GitHub Actions", "A Linux VM (Ubuntu)"],
    projects: [
      "Containerise a small web app with Docker and deploy it with a GitHub Actions pipeline",
      "Provision the same setup with Terraform and document how to tear it down",
      "A Bash script that backs up a folder and rotates old backups, with a cron schedule",
    ],
    credentials: [
      { name: "AWS Certified Cloud Practitioner", by: "Amazon Web Services", note: "Paid exam; free courses on AWS Skill Builder." },
      { name: "Microsoft Certified: Azure Fundamentals (AZ-900)", by: "Microsoft", note: "Paid exam; free prep on Microsoft Learn." },
    ],
  },
  {
    id: "graduate-engineer-trainee-mechanical",
    field: "engineering",
    title: "Graduate Engineer Trainee (Mechanical)",
    alsoCalled: ["GET – Mechanical", "Design Engineer Trainee", "Production Engineer Trainee"],
    summary: "Rotates through design, production and quality in a manufacturing company before taking a permanent role. Core companies hire through campus drives and GATE scores (PSUs).",
    interview: { branch: "Mechanical", domain: "Design & CAD" },
    coreSkills: ["AutoCAD", "SolidWorks", "GD&T", "Quality Control", "Lean Manufacturing", "Excel", "Problem Solving"],
    extraSkills: ["ANSYS", "CATIA", "Creo", "Fusion 360", "Teamwork"],
    tools: ["AutoCAD", "SolidWorks or Fusion 360 (education licence)", "Excel"],
    projects: [
      "A full CAD model and drawing set of a real component with GD&T callouts",
      "A simple FEA study of a bracket or shaft, with assumptions and results explained",
      "An industrial-training report turned into a one-page case study with measurable outcomes",
    ],
    credentials: [
      { name: "Certified SOLIDWORKS Associate (CSWA)", by: "Dassault Systèmes", note: "Paid exam; often discounted through colleges." },
      { name: "GATE (Mechanical)", by: "IITs / IISc", note: "Needed for most PSU recruitment and M.Tech admissions." },
    ],
  },
  {
    id: "site-engineer-civil",
    field: "engineering",
    title: "Site Engineer (Civil)",
    alsoCalled: ["Graduate Engineer Trainee – Civil", "Junior Engineer", "Quantity Surveyor Trainee"],
    summary: "Supervises work on a construction site: drawings, measurements, quality checks, billing and coordination with contractors.",
    interview: { branch: "Civil", domain: "Construction Management" },
    coreSkills: ["AutoCAD", "Surveying", "Project Planning (Engineering)", "Quality Control", "Excel", "Communication"],
    extraSkills: ["STAAD Pro", "ETABS", "Revit", "Project Management"],
    tools: ["AutoCAD", "Excel (quantity estimation, BOQ)", "MS Project or Primavera (if available)"],
    projects: [
      "Estimate quantities and prepare a BOQ for a small residential building from its drawings",
      "Analyse and design a simple frame in STAAD Pro, with load assumptions written up",
      "A site-visit or internship report with photos, checks performed and lessons learned",
    ],
    credentials: [
      { name: "GATE (Civil)", by: "IITs / IISc", note: "Needed for most PSU recruitment." },
    ],
  },

  // ── Business & Finance ────────────────────────────────────────────────────
  {
    id: "business-analyst",
    field: "business",
    title: "Business Analyst",
    alsoCalled: ["Associate Business Analyst", "Junior Business Analyst", "Process Analyst"],
    summary: "Turns business problems into clear requirements and data-backed recommendations, working between business teams and developers.",
    interview: { branch: "Business & Management", domain: "Business Analysis" },
    coreSkills: ["Business Analysis", "Requirements Gathering", "Excel", "SQL", "Stakeholder Management", "Communication", "Analytical Skills"],
    extraSkills: ["Power BI", "Agile", "Jira", "Process Improvement", "Presentation Skills"],
    tools: ["Excel", "SQL", "Power BI", "Jira or Trello", "draw.io for process maps"],
    projects: [
      "Write a business requirements document (BRD) for one feature of an app you use",
      "Map an as-is and to-be process (e.g. college admission) and estimate the time saved",
      "A small dashboard that tracks three KPIs, with a one-page recommendation",
    ],
    credentials: [
      { name: "Entry Certificate in Business Analysis (ECBA)", by: "IIBA", note: "Optional, paid." },
    ],
  },
  {
    id: "accounts-executive",
    field: "business",
    title: "Accounts Executive",
    alsoCalled: ["Junior Accountant", "Accounts Assistant", "Finance Associate"],
    summary: "Records transactions, reconciles accounts, handles GST and TDS workings and supports month-end closing and audits.",
    interview: { branch: "Business & Management", domain: "Finance" },
    coreSkills: ["Accounting", "Tally", "GST", "Taxation", "Excel", "Financial Reporting", "Attention to Detail"],
    extraSkills: ["Auditing", "SAP", "Budgeting", "Compliance"],
    tools: ["TallyPrime", "Excel", "GST portal (practice with sample returns)"],
    projects: [
      "Maintain a full set of books for a sample business in Tally for one quarter",
      "Prepare a sample GSTR-1 / GSTR-3B working from invoice data",
      "A bank reconciliation and month-end checklist in Excel",
    ],
    credentials: [
      { name: "CA / CMA / ACCA routes", by: "ICAI / ICMAI / ACCA", note: "Long-term professional qualifications; Inter or part-qualified also helps." },
    ],
  },
  {
    id: "financial-analyst",
    field: "business",
    title: "Financial Analyst",
    alsoCalled: ["Equity Research Associate", "Junior Financial Analyst", "Credit Analyst Trainee"],
    summary: "Builds financial models, reads annual reports and writes up company or credit analysis for investment and lending decisions.",
    interview: { branch: "Business & Management", domain: "Finance" },
    coreSkills: ["Financial Analysis", "Financial Modeling", "Valuation", "Excel", "Accounting", "Financial Reporting"],
    extraSkills: ["Risk Management", "Statistics", "Presentation Skills", "Communication"],
    tools: ["Excel", "Company annual reports and stock-exchange filings", "PowerPoint"],
    projects: [
      "A three-statement model of a listed Indian company built from its annual report",
      "A DCF valuation with a sensitivity table and a one-page investment note",
      "A peer comparison of three companies in one sector using ratios",
    ],
    credentials: [
      { name: "NISM Series XV – Research Analyst", by: "NISM", note: "Required by SEBI for research analysts." },
      { name: "CFA Level I", by: "CFA Institute", note: "Optional, paid, widely recognised." },
    ],
  },
  {
    id: "digital-marketing-executive",
    field: "business",
    title: "Digital Marketing Executive",
    alsoCalled: ["Digital Marketing Associate", "SEO Executive", "Social Media Executive"],
    summary: "Plans and runs online campaigns — search, social, email and content — and reports what worked with analytics.",
    interview: { branch: "Business & Management", domain: "Digital Marketing" },
    coreSkills: ["Digital Marketing", "SEO", "SEM / Google Ads", "Social Media Marketing", "Google Analytics", "Content Marketing", "Copywriting"],
    extraSkills: ["Email Marketing", "Canva", "Excel", "Campaign Management", "Creativity"],
    tools: ["Google Analytics", "Google Search Console", "Meta Business Suite", "Canva"],
    projects: [
      "Run a small campaign for a local business or college club and report reach, clicks and cost",
      "An SEO audit of a real website with ten prioritised fixes",
      "A one-month content calendar with sample posts for one brand",
    ],
    credentials: [
      { name: "Google Ads and Google Analytics certifications", by: "Google Skillshop", note: "Free." },
      { name: "Inbound Marketing certification", by: "HubSpot Academy", note: "Free." },
    ],
  },
  {
    id: "hr-executive",
    field: "business",
    title: "HR Executive",
    alsoCalled: ["Talent Acquisition Associate", "HR Trainee", "Recruiter (Fresher)"],
    summary: "Sources and screens candidates, schedules interviews, runs onboarding and keeps employee records and payroll inputs accurate.",
    interview: { branch: "Business & Management", domain: "Human Resources" },
    coreSkills: ["Recruitment", "Onboarding", "Employee Relations", "Excel", "Communication", "Interpersonal Skills"],
    extraSkills: ["Payroll", "HRIS", "Performance Management", "Training & Development"],
    tools: ["Excel", "LinkedIn and job portals", "An HRMS (any, from internship)"],
    projects: [
      "Design a structured interview plan and scorecard for one fresher role",
      "An onboarding checklist and first-week plan for a new joiner",
      "A small attrition or hiring-funnel analysis in Excel from sample data",
    ],
    credentials: [],
  },
  {
    id: "business-development-associate",
    field: "business",
    title: "Business Development Associate",
    alsoCalled: ["Sales Executive", "Inside Sales Associate", "Business Development Executive"],
    summary: "Finds and qualifies prospects, runs calls and demos, and moves deals forward in a CRM. Common entry route at startups and EdTech/FinTech companies.",
    interview: { branch: "Business & Management", domain: "Sales & Business Development" },
    coreSkills: ["Sales", "Business Development", "CRM", "Communication", "Negotiation", "Customer Focus"],
    extraSkills: ["Market Research", "Excel", "Presentation Skills", "English Proficiency"],
    tools: ["A CRM (HubSpot free CRM, Zoho)", "Excel / Google Sheets", "LinkedIn"],
    projects: [
      "A prospect list and pitch for a real local product, with call scripts and objection handling",
      "A sales pipeline tracked in a free CRM for a college event or club",
      "A short market-sizing note for one city or segment",
    ],
    credentials: [
      { name: "Inbound Sales certification", by: "HubSpot Academy", note: "Free." },
    ],
  },

  // ── Healthcare & Life Sciences ────────────────────────────────────────────
  {
    id: "clinical-research-coordinator",
    field: "healthcare",
    title: "Clinical Research Coordinator",
    alsoCalled: ["Clinical Research Associate (Trainee)", "Clinical Trial Assistant", "Clinical Data Coordinator"],
    summary: "Supports clinical trials at a site or CRO: documentation, patient visit schedules, data entry and following Good Clinical Practice.",
    interview: { branch: "Pharmacy", domain: "Clinical Research" },
    coreSkills: ["Clinical Research", "Regulatory Affairs", "Attention to Detail", "Communication", "Excel"],
    extraSkills: ["Scientific Writing", "Patient Care", "Time Management"],
    tools: ["Clinical Trials Registry – India (CTRI) for reading real protocols", "Excel", "An EDC system (from internship, if any)"],
    projects: [
      "Summarise three CTRI-registered trials: design, endpoints and eligibility",
      "Draft a sample informed-consent checklist and visit schedule for a mock study",
      "A short note on the New Drugs and Clinical Trials Rules, 2019 in your own words",
    ],
    credentials: [
      { name: "ICH-GCP training certificate", by: "Several free and paid providers", note: "Most CROs expect GCP training; check what the employer accepts." },
    ],
  },
  {
    id: "pharmacovigilance-associate",
    field: "healthcare",
    title: "Pharmacovigilance Associate",
    alsoCalled: ["Drug Safety Associate", "Case Processing Associate", "PV Scientist (Trainee)"],
    summary: "Processes adverse-event reports: checks data, codes terms, writes case narratives and meets regulatory timelines.",
    interview: { branch: "Pharmacy", domain: "Pharmacovigilance" },
    coreSkills: ["Pharmacovigilance", "Medical Coding", "Scientific Writing", "Attention to Detail", "Regulatory Affairs"],
    extraSkills: ["Clinical Research", "Communication", "Time Management"],
    tools: ["MedDRA (seen in training)", "Safety databases such as Argus (in-house training)", "Excel"],
    projects: [
      "Write three practice case narratives from published case reports",
      "A comparison note on PvPI reporting and global ICSR timelines",
      "A glossary of 50 common adverse-event terms with plain-English meanings",
    ],
    credentials: [],
  },
  {
    id: "medical-coder",
    field: "healthcare",
    title: "Medical Coder",
    alsoCalled: ["Medical Coding Trainee", "Coding Analyst", "Healthcare Documentation Associate"],
    summary: "Converts doctors' notes into standard diagnosis and procedure codes used for billing and records. A large employer of life-science graduates in India.",
    interview: { branch: "Healthcare", domain: "Healthcare Administration" },
    coreSkills: ["Medical Coding", "EHR", "Attention to Detail", "English Proficiency"],
    extraSkills: ["Excel", "Time Management", "Communication"],
    tools: ["ICD-10-CM and CPT code books", "An encoder tool (employer training)"],
    projects: [
      "Code 30 practice charts across specialities and track your accuracy",
      "A one-page anatomy and terminology cheat-sheet for one body system",
    ],
    credentials: [
      { name: "Certified Professional Coder (CPC)", by: "AAPC", note: "Paid; widely requested by Indian coding companies." },
    ],
  },
  {
    id: "qc-analyst-life-sciences",
    field: "healthcare",
    title: "QC Analyst (Pharma / Biotech)",
    alsoCalled: ["Quality Control Chemist", "Microbiologist (QC)", "Lab Analyst"],
    summary: "Tests raw materials and finished products in a regulated lab, records results under GMP/GLP and investigates deviations.",
    interview: { branch: "Biotechnology", domain: "Quality & Regulatory" },
    coreSkills: ["Laboratory Techniques", "Quality Control", "Microbiology", "Attention to Detail", "Excel"],
    extraSkills: ["Molecular Biology", "Regulatory Affairs", "Scientific Writing"],
    tools: ["HPLC / UV-Vis / pH meter (as used in your lab work)", "Excel", "Lab notebooks and SOPs"],
    projects: [
      "Write two SOPs for experiments you have performed, in GMP style",
      "A lab-project report with method validation details (accuracy, precision)",
    ],
    credentials: [],
  },
  {
    id: "bioinformatics-trainee",
    field: "healthcare",
    title: "Bioinformatics Analyst (Trainee)",
    alsoCalled: ["Junior Bioinformatician", "Computational Biology Associate"],
    summary: "Analyses biological data — sequences, gene expression, structures — with scripts and established pipelines.",
    interview: { branch: "Biotechnology", domain: "Bioinformatics" },
    coreSkills: ["Python", "R", "Molecular Biology", "Statistics", "Linux"],
    extraSkills: ["SQL", "Machine Learning", "Data Visualization", "Scientific Writing"],
    tools: ["NCBI databases and BLAST", "R / Bioconductor", "Python (Biopython)", "Linux command line"],
    projects: [
      "Re-analyse a public gene-expression dataset from NCBI GEO and plot differentially expressed genes",
      "A small sequence-analysis pipeline script with a clear README",
    ],
    credentials: [],
  },

  // ── Science & Research ────────────────────────────────────────────────────
  {
    id: "research-assistant",
    field: "science",
    title: "Research Assistant",
    alsoCalled: ["Project Associate", "Junior Research Fellow (JRF)", "Research Intern"],
    summary: "Supports a lab or research project: literature reviews, experiments or data collection, analysis and writing. Often funded project posts at IITs, IISc, CSIR labs and universities.",
    interview: { branch: "Other / Interdisciplinary", domain: "Research & Academia" },
    coreSkills: ["Research", "Scientific Writing", "Statistics", "Data Analysis", "Excel", "Communication"],
    extraSkills: ["Python", "R", "Presentation Skills", "Critical Thinking"],
    tools: ["Zotero or Mendeley", "LaTeX (Overleaf)", "Excel / Python / R for analysis"],
    projects: [
      "A structured literature review of 15–20 papers on one question (use the Research Papers tool)",
      "Reproduce one result from a published paper with open data and document the differences",
      "A poster or short talk on your final-year project",
    ],
    credentials: [
      { name: "CSIR-UGC NET / GATE", by: "NTA / IITs", note: "Qualifying for JRF fellowships and many project posts." },
    ],
  },
  {
    id: "data-scientist",
    field: "science",
    title: "Junior Data Scientist",
    alsoCalled: ["ML Engineer (Fresher)", "Associate Data Scientist", "AI/ML Trainee"],
    summary: "Builds and evaluates statistical and machine-learning models on real data and explains the results to non-specialists.",
    interview: { branch: "Computer Science & IT", domain: "Data Science" },
    coreSkills: ["Python", "Machine Learning", "Statistics", "Pandas", "Scikit-learn", "SQL", "Data Visualization"],
    extraSkills: ["Deep Learning", "NumPy", "Feature Engineering", "NLP", "Git"],
    tools: ["Jupyter / Google Colab", "Kaggle", "Git & GitHub"],
    projects: [
      "An end-to-end model on an Indian dataset (e.g. crop yield or air quality) with a clear evaluation",
      "A Kaggle competition notebook with feature engineering explained",
      "A small model served through a simple web demo, with its limits documented",
    ],
    credentials: [
      { name: "Kaggle Learn course certificates", by: "Kaggle", note: "Free." },
    ],
  },
  {
    id: "quality-control-chemist",
    field: "science",
    title: "Quality Control Chemist",
    alsoCalled: ["QC Executive", "Lab Chemist", "Analytical Chemist (Trainee)"],
    summary: "Runs chemical tests on raw materials and products in pharma, chemicals, food or water labs and keeps accurate records.",
    interview: { branch: "Chemical", domain: "Quality Control" },
    coreSkills: ["Laboratory Techniques", "Quality Control", "Attention to Detail", "Excel", "Scientific Writing"],
    extraSkills: ["Statistics", "Regulatory Affairs", "Teamwork"],
    tools: ["Titration and instrumental methods from your lab work", "Excel"],
    projects: [
      "A lab report on one analytical method with calculations and error analysis",
      "An SOP for an instrument you have used",
    ],
    credentials: [],
  },
  {
    id: "science-writer",
    field: "science",
    title: "Science / Technical Writer",
    alsoCalled: ["Technical Writer (Fresher)", "Medical Writer (Trainee)", "Science Communicator"],
    summary: "Explains technical and scientific topics clearly for manuals, help docs, articles or regulatory documents.",
    interview: { branch: "Other / Interdisciplinary", domain: "Communication" },
    coreSkills: ["Scientific Writing", "Research", "Communication", "English Proficiency", "Attention to Detail"],
    extraSkills: ["Copywriting", "Content Marketing", "Canva"],
    tools: ["Google Docs / Word", "Markdown", "Grammar and readability checkers"],
    projects: [
      "Three explainer articles on topics from your degree, written for a school student",
      "Rewrite the documentation of an open-source tool's getting-started guide",
    ],
    credentials: [],
  },

  // ── Design & Creative Arts ────────────────────────────────────────────────
  {
    id: "ui-ux-designer",
    field: "design",
    title: "UI/UX Designer",
    alsoCalled: ["Product Designer (Junior)", "UX Designer Intern", "UI Designer"],
    summary: "Researches user needs and designs app and web screens, flows and prototypes. Hiring is almost entirely portfolio-based.",
    interview: { branch: "Design & Creative Arts", domain: "UX & Service Design" },
    coreSkills: ["Figma", "UI Design", "UX Design", "User Research", "Wireframing", "Responsive Design"],
    extraSkills: ["Design Systems", "Web Accessibility", "HTML", "CSS", "Communication"],
    tools: ["Figma (free plan)", "FigJam or Miro", "Maze or Google Forms for testing"],
    projects: [
      "A case study redesigning one flow of an Indian app you use, with research and usability tests",
      "A small design system (colours, type, 10 components) applied to two screens",
      "Three portfolio case studies that show the problem, process and outcome",
    ],
    credentials: [
      { name: "Google UX Design Professional Certificate", by: "Coursera", note: "Paid certificate; can be audited free." },
    ],
  },
  {
    id: "graphic-designer",
    field: "design",
    title: "Graphic Designer",
    alsoCalled: ["Visual Designer", "Junior Graphic Designer", "Social Media Designer"],
    summary: "Creates brand assets, social posts, print layouts and presentations to a brief and a deadline.",
    interview: { branch: "Design & Creative Arts", domain: "Visual Communication" },
    coreSkills: ["Graphic Design", "Adobe Photoshop", "Adobe Illustrator", "Canva", "Creativity", "Attention to Detail"],
    extraSkills: ["Figma", "Brand Management", "Communication"],
    tools: ["Adobe Photoshop & Illustrator", "Canva", "Figma"],
    projects: [
      "A brand identity (logo, colours, type, sample posts) for a local business",
      "A festival campaign set: 5 social posts, a banner and a print flyer",
    ],
    credentials: [],
  },
  {
    id: "video-editor",
    field: "design",
    title: "Video Editor",
    alsoCalled: ["Motion Graphics Designer", "Content Editor", "Post-production Assistant"],
    summary: "Edits footage into finished videos for social media, YouTube or ads, including sound, colour and motion graphics.",
    interview: { branch: "Design & Creative Arts", domain: "Animation & Media" },
    coreSkills: ["Adobe Premiere Pro", "Adobe After Effects", "Creativity", "Attention to Detail", "Time Management"],
    extraSkills: ["Adobe Photoshop", "Social Media Marketing", "Blender"],
    tools: ["Premiere Pro or DaVinci Resolve", "After Effects", "A free stock-footage library"],
    projects: [
      "A 60-second showreel of your best edits",
      "Three short-form vertical videos for one brand with captions and sound design",
    ],
    credentials: [],
  },
  {
    id: "product-design-trainee",
    field: "design",
    title: "Industrial / Product Design Trainee",
    alsoCalled: ["Product Designer (Physical)", "Junior Industrial Designer"],
    summary: "Designs physical products — from sketches and user research to CAD models and prototypes.",
    interview: { branch: "Design & Creative Arts", domain: "Product Design" },
    coreSkills: ["Fusion 360", "User Research", "Creativity", "Adobe Illustrator", "Communication"],
    extraSkills: ["Blender", "SolidWorks", "Presentation Skills"],
    tools: ["Fusion 360 (education licence)", "Blender", "Sketchbook / Procreate"],
    projects: [
      "A product case study from sketches to a 3D-printed or cardboard prototype",
      "A redesign of a household product for an Indian kitchen, with user interviews",
    ],
    credentials: [],
  },

  // ── Law & Public Service ──────────────────────────────────────────────────
  {
    id: "legal-associate",
    field: "law",
    title: "Legal Associate",
    alsoCalled: ["Junior Associate", "Associate Advocate", "Legal Trainee"],
    summary: "Researches law, drafts pleadings, contracts and notices, and supports senior counsel in court or transactions.",
    interview: { branch: "Law", domain: "Legal Practice" },
    coreSkills: ["Legal Research", "Communication", "Attention to Detail", "Critical Thinking", "Negotiation"],
    extraSkills: ["Compliance", "Presentation Skills", "Time Management"],
    tools: ["Indian Kanoon (free)", "SCC Online / Manupatra (through college access)", "Word with track changes"],
    projects: [
      "A case comment on a recent Supreme Court judgment, published on a blog",
      "A moot court memorial or a sample contract with a clause-by-clause note",
    ],
    credentials: [
      { name: "All India Bar Examination (AIBE)", by: "Bar Council of India", note: "Required to practise as an advocate." },
    ],
  },
  {
    id: "compliance-analyst",
    field: "law",
    title: "Compliance Analyst",
    alsoCalled: ["Legal & Compliance Executive", "Corporate Compliance Associate", "Company Secretarial Assistant"],
    summary: "Tracks regulatory requirements, maintains statutory records and filings, and checks that internal processes follow the rules.",
    interview: { branch: "Law", domain: "Compliance" },
    coreSkills: ["Compliance", "Legal Research", "Attention to Detail", "Excel", "Communication"],
    extraSkills: ["Policy Analysis", "Risk Management", "Auditing"],
    tools: ["MCA21 portal (for company filings)", "Excel compliance trackers"],
    projects: [
      "A compliance calendar for a private limited company for one financial year",
      "A plain-English summary of one new regulation and who it affects",
    ],
    credentials: [
      { name: "Company Secretary (CS)", by: "ICSI", note: "Professional route for corporate compliance roles." },
    ],
  },
  {
    id: "policy-research-associate",
    field: "law",
    title: "Policy Research Associate",
    alsoCalled: ["Public Policy Analyst (Junior)", "Research Associate – Governance", "Young Professional (Government)"],
    summary: "Researches public programmes and laws, analyses data and writes policy briefs for think tanks, NGOs or government departments.",
    interview: { branch: "Education & Humanities", domain: "Public Policy" },
    coreSkills: ["Policy Analysis", "Research", "Data Analysis", "Excel", "Communication", "Scientific Writing"],
    extraSkills: ["Statistics", "Presentation Skills", "Critical Thinking"],
    tools: ["PRS Legislative Research (bill summaries)", "data.gov.in", "Excel / Google Sheets"],
    projects: [
      "A 2-page policy brief on a state scheme using public data, with three recommendations",
      "A comparison of how two states implement the same central scheme",
    ],
    credentials: [],
  },
  {
    id: "bank-po",
    field: "law",
    title: "Bank Probationary Officer / Clerk",
    alsoCalled: ["Bank PO", "Junior Associate (Bank)", "Customer Service Associate"],
    summary: "Public-sector bank roles filled through national exams (IBPS, SBI). Selection is by prelims, mains and interview, not by resume.",
    interview: { branch: "Business & Management", domain: "Banking & Financial Services" },
    coreSkills: ["Banking Operations", "Analytical Skills", "English Proficiency", "Communication", "Customer Focus"],
    extraSkills: ["Excel", "Time Management", "Accounting"],
    tools: ["Official exam notifications (IBPS, SBI)", "Daily current-affairs reading", "Timed mock tests"],
    projects: [
      "A 12-week study plan with weekly timed mock tests and an error log",
      "A one-page summary of RBI's latest monetary policy in your own words",
    ],
    credentials: [
      { name: "IBPS PO / Clerk, SBI PO / Clerk exams", by: "IBPS / SBI", note: "Check eligibility and dates only on the official sites." },
    ],
  },

  // ── Agriculture & Environment ─────────────────────────────────────────────
  {
    id: "agronomist",
    field: "agriculture",
    title: "Agronomist / Field Officer",
    alsoCalled: ["Field Development Officer", "Agri Officer", "Crop Advisor"],
    summary: "Advises farmers on crops, soil and inputs, runs field trials and demonstrations for agri-input or agritech companies.",
    interview: { branch: "Agriculture", domain: "Agronomy" },
    coreSkills: ["Crop Production", "Soil Science", "Field Trials", "Communication", "Data Analysis"],
    extraSkills: ["Excel", "Market Research", "Sales"],
    tools: ["Soil health card data", "Excel / Google Sheets", "Smartphone data-collection apps (e.g. KoBoToolbox)"],
    projects: [
      "A field-trial report comparing two practices on a demo plot, with yield data",
      "A crop calendar and input plan for one crop in your district",
    ],
    credentials: [
      { name: "IBPS SO – Agricultural Field Officer", by: "IBPS", note: "Route to agri-officer posts in public-sector banks." },
    ],
  },
  {
    id: "agribusiness-officer",
    field: "agriculture",
    title: "Agribusiness Sales Officer",
    alsoCalled: ["Territory Sales Officer (Agri)", "Rural Marketing Executive", "Agri Procurement Executive"],
    summary: "Builds dealer and farmer networks, drives sales of seeds, fertilisers or equipment, or manages procurement in a region.",
    interview: { branch: "Agriculture", domain: "Agribusiness" },
    coreSkills: ["Sales", "Market Research", "Communication", "CRM", "Negotiation"],
    extraSkills: ["Excel", "Supply Chain Management", "Customer Focus"],
    tools: ["Excel", "A CRM or distributor management app"],
    projects: [
      "A dealer-network map and sales plan for one district",
      "A survey of 20 farmers on input-buying decisions with findings",
    ],
    credentials: [],
  },
  {
    id: "ehs-officer",
    field: "agriculture",
    title: "Environment, Health & Safety (EHS) Officer",
    alsoCalled: ["Environmental Officer", "Safety Officer (Trainee)", "Sustainability Associate"],
    summary: "Monitors environmental and safety compliance at plants and sites: audits, permits, incident reports and training.",
    interview: { branch: "Civil", domain: "Environmental Engineering" },
    coreSkills: ["Compliance", "Risk Management", "Environmental Impact Assessment", "Occupational Safety", "Communication"],
    extraSkills: ["ISO 14001", "Auditing", "Excel", "Attention to Detail"],
    tools: ["Pollution-control board guidelines for your state", "Excel audit checklists"],
    projects: [
      "A safety audit checklist and report for your college lab or workshop",
      "A carbon or water footprint estimate for your campus with reduction ideas",
    ],
    credentials: [
      { name: "NEBOSH International General Certificate", by: "NEBOSH", note: "Paid; commonly requested for safety officer roles." },
    ],
  },
  {
    id: "gis-analyst",
    field: "agriculture",
    title: "GIS / Remote Sensing Analyst",
    alsoCalled: ["GIS Executive", "Remote Sensing Associate", "Geospatial Analyst (Trainee)"],
    summary: "Creates and analyses maps and satellite data for agriculture, urban planning, forestry and disaster management.",
    interview: { branch: "Agriculture", domain: "Remote Sensing & GIS" },
    coreSkills: ["GIS", "Remote Sensing", "Data Analysis", "Python", "Attention to Detail"],
    extraSkills: ["SQL", "Statistics", "Data Visualization"],
    tools: ["QGIS (free)", "ISRO Bhuvan", "Google Earth Engine"],
    projects: [
      "Map land-use change in your district between two years using free satellite imagery",
      "A crop-area or NDVI analysis for one season, with a short write-up",
    ],
    credentials: [],
  },

  // ── Education & Humanities ────────────────────────────────────────────────
  {
    id: "school-teacher",
    field: "education",
    title: "School Teacher (PRT / TGT)",
    alsoCalled: ["Primary Teacher", "Trained Graduate Teacher", "Subject Teacher"],
    summary: "Plans and teaches lessons, assesses students and works with parents. Government and many private schools require B.Ed. and a TET.",
    interview: { branch: "Education & Humanities", domain: "Teaching & Learning" },
    coreSkills: ["Teaching", "Lesson Planning", "Classroom Management", "Communication", "Presentation Skills"],
    extraSkills: ["Instructional Design", "Canva", "Adaptability"],
    tools: ["DIKSHA (teacher resources)", "Google Classroom", "Canva for teaching aids"],
    projects: [
      "Five complete lesson plans for one unit, with activities and assessments",
      "A recorded 10-minute demo lesson for your teaching portfolio",
    ],
    credentials: [
      { name: "CTET / State TET", by: "CBSE / state boards", note: "Required for most government school posts." },
      { name: "B.Ed.", by: "NCTE-recognised institutions", note: "Required for TGT/PGT posts." },
    ],
  },
  {
    id: "instructional-designer",
    field: "education",
    title: "Instructional Designer",
    alsoCalled: ["Academic Content Developer", "Curriculum Developer", "E-learning Associate"],
    summary: "Designs online courses and learning materials — objectives, storyboards, assessments — for EdTech companies and corporate training teams.",
    interview: { branch: "Education & Humanities", domain: "Instructional Design" },
    coreSkills: ["Instructional Design", "Storyboarding", "Communication", "Canva", "Teaching"],
    extraSkills: ["Copywriting", "Video Editing", "Presentation Skills"],
    tools: ["Google Slides / PowerPoint", "Canva", "An authoring tool trial (e.g. Articulate Rise)"],
    projects: [
      "A 20-minute micro-course with objectives, storyboard, and a short quiz",
      "Convert one textbook chapter into an interactive lesson",
    ],
    credentials: [],
  },
  {
    id: "content-writer",
    field: "education",
    title: "Content Writer",
    alsoCalled: ["Copywriter (Junior)", "Content Associate", "SEO Content Writer"],
    summary: "Writes articles, web pages, product copy and social posts that are accurate, readable and tuned for search.",
    interview: { branch: "Education & Humanities", domain: "Content Writing" },
    coreSkills: ["Copywriting", "Content Marketing", "SEO", "English Proficiency", "Research"],
    extraSkills: ["Social Media Marketing", "Canva", "Attention to Detail"],
    tools: ["Google Docs", "Google Search Console", "A personal blog (e.g. Medium or WordPress)"],
    projects: [
      "Five published long-form articles in one niche, each targeting a search query",
      "Rewrite the product pages of a small brand and explain your choices",
    ],
    credentials: [
      { name: "Content Marketing certification", by: "HubSpot Academy", note: "Free." },
    ],
  },
  {
    id: "academic-counsellor",
    field: "education",
    title: "Academic Counsellor",
    alsoCalled: ["Admissions Counsellor", "Career Counsellor (Junior)", "Student Success Associate"],
    summary: "Guides students and parents on courses and admissions, often with sales targets at EdTech companies and coaching institutes.",
    interview: { branch: "Education & Humanities", domain: "Counselling & Student Services" },
    coreSkills: ["Communication", "Sales", "CRM", "Customer Focus", "Interpersonal Skills"],
    extraSkills: ["Negotiation", "English Proficiency", "Excel"],
    tools: ["A CRM", "Excel / Google Sheets", "Video calling tools"],
    projects: [
      "A comparison guide of five courses in one field for Class 12 students",
      "A mock counselling call script with common parent questions and answers",
    ],
    credentials: [],
  },
];

export function getField(fieldId) {
  return FIELDS.find((field) => field.id === fieldId) || null;
}

export function getRole(roleId) {
  return ROLES.find((role) => role.id === roleId) || null;
}

export function getRolesForField(fieldId) {
  return ROLES.filter((role) => role.field === fieldId);
}

/** All skills for a role, core first, without duplicates. */
export function getRoleSkills(role) {
  return [...new Set([...(role?.coreSkills || []), ...(role?.extraSkills || [])])];
}
