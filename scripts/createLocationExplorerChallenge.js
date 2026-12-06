// Creates just this requested challenge. Re-running it reuses the matching
// title/location instead of adding a duplicate or changing existing records.
import dotenv from 'dotenv';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import QRCodeModule from 'react-qr-code';

dotenv.config({ path: 'backend/.env', quiet: true });
const QRCode = QRCodeModule.default || QRCodeModule;
const latitude = 13.137757;
const longitude = -59.604003;
const title = 'Location Explorer Challenge';
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
let record;
try {
  await client.query('begin');
  await client.query('select pg_advisory_xact_lock(hashtextextended($1,73261))', [`${title}:${latitude}:${longitude}`]);
  const existing = await client.query(`select * from tourism_entities.entity_challenges
    where title=$1 and gps_latitude=$2 and gps_longitude=$3 order by created_at limit 1`, [title, latitude, longitude]);
  if (existing.rows[0]) record = existing.rows[0];
  else {
    const id = randomUUID();
    const qrPayload = `isle:challenge:${id}`;
    const tasks = [
      { id: 'location-arrival', title: 'Check in at the location', description: 'Reach the marked location safely, allow GPS access, and photograph the arrival QR code.' },
      { id: 'location-explorer-scan', title: 'Complete the on-site QR scan', description: 'Find the completion checkpoint and photograph its QR code while at the challenge location.' },
    ].map((task) => ({ ...task, points_assigned: 0, gps_latitude: latitude, gps_longitude: longitude,
      qr_payload: `${qrPayload}:task:${task.id}`, completion_mode: 'single_qr', requires_second_pass: false }));
    // Validate QR generation before committing a challenge requiring these codes.
    for (const task of tasks) renderToStaticMarkup(React.createElement(QRCode, { value: task.qr_payload, size: 512 }));
    const result = await client.query(`insert into tourism_entities.entity_challenges
      (id,title,status,country,details,prize,start_date,end_date,competitor_type,traveler_type,tasks,qr_payload,gps_latitude,gps_longitude)
      values($1,$2,'Live','Barbados',$3,null,now(),null,'for all','for all',$4::jsonb,$5,$6,$7) returning *`,
      [id, title, 'Explore the marked location in Barbados. Complete both GPS-verified QR photo tasks from a safe, permitted area. Each task requires its own challenge QR code within 200 metres. No prize or loyalty-point reward has been assigned.',
        JSON.stringify(tasks), qrPayload, latitude, longitude]);
    record = result.rows[0];
  }
  await client.query('commit');
} catch (error) { await client.query('rollback'); throw error; }
finally { await client.end(); }

const output = path.resolve('output/location-explorer-challenge');
await mkdir(output, { recursive: true });
for (const [index, task] of record.tasks.entries()) {
  const svg = renderToStaticMarkup(React.createElement(QRCode, { value: task.qr_payload, size: 512, bgColor: '#ffffff', fgColor: '#000000' }));
  // A white quiet zone helps the photographed QR decode reliably.
  const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="592" height="592" viewBox="0 0 592 592"><rect width="592" height="592" fill="white"/><g transform="translate(40 40)">${svg}</g></svg>`;
  await writeFile(path.join(output, `task-${index + 1}-qr.svg`), wrapped);
}
await writeFile(path.join(output, 'challenge.json'), JSON.stringify({ id: record.id, title: record.title, status: record.status,
  latitude: Number(record.gps_latitude), longitude: Number(record.gps_longitude), tasks: record.tasks, prize: record.prize }, null, 2));
console.log(JSON.stringify({ id: record.id, title: record.title, status: record.status, latitude: Number(record.gps_latitude), longitude: Number(record.gps_longitude), tasks: record.tasks.length, prize: record.prize, output }));
