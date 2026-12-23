import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToBuffer, type Styles } from "@react-pdf/renderer";
import { inlineRuns, type BriefDoc, type LabelledLine } from "./brief-doc";

/**
 * Suite004 edit brief, laid out like "Suite004 – Rilla Rewind Edit Brief.pdf":
 * maroon masthead with the wordmark, a three-colour stripe, letter-spaced section heads,
 * oxblood table headers over alternating cream rows, and a running footer.
 */

const FONTS = path.join(process.cwd(), "assets", "fonts");
let registered = false;
function registerFonts() {
  if (registered) return;
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(FONTS, "inter-latin-400-normal.woff"), fontWeight: 400 },
      { src: path.join(FONTS, "inter-latin-400-italic.woff"), fontWeight: 400, fontStyle: "italic" },
      { src: path.join(FONTS, "inter-latin-500-normal.woff"), fontWeight: 500 },
      { src: path.join(FONTS, "inter-latin-600-normal.woff"), fontWeight: 600 },
      { src: path.join(FONTS, "inter-latin-700-normal.woff"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Oswald",
    fonts: [
      { src: path.join(FONTS, "oswald-latin-500-normal.woff"), fontWeight: 500 },
      { src: path.join(FONTS, "oswald-latin-700-normal.woff"), fontWeight: 700 },
    ],
  });
  // Keep words whole; react-pdf's default hyphenation splits short words.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

const C = {
  maroon: "#86193d",
  oxblood: "#3d121e",
  ink: "#2a0d16",
  cream: "#fff5d6",
  rowA: "#fffbef",
  rowB: "#fdf1cc",
  pink: "#f4c9d6",
  lpurple: "#c9b7d9",
  purple: "#a092c5",
  olive: "#b5b35c",
  lgreen: "#e9e8ad",
  rule: "#86193d",
  mut: "#6b5a5f",
};

const st = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9.5, color: C.ink, paddingTop: 38, paddingBottom: 54, lineHeight: 1.45 },
  mast: { backgroundColor: C.maroon, marginTop: -38, paddingTop: 28, paddingHorizontal: 40, paddingBottom: 26 },
  wordRow: { flexDirection: "row", alignItems: "flex-end" },
  word: { fontFamily: "Oswald", fontWeight: 700, fontSize: 31, color: C.cream, lineHeight: 1.2 },
  no: { flexDirection: "row", alignItems: "flex-end", marginHorizontal: 5, marginBottom: 3 },
  tag: { fontSize: 6.5, letterSpacing: 2.4, color: C.pink, marginTop: 9 },
  mastBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 26 },
  eyebrow: { fontSize: 7.5, fontWeight: 700, letterSpacing: 2.6, color: C.lpurple },
  title: { fontSize: 25, fontWeight: 700, color: C.cream, marginTop: 6, lineHeight: 1.15, maxWidth: 360 },
  meta: { fontSize: 8.5, color: C.pink, textAlign: "right", lineHeight: 1.65 },
  metaB: { fontWeight: 700, color: C.cream },
  stripe: { flexDirection: "row", height: 5 },
  body: { paddingHorizontal: 40, paddingTop: 10 },
  h: { fontSize: 8.5, fontWeight: 700, letterSpacing: 2.6, color: C.maroon, marginTop: 22, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.rule, marginBottom: 9 },
  p: { marginBottom: 7 },
  b: { fontWeight: 700, color: C.maroon },
  link: { color: C.maroon, fontWeight: 700, textDecoration: "underline" },
  th: { flexDirection: "row", backgroundColor: C.oxblood },
  thCell: { fontSize: 7, fontWeight: 700, letterSpacing: 1.6, color: C.cream, paddingVertical: 7, paddingHorizontal: 9 },
  tr: { flexDirection: "row" },
  td: { paddingVertical: 7, paddingHorizontal: 9, fontSize: 8.8, lineHeight: 1.45 },
  tdKey: { fontWeight: 700, color: C.maroon },
  bullet: { flexDirection: "row", marginBottom: 5 },
  dot: { width: 5.5, height: 5.5, borderRadius: 3, backgroundColor: C.olive, marginTop: 3.6, marginRight: 8 },
  footText: { position: "absolute", bottom: 24, fontSize: 6.5, letterSpacing: 2, color: C.maroon },
});

