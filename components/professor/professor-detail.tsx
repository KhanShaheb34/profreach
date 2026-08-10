"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { useStorage } from "@/hooks/use-storage";
import { getProfessor } from "@/lib/storage";
import { ProfessorInfoPanel } from "./professor-info-panel";
import { EmailDraftSection } from "./email-draft-section";
import { ChatSection } from "./chat-section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export function ProfessorDetail({ id }: { id: string }) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const getProf = useCallback(() => getProfessor(id), [id]);
  const professor = useStorage(getProf);

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[400px]" />
      </div>
    );
  }

  if (!professor) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h2 className="text-lg font-medium">Professor not found</h2>
        <p className="text-sm text-muted-foreground mt-1">This professor may have been deleted.</p>
        <Button variant="outline" className="mt-4" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard" aria-label="Back to dashboard">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{professor.name}</h1>
          <p className="text-muted-foreground">
            {professor.university}
            {professor.department && ` — ${professor.department}`}
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <ProfessorInfoPanel professor={professor} />
        <EmailDraftSection professor={professor} />
      </div>

      {/* Floating chat overlay */}
      <ChatSection professor={professor} />
    </div>
  );
}
