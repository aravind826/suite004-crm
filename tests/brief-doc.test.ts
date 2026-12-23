import { describe, expect, it } from "vitest";
import { briefDocFor, briefFileName, defaultBriefDoc, inlineRuns, linkLabel, normalizeBriefDoc } from "@/lib/brief-doc";
import type { Brief, Project } from "@/lib/types";

const project = (o: Partial<Project> = {}): Project =>
  ({
    id: "p1", client_id: "c1", client_name: "Rilla", title: "Rilla Rewind 2026", project_type: null, aspect_ratio: null,
    status: "Brief", prio: "high", due_at: "2026-12-29T18:29:00Z", due_time_confirmed: false, sent_on: null, editor: null, pm: "Aravind",
    next_action: null, link: null, notes: null, source: "board", delivered_on: null, delivered_month: null, revision_rounds: null,
    extra_links: [], tracker_ref: null, created_at: "2026-12-23T00:00:00Z", updated_at: "2026-12-23T00:00:00Z", ...o,
  }) as Project;

const brief = (o: Partial<Brief> = {}): Brief =>
  ({
    id: "b1", project_id: "p1", response_id: "r1", submitted_name: "Thrisha", contact: "t@rilla.com", project_type: "Motion Graphic",
    aspect_ratio: "16:9", raw_files_url: "Footage: https://we.tl/t-abc and https://drive.google.com/x", brand_guidelines: null,
    reference_links: "https://f.io/ref1", notes: "Keep it punchy", target_date: "2026-12-30", missing: [], created_at: "2026-12-23T00:00:00Z",
    seen_at: null, seen_by: null, ...o,
  }) as Brief;

describe("brief defaults", () => {
  it("fills header, assets and deliverables from the Tally brief and project", () => {
    const d = defaultBriefDoc(project(), brief(), Date.parse("2026-12-23T06:00:00Z"));
    expect(d.clientLine).toBe("Rilla · Thrisha");
    expect(d.issued).toBe("2026-12-23");
    expect(d.due).toBe("29 Dec 2026");
    expect(d.assets.map((a) => [a.asset, a.link])).toEqual([
      ["Raw files 1", "WeTransfer"],
      ["Raw files 2", "Google Drive"],
      ["References", "Frame.io"],
    ]);
    expect(d.overviewNotes).toEqual([{ label: "Client's notes", text: "Keep it punchy" }]);
    expect(d.deliverables[0]).toEqual({ label: "Deliverable", text: "Motion Graphic, 16:9" });
  });
  it("uses the saved brief when there is one", () => {
    const d = briefDocFor({ ...project(), brief_doc: { overview: "Written by the PM", beats: [{ time: "0:00", beat: "Hook" }] } }, brief());
    expect(d.overview).toBe("Written by the PM");
    expect(d.beats[0]).toEqual({ time: "0:00", beat: "Hook", lines: "", footage: "" });
    expect(d.assets).toEqual([]);
  });
});

describe("normalizeBriefDoc", () => {
  it("drops non-https URLs and junk", () => {
    const d = normalizeBriefDoc({ assets: [{ asset: "A", link: "x", url: "javascript:alert(1)" }, "junk"], issued: "23/12" });
    expect(d.assets).toEqual([{ asset: "A", link: "x", url: undefined, notes: "" }]);
    expect(d.issued).toBe("");
  });
});

describe("inline formatting", () => {
  it("splits bold and https links, leaves other links as text", () => {
    expect(inlineRuns("Cut to **lines v3** on [Notion](https://notion.so/x). [bad](http://x)")).toEqual([
      { text: "Cut to " },
      { text: "lines v3", bold: true },
      { text: " on " },
      { text: "Notion", href: "https://notion.so/x" },
      { text: ". [bad](http://x)" },
    ]);
  });
});

describe("names", () => {
  it("labels links and builds a safe file name", () => {
    expect(linkLabel("https://app.milanote.com/1W")).toBe("Milanote");
    expect(briefFileName('Rilla "Rewind" 2026 / final')).toBe("Suite004 - Rilla Rewind 2026 final Edit Brief.pdf");
  });
});
