import { Link } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { NOINDEX_NOFOLLOW_ROBOTS, useSeo } from "@/lib/seo";

export default function NotFound() {
  // No canonical URL is declared for a 404 — `useSeo` removes the tag instead.
  useSeo({
    title: "Page Not Found (404) — TalkBuddys",
    description:
      "The page you were looking for does not exist. Head back to TalkBuddys to start a voice or video call with a verified companion.",
    robots: NOINDEX_NOFOLLOW_ROBOTS,
  });

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background text-foreground">
      <Card className="w-full max-w-md mx-4 border-border">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-foreground">
              Page not found
            </h1>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            We couldn&apos;t find that page. It may have been moved, or the link
            might be out of date.
          </p>

          <p className="mt-4 text-sm text-muted-foreground">
            Try the{" "}
            <Link
              to="/"
              className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              TalkBuddys homepage
            </Link>
            ,{" "}
            <Link
              to="/safety"
              className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              trust &amp; safety
            </Link>{" "}
            or{" "}
            <Link
              to="/login"
              className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              log in
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
