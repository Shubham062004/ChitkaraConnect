import { current } from "@/lib/server";
import { Deck } from "./deck";
export default async function Discover() {
  const { profile } = await current();
  return <Deck me={profile} />;
}
