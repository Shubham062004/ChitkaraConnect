import { randomInt } from "node:crypto";
import { current, server } from "@/lib/server";
import { campusGroup, type CampusGroup } from "@/lib/groups";
import { Directory } from "./directory";

export default async function Groups() {
  await current();
  const db = await server();
  const joined: CampusGroup[] = [],
    available: CampusGroup[] = [];
  // Page in stable ID order so every group can appear beyond the API row limit.
  const size = 500;
  let after: string | undefined;
  while (true) {
    let query = db.from("group_directory").select("*").order("id").limit(size);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw new Error("Could not load groups.");
    const page = campusGroup.array().parse(data);
    for (const group of page)
      (group.joined_at ? joined : available).push(group);
    if (page.length < size) break;
    after = page.at(-1)!.id;
  }
  joined.sort((a, b) => b.joined_at!.localeCompare(a.joined_at!));
  for (let end = available.length - 1; end > 0; end--) {
    const index = randomInt(end + 1);
    [available[index], available[end]] = [available[end], available[index]];
  }
  return <Directory joined={joined} available={available} />;
}
