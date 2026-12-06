import "dotenv/config";
import pg from "pg";
import crypto from "crypto";

const latitude = 13.137872;
const longitude = -59.603983;
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const challengeDefinitions = [
  {
    title: "Bridgetown Heritage Clock Hunt",
    details: "Explore Barbados heritage, photograph a historic landmark, and complete the location check-in. Cover: Wikimedia Commons, CC0/public domain.",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Bridgetown%20(Barbados)%20banner%20Parliament%20building.jpg",
    prize: "250 Isle points and a Barbados heritage badge",
    tasks: [
      { id: "heritage-arrival", title: "Arrive at the heritage checkpoint", description: "Reach the challenge location and open the task.", points_assigned: 50, gps_latitude: latitude, gps_longitude: longitude },
      { id: "heritage-photo", title: "Capture a heritage detail", description: "Take a respectful photo of an architectural feature at the location.", points_assigned: 75, gps_latitude: latitude, gps_longitude: longitude },
      { id: "heritage-fact", title: "Share one Barbados history fact", description: "Add one fact you learned during the visit.", points_assigned: 75, gps_latitude: latitude, gps_longitude: longitude },
    ],
  },
  {
    title: "Barbados Parliament Photo Quest",
    details: "Complete a public-landmark photo quest and learn about Barbados civic history. Cover: Wikimedia Commons, public domain.",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Parliament%20of%20Barbados%2C%20east%20wing-2.jpg",
    prize: "250 Isle points and a civic explorer badge",
    tasks: [
      { id: "civic-checkin", title: "Check in at the civic landmark", description: "Visit the marked public location and confirm your arrival.", points_assigned: 50, gps_latitude: latitude, gps_longitude: longitude },
      { id: "civic-photo", title: "Photograph the landmark", description: "Take a photo from a safe public area without obstructing access.", points_assigned: 75, gps_latitude: latitude, gps_longitude: longitude },
      { id: "civic-learning", title: "Complete the civic-history prompt", description: "Record one thing you learned about Barbados government or architecture.", points_assigned: 75, gps_latitude: latitude, gps_longitude: longitude },
    ],
  },
];

const client = await pool.connect();
try {
  await client.query("begin");
  await client.query("alter table tourism_entities.entity_challenges alter column status set default 'Live'");
  await client.query("alter table tourism_entities.entity_challenges drop constraint if exists entity_challenges_traveler_type_check");
  await client.query("alter table tourism_entities.entity_challenges add constraint entity_challenges_traveler_type_check check (traveler_type in ('tourist','local','for all'))");
  await client.query(
    `update tourism_entities.entity_challenges
        set status = 'Live',
            traveler_type = 'for all',
            competitor_type = 'for all',
            gps_latitude = $2,
            gps_longitude = $3,
            image = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Speightstown%20007.jpg'
      where id = $1`,
    ["48e55a78-02da-449d-93e3-e943c1cee9bc", latitude, longitude]
  );

  const inserted = [];
  for (const definition of challengeDefinitions) {
    const id = crypto.randomUUID();
    const qrPayload = `https://isleai.net/challenge/${id}`;
    const tasks = definition.tasks.map((task) => ({
      ...task,
      qr_payload: `${qrPayload}?task=${encodeURIComponent(task.id)}`,
    }));
    const result = await client.query(
      `insert into tourism_entities.entity_challenges
        (id,title,status,country,details,image,prize,start_date,end_date,competitor_type,traveler_type,tasks,prize_collection_instructions,qr_payload,gps_latitude,gps_longitude)
       select $1,$2,'Live','Barbados',$3,$4,$5,now(),now() + interval '45 days','for all','for all',$6::jsonb,$7,$8,$9,$10
       where not exists (
         select 1 from tourism_entities.entity_challenges where lower(title) = lower($2)
       )
       returning id,title,status,country,traveler_type,competitor_type`,
      [id, definition.title, definition.details, definition.image, definition.prize, JSON.stringify(tasks), "Badges and points are credited in IsleAI after task verification.", qrPayload, latitude, longitude]
    );
    if (result.rows[0]) inserted.push(result.rows[0]);
  }

  await client.query("commit");
  console.log(JSON.stringify({ inserted }));
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}
