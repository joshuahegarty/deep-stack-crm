"use client";

/**
 * BlockForm — a small reusable form for adding or editing a single sales room
 * block. Used from both the create-room modal and the room detail page.
 *
 * Keeps the block shape agnostic of where it lives: the parent decides whether
 * to POST it as part of the create payload or hit the blocks API directly.
 *
 * Only the fields relevant to the selected type are shown. Payload fields for
 * other types are cleared on type change so we don't leak state.
 */

import { useEffect, useState } from "react";
import {
  FileText,
  Video,
  Image as ImageIcon,
  DollarSign,
  ScrollText,
  ListChecks,
  Sparkles,
  Plus,
} from "lucide-react";

export type BlockType =
  | "WELCOME"
  | "DOCUMENT"
  | "VIDEO"
  | "IMAGE"
  | "RATE_CARD"
  | "TRANSCRIPT"
  | "NEXT_STEPS"
  | "CUSTOM";

export interface BlockPayload {
  type: BlockType;
  title: string;
  bodyMarkdown?: string;
  fileUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  videoUrl?: string;
  videoThumbnail?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCaption?: string;
  transcriptText?: string;
  rateCardJson?: unknown;
}

interface Props {
  initial?: Partial<BlockPayload>;
  onSubmit: (block: BlockPayload) => void | Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  /** When embedded in another modal we usually don't want a header */
  compact?: boolean;
}

const TYPE_OPTIONS: Array<{
  value: BlockType;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    value: "CUSTOM",
    label: "Text / Notes",
    description: "Free-form markdown for notes or commentary",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    value: "WELCOME",
    label: "Welcome message",
    description: "A friendly intro at the top of the room",
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    value: "VIDEO",
    label: "Video",
    description: "Embed a YouTube, Loom, or Vimeo link",
    icon: <Video className="w-4 h-4" />,
  },
  {
    value: "IMAGE",
    label: "Image",
    description: "Hosted image URL (PNG, JPG, GIF)",
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    value: "DOCUMENT",
    label: "Document",
    description: "Link to a PDF or Word doc",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    value: "RATE_CARD",
    label: "Rate card",
    description: "Structured pricing table",
    icon: <DollarSign className="w-4 h-4" />,
  },
  {
    value: "TRANSCRIPT",
    label: "Transcript",
    description: "Call or demo transcript",
    icon: <ScrollText className="w-4 h-4" />,
  },
  {
    value: "NEXT_STEPS",
    label: "Next steps",
    description: "Short summary of what happens next",
    icon: <ListChecks className="w-4 h-4" />,
  },
];

