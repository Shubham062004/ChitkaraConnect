import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";

export default function Home() {
  return (
    <main className="welcome">
      <div className="scene">
        <Image
          src="/campus.webp"
          fill
          sizes="(max-width:480px) 100vw, 480px"
          preload
          alt=""
        />
      </div>
      <header>
        <Logo />
      </header>
      <div className="intro">
        <h1>
          Your Campus.
          <br />
          Your People.
          <br />
          <span className="gradient">Your Circle.</span>
        </h1>
        <p>
          Meet students and alumni across
          <br />
          all Chitkara University campuses.
        </p>
        <Link className="primary" href="/signup">
          Create account <ArrowRight size={21} />
        </Link>
        <div className="mt-2 text-sm text-zinc-400">
          Already have an account?{" "}
          <Link
            className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-purple-300"
            href="/login"
          >
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
