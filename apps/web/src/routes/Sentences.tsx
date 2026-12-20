/** Sentences: pendiente. Mientras tanto, Look up muestra frases palabra por palabra. */
import { Link } from "@tanstack/react-router";
import { MessageSquareText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Sentences() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Sentences</h1>
      <Card className="max-w-2xl space-y-3" data-testid="sentences-pending">
        <MessageSquareText aria-hidden className="h-8 w-8 text-teal-700" />
        <h2 className="text-xl font-semibold">Coming soon</h2>
        <p className="text-muted">ASL sentences have their own word order, facial grammar and use of space. This section will teach them once the words are solid.</p>
        <p className="text-sm text-muted">Meanwhile you can see a sentence signed word by word (not ASL grammar):</p>
        <Link to="/look-up" className={buttonVariants({ variant: "outline" })}>Word-by-word preview</Link>
      </Card>
    </div>
  );
}
