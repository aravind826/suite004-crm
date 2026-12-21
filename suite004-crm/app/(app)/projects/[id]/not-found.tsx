import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-10">
      <h1 className="text-3xl">Project not found</h1>
      <p className="mt-2 text-mut">It may have been removed, or the link is wrong.</p>
      <Link href="/projects" className="btn mt-6">
        All projects
      </Link>
    </div>
  );
}
