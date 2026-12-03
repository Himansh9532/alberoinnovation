export const loadResumeIntelligence = () => import("./components/ResumeIntelligence");
export const preloadResumeIntelligence = () => {
  void loadResumeIntelligence().catch((error) => {
    console.error("Resume Intelligence could not be preloaded.", error);
  });
};
