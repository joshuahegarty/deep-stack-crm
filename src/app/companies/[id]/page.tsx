"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  ChevronLeft,
  Globe,
  Phone,
  Mail,
  Plus,
  Star,
  ExternalLink,
  Activity,
  MessageSquare,
  Calendar,
  Package,
  Truck,
  Tag,
  User,
  Sparkles,
  Check,
  AlertTriangle,
  ChevronRight,
  Building2,
  TrendingUp,
  Hash,
  MapPin,
  Clock,
  Copy,
  UserCheck,
  X,
  Edit3,
  Save,
  Trash2,
  CheckCircle,
  CalendarClock,
  RotateCcw,
  UserCircle2,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  jobTitle?: string;
  isPrimaryContact: boolean;
  isDecisionMaker: boolean;
  status: string;
}

interface Deal {
  id: string;
  title: string;
  value?: number;
  demoCompleted: "NOT_SET" | "YES" | "NO" | "SKIPPED";
  stage: {
    id: string;
    name: string;
  };
}

interface ActivityItem {
  id: string;
  type: string;
  subject: string;
  description?: string;
  dueDate?: string;
  completedAt?: string;
  createdAt: string;
}

interface Note {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  author?: {
    name: string;
  };
}

interface CompanyTag {
  id: string;
  tag: {
    id: string;
    name: string;
    colour: string;
  };
}

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  registrationNumber?: string;
  vatNumber?: string;
  website?: string;
  linkedIn?: string;
  industry?: string;
  annualRevenue?:
    | "UNDER_100K"
    | "FROM_100K_TO_500K"
    | "FROM_500K_TO_1M"
    | "FROM_1M_TO_5M"
    | "FROM_5M_TO_10M"
    | "FROM_10M_TO_50M"
    | "OVER_50M";
  size?: "SOLE_TRADER" | "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
  mainPhone?: string;
  mainEmail?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  country?: string;
  status: string;
  leadPriority?: "HIGH" | "MEDIUM" | "LOW";
  source?: string;
  description?: string;
  ecommercePlatforms?: string[];
  currentCouriers?: string[];
  competitorPricing?: string;
  createdAt: string;
  contacts?: Contact[];
  deals?: Deal[];
  activities?: ActivityItem[];
  notes?: Note[];
  tags?: CompanyTag[];
  owner?: {
    id: string;
    name: string;
  } | null;
}

const AVATAR_GRADIENTS = [
  "from-indigo-500 to-purple-600",
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-blue-500 to-cyan-600",
  "from-violet-500 to-fuchsia-600",
  "from-red-500 to-rose-600",
  "from-sky-500 to-blue-600",
];

