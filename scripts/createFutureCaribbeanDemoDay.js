// One-time, idempotent event challenge setup. QR sheets are written locally for
// the event team to display at four separate checkpoints; they are not hosted.
import dotenv from 'dotenv';
import pg from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import QRCodeModule from 'react-qr-code';

dotenv.config({ path: 'backend/.env', quiet: true });
const QRCode = QRCodeModule.default || QRCodeModule;
const title = 'Future Caribbean Demo Day';
const latitude = 13.186063375791148;
const longitude = -59.6361515644177;
const image = 'https://isleai.org/future-caribbean-demo-day.png';
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const taskDefinitions = [
  ['demo-day-arrival', 'Check in at Demo Day', 'Scan the welcome-desk QR code after arriving at The Penthouse.'],
  ['demo-day-showcase', 'Explore the showcase', 'Visit the Caribbean innovation showcase and scan its checkpoint QR code.'],
  ['demo-day-live-demo', 'Attend a live demo', 'Watch a product demo and scan the demo-stage checkpoint QR code.'],
  ['demo-day-finale', 'Complete the finale', 'Visit the final event checkpoint and scan its QR code to finish the challenge.'],
];

await client.connect();
let record;
try {
  await client.query('begin');
  await client.query('select pg_advisory_xact_lock(hashtextextended($1,73261))', [`${title}:${latitude}:${longitude}`]);
  const existing = await client.query(`select * from tourism_entities.entity_challenges
    where lower(title)=lower($1) and gps_latitude=$2 and gps_longitude=$3 order by created_at limit 1`, [title, latitude, longitude]);
  if (existing.rows[0]) {
    record = existing.rows[0];
    if (!Array.isArray(record.tasks) || record.tasks.length !== 4) throw new Error('Existing Demo Day challenge does not have four tasks; review it before modifying.');
  } else {
    const id = randomUUID();
    const tasks = taskDefinitions.map(([taskId, taskTitle, description]) => ({
      id: taskId, title: taskTitle, description,
      points_assigned: 0,
      gps_latitude: latitude, gps_longitude: longitude,
      qr_payload: `isle:demo-day:${id}:${randomBytes(24).toString('base64url')}`,
      completion_mode: 'single_qr', requires_second_pass: false,
    }));
    for (const task of tasks) renderToStaticMarkup(React.createElement(QRCode, { value: task.qr_payload, size: 512 }));
    const result = await client.query(`insert into tourism_entities.entity_challenges
      (id,title,status,country,details,image,prize,start_date,end_date,competitor_type,traveler_type,tasks,qr_payload,gps_latitude,gps_longitude)
      values($1,$2,'Live','Barbados',$3,$4,null,$5,$6,'for all','for all',$7::jsonb,null,$8,$9) returning *`,
      [id, title,
        'Future Caribbean Demo Day at The Penthouse, Lime Grove, Barbados. Explore Caribbean innovation and live demos. Complete four GPS-verified QR checkpoints during the event. Each checkpoint QR must be displayed by event staff. No prize or loyalty points have been assigned.',
        image, '2026-10-10T09:00:00-04:00', '2026-10-10T21:00:00-04:00', JSON.stringify(tasks), latitude, longitude]);
    record = result.rows[0];
  }
  await client.query('commit');
} catch (error) { await client.query('rollback'); throw error; }
finally { await client.end(); }

const output = path.resolve('output/future-caribbean-demo-day');
await mkdir(output, { recursive: true });
for (const [index, task] of record.tasks.entries()) {
  const svg = renderToStaticMarkup(React.createElement(QRCode, { value: task.qr_payload, size: 512, bgColor: '#ffffff', fgColor: '#000000' }));
  const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="592" height="592" viewBox="0 0 592 592"><rect width="592" height="592" fill="white"/><g transform="translate(40 40)">${svg}</g></svg>`;
  await writeFile(path.join(output, `task-${index + 1}-qr.svg`), wrapped);
}
await writeFile(path.join(output, 'challenge.json'), JSON.stringify({ id: record.id, title: record.title, status: record.status,
  latitude: Number(record.gps_latitude), longitude: Number(record.gps_longitude), image: record.image,
  tasks: record.tasks.map(({ id, title }) => ({ id, title })), prize: record.prize }, null, 2));
console.log(JSON.stringify({ id: record.id, title: record.title, status: record.status, tasks: record.tasks.length, output }));
