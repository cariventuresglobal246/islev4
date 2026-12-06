import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

if (process.argv[2]) dotenv.config({ path: process.argv[2] });
else dotenv.config();

const migrationNames = [
  "20260730_create_bills_schema.sql",
  "20260808_create_utility_simulations.sql",
  "20260808_add_simulation_users_and_calibration.sql",
  "20260808_add_calibration_conversation_state.sql",
  "20260809_create_grocery_bills_and_sim.sql",
  "20260809_create_credit_health.sql",
  "20260809_create_savings_planning.sql",
  "20260809_create_side_hustle_plans.sql",
  "20260809_expand_side_hustle_guides.sql",
  "20260810_create_hustle_implementation_workspace.sql",
  "20260810_link_leisure_budget_to_bills.sql",
  "20260810_set_calibration_interval_production.sql",
];

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const migrationDirectory = path.resolve(scriptDirectory, "../migrations");
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  for (const name of migrationNames) {
    const sql = await fs.readFile(path.join(migrationDirectory, name), "utf8");
    await client.query(sql);
    console.log(`applied ${name}`);
  }
  const result = await client.query(
    "select count(*)::int as tables from information_schema.tables where table_schema = 'bills'"
  );
  console.log(`bills tables ${result.rows[0].tables}`);
} finally {
  await client.end().catch(() => {});
}
