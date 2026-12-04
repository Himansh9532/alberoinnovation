import { handleJobDiscover } from "../../backend/src/modules/jobs/discovery-api.js";

export default async function jobsDiscover(request, response) {
  await handleJobDiscover(request, response);
}
