import { useState } from "react";
import { Star, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ReviewWidgetProps {
  targetId: string;
  targetName: string;
  callSessionId?: string;
  onComplete?: () => void;
}

export function ReviewWidget({ targetId, targetName, callSessionId, onComplete }: ReviewWidgetProps) {
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (rating === 0) {
      toast({ title: "Select a rating", description: "Please select at least 1 star.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      await api.reviews.create(targetId, rating, comment || undefined, callSessionId);
      setSubmitted(true);
      toast({ title: "Review submitted", description: `You rated ${targetName} ${rating} stars.` });
      onComplete?.();
    } catch (error: unknown) {
      toast({
        title: "Failed to submit review",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="text-center py-6">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 mb-3">
          <Star className="w-6 h-6 text-emerald-600 dark:text-emerald-400 fill-current" />
        </div>
        <p className="font-semibold text-slate-900 dark:text-white">Thank you!</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Your review has been submitted.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Rate your call with {targetName}</p>
      </div>

      <div className="flex justify-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onMouseEnter={() => setHoveredStar(star)}
            onMouseLeave={() => setHoveredStar(0)}
            onClick={() => setRating(star)}
            className="p-1 transition-transform hover:scale-110"
          >
            <Star
              className={cn(
                "w-8 h-8 transition-colors",
                star <= (hoveredStar || rating)
                  ? "fill-amber-400 text-amber-400"
                  : "text-slate-300 dark:text-slate-600",
              )}
            />
          </button>
        ))}
      </div>

      <Textarea
        placeholder="Share your experience (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="min-h-[80px]"
        disabled={isSubmitting}
      />

      <Button
        onClick={handleSubmit}
        disabled={isSubmitting || rating === 0}
        className="w-full"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Submitting...
          </>
        ) : (
          "Submit Review"
        )}
      </Button>
    </div>
  );
}
