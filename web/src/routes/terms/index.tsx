import { createFileRoute } from '@tanstack/react-router';
import { TermsContent } from '@/components/TermsContent';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/ui/footer';

export const Route = createFileRoute('/terms/')({
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col mt-10">
      <div className="flex pt-6">
        <Navbar />
      </div>
      <main className="flex-1 flex justify-center px-4 py-12">
        <TermsContent />
      </main>
      <Footer />
    </div>
  );
}