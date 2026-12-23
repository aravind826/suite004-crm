import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefEditor } from "@/components/brief-editor";
import { briefDocFor } from "@/lib/brief-doc";
import { getBriefForProject, getProject } from "@/lib/data";

export const metadata: Metadata = { title: "Edit brief" };

export default async function EditBrief({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProject(id);
  if (!project) notFound();
  const brief = await getBriefForProject(id);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link href={`/projects/${id}`} className="text-sm font-bold text-mut hover:underline">
          ← {project.client_name} · {project.title}
        </Link>
        <h1 className="mt-1 text-[32px] md:text-[44px]">Edit brief</h1>
        <p className="mt-1 text-sm text-mut">
          This is what the Brief PDF shows.{" "}
          <a href={`/projects/${id}/brief.pdf`} className="font-bold underline">
            Download the current PDF
          </a>
        </p>
      </div>
      <BriefEditor projectId={id} initial={briefDocFor(project, brief)} saved={!!project.brief_doc} />
    </div>
  );
}