function Rich({ text, style }: { text: string; style?: Styles[string] }) {
  return (
    <Text style={style}>
      {inlineRuns(text).map((r, i) =>
        r.href ? (
          <Link key={i} src={r.href} style={st.link}>
            {r.text}
          </Link>
        ) : (
          <Text key={i} style={r.bold ? st.b : undefined}>
            {r.text}
          </Text>
        ),
      )}
    </Text>
  );
}

const paragraphs = (t: string) =>
  t
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);

function Paras({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((p, i) => (
        <Rich key={i} text={p} style={st.p} />
      ))}
    </>
  );
}

function Labelled({ items }: { items: LabelledLine[] }) {
  return (
    <>
      {items
        .filter((x) => x.label || x.text)
        .map((x, i) => (
          <Rich key={i} text={x.label ? `**${x.label}:** ${x.text}` : x.text} style={st.p} />
        ))}
    </>
  );
}

function Bullets({ items }: { items: LabelledLine[] }) {
  return (
    <View>
      {items
        .filter((x) => x.label || x.text)
        .map((x, i) => (
          <View key={i} style={st.bullet} wrap={false}>
            <View style={st.dot} />
            <Rich text={x.label ? `**${x.label}:** ${x.text}` : x.text} style={{ flex: 1 }} />
          </View>
        ))}
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text style={st.h} minPresenceAhead={60}>
      {children.toUpperCase()}
    </Text>
  );
}

type Col<T> = { head: string; width: string; key?: boolean; cell: (row: T) => string; href?: (row: T) => string | undefined };

function Table<T>({ cols, rows }: { cols: Col<T>[]; rows: T[] }) {
  // The header is glued to the first row, so it never sits alone at the bottom of a page.
  const header = (
    <View style={st.th}>
      {cols.map((c) => (
        <Text key={c.head} style={[st.thCell, { width: c.width }]}>
          {c.head.toUpperCase()}
        </Text>
      ))}
    </View>
  );
  const row = (r: T, i: number) => (
    <View key={i} style={[st.tr, { backgroundColor: i % 2 ? C.rowB : C.rowA }]} wrap={false}>
      {cols.map((c) => {
        const href = c.href?.(r);
        const text = c.cell(r);
        return (
          <View key={c.head} style={[st.td, { width: c.width }]}>
            {href ? (
              <Link src={href} style={st.link}>
                {text}
              </Link>
            ) : (
              <Rich text={text} style={c.key ? st.tdKey : undefined} />
            )}
          </View>
        );
      })}
    </View>
  );
  return (
    <View style={{ marginBottom: 10 }}>
      <View wrap={false}>
        {header}
        {rows.length > 0 && row(rows[0], 0)}
      </View>
      {rows.slice(1).map((r, i) => row(r, i + 1))}
    </View>
  );
}

