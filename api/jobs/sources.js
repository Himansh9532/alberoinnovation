import { handleJobSources } from "../../backend/src/modules/jobs/discovery-api.js";

export default async function jobsSources(request, response) {
  await handleJobSources(request, response);
}
