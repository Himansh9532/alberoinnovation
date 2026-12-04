import { handleSavedJobs } from "../../backend/src/modules/jobs/discovery-api.js";

export default async function jobsSaved(request, response) {
  await handleSavedJobs(request, response);
}
