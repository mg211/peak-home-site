#!/usr/bin/env node
/**
 * Bootstrap the Notion "Rapid Response Leads" database.
 *
 * Idempotent: re-running searches for an existing database by title first
 * and reuses it. Only creates a new database when one doesn't already exist.
 *
 * Auth is handled entirely by the Replit Notion connector proxy — no API
 * key is read from env vars. Requires the Notion integration to be
 * connected in the Replit workspace.
 *
 * Usage:
 *   node artifacts/api-server/scripts/bootstrap-notion-db.mjs
 *
 * Output: prints the database id. Save it as the Replit secret
 * NOTION_LEADS_DATABASE_ID so the API server can read it at runtime.
 */

import { ReplitConnectors } from "@replit/connectors-sdk";
import { LEAD_DB_TITLE, LEAD_DB_PROPERTIES } from "../src/services/notion-schema.js";


const connectors = new ReplitConnectors();

async function notion(path, init = {}) {
  const res = await connectors.proxy("notion", path, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Notion ${path} -> ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

function plainTitle(obj) {
  const t = obj?.title ?? [];
  return t.map((p) => p.plain_text ?? "").join("");
}

async function findExistingDatabase() {
  const result = await notion("/v1/search", {
    method: "POST",
    body: {
      query: LEAD_DB_TITLE,
      filter: { value: "database", property: "object" },
    },
  });
  for (const item of result.results ?? []) {
    if (item.object === "database" && plainTitle(item) === LEAD_DB_TITLE) {
      return item;
    }
  }
  return null;
}

/**
 * When reusing an existing database, ensure every property this app writes
 * actually exists with the matching type. A same-title database with the
 * wrong schema would silently break runtime inserts, so we fail loudly.
 */
function validateExistingSchema(existing) {
  const actual = existing.properties ?? {};
  const expected = LEAD_DB_PROPERTIES;
  const problems = [];
  for (const [propName, expectedDef] of Object.entries(expected)) {
    const expectedType = Object.keys(expectedDef)[0];
    const actualProp = actual[propName];
    if (!actualProp) {
      problems.push(`missing property "${propName}" (expected type ${expectedType})`);
      continue;
    }
    if (actualProp.type !== expectedType) {
      problems.push(
        `property "${propName}" has type "${actualProp.type}", expected "${expectedType}"`
      );
    }
  }
  return problems;
}

/**
 * Compute the set of missing properties (by name) on an existing database
 * and PATCH them in. Only adds missing props; never removes or retypes
 * existing ones, so this is safe to re-run.
 */
async function patchMissingProperties(existing) {
  const actual = existing.properties ?? {};
  const toAdd = {};
  for (const [propName, expectedDef] of Object.entries(LEAD_DB_PROPERTIES)) {
    if (!actual[propName]) {
      toAdd[propName] = expectedDef;
    }
  }
  if (Object.keys(toAdd).length === 0) return [];
  await notion(`/v1/databases/${existing.id}`, {
    method: "PATCH",
    body: { properties: toAdd },
  });
  return Object.keys(toAdd);
}

async function findOrCreateParentPage() {
  // Reuse a page named "Rapid Response Leads" if one already exists.
  const search = await notion("/v1/search", {
    method: "POST",
    body: {
      query: LEAD_DB_TITLE,
      filter: { value: "page", property: "object" },
    },
  });
  for (const item of search.results ?? []) {
    if (item.object === "page" && plainTitle(item?.properties?.title ?? item) === LEAD_DB_TITLE) {
      return item;
    }
  }

  // Otherwise pick any page the integration can already see and nest under it.
  const anyPage = await notion("/v1/search", {
    method: "POST",
    body: { filter: { value: "page", property: "object" }, page_size: 1 },
  });
  const parentPage = anyPage.results?.[0];
  if (!parentPage) {
    throw new Error(
      "No pages are shared with the Notion integration yet. Open Notion, " +
        "create or pick any page, and connect it to the Replit Notion " +
        "integration, then re-run this script."
    );
  }

  const created = await notion("/v1/pages", {
    method: "POST",
    body: {
      parent: { type: "page_id", page_id: parentPage.id },
      properties: {
        title: { title: [{ type: "text", text: { content: LEAD_DB_TITLE } }] },
      },
    },
  });
  return created;
}

async function createDatabase(parentPageId) {
  return notion("/v1/databases", {
    method: "POST",
    body: {
      parent: { type: "page_id", page_id: parentPageId },
      title: [{ type: "text", text: { content: LEAD_DB_TITLE } }],
      properties: LEAD_DB_PROPERTIES,
    },
  });
}

async function main() {
  console.log(`Looking for existing "${LEAD_DB_TITLE}" database in Notion...`);
  const existing = await findExistingDatabase();
  if (existing) {
    const added = await patchMissingProperties(existing);
    if (added.length > 0) {
      console.log(`Added missing properties to existing database: ${added.join(", ")}`);
      // Re-fetch so validation sees the post-patch shape.
      const refreshed = await notion(`/v1/databases/${existing.id}`);
      existing.properties = refreshed.properties;
    }
    const problems = validateExistingSchema(existing);
    if (problems.length > 0) {
      console.error(`\nFound existing "${LEAD_DB_TITLE}" database but its schema doesn't match:`);
      for (const p of problems) console.error(`  - ${p}`);
      console.error(`\nFix the database in Notion (or rename it) and re-run, or delete it to recreate.`);
      console.error(`Database id: ${existing.id}`);
      process.exit(1);
    }
    console.log(`\nFound existing database with matching schema. Reusing it.`);
    console.log(`Database id: ${existing.id}`);
    console.log(`URL: ${existing.url ?? "(no url)"}\n`);
    console.log(`Save this as the Replit secret: NOTION_LEADS_DATABASE_ID=${existing.id}`);
    return;
  }

  console.log("No existing database found. Creating one...");
  const parent = await findOrCreateParentPage();
  console.log(`Using parent page: ${parent.id}`);
  const db = await createDatabase(parent.id);
  console.log(`\nCreated database.`);
  console.log(`Database id: ${db.id}`);
  console.log(`URL: ${db.url ?? "(no url)"}\n`);
  console.log(`Save this as the Replit secret: NOTION_LEADS_DATABASE_ID=${db.id}`);
}

main().catch((err) => {
  console.error("\nBootstrap failed:");
  console.error(err.message ?? err);
  process.exit(1);
});
