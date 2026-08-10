import type { ResearchSource } from "@/lib/types";
import { safeExternalUrl } from "@/lib/safe-url";
import { ExternalLink } from "lucide-react";

export function ResearchSources({ sources }: { sources?: ResearchSource[] }) {
  const safeSources = (sources ?? [])
    .map((source) => ({ ...source, url: safeExternalUrl(source.url) }))
    .filter((source) => source.url);

  if (safeSources.length === 0) return null;

  return (
    <section aria-labelledby="research-sources-heading" className="space-y-2">
      <h3 id="research-sources-heading" className="text-sm font-medium">
        AI research sources
      </h3>
      <ul className="space-y-1.5 text-sm">
        {safeSources.map((source, index) => (
          <li key={`${source.url}-${index}`}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
            >
              {source.title || new URL(source.url).hostname}
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
