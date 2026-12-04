// What the wider world's open references say about a monument: the lead of its English Wikipedia
// article and the freely licensed pictures on that article (photographs, and the old engravings,
// plans and reconstructions that show it as it stood). Looked up from the Wikidata id the city plan
// records for the landmark, in the visitor's browser, once per place per visit.
//
// Everything returned carries what is needed to credit it: the article's title and address for the
// text (CC BY-SA 4.0), and for each picture its author, licence and file page on Wikimedia Commons.
// Pictures without a free licence are left out. Nothing about the visitor is sent: the only
// parameters are the Wikidata id and the article and file names.

export interface PlaceImage {
  /** "File:Basilica Julia.jpg" */
  file: string;
  thumb: string;
  width: number;
  height: number;
  /** what the article says under it, or the file's own description */
  caption: string;
  author: string;
  licence: string;
  licenceUrl?: string;
  /** the file's page on Wikimedia Commons, where its full credit is given */
  page: string;
  /** an old drawing, engraving, plan, painting or reconstruction rather than a recent photograph */
  historical: boolean;
}

export interface PlaceWiki {
  title: string;
  /** the article's address */
  url: string;
  /** one-line description, e.g. "ancient Roman basilica in Rome" */
  description?: string;
  /** the opening paragraph, plain text */
  extract: string;
  images: PlaceImage[];
  /** ISO date this was read */
  retrieved: string;
}

const WIKIDATA = "https://www.wikidata.org/w/api.php";
const WIKIPEDIA = "https://en.wikipedia.org";
const cache = new Map<string, Promise<PlaceWiki | null>>();

const HISTORICAL =
  /engrav|etching|drawing|sketch|veduta|vedute|piranesi|lanciani|reconstruct|restor|plan\b|map\b|print\b|lithograph|woodcut|painting|watercolou?r|fresco|relief|model\b|du\s?p[ée]rac|canina|vasi\b|panini|rossini|\b1[4-8]\d\d\b|\b19[0-3]\d\b/i;
const NOT_A_PICTURE = /\.(svg|ogg|ogv|oga|webm|pdf|djvu|mid|wav|mp3)$/i;
const CHROME = /commons-logo|wiki(source|quote|data|books|news|versity|voyage)|question_book|edit-clear|ambox|icon|logo|flag of|locator|location map|blank map|symbol|padlock|increase2|decrease2|steady2/i;

function plain(html: string | undefined): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 24)).replace(/[\s,;:.]+$/, "")}…`;
}

/** Cut at the end of a sentence, so a long lead paragraph stops cleanly. */
function clipSentences(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return end > max * 0.4 ? cut.slice(0, end + 1) : clip(text, max);
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

interface WikidataReply {
  entities?: Record<string, { sitelinks?: { enwiki?: { title: string } } }>;
}

interface SummaryReply {
  title: string;
  description?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
  originalimage?: { source: string };
}

interface MediaListReply {
  items?: { title: string; type: string; showInGallery?: boolean; leadImage?: boolean; caption?: { text?: string } }[];
}

interface ImageInfoReply {
  query?: {
    pages?: {
      title: string;
      missing?: boolean;
      imageinfo?: {
        thumburl?: string;
        thumbwidth?: number;
        thumbheight?: number;
        width: number;
        height: number;
        descriptionurl?: string;
        extmetadata?: Record<string, { value: string } | undefined>;
      }[];
    }[];
  };
}

async function read(wikidataId: string, signal?: AbortSignal): Promise<PlaceWiki | null> {
  const entity = await getJson<WikidataReply>(
    `${WIKIDATA}?action=wbgetentities&ids=${encodeURIComponent(wikidataId)}&props=sitelinks&sitefilter=enwiki&format=json&origin=*`,
    signal
  );
  const title = entity?.entities?.[wikidataId]?.sitelinks?.enwiki?.title;
  if (!title) return null;
  const slug = encodeURIComponent(title.replace(/ /g, "_"));

  const [summary, media] = await Promise.all([
    getJson<SummaryReply>(`${WIKIPEDIA}/api/rest_v1/page/summary/${slug}`, signal),
    getJson<MediaListReply>(`${WIKIPEDIA}/api/rest_v1/page/media-list/${slug}`, signal),
  ]);
  if (!summary?.extract) return null;

  // the article's own pictures, in the order it shows them, with the captions it gives them
  const captions = new Map<string, string>();
  const files: string[] = [];
  for (const item of media?.items ?? []) {
    if (item.type !== "image" || item.showInGallery === false) continue;
    const file = item.title.replace(/_/g, " ");
    if (NOT_A_PICTURE.test(file) || CHROME.test(file) || files.includes(file)) continue;
    files.push(file);
    if (item.caption?.text) captions.set(file, item.caption.text.trim());
    if (files.length >= 14) break;
  }

  let images: PlaceImage[] = [];
  if (files.length > 0) {
    const info = await getJson<ImageInfoReply>(
      `${WIKIPEDIA}/w/api.php?action=query&titles=${encodeURIComponent(files.join("|"))}` +
        "&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=880" +
        "&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|ImageDescription|DateTimeOriginal|NonFree|AttributionRequired" +
        "&format=json&formatversion=2&origin=*",
      signal
    );
    const byFile = new Map((info?.query?.pages ?? []).map((p) => [p.title.replace(/_/g, " "), p]));
    for (const file of files) {
      const ii = byFile.get(file)?.imageinfo?.[0];
      const meta = ii?.extmetadata;
      if (!ii?.thumburl || !meta || !ii.descriptionurl) continue;
      const licence = plain(meta.LicenseShortName?.value);
      // only pictures that may be shown again: a stated free licence, and not marked non-free
      if (!licence || meta.NonFree?.value === "true" || ii.width < 320) continue;
      const about = plain(meta.ImageDescription?.value);
      const date = plain(meta.DateTimeOriginal?.value);
      const author = plain(meta.Artist?.value);
      images.push({
        file,
        thumb: ii.thumburl,
        width: ii.thumbwidth ?? ii.width,
        height: ii.thumbheight ?? ii.height,
        caption: clip(captions.get(file) ?? about, 150),
        author: clip(author || "Unknown author", 90),
        licence,
        licenceUrl: meta.LicenseUrl?.value,
        page: ii.descriptionurl,
        historical: HISTORICAL.test(`${file} ${captions.get(file) ?? ""} ${about} ${date}`),
      });
    }
    // the article's lead picture stays first; after it, the old views come before more photographs
    const [lead, ...rest] = images;
    images = lead ? [lead, ...rest.filter((i) => i.historical), ...rest.filter((i) => !i.historical)] : [];
    images = images.slice(0, 8);
  }

  return {
    title: summary.title ?? title,
    url: summary.content_urls?.desktop?.page ?? `${WIKIPEDIA}/wiki/${slug}`,
    description: summary.description,
    extract: clipSentences(summary.extract, 720),
    images,
    retrieved: new Date().toISOString().slice(0, 10),
  };
}

/** The Wikipedia lead and free pictures for a Wikidata item; null when there is no English article or no network. */
export function loadPlaceWiki(wikidataId: string): Promise<PlaceWiki | null> {
  let pending = cache.get(wikidataId);
  if (!pending) {
    pending = read(wikidataId).then((found) => {
      // a failed read is tried again the next time the place is opened
      if (!found) cache.delete(wikidataId);
      return found;
    });
    cache.set(wikidataId, pending);
  }
  return pending;
}
