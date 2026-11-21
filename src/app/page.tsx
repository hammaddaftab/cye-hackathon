export const dynamic = "force-dynamic";

import React from "react";
import { jobsService } from "@/features/jobs/server";
import { JobDashboardList } from "@/features/jobs/views/dashboard/components/JobDashboardList";

export default async function DashboardRoute() {
  const initialJobs = await jobsService.getAllJobs();
  return <JobDashboardList initialJobs={initialJobs} />;
}
