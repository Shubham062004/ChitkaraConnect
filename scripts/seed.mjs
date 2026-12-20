import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw Error("Seed only a local Supabase project.");
}
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const names =
  "Aarav Sharma,Diya Kapoor,Harpreet Singh,Mehak Gill,Manan Gupta,Anaya Verma,Kabir Mehta,Simran Kaur,Ishaan Saini,Tanya Bansal,Arjun Khanna,Navya Jain,Riya Malik,Rohit Kumar,Ranveer Sandhu,Isha Arora,Samar Bajaj,Aanya Joshi,Vansh Garg,Kavya Rao,Pranav Tiwari,Nisha Das,Dev Malhotra,Sanya Goyal,Aditya Roy,Neha Sen,Karan Shah,Naina Bhatt,Viraj Chopra,Jasleen Brar".split(
    ",",
  );
const hobbies =
  "Music Gaming Coding Fitness Travel Reading Movies Photography Art Sports Cooking Dance Anime Fashion Entrepreneurship".split(
    " ",
  );
for (const [i, name] of names.entries()) {
  const email = "demo." + i + "@chitkara.edu.in";
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: randomUUID(),
    email_confirm: true,
  });
  if (error?.code === "email_exists") continue;
  if (error) throw error;
  const id = data.user.id;
  try {
    const avatar = id + "/" + randomUUID() + ".jpg";
    const initials = name
      .split(" ")
      .map((s) => s[0])
      .join("");
    const image = await sharp(
      Buffer.from(
        `<svg width="640" height="640" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="640" fill="hsl(${(i * 47) % 360},48%,36%)"/><circle cx="320" cy="320" r="225" fill="#fff" opacity=".09"/><text x="320" y="370" text-anchor="middle" font-family="sans-serif" font-size="160" fill="white">${initials}</text></svg>`,
      ),
    )
      .jpeg()
      .toBuffer();
    const upload = await db.storage
      .from("avatars")
      .upload(avatar, image, { contentType: "image/jpeg" });
    if (upload.error) throw upload.error;
    const result = await db
      .from("profiles")
      .update({
        name,
        age: 18 + (i % 9),
        avatar,
        course: ["B.E. CSE", "BCA", "MBA", "B.Des", "MCA", "B.Pharm"][i % 6],
        hobbies: [0, 3, 8].map((n) => hobbies[(i + n) % 15]),
      })
      .eq("id", id)
      .select("id")
      .single();
    if (result.error) {
      await db.storage.from("avatars").remove([avatar]);
      throw result.error;
    }
  } catch (error) {
    await db.auth.admin.deleteUser(id);
    throw error;
  }
}
console.log("30 local demo profiles ready.");
