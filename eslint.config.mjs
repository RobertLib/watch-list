import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Nothing in the app prefetches, and the build relies on it. In a static
    // export every prefetch is a HEAD on the page plus its `__next._tree.txt`
    // and segment files, and query-addressed hrefs (`/person?id=…`) never share
    // a cache entry – a cast list of twenty actors was forty requests before
    // anyone clicked, out of the visitor's data plan and the host's bandwidth
    // allowance. And they buy nothing: the payload is the route's empty shell,
    // and the data comes from TMDB after navigation anyway. So every Link says
    // `prefetch={false}`, nothing calls `router.prefetch()`, and
    // `scripts/postbuild.mjs` deletes the files a prefetch would read – 30% of
    // `out/`, under GitHub Pages' 1 GB. A prefetch now would be a 404 per link
    // (the click would still navigate). `next/form` prefetches its action, and
    // `next/link` used directly would skip `src/i18n/Link.tsx`'s localisation.
    //
    // These read names, so an alias (`import L from "@/i18n/Link"`) or a spread
    // of props gets past the first one: `src/i18n/Link.tsx` sets
    // `prefetch={false}` itself, after any spread, and that is what holds. The
    // rule keeps the intent visible at each call. The `prefetch()` ones also
    // catch `router["prefetch"](…)` and `const { prefetch } = useRouter()`.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'JSXOpeningElement[name.name="Link"]:not(:has(JSXAttribute[name.name="prefetch"][value.expression.value=false]))',
          message:
            "Every <Link> says prefetch={false}: the build deletes the files a prefetch reads (see eslint.config.mjs).",
        },
        {
          selector: 'CallExpression[callee.property.name="prefetch"]',
          message:
            "Nothing prefetches: the build deletes the files a prefetch reads (see eslint.config.mjs).",
        },
        {
          selector: 'MemberExpression[computed=true][property.value="prefetch"]',
          message:
            "Nothing prefetches: the build deletes the files a prefetch reads (see eslint.config.mjs).",
        },
        {
          selector:
            'VariableDeclarator[init.callee.name="useRouter"] > ObjectPattern > Property[key.name="prefetch"]',
          message:
            "Nothing prefetches: the build deletes the files a prefetch reads (see eslint.config.mjs).",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message: "Import Link from @/i18n/Link, which localises the href.",
            },
            {
              name: "next/form",
              message:
                "next/form prefetches its action, and the build deletes the files a prefetch reads (see eslint.config.mjs).",
            },
          ],
        },
      ],
    },
  },
  {
    // The one place `next/link` is wrapped.
    files: ["src/i18n/Link.tsx"],
    rules: { "no-restricted-imports": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
