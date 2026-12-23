import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectForm } from "@/components/project-form";
import { ProjectTags } from "@/components/project-card";
import { StatusButtons } from "@/components/status-buttons";
import { NudgeBox } from "@/components/nudge-box";
import { RecordVisit } from "@/components/record-visit";
import { getBriefForProject, getClients, getEditors, getEvents, getProject, getProjects } from "@/lib/data";
import { deliveredLabel, fmtDateTime, fmtDue, nudgeText } from "@/lib/rules";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getProject((await params).id);
  return { title: p ? `${p.title} · ${p.client_name}` : "Project" };
}

const FIELD_NAMES: Record<string, string> = {
  status: "Status",
  due_at: "Deadline",
  editor: "Editor",
  next_action: "Next action",
  prio: "Priority",
};

function describe(change: Record<string, unknown>): string[] {
  if ("created" in change) return ["Project created"];
  return Object.entries(change).map(([k, v]) => {
    const [from, to] = Array.isArray(v) ? v : [null, v];
    const f = (x: unknown) => (x === null || x === "" ? "—" : k === "due_at" && typeof x === "string" ? fmtDateTime(x) : String(x));
    return `${FIELD_NAMES[k] ?? k}: ${f(from)} → ${f(to)}`;
  });
}

const safeHref = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [project, brief, events, clients, all, editors] = await Promise.all([
    getProject(id),
    getBriefForProject(id),
    getEvents(id),
    getClients(),
    getProjects(),
    getEditors(),
  ]);
  if (!project) notFound();
  const now = Date.now();
  const uniq = (k: "pm") => [...new Set(all.map((p) => p[k]).filter(Boolean) as string[])].sort();
  const link = safeHref(project.link);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-mut hover:text-ink">
          ← My day
        </Link>
        <p className="mt-3 text-sm font-bold text-mut">
          {project.client_name}
          {!project.client_id && (
            <Link href="/briefs#needs-client" className="ml-1 text-accent">
              · needs client
            </Link>
          )}
        </p>
        <h1 className="mt-1 text-[28px] md:text-[40px]">{project.title}</h1>
        <div className="mt-3">
          <ProjectTags p={project} now={now} />
        </div>
        {project.due_at && (
          <p className="mt-2 text-sm text-mut">
            Client deadline {fmtDue(project.due_at, project.due_time_confirmed, now)} IST
            {!project.due_time_confirmed && " (time not confirmed)"}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`/projects/${project.id}/brief.pdf`} className="btn-sm" download>
            ⤓ Brief PDF
          </a>
          <Link href={`/projects/${project.id}/brief`} className="btn-sm">
            {project.brief_doc ? "Edit brief" : "Write brief"}
          </Link>
        </div>
        {(link || project.extra_links?.some(safeHref)) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer" className="btn-sm">
                Open link ↗
              </a>
            )}
            {(project.extra_links ?? []).map(safeHref).map(
              (u, i) =>
                u && (
                  <a key={u + i} href={u} target="_blank" rel="noopener noreferrer" className="btn-sm">
                    Link {i + 2} ↗
                  </a>
                ),
            )}
          </div>
        )}
        {(project.status === "Delivered" || project.revision_rounds != null || project.tracker_ref) && (
          <p className="mt-2 text-sm text-mut">
            {[
              project.status === "Delivered" && `Delivered ${deliveredLabel(project)}`,
              project.revision_rounds != null && `Revision rounds: ${project.revision_rounds}`,
              project.tracker_ref && `Premium clients tracker: ${project.tracker_ref}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <RecordVisit id={project.id} />
      </div>

      {project.status === "With client" && (
        <section aria-label="Nudge the client" className="max-w-2xl border-l-4 border-amber/70 pl-3">
          <NudgeBox initial={nudgeText(project, now)} />
        </section>
      )}

      <section aria-labelledby="st">
        <h2 id="st" className="mb-2 text-lg">
          Status
        </h2>
        <StatusButtons id={project.id} current={project.status} />
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="edit">
          <h2 id="edit" className="mb-3 border-t border-line pt-2.5 text-xl">
            Details
          </h2>
          <ProjectForm project={project} clients={clients.map((c) => c.name)} editors={editors} pms={uniq("pm")} />
        </section>

        <div className="space-y-8">
          {brief && (
            <section aria-labelledby="brief">
              <h2 id="brief" className="mb-3 border-t border-line pt-2.5 text-xl">
                Brief from Tally
              </h2>
              <dl className="divide-y divide-line text-[15px]">
                {[
                  ["Submitted as", brief.submitted_name],
                  ["Contact", brief.contact],
                  ["Type", brief.project_type],
                  ["Aspect ratio", brief.aspect_ratio],
                  ["Target date", brief.target_date],
                  ["Raw files", brief.raw_files_url],
                  ["Brand guidelines", brief.brand_guidelines],
                  ["References", brief.reference_links],
                  ["Notes", brief.notes],
                  ["Received", fmtDateTime(brief.created_at)],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2 py-2">
                    <dt className="text-mut">{k}</dt>
                    <dd className="break-words">
                      {v && safeHref(v) ? (
                        <a href={v} target="_blank" rel="noopener noreferrer" className="underline">
                          {v.replace(/^https:\/\//, "").slice(0, 60)}
                        </a>
                      ) : (
                        v || <span className="text-mut">—</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {brief.missing.length > 0 && (
                <p className="mt-3 border-l-4 border-accent bg-soft px-3 py-2 text-sm">Missing from the brief: {brief.missing.join(", ")}</p>
              )}
            </section>
          )}

          <section aria-labelledby="hist">
            <h2 id="hist" className="mb-3 border-t border-line pt-2.5 text-xl">
              History
            </h2>
            {events.length === 0 ? (
              <p className="text-sm text-mut">No changes recorded yet.</p>
            ) : (
              <ol className="space-y-3">
                {events.map((e) => (
                  <li key={e.id} className="border-l-2 border-line pl-3">
                    <p className="text-[13px] text-mut">
                      {fmtDateTime(e.at)} · {e.actor ?? e.source}
                      {e.source !== "app" && e.actor !== e.source && ` (${e.source})`}
                    </p>
                    {describe(e.change).map((line) => (
                      <p key={line} className="text-sm">
                        {line}
                      </p>
                    ))}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
