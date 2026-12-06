import "dotenv/config";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  const tables = await client.query(
    "select table_name from information_schema.tables where table_schema = $1 order by table_name",
    ["bills"]
  );
  const columns = await client.query(
    "select table_name, column_name, data_type from information_schema.columns where table_schema = $1 order by table_name, ordinal_position",
    ["bills"]
  );
  const rls = await client.query(
    `select c.relname, c.relrowsecurity
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and c.relkind = 'r'
      order by c.relname`,
    ["bills"]
  );
  const rowCounts = await client.query(
    `select 'water_bills' as table_name, count(1)::int as row_count from bills.water_bills
     union all
     select 'light_bills', count(1)::int from bills.light_bills
     union all
     select 'gas_bills', count(1)::int from bills.gas_bills
     union all
     select 'other_bills', count(1)::int from bills.other_bills
     order by table_name`
  );
  const waterRows = await client.query(
    "select id, bill_name, provider, amount, due_date, created_at from bills.water_bills order by created_at"
  );
  const rateCandidates = await client.query(
    `select source_table, id, jsonb_object_keys(ocr_to_json) as json_key,
            ocr_to_json->'lineItems' as line_items
       from (
         select 'water_bills' as source_table, id, ocr_to_json from bills.water_bills
         union all select 'light_bills', id, ocr_to_json from bills.light_bills
         union all select 'gas_bills', id, ocr_to_json from bills.gas_bills
       ) bills_with_ocr
      where ocr_to_json <> '{}'::jsonb
      order by source_table, id, json_key`
  );

  console.log(JSON.stringify({
    tables: tables.rows.map((row) => row.table_name),
    columns: columns.rows,
    rls: rls.rows,
    rowCounts: rowCounts.rows,
    waterRows: waterRows.rows,
    rateCandidates: rateCandidates.rows,
  }, null, 2));
} finally {
  await client.end().catch(() => {});
}

