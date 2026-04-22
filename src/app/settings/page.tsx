"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  Settings, Users, GitBranch, Plus, Pencil, Trash2, X, Check,
  Save, Shield, ChevronUp, ChevronDown, AlertTriangle, User, Library,
  Mail, Calendar, RefreshCw, Loader2, Unlink,
} from "lucide-react";

// ── Types ──

interface PipelineStage {
  id: string;
  name: string;
  order: number;
  colour: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
}

interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "MANAGER" | "MEMBER" | "SALES";
  avatar?: string;
  isActive?: boolean;
  createdAt: string;
}

type SettingsTab = "pipeline" | "users" | "google";

// ── Pipeline Stages Tab ──

function PipelineStagesTab() {
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<PipelineStage>>({});
  const [saving, setSaving] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newStage, setNewStage] = useState({ name: "", probability: 50, colour: "#6366f1" });
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchStages();
  }, []);

  const fetchStages = async () => {
    try {
      const res = await fetch("/api/pipeline-stages");
      if (!res.ok) throw new Error("Failed to fetch pipeline stages");
      const data = await res.json();
      setStages(data.sort((a: PipelineStage, b: PipelineStage) => a.order - b.order));
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (stage: PipelineStage) => {
    setEditingId(stage.id);
    setEditValues({ name: stage.name, probability: stage.probability, colour: stage.colour });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/pipeline-stages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editValues),
      });
      if (!res.ok) throw new Error("Failed to update stage");
      const updated = await res.json();
      setStages((prev) => prev.map((s) => (s.id === id ? updated : s)).sort((a, b) => a.order - b.order));
      setEditingId(null);
      setEditValues({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const moveStage = async (id: string, direction: "up" | "down") => {
    const idx = stages.findIndex((s) => s.id === id);
    if (direction === "up" && idx <= 0) return;
    if (direction === "down" && idx >= stages.length - 1) return;

    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    const currentOrder = stages[idx].order;
    const swapOrder = stages[swapIdx].order;

    try {
      await Promise.all([
        fetch(`/api/pipeline-stages/${stages[idx].id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: swapOrder }),
        }),
        fetch(`/api/pipeline-stages/${stages[swapIdx].id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: currentOrder }),
        }),
      ]);
      await fetchStages();
    } catch {
      setError("Failed to reorder stages");
    }
  };

  const addStage = async () => {
    if (!newStage.name.trim()) return;
    setSaving(true);
    try {
      const maxOrder = stages.length > 0 ? Math.max(...stages.map((s) => s.order)) : 0;
      const res = await fetch("/api/pipeline-stages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newStage.name.trim(),
          order: maxOrder + 1,
          colour: newStage.colour,
          probability: newStage.probability,
        }),
      });
      if (!res.ok) throw new Error("Failed to create stage");
      const created = await res.json();
      setStages((prev) => [...prev, created].sort((a, b) => a.order - b.order));
      setNewStage({ name: "", probability: 50, colour: "#6366f1" });
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create stage");
    } finally {
      setSaving(false);
    }
  };

  const deleteStage = async (id: string) => {
    try {
      const res = await fetch(`/api/pipeline-stages/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to delete stage");
        return;
      }
      setStages((prev) => prev.filter((s) => s.id !== id));
      setDeleteConfirmId(null);
    } catch {
      setError("Failed to delete stage");
    }
  };

  const getStageTypeLabel = (stage: PipelineStage) => {
    if (stage.isWon) return <Badge size="sm" variant="success">Won</Badge>;
    if (stage.isLost) return <Badge size="sm" variant="error">Lost</Badge>;
    return <Badge size="sm" variant="neutral">Standard</Badge>;
  };

  const getProbabilityColour = (pct: number): string => {
    if (pct >= 80) return "text-green-600";
    if (pct >= 50) return "text-amber-600";
    if (pct >= 20) return "text-orange-600";
    return "text-red-600";
  };

  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-14 bg-slate-200 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Pipeline Stages</h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage your deal stages and set weighted probabilities for forecasting.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Add Stage
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add Stage Form */}
      {showAddForm && (
        <div className="mb-4 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">New Stage</h3>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="text-xs text-slate-600 mb-1 block">Name</label>
              <input
                type="text"
                value={newStage.name}
                onChange={(e) => setNewStage((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="e.g. Proposal Sent"
                autoFocus
              />
            </div>
            <div className="w-28">
              <label className="text-xs text-slate-600 mb-1 block">Probability %</label>
              <input
                type="number"
                min={0} max={100}
                value={newStage.probability}
                onChange={(e) => setNewStage((p) => ({ ...p, probability: parseInt(e.target.value) || 0 }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div className="w-16">
              <label className="text-xs text-slate-600 mb-1 block">Colour</label>
              <input
                type="color"
                value={newStage.colour}
                onChange={(e) => setNewStage((p) => ({ ...p, colour: e.target.value }))}
                className="w-full h-[38px] rounded-lg cursor-pointer border border-slate-300"
              />
            </div>
            <button
              onClick={addStage}
              disabled={saving || !newStage.name.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium disabled:opacity-50"
            >
              {saving ? "Adding..." : "Add"}
            </button>
            <button
              onClick={() => setShowAddForm(false)}
              className="px-3 py-2 text-slate-600 hover:text-slate-800 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Stages Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[48px_48px_1fr_120px_100px_80px_100px] gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
          <div>Order</div>
          <div></div>
          <div>Stage Name</div>
          <div className="text-center">Probability</div>
          <div className="text-center">Type</div>
          <div className="text-center">Colour</div>
          <div className="text-right">Actions</div>
        </div>

        {/* Rows */}
        {stages.map((stage, idx) => (
          <div
            key={stage.id}
            className="grid grid-cols-[48px_48px_1fr_120px_100px_80px_100px] gap-2 px-4 py-3 border-b border-slate-100 last:border-b-0 items-center hover:bg-slate-50 transition-colors"
          >
            {/* Order number */}
            <div className="text-sm font-semibold text-slate-400">{stage.order}</div>

            {/* Up/Down arrows */}
            <div className="flex flex-col gap-0.5">
              <button
                onClick={() => moveStage(stage.id, "up")}
                disabled={idx === 0}
                className="text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:cursor-not-allowed"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                onClick={() => moveStage(stage.id, "down")}
                disabled={idx === stages.length - 1}
                className="text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:cursor-not-allowed"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {/* Name */}
            <div>
              {editingId === stage.id ? (
                <input
                  type="text"
                  value={editValues.name || ""}
                  onChange={(e) => setEditValues((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-2 py-1 border border-indigo-300 rounded text-sm focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              ) : (
                <span className="text-sm font-medium text-slate-900">{stage.name}</span>
              )}
            </div>

            {/* Probability */}
            <div className="text-center">
              {editingId === stage.id ? (
                <div className="flex items-center justify-center gap-1">
                  <input
                    type="number"
                    min={0} max={100}
                    value={editValues.probability ?? 0}
                    onChange={(e) => setEditValues((p) => ({ ...p, probability: parseInt(e.target.value) || 0 }))}
                    className="w-16 px-2 py-1 border border-indigo-300 rounded text-sm text-center focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              ) : (
                <span className={`text-sm font-bold ${getProbabilityColour(stage.probability)}`}>
                  {stage.probability}%
                </span>
              )}
            </div>

            {/* Type */}
            <div className="text-center">{getStageTypeLabel(stage)}</div>

            {/* Colour */}
            <div className="flex justify-center">
              {editingId === stage.id ? (
                <input
                  type="color"
                  value={editValues.colour || stage.colour}
                  onChange={(e) => setEditValues((p) => ({ ...p, colour: e.target.value }))}
                  className="w-8 h-8 rounded cursor-pointer border border-slate-200"
                />
              ) : (
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: stage.colour }}
                  title={stage.colour}
                />
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-1">
              {editingId === stage.id ? (
                <>
                  <button
                    onClick={() => saveEdit(stage.id)}
                    disabled={saving}
                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : deleteConfirmId === stage.id ? (
                <>
                  <span className="text-xs text-red-600 mr-1">Delete?</span>
                  <button
                    onClick={() => deleteStage(stage.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                    title="Confirm Delete"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(null)}
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => startEdit(stage)}
                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(stage.id)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}

        {stages.length === 0 && (
          <p className="text-slate-500 text-center py-8 text-sm">No pipeline stages configured</p>
        )}
      </div>

      {/* Probability legend */}
      <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
          Weighted Probability Guide
        </h4>
        <p className="text-xs text-slate-600 mb-3">
          The probability percentage represents the likelihood of a deal closing at each stage.
          This is used for weighted pipeline forecasting — e.g. a £10,000 deal at 30% probability
          contributes £3,000 to the weighted forecast.
        </p>
        <div className="flex gap-4 text-xs">
          <span className="text-red-600 font-medium">0-19%: Early/Unlikely</span>
          <span className="text-orange-600 font-medium">20-49%: Developing</span>
          <span className="text-amber-600 font-medium">50-79%: Likely</span>
          <span className="text-green-600 font-medium">80-100%: Very Likely/Won</span>
        </div>
      </div>
    </div>
  );
}

// ── User Management Tab ──

function UserManagementTab() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUser, setNewUser] = useState<{ name: string; email: string; password: string; role: UserRecord["role"] }>({ name: "", email: "", password: "", role: "MEMBER" });
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<UserRecord & { password?: string }>>({});
  const [deactivateConfirmId, setDeactivateConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const addUser = async () => {
    if (!newUser.name.trim() || !newUser.email.trim() || !newUser.password.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create user");
      }
      const created = await res.json();
      setUsers((prev) => [...prev, created]);
      setNewUser({ name: "", email: "", password: "", role: "MEMBER" });
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (user: UserRecord) => {
    setEditingId(user.id);
    setEditValues({ name: user.name, email: user.email, role: user.role });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const patch: Record<string, unknown> = {};
      if (editValues.name) patch.name = editValues.name;
      if (editValues.email) patch.email = editValues.email;
      if (editValues.role) patch.role = editValues.role;
      if (editValues.password) patch.password = editValues.password;

      const res = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update user");
      }
      const updated = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
      setEditingId(null);
      setEditValues({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const deactivateUser = async (id: string) => {
    try {
      const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to deactivate user");
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setDeactivateConfirmId(null);
    } catch {
      setError("Failed to deactivate user");
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "ADMIN": return <Badge size="sm" variant="error">Admin</Badge>;
      case "MANAGER": return <Badge size="sm" variant="warning">Manager</Badge>;
      case "SALES": return <Badge size="sm" variant="success">Sales</Badge>;
      default: return <Badge size="sm" variant="info">Member</Badge>;
    }
  };

  const getInitials = (name: string) => {
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  };

  const getAvatarColour = (id: string) => {
    const colours = [
      "bg-indigo-500", "bg-purple-500", "bg-pink-500", "bg-red-500",
      "bg-orange-500", "bg-teal-500", "bg-blue-500", "bg-green-500",
    ];
    return colours[id.charCodeAt(0) % colours.length];
  };

  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-16 bg-slate-200 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">User Management</h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage team members, roles, and access.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Add User
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add User Form */}
      {showAddForm && (
        <div className="mb-4 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">New User</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Full Name</label>
              <input
                type="text"
                value={newUser.name}
                onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Jane Smith"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Email</label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="jane@company.com"
              />
            </div>
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Password</label>
              <input
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Minimum 8 characters"
              />
            </div>
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value as UserRecord["role"] }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="MEMBER">Member</option>
                <option value="SALES">Sales</option>
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={addUser}
              disabled={saving || !newUser.name.trim() || !newUser.email.trim() || !newUser.password.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create User"}
            </button>
            <button
              onClick={() => setShowAddForm(false)}
              className="px-3 py-2 text-slate-600 hover:text-slate-800 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Users List */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {users.map((user) => (
          <div
            key={user.id}
            className="flex items-center gap-4 px-5 py-4 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
          >
            {/* Avatar */}
            <div className={`${getAvatarColour(user.id)} w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0`}>
              {getInitials(user.name)}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              {editingId === user.id ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={editValues.name || ""}
                    onChange={(e) => setEditValues((p) => ({ ...p, name: e.target.value }))}
                    className="px-2 py-1 border border-indigo-300 rounded text-sm focus:ring-2 focus:ring-indigo-500"
                    placeholder="Name"
                  />
                  <input
                    type="email"
                    value={editValues.email || ""}
                    onChange={(e) => setEditValues((p) => ({ ...p, email: e.target.value }))}
                    className="px-2 py-1 border border-indigo-300 rounded text-sm focus:ring-2 focus:ring-indigo-500"
                    placeholder="Email"
                  />
                  <select
                    value={editValues.role || "MEMBER"}
                    onChange={(e) => setEditValues((p) => ({ ...p, role: e.target.value as UserRecord["role"] }))}
                    className="px-2 py-1 border border-indigo-300 rounded text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="MEMBER">Member</option>
                    <option value="SALES">Sales</option>
                    <option value="MANAGER">Manager</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                    {getRoleBadge(user.role)}
                  </div>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {editingId === user.id ? (
                <>
                  <button
                    onClick={() => saveEdit(user.id)}
                    disabled={saving}
                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : deactivateConfirmId === user.id ? (
                <>
                  <span className="text-xs text-red-600 mr-1">Deactivate?</span>
                  <button
                    onClick={() => deactivateUser(user.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeactivateConfirmId(null)}
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => startEdit(user)}
                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeactivateConfirmId(user.id)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                    title="Deactivate"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}

        {users.length === 0 && (
          <p className="text-slate-500 text-center py-8 text-sm">No users found</p>
        )}
      </div>

      {/* Role explanation */}
      <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Roles</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-red-600">Admin</span> — Full access to all settings, user management, and data.
          </div>
          <div>
            <span className="font-semibold text-amber-600">Manager</span> — Can manage pipeline stages, view reports, and oversee deals.
          </div>
          <div>
            <span className="font-semibold text-indigo-600">Member</span> — Standard access to deals, contacts, and companies.
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Google Integration Tab ──

function GoogleIntegrationTab() {
  const [status, setStatus] = useState<{
    connected: boolean;
    googleEmail: string | null;
    gmailSyncEnabled: boolean;
    gmailLastSyncAt: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [pullResult, setPullResult] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/integrations/google/status");
      if (res.ok) setStatus(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStatus(); }, []);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await fetch("/api/integrations/google/status", { method: "DELETE" });
      await fetchStatus();
    } finally {
      setDisconnecting(false);
    }
  };

  const toggleGmailSync = async () => {
    if (!status) return;
    const newVal = !status.gmailSyncEnabled;
    await fetch("/api/integrations/google/status", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gmailSyncEnabled: newVal }),
    });
    setStatus((s) => s ? { ...s, gmailSyncEnabled: newVal } : s);
  };

  const handleGmailSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/integrations/google/gmail-sync", { method: "POST" });
      const data = await res.json();
      setSyncResult(data.message);
      await fetchStatus();
    } catch {
      setSyncResult("Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleCalendarPull = async () => {
    setPulling(true);
    setPullResult(null);
    try {
      const res = await fetch("/api/integrations/google/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pull" }),
      });
      const data = await res.json();
      setPullResult(`Imported ${data.imported} event${data.imported === 1 ? "" : "s"}`);
    } catch {
      setPullResult("Pull failed");
    } finally {
      setPulling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-slate-400 py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connection status */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4">
          Google Account
        </h3>

        {status?.connected ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                <Check className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <div className="text-sm font-medium text-slate-900">Connected</div>
                <div className="text-xs text-slate-500">{status.googleEmail}</div>
              </div>
              <button
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                <Unlink className="w-3.5 h-3.5" />
                {disconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Connect your Google account to sync Calendar events and auto-log Gmail
              emails against your CRM contacts.
            </p>
            <a
              href="/api/integrations/google/connect"
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium transition-colors"
            >
              <Mail className="w-4 h-4" />
              Connect Google Account
            </a>
          </div>
        )}
      </div>

      {status?.connected && (
        <>
          {/* Google Calendar */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-3">
              <Calendar className="w-4 h-4 inline mr-2 text-slate-500" />
              Google Calendar
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              Activities with a due date are automatically pushed to your Google Calendar
              when created. You can also pull calendar events into the CRM as meeting activities.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={handleCalendarPull}
                disabled={pulling}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                {pulling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {pulling ? "Pulling…" : "Pull Calendar Events"}
              </button>
              {pullResult && (
                <span className="text-xs text-green-600 font-medium">{pullResult}</span>
              )}
            </div>
          </div>

          {/* Gmail sync */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-3">
              <Mail className="w-4 h-4 inline mr-2 text-slate-500" />
              Gmail Auto-Log
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              When enabled, Gmail emails from/to people in your CRM are automatically
              logged as EMAIL activities on the relevant contact or company.
            </p>

            <div className="flex items-center gap-4 mb-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={status.gmailSyncEnabled}
                  onChange={toggleGmailSync}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-slate-700">
                  Enable Gmail auto-logging
                </span>
              </label>
              {status.gmailLastSyncAt && (
                <span className="text-xs text-slate-400">
                  Last synced: {new Date(status.gmailLastSyncAt).toLocaleString("en-GB")}
                </span>
              )}
            </div>

            {status.gmailSyncEnabled && (
              <div className="flex items-center gap-3">
                <button
                  onClick={handleGmailSync}
                  disabled={syncing}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  {syncing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  {syncing ? "Syncing…" : "Sync Now"}
                </button>
                {syncResult && (
                  <span className="text-xs text-green-600 font-medium">{syncResult}</span>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ── Settings Page (Main) ──

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("pipeline");

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: "pipeline", label: "Pipeline Stages", icon: <GitBranch className="w-4 h-4" /> },
    { id: "users", label: "User Management", icon: <Users className="w-4 h-4" /> },
    { id: "google", label: "Google", icon: <Mail className="w-4 h-4" /> },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        tabs={
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
            <Link
              href="/settings/resource-library"
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <Library className="w-4 h-4" />
              Resource Library
            </Link>
          </div>
        }
      />

      <div className="p-8">
        <div className="max-w-5xl">
          {activeTab === "pipeline" && <PipelineStagesTab />}
          {activeTab === "users" && <UserManagementTab />}
          {activeTab === "google" && <GoogleIntegrationTab />}
        </div>
      </div>
    </div>
  );
}
