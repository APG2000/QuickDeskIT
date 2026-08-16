import {QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { NuqsAdapter } from 'nuqs/adapters/tanstack-router'
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/lib/theme-provider";

export function Providers({ children }: { children: React.ReactNode }) {
    const queryClient = new QueryClient();
    return (
        <ThemeProvider defaultTheme="light" storageKey="theme">
            <NuqsAdapter>
                <QueryClientProvider client={queryClient}>
                    {children}
                </QueryClientProvider>
                <Toaster />
            </NuqsAdapter>
        </ThemeProvider>
    );
}