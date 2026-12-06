import "dotenv/config";
import pg from "pg";
import fs from "fs/promises";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const migration = await fs.readFile(new URL("../migrations/20260824_create_guided_flights.sql", import.meta.url), "utf8");

const routes = [
  ["IF101","InterCaribbean","BGI","Bridgetown","Barbados","SLU","Castries","Saint Lucia","07:15","08:00",45,320,14],
  ["IF102","InterCaribbean","SLU","Castries","Saint Lucia","BGI","Bridgetown","Barbados","09:10","09:55",45,315,11],
  ["CA201","Caribbean Air","BGI","Bridgetown","Barbados","POS","Port of Spain","Trinidad and Tobago","08:20","09:20",60,410,18],
  ["CA202","Caribbean Air","POS","Port of Spain","Trinidad and Tobago","BGI","Bridgetown","Barbados","10:15","11:15",60,405,9],
  ["LI301","Island Hopper","ANU","St. John's","Antigua and Barbuda","BGI","Bridgetown","Barbados","06:50","08:05",75,455,16],
  ["LI302","Island Hopper","BGI","Bridgetown","Barbados","ANU","St. John's","Antigua and Barbuda","15:20","16:35",75,460,12],
  ["JA401","JamCarib Demo","KIN","Kingston","Jamaica","BGI","Bridgetown","Barbados","09:00","11:30",150,720,20],
  ["JA402","JamCarib Demo","BGI","Bridgetown","Barbados","KIN","Kingston","Jamaica","12:20","14:50",150,735,8],
  ["BA501","Bahamian Demo","NAS","Nassau","Bahamas","KIN","Kingston","Jamaica","07:40","09:10",90,580,13],
  ["BA502","Bahamian Demo","KIN","Kingston","Jamaica","NAS","Nassau","Bahamas","10:10","11:40",90,575,15],
  ["DR601","Antilles Connect","SDQ","Santo Domingo","Dominican Republic","SJU","San Juan","Puerto Rico","08:30","09:35",65,390,17],
  ["DR602","Antilles Connect","SJU","San Juan","Puerto Rico","SDQ","Santo Domingo","Dominican Republic","11:00","12:05",65,395,10],
  ["GV701","Grenadines Air Demo","GND","St. George's","Grenada","BGI","Bridgetown","Barbados","13:25","14:15",50,345,7],
  ["GV702","Grenadines Air Demo","BGI","Bridgetown","Barbados","GND","St. George's","Grenada","16:10","17:00",50,350,19],
  ["VC801","Windward Demo","SVD","Kingstown","Saint Vincent and the Grenadines","BGI","Bridgetown","Barbados","08:45","09:25",40,290,10],
  ["VC802","Windward Demo","BGI","Bridgetown","Barbados","SVD","Kingstown","Saint Vincent and the Grenadines","18:10","18:50",40,295,6],
  ["DM901","Nature Isle Demo","DOM","Roseau","Dominica","SLU","Castries","Saint Lucia","10:30","11:10",40,275,12],
  ["DM902","Nature Isle Demo","SLU","Castries","Saint Lucia","DOM","Roseau","Dominica","12:15","12:55",40,280,9],
  ["CU111","Caribbean Link Demo","HAV","Havana","Cuba","KIN","Kingston","Jamaica","06:30","08:00",90,610,16],
  ["CU112","Caribbean Link Demo","KIN","Kingston","Jamaica","HAV","Havana","Cuba","17:00","18:30",90,620,13],
];

const client = await pool.connect();
try {
  await client.query("begin");
  await client.query(migration);
  for (const row of routes) {
    if (row.length !== 13) throw new Error(`Invalid flight seed row ${row[0]}: expected 13 values, received ${row.length}`);
    await client.query(
      `insert into tourism_entities.guided_flights
       (flight_number,airline,origin_code,origin_city,origin_country,destination_code,destination_city,destination_country,departure_time,arrival_time,duration_minutes,price_bbd,seats_remaining)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict(flight_number,origin_code,destination_code) do update set
       airline=excluded.airline, origin_city=excluded.origin_city, origin_country=excluded.origin_country,
       destination_city=excluded.destination_city, destination_country=excluded.destination_country,
       departure_time=excluded.departure_time, arrival_time=excluded.arrival_time,
       duration_minutes=excluded.duration_minutes, price_bbd=excluded.price_bbd,
       seats_remaining=excluded.seats_remaining, scraped_at=now(), is_demo=true, active=true`,
      row
    );
  }
  await client.query("commit");
  console.log(JSON.stringify({ seeded: routes.length, demo: true }));
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}
