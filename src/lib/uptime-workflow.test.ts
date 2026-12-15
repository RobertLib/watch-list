import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * `.github/workflows/uptime.yml`'s check, run as GitHub runs it (`bash -e`)
 * against a stand-in `curl` and a `sleep` that only counts.
 *
 * The run has to end with its own verdict. It gave every check three tries a
 * minute apart, so a site answering 404 everywhere – what it exists to catch –
 * took two minutes a check, and the job's timeout cut it off before it said so.
 */

const SITE = "https://www.watch-list.me";

/** The script of the step that checks the pages, as the workflow holds it. */
function checkScript(): string {
  const lines = readFileSync(
    join(process.cwd(), ".github/workflows/uptime.yml"),
    "utf8",
  ).split("\n");
  const step = lines.findIndex((line) => line.includes("name: Check the pages search engines depend on"));
  const run = lines.findIndex((line, index) => index > step && /^\s+run: \|$/.test(line));
  const indent = (line: string) => line.length - line.trimStart().length;
  const body: string[] = [];
  for (const line of lines.slice(run + 1)) {
    if (line.trim() !== "" && indent(line) <= indent(lines[run])) break;
    body.push(line);
  }
  const margin = Math.min(...body.filter((line) => line.trim()).map(indent));
  return body.map((line) => line.slice(margin)).join("\n");
}

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "uptime-"));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "public"));
  // The IndexNow key holds its own name; Seznam's file does not.
  writeFileSync(join(dir, "public/f3916a66ee1f811c71d8e9bd5df0cbe5.txt"), "f3916a66ee1f811c71d8e9bd5df0cbe5\n");
  writeFileSync(join(dir, "public/seznam-wmt-abc.txt"), "abc\n");
  writeFileSync(
    join(dir, "sitemap.xml"),
    `<urlset>\n<url><loc>${SITE}/movie/fight-club-550</loc></url>\n` +
      `<url><loc>${SITE}/person/brad-pitt-287</loc></url>\n</urlset>\n`,
  );
  // Answers as the live site would: `DOWN` is a pattern of URLs that answer
  // 404, every redirect check is answered with the redirect it expects.
  writeFileSync(
    join(dir, "bin/curl"),
    `#!/usr/bin/env bash
url="\${@: -1}"
echo "$url" >> "$STUB_DIR/requests"
case " $* " in *" -w "*) ;; *) cat "$STUB_DIR/sitemap.xml"; exit 0;; esac
if [ -n "$DOWN" ] && echo "$url" | grep -qE "$DOWN"; then echo "404 "; exit 0; fi
case "$url" in
  https://watch-list.me/|http://www.watch-list.me/) echo "301 ${SITE}/";;
  *) echo "200 ";;
esac
`,
  );
  writeFileSync(join(dir, "bin/sleep"), `#!/usr/bin/env bash\necho "$1" >> "$STUB_DIR/sleeps"\n`);
  chmodSync(join(dir, "bin/curl"), 0o755);
  chmodSync(join(dir, "bin/sleep"), 0o755);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function runCheck(down = "") {
  writeFileSync(join(dir, "check.sh"), checkScript());
  const result = spawnSync("bash", ["-e", join(dir, "check.sh")], {
    cwd: dir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(dir, "bin")}:${process.env.PATH}`,
      SITE,
      STUB_DIR: dir,
      DOWN: down,
    },
  });
  const lines = (file: string) => {
    try {
      return readFileSync(join(dir, file), "utf8").trim().split("\n").filter(Boolean);
    } catch {
      return [];
    }
  };
  return { status: result.status, output: result.stdout, requests: lines("requests"), sleeps: lines("sleeps") };
}

describe("the uptime check", () => {
  it("passes a site that answers, without waiting", () => {
    const run = runCheck();
    expect(run.status).toBe(0);
    expect(run.sleeps).toEqual([]);
    expect(run.requests).toContain(`${SITE}/movie/fight-club-550`);
    expect(run.requests).toContain(`${SITE}/person/brad-pitt-287`);
    expect(run.requests).toContain(`${SITE}/f3916a66ee1f811c71d8e9bd5df0cbe5.txt`);
  });

  it("stops at the home page when the whole site is down, and fails", () => {
    const run = runCheck(".");
    expect(run.status).toBe(1);
    expect(new Set(run.requests)).toEqual(new Set([`${SITE}/`]));
    // A deploy's swap gets its minutes; the rest of the run gets none.
    expect(run.sleeps).toEqual(["60", "60", "60"]);
    expect(run.output).toContain("The home page is not answering");
    expect(run.output).toContain("::error title=Site check failed::https://www.watch-list.me/ answered 404");
  });

  it("checks the rest once, without waiting, after one page has failed", () => {
    const run = runCheck("robots\\.txt$");
    expect(run.status).toBe(1);
    expect(run.requests.filter((url) => url.endsWith("/robots.txt"))).toHaveLength(4);
    expect(run.sleeps).toHaveLength(3);
    // Every other page was still checked, each exactly once.
    expect(run.requests.filter((url) => url === `${SITE}/movies`)).toHaveLength(1);
    expect(run.requests).toContain(`${SITE}/f3916a66ee1f811c71d8e9bd5df0cbe5.txt`);
    expect(run.output).toContain("1 check(s) failed.");
  });

  it("waits no more than its timeout allows, however much is down", () => {
    // Everything but the home page: the most tries a run can make.
    const run = runCheck("^https://www\\.watch-list\\.me/.+|^https://watch-list\\.me/$|^http://");
    const tries = run.requests.length;
    expect(run.requests.filter((url) => url === `${SITE}/`)).toHaveLength(1);
    expect(run.status).toBe(1);
    expect(run.output).toContain("10 check(s) failed.");
    expect(run.sleeps.length).toBeLessThanOrEqual(3);
    // 11 checks, 3 tries again and the sitemap read, 30 seconds at most each,
    // and 3 minutes of waiting: under the job's 15-minute timeout.
    expect(tries).toBeLessThanOrEqual(15);
    expect(tries * 30 + run.sleeps.length * 60).toBeLessThan(15 * 60);
  });
});
