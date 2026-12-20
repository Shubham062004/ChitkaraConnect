"use server";
import {revalidatePath} from "next/cache";
import {server, current} from "@/lib/server";
import {groupInput, membership, postInput, groupMessage} from "@/lib/groups";

export async function createGroup(input:unknown){
 const fields=groupInput.safeParse(input);
 if(!fields.success)return fields.error.issues[0].message;
 await current();
 const {error}=await (await server()).from("campus_groups").insert(fields.data);
 if(error)return error.code==="23505"?"A group with this name already exists.":"Could not create the group. Try again.";
 revalidatePath("/groups");
}

export async function joinGroup(input:unknown){
 const id=membership.safeParse(input);
 if(!id.success)return "Invalid group.";
 await current();
 const {error}=await (await server()).from("group_members").insert({group_id:id.data});
 if(error&&error.code!=="23505")return "Could not join this group. Try again.";
 revalidatePath("/groups");
}

export async function sendGroupMessage(input:unknown){
 const post=postInput.parse(input);
 await current();
 const {data,error}=await (await server()).from("group_messages").insert(post).select().single();
 if(error)return {error:error.code==="P0001"?"Wait a few seconds before sending again.":"Message not sent. Try again."};
 return {message:groupMessage.parse(data)};
}
