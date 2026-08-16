import { ScrollText, ExternalLink } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from '@tanstack/react-router';
import { TERMS_VERSION, TERMS_EFFECTIVE_DATE } from '@/components/TermsContent';

export default function TermsSettings() {
  return (
    <div>
      <span className="font-extralight text-2xl">Terms and Conditions</span>

      <Card className="mt-6 p-6 bg-card max-w-4xl">
        <CardTitle className="flex flex-row items-center gap-1 text-lg font-semibold mb-4">
          <ScrollText className="text-chart-1 dark:text-orange-500" />
          Current Terms
        </CardTitle>

        <div className="flex flex-col gap-1 mb-6">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground w-32">Version</span>
            <span className="font-medium">{TERMS_VERSION}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground w-32">Effective date</span>
            <span className="font-medium">{TERMS_EFFECTIVE_DATE}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground w-32">Status</span>
            <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 font-medium text-xs bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-2 py-0.5 rounded-full">
              Accepted
            </span>
          </div>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="cursor-pointer"
        >
          <Link to="/terms">
            <ExternalLink className="h-4 w-4 mr-2" />
            Read Terms and Conditions
          </Link>
        </Button>
      </Card>
    </div>
  );
}