import { LoginForm } from "@/components/auth-form";
import { recoveryEnabled } from "@/lib/recovery";
import { connection } from "next/server";
export default async function Login() {
  await connection();
  return <LoginForm recovery={recoveryEnabled()} />;
}
