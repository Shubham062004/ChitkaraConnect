import Link from "next/link";

export default function Policies() {
  return (
    <main className="mx-auto max-w-xl space-y-7 px-5 py-8 text-sm leading-relaxed text-zinc-200">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-purple-300"
      >
        ← ChitConnect
      </Link>
      <h1 className="text-3xl font-bold text-white">
        Privacy, terms and community guidelines
      </h1>
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-purple-200">Privacy policy</h2>
        <p>
          ChitConnect uses your campus email to sign you in. Your profile,
          swipes and interests help you find people. Your email stays out of
          discovery. A campus address does not prove identity or age.
        </p>
        <p>
          Students aged 16–17 and adults have separate discovery and direct
          chats based on the age entered. Campus groups include different ages.
          Members can see your name and posts. Your profile photo has a public
          link. Anyone with it may save or share it.
        </p>
        <p>
          Pause discovery in Profile to stop new swipes. Existing connections
          and group memberships remain. Block someone from a chat to close it
          and hide their posts from you. Unblocking does not reopen a closed
          chat.
        </p>
        <p>
          Supabase stores account information, photos, messages and activity.
          Vercel hosts the app. Chat participants can read and copy messages.
          Administrators can review reported content, including an individual
          reported photo, while handling reports.
        </p>
        <h3 className="font-bold">Retention and your choices</h3>
        <p>
          Account records and messages remain until account deletion or removal
          of related records. Closing a chat hides it. Deactivation keeps your
          data for when you return. Download a JSON copy of your profile,
          actions and authored text from Profile. Media is listed by reference.
        </p>
        <p>
          Delete account permanently removes your account, profile, uploads and
          authored messages. Groups can remain. Reports and decisions remain on
          file for safety and appeals. Closing a case ends access through the
          review queue. You can still export your own report text. Copies held
          by other people are outside our control.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-purple-200">Terms of use</h2>
        <p>
          ChitConnect is an independent community for Chitkara students and
          alumni aged 16–60. Use your own campus email and accurate details.
          Keep your password private and share only material you have permission
          to use. You retain ownership and allow the app to display your posts
          to their intended audience.
        </p>
        <p>
          Administrators may hide a group, suspend access for seven days or ban
          an account for breaking these rules. Use Appeal restriction in Profile
          to request review.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-purple-200">
          Community guidelines
        </h2>
        <p>
          Respect boundaries. No harassment, hate, threats, impersonation,
          scams, spam, sexual exploitation or sharing private details or photos
          without consent. Never pressure anyone to move off the app or share
          intimate images.
        </p>
        <p>
          Use the flag beside a profile, photo, group or message to report a
          concern. Describe the issue without sending passwords or unnecessary
          personal information. If you feel unsafe, leave the conversation and
          tell someone you trust.
        </p>
      </section>
    </main>
  );
}
