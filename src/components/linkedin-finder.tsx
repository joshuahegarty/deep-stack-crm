"use client";

import { useState, useEffect } from "react";
import {
  X,
  Search,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  User,
} from "lucide-react";

interface LinkedInResult {
  name: string;
  title: string;
  url: string;
  snippet: string;
  confidence: "high" | "medium" | "low";
}

interface LinkedInFinderProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  firstName: string;
  lastName: string;
  company?: string;
  jobTitle?: string;
  currentLinkedIn?: string;
}

export default function LinkedInFinder({
  open,
  onClose,
  onSelect,
  firstName,
  lastName,
  company,
  jobTitle,
  currentLinkedIn,
}: LinkedInFinderProps) {
  const [results, setResults] = useState<LinkedInResult[]>([]);
  const [searchUrl, setSearchUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);

  // Auto-search when panel opens
  useEffect(() => {
    if (open && firstName && lastName) {
      handleSearch();
    }
    if (!open) {
      setResults([]);
      setSearched(false);
      setSelectedUrl(null);
      setFallback(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSearch = async () => {
    const name = `${firstName} ${lastName}`.trim();
    if (!name) return;

    setLoading(true);
    setSearched(false);
    setFallback(false);

    try {
      const params = new URLSearchParams({ name });
      if (company) params.set("company", company);
      if (jobTitle) params.set("jobTitle", jobTitle);

      const res = await fetch(`/api/linkedin-search?${params}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
        setSearchUrl(data.searchUrl || "");
        setFallback(data.fallback || false);
        setSearched(true);
      }
    } catch (err) {
      console.error("LinkedIn search failed:", err);
      setFallback(true);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (url: string) => {
    setSelectedUrl(url);
    onSelect(url);
  };

  const confidenceBadge = (confidence: "high" | "medium" | "low") => {
    if (confidence === "high")
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">
          <CheckCircle2 className="w-3 h-3" /> High match
        </span>
      );
    if (confidence === "medium")
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
          <AlertTriangle className="w-3 h-3" /> Possible match
        </span>
      );
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
        Low match
      </span>
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white shadow-2xl h-full overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 z-10">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#0077B5]" fill="currentColor">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
                Find on LinkedIn
              </h3>
              <p className="text-sm text-slate-500">
                Searching for {firstName} {lastName}
                {company ? ` at ${company}` : ""}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Search context tags */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
              {firstName} {lastName}
            </span>
            {company && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium">
                {company}
              </span>
            )}
            {jobTitle && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 font-medium">
                {jobTitle}
              </span>
            )}
          </div>

          {/* Current LinkedIn */}
          {currentLinkedIn && (
            <div className="mt-3 p-2.5 rounded-lg bg-green-50 border border-green-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-green-800">Currently linked</p>
                <a
                  href={currentLinkedIn}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-green-600 hover:underline truncate block"
                >
                  {currentLinkedIn}
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-[#0077B5] animate-spin mb-4" />
              <p className="text-sm text-slate-600 font-medium">Searching LinkedIn profiles...</p>
              <p className="text-xs text-slate-400 mt-1">This may take a few seconds</p>
            </div>
          )}

          {/* Results */}
          {!loading && searched && (
            <>
              {results.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                    {results.length} profile{results.length !== 1 ? "s" : ""} found
                  </p>

                  {results.map((result, idx) => {
                    const isSelected = selectedUrl === result.url;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border-2 p-4 transition-all cursor-pointer hover:shadow-md ${
                          isSelected
                            ? "border-green-400 bg-green-50 shadow-md"
                            : "border-slate-200 bg-white hover:border-[#0077B5]"
                        }`}
                        onClick={() => handleSelect(result.url)}
                      >
                        <div className="flex items-start gap-3">
                          {/* Avatar placeholder */}
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0077B5] to-[#00a0dc] flex items-center justify-center flex-shrink-0">
                            <User className="w-6 h-6 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="text-sm font-bold text-slate-900 truncate">
                                {result.name}
                              </h4>
                              {confidenceBadge(result.confidence)}
                            </div>
                            <p className="text-xs text-slate-600 mb-1 line-clamp-2">
                              {result.title}
                            </p>
                            {result.snippet && (
                              <p className="text-[11px] text-slate-400 line-clamp-2">
                                {result.snippet}
                              </p>
                            )}
                            <a
                              href={result.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#0077B5] hover:underline mt-2 font-medium"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="w-3 h-3" />
                              View on LinkedIn
                            </a>
                          </div>
                          {isSelected && (
                            <CheckCircle2 className="w-6 h-6 text-green-500 flex-shrink-0" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-700 mb-1">
                    {fallback ? "Couldn't reach search results" : "No profiles found"}
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    {fallback
                      ? "Try searching directly on LinkedIn"
                      : "Try searching manually on LinkedIn with different keywords"}
                  </p>
                </div>
              )}

              {/* Always show LinkedIn search link */}
              {searchUrl && (
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <a
                    href={searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-lg border-2 border-[#0077B5] text-[#0077B5] hover:bg-[#0077B5] hover:text-white transition-colors font-semibold text-sm"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                    </svg>
                    Search on LinkedIn
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              )}

              {/* Manual URL input */}
              <div className="mt-4">
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Or paste a LinkedIn URL manually
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0077B5]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const val = (e.target as HTMLInputElement).value.trim();
                        if (val) handleSelect(val);
                      }
                    }}
                  />
                  <button
                    onClick={(e) => {
                      const input = (e.currentTarget.previousElementSibling as HTMLInputElement);
                      const val = input?.value?.trim();
                      if (val) handleSelect(val);
                    }}
                    className="px-4 py-2 bg-[#0077B5] text-white rounded-lg hover:bg-[#005f8f] transition-colors text-sm font-medium"
                  >
                    Save
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Retry button if not searching */}
          {!loading && !searched && (
            <div className="text-center py-12">
              <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm text-slate-600 mb-4">
                Search for {firstName} {lastName} on LinkedIn
              </p>
              <button
                onClick={handleSearch}
                className="px-6 py-2.5 bg-[#0077B5] text-white rounded-lg hover:bg-[#005f8f] transition-colors font-medium text-sm"
              >
                <Search className="w-4 h-4 inline mr-2" />
                Search LinkedIn
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
