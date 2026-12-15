import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";

/**
 * The prefetch rules in `eslint.config.mjs`, run on code that breaks them. The
 * build deletes the files a prefetch reads (`scripts/postbuild.mjs`), so these
 * are what keeps one from coming back unnoticed – and a selector that silently
 * matched nothing would look exactly like a codebase with nothing to report.
 */

const eslint = new ESLint({ cwd: process.cwd() });

async function prefetchErrors(code: string): Promise<number[]> {
  const [result] = await eslint.lintText(code, { filePath: "src/components/PrefetchProbe.tsx" });
  return result.messages
    .filter((message) => message.ruleId === "no-restricted-syntax")
    .map((message) => message.line);
}

describe("the prefetch rules", () => {
  it("ask every Link for prefetch={false}", async () => {
    const code = [
      'import Link from "@/i18n/Link";',
      "export function A() {",
      "  return (",
      "    <div>",
      '      <Link href="/a" prefetch={false}>a</Link>',
      '      <Link href="/b">b</Link>',
      '      <Link href="/c" prefetch>c</Link>',
      "    </div>",
      "  );",
      "}",
    ].join("\n");
    expect(await prefetchErrors(code)).toEqual([6, 7]);
  }, 30_000);

  it("refuse router.prefetch in every spelling", async () => {
    const code = [
      'import { useRouter } from "next/navigation";',
      "export function useWarm() {",
      "  const router = useRouter();",
      '  router.prefetch("/a");',
      '  router["prefetch"]("/b");',
      "  const { prefetch } = useRouter();",
      '  prefetch("/c");',
      '  router.push("/d");',
      "}",
    ].join("\n");
    expect(await prefetchErrors(code)).toEqual([4, 5, 6]);
  }, 30_000);
});
