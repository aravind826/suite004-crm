import { briefDocFor, briefFileName } from "@/lib/brief-doc";
import { renderBriefPdf } from "@/lib/brief-pdf";
import { getBriefForProject, getProject, getViewer } from "@/lib/data";

/** GET /projects/:id/pdf → the project's edit brief as a PDF download (PMs and founders only). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer.isTeam) return new Response("Not allowed", { status: 403 });
  const { id } = await params;
  const project = await getProject(id);
  if (!project) return new Response("Project not found", { status: 404 });
  const brief = await getBriefForProject(id);
  const pdf = await renderBriefPdf(project.title, briefDocFor(project, brief));
  const name = briefFileName(project.title);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name.replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
