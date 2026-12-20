"use client";

import {useEffect,useRef,useState,useLayoutEffect} from "react";
import Link from "next/link";
import {ArrowLeft,Send} from "lucide-react";
import {browser} from "@/lib/browser";
import {type CampusGroup,type GroupMessage,groupMessage,historyLimit,postInput} from "@/lib/groups";
import {sendGroupMessage} from "../actions";
import "../../chats/[room]/thread.css";

function merge(old:GroupMessage[],items:GroupMessage[]){
 const all=new Map(old.map(m=>[m.id,m]));
 for (const item of items)all.set(item.id,item);
 return Array.from(all.values()).sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
}
export function GroupChat({group,me,initial}:{group:CampusGroup;me:string;initial:GroupMessage[]}){
 const [messages,setMessages]=useState(initial);
 const [text,setText]=useState("");
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const [more,setMore]=useState(initial.length===historyLimit);
 const [loading,setLoading]=useState(false);
 const scroller=useRef<HTMLDivElement>(null);
 const stick=useRef(true);
 const input=useRef<HTMLInputElement>(null);
 const id=group.id;
 useEffect(()=>{
 const db=browser();
 async function sync(){
 if(document.hidden)return;
 const {data,error}=await db.from("group_messages").select("*").eq("group_id",id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(historyLimit);
 if(error){setError("Could not refresh group messages.");return}
 const items=groupMessage.array().parse(data);
 setMessages(old=>merge(old,items));
 }
 const stream=db.channel("group:"+id).on("postgres_changes",{event:"INSERT",schema:"public",table:"group_messages",filter:"group_id=eq."+id},payload=>{
 const message=groupMessage.safeParse(payload.new);
 if(message.success&&message.data.group_id===id)setMessages(old=>merge(old,[message.data]));
 }).subscribe(status=>{if(status==="SUBSCRIBED")void sync()});
 const timer=setInterval(sync,20000);
 document.addEventListener("visibilitychange",sync);
 return ()=>{void db.removeChannel(stream);clearInterval(timer);document.removeEventListener("visibilitychange",sync)}
 },[id]);
 useLayoutEffect(()=>{
 const el=scroller.current;
 if(el&&stick.current)el.scrollTop=el.scrollHeight;
 },[messages]);
 async function earlier(){
 if(loading||!messages.length)return;
 setLoading(true);
 try{
 const {data,error}=await browser().from("group_messages").select("*").eq("group_id",id).lt("created_at",messages[0].created_at).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(historyLimit);
 if(error)throw error;
 const items=groupMessage.array().parse(data);
 stick.current=false;
 setMessages(old=>merge(old,items));setMore(data.length===historyLimit);
 }catch{setError("Could not load earlier messages.")}
 finally{setLoading(false)}
 }
 async function send(){
 const post=postInput.safeParse({group_id:id,body:text});
 if(!post.success||sending)return;
 setSending(true);setError("");
 try{
 const result=await sendGroupMessage(post.data);
 if(!result.message){setError(result.error);return}
 const sent=result.message;
 stick.current=true;
 setMessages(old=>merge(old,[sent]));setText("");
 }catch{setError("Message not sent. Try again.")}
 finally{setSending(false);input.current?.focus()}
 }
 return <div className="thread">
 <header className="flex items-center gap-2 border-b border-white/10 py-3">
 <Link className="icon" aria-label="Back to groups" href="/groups"><ArrowLeft/></Link>
 <div className="min-w-0"><h1 className="truncate text-lg">{group.name}</h1>
 <p className="text-xs text-purple-300">{group.member_count} {group.member_count===1?"member":"members"}</p></div></header>
 <div ref={scroller} role="log" aria-label="Group messages" className="flex-1 min-h-0 overflow-auto py-3" onScroll={e=>{const el=e.currentTarget;stick.current=el.scrollHeight-el.clientHeight-el.scrollTop<72}}>
 {more&&<button className="w-full text-sm text-purple-300" disabled={loading} onClick={earlier}>{loading?"Loading…":"Earlier messages"}</button>}
 {!messages.length&&<p className="empty">Start the conversation in {group.name}.</p>}
 {messages.map(m=><div className={"bubble "+(m.sender===me?"mine":"")} key={m.id}>
 {m.sender!==me&&<p className="mb-1 text-xs font-semibold text-purple-300">{m.sender_name}</p>}{m.body}
 <small suppressHydrationWarning>{new Date(m.created_at).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"})}</small>
 </div>)}</div>
 {error&&<p role="alert">{error}</p>}
 <form className="flex gap-2 pt-2" onSubmit={e=>{e.preventDefault();void send()}}>
 <input ref={input} aria-label="Group message" autoComplete="off" maxLength={2000} readOnly={sending} value={text} onChange={e=>setText(e.target.value)} placeholder="Message group" className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-3"/>
 <button disabled={!text.trim()||sending} className="icon bg-violet-600" aria-label="Send group message"><Send size={18}/></button></form>
 </div>
}
