// postinstall: two small patches to @bankr/launch-sdk 1.0.0, applied only to the exact version and text they were
// written for (anything else is left untouched with a warning, so an SDK update can never be broken by this script).
//
// 1. salt.js: speeds up the vanity salt miner (plan() took 7–83 s to find a …dead address, too slow for agents' HTTP
//    calls). Each try re-hashes a ~5 KB token initcode in which only the 20-byte escrow address near the end changes,
//    so the unchanged prefix is absorbed into a Keccak state once and cloned per try: same salts, same addresses,
//    several times faster.
// 2. normalize.js + launch/draft.js: lets plan() take `saltBase` (24 bytes, hex), the fixed prefix the miner already
//    supports (`mineVanitySalt({ base })`) but plan() never passed. With it, mining is deterministic: the same launch
//    request mines the same salt, so the same …dead address, on every server instance. The agent API uses it so a
//    Bankr agent that re-plans a launch keeps reporting the address it will actually create.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const PATCHES = [
  {
    file: "dist/salt.js",
    marker: "/* necrolock: cached-prefix keccak */",
    steps: (marker) => [
      ['import { bytesToHex, hexToBytes, keccak256, toBytes, } from "viem";', `import { bytesToHex, hexToBytes, keccak256, toBytes, } from "viem";\nimport { keccak_256 as __nlKeccak } from "@noble/hashes/sha3"; ${marker}`],
      [
        "    const maxTries = i.maxTries ?? vanityMaxTries(i.rule);",
        "    const __nlPre = Math.floor(escrowAt / 136) * 136;\n    const __nlBase = __nlKeccak.create().update(init.subarray(0, __nlPre));\n    const maxTries = i.maxTries ?? vanityMaxTries(i.rule);",
      ],
      ['        addrPre.set(keccak256(init, "bytes"), 53);', "        addrPre.set(__nlBase.clone().update(init.subarray(__nlPre)).digest(), 53);"],
    ],
  },
  {
    file: "dist/normalize.js",
    marker: "/* necrolock: saltBase */",
    steps: (marker) => [
      [
        "        salt,\n        deadlineSeconds,\n        choices,\n",
        `        salt,\n        saltBase: /^0x[0-9a-f]{48}$/.test(String(input.saltBase ?? "")) ? input.saltBase : undefined, ${marker}\n        deadlineSeconds,\n        choices,\n`,
      ],
    ],
  },
  {
    file: "dist/launch/draft.js",
    marker: "/* necrolock: saltBase */",
    steps: (marker) => [
      [
        "            launcher: n.launcher,\n            rule,\n        });",
        `            launcher: n.launcher,\n            rule,\n            base: n.saltBase, ${marker}\n        });`,
      ],
    ],
  },
];

try {
  const pkgPath = require.resolve("@bankr/launch-sdk/package.json");
  const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (version !== "1.0.0") {
    console.warn(`[patch-launch-sdk] @bankr/launch-sdk ${version} is not 1.0.0; left as is`);
    process.exit(0);
  }
  const root = pkgPath.replace(/package\.json$/, "");
  // The miner patch imports noble's Keccak (viem's own dependency) from where the SDK lives.
  createRequire(root + "dist/salt.js").resolve("@noble/hashes/sha3");

  // Check every patch first, then write: all or nothing.
  const out = [];
  for (const p of PATCHES) {
    let src = readFileSync(root + p.file, "utf8");
    if (src.includes(p.marker)) continue;
    for (const [from, to] of p.steps(p.marker)) {
      if (src.split(from).length !== 2) {
        console.warn(`[patch-launch-sdk] ${p.file} differs from what this patch expects; SDK left as is`);
        process.exit(0);
      }
      src = src.replace(from, to);
    }
    out.push([root + p.file, src]);
  }
  for (const [file, src] of out) writeFileSync(file, src);
  console.log(out.length ? `[patch-launch-sdk] applied (${out.length} file(s))` : "[patch-launch-sdk] already applied");
} catch (e) {
  console.warn(`[patch-launch-sdk] skipped: ${e instanceof Error ? e.message : e}`);
}
