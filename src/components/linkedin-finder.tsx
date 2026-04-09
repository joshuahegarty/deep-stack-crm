"use client";

import { useState, useEffect } from "react";
import {
  X,
  Search,
  ExternalLink,
  Loader2,
  CheckCircle2,
  ArrowRight,
  User,
  Link2,
  Globe,
  Copy,
  Check,
} from "lucide-react";

interface PredictedProfile {
  url: string;
  slug: string;
  pattern: string;
}

interface SearchData {
  predictions: PredictedProfile[];
  searchUrl: string;
  googleSearchUrl: string;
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
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState("");
  const [copied, setCopied] = useState(false);

  // Auto-search when panel opens
  useEffect(() => {
    if (open && firstName && lastName) {
      handleSearch();
    }
    if (!open) {
      setData(null);
      setSelectedUrl(null);
      setManualUrl("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSearch = async () => {
    const name = `${firstName} ${lastName}`.trim();
    if (!name) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({ name });
      if (company) params.set("company", company);
      if (jobTitle) params.set("jobTitle", jobTitle);

      const res = await fetch(`/api/linkedin-search?${params}`);
      if (res.ok) {
        const result = await res.json();
        setData(result);
      }
    } catch (err) {
      console.error("LinkedIn search failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (url: string) => {
    setSelectedUrl(url);
    onSelect(url);
  };

  const copySearchName = () => {
    const text = [firstName, lastName, company, jobTitle].filter(Boolean).join(" ");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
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
                {firstName} {lastName}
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
            <button
              onClick={copySearchName}
              className="text-xs px-2.5 py-1 rounded-full bg-slate-50 text-slate-500 font-medium hover:bg-slate-100 transition-colors flex items-center gap-1"
              title="Copy search terms to clipboard"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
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
              <p className="text-sm text-slate-600 font-medium">Preparing search...</p>
            </div>
          )}

          {!loading && data && (
            <>
              {/* Primary action — search on LinkedIn */}
              <div className="mb-6">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Search LinkedIn
                </p>
                <a
                  href={data.searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3.5 px-4 rounded-xl bg-[#0077B5] text-white hover:bg-[#005f8f] transition-colors font-semibold text-sm shadow-lg shadow-blue-500/20"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                  Search on LinkedIn
                  <ExternalLink className="w-4 h-4" />
                </a>
                <a
                  href={data.googleSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full mt-2 py-2.5 px-4 rounded-lg border-2 border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 transition-colors font-medium text-sm"
                >
                  <Globe className="w-4 h-4" />
                  Search on Google
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Predicted URLs */}
              {data.predictions.length > 0 && (
                <div className="mb-6">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                    Likely profile URLs
                  </p>
                  <p className="text-xs text-slate-400 mb-3">
                    Click to select if correct, or search LinkedIn above to find the right profile
                  </p>
                  <div className="space-y-2">
                    {data.predictions.map((prediction, idx) => {
                      const isSelected = selectedUrl === prediction.url;
                      const isPrimary = idx === 0;
                      return (
                        <div
                          key={prediction.slug}
                          className={`rounded-lg border-2 p-3 transition-all cursor-pointer ${
                            isSelected
                              ? "border-green-400 bg-green-50"
                              : isPrimary
                                ? "border-[#0077B5]/30 bg-blue-50/30 hover:border-[#0077B5]"
                                : "border-slate-200 hover:border-slate-300"
                          }`}
                          onClick={() => handleSelect(prediction.url)}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                              isSelected
                                ? "bg-green-500"
                                : isPrimary
                                  ? "bg-[#0077B5]"
                                  : "bg-slate-300"
                            }`}>
                              {isSelected ? (
                                <CheckCircle2 className="w-5 h-5 text-white" />
                              ) : (
                                <User className="w-4 h-4 text-white" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-slate-800 truncate">
                                  linkedin.com/in/{prediction.slug}
                                </p>
                                {isPrimary && !isSelected && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 flex-shrink-0">
                                    Most likely
                                  </span>
                                )}
                              </div>
                            </div>
                            <a
                              href={prediction.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0077B5] hover:text-[#005f8f] p-1"
                              onClick={(e) => e.stopPropagation()}
                              title="Open in new tab"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Manual URL input */}
              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Paste LinkedIn URL
                </p>
                <p className="text-xs text-slate-400 mb-2">
                  Found the profile? Copy the URL from LinkedIn and paste it here
                </p>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="url"
                      value={manualUrl}
                      onChange={(e) => setManualUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0077B5] focus:border-transparent"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && manualUrl.trim()) {
                          handleSelect(manualUrl.trim());
                        }
                      }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      if (manualUrl.trim()) handleSelect(manualUrl.trim());
                    }}
                    disabled={!manualUrl.trim()}
                    className="px-5 py-2.5 bg-[#0077B5] text-white rounded-lg hover:bg-[#005f8f] transition-colors text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Save
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Initial state before search */}
          {!loading && !data && (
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
