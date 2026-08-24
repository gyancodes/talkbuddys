import { useState, type ChangeEvent } from "react";
import { Camera, Loader2, Plus, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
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
      <Label className="text-sm font-medium text-foreground">{label}</Label>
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
        />
        <Button
          type="button"
          variant="outline"
          className="px-3 shrink-0"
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
              className="inline-flex items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-sm font-medium text-foreground"
            >
              {item}
              <button
                type="button"
                onClick={() => onRemove(item)}
                className="text-muted-foreground transition-colors hover:text-destructive"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Nothing added yet.</p>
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
  showAge = false,
  showLanguages = false,
  showTags = false,
  showInterests = true,
}: SimpleProfileEditorProps) {
  const [uploadError, setUploadError] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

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

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setUploadError("Please upload an image smaller than 2MB.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setUploadError("Only image files are allowed.");
      return;
    }

    setUploadError("");
    setIsUploadingAvatar(true);
    try {
      const { url } = await api.user.uploadAvatar(file);
      updateField("avatar", url);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Failed to upload image.",
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="bg-card border border-border/50 rounded-xl p-5 md:p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative shrink-0">
              <Avatar className="h-20 w-20 rounded-xl ring-2 ring-border">
                <AvatarImage src={form.avatar} alt={form.name || form.email} className="object-cover" />
                <AvatarFallback className="rounded-xl bg-muted text-lg font-semibold text-foreground">
                  {getInitials(form.name || form.email)}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 rounded-full bg-background border border-border p-1.5 text-muted-foreground shadow-sm">
                <Camera className="h-3.5 w-3.5" />
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-foreground">
                {form.name || "Your profile"}
              </h3>
              <p className="text-sm text-muted-foreground">{form.email}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className={cn(
                  "cursor-pointer rounded-lg border border-border bg-background px-3.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted",
                  isUploadingAvatar && "pointer-events-none opacity-60",
                )}>
                  {isUploadingAvatar ? "Uploading..." : "Upload image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleFileChange}
                    disabled={isUploadingAvatar}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-sm"
                  onClick={() => {
                    setUploadError("");
                    updateField("avatar", "");
                  }}
                  disabled={isUploadingAvatar}
                >
                  Remove
                </Button>
              </div>
              {uploadError ? (
                <p className="mt-2 text-sm text-destructive">{uploadError}</p>
              ) : null}
            </div>
          </div>

          <Button
            type="button"
            onClick={() => void onSave()}
            disabled={isSaving}
            className="shrink-0"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {isSaving ? "Saving..." : saveLabel}
          </Button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Name</Label>
            <Input
              id="profile-name"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              value={form.email}
              readOnly
              className="bg-muted/50 text-muted-foreground"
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
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-gender">Gender</Label>
            <Input
              id="profile-gender"
              value={form.gender}
              onChange={(event) => updateField("gender", event.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-phone">Phone</Label>
            <Input
              id="profile-phone"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-city">City</Label>
            <Input
              id="profile-city"
              value={form.city}
              onChange={(event) => updateField("city", event.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-country">Country</Label>
            <Input
              id="profile-country"
              value={form.country}
              onChange={(event) => updateField("country", event.target.value)}
              placeholder="Optional"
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
              className="min-h-28"
            />
          </div>
        </div>
      </div>

      {(showInterests || showLanguages || showTags) && (
        <div className="grid gap-4 md:grid-cols-2">
          {showInterests ? (
            <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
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
            <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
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
                "bg-card border border-border/50 rounded-xl p-5 shadow-sm",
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
