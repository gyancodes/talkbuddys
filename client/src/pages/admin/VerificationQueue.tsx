import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  Loader2,
  FileText,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function VerificationQueue() {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const fetchPending = async () => {
    try {
      setLoading(true);
      const result = await api.admin.verification.getPending();
      setDocuments(result.documents || []);
      setTotal(result.total || 0);
    } catch {
      toast({ title: "Error", description: "Failed to fetch verifications", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleReview = async (docId: string, status: "approved" | "rejected") => {
    try {
      await api.admin.verification.reviewDocument(docId, status, reviewNotes || undefined);
      toast({ title: "Success", description: `Document ${status}.` });
      setReviewingId(null);
      setReviewNotes("");
      fetchPending();
    } catch {
      toast({ title: "Error", description: "Failed to review document", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Verification Queue</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Review pending verification documents. {total} pending.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{total}</p>
              <p className="text-xs text-zinc-500">Pending Review</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Document Queue */}
      {documents.length === 0 ? (
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-12 text-center">
            <ShieldCheck className="w-12 h-12 text-green-500 mx-auto mb-3" />
            <p className="text-lg font-medium">All caught up!</p>
            <p className="text-sm text-zinc-500 mt-1">No pending verifications to review.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => (
            <Card key={doc.id} className="border-zinc-200 dark:border-zinc-800">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Document Preview */}
                  <div className="flex-shrink-0">
                    {doc.documentUrl ? (
                      doc.documentType === "voice_sample" ? (
                        <div className="w-64 h-28 flex flex-col justify-center bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 border border-zinc-200 dark:border-zinc-700">
                          <p className="text-xs font-semibold mb-2">Voice Sample</p>
                          <audio src={doc.documentUrl} controls className="w-full h-8" />
                        </div>
                      ) : (
                        <img
                          src={doc.documentUrl}
                          alt={doc.documentType}
                          className="w-40 h-28 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700"
                        />
                      )
                    ) : (
                      <div className="w-40 h-28 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                        <FileText className="w-8 h-8 text-zinc-400" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={doc.userImage || `https://ui-avatars.com/api/?name=${encodeURIComponent(doc.userName)}&background=random`}
                        alt={doc.userName}
                        className="w-8 h-8 rounded-full"
                      />
                      <div>
                        <p className="font-medium">{doc.userName}</p>
                        <p className="text-xs text-zinc-400">{doc.userEmail}</p>
                      </div>
                    </div>
                    <div className="flex gap-4 text-sm text-zinc-500">
                      <span>Type: <strong className="text-zinc-700 dark:text-zinc-300">{doc.documentType.replace(/_/g, " ")}</strong></span>
                      <span>Submitted: {new Date(doc.createdAt).toLocaleDateString()}</span>
                    </div>

                    {/* Review Notes */}
                    {reviewingId === doc.id && (
                      <div className="mt-3">
                        <Textarea
                          placeholder="Add review notes (required for rejection)..."
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          className="mb-2"
                          rows={2}
                        />
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-2 min-w-[140px]">
                    {reviewingId === doc.id ? (
                      <>
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => handleReview(doc.id, "approved")}
                        >
                          <CheckCircle className="w-4 h-4 mr-2" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleReview(doc.id, "rejected")}
                          disabled={!reviewNotes.trim()}
                        >
                          <XCircle className="w-4 h-4 mr-2" /> Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setReviewingId(null); setReviewNotes(""); }}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReviewingId(doc.id)}
                      >
                        Review
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
