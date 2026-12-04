import { handleJobProfile } from "../../backend/src/modules/jobs/discovery-api.js";

export default async function jobsProfile(request, response) {
  await handleJobProfile(request, response);
}