const fmtIssued = (ymd: string) =>
  ymd ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`)) : "";

export function BriefPdf({ title, doc }: { title: string; doc: BriefDoc }) {
  const hasAssets = doc.assetsIntro || doc.assets.length || doc.assetsNotes.length;
  const hasStructure = doc.structureIntro || doc.beats.length;
  const hasStyle = doc.styleIntro || doc.style.length;
  const hasDeliverables = doc.deliverablesIntro || doc.deliverables.length;
  return (
    <Document title={`${title} · Edit Brief`} author="Suite004" creator="Suite004 CRM" producer="Suite004 CRM">
      <Page size="A4" style={st.page}>
        <Text style={[st.footText, { left: 40 }]} fixed>
          SUITE 004 · THE FINER EDITS CONCIERGE
        </Text>
        <View style={st.mast}>
          <View style={st.wordRow}>
            <Text style={st.word}>SUITE</Text>
            <View style={st.no}>
              <Text style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 21, color: C.cream, lineHeight: 1 }}>N</Text>
              <Text style={{ fontFamily: "Oswald", fontWeight: 700, fontSize: 11, color: C.cream, lineHeight: 1, textDecoration: "underline", marginBottom: 8 }}>o</Text>
            </View>
            <Text style={st.word}>004</Text>
          </View>
          <Text style={st.tag}>THE FINER EDITS CONCIERGE</Text>
          <View style={st.mastBottom}>
            <View>
              <Text style={st.eyebrow}>EDIT BRIEF</Text>
              <Text style={st.title}>{title}</Text>
            </View>
            <View>
              {doc.clientLine ? (
                <Text style={st.meta}>
                  Client <Text style={st.metaB}>{doc.clientLine}</Text>
                </Text>
              ) : null}
              {doc.issued ? (
                <Text style={st.meta}>
                  Issued <Text style={st.metaB}>{fmtIssued(doc.issued)}</Text>
                </Text>
              ) : null}
              {doc.due ? (
                <Text style={st.meta}>
                  Due <Text style={st.metaB}>{doc.due}</Text>
                </Text>
              ) : null}
            </View>
          </View>
        </View>
        <View style={st.stripe}>
          <View style={{ flex: 1, backgroundColor: C.olive }} />
          <View style={{ flex: 1, backgroundColor: C.purple }} />
          <View style={{ flex: 1, backgroundColor: C.lgreen }} />
        </View>

        <View style={st.body}>
          {(doc.overview || doc.overviewNotes.length > 0) && (
            <View>
              <Heading>Overview</Heading>
              <Paras text={doc.overview} />
              <Labelled items={doc.overviewNotes} />
            </View>
          )}

          {hasAssets ? (
            <View>
              <Heading>Footage &amp; Assets</Heading>
              <Paras text={doc.assetsIntro} />
              {doc.assets.length > 0 && (
                <Table
                  rows={doc.assets}
                  cols={[
                    { head: "Asset", width: "30%", key: true, cell: (r) => r.asset },
                    { head: "Link", width: "43%", cell: (r) => r.link || r.url || "", href: (r) => r.url },
                    { head: "Notes", width: "27%", cell: (r) => r.notes },
                  ]}
                />
              )}
              <Labelled items={doc.assetsNotes} />
            </View>
          ) : null}

          {hasStructure ? (
            <View>
              <Heading>Structure &amp; Script</Heading>
              <Paras text={doc.structureIntro} />
              {doc.beats.length > 0 && (
                <Table
                  rows={doc.beats}
                  cols={[
                    { head: "Time", width: "13%", key: true, cell: (r) => r.time },
                    { head: "Beat", width: "12%", cell: (r) => r.beat },
                    { head: "Lines on camera", width: "40%", cell: (r) => r.lines },
                    { head: "Footage / Graphics", width: "35%", cell: (r) => r.footage },
                  ]}
                />
              )}
            </View>
          ) : null}

          {hasStyle ? (
            <View>
              <Heading>Style, Music &amp; References</Heading>
              <Paras text={doc.styleIntro} />
              <Bullets items={doc.style} />
            </View>
          ) : null}

          {hasDeliverables ? (
            <View>
              <Heading>Deliverables &amp; Timeline</Heading>
              <Paras text={doc.deliverablesIntro} />
              <Bullets items={doc.deliverables} />
            </View>
          ) : null}
        </View>

      </Page>
    </Document>
  );
}

/** Stamp "n / N" at the bottom right of every page, like the footer of the sample brief. */
async function stampPageNumbers(pdf: Buffer): Promise<Buffer> {
  const out = await PDFDocument.load(pdf);
  out.registerFontkit(fontkit);
  const font = await out.embedFont(await fs.readFile(path.join(FONTS, "inter-latin-400-normal.woff")), { subset: true });
  const pages = out.getPages();
  const size = 6.5;
  const spacing = 2;
  pages.forEach((page, i) => {
    const label = `${i + 1} / ${pages.length}`;
    // Draw letter by letter to match the footer's letter spacing.
    let width = 0;
    for (const ch of label) width += font.widthOfTextAtSize(ch, size) + spacing;
    width -= spacing;
    let x = page.getWidth() - 40 - width;
    // react-pdf's `bottom: 24` places the text's box 24pt above the page edge; its baseline sits ~6pt higher.
    const y = 24 + 6.2;
    for (const ch of label) {
      page.drawText(ch, { x, y, size, font, color: rgb(0x86 / 255, 0x19 / 255, 0x3d / 255) });
      x += font.widthOfTextAtSize(ch, size) + spacing;
    }
  });
  return Buffer.from(await out.save());
}

export async function renderBriefPdf(title: string, doc: BriefDoc): Promise<Buffer> {
  registerFonts();
  const pdf = await renderToBuffer(<BriefPdf title={title} doc={doc} />);
  return stampPageNumbers(pdf);
}
