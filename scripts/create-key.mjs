/**
 * Creates an API key and prints the SQL to insert it.
 *
 *   node scripts/create-key.mjs customer@example.com [limit] [live|test]
 *
 * The raw key is printed ONCE — store it somewhere safe, it cannot be recovered.
 */
import { createHash, randomBytes } from "node:crypto";

const [email, limitArg, kindArg] = process.argv.slice(2);
if (!email) {
  console.error("Usage: node scripts/create-key.mjs <email> [requests_limit=100] [live|test]");
  process.exit(1);
}

const kind = kindArg === "test" ? "cron_test" : "cron_live";
const raw = `${kind}_${randomBytes(16).toString("hex")}`;
const hash = createHash("sha256").update(raw).digest("hex");
const preview = `${kind}_${raw.slice(kind.length + 1, kind.length + 5)}…${raw.slice(-4)}`;

console.log("RAW=" + raw);
console.log("HASH=" + hash);
console.log("PREVIEW=" + preview);
console.log("\n-- Run in the Supabase SQL editor:");
console.log(
  `insert into public.api_keys (key_hash, key_prefix, key_preview, email, requests_limit)\n` +
    `values ('${hash}', '${kind}', '${preview}', '${email}', ${parseInt(limitArg ?? "100", 10) || 100});`,
);