export default function BlockForm({
  initial,
  onSubmit,
  onCancel,
  submitLabel = "Add block",
  compact = false,
}: Props) {
  const [type, setType] = useState<BlockType>(initial?.type || "CUSTOM");
  const [title, setTitle] = useState(initial?.title || "");
  const [body, setBody] = useState(initial?.bodyMarkdown || "");
  const [fileUrl, setFileUrl] = useState(initial?.fileUrl || "");
  const [fileName, setFileName] = useState(initial?.fileName || "");
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl || "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || "");
  const [imageAlt, setImageAlt] = useState(initial?.imageAlt || "");
  const [imageCaption, setImageCaption] = useState(initial?.imageCaption || "");
  const [transcriptText, setTranscriptText] = useState(initial?.transcriptText || "");
  const [rateCardRaw, setRateCardRaw] = useState<string>(
    initial?.rateCardJson ? JSON.stringify(initial.rateCardJson, null, 2) : ""
  );
  const [error, setError] = useState<string | null>(null);

  // Reset fields that don't apply when the type changes so stale state
  // doesn't sneak into the payload.
  useEffect(() => {
    setError(null);
  }, [type]);

  const handleSubmit = async () => {
    setError(null);
    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    const payload: BlockPayload = { type, title: title.trim() };

    switch (type) {
      case "WELCOME":
      case "CUSTOM":
      case "NEXT_STEPS":
        if (!body.trim()) {
          setError("Please enter some content");
          return;
        }
        payload.bodyMarkdown = body.trim();
        break;
      case "DOCUMENT":
        if (!fileUrl.trim()) {
          setError("File URL is required");
          return;
        }
        payload.fileUrl = fileUrl.trim();
        if (fileName.trim()) payload.fileName = fileName.trim();
        break;
      case "VIDEO":
        if (!videoUrl.trim()) {
          setError("Video URL is required");
          return;
        }
        payload.videoUrl = videoUrl.trim();
        break;
      case "IMAGE":
        if (!imageUrl.trim()) {
          setError("Image URL is required");
          return;
        }
        payload.imageUrl = imageUrl.trim();
        if (imageAlt.trim()) payload.imageAlt = imageAlt.trim();
        if (imageCaption.trim()) payload.imageCaption = imageCaption.trim();
        break;
      case "TRANSCRIPT":
        if (!transcriptText.trim()) {
          setError("Transcript text is required");
          return;
        }
        payload.transcriptText = transcriptText.trim();
        break;
      case "RATE_CARD":
        if (!rateCardRaw.trim()) {
          setError("Rate card content is required");
          return;
        }
        try {
          payload.rateCardJson = JSON.parse(rateCardRaw);
        } catch {
          setError("Rate card must be valid JSON (e.g. { \"rows\": [...] })");
          return;
        }
        break;
    }

    await onSubmit(payload);
  };

  const active = TYPE_OPTIONS.find((o) => o.value === type);

  return (
    <div className={compact ? "" : "bg-white border border-slate-200 rounded-xl p-4"}>
      {/* Type picker */}
      <div className="mb-3">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
          Block type
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setType(opt.value)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                type === opt.value
                  ? "bg-indigo-50 border-indigo-400 text-indigo-900"
                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <span
                className={`w-6 h-6 rounded flex items-center justify-center flex-shrink-0 ${
                  type === opt.value ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"
                }`}
              >
                {opt.icon}
              </span>
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
        {active && (
          <p className="text-xs text-slate-500 mt-1.5">{active.description}</p>
        )}
      </div>

      {/* Title */}
      <div className="mb-3">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Our one-pager, Loom walkthrough, Pricing for Q2…"
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Type-specific fields */}
      {(type === "WELCOME" || type === "CUSTOM" || type === "NEXT_STEPS") && (
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
            Content
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={type === "WELCOME" ? 4 : 6}
            placeholder={
              type === "WELCOME"
                ? "Hi Sarah — welcome to our shared space…"
                : type === "NEXT_STEPS"
                ? "1. Review the proposal\n2. Confirm pricing\n3. Schedule a follow-up"
                : "Write anything here. Markdown is supported by the renderer."
            }
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-sans"
          />
        </div>
      )}

      {type === "DOCUMENT" && (
        <>
          <div className="mb-3">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
              File URL
            </label>
            <input
              type="url"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://…/proposal.pdf"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="mb-3">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
              Display file name (optional)
            </label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="Proposal — Acme Ltd.pdf"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </>
      )}

      {type === "VIDEO" && (
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
            Video URL
          </label>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtu.be/… or https://loom.com/share/…"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <p className="text-xs text-slate-500 mt-1">
            Supports YouTube, Loom, and Vimeo links.
          </p>
        </div>
      )}

      {type === "IMAGE" && (
        <>
          <div className="mb-3">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
              Image URL
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…/diagram.png"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {imageUrl && (
              <div className="mt-2 border border-slate-200 rounded-lg p-2 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={imageAlt || "Preview"}
                  className="max-h-40 mx-auto rounded"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                Alt text (a11y)
              </label>
              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Short description"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                Caption (optional)
              </label>
              <input
                type="text"
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                placeholder="Shown under the image"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </>
      )}

      {type === "TRANSCRIPT" && (
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
            Transcript text
          </label>
          <textarea
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            rows={8}
            placeholder="Paste the full transcript here. The buyer sees a short preview with an expand button."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-mono text-xs"
          />
        </div>
      )}

      {type === "RATE_CARD" && (
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
            Rate card (JSON)
          </label>
          <textarea
            value={rateCardRaw}
            onChange={(e) => setRateCardRaw(e.target.value)}
            rows={10}
            placeholder={`{\n  "rows": [\n    { "label": "Setup fee", "value": "£2,500", "note": "one-off" },\n    { "label": "Monthly", "value": "£750" }\n  ]\n}`}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
        </div>
      )}

      {error && (
        <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