const ACTIVITY_TYPES = [
  { value: "CALL", label: "Call", icon: "phone" },
  { value: "EMAIL", label: "Email", icon: "mail" },
  { value: "MEETING", label: "Meeting", icon: "calendar" },
  { value: "TASK", label: "Task", icon: "activity" },
  { value: "FOLLOW_UP", label: "Follow Up", icon: "calendar" },
  { value: "NOTE", label: "Note", icon: "message" },
];

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const companyId = params.id as string;

  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);
  const [enrichResult, setEnrichResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [salesUsers, setSalesUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [updatingOwner, setUpdatingOwner] = useState(false);

  // Activity form state
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activitySaving, setActivitySaving] = useState(false);
  const [activityForm, setActivityForm] = useState({
    type: "CALL",
    subject: "",
    description: "",
    dueDate: "",
    dueTime: "",
  });

  // New-contact modal state
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactSaving, setContactSaving] = useState(false);
  const [contactForm, setContactForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    mobile: "",
    jobTitle: "",
    department: "",
    isPrimaryContact: false,
    isDecisionMaker: false,
  });

  // Note form state
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteContent, setNoteContent] = useState("");

  // Note editing state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState("");
  const [noteEditSaving, setNoteEditSaving] = useState(false);

  // AI suggestion state
  const [aiSuggestions, setAiSuggestions] = useState<{
    actions: Array<{
      type: string;
      subject: string;
      description: string;
      urgency: "high" | "medium" | "low";
      suggestedDays?: number;
    }>;
    reasoning: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [creatingFromSuggestion, setCreatingFromSuggestion] = useState<number | null>(null);

  // Activity reschedule state
  const [reschedulingActivityId, setReschedulingActivityId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");

  // Current user
  const [currentUserId, setCurrentUserId] = useState<string>("");

  // Sales room buyer questions across all this company's rooms
  interface BuyerQuestion {
    id: string;
    body: string;
    createdAt: string;
    readBySellerAt: string | null;
    visitor: { name: string | null; email: string | null; jobTitle: string | null } | null;
    room: { id: string; slug: string; title: string } | null;
  }
  const [buyerQuestions, setBuyerQuestions] = useState<BuyerQuestion[]>([]);
  const [unreadQuestions, setUnreadQuestions] = useState(0);

  const getGradient = (id: string): string => {
    const code = id.charCodeAt(0) + (id.length > 1 ? id.charCodeAt(1) : 0);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Fetch current user ID
  useEffect(() => {
    fetch("/api/users")
      .then((res) => res.json())
      .then((users) => {
        if (Array.isArray(users) && users.length > 0) {
          setCurrentUserId(users[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const res = await fetch(`/api/companies/${companyId}`);
        if (!res.ok) throw new Error("Failed to fetch company");
        const data = await res.json();
        setCompany(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchCompany();

    // Load sales room buyer questions aggregated across rooms for this company
    fetch(`/api/companies/${companyId}/sales-room-messages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.messages)) {
          setBuyerQuestions(data.messages);
          setUnreadQuestions(data.unreadCount ?? 0);
        }
      })
      .catch(() => {});

    // Load salespeople for the owner dropdown.
    fetch("/api/users?role=SALES")
      .then((r) => (r.ok ? r.json() : []))
      .then((u) => setSalesUsers(Array.isArray(u) ? u : []))
      .catch(() => setSalesUsers([]));
  }, [companyId]);

  const handleOwnerChange = async (newOwnerId: string) => {
    if (!company) return;
    setUpdatingOwner(true);
    try {
      const res = await fetch(`/api/companies/${companyId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: newOwnerId || null }),
      });
      if (!res.ok) throw new Error("Failed to update owner");
      const updated = await res.json();
      setCompany(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update owner");
    } finally {
      setUpdatingOwner(false);
    }
  };

  // ── Activity CRUD ──
  const requiresDateTime = (type: string) => type === "CALL" || type === "MEETING";

  const buildDueDate = (type: string, dateStr: string, timeStr: string): string | undefined => {
    if (!dateStr) return undefined;
    // CALL/MEETING require explicit time; others default to 17:00
    const time = timeStr || (requiresDateTime(type) ? "" : "17:00");
    if (!time) return undefined;
    const [hours, minutes] = time.split(":").map(Number);
    const dt = new Date(dateStr);
    dt.setHours(hours, minutes, 0, 0);
    return dt.toISOString();
  };

  const isActivityFormValid = () => {
    if (!activityForm.subject.trim()) return false;
    if (requiresDateTime(activityForm.type)) {
      return !!activityForm.dueDate && !!activityForm.dueTime;
    }
    return true;
  };

  const handleCreateContact = async () => {
    if (!contactForm.firstName.trim() || !contactForm.lastName.trim()) return;
    setContactSaving(true);
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...contactForm,
          companyId: companyId,
          status: "LEAD",
        }),
      });
      if (!res.ok) throw new Error("Failed to create contact");
      // Refresh company data to show the new contact
      const refreshRes = await fetch(`/api/companies/${companyId}`);
      if (refreshRes.ok) setCompany(await refreshRes.json());
      setShowContactModal(false);
      setContactForm({
        firstName: "",
        lastName: "",
        email: "",
        mobile: "",
        jobTitle: "",
        department: "",
        isPrimaryContact: false,
        isDecisionMaker: false,
      });
    } catch (err) {
      console.error("Error creating contact:", err);
    } finally {
      setContactSaving(false);
    }
  };

  const handleCreateActivity = async () => {
    if (!isActivityFormValid() || !currentUserId) return;
    setActivitySaving(true);
    try {
      const dueDate = buildDueDate(activityForm.type, activityForm.dueDate, activityForm.dueTime);
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: activityForm.type,
          subject: activityForm.subject,
          description: activityForm.description || undefined,
          dueDate,
          companyId,
          ownerId: currentUserId,
        }),
      });
      if (!res.ok) throw new Error("Failed to create activity");
      const newActivity = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, activities: [newActivity, ...(prev.activities || [])] }
          : prev
      );
      setActivityForm({ type: "CALL", subject: "", description: "", dueDate: "", dueTime: "" });
      setShowActivityForm(false);
    } catch (err) {
      console.error("Error creating activity:", err);
    } finally {
      setActivitySaving(false);
    }
  };

  const handleCompleteActivity = async (activityId: string) => {
    try {
      const res = await fetch(`/api/activities/${activityId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedAt: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error("Failed to complete activity");
      const updated = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, activities: (prev.activities || []).map((a) => (a.id === activityId ? updated : a)) }
          : prev
      );
    } catch (err) {
      console.error("Error completing activity:", err);
    }
  };

  const handleUncompleteActivity = async (activityId: string) => {
    try {
      const res = await fetch(`/api/activities/${activityId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedAt: null }),
      });
      if (!res.ok) throw new Error("Failed to uncomplete activity");
      const updated = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, activities: (prev.activities || []).map((a) => (a.id === activityId ? updated : a)) }
          : prev
      );
    } catch (err) {
      console.error("Error uncompleting activity:", err);
    }
  };

  const handleRescheduleActivity = async (activityId: string) => {
    if (!rescheduleDate) return;
    try {
      const dateTimeStr = rescheduleTime
        ? `${rescheduleDate}T${rescheduleTime}:00`
        : `${rescheduleDate}T09:00:00`;
      const res = await fetch(`/api/activities/${activityId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueDate: new Date(dateTimeStr).toISOString() }),
      });
      if (!res.ok) throw new Error("Failed to reschedule activity");
      const updated = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, activities: (prev.activities || []).map((a) => (a.id === activityId ? updated : a)) }
          : prev
      );
      setReschedulingActivityId(null);
      setRescheduleDate("");
      setRescheduleTime("");
    } catch (err) {
      console.error("Error rescheduling activity:", err);
    }
  };

  // ── Note CRUD ──
  const handleCreateNote = async () => {
    if (!noteContent.trim() || !currentUserId) return;
    const savedNoteContent = noteContent;
    setNoteSaving(true);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: noteContent,
          companyId,
          authorId: currentUserId,
        }),
      });
      if (!res.ok) throw new Error("Failed to create note");
      const newNote = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, notes: [newNote, ...(prev.notes || [])] }
          : prev
      );
      setNoteContent("");
      setShowNoteForm(false);

      // Trigger AI analysis
      setAiLoading(true);
      setAiSuggestions(null);
      try {
        const aiRes = await fetch("/api/notes/suggest-actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteContent: savedNoteContent,
            companyName: company?.name,
            existingActivities: company?.activities?.slice(0, 5),
          }),
        });
        if (aiRes.ok) {
          const suggestions = await aiRes.json();
          if (suggestions.actions && suggestions.actions.length > 0) {
            setAiSuggestions(suggestions);
          }
        }
      } catch (aiErr) {
        console.error("AI suggestion failed:", aiErr);
      } finally {
        setAiLoading(false);
      }
    } catch (err) {
      console.error("Error creating note:", err);
    } finally {
      setNoteSaving(false);
    }
  };

  const handleCreateFromSuggestion = async (index: number) => {
    if (!currentUserId || !aiSuggestions) return;
    const action = aiSuggestions.actions[index];
    setCreatingFromSuggestion(index);
    try {
      let dueDate: string | undefined;
      if (action.suggestedDays) {
        const dt = new Date(Date.now() + action.suggestedDays * 24 * 60 * 60 * 1000);
        // Calls/meetings default to 9am on the suggested day; other tasks default to 5pm (end of working day)
        if (requiresDateTime(action.type)) {
          dt.setHours(9, 0, 0, 0);
        } else {
          dt.setHours(17, 0, 0, 0);
        }
        dueDate = dt.toISOString();
      }

      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: action.type,
          subject: action.subject,
          description: action.description,
          dueDate,
          companyId,
          ownerId: currentUserId,
        }),
      });
      if (!res.ok) throw new Error("Failed to create activity");
      const newActivity = await res.json();
      setCompany((prev) =>
        prev
          ? { ...prev, activities: [newActivity, ...(prev.activities || [])] }
          : prev
      );
      // Remove the created suggestion from the list
      setAiSuggestions((prev) => {
        if (!prev) return null;
        const remaining = prev.actions.filter((_, i) => i !== index);
        if (remaining.length === 0) return null;
        return { ...prev, actions: remaining };
      });
    } catch (err) {
      console.error("Error creating activity from suggestion:", err);
    } finally {
      setCreatingFromSuggestion(null);
    }
  };

  const handleUpdateNote = async (noteId: string) => {
    if (!editingNoteContent.trim()) return;
    setNoteEditSaving(true);
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editingNoteContent }),
      });
      if (!res.ok) throw new Error("Failed to update note");
      const updatedNote = await res.json();
      setCompany((prev) =>
        prev
          ? {
              ...prev,
              notes: (prev.notes || []).map((n) => (n.id === noteId ? updatedNote : n)),
            }
          : prev
      );
      setEditingNoteId(null);
      setEditingNoteContent("");
    } catch (err) {
      console.error("Error updating note:", err);
    } finally {
      setNoteEditSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const res = await fetch(`/api/notes/${noteId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete note");
      setCompany((prev) =>
        prev
          ? { ...prev, notes: (prev.notes || []).filter((n) => n.id !== noteId) }
          : prev
      );
    } catch (err) {
      console.error("Error deleting note:", err);
    }
  };

  // ── Enrich ──
  const handleEnrich = async () => {
    if (!company?.website) return;
    setEnriching(true);
    setEnrichResult(null);

    try {
      const enrichRes = await fetch("/api/companies/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: company.website }),
      });
      const enrichJson = await enrichRes.json();
      if (!enrichRes.ok) throw new Error(enrichJson.error || "Enrichment failed");

      const data = enrichJson.data;
      const patch: Record<string, unknown> = {};
      const tryPatch = (field: keyof Company, value: unknown) => {
        if (!value) return;
        const current = company[field];
        if (current === null || current === undefined || current === "" ||
            (Array.isArray(current) && current.length === 0)) {
          patch[field] = value;
        }
      };

      tryPatch("tradingName", data.tradingName);
      tryPatch("industry", data.industry);
      tryPatch("description", data.description);
      tryPatch("mainPhone", data.mainPhone);
      tryPatch("mainEmail", data.mainEmail);
      tryPatch("linkedIn", data.linkedIn);
      tryPatch("addressLine1", data.addressLine1);
      tryPatch("addressLine2", data.addressLine2);
      tryPatch("city", data.city);
      tryPatch("county", data.county);
      tryPatch("postcode", data.postcode);
      tryPatch("ecommercePlatforms", data.ecommercePlatforms);
      tryPatch("currentCouriers", data.currentCouriers);

      if (Object.keys(patch).length === 0) {
        setEnrichResult({ success: true, message: "All fields already populated — nothing new to add." });
        return;
      }

      const updateRes = await fetch(`/api/companies/${companyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (!updateRes.ok) throw new Error("Failed to update company with enriched data");

      const updated = await updateRes.json();
      setCompany(updated);
      setEnrichResult({ success: true, message: `Updated ${Object.keys(patch).length} field${Object.keys(patch).length !== 1 ? "s" : ""} from website.` });
    } catch (err) {
      setEnrichResult({ success: false, message: err instanceof Error ? err.message : "Enrichment failed" });
    } finally {
      setEnriching(false);
    }
  };

  const handleDemoStatusChange = async (dealId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoCompleted: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update demo status");
      setCompany((prev) => {
        if (!prev || !prev.deals) return prev;
        return {
          ...prev,
          deals: prev.deals.map((d) =>
            d.id === dealId ? { ...d, demoCompleted: newStatus as Deal["demoCompleted"] } : d
          ),
        };
      });
    } catch (err) {
      console.error("Error updating demo status:", err);
    }
  };

  // ── Helpers ──
  const getSizeLabel = (size?: Company["size"]): string => {
    const labels: Record<string, string> = {
      SOLE_TRADER: "Sole Trader",
      MICRO: "Micro (2-9)",
      SMALL: "Small (10-49)",
      MEDIUM: "Medium (50-249)",
      LARGE: "Large (250-999)",
      ENTERPRISE: "Enterprise (1,000+)",
    };
    return labels[size || ""] || "—";
  };

  const getRevenueLabel = (revenue?: Company["annualRevenue"]): string => {
    const labels: Record<string, string> = {
      UNDER_100K: "Under £100k",
      FROM_100K_TO_500K: "£100k - £500k",
      FROM_500K_TO_1M: "£500k - £1M",
      FROM_1M_TO_5M: "£1M - £5M",
      FROM_5M_TO_10M: "£5M - £10M",
      FROM_10M_TO_50M: "£10M - £50M",
      OVER_50M: "Over £50M",
    };
    return labels[revenue || ""] || "—";
  };

  const getStatusVariant = (
    status: string
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const statusMap: Record<string, "success" | "warning" | "error" | "info" | "neutral"> = {
      SUSPECT: "neutral",
      PROSPECT: "warning",
      QUALIFIED: "info",
      ONBOARDING: "info",
      CUSTOMER: "success",
      LOST: "error",
    };
    return statusMap[status] || "neutral";
  };

  const getPriorityColour = (priority?: string): string => {
    switch (priority) {
      case "HIGH": return "bg-red-50 text-red-700 border-red-200";
      case "MEDIUM": return "bg-amber-50 text-amber-700 border-amber-200";
      case "LOW": return "bg-green-50 text-green-700 border-green-200";
      default: return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  const getDemoStatusColour = (status: string): string => {
    switch (status) {
      case "YES": return "text-green-700 bg-green-50 border-green-200";
      case "NO": return "text-red-700 bg-red-50 border-red-200";
      case "SKIPPED": return "text-amber-700 bg-amber-50 border-amber-200";
      default: return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  const getDealStageColor = (stageName: string): string => {
    const name = stageName.toLowerCase();
    if (name.includes("won") || name.includes("closed")) return "bg-green-100 text-green-700";
    if (name.includes("lost")) return "bg-red-100 text-red-700";
    if (name.includes("negotiat") || name.includes("proposal")) return "bg-purple-100 text-purple-700";
    if (name.includes("demo") || name.includes("discovery")) return "bg-blue-100 text-blue-700";
    if (name.includes("qualif")) return "bg-amber-100 text-amber-700";
    return "bg-indigo-100 text-indigo-700";
  };

  const getActivityIcon = (type: string) => {
    const iconMap: Record<string, { icon: React.ReactNode; bg: string; fg: string }> = {
      CALL: { icon: <Phone className="w-3.5 h-3.5" />, bg: "bg-green-100", fg: "text-green-600" },
      EMAIL: { icon: <Mail className="w-3.5 h-3.5" />, bg: "bg-blue-100", fg: "text-blue-600" },
      MEETING: { icon: <Calendar className="w-3.5 h-3.5" />, bg: "bg-purple-100", fg: "text-purple-600" },
      NOTE: { icon: <MessageSquare className="w-3.5 h-3.5" />, bg: "bg-amber-100", fg: "text-amber-600" },
      TASK: { icon: <Activity className="w-3.5 h-3.5" />, bg: "bg-indigo-100", fg: "text-indigo-600" },
      FOLLOW_UP: { icon: <Calendar className="w-3.5 h-3.5" />, bg: "bg-rose-100", fg: "text-rose-600" },
    };
    return iconMap[type] || { icon: <Activity className="w-3.5 h-3.5" />, bg: "bg-slate-100", fg: "text-slate-600" };
  };

  const sortedContacts = (contacts: Contact[]) => {
    return [...contacts].sort((a, b) => {
      if (a.isPrimaryContact && !b.isPrimaryContact) return -1;
      if (!a.isPrimaryContact && b.isPrimaryContact) return 1;
      if (a.isDecisionMaker && !b.isDecisionMaker) return -1;
      if (!a.isDecisionMaker && b.isDecisionMaker) return 1;
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
    });
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 mb-6 animate-pulse">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-slate-200" />
            <div className="flex-1">
              <div className="h-7 bg-slate-200 rounded w-48 mb-3" />
              <div className="h-4 bg-slate-100 rounded w-32" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
          <div className="space-y-4">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="font-semibold">Something went wrong</p>
            <p className="text-sm text-red-600">{error || "Company not found"}</p>
          </div>
        </div>
      </div>
    );
  }

  const totalDealValue = company.deals?.reduce((sum, d) => sum + (d.value ? parseFloat(d.value.toString()) : 0), 0) || 0;

  return (
    <div>
      <PageHeader
        title={company.name}
        subtitle={company.tradingName || undefined}
        action={
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 ${
                company.owner
                  ? "bg-indigo-50 border-indigo-300 text-indigo-900"
                  : "bg-red-50 border-red-300 text-red-800"
              }`}
            >
              <UserCircle2 className="w-5 h-5 flex-shrink-0" />
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-semibold uppercase tracking-wide opacity-70">
                  Owned by
                </span>
                <span className="text-sm font-bold">
                  {company.owner?.name || "Unassigned"}
                </span>
              </div>
            </div>
            <select
              value={company.owner?.id || ""}
              onChange={(e) => handleOwnerChange(e.target.value)}
              disabled={updatingOwner}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              <option value="">Unassigned</option>
              {company.owner && !salesUsers.some((u) => u.id === company.owner!.id) && (
                <option value={company.owner.id}>{company.owner.name}</option>
              )}
              {salesUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="p-8">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Companies
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push(`/companies/${company.id}/edit`)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-sm font-medium shadow-sm"
            >
              <Edit3 className="w-4 h-4" />
              Edit Company
            </button>

            {company.website && (
              <button
                onClick={handleEnrich}
                disabled={enriching}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {enriching ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Enriching...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Enrich from Website
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Enrich result toast */}
        {enrichResult && (
          <div className={`mb-6 p-4 rounded-xl text-sm flex items-center gap-3 ${enrichResult.success ? "bg-green-50 border border-green-200 text-green-700" : "bg-red-50 border border-red-200 text-red-700"}`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${enrichResult.success ? "bg-green-100" : "bg-red-100"}`}>
              {enrichResult.success ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            </div>
            {enrichResult.message}
          </div>
        )}

        {/* ═══════ Hero Card ═══════ */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-6 shadow-sm">
          <div className={`h-2 bg-gradient-to-r ${getGradient(company.id)}`} />
          <div className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${getGradient(company.id)} flex items-center justify-center text-white text-2xl font-bold flex-shrink-0 shadow-md`}>
                {company.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-bold text-slate-900">{company.name}</h1>
                  <Badge variant={getStatusVariant(company.status)}>
                    {company.status.replace(/_/g, " ")}
                  </Badge>
                  {company.leadPriority && (
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${getPriorityColour(company.leadPriority)}`}>
                      {company.leadPriority} Priority
                    </span>
                  )}
                </div>

                {company.tradingName && company.tradingName !== company.name && (
                  <p className="text-slate-500 text-sm mt-0.5">Trading as {company.tradingName}</p>
                )}

                {company.description && (
                  <p className="text-slate-600 text-sm mt-2 leading-relaxed line-clamp-2">{company.description}</p>
                )}

                {/* Tags */}
                {((company.tags && company.tags.length > 0) || company.industry) && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {company.tags?.map((ct) => (
                      <span key={ct.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-xs font-medium">
                        <Tag className="w-2.5 h-2.5" />
                        {ct.tag.name}
                      </span>
                    ))}
                    {company.industry && (
                      <span className="inline-flex items-center px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md text-xs font-medium">
                        {company.industry}
                      </span>
                    )}
                  </div>
                )}

                {/* Quick links */}
                <div className="flex items-center gap-2 mt-4 flex-wrap">
                  {company.website && (
                    <a href={company.website} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg text-xs font-medium transition-colors">
                      <Globe className="w-3.5 h-3.5" /> Website
                    </a>
                  )}
                  {company.linkedIn && (
                    <a href={company.linkedIn} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077B5]/10 hover:bg-[#0077B5]/20 text-[#0077B5] rounded-lg text-xs font-medium transition-colors">
                      <ExternalLink className="w-3.5 h-3.5" /> LinkedIn
                    </a>
                  )}
                  {company.mainPhone && (
                    <a href={`tel:${company.mainPhone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-green-50 hover:text-green-700 text-slate-700 rounded-lg text-xs font-medium transition-colors">
                      <Phone className="w-3.5 h-3.5" /> Call
                    </a>
                  )}
                  {company.mainEmail && (
                    <a href={`mailto:${company.mainEmail}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg text-xs font-medium transition-colors">
                      <Mail className="w-3.5 h-3.5" /> Email
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════ Stat Cards ═══════ */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs text-slate-500 mb-1">Contacts</p>
            <p className="text-2xl font-bold text-slate-900">{company.contacts?.length || 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs text-slate-500 mb-1">Deals</p>
            <p className="text-2xl font-bold text-slate-900">{company.deals?.length || 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs text-slate-500 mb-1">Pipeline Value</p>
            <p className="text-2xl font-bold text-indigo-600">
              {totalDealValue > 0 ? `£${totalDealValue.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "—"}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs text-slate-500 mb-1">Revenue Band</p>
            <p className="text-lg font-bold text-slate-900">{getRevenueLabel(company.annualRevenue)}</p>
          </div>
        </div>

        {/* ═══════ Main Grid ═══════ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left Column (2/3) ── */}
          <div className="lg:col-span-2 space-y-6">

            {/* Company Details Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Company Details</h2>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {company.mainPhone && (
                    <div className="group flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center flex-shrink-0">
                        <Phone className="w-4 h-4 text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Phone</p>
                        <div className="flex items-center gap-2">
                          <a href={`tel:${company.mainPhone}`} className="text-sm text-slate-900 hover:text-indigo-600 transition-colors">{company.mainPhone}</a>
                          <button onClick={() => copyToClipboard(company.mainPhone!, "phone")} className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <Copy className={`w-3.5 h-3.5 ${copiedField === "phone" ? "text-green-500" : "text-slate-400"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {company.mainEmail && (
                    <div className="group flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                        <Mail className="w-4 h-4 text-blue-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Email</p>
                        <div className="flex items-center gap-2">
                          <a href={`mailto:${company.mainEmail}`} className="text-sm text-slate-900 hover:text-indigo-600 truncate transition-colors">{company.mainEmail}</a>
                          <button onClick={() => copyToClipboard(company.mainEmail!, "email")} className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <Copy className={`w-3.5 h-3.5 ${copiedField === "email" ? "text-green-500" : "text-slate-400"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {company.website && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0"><Globe className="w-4 h-4 text-indigo-500" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Website</p>
                        <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:text-indigo-700 truncate flex items-center gap-1.5 transition-colors">
                          {company.website.replace(/^https?:\/\//, "")} <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                      </div>
                    </div>
                  )}
                  {company.size && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center flex-shrink-0"><Building2 className="w-4 h-4 text-violet-500" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Company Size</p>
                        <p className="text-sm text-slate-900">{getSizeLabel(company.size)}</p>
                      </div>
                    </div>
                  )}
                  {company.source && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0"><TrendingUp className="w-4 h-4 text-amber-500" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Lead Source</p>
                        <p className="text-sm text-slate-900">{company.source}</p>
                      </div>
                    </div>
                  )}
                  {company.owner && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center flex-shrink-0"><User className="w-4 h-4 text-rose-500" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Owner</p>
                        <p className="text-sm text-slate-900">{company.owner.name}</p>
                      </div>
                    </div>
                  )}
                  {(company.addressLine1 || company.city || company.postcode) && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0"><MapPin className="w-4 h-4 text-teal-500" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Address</p>
                        <p className="text-sm text-slate-900 leading-relaxed">
                          {company.addressLine1 && <>{company.addressLine1}<br /></>}
                          {company.addressLine2 && <>{company.addressLine2}<br /></>}
                          {company.city}{company.county && `, ${company.county}`}{company.postcode && ` ${company.postcode}`}
                          {company.country && <><br />{company.country}</>}
                        </p>
                      </div>
                    </div>
                  )}
                  {company.registrationNumber && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0"><Hash className="w-4 h-4 text-slate-400" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Co. House No.</p>
                        <p className="text-sm text-slate-900">{company.registrationNumber}</p>
                      </div>
                    </div>
                  )}
                  {company.vatNumber && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0"><Hash className="w-4 h-4 text-slate-400" /></div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">VAT Number</p>
                        <p className="text-sm text-slate-900">{company.vatNumber}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Shipping Profile */}
            {(company.currentCouriers?.length || company.competitorPricing) && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Shipping Profile</h2>
                </div>
                <div className="p-6">
                  {company.currentCouriers && company.currentCouriers.length > 0 && (
                    <div className="mb-5">
                      <p className="text-xs text-slate-400 font-medium mb-2">Current Couriers</p>
                      <div className="flex flex-wrap gap-2">
                        {company.currentCouriers.map((c) => (
                          <span key={c} className="inline-flex items-center px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium">{c}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {company.competitorPricing && (
                    <div>
                      <p className="text-xs text-slate-400 font-medium mb-2">Competitor Pricing</p>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <p className="text-sm text-slate-800 whitespace-pre-wrap">{company.competitorPricing}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ecommerce Platforms */}
            {company.ecommercePlatforms && company.ecommercePlatforms.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                  <Package className="w-4 h-4 text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Ecommerce Platforms</h2>
                </div>
                <div className="p-6">
                  <div className="flex flex-wrap gap-2">
                    {company.ecommercePlatforms.map((p) => (
                      <span key={p} className="inline-flex items-center px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg text-xs font-medium">{p}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ═══════ Activity Timeline with Add Form ═══════ */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Activity Timeline</h2>
                <button
                  onClick={() => setShowActivityForm(!showActivityForm)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium"
                >
                  {showActivityForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {showActivityForm ? "Cancel" : "Add Activity"}
                </button>
              </div>

              {/* Add Activity Form */}
              {showActivityForm && (
                <div className="px-6 py-5 border-b border-slate-100 bg-slate-50">
                  <div className="space-y-3">
                    {/* Type selector — pill buttons */}
                    <div>
                      <label className="text-xs text-slate-500 font-medium mb-2 block">Type</label>
                      <div className="flex flex-wrap gap-1.5">
                        {ACTIVITY_TYPES.map((at) => (
                          <button
                            key={at.value}
                            onClick={() => setActivityForm((f) => ({ ...f, type: at.value }))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                              activityForm.type === at.value
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                            }`}
                          >
                            {at.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Subject */}
                    <div>
                      <label className="text-xs text-slate-500 font-medium mb-1 block">Subject</label>
                      <input
                        type="text"
                        placeholder="e.g. Introductory call with decision maker"
                        value={activityForm.subject}
                        onChange={(e) => setActivityForm((f) => ({ ...f, subject: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                      />
                    </div>

                    {/* Description */}
                    <div>
                      <label className="text-xs text-slate-500 font-medium mb-1 block">Description (optional)</label>
                      <textarea
                        placeholder="Any additional details..."
                        rows={2}
                        value={activityForm.description}
                        onChange={(e) => setActivityForm((f) => ({ ...f, description: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-none"
                      />
                    </div>

                    {/* Due date + time */}
                    <div>
                      <label className="text-xs text-slate-500 font-medium mb-1 block">
                        {requiresDateTime(activityForm.type)
                          ? "Date & Time (required)"
                          : "Due Date (optional — defaults to 5pm)"}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={activityForm.dueDate}
                          onChange={(e) => setActivityForm((f) => ({ ...f, dueDate: e.target.value }))}
                          className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                        />
                        {requiresDateTime(activityForm.type) && (
                          <input
                            type="time"
                            value={activityForm.dueTime}
                            onChange={(e) => setActivityForm((f) => ({ ...f, dueTime: e.target.value }))}
                            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                          />
                        )}
                      </div>
                      {requiresDateTime(activityForm.type) && (!activityForm.dueDate || !activityForm.dueTime) && (
                        <p className="text-xs text-red-600 mt-1">A {activityForm.type === "CALL" ? "call" : "meeting"} needs both a date and a time.</p>
                      )}
                    </div>

                    {/* Save button */}
                    <div className="flex justify-end pt-1">
                      <button
                        onClick={handleCreateActivity}
                        disabled={!isActivityFormValid() || activitySaving}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {activitySaving ? (
                          <>
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            Save Activity
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-6">
                {company.activities && company.activities.length > 0 ? (
                  <div className="relative">
                    <div className="absolute left-[18px] top-3 bottom-3 w-px bg-slate-200" />
                    <div className="space-y-5">
                      {company.activities.map((activity) => {
                        const actStyle = getActivityIcon(activity.type);
                        const isCompleted = !!activity.completedAt;
                        const isRescheduling = reschedulingActivityId === activity.id;

                        return (
                          <div key={activity.id} className={`flex gap-4 relative group ${isCompleted ? "opacity-60" : ""}`}>
                            {/* Icon / complete toggle */}
                            <button
                              onClick={() => isCompleted ? handleUncompleteActivity(activity.id) : handleCompleteActivity(activity.id)}
                              title={isCompleted ? "Mark as incomplete" : "Mark as complete"}
                              className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 z-10 transition-colors ${
                                isCompleted
                                  ? "bg-green-100 text-green-600 hover:bg-green-200"
                                  : `${actStyle.bg} ${actStyle.fg} hover:bg-green-100 hover:text-green-600`
                              }`}
                            >
                              {isCompleted ? <CheckCircle className="w-4 h-4" /> : actStyle.icon}
                            </button>

                            <div className="flex-1 min-w-0 pt-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className={`font-medium text-sm truncate ${isCompleted ? "line-through text-slate-500" : "text-slate-900"}`}>
                                  {activity.subject}
                                </p>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  {activity.dueDate && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                                      isCompleted
                                        ? "bg-green-50 text-green-600"
                                        : new Date(activity.dueDate) < new Date()
                                          ? "bg-red-50 text-red-600"
                                          : "bg-blue-50 text-blue-600"
                                    }`}>
                                      Due {format(new Date(activity.dueDate), "d MMM")}
                                      {!isCompleted && new Date(activity.dueDate) < new Date() && " (overdue)"}
                                    </span>
                                  )}
                                  <span className="text-xs text-slate-400">
                                    {format(new Date(activity.createdAt), "d MMM yyyy")}
                                  </span>
                                </div>
                              </div>

                              {activity.description && (
                                <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">{activity.description}</p>
                              )}

                              {isCompleted && activity.completedAt && (
                                <p className="text-xs text-green-600 mt-1">
                                  Completed {format(new Date(activity.completedAt), "d MMM yyyy 'at' HH:mm")}
                                </p>
                              )}

                              {/* Action buttons — show on hover */}
                              {!isRescheduling && (
                                <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  {!isCompleted && (
                                    <button
                                      onClick={() => handleCompleteActivity(activity.id)}
                                      className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-green-50 text-green-700 hover:bg-green-100 transition-colors"
                                    >
                                      <CheckCircle className="w-3 h-3" />
                                      Complete
                                    </button>
                                  )}
                                  {isCompleted && (
                                    <button
                                      onClick={() => handleUncompleteActivity(activity.id)}
                                      className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      Reopen
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setReschedulingActivityId(activity.id);
                                      setRescheduleDate(activity.dueDate ? format(new Date(activity.dueDate), "yyyy-MM-dd") : "");
                                      setRescheduleTime(activity.dueDate ? format(new Date(activity.dueDate), "HH:mm") : "");
                                    }}
                                    className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                                  >
                                    <CalendarClock className="w-3 h-3" />
                                    Reschedule
                                  </button>
                                </div>
                              )}

                              {/* Reschedule inline form */}
                              {isRescheduling && (
                                <div className="mt-2 flex items-center gap-2 flex-wrap">
                                  <input
                                    type="date"
                                    value={rescheduleDate}
                                    onChange={(e) => setRescheduleDate(e.target.value)}
                                    className="px-2 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                                  />
                                  <input
                                    type="time"
                                    value={rescheduleTime}
                                    onChange={(e) => setRescheduleTime(e.target.value)}
                                    className="px-2 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                                  />
                                  <button
                                    onClick={() => handleRescheduleActivity(activity.id)}
                                    disabled={!rescheduleDate}
                                    className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                                  >
                                    <Check className="w-3 h-3" />
                                    Save
                                  </button>
                                  <button
                                    onClick={() => { setReschedulingActivityId(null); setRescheduleDate(""); setRescheduleTime(""); }}
                                    className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700 transition-colors"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                      <Activity className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="text-sm text-slate-500">No activity recorded yet</p>
                    <button
                      onClick={() => setShowActivityForm(true)}
                      className="text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-2"
                    >
                      Log your first activity
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ═══════ Sales room buyer questions ═══════ */}
            {buyerQuestions.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-slate-500" />
                    Buyer Questions
                    {unreadQuestions > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-bold rounded-full bg-red-600 text-white">
                        {unreadQuestions}
                      </span>
                    )}
                  </h2>
                  <span className="text-xs text-slate-500">
                    From sales rooms
                  </span>
                </div>

                <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {buyerQuestions.slice(0, 10).map((q) => (
                    <li key={q.id} className="px-6 py-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                            q.readBySellerAt ? "bg-slate-300" : "bg-red-500"
                          }`}
                          title={q.readBySellerAt ? "Read" : "Unread"}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 text-xs">
                            <span className="font-semibold text-slate-700">
                              {q.visitor?.name || q.visitor?.email || "Visitor"}
                            </span>
                            {q.visitor?.jobTitle && (
                              <span className="text-slate-400">· {q.visitor.jobTitle}</span>
                            )}
                            <span className="text-slate-400 ml-auto">
                              {new Date(q.createdAt).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800 whitespace-pre-wrap line-clamp-3">
                            {q.body}
                          </p>
                          {q.room && (
                            <Link
                              href={`/sales-rooms/${q.room.id}`}
                              className="inline-flex items-center gap-1 mt-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                            >
                              Reply in {q.room.title} →
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* ═══════ Notes with Add & Edit ═══════ */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Notes</h2>
                <button
                  onClick={() => setShowNoteForm(!showNoteForm)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium"
                >
                  {showNoteForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {showNoteForm ? "Cancel" : "Add Note"}
                </button>
              </div>

              {/* Add Note Form */}
              {showNoteForm && (
                <div className="px-6 py-5 border-b border-slate-100 bg-slate-50">
                  <div className="space-y-3">
                    <textarea
                      placeholder="Write your note here..."
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-none"
                      autoFocus
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={handleCreateNote}
                        disabled={!noteContent.trim() || noteSaving}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {noteSaving ? (
                          <>
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            Save Note
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Suggestions Panel */}
              {(aiLoading || aiSuggestions) && (
                <div className="px-6 py-5 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-indigo-50">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">AI Suggested Actions</h3>
                    </div>
                    {aiSuggestions && (
                      <button
                        onClick={() => setAiSuggestions(null)}
                        className="p-1 rounded hover:bg-white/60 text-slate-400 hover:text-slate-600 transition-colors"
                        title="Dismiss suggestions"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {aiLoading ? (
                    <div className="flex items-center gap-3 py-4">
                      <svg className="animate-spin h-5 w-5 text-indigo-600" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <p className="text-sm text-slate-600">Analysing note for suggested follow-ups...</p>
                    </div>
                  ) : aiSuggestions ? (
                    <div className="space-y-2.5">
                      {aiSuggestions.reasoning && (
                        <p className="text-xs text-slate-500 mb-3">{aiSuggestions.reasoning}</p>
                      )}
                      {aiSuggestions.actions.map((action, idx) => {
                        const urgencyStyles = {
                          high: "border-red-200 bg-red-50/50",
                          medium: "border-amber-200 bg-amber-50/50",
                          low: "border-green-200 bg-green-50/50",
                        };
                        const urgencyBadge = {
                          high: "bg-red-100 text-red-700",
                          medium: "bg-amber-100 text-amber-700",
                          low: "bg-green-100 text-green-700",
                        };
                        const typeIcon: Record<string, string> = {
                          CALL: "📞",
                          EMAIL: "📧",
                          MEETING: "📅",
                          TASK: "✅",
                          FOLLOW_UP: "🔄",
                        };

                        return (
                          <div
                            key={idx}
                            className={`p-3 rounded-xl border ${urgencyStyles[action.urgency]} transition-all`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-base">{typeIcon[action.type] || "📋"}</span>
                                  <p className="text-sm font-medium text-slate-900 truncate">{action.subject}</p>
                                </div>
                                <p className="text-xs text-slate-600 ml-7">{action.description}</p>
                                <div className="flex items-center gap-2 mt-2 ml-7">
                                  <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${urgencyBadge[action.urgency]}`}>
                                    {action.urgency}
                                  </span>
                                  <span className="text-[10px] text-slate-400 uppercase font-medium">{action.type.replace("_", " ")}</span>
                                  {action.suggestedDays && (
                                    <span className="text-[10px] text-slate-400">
                                      Due in {action.suggestedDays} day{action.suggestedDays !== 1 ? "s" : ""}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => handleCreateFromSuggestion(idx)}
                                disabled={creatingFromSuggestion === idx}
                                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium disabled:opacity-50"
                              >
                                {creatingFromSuggestion === idx ? (
                                  <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                ) : (
                                  <Plus className="w-3.5 h-3.5" />
                                )}
                                Create
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              )}

              <div className="p-6">
                {company.notes && company.notes.length > 0 ? (
                  <div className="space-y-4">
                    {company.notes.map((note) => (
                      <div key={note.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100 group">
                        {editingNoteId === note.id ? (
                          /* ── Edit mode ── */
                          <div className="space-y-3">
                            <textarea
                              rows={3}
                              value={editingNoteContent}
                              onChange={(e) => setEditingNoteContent(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-none bg-white"
                              autoFocus
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => { setEditingNoteId(null); setEditingNoteContent(""); }}
                                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleUpdateNote(note.id)}
                                disabled={!editingNoteContent.trim() || noteEditSaving}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium disabled:opacity-50"
                              >
                                {noteEditSaving ? (
                                  <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                ) : (
                                  <Save className="w-3.5 h-3.5" />
                                )}
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* ── Display mode ── */
                          <>
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-xs font-semibold text-slate-700">{note.author?.name || "Unknown"}</p>
                              <div className="flex items-center gap-2">
                                <p className="text-xs text-slate-400">{format(new Date(note.createdAt), "d MMM yyyy")}</p>
                                {/* Edit & delete buttons — show on hover */}
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => { setEditingNoteId(note.id); setEditingNoteContent(note.content); }}
                                    className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                                    title="Edit note"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteNote(note.id)}
                                    className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-600 transition-colors"
                                    title="Delete note"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="text-sm text-slate-500">No notes yet</p>
                    <button
                      onClick={() => setShowNoteForm(true)}
                      className="text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-2"
                    >
                      Write your first note
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Right Column (1/3) ── */}
          <div className="space-y-6">

            {/* Deals Panel */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  Deals
                  {company.deals && company.deals.length > 0 && (
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{company.deals.length}</span>
                  )}
                </h3>
                <button
                  onClick={() => router.push(`/deals/new?companyId=${company.id}`)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
              </div>
              <div className="p-4">
                {company.deals && company.deals.length > 0 ? (
                  <div className="space-y-2.5">
                    {company.deals.map((deal) => (
                      <div key={deal.id} className="p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition-all">
                        <button onClick={() => router.push(`/deals/${deal.id}`)} className="group w-full text-left">
                          <p className="font-medium text-sm text-slate-900 truncate group-hover:text-indigo-700 transition-colors mb-2">{deal.title}</p>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${getDealStageColor(deal.stage.name)}`}>{deal.stage.name}</span>
                            {deal.value && (
                              <span className="text-sm font-semibold text-slate-700">
                                £{parseFloat(deal.value.toString()).toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                              </span>
                            )}
                          </div>
                        </button>
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <label className="text-xs text-slate-400">Demo</label>
                            <select
                              value={deal.demoCompleted}
                              onChange={(e) => handleDemoStatusChange(deal.id, e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className={`text-xs font-medium px-2 py-1 rounded-lg border cursor-pointer appearance-none pr-6 ${getDemoStatusColour(deal.demoCompleted)}`}
                              style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 6px center" }}
                            >
                              <option value="NOT_SET">Not Set</option>
                              <option value="YES">Yes</option>
                              <option value="NO">No</option>
                              <option value="SKIPPED">Skipped</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-2">
                      <TrendingUp className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="text-xs text-slate-500 mb-2">No deals yet</p>
                    <button onClick={() => router.push(`/deals/new?companyId=${company.id}`)} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium">Create first deal</button>
                  </div>
                )}
              </div>
            </div>

            {/* Contacts Panel */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  Contacts
                  {company.contacts && company.contacts.length > 0 && (
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{company.contacts.length}</span>
                  )}
                </h3>
                <button
                  onClick={() => setShowContactModal(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
              </div>
              <div className="p-4">
                {company.contacts && company.contacts.length > 0 ? (
                  <div className="space-y-1.5">
                    {sortedContacts(company.contacts).map((contact) => (
                      <button
                        key={contact.id}
                        onClick={() => router.push(`/contacts/${contact.id}`)}
                        className="group w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-all"
                      >
                        <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${getGradient(contact.id)} flex items-center justify-center text-white text-xs font-semibold flex-shrink-0`}>
                          {contact.firstName[0]}{contact.lastName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-slate-900 truncate group-hover:text-indigo-700 transition-colors">{contact.firstName} {contact.lastName}</p>
                            {contact.isPrimaryContact && <UserCheck className="w-3 h-3 text-indigo-500 flex-shrink-0" />}
                            {contact.isDecisionMaker && <Star className="w-3 h-3 text-amber-500 fill-amber-500 flex-shrink-0" />}
                          </div>
                          {contact.jobTitle && <p className="text-xs text-slate-500 truncate">{contact.jobTitle}</p>}
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 transition-colors flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-2">
                      <User className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="text-xs text-slate-500 mb-2">No contacts yet</p>
                    <button
                      onClick={() => setShowContactModal(true)}
                      className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                    >
                      Add first contact
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <p className="text-xs text-slate-400">Created {format(new Date(company.createdAt), "d MMM yyyy")}</p>
            </div>
          </div>
        </div>
      </div>
      {/* ── New Contact Modal ───────────────────────────────────────── */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">New Contact</h3>
              <button
                onClick={() => setShowContactModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">First name *</label>
                  <input
                    type="text"
                    value={contactForm.firstName}
                    onChange={(e) => setContactForm((f) => ({ ...f, firstName: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Last name *</label>
                  <input
                    type="text"
                    value={contactForm.lastName}
                    onChange={(e) => setContactForm((f) => ({ ...f, lastName: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Job title</label>
                <input
                  type="text"
                  value={contactForm.jobTitle}
                  onChange={(e) => setContactForm((f) => ({ ...f, jobTitle: e.target.value }))}
                  placeholder="e.g. Logistics Manager"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={contactForm.department}
                  onChange={(e) => setContactForm((f) => ({ ...f, department: e.target.value }))}
                  placeholder="e.g. Operations"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile</label>
                  <input
                    type="tel"
                    value={contactForm.mobile}
                    onChange={(e) => setContactForm((f) => ({ ...f, mobile: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={contactForm.isPrimaryContact}
                    onChange={(e) => setContactForm((f) => ({ ...f, isPrimaryContact: e.target.checked }))}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Primary contact
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={contactForm.isDecisionMaker}
                    onChange={(e) => setContactForm((f) => ({ ...f, isDecisionMaker: e.target.checked }))}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Decision maker
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 mt-5 pt-4 border-t border-slate-100">
              <button
                onClick={() => setShowContactModal(false)}
                disabled={contactSaving}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateContact}
                disabled={contactSaving || !contactForm.firstName.trim() || !contactForm.lastName.trim()}
                className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {contactSaving ? "Saving…" : "Create Contact"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
