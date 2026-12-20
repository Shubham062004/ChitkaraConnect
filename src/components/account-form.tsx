"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { login, save } from "@/app/auth";
import {
  avatar,
  courses,
  credentials,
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
  mode: "login" | "signup" | "edit";
  profile?: Person;
  email?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resume, setResume] = useState(false);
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
  const signin = mode === "login",
    edit = mode === "edit";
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
  const title = signin
    ? "Welcome back"
    : edit
      ? "Edit profile"
      : email
        ? "Finish your profile"
        : "Create account";
  return (
    <div className="account">
      <header className="relative flex items-center justify-center">
        <Link
          href={edit ? "/profile" : "/"}
          className="icon absolute left-0"
          aria-label="Back"
        >
          <ArrowLeft />
        </Link>
        <Logo />
      </header>
      <h1>{title}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const auth = credentials.safeParse(Object.fromEntries(fields));
          if (!email && !auth.success)
            return setError(auth.error.issues[0].message);
          const values = formSchema.safeParse({
            photo,
            name: fields.get("name"),
            age: Number(fields.get("age")),
            hobbies: chosen,
            course: course === "Other" ? fields.get("other") : course,
          });
          if (!signin) {
            if (!photo && !profile) return setError("Add a profile photo.");
            if (!courses.includes(course))
              return setError("Select a listed course or choose Other.");
            if (!values.success)
              return setError(values.error.issues[0].message);
          }
          setError("");
          setBusy(true);
          try {
            const problem = signin
              ? await login(auth.data)
              : await save(values.data, email ? undefined : auth.data, resume);
            if (problem) {
              if (typeof problem === "string") setError(problem);
              else {
                setResume(problem.resume);
                setError(problem.message);
              }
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
        {!signin && (
          <>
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
          </>
        )}
        <label>
          University email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email}
            onChange={() => {
              setResume(false);
              setError("");
            }}
            readOnly={!!email}
            placeholder="you@chitkara.edu.in"
          />
        </label>
        {!email && (
          <label>
            Password
            <input
              name="password"
              required
              type="password"
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
              autoComplete={
                signin || resume ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy
            ? "Please wait…"
            : resume
              ? "Log in and continue"
              : signin
                ? "Log in"
                : edit || email
                  ? "Save profile"
                  : "Create account"}
        </button>
        {resume && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setResume(false);
              setError("");
            }}
          >
            Back to signup
          </button>
        )}
      </form>
      {!email && (
        <Link
          className="flex min-h-12 items-center justify-center text-sm text-purple-300 mt-3"
          href={signin ? "/signup" : "/login"}
        >
          {signin ? "Create an account" : "Already registered? Log in"}
        </Link>
      )}
    </div>
  );
}
