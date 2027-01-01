"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { CredentialsFields } from "./auth-form";
import { save, signup } from "@/app/auth";
import {
  avatar,
  courses,
  registration,
  formSchema,
  hobby,
  interests,
  type Person,
} from "@/lib/schema";
import { Crop } from "./crop";
import { Logo } from "./logo";
import "./form.css";

export function AccountForm({
  mode,
  profile,
  email,
}: {
  mode: "signup" | "onboarding" | "edit";
  profile?: Person;
  email?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [emailError, setEmailError] = useState("");
  // Once Auth succeeds, an upload retry must reuse the new session.
  const [registered, setRegistered] = useState(false);
  const creating = mode === "signup" && !registered;
  const [photo, setPhoto] = useState<File>();
  const [chosen, setChosen] = useState(profile?.hobbies ?? []);
  const [custom, setCustom] = useState("");
  const [course, setCourse] = useState(
    profile
      ? courses.includes(profile.course)
        ? profile.course
        : "Other"
      : "",
  );
  const edit = mode === "edit";
  function add() {
    const parsed = hobby.safeParse(custom);
    if (
      !parsed.success ||
      chosen.length >= 5 ||
      chosen.some((v) => v.toLowerCase() === parsed.data.toLowerCase())
    ) {
      setError("Choose up to five different hobbies.");
      return;
    }
    setChosen([...chosen, parsed.data]);
    setCustom("");
    setError("");
  }

  return (
    <div className="account">
      <header className="relative flex items-center justify-center">
        {(edit || creating) && (
          <Link
            href={edit ? "/profile" : "/"}
            className="icon absolute left-0"
            aria-label="Back"
          >
            <ArrowLeft />
          </Link>
        )}
        <Logo />
      </header>
      <h1>
        {creating
          ? "Create account"
          : edit
            ? "Edit profile"
            : "Set up your profile"}
      </h1>
      <form
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fields = new FormData(e.currentTarget);
          const auth = creating
            ? registration.safeParse(Object.fromEntries(fields))
            : null;
          if (auth && !auth.success) {
            const issue = auth.error.issues[0];
            if (issue.path[0] === "email") {
              setEmailError(issue.message);
              setError("");
              return;
            }
            setError(issue.message);
            return;
          }
          const values = formSchema.safeParse({
            photo,
            name: fields.get("name"),
            age: Number(fields.get("age")),
            hobbies: chosen,
            campus: fields.get("campus") || null,
            affiliation: fields.get("affiliation") || null,
            graduation_year: Number(fields.get("graduation_year")) || null,
            bio: fields.get("bio") || null,
            instagram: fields.get("instagram") || null,
            linkedin: fields.get("linkedin") || null,
            course: course === "Other" ? fields.get("other") : course,
          });

          if (!photo && !profile) return setError("Add a profile photo.");
          if (!courses.includes(course))
            return setError("Select a listed course or choose Other.");
          if (!values.success) return setError(values.error.issues[0].message);
          setError("");
          setBusy(true);
          try {
            if (auth) {
              const authError = await signup(auth.data);
              if (authError) {
                setError(authError);
                setBusy(false);
                return;
              }
              setRegistered(true);
            }
            const problem = await save(values.data);
            if (problem) {
              setError(problem);
              setBusy(false);
              return;
            }
            window.location.replace(edit ? "/profile" : "/discover");
          } catch {
            setError("Connection failed. Try again.");
            setBusy(false);
          }
        }}
      >
        <Crop src={profile && avatar(profile.avatar)} onChange={setPhoto} />
        <div className="flex gap-3">
          <label className="flex-1 min-w-0">
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              defaultValue={profile?.name}
            />
          </label>
          <label className="w-20">
            Age
            <input
              name="age"
              type="number"
              inputMode="numeric"
              min={16}
              max={60}
              required
              defaultValue={profile?.age}
            />
          </label>
        </div>
        <label>
          Course
          <input
            list="courses"
            required
            value={course}
            placeholder="Search or select Other"
            onChange={(e) => setCourse(e.target.value)}
          />
        </label>
        <datalist id="courses">
          {courses.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {course === "Other" && (
          <label>
            Course name
            <input
              name="other"
              maxLength={80}
              required
              defaultValue={profile?.course}
            />
          </label>
        )}
        <fieldset>
          <legend>Hobbies · {chosen.length}/5</legend>
          <div className="flex flex-wrap gap-2 my-2">
            {Array.from(new Set([...interests, ...chosen])).map((h) => (
              <button
                key={h}
                className="chip"
                type="button"
                aria-pressed={chosen.includes(h)}
                disabled={chosen.length === 5 && !chosen.includes(h)}
                onClick={() =>
                  setChosen(
                    chosen.includes(h)
                      ? chosen.filter((v) => v !== h)
                      : [...chosen, h],
                  )
                }
              >
                {h}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              aria-label="Custom hobby"
              placeholder="Add your own"
              value={custom}
              maxLength={24}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <button
              type="button"
              className="icon bg-violet-500/25"
              onClick={add}
              aria-label="Add hobby"
            >
              <Plus />
            </button>
          </div>
        </fieldset>
        {creating && (
          <CredentialsFields
            emailError={emailError}
            setEmailError={setEmailError}
            clearError={() => setError("")}
          />
        )}
        {edit && (
          <fieldset className="space-y-3">
            <legend>More about you</legend>
            <p className="text-sm text-zinc-400">
              Optional details shown on your profile.
            </p>
            <label>
              Campus
              <select name="campus" defaultValue={profile?.campus ?? ""}>
                <option value="">Prefer not to share</option>
                <option>Punjab</option>
                <option>Himachal Pradesh</option>
              </select>
            </label>
            <label>
              University status
              <select
                name="affiliation"
                defaultValue={profile?.affiliation ?? ""}
              >
                <option value="">Prefer not to share</option>
                <option>Student</option>
                <option>Alumni</option>
              </select>
            </label>
            <label>
              Graduation year
              <input
                type="number"
                name="graduation_year"
                min="1980"
                max="2100"
                defaultValue={profile?.graduation_year ?? ""}
              />
            </label>
            <label>
              Bio
              <input
                name="bio"
                maxLength={180}
                defaultValue={profile?.bio ?? ""}
                placeholder="A little about you"
              />
            </label>
            {profile && profile.age >= 18 && (
              <>
                <label>
                  Instagram username
                  <input
                    name="instagram"
                    maxLength={30}
                    defaultValue={profile.instagram ?? ""}
                    placeholder="Without @"
                  />
                </label>
                <label>
                  LinkedIn profile name
                  <input
                    name="linkedin"
                    maxLength={80}
                    defaultValue={profile.linkedin ?? ""}
                    placeholder="After linkedin.com/in/"
                  />
                </label>
              </>
            )}
          </fieldset>
        )}
        {edit && (
          <label>
            University email
            <input type="email" value={email} readOnly />
          </label>
        )}
        {creating && (
          <Link
            className="flex min-h-12 items-center text-sm text-purple-300"
            href="/policies"
            target="_blank"
            rel="noopener"
          >
            Review privacy, terms and community guidelines
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy
            ? "Saving..."
            : creating
              ? "Create account"
              : edit
                ? "Save profile"
                : "Continue to Discover"}
        </button>
      </form>
      {creating && (
        <Link
          className="flex min-h-12 items-center justify-center text-sm text-purple-300 mt-3"
          href="/login"
        >
          Already registered? Log in
        </Link>
      )}
    </div>
  );
}
