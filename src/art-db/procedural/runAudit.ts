import { register } from "node:module";
import { pathToFileURL } from "node:url";

const sourceRoot = new URL("../../", import.meta.url).href;
const loader = `
  import { existsSync } from "node:fs";
  import { fileURLToPath, pathToFileURL } from "node:url";
  const root = ${JSON.stringify(sourceRoot)};
  function resolveFile(url) {
    const base = fileURLToPath(url);
    for (const candidate of [base, base + ".ts", base + ".tsx", base + "/index.ts"]) {
      if (existsSync(candidate)) return candidate;
    }
    return null;
  }
  export async function resolve(specifier, context, nextResolve) {
    let url = null;
    if (specifier.startsWith("@/")) url = new URL(specifier.slice(2), root).href;
    else if (specifier.startsWith(".") && context.parentURL) {
      url = new URL(specifier, context.parentURL).href;
    }
    if (url) {
      const file = resolveFile(url);
      if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  }
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, pathToFileURL("./"));

const { registerAllTinyGladeArtShards } = await import("../shards");
const { auditProceduralVariantCatalog, PROCEDURAL_REVIEW_PLAN } = await import("./audit");
registerAllTinyGladeArtShards();
const report = auditProceduralVariantCatalog();
const failures = report.entries.filter((entry) => !entry.passed);
const nonBoundsFailures = failures.filter((entry) =>
  entry.issues.some((issue) => !issue.includes("exceeds variant bound"))
);
const reasonCounts: Record<string, number> = {};
for (const failure of failures) {
  for (const issue of failure.issues) {
    const reason = issue.includes("exceeds variant bound") ? "bounds" :
      issue.split("\n")[0].replace(/\d+(?:\.\d+)?/g, "N").slice(0, 180);
    reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
  }
}
console.log(JSON.stringify({
  passed: report.passed,
  baseAssetCount: report.baseAssetCount,
  variantCount: report.variantCount,
  registeredAssetCount: report.registeredAssetCount,
  uniqueMetadataIdCount: report.uniqueMetadataIdCount,
  uniqueVariantOutputCount: report.uniqueVariantOutputCount,
  uniqueAssetCount: report.uniqueAssetCount,
  passedVariantCount: report.passedVariantCount,
  categoryCounts: report.categoryCounts,
  globalIssues: report.globalIssues,
  failureCount: failures.length,
  nonBoundsFailureCount: nonBoundsFailures.length,
  reasonCounts,
  failures: failures.slice(0, 12),
  nonBoundsFailures: nonBoundsFailures.slice(0, 40),
  reviewPlan: PROCEDURAL_REVIEW_PLAN,
}, null, 2));
if (!report.passed) process.exitCode = 1;
