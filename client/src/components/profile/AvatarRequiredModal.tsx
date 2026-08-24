import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function getInitials(name: string, email: string) {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

interface AvatarRequiredModalProps {
  open: boolean;
  name: string;
  email: string;
  onUploaded: (url: string) => void;
}

export function AvatarRequiredModal({
  open,
  name,
  email,
  onUploaded,
}: AvatarRequiredModalProps) {
  const [preview, setPreview] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setError("Please upload an image smaller than 2MB.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Only image files are allowed.");
      return;
    }

    setError("");
    setIsUploading(true);
    try {
      const localUrl = URL.createObjectURL(file);
      setPreview(localUrl);

      const { url } = await api.user.uploadAvatar(file);
      URL.revokeObjectURL(localUrl);
      setPreview("");
      onUploaded(url);
    } catch (uploadError) {
      setPreview("");
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Failed to upload image.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent
        className="sm:max-w-md [&>button]:hidden"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Add your profile photo</DialogTitle>
          <DialogDescription>
            Please upload a profile picture before continuing. Your photo is
            stored securely in the cloud and only the URL is saved on our
            servers.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-5 py-2">
          <div className="relative">
            <Avatar className="h-28 w-28 rounded-2xl ring-2 ring-border">
              <AvatarImage
                src={preview}
                alt={name || email}
                className="object-cover"
              />
              <AvatarFallback className="rounded-2xl bg-muted text-2xl font-semibold text-foreground">
                {getInitials(name, email)}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-1 -right-1 rounded-full bg-background border border-border p-2 text-muted-foreground shadow-sm">
              <Camera className="h-4 w-4" />
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handleFile}
            disabled={isUploading}
          />

          <Button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="w-full sm:w-auto"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Uploading…
              </>
            ) : (
              "Choose image"
            )}
          </Button>

          {error ? (
            <p className="text-sm text-destructive text-center">{error}</p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
