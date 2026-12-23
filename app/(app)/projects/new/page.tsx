import type { Metadata } from "next";
import { ProjectForm } from "@/components/project-form";
import { getClients, getEditors, getProjects } from "@/lib/data";

export const metadata: Metadata = { title: "New project" };

export default async function NewProject() {
  const [clients, all, editors] = await Promise.all([getClients(), getProjects(), getEditors()]);
  const uniq = (k: "pm") => [...new Set(all.map((p) => p[k]).filter(Boolean) as string[])].sort();
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-[32px] md:text-[44px]">New project</h1>
      <ProjectForm clients={clients.map((c) => c.name)} editors={editors} pms={uniq("pm")} />
    </div>
  );
}
