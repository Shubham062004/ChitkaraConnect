import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import ts from "typescript";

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
  assert.deepEqual(
    await run(
      `select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity`,
    ),
    [],
  );
  assert.deepEqual(
    await run(
      `select t.relname from pg_constraint c join pg_class t on t.oid=c.conrelid where c.contype='f' and t.relnamespace in ('public'::regnamespace,'private'::regnamespace) and not exists(select from pg_index i where i.indrelid=t.oid and i.indkey[0]=c.conkey[1] and i.indpred is null)`,
    ),
    [],
  );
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
    "decide_case",
    "deck",
    "explore",
    "export_records",
    "group_action",
    "group_picture",
    "group_post_action",
    "group_roster",
    "inbox",
    "manage_site",
    "message_action",
    "my_blocks",
    "open_snap",
    "publish_story",
    "reactivate_my_account",
    "respond_to_chat_request",
    "retract_swipe",
    "save_push_device",
    "send_attachment",
    "send_message",
    "send_reply",
    "send_snap",
    "story_action",
    "submit_case",
    "swipe",
    "unblock_student",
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
  // Compare the generated client API to the permitted procedures, independent of formatting.
  const typeFile = "src/lib/database.types.ts";
  const source = ts.createSourceFile(
    typeFile,
    await readFile(typeFile, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const database = source.statements.find(
    (node) => ts.isTypeAliasDeclaration(node) && node.name.text === "Database",
  );
  const field = (type, name) =>
    type.members.find((member) => member.name.text === name).type;
  const procedures = field(field(database.type, "public"), "Functions");
  assert.deepEqual(
    procedures.members.map((member) => member.name.text).sort(),
    [...memberFunctions, "save_profile", "save_student_profile"].sort(),
  );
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
  const adminId = uid();
  await run("insert into auth.users values($1,'staff@chitkara.edu.in')", [
    adminId,
  ]);
  const dashboard = () => run("select id from admin_dashboard");
  await as(adminId);
  await run("set role authenticated");
  assert.deepEqual(await dashboard(), []);
  await assert.rejects(
    run("update profiles set is_admin=true where id=$1", [adminId]),
    /permission denied/,
  );
  await run("reset role");
  await run("update profiles set is_admin=true where id=$1", [adminId]);
  await run("set role authenticated");
  assert.deepEqual(await dashboard(), [{ id: adminId }]);
  {
    const admin = async (action, value = null) =>
      (await run("select manage_site($1,null,$2) result", [action, value]))[0]
        .result;
    assert.equal((await admin("summary")).scope, "owner");
    await admin("maintenance", "true");
    assert.equal((await admin("summary")).settings.maintenance, true);
    await admin("maintenance", "false");
    assert.equal((await admin("audit")).length, 2);
    await run("reset role");
    await run("update profiles set admin_scope='moderator' where id=$1", [
      adminId,
    ]);
    await run("set role authenticated");
    await assert.rejects(admin("ban"), /Owner required/);
    await assert.rejects(admin("students"), /Owner required/);
    await as(a);
    await assert.rejects(admin("summary"), /Forbidden/);
  }

  await as(a);
  assert.deepEqual(await dashboard(), []);
  await run("set role anon");
  await assert.rejects(dashboard(), /permission denied/);
  await run("reset role");
  await run("update profiles set is_admin=false where id=$1", [adminId]);
  await as(adminId);
  await run("set role authenticated");
  assert.deepEqual(await dashboard(), []);
  await run("reset role");
  console.log(
    "Profile admin grants, self-promotion denial and revocation passed.",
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
  {
    const action = (v) =>
      run("select * from group_post_action($1,$2)", [post.id, v]);
    await assert.rejects(action("pin"), /Forbidden/);
    await assert.rejects(
      run(
        "insert into group_messages(id,group_id,body,announcement) values($1,$2,'Test',true)",
        [uid(), group],
      ),
      /Forbidden/,
    );
    assert.equal((await action("👍"))[0].reactions[b], "👍");
    await as(a);
    assert.equal((await action("pin"))[0].pinned, true);
    await as(b);
  }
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
  {
    const [locked] = await run(
      "insert into campus_groups(name,approval_required,capacity) values ('Study',true,2) returning id",
    );
    const act = async (action, target = null) =>
      (
        await run("select group_action($1,$2,$3) result", [
          locked.id,
          action,
          target,
        ])
      )[0].result;
    const roster = () => run("select * from group_roster($1)", [locked.id]);
    await as(b);
    await assert.rejects(
      run("insert into group_members(group_id) values($1)", [locked.id]),
      /Request required/,
    );
    assert.equal(await act("join"), "requested");
    assert.deepEqual(await roster(), []);
    await assert.rejects(act("approve", b), /Forbidden/);
    await as(a);
    await act("approve", b);
    assert.equal((await roster()).length, 2);
    await as(c);
    await act("join");
    await as(a);
    await assert.rejects(act("approve", c), /full/);
    await act("moderator", b);
    await act("transfer", b);
    await as(b);
    await act("ban", a);
    await as(a);
    await assert.rejects(act("join"), /Unavailable/);
    await as(b);
    await act("unban", a);
    await act("approve", c);
    await as(c);
    await act("leave");
    await as(b);
    await act("delete");
    await as(a);
  }
  {
    const path = "groups/" + group + "/" + a + "/" + uid() + ".jpg";
    const picture = () =>
      run("select group_picture($1,false,$2) ok", [group, path]);
    await as(b);
    assert.deepEqual(await picture(), [{ ok: false }]);
    await as(a);
    await run(
      "insert into storage.objects(bucket_id,name,owner_id) values('chat-images',$1,$2)",
      [path, a],
    );
    assert.deepEqual(await picture(), [{ ok: true }]);
    await as(b);
    assert.deepEqual(
      await run("select name from storage.objects where name=$1", [path]),
      [{ name: path }],
    );
    await assert.rejects(
      run(
        "insert into group_messages(id,group_id,body,media) values($1,$2,'photo',$3)",
        [uid(), group, path],
      ),
      /Invalid media/,
    );
    await as(a);
  }
  {
    const register = async (url) =>
      (
        await run("select save_push_device($1,true) ok", [
          JSON.stringify({ endpoint: url }),
        ])
      )[0].ok;
    assert.equal(await register("https://example.com/no"), false);
    assert.equal(
      await register("https://fcm.googleapis.com/fcm/send/mock"),
      true,
    );
    await assert.rejects(
      run("select * from private.push_devices"),
      /permission denied/,
    );
    await assert.rejects(
      run("select claim_push($1)", [uid()]),
      /permission denied/,
    );
    await as(b);
    assert.equal(
      await register("https://fcm.googleapis.com/fcm/send/mock"),
      false,
    );
    await as(a);
  }
  const deck = async (r = round) =>
    (await run("select id from deck($1,'{}')", [r])).map((p) => p.id);
  const swipe = async (id, direction) =>
    (await run("select swipe($1,$2,$3) x", [id, direction, round]))[0].x;
  const pause = (id, value) =>
    run(
      "update profiles set discovery_paused=$2 where id=$1 returning discovery_paused",
      [id, value],
    );
  {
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
  {
    await as(b);
    await run(
      "update profiles set campus='Punjab',bio='Hello',affiliation='Student',graduation_year=2029,instagram='sample' where id=$1",
      [b],
    );
    await assert.rejects(
      run("update profiles set linkedin='https://other.test' where id=$1", [b]),
      /constraint/,
    );
    await as(a);
    const explore = async (campus) =>
      run("select * from explore($1,'{}',$2,null,null,16,60)", [round, campus]);
    const [row] = await explore("Punjab");
    assert.equal(row.explore.id, b);
    assert.equal(row.explore.bio, "Hello");
    assert.equal(row.explore.email, undefined);
    assert.deepEqual(await explore("Himachal Pradesh"), []);

    await as(b);
    await pause(b, true);
    await as(a);
    assert.deepEqual(await explore("Punjab"), []);
    await as(b);
    await pause(b, false);
    await as(a);
  }
  const batch = { p_round: round, p_queued: [] };
  batchSchema.parse(batch);
  assert.throws(() => batchSchema.parse({ ...batch, p_min: 26, p_max: 20 }));
  assert.throws(() => batchSchema.parse({ ...batch, p_min: 15 }));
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
  const withdraw = async (target, room = null) =>
    (await run("select retract_swipe($1,$2,$3) ok", [target, round, room]))[0]
      .ok;
  assert.equal(await withdraw(c), true);
  assert.ok((await deck()).includes(c));
  await swipe(c, "left");
  const pendingRoom = (await swipe(b, "right")).room;
  await as(b);
  assert.equal(await withdraw(a, pendingRoom), false);
  await as(a);
  assert.equal(await withdraw(b, pendingRoom), true);
  assert.deepEqual(await run("select * from inbox()"), []);
  await assert.rejects(swipe(b, "right"), /wait/);
  await run("reset role");
  await run(
    "update swipes set last_request_at=now()-interval '2 minutes' where swiper_id=$1 and target_id=$2",
    [a, b],
  );
  await run("set role authenticated");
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
  {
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
  {
    await as(b);
    const [notice] = await run(
      "select id,link from notifications where category='message' and actor=$1",
      [a],
    );
    assert.equal(notice.link, "/chats/" + room);
    await run("insert into notification_settings(message) values(false)");
    await as(c);
    assert.deepEqual(
      await run("update notifications set seen=true where id=$1 returning id", [
        notice.id,
      ]),
      [],
    );
    await as(b);
    assert.deepEqual(
      await run("update notifications set seen=true where id=$1 returning id", [
        notice.id,
      ]),
      [{ id: notice.id }],
    );
    await run("update notification_settings set message=true");
    await as(a);
  }
  {
    const records = (section, after = null) =>
      run("select * from export_records($1,$2)", [section, after]);
    const [own] = await records("messages");
    assert.equal(own.record_data.text, input.body);
    assert.deepEqual(await records("messages", own.cursor_id), []);
    assert.equal((await records("profile"))[0].record_data.id, a);
    for (const section of [
      "memberships",
      "group_posts",
      "blocks",
      "swipes",
      "submissions",
    ])
      await records(section);
    await assert.rejects(records("auth"), /Unknown section/);
    await as(b);
    assert.deepEqual(await records("messages"), []);
    await as(a);
  }
  {
    const report = async (kind, target) =>
      (await run("select submit_case($1,$2,'Testing') id", [kind, target]))[0]
        .id;
    const decide = async (id, action) =>
      (await run("select decide_case($1,$2) ok", [id, action]))[0].ok;
    await assert.rejects(
      run("update profiles set age=17 where id=$1", [a]),
      /age group/,
    );
    await as(c);
    await assert.rejects(report("message", sent.id), /Unavailable/);
    await as(b);
    const ticket = await report("message", sent.id);
    await assert.rejects(report("message", sent.id), /duplicate/);
    assert.deepEqual(await run("select * from safety_cases"), []);
    await assert.rejects(decide(ticket, "ban"), /Forbidden/);
    await run("reset role");
    await run("update profiles set is_admin=true where id=$1", [adminId]);
    await run("set role authenticated");
    await as(adminId);
    assert.deepEqual(await run("select evidence from safety_cases"), [
      { evidence: input.body },
    ]);
    assert.equal(await decide(ticket, "suspend"), true);
    assert.equal(await decide(ticket, "ban"), false);
    await as(a);
    assert.deepEqual(await inbox(), []);
    await assert.rejects(send(), /unavailable/);
    await assert.rejects(
      run("update profiles set restricted_until=null where id=$1", [a]),
      /permission denied/,
    );
    const appeal = await report("appeal", a);
    await as(adminId);
    assert.equal(await decide(appeal, "restore"), true);
    await as(a);
    assert.equal((await inbox()).length, 1);
    console.log(
      "Age bands, private reports, admin decisions, suspension and appeals passed.",
    );
  }
  {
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
  {
    const act = async (id, action, value = "") =>
      message.parse(
        wire(
          (
            await run("select * from message_action($1,$2,$3)", [
              id,
              action,
              value,
            ])
          )[0],
        ),
      );
    await as(c);
    await assert.rejects(act(sent.id, "react", "👍"), /unavailable/);
    await as(b);
    await assert.rejects(act(sent.id, "edit", "another"), /unavailable/);
    assert.equal((await act(sent.id, "react", "👍")).reactions[b], "👍");
    await as(a);
    const reply = (parent) =>
      run("select * from send_reply($1,$2,'a reply',null,$3)", [
        room,
        uid(),
        parent,
      ]);
    await assert.rejects(reply(uid()), /unavailable/);
    const [response] = await reply(sent.id);
    assert.equal(response.reply_to, sent.id);
    assert.equal((await act(response.id, "edit", "updated")).body, "updated");
    assert.ok((await act(response.id, "remove")).removed_at);
    await assert.rejects(act(response.id, "edit", "no"), /unavailable/);
    await as(b);
  }
  await run("insert into chat_preferences(room,muted) values($1,true)", [room]);
  await as(a);
  assert.deepEqual(await run("select * from chat_preferences"), []);
  await as(c);
  await assert.rejects(
    run("insert into chat_preferences(room,pinned) values($1,true)", [room]),
    /row-level security/,
  );
  await as(b);
  {
    const id = uid(),
      filePath = room + "/" + a + "/" + id;
    const fileList = () =>
      run("select name from storage.objects where bucket_id='chat-files'");
    const attach = () =>
      run("select * from send_attachment($1,$2,'notes.pdf','document',null)", [
        room,
        id,
      ]);
    await as(a);
    await assert.rejects(attach(), /unavailable/);
    await run(
      "insert into storage.objects(bucket_id,name,owner_id) values('chat-files',$1,$2)",
      [filePath, a],
    );
    await as(b);
    assert.deepEqual(await fileList(), []);
    await as(a);
    assert.equal((await attach())[0].attachment, filePath);
    await as(c);
    assert.deepEqual(await fileList(), []);
    await as(b);
    assert.deepEqual(await fileList(), [{ name: filePath }]);
  }
  {
    await as(a);
    const snap = async (once) =>
      (
        await run("select * from send_snap($1,$2,$3,'image/jpeg',$4)", [
          room,
          uid(),
          once,
          Buffer.from("ffd8ff00000000000000ffd9", "hex").toString("base64"),
        ])
      )[0];
    const open = async (id) =>
      (await run("select open_snap($1) media", [id]))[0].media;
    const once = await snap(true),
      day = await snap(false);
    assert.equal(await open(once.id), null);
    await as(c);
    assert.equal(await open(once.id), null);
    await assert.rejects(
      run("select * from private.snap_payloads"),
      /permission denied/,
    );
    await as(b);
    assert.equal((await open(once.id)).mime, "image/jpeg");
    assert.equal(await open(once.id), null);
    assert.ok(await open(day.id));
    assert.ok(await open(day.id));
    await run("reset role");
    await run(
      "update private.snap_payloads set expires_at=now()-interval '1 second' where id=$1",
      [day.id],
    );
    await run("set role authenticated");
    assert.equal(await open(day.id), null);
    await run("reset role");
    const cleanup = (
      await readFile("supabase/optional/snap_expiration.sql", "utf8")
    ).split("$job$")[1];
    await run(cleanup);
    assert.equal((await run("select id from private.snap_payloads")).length, 2);
    await run(
      "update messages set expires_at=now()-interval '1 second' where id=$1",
      [day.id],
    );
    await run(cleanup);
    assert.deepEqual(await run("select id from private.snap_payloads"), [
      { id: once.id },
    ]);
    assert.equal(
      (await run("select id from messages where id=$1", [day.id])).length,
      1,
    );
    await run("set role authenticated");
  }
  {
    await as(a);
    const id = uid();
    const action = async (key, op, value = null) =>
      (await run("select story_action($1,$2,$3) result", [key, op, value]))[0]
        .result;
    const stories = () => run("select id from stories");
    await assert.rejects(
      run("select publish_story($1,'hi','text',$2)", [uid(), [c]]),
      /audience/,
    );
    await run("select publish_story($1,'hi','text')", [id]);
    await as(c);
    assert.deepEqual(await stories(), []);
    await assert.rejects(action(id, "view"), /Unavailable/);
    await as(b);
    assert.deepEqual(await stories(), [{ id }]);
    await action(id, "view");
    await action(id, "react", "👏");
    await assert.rejects(action(id, "delete"), /Forbidden/);
    await action(a, "mute");
    assert.deepEqual(await stories(), []);
    await action(a, "unmute");
    await as(a);
    assert.equal((await action(id, "viewers"))[0].reaction, "👏");
    await action(id, "delete");
    assert.deepEqual(await stories(), []);
    await as(b);
  }
  const imageId = uid();
  const path = room + "/" + b + "/" + imageId + ".jpg";
  const objects = () =>
    run(
      "select name from storage.objects where bucket_id='chat-images' and name not like 'groups/%'",
    );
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
  {
    await as(adminId);
    assert.deepEqual(await objects(), []);
    await as(a);
    const [ticket] = await run(
      "select submit_case('photo',$1,'Please review') id",
      [imageId],
    );
    await as(c);
    assert.deepEqual(await objects(), []);
    await as(adminId);
    assert.deepEqual(await objects(), [{ name: path }]);
    assert.deepEqual(await run("select * from messages"), []);
    await run("select decide_case($1,'dismiss')", [ticket.id]);
    assert.deepEqual(await objects(), []);
    assert.deepEqual(
      await run("select reason,evidence from safety_cases where id=$1", [
        ticket.id,
      ]),
      [],
    );
    console.log(
      "Reported image access opens only to reviewers and ends on resolution.",
    );
  }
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
  {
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
  {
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
