import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";

import { person } from "../src/lib/schema.ts";
import { inboxSchema } from "../src/lib/inbox.ts";
import { message, outbound } from "../src/lib/messages.ts";
import { campusGroup, groupMessage, groupPost } from "../src/lib/groups.ts";
import { batchSchema, swipeSchema } from "../src/lib/discovery.ts";

// Match the JSON representation received by clients, including timestamp strings.
const wire = (rows) => JSON.parse(JSON.stringify(rows));
const db = new PGlite();
const run = async (sql, params = []) => (await db.query(sql, params)).rows;
const uid = () => randomUUID();
const [a, b, c, round] = [uid(), uid(), uid(), uid()];
const as = (id) => run("select set_config('app.id',$1,false)", [id]);
try {
  await db.exec(await readFile("scripts/fixtures/schema.sql", "utf8"));
  const directory = "supabase/migrations";
  for (const file of (await readdir(directory))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await db.exec(await readFile(directory + "/" + file, "utf8"));
  }
  const staging = process.argv.includes("--staging");
  if (staging) {
    for (const file of (await readdir("supabase/staging"))
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      await db.exec(await readFile("supabase/staging/" + file, "utf8"));
    }
  }
  const publicFunctions = await run(`
    select p.proname,
      has_function_privilege('anon',p.oid,'execute') as guest,
      has_function_privilege('authenticated',p.oid,'execute') as member,
      coalesce(p.proconfig @> array['search_path=""'],false) as restricted,
      position('auth.uid()' in p.prosrc)>0 as checks_caller
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef order by p.proname
  `);
  const memberFunctions = [
    "acknowledge",
    "close_room",
    "deactivate_my_account",
    "deck",
    "inbox",
    ...(staging ? ["my_blocks"] : []),
    "operator_status",
    "reactivate_my_account",
    "respond_to_chat_request",
    "send_message",
    "swipe",
    ...(staging ? ["unblock_student"] : []),
  ];
  assert.deepEqual(
    publicFunctions.filter((f) => f.member).map((f) => f.proname),
    memberFunctions,
  );
  for (const fn of publicFunctions) {
    assert.equal(fn.guest, false, fn.proname);
    assert.ok(fn.restricted, fn.proname + " needs a fixed empty search path");
    if (fn.member)
      assert.ok(fn.checks_caller, fn.proname + " needs a caller check");
  }
  const restrictedTables = await run(`
    select c.relname,c.relrowsecurity,
      has_table_privilege('anon',c.oid,'select,insert,update,delete') or
      has_table_privilege('authenticated',c.oid,'select,insert,update,delete') as exposed
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relkind='r'
  `);
  assert.ok(restrictedTables.length >= 4);
  for (const table of restrictedTables) {
    assert.ok(table.relrowsecurity, table.relname);
    assert.equal(table.exposed, false, table.relname);
  }
  console.log("RPC allowlist, search paths and private table grants passed.");
  const command = async (op, args) =>
    (
      await run("select public.recovery_command($1,$2::jsonb) as value", [
        op,
        JSON.stringify(args),
      ])
    )[0].value;
  for (const role of ["anon", "authenticated"]) {
    await run("set role " + role);
    await assert.rejects(command("list", {}), /permission denied/);
    await assert.rejects(
      run("select * from private.recoveries"),
      /permission denied/,
    );
    await run("reset role");
  }
  const admin = { actor: uid(), factor: uid() };
  await run("insert into auth.users values($1,'operator@chitkara.edu.in')", [
    admin.actor,
  ]);
  const actor = admin.actor;
  const operatorStatus = async () =>
    (await run("select operator_status() as state"))[0].state;
  const ticket = uid();
  await as(actor);
  await run("insert into private.recovery_admins(user_id) values($1)", [actor]);
  assert.equal(await operatorStatus(), "initial");
  await assert.rejects(
    run("update profiles set name='Operator' where id=$1", [actor]),
    /private/,
  );
  await assert.rejects(
    run("update private.recovery_admins set factor_id=$1", [admin.factor]),
    /authenticator/,
  );
  await run("update auth.users set encrypted_password='rotated' where id=$1", [
    actor,
  ]);
  assert.equal(await operatorStatus(), "unassigned");
  await assert.rejects(
    run("update private.recovery_admins set factor_id=$1", [admin.factor]),
    /authenticator/,
  );
  await run("insert into auth.mfa_factors values($1,$2,'totp','verified')", [
    admin.factor,
    actor,
  ]);
  await run("update private.recovery_admins set factor_id=$1", [admin.factor]);
  assert.equal(await operatorStatus(), "locked");
  await run("insert into auth.sessions(id,user_id) values($1,$2)", [
    ticket,
    actor,
  ]);
  await run(
    "select set_config('app.session',$1,false),set_config('app.aal','aal2',false)",
    [ticket],
  );
  assert.equal(await operatorStatus(), "authorized");
  await run("update private.recovery_admins set factor_id=null");
  assert.equal(await operatorStatus(), "unassigned");
  assert.equal(await command("list", admin), false);
  assert.equal(await command("list", { actor }), false);
  await run("update private.recovery_admins set factor_id=$1", [admin.factor]);
  await run(
    "select set_config('app.session','',false),set_config('app.aal','',false)",
  );
  console.log(
    "Dedicated operator, password rotation, MFA, isolation and revocation passed.",
  );
  const hash = "a".repeat(64),
    session = "b".repeat(64);
  await run("set role service_role");
  assert.equal(await command("list", { actor: a }), false);
  assert.equal(await command("list", { ...admin, factor: uid() }), false);
  assert.equal(await command("factor", { actor: admin.actor }), admin.factor);
  for (const [i, scenario] of [
    "success",
    "lock",
    "expire",
    "revoke",
    "reject",
    "change",
  ].entries()) {
    const subject = uid();
    const input = {
      email: "student" + i + "@chitkara.edu.in",
      source: "local",
    };
    await run("reset role");
    await run("insert into auth.users values($1,$2)", [subject, input.email]);
    await run("set role service_role");
    for (let attempt = 0; attempt < 4; attempt++)
      assert.equal(await command("request", input), attempt < 3);
    const rows = await command("list", { ...admin, search: input.email });
    assert.equal(rows.length, 1);
    const params = { ...admin, id: rows[0].id };
    assert.equal(await command("issue", { ...params, hash }), false);
    if (scenario === "reject") {
      assert.equal(await command("reject", params), true);
      assert.equal(await command("approve", params), false);
      continue;
    }
    assert.equal(await command("approve", params), true);
    assert.equal(await command("issue", { ...params, hash }), input.email);
    assert.equal(await command("issue", { ...params, hash }), false);
    const redeem = () => command("redeem", { ...input, hash, session });
    assert.equal(await redeem(), false);
    assert.equal(await command("sent", params), true);
    assert.ok(!JSON.stringify(await command("list", admin)).includes(hash));
    if (scenario === "expire" || scenario === "change") {
      await run("reset role");
      if (scenario === "expire")
        await run(
          "update private.recoveries set expires_at=now() where id=$1",
          [params.id],
        );
      else
        await run(
          "update auth.users set encrypted_password='changed' where id=$1",
          [subject],
        );
      await run("set role service_role");
    }
    if (scenario === "lock")
      for (let j = 0; j < 5; j++)
        assert.equal(
          await command("redeem", { ...input, hash: session, session }),
          false,
        );
    if (scenario === "revoke")
      assert.equal(await command("revoke", params), true);
    assert.equal(await redeem(), scenario === "success");
    assert.equal(await redeem(), false);
    if (scenario === "success") {
      assert.equal(await command("valid", { hash: session }), true);
      assert.equal(await command("consume", { hash: session }), subject);
      assert.equal(await command("consume", { hash: session }), false);
    }
    await run("reset role");
    await run("delete from auth.users where id=$1", [subject]);
    await run("set role service_role");
  }
  await run("reset role");
  await run(
    "delete from auth.users where id=$1 or email='student4@chitkara.edu.in'",
    [admin.actor],
  );
  console.log(
    "Recovery roles, transitions, rate limits, expiry, revocation and replay passed.",
  );
  await assert.rejects(
    run("insert into auth.users values($1,'bad@example.com')", [uid()]),
    /chitkara/,
  );
  await run("insert into auth.users values($1,'demo@chitkara.edu.in')", [a]);
  assert.deepEqual(
    await run(
      "select email, name, onboarding_complete from profiles where id=$1",
      [a],
    ),
    [{ email: "demo@chitkara.edu.in", name: null, onboarding_complete: false }],
  );
  await assert.rejects(
    run(
      "update auth.users set email='demo@chitkara.edu.in.example' where id=$1",
      [a],
    ),
    /chitkara/,
  );
  await run("update auth.users set email='New@CHITKARA.EDU.IN' where id=$1", [
    a,
  ]);
  assert.equal(
    (await run("select email from profiles where id=$1", [a]))[0].email,
    "New@CHITKARA.EDU.IN",
  );
  await run("set role service_role");
  await run(
    "update profiles set name='Test',age=18,hobbies=array['Coding'],course='BCA',avatar=$2 where id=$1",
    [a, a + "/" + uid() + ".jpg"],
  );
  await run("reset role");
  await run("delete from auth.users where id=$1", [a]);
  for (const id of [a, b, c]) {
    await run("insert into auth.users values($1,$2)", [
      id,
      id + "@chitkara.edu.in",
    ]);
    const path = id + "/" + uid() + ".jpg";
    await as(id);
    await run("set role authenticated");
    assert.deepEqual(await run("select * from deck($1,'{}')", [round]), []);
    await assert.rejects(
      run("insert into campus_groups(name) values ('Early')"),
      /row-level security/,
    );
    await assert.rejects(
      run("insert into storage.objects values('avatars',$1)", [
        uid() + "/" + uid() + ".jpg",
      ]),
      /row-level security/,
    );
    await assert.rejects(
      run("select save_profile('Test',20,array['Coding'],'MBA',$1)", [path]),
      /row-level security/,
    );
    await run(
      "insert into storage.objects(bucket_id,name,owner_id) values('avatars',$1,$2)",
      [path, id],
    );
    await assert.rejects(
      run("select save_profile('Test',15,array['Coding'],'MBA',$1)", [path]),
      /check constraint/,
    );
    await assert.rejects(
      run("select save_profile('Test',20,array[]::text[],'MBA',$1)", [path]),
      /check constraint/,
    );
    await run("select save_profile('Testing',20,array['Coding'],'BCA',$1)", [
      path,
    ]);
    assert.deepEqual(await run("select id,onboarding_complete from profiles"), [
      { id, onboarding_complete: true },
    ]);
    await assert.rejects(
      run("update profiles set email='fake@chitkara.edu.in'"),
      /permission denied/,
    );
    assert.deepEqual(
      await run("update profiles set age=22 where id<>$1 returning id", [id]),
      [],
    );
    await run("reset role");
  }
  const pending = uid();
  await run("insert into auth.users values($1,'pending@chitkara.edu.in')", [
    pending,
  ]);
  await run("set role authenticated");
  await as(a);
  const groupList = async () =>
    campusGroup.array().parse(wire(await run("select * from group_directory")));
  const [{ id: group }] = await run(
    "insert into campus_groups(name,description) values ('Sketch Club','Draw together') returning id",
  );
  const join = () =>
    run("insert into group_members(group_id) values ($1)", [group]);
  await as(pending);
  await assert.rejects(join(), /row-level security/);
  assert.deepEqual(await groupList(), []);
  await as(a);
  const postToGroup = () =>
    run(
      "insert into group_messages(id,group_id,body) values($1,$2,'Hi group') returning *",
      [uid(), group],
    );
  const groupHistory = () =>
    run("select * from group_messages where group_id=$1", [group]);
  assert.equal((await postToGroup())[0].sender, a);
  const details = () =>
    run(
      "select name,description,member_count from group_directory where id=$1 and joined_at is not null",
      [group],
    );
  assert.equal((await groupList())[0].member_count, 1);
  assert.ok((await groupList())[0].joined_at);
  await assert.rejects(
    run("insert into campus_groups(name) values ('sketch club')"),
    /unique/,
  );
  await assert.rejects(
    run("insert into campus_groups(name) values ('   ')"),
    /check constraint/,
  );
  await as(b);
  assert.equal((await groupList())[0].joined_at, null);
  assert.deepEqual(await details(), []);
  assert.deepEqual(await groupHistory(), []);
  await assert.rejects(postToGroup(), /row-level security/);
  await assert.rejects(
    run("insert into group_members(group_id,user_id) values ($1,$2)", [
      group,
      c,
    ]),
    /permission denied/,
  );
  await join();
  await assert.rejects(join(), /unique/);
  const [post] = groupMessage.array().parse(wire(await groupHistory()));
  assert.equal(post.sender, a);
  assert.equal(groupPost.parse(post).group_id, group);
  assert.throws(() => groupPost.parse({ ...post, body: " " }));
  assert.equal((await postToGroup())[0].sender, b);
  assert.deepEqual(await details(), [
    { name: "Sketch Club", description: "Draw together", member_count: 2 },
  ]);
  assert.equal((await run("select * from group_members")).length, 1);
  await assert.rejects(
    run("update campus_groups set member_count=10"),
    /permission denied/,
  );
  await as(c);
  await run("insert into campus_groups(name) values ('Runners')");
  const directoryRows = await groupList();
  assert.deepEqual(
    directoryRows.filter((g) => g.joined_at).map((g) => g.name),
    ["Runners"],
  );
  assert.deepEqual(
    directoryRows.filter((g) => !g.joined_at).map((g) => g.name),
    ["Sketch Club"],
  );
  await join();
  assert.equal((await details())[0].member_count, 3);
  await postToGroup();
  await run("set role anon");
  await assert.rejects(groupList(), /permission denied/);
  await assert.rejects(groupHistory(), /permission denied/);
  await run("set role authenticated");
  await as(a);
  const deck = async (r = round) =>
    (await run("select id from deck($1,'{}')", [r])).map((p) => p.id);
  const swipe = async (id, direction) =>
    (await run("select swipe($1,$2,$3) x", [id, direction, round]))[0].x;
  const pause = (id, value) =>
    run(
      "update profiles set discovery_paused=$2 where id=$1 returning discovery_paused",
      [id, value],
    );
  if (staging) {
    assert.deepEqual(await pause(b, true), []);
    assert.deepEqual(await pause(a, true), [{ discovery_paused: true }]);
    assert.deepEqual(await deck(), []);
    await assert.rejects(swipe(b, "right"), /unavailable/);
    await as(b);
    assert.deepEqual(await deck(), [c]);
    await assert.rejects(swipe(a, "right"), /unavailable/);
    await assert.rejects(swipe(a, "left"), /unavailable/);
    await as(a);
    await pause(a, false);
  }
  const batch = { p_round: round, p_queued: [] };
  batchSchema.parse(batch);
  assert.throws(() =>
    batchSchema.parse({ ...batch, p_queued: Array(21).fill(a) }),
  );
  assert.throws(() =>
    swipeSchema.parse({ p_target: b, p_round: round, p_direction: "up" }),
  );
  const people = await run("select * from deck($1,'{}')", [round]);
  assert.deepEqual(
    person
      .array()
      .parse(people)
      .map((p) => p.id)
      .sort(),
    [b, c].sort(),
  );
  assert.ok(
    (await run("select * from deck($1,'{}')", [round])).every(
      (p) => !("email" in p),
    ),
  );
  await assert.rejects(swipe(pending, "right"), /unavailable/);
  await swipe(c, "left");
  const { room } = await swipe(b, "right");
  assert.deepEqual(await deck(), []);
  assert.deepEqual(await deck(uid()), [c]);
  const inbox = async () => {
    const rows = wire(await run("select * from inbox()"));
    for (const row of rows) assert.ok(!("email" in row.person));
    return inboxSchema.parse(rows);
  };
  assert.equal((await inbox())[0].person.id, b);
  assert.deepEqual(await run("select id from profiles where id=$1", [b]), []);
  const respond = async (targetRoom, accept) =>
    (
      await run("select respond_to_chat_request($1,$2) as applied", [
        targetRoom,
        accept,
      ])
    )[0].applied;
  assert.equal((await inbox())[0].request_status, "pending");
  assert.equal(await respond(room, true), false);
  await as(b);
  assert.equal((await inbox())[0].person.id, a);
  assert.equal((await inbox())[0].request_status, "pending");
  await swipe(a, "right");
  assert.equal((await inbox())[0].request_status, "pending");
  const send = (id = uid()) =>
    run("select * from send_message($1,$2,'hey',null)", [room, id]);
  await assert.rejects(send(), /unavailable/);
  await as(a);
  await assert.rejects(send(), /unavailable/);
  const blockedImage = room + "/" + a + "/" + uid() + ".jpg";
  await assert.rejects(
    run(
      "insert into storage.objects(bucket_id,name) values('chat-images',$1)",
      [blockedImage],
    ),
    /row-level security/,
  );
  await as(c);
  assert.equal((await inbox()).length, 0);
  assert.equal(await respond(room, true), false);
  await as(b);
  assert.equal(await respond(room, true), true);
  assert.equal(await respond(room, false), false);
  assert.equal((await inbox())[0].request_status, "accepted");
  await as(a);
  assert.equal((await inbox())[0].request_status, "accepted");
  if (staging) {
    await pause(a, true);
    assert.equal((await inbox())[0].request_status, "accepted");
  }
  const key = uid();
  const input = { room, id: key, body: "hey" };
  assert.throws(() => outbound.parse({ ...input, body: " " }));
  const file = new File(["sample"], "sample.jpg", { type: "image/jpeg" });
  assert.throws(() => outbound.parse({ ...input, file }));
  const [sent] = message
    .array()
    .parse(wire(await send(outbound.parse(input).id)));
  assert.equal(sent.body, input.body);
  if (staging) {
    await pause(a, false);
    console.log(
      "Discovery pause, owner-only updates, stale swipe denial and ongoing chat passed.",
    );
  }
  assert.equal(sent.conversation_id, room);
  assert.equal(message.parse(wire((await send(key))[0])).id, sent.id);
  await assert.rejects(
    run("insert into messages default values"),
    /permission denied/,
  );
  await as(c);
  assert.equal((await run("select * from messages")).length, 0);
  await assert.rejects(send(), /unavailable/);
  await as(b);
  assert.equal(Number((await inbox())[0].unread), 1);
  await run("select acknowledge($1)", [room]);
  assert.equal(Number((await inbox())[0].unread), 0);
  await send();
  await as(a);
  await send();
  await as(b);
  await swipe(a, "right");
  assert.equal((await inbox())[0].request_status, "accepted");
  const imageId = uid();
  const path = room + "/" + b + "/" + imageId + ".jpg";
  const objects = () =>
    run("select name from storage.objects where bucket_id='chat-images'");
  const upload = () =>
    run(
      "insert into storage.objects(bucket_id,name,owner_id) values('chat-images',$1,$2)",
      [path, b],
    );
  await as(c);
  await assert.rejects(upload(), /row-level security/);
  await as(b);
  await upload();
  const [photo] = await run("select * from send_message($1,$2,null,$3)", [
    room,
    imageId,
    path,
  ]);
  assert.equal(message.parse(wire(photo)).image, path);
  console.log("Discovery, inbox, message and group contracts passed.");
  await as(c);
  assert.equal((await objects()).length, 0);
  await as(a);
  assert.equal((await objects())[0].name, path);
  await as(b);
  for (let n = 0; n < 10; n++) await send();
  await assert.rejects(send(), /Slow down/);
  await run("select close_room($1,false)", [room]);
  assert.equal((await objects()).length, 0);
  await assert.rejects(send(), /unavailable/);
  await as(a);
  assert.equal((await inbox()).length, 0);
  const second = await swipe(c, "right");
  await as(c);
  assert.equal(await respond(second.room, false), true);
  assert.equal((await inbox()).length, 0);
  await as(a);
  assert.equal((await inbox())[0].request_status, "declined");
  await assert.rejects(
    run("select send_message($1,$2,'hey',null)", [second.room, uid()]),
    /unavailable/,
  );
  await as(b);
  const third = await swipe(c, "right");
  await as(c);
  assert.equal(await respond(third.room, true), true);
  await run("select close_room($1,true)", [third.room]);
  assert.ok(!(await groupHistory()).some((message) => message.sender === b));
  assert(!(await deck()).includes(b));
  await assert.rejects(swipe(b, "right"), /unavailable/);
  await run("reset role");
  const oldSession = uid();
  const newSession = uid();
  await run(
    "insert into auth.sessions(id,user_id,created_at) values ($1,$2,now() - interval '1 hour')",
    [oldSession, b],
  );
  await run("set role authenticated");
  await as(b);
  await run("select set_config('app.session',$1,false)", [oldSession]);
  await run("select deactivate_my_account()");
  assert.equal(
    (await run("select deactivated_at from profiles where id=$1", [b]))[0]
      .deactivated_at !== null,
    true,
  );
  assert.deepEqual(await groupHistory(), []);
  await assert.rejects(postToGroup(), /row-level security/);
  // Old session created before deactivation cannot reactivate.
  await run("select reactivate_my_account()");
  assert.equal(
    (await run("select deactivated_at from profiles where id=$1", [b]))[0]
      .deactivated_at !== null,
    true,
  );
  if (staging) {
    await as(c);
    assert.deepEqual(await run("select * from my_blocks()"), [
      { user_id: b, display_name: null },
    ]);
  }
  // Deactivated user is hidden from deck.
  await as(a);
  assert.equal((await deck(uid())).includes(b), false);
  // Fresh session created after deactivation can reactivate.
  await run("reset role");
  await run(
    "insert into auth.sessions(id,user_id,created_at) values ($1,$2,now() + interval '1 minute')",
    [newSession, b],
  );
  await run("set role authenticated");
  await as(b);
  await run("select set_config('app.session',$1,false)", [newSession]);
  await run("select reactivate_my_account()");
  assert.equal(
    (await run("select deactivated_at from profiles where id=$1", [b]))[0]
      .deactivated_at,
    null,
  );
  await run("reset role");
  if (staging) {
    await run("set role authenticated");
    const list = () => run("select * from my_blocks()");
    const unblock = async (id) =>
      (await run("select unblock_student($1) ok", [id]))[0].ok;
    await as(b);
    assert.deepEqual(await list(), []);
    assert.equal(await unblock(c), false);
    await as(a);
    assert.equal(await unblock(b), false);
    await as(c);
    assert.deepEqual(await list(), [{ user_id: b, display_name: "Testing" }]);
    assert.equal(await unblock(b), true);
    assert.equal(await unblock(b), false);
    assert.deepEqual(await list(), []);
    assert.ok(!(await inbox()).some((item) => item.room === third.room));
    await assert.rejects(
      run("select send_message($1,$2,'closed',null)", [third.room, uid()]),
      /unavailable/,
    );
    assert.ok((await groupHistory()).some((row) => row.sender === b));
    await run("reset role");
    console.log(
      "Private block list, owner-only unblock and closed-room protection passed.",
    );
  }
  await run("set role service_role");
  const owned = await run("select bucket_id,name from account_storage($1)", [
    b,
  ]);
  assert.deepEqual(
    owned.map((row) => row.bucket_id),
    ["avatars", "chat-images"],
  );
  await run("reset role");
  console.log(
    "Account deactivation, reactivation, hiding and storage lookup passed.",
  );
  console.log(
    "Group directory, automatic membership, duplicate joins, details and counts passed.",
  );
  console.log(
    "Campus restriction, RLS, deck, requests, receipts, image policies, send limits, matches and closures passed.",
  );
} catch (error) {
  console.error(error.message, error.detail, error.where, error.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
