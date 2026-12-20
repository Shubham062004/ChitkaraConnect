import {redirect} from "next/navigation";
import {current,server} from "@/lib/server";
import {campusGroup,groupMessage,historyLimit,membership} from "@/lib/groups";
import {GroupChat} from "./group-chat";

export default async function GroupRoom({params}:PageProps<"/groups/[id]">){
 const {id}=await params;
 if(!membership.safeParse(id).success)redirect("/groups");
 const {profile}=await current();
 const db=await server();
 const {data,error}=await db.from("group_directory").select("*").eq("id",id).maybeSingle();
 if(error)throw new Error("Could not load this group.");
 if(!data?.joined_at)redirect("/groups");
 const history=await db.from("group_messages").select("*").eq("group_id",id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(historyLimit);
 if(history.error)throw new Error("Could not load messages.");
 return <GroupChat key={id} group={campusGroup.parse(data)} me={profile.id} initial={groupMessage.array().parse(history.data).reverse()}/>;
}
