import { useState, type ChangeEvent } from "react";
import { Camera, Loader2, Plus, Sparkles, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface SimpleProfileForm {
  name: string;
  email: string;
  avatar: string;
  bio: string;
  gender: string;
  phone: string;
  city: string;
  country: string;
  age: string;
  interests: string[];
  languages: string[];
  tags: string[];
}

interface SimpleProfileEditorProps {
  title: string;
  description: string;
  form: SimpleProfileForm;
  onChange: (form: SimpleProfileForm) => void;
  onSave: () => Promise<void> | void;
  isSaving?: boolean;
  saveLabel?: string;
  accent?: "purple" | "indigo";
  showAge?: boolean;
  showLanguages?: boolean;
  showTags?: boolean;
  showInterests?: boolean;
}

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function ChipEditor({
  label,
  placeholder,
  items,
  onAdd,
  onRemove,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
}) {
  const [value, setValue] = useState("");

  const addItem = () => {
    const next = value.trim();
    if (!next) return;
    onAdd(next);
    setValue("");
  };

  return (
    <div className="space-y-3">
      <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5"
        />
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-xl border-slate-200 px-4 dark:border-white/10 dark:bg-white/5"
          onClick={addItem}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex min-h-10 flex-wrap gap-2">
        {items.length > 0 ? (
          items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200"
            >
              {item}
              <button
                type="button"
                onClick={() => onRemove(item)}
                className="text-slate-400 transition hover:text-red-500"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))
        ) : (
          <p className="text-sm text-slate-400">Nothing added yet.</p>
        )}
      </div>
    </div>
  );
}

export function SimpleProfileEditor({
  title,
  description,
  form,
  onChange,
  onSave,
  isSaving = false,
  saveLabel = "Save changes",
  accent = "purple",
  showAge = false,
  showLanguages = false,
  showTags = false,
  showInterests = true,
}: SimpleProfileEditorProps) {
  const [uploadError, setUploadError] = useState("");

  const accentClasses =
    accent === "indigo"
      ? {
          badge:
            "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300",
          button: "bg-indigo-600 hover:bg-indigo-700",
          ring: "focus-visible:ring-indigo-500/30",
        }
      : {
          badge:
            "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300",
          button: "bg-purple-600 hover:bg-purple-700",
          ring: "focus-visible:ring-purple-500/30",
        };

  const updateField = <K extends keyof SimpleProfileForm>(
    key: K,
    value: SimpleProfileForm[K],
  ) => {
    onChange({
      ...form,
      [key]: value,
    });
  };

  const updateList = (
    key: "interests" | "languages" | "tags",
    nextValue: string,
  ) => {
    const nextItems = Array.from(new Set([...form[key], nextValue.trim()]));
    updateField(key, nextItems);
  };

  const removeFromList = (
    key: "interests" | "languages" | "tags",
    value: string,
  ) => {
    updateField(
      key,
      form[key].filter((item) => item !== value),
    );
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setUploadError("Please upload an image smaller than 2MB.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadError("");
      updateField("avatar", typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]",
            accentClasses.badge,
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Profile
        </span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111315] md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative">
              <Avatar className="h-24 w-24 rounded-3xl ring-4 ring-slate-100 dark:ring-white/10">
                <AvatarImage src={form.avatar} alt={form.name || form.email} className="object-cover" />
                <AvatarFallback className="rounded-3xl bg-slate-100 text-xl font-semibold text-slate-700 dark:bg-white/10 dark:text-white">
                  {getInitials(form.name || form.email)}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-2 -right-2 rounded-full bg-slate-900 p-2 text-white shadow-lg dark:bg-white dark:text-slate-900">
                <Camera className="h-4 w-4" />
              </div>
            </div>

            <div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                {form.name || "Your profile"}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {form.email}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5">
                  Upload image
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-slate-200 dark:border-white/10 dark:bg-white/5"
                  onClick={() => {
                    setUploadError("");
                    updateField("avatar", "");
                  }}
                >
                  Remove
                </Button>
              </div>
              {uploadError ? (
                <p className="mt-2 text-sm text-red-500">{uploadError}</p>
              ) : null}
            </div>
          </div>

          <Button
            type="button"
            onClick={() => void onSave()}
            disabled={isSaving}
            className={cn("rounded-xl px-5 text-white", accentClasses.button)}
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isSaving ? "Saving..." : saveLabel}
          </Button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Name</Label>
            <Input
              id="profile-name"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              value={form.email}
              readOnly
              className="h-11 rounded-xl border-slate-200 bg-slate-100 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="profile-avatar">Image URL</Label>
            <Input
              id="profile-avatar"
              value={form.avatar}
              onChange={(event) => {
                setUploadError("");
                updateField("avatar", event.target.value);
              }}
              placeholder="Paste image URL"
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-gender">Gender</Label>
            <Input
              id="profile-gender"
              value={form.gender}
              onChange={(event) => updateField("gender", event.target.value)}
              placeholder="Optional"
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-phone">Phone</Label>
            <Input
              id="profile-phone"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              placeholder="Optional"
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-city">City</Label>
            <Input
              id="profile-city"
              value={form.city}
              onChange={(event) => updateField("city", event.target.value)}
              placeholder="Optional"
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-country">Country</Label>
            <Input
              id="profile-country"
              value={form.country}
              onChange={(event) => updateField("country", event.target.value)}
              placeholder="Optional"
              className={cn(
                "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>

          {showAge ? (
            <div className="space-y-2">
              <Label htmlFor="profile-age">Age</Label>
              <Input
                id="profile-age"
                type="number"
                min="18"
                max="120"
                value={form.age}
                onChange={(event) => updateField("age", event.target.value)}
                placeholder="Optional"
                className={cn(
                  "h-11 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                  accentClasses.ring,
                )}
              />
            </div>
          ) : null}

          <div className={cn("space-y-2", showAge ? "md:col-span-1" : "md:col-span-2")}>
            <Label htmlFor="profile-bio">Bio</Label>
            <Textarea
              id="profile-bio"
              value={form.bio}
              onChange={(event) => updateField("bio", event.target.value)}
              placeholder="Write a short, clean introduction."
              className={cn(
                "min-h-32 rounded-xl border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5",
                accentClasses.ring,
              )}
            />
          </div>
        </div>
      </div>

      {(showInterests || showLanguages || showTags) && (
        <div className="grid gap-4 md:grid-cols-2">
          {showInterests ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111315]">
              <ChipEditor
                label="Interests"
                placeholder="Add an interest"
                items={form.interests}
                onAdd={(value) => updateList("interests", value)}
                onRemove={(value) => removeFromList("interests", value)}
              />
            </div>
          ) : null}

          {showLanguages ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111315]">
              <ChipEditor
                label="Languages"
                placeholder="Add a language"
                items={form.languages}
                onAdd={(value) => updateList("languages", value)}
                onRemove={(value) => removeFromList("languages", value)}
              />
            </div>
          ) : null}

          {showTags ? (
            <div
              className={cn(
                "rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111315]",
                showInterests || showLanguages ? "md:col-span-2" : "",
              )}
            >
              <ChipEditor
                label="Topics"
                placeholder="Add a topic"
                items={form.tags}
                onAdd={(value) => updateList("tags", value)}
                onRemove={(value) => removeFromList("tags", value)}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
