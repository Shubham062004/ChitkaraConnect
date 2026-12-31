import { notFound } from "next/navigation";
import { recoveryEnabled } from "@/lib/recovery";
import { RequestForm } from "./request-form";
import { connection } from "next/server";
export default async function ForgotPassword() {
  await connection();
  if (!recoveryEnabled()) notFound();
  return <RequestForm />;
}
