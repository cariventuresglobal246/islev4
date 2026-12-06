// Caller owns the transaction. A repeated scan returns the saved pass without
// replacing a completed status or awarding the same task twice.
export async function saveChallengeFirstPass(client, {
  challengeId, taskId, userId, lat, lng, completesOnQrScan, taskPoints, taskTitle,
}) {
  const result = await client.query(
    "insert into tourism_entities.challenge_passes " +
    "(challenge_id,task_id,user_id,first_pass_at,first_pass_gps_lat,first_pass_gps_lng,second_pass_at,second_pass_approver_name,status) " +
    "values($1,$2,$3,now(),$4,$5,$6,$7,$8) " +
    "on conflict (challenge_id,user_id,task_id) do update set " +
    "first_pass_at=excluded.first_pass_at,first_pass_gps_lat=excluded.first_pass_gps_lat," +
    "first_pass_gps_lng=excluded.first_pass_gps_lng,second_pass_at=excluded.second_pass_at," +
    "second_pass_approver_name=excluded.second_pass_approver_name,status=excluded.status " +
    "where challenge_passes.first_pass_at is null and challenge_passes.status not in ('completed','used') returning *",
    [challengeId, taskId, userId, lat, lng,
      completesOnQrScan ? new Date() : null, completesOnQrScan ? "QR scan" : null,
      completesOnQrScan ? "completed" : "1st_pass_complete"]
  );
  const firstPassWasNew = result.rows.length > 0;
  const pass = result.rows[0] || (await client.query(
    "select * from tourism_entities.challenge_passes where challenge_id=$1 and user_id=$2 and task_id=$3",
    [challengeId, userId, taskId]
  )).rows[0];
  if (!pass) throw new Error("Challenge pass could not be loaded.");
  if (firstPassWasNew && taskPoints > 0) {
    await client.query(
      "insert into tourism_entities.points_ledger (user_id,challenge_id,task_id,points_awarded,reason) " +
      "values($1,$2,$3,$4,$5) on conflict do nothing",
      [userId, challengeId, taskId, taskPoints,
        `Completed 1st pass (Location Reached): ${taskTitle || taskId}`]
    );
  }
  return { pass, alreadyRecorded: !firstPassWasNew };
}
