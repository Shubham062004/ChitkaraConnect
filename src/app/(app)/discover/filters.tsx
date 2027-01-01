"use client";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Modal } from "@/components/modal";
import { courses, interests } from "@/lib/schema";
import { filters, type Filters } from "@/lib/discovery";
export function FilterMenu({
  age,
  value,
  apply,
  disabled,
}: {
  age: number;
  value: Filters;
  apply: (next: Filters) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState("");
  const min = age < 18 ? 16 : 18,
    max = age < 18 ? 17 : 60;
  const active =
    value.p_campus ||
    value.p_course ||
    value.p_hobby ||
    value.p_min > min ||
    value.p_max < max;
  const style = "w-full mt-1 min-h-11 rounded-xl bg-zinc-900 p-2";
  function finish(next: Filters) {
    apply(next);
    setOpen(false);
  }
  return (
    <>
      <button
        disabled={disabled}
        className={
          "ml-auto flex min-h-11 items-center gap-2 rounded-full px-3 text-sm " +
          (active ? "bg-purple-600" : "bg-white/5")
        }
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        <SlidersHorizontal size={17} />
        Filters
      </button>
      {open && (
        <Modal label="Discovery filters" onClose={() => setOpen(false)}>
          <form
            className="grid gap-3 text-left text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const parsed = filters.safeParse({
                p_campus: data.get("campus") || null,
                p_course: data.get("course") || null,
                p_hobby: data.get("hobby") || null,
                p_min: Number(data.get("min")),
                p_max: Number(data.get("max")),
              });
              if (parsed.success) finish(parsed.data);
              else setError(parsed.error.issues[0].message);
            }}
          >
            <h2 className="text-xl font-bold">Discovery filters</h2>
            <label>
              Campus
              <select
                name="campus"
                defaultValue={value.p_campus ?? ""}
                className={style}
              >
                <option value="">All campuses</option>
                <option>Punjab</option>
                <option>Himachal Pradesh</option>
              </select>
            </label>
            <div className="flex gap-3">
              {(["min", "max"] as const).map((k) => (
                <label key={k}>
                  {k === "min" ? "Minimum" : "Maximum"} age
                  <input
                    type="number"
                    required
                    min={min}
                    max={max}
                    className={style}
                    name={k}
                    defaultValue={
                      k === "min"
                        ? Math.max(min, value.p_min)
                        : Math.min(max, value.p_max)
                    }
                  />
                </label>
              ))}
            </div>
            <label>
              Course
              <input
                list="courses"
                className={style}
                name="course"
                placeholder="Any course"
                maxLength={80}
                defaultValue={value.p_course ?? ""}
              />
            </label>
            <datalist id="courses">
              {courses
                .filter((c) => c !== "Other")
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </datalist>
            <label>
              Hobby
              <input
                list="hobbies"
                className={style}
                name="hobby"
                placeholder="Any hobby"
                maxLength={24}
                defaultValue={value.p_hobby ?? ""}
              />
            </label>
            <datalist id="hobbies">
              {interests.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </datalist>
            {error && <p role="alert">{error}</p>}
            <button className="rounded-xl bg-purple-700 py-3 font-semibold">
              Apply filters
            </button>
            <div className="flex justify-between">
              <button
                className="p-3"
                type="button"
                onClick={() => finish(filters.parse({}))}
              >
                Reset
              </button>
              <button
                type="button"
                className="p-3"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
