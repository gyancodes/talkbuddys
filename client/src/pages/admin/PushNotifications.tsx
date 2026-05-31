import { useState } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Send, Loader2, Image } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type TargetType = "all" | "role" | "user";

export default function PushNotifications() {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);
  const [targetType, setTargetType] = useState<TargetType>("all");
  const [targetRole, setTargetRole] = useState<string>("user");
  const [targetUserId, setTargetUserId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const reset = () => {
    setTitle("");
    setBody("");
    setImageUrl("");
    setTargetUserId("");
    setTargetType("all");
    setTargetRole("user");
  };

  const handleSend = async () => {
    if (!title.trim() || !body.trim()) {
      toast({
        title: "Validation Error",
        description: "Title and body are required.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);
    try {
      const payload: any = {
        type: "admin_broadcast",
        title: title.trim(),
        body: body.trim(),
      };

      if (imageUrl.trim()) {
        payload.imageUrl = imageUrl.trim();
      }

      if (targetType === "role") {
        payload.role = targetRole;
      } else if (targetType === "user") {
        if (!targetUserId.trim()) {
          toast({
            title: "Validation Error",
            description: "User ID is required when targeting a specific user.",
            variant: "destructive",
          });
          setSending(false);
          return;
        }
        payload.userId = targetUserId.trim();
      } else {
        payload.broadcast = true;
      }

      const delivery = await api.admin.sendPush(payload);

      if (delivery.devices === 0) {
        toast({
          title: "No Devices Registered",
          description:
            "No Android/iOS devices have registered an FCM token for this target. The native app must call POST /api/push/subscribe after login.",
          variant: "destructive",
        });
        return;
      }

      if (delivery.sent === 0) {
        toast({
          title: "Delivery Failed",
          description: `Found ${delivery.devices} device(s) but FCM delivery failed for all. Check server logs and Firebase credentials.`,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Notification Sent",
        description: `Delivered to ${delivery.sent} of ${delivery.devices} device(s)${
          delivery.failed > 0 ? ` (${delivery.failed} failed)` : ""
        }.`,
      });
      reset();
    } catch (err: any) {
      toast({
        title: "Failed to Send",
        description: err?.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Push Notifications</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Send bulk push notifications to users, roles, or individuals.
        </p>
      </div>

      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Send className="w-5 h-5" />
            Compose Notification
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Target Audience */}
          <div className="space-y-2">
            <Label>Target Audience</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={targetType === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setTargetType("all")}
              >
                All Users
              </Button>
              <Button
                type="button"
                variant={targetType === "role" ? "default" : "outline"}
                size="sm"
                onClick={() => setTargetType("role")}
              >
                By Role
              </Button>
              <Button
                type="button"
                variant={targetType === "user" ? "default" : "outline"}
                size="sm"
                onClick={() => setTargetType("user")}
              >
                Specific User
              </Button>
            </div>
            {targetType === "role" && (
              <Select value={targetRole} onValueChange={setTargetRole}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Users</SelectItem>
                  <SelectItem value="companion">Companions</SelectItem>
                  <SelectItem value="admin">Admins</SelectItem>
                </SelectContent>
              </Select>
            )}
            {targetType === "user" && (
              <Input
                placeholder="Enter user ID"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
              />
            )}
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Notification Title</Label>
            <Input
              id="title"
              placeholder="e.g. Special Offer Just for You"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Body */}
          <div className="space-y-2">
            <Label htmlFor="body">Notification Body</Label>
            <Textarea
              id="body"
              placeholder="Enter your notification message..."
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          {/* Image URL */}
          <div className="space-y-2">
            <Label htmlFor="imageUrl">
              <span className="flex items-center gap-1.5">
                <Image className="w-4 h-4" />
                Image URL (optional)
              </span>
            </Label>
            <Input
              id="imageUrl"
              placeholder="https://example.com/notification-image.png"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </div>

          {/* Send Button */}
          <div className="pt-2 flex gap-3">
            <Button
              onClick={handleSend}
              disabled={sending || !title.trim() || !body.trim()}
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              {sending ? "Sending..." : "Send Notification"}
            </Button>
            <Button variant="outline" onClick={reset} disabled={sending}>
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
