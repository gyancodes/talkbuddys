import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AdminSetting {
  id: string;
  key: string;
  value: any;
  updatedBy: string | null;
  updatedAt: string;
}

export default function AdminSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<AdminSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await api.admin.settings.getAll();
        setSettings(data);
        const values: Record<string, string> = {};
        data.forEach((s: AdminSetting) => {
          values[s.key] = JSON.stringify(s.value);
        });
        setEditValues(values);
      } catch {
        toast({ title: "Error", description: "Failed to fetch settings", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [toast]);

  const handleSave = async (key: string) => {
    try {
      setSaving(key);
      const value = JSON.parse(editValues[key]);
      await api.admin.settings.update(key, value);
      toast({ title: "Setting updated", description: `${key} has been updated.` });
    } catch {
      toast({ title: "Error", description: "Failed to update setting. Check JSON format.", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  const settingLabels: Record<string, { label: string; description: string }> = {
    commission_rate: { label: "Commission Rate", description: "Platform commission percentage on each session" },
    min_payout_amount: { label: "Minimum Payout Amount", description: "Minimum amount required for companion payout" },
    session_timeout_seconds: { label: "Session Timeout", description: "Seconds before an unanswered call times out" },
    max_session_duration_seconds: { label: "Max Session Duration", description: "Maximum allowed session duration in seconds" },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Configure platform-wide settings and parameters.
        </p>
      </div>

      <div className="space-y-4">
        {settings.map((setting) => {
          const meta = settingLabels[setting.key] || { label: setting.key, description: "" };
          return (
            <Card key={setting.key} className="border-zinc-200 dark:border-zinc-800">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Settings className="w-4 h-4 text-zinc-400" />
                      <h3 className="font-medium">{meta.label}</h3>
                    </div>
                    <p className="text-xs text-zinc-500 mb-3">{meta.description}</p>
                    <Input
                      value={editValues[setting.key] || ""}
                      onChange={(e) =>
                        setEditValues({ ...editValues, [setting.key]: e.target.value })
                      }
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-zinc-400 mt-1">
                      Last updated: {new Date(setting.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleSave(setting.key)}
                    disabled={saving === setting.key}
                  >
                    {saving === setting.key ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {settings.length === 0 && (
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-12 text-center text-zinc-400">
              No settings configured yet. Run the database migration to seed default settings.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
