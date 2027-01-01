import { LoginForm } from "@/components/auth-form";
import { connection } from "next/server";
export default async function Login() {
  await connection();
  return <LoginForm />;
}
