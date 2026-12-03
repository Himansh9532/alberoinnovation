// Demo accounts for local development and demos only.
// Imported dynamically from features/auth/services/localAccounts.js only when
// import.meta.env.DEV or VITE_ENABLE_DEMO === "true", so production bundles do not contain these credentials.
export const demoAccounts = [
  {
    id: 1,
    label: "Student demo",
    name: "Himanshu Gupta",
    email: "student@skillai.com",
    password: "SkillAI@123",
    role: "Student",
  },
  {
    id: 2,
    label: "Researcher demo",
    name: "Priya Sharma",
    email: "researcher@skillai.com",
    password: "SkillAI@123",
    role: "Researcher",
  },
];
