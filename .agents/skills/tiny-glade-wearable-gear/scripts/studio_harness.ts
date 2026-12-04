// The wardrobe studio as a self-contained harness: bundles the studio (stage, rig, armoury and the item
// categories asked for) with Bun, serves it on a private port, and drives it in headless Chrome.
// Nothing here needs a dev server, so a capture, a bake or a gate cannot be broken by one that is hung,
// rebuilding or showing somebody else's half-written file.
//
//   const studio = await openStudio({ categories: ["food"], transparent: false });
//   const png = await studio.png("window.__wardrobe.sheet(cells, 6, 300, 300)");
//   await studio.close();
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
export const ITEM_CATEGORY_NAMES = ["weapons", "shields", "armor", "food", "drink", "tools", "clothing", "currency", "writing", "medicine", "culture", "cargo"] as const;

export interface Studio {
  /** evaluate an expression in the studio page and return its JSON-serialisable value */
  evaluate: <T>(expr: string) => Promise<T>;
  /** run a statement (usually a `__wardrobe.sheet(...)` call) and return the canvas as PNG bytes */
  png: (statement: string) => Promise<Buffer>;
  /** console errors and uncaught exceptions seen so far */
  errors: string[];
  close: () => Promise<void>;
}

export interface StudioOptions {
  /** item categories to bundle and register (default none: gear only) */
  categories?: readonly string[];
  /** transparent stage for icons; otherwise the studio backdrop */
  transparent?: boolean;
  /** use a running Next server's /items/wardrobe instead of the private bundle (localhost, never 127.0.0.1) */
  url?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bundle(categories: readonly string[], transparent: boolean, dir: string): void {
  const imports = categories.map((c, i) => `import { ITEMS as I${i} } from "@/scene/items/${c}";`).join("\n");
  const registers = categories.map((_, i) => `hook.registerItems(I${i});`).join("\n");
  // the entry lives inside the repo so the "@/..." alias in tsconfig.json resolves
  writeFileSync(
    join(dir, "entry.ts"),
    `import { installWardrobeHook } from "@/scene/wardrobeStudioHook";
${imports}
const canvas = document.getElementById("stage") as HTMLCanvasElement;
const { hook } = installWardrobeHook(canvas, { transparent: ${transparent}, ready: false });
${registers}
hook.ready = true;
`
  );
  const out = spawnSync(
    "bun",
    ["build", join(dir, "entry.ts"), "--outdir", join(dir, "dist"), "--target", "browser", "--define", 'process.env.NEXT_PUBLIC_BASE_PATH=""', "--define", 'process.env.NODE_ENV="production"'],
    { cwd: REPO_ROOT, encoding: "utf8" }
  );
  if (out.status !== 0) throw new Error("the studio bundle failed (a syntax or import error in a file it includes):\n" + (out.stderr || out.stdout));
  writeFileSync(join(dir, "dist/index.html"), `<!doctype html><meta charset="utf-8"><title>Wardrobe studio</title><body style="margin:0;background:#1c120e"><canvas id="stage"></canvas><script type="module" src="./entry.js"></script>`);
}

export async function openStudio(opts: StudioOptions = {}): Promise<Studio> {
  const categories = opts.categories ?? [];
  for (const c of categories) if (!(ITEM_CATEGORY_NAMES as readonly string[]).includes(c)) throw new Error(`unknown item category "${c}" (one of ${ITEM_CATEGORY_NAMES.join(", ")})`);
  const tag = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  const dir = join(REPO_ROOT, "scratch/.wardrobe-studio", tag);
  let server: Server | null = null;
  let pageUrl: string;
  if (opts.url) {
    const q = [categories.length ? `items=${categories.join(",")}` : "", opts.transparent ? "alpha=1" : ""].filter(Boolean).join("&");
    pageUrl = `${opts.url.replace(/\/+$/, "")}/items/wardrobe${q ? `?${q}` : ""}`;
  } else {
    mkdirSync(dir, { recursive: true });
    bundle(categories, Boolean(opts.transparent), dir);
    const dist = join(dir, "dist");
    const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript" };
    server = createServer((req, res) => {
      const path = (req.url ?? "/").split("?")[0];
      const file = join(dist, path === "/" ? "index.html" : path.slice(1));
      if (!file.startsWith(dist) || !existsSync(file)) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
    });
    await new Promise<void>((resolve) => server!.listen(0, "localhost", resolve));
    pageUrl = `http://localhost:${(server.address() as AddressInfo).port}/index.html`;
  }

  const chrome: ChildProcess = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=/tmp/claude-501/wardrobe-studio-${tag}`, "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--window-size=1600,1000", "--hide-scrollbars", "--mute-audio", "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  const cleanup = async (): Promise<void> => {
    chrome.kill();
    server?.close();
    if (!opts.url) rmSync(dir, { recursive: true, force: true });
    rmSync(`/tmp/claude-501/wardrobe-studio-${tag}`, { recursive: true, force: true });
  };
  try {
    // Chrome picks a free port and says which on stderr
    const port = await new Promise<number>((resolve, reject) => {
      let buf = "";
      const timer = setTimeout(() => reject(new Error("Chrome did not report its DevTools port")), 20000);
      chrome.stderr?.on("data", (d: Buffer) => {
        buf += d.toString();
        const m = buf.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
        if (m) {
          clearTimeout(timer);
          resolve(Number(m[1]));
        }
      });
      chrome.on("exit", () => reject(new Error("Chrome exited before it was ready")));
    });
    let wsUrl = "";
    for (let i = 0; i < 100 && !wsUrl; i++) {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`).catch(() => null);
      if (r) wsUrl = ((await r.json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === "page")?.webSocketDebuggerUrl ?? "";
      if (!wsUrl) await sleep(100);
    }
    if (!wsUrl) throw new Error("no page target in Chrome");
    const ws = new WebSocket(wsUrl);
    await new Promise((r) => ws.addEventListener("open", r, { once: true }));
    let seq = 0;
    const pending = new Map<number, (v: { result?: Record<string, unknown>; error?: unknown }) => void>();
    const errors: string[] = [];
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") {
        errors.push((m.params.args ?? []).map((a: { value?: unknown; description?: string }) => String(a.value ?? a.description ?? "")).join(" ").slice(0, 700));
      }
      if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params?.exceptionDetails?.exception?.description ?? m.params?.exceptionDetails?.text).slice(0, 1200));
      if (m.id && pending.has(m.id)) {
        pending.get(m.id)!(m);
        pending.delete(m.id);
      }
    });
    const send = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
      const id = ++seq;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((res, rej) => pending.set(id, (m) => (m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result ?? {}))));
    };
    const evaluate = async <T>(expr: string): Promise<T> => {
      const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      const ex = r.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
      if (ex) throw new Error(ex.exception?.description ?? ex.text);
      return (r.result as { value: T }).value;
    };
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Page.navigate", { url: pageUrl });
    const t0 = Date.now();
    while (!(await evaluate<boolean>("Boolean(window.__wardrobe && window.__wardrobe.ready)").catch(() => false))) {
      if (errors.length && Date.now() - t0 > 3000) throw new Error("the studio failed to start:\n" + [...new Set(errors)].join("\n"));
      if (Date.now() - t0 > 90000) throw new Error(`the studio never became ready at ${pageUrl}`);
      await sleep(150);
    }
    return {
      evaluate,
      errors,
      png: async (statement) => {
        const data = await evaluate<string>(`(()=>{ ${statement}; return window.__wardrobe.png(); })()`);
        return Buffer.from(data.split(",")[1], "base64");
      },
      close: cleanup,
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

export function flag(args: readonly string[], name: string, fallback = ""): string {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
