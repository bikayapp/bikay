import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ALL_WORLD_COUNTRIES, getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import {
  ADMIN_TEAM_DEPARTMENTS,
  ADMIN_TEAM_PERMISSIONS,
  type AdminRecord,
  type AdminTeamDepartment,
  type AdminTeamPermission,
} from '../types/marketplace';
import { ToggleSwitch } from './ToggleSwitch';

interface AdminTeamManagementTabProps {
  onOpenTeamDashboard?: () => void;
}

/**
 * Super Admin Roster & Permissions Studio:
 * Add, assign departments, scope countries, configure granular operational permissions,
 * and pause/reactivate Admin Team members separately from the Super Admin Console.
 */
export const AdminTeamManagementTab: React.FC<AdminTeamManagementTabProps> = ({
  onOpenTeamDashboard,
}) => {
  const {
    user,
    realUser,
    isSuperAdmin,
    adminRecords,
    adminAllUsers,
    loginAsAccount,
    logAdminAction,
    showToast,
  } = useBikay();
  const realActorUid = realUser?.uid || user?.uid;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'admins'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Draft form state
  const [memberPickSearch, setMemberPickSearch] = useState('');
  const [selectedExistingUid, setSelectedExistingUid] = useState('');
  const [uidInput, setUidInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleDraft, setRoleDraft] = useState<'admin' | 'moderator'>('moderator');
  const [deptDraft, setDeptDraft] = useState<AdminTeamDepartment>('moderation');
  const [allCountriesScope, setAllCountriesScope] = useState(true);
  const [countriesDraft, setCountriesDraft] = useState<string[]>([]);
  const [countryPickerVal, setCountryPickerVal] = useState('US');
  const [countryQuery, setCountryQuery] = useState('');
  const [permsDraft, setPermsDraft] = useState<AdminTeamPermission[]>(['moderation', 'catalog']);
  const [activeDraft, setActiveDraft] = useState(true);
  const [syncPublicBadge, setSyncPublicBadge] = useState(true);
  const [notesDraft, setNotesDraft] = useState('');

  const availableNonAdminUsers = useMemo(() => {
    const existingSet = new Set(adminRecords.map((r) => r.uid));
    const q = memberPickSearch.trim().toLowerCase().replace(/^@/, '');
    return adminAllUsers.filter((u) => {
      if (existingSet.has(u.uid)) return false;
      if (!q) return true;
      return `${u.displayName} ${u.username || ''} ${u.uid} ${u.city || ''} ${u.countryCode}`
        .toLowerCase()
        .includes(q);
    });
  }, [adminAllUsers, adminRecords, memberPickSearch]);

  const countryPickerOptions = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return ALL_WORLD_COUNTRIES;
    return ALL_WORLD_COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countryQuery]);

  const filteredTeam = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminRecords.filter((r) => {
      if (statusFilter === 'active' && r.active === false) return false;
      if (statusFilter === 'paused' && r.active !== false) return false;
      if (statusFilter === 'admins' && r.role !== 'admin') return false;
      if (!q) return true;
      const hay = `${r.displayName || ''} ${r.email} ${r.uid} ${r.teamDepartment || ''} ${(r.assignedCountries || []).join(' ')} ${(r.permissions || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [adminRecords, search, statusFilter]);

  const activeCount = useMemo(
    () => adminRecords.filter((r) => r.active !== false).length,
    [adminRecords]
  );

  const pausedCount = useMemo(
    () => adminRecords.filter((r) => r.active === false).length,
    [adminRecords]
  );

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Copy ${label}: ${val}`);
    }
  };

  const resetForm = () => {
    setEditingUid(null);
    setMemberPickSearch('');
    setSelectedExistingUid('');
    setUidInput('');
    setEmailInput('');
    setNameInput('');
    setRoleDraft('moderator');
    setDeptDraft('moderation');
    setAllCountriesScope(true);
    setCountriesDraft([]);
    setCountryQuery('');
    setPermsDraft(['moderation', 'catalog']);
    setActiveDraft(true);
    setSyncPublicBadge(true);
    setNotesDraft('');
    setShowAddForm(false);
  };

  const handleSelectDepartment = (dept: AdminTeamDepartment) => {
    setDeptDraft(dept);
    const meta = ADMIN_TEAM_DEPARTMENTS.find((d) => d.id === dept);
    if (meta) {
      setPermsDraft([...meta.defaultPermissions]);
    }
    if (dept === 'super_admin') {
      setRoleDraft('admin');
    } else if (!editingUid) {
      setRoleDraft('moderator');
    }
  };

  const openEditMember = (rec: AdminRecord) => {
    setEditingUid(rec.uid);
    setUidInput(rec.uid);
    setEmailInput(rec.email);
    setNameInput(rec.displayName || '');
    setRoleDraft(rec.role);
    setDeptDraft(rec.teamDepartment || (rec.role === 'admin' ? 'super_admin' : 'moderation'));
    const countries = Array.isArray(rec.assignedCountries) ? rec.assignedCountries : [];
    const isAll = countries.length === 0 || countries.includes('ALL');
    setAllCountriesScope(isAll);
    setCountriesDraft(isAll ? [] : countries);
    setPermsDraft(
      Array.isArray(rec.permissions)
        ? rec.permissions
        : ['moderation', 'support', 'catalog', 'ads', 'users_kyc']
    );
    setActiveDraft(rec.active !== false);
    setNotesDraft(rec.notes || '');
    setShowAddForm(true);
  };

  const handlePickUser = (uid: string) => {
    setSelectedExistingUid(uid);
    const found = adminAllUsers.find((u) => u.uid === uid);
    if (found) {
      setUidInput(found.uid);
      setNameInput(found.displayName || '');
      if (!emailInput.trim()) {
        setEmailInput(`${found.username || found.uid.slice(0, 12)}@bikay.app`);
      }
      if (found.countryCode && allCountriesScope === false && !countriesDraft.includes(found.countryCode)) {
        setCountriesDraft((prev) => [...prev, found.countryCode]);
      }
    }
  };

  const togglePermission = (perm: AdminTeamPermission) => {
    setPermsDraft((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const addCountryToDraft = (overrideCode?: string) => {
    const cc = (overrideCode || countryPickerVal).toUpperCase();
    if (!countriesDraft.includes(cc)) {
      setCountriesDraft((prev) => [...prev, cc].slice(0, 40));
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUid = (editingUid || uidInput).trim();
    const targetEmail = emailInput.trim().slice(0, 160);
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(targetUid)) {
      showToast('Enter a valid Firebase User UID (alphanumeric, _ or -)');
      return;
    }
    if (!targetEmail || targetEmail.length < 3) {
      showToast('Enter the team member email address');
      return;
    }
    if (permsDraft.length === 0 && roleDraft !== 'admin') {
      showToast('Select at least one operational permission queue for this team member');
      return;
    }

    const existingRec = adminRecords.find((r) => r.uid === targetUid);
    const assignedCountriesVal =
      allCountriesScope || countriesDraft.length === 0 ? ['ALL'] : countriesDraft.slice(0, 50);

    const payload: Record<string, unknown> = {
      uid: targetUid,
      email: targetEmail,
      role: roleDraft,
      displayName: (nameInput.trim() || targetEmail.split('@')[0]).slice(0, 80),
      teamDepartment: deptDraft,
      assignedCountries: assignedCountriesVal,
      permissions:
        roleDraft === 'admin'
          ? ADMIN_TEAM_PERMISSIONS.map((p) => p.id)
          : permsDraft.slice(0, 12),
      active: activeDraft,
      notes: notesDraft.trim().slice(0, 300),
      createdAt: existingRec?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    setBusyId('save_team');
    try {
      await setDoc(doc(db, 'admins', targetUid), payload);
      const publicMember = adminAllUsers.find((u) => u.uid === targetUid);
      if (syncPublicBadge && publicMember) {
        try {
          const deptLabel =
            ADMIN_TEAM_DEPARTMENTS.find((d) => d.id === deptDraft)?.label || 'Bikay Team';
          const curTicks = Array.isArray(publicMember.grantedTicks)
            ? [...publicMember.grantedTicks]
            : [];
          if (activeDraft && !curTicks.includes('team_staff_tick')) {
            curTicks.push('team_staff_tick');
          }
          await updateDoc(doc(db, 'usersPublic', targetUid), {
            grantedTicks: (activeDraft
              ? curTicks
              : curTicks.filter((t) => t !== 'team_staff_tick')
            ).slice(0, 16),
            teamRoleTitle: activeDraft
              ? `${payload.displayName} · ${deptLabel}`.slice(0, 60)
              : '',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore non-fatal public badge sync errors
        }
      }
      void logAdminAction({
        action: 'admin_role',
        targetType: 'admin',
        targetId: targetUid,
        summary: `${editingUid ? 'Updated' : 'Added'} team member ${payload.displayName} (${roleDraft}, dept: ${deptDraft}, scope: ${assignedCountriesVal.join(',')})`,
      });
      showToast(
        editingUid
          ? `Updated team access for ${payload.displayName}`
          : `Added ${payload.displayName} to Admin Team`
      );
      resetForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${targetUid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMemberActive = async (rec: AdminRecord) => {
    if (rec.uid === realActorUid || rec.email === ADMIN_EMAIL) {
      showToast('Primary executive account cannot be paused here.');
      return;
    }
    const nextActive = rec.active === false;
    setBusyId(`act_${rec.uid}`);
    try {
      await updateDoc(doc(db, 'admins', rec.uid), {
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        action: 'admin_role',
        targetType: 'admin',
        targetId: rec.uid,
        summary: `${nextActive ? 'Reactivated' : 'Paused'} team member ${rec.displayName || rec.email}`,
      });
      showToast(`${rec.displayName || rec.email} ${nextActive ? 'reactivated' : 'paused'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${rec.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (rec: AdminRecord) => {
    if (rec.uid === realActorUid || rec.email === ADMIN_EMAIL) {
      showToast('Cannot delete primary Super Admin session.');
      return;
    }
    setBusyId(`del_${rec.uid}`);
    try {
      await deleteDoc(doc(db, 'admins', rec.uid));
      setConfirmRemoveUid(null);
      void logAdminAction({
        action: 'admin_role',
        targetType: 'admin',
        targetId: rec.uid,
        summary: `Removed ${rec.displayName || rec.email} from Admin Team`,
      });
      showToast(`Removed ${rec.displayName || rec.email} from Admin Team`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${rec.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              <Users className="h-5 w-5 text-[#FF5A36]" />
              Admin Team Roster &amp; Department Access ({activeCount} active / {adminRecords.length} total)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Team members sign into the separate <strong>Team Operations Dashboard</strong> with only the queues and countries you assign—keeping Executive Super Admin controls (Global Defaults, Templates, Cloud Storage, Wallets &amp; Billing) protected while allowing optional country-scoped <strong>Pages, Online/Offline &amp; Switches</strong> delegation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenTeamDashboard && (
              <button
                type="button"
                onClick={onOpenTeamDashboard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap min-h-[44px] cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Open Team Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (showAddForm) resetForm();
                else setShowAddForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D4A47] px-4 py-2 text-xs font-semibold text-white hover:bg-[#093836] whitespace-nowrap min-h-[44px] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              {showAddForm ? 'Close Editor' : 'Add Team Member'}
            </button>
          </div>
        </div>

        {/* Add / Edit Team Member Form */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleSaveMember(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] p-5 space-y-4"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {editingUid ? `Edit Team Permissions (${nameInput || editingUid})` : 'Add New Admin Team Member'}
            </h3>

            {!editingUid && adminAllUsers.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Quick Pick by Member Name, @Username, or UID
                  </label>
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="search"
                      value={memberPickSearch}
                      onChange={(e) => setMemberPickSearch(e.target.value)}
                      placeholder="Filter members..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] pl-7 pr-2.5 py-1 text-xs"
                    />
                  </div>
                </div>
                <select
                  value={selectedExistingUid}
                  onChange={(e) => handlePickUser(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3 py-2 text-xs"
                >
                  <option value="">
                    — Select Registered User ({availableNonAdminUsers.length} match) or paste UID below —
                  </option>
                  {availableNonAdminUsers.slice(0, 60).map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} {u.username ? `(@${u.username}) ` : ''}({u.countryCode} · {u.city || 'Global'}) — UID: {u.uid.slice(0, 14)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Firebase Auth User ID (UID)
                  </label>
                  {uidInput.trim() && (
                    <button
                      type="button"
                      onClick={() => void copyText(uidInput.trim(), 'User UID')}
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0D4A47] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      <Copy className="h-2.5 w-2.5" />
                      Copy
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingUid)}
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder="Exact Firebase Auth UID"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-xs disabled:opacity-60"
                />
                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                  Permissions apply directly to this verified User ID.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Team Member Email
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="staff@bikay.app"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Display Name / Title
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Ayesha K. (Support Lead)"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Security Tier Role
                </label>
                <select
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value as 'admin' | 'moderator')}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-semibold"
                >
                  <option value="moderator">Admin Team Member (Team Dashboard Only)</option>
                  <option value="admin">Executive Super Admin (Full Panel + Rules)</option>
                </select>
              </div>
            </div>

            {/* Department Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Department Preset
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ADMIN_TEAM_DEPARTMENTS.map((dep) => {
                  const selected = deptDraft === dep.id;
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => handleSelectDepartment(dep.id)}
                      className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#0D4A47] bg-[#0D4A47]/10 dark:border-emerald-400'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B]'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{dep.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {dep.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Granular Permissions Checkboxes */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Granular Operational Queue Permissions ({permsDraft.length}/{ADMIN_TEAM_PERMISSIONS.length})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPermsDraft(ADMIN_TEAM_PERMISSIONS.map((p) => p.id))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Allow All Queues
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermsDraft(['moderation'])}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Minimal (Moderation Only)
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {ADMIN_TEAM_PERMISSIONS.map((perm) => {
                  const checked = permsDraft.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer ${
                        checked
                          ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B]'
                          : 'border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-[#121C1B]/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.id)}
                        className="mt-0.5 h-4 w-4 accent-[#0D4A47] cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {perm.label}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {perm.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Country Assignment Scope */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ToggleSwitch
                  checked={allCountriesScope}
                  onChange={() => setAllCountriesScope((v) => !v)}
                  label="Access All Global Countries"
                  description="Turn off to restrict this team member to specific country queues only."
                  icon={<Globe className="h-4 w-4 text-[#0D4A47] dark:text-emerald-400" />}
                />
                {!allCountriesScope && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={countryQuery}
                      onChange={(e) => setCountryQuery(e.target.value)}
                      placeholder="Filter countries..."
                      className="w-32 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={countryPickerVal}
                      onChange={(e) => setCountryPickerVal(e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-2.5 py-1.5 text-xs"
                    >
                      {countryPickerOptions.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => addCountryToDraft()}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0D4A47] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Country
                    </button>
                  </div>
                )}
              </div>

              {!allCountriesScope && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                      Quick Add:
                    </span>
                    {['US', 'PK', 'IN', 'AE', 'GB', 'CA', 'BD', 'NG', 'SG'].map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => addCountryToDraft(code)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        + {code}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {countriesDraft.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        No countries picked yet — add at least one country above.
                      </span>
                    ) : (
                      countriesDraft.map((cc) => (
                        <button
                          key={cc}
                          type="button"
                          onClick={() => setCountriesDraft((prev) => prev.filter((c) => c !== cc))}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                        >
                          {getWorldCountry(cc).name} ({cc}) ×
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 flex-1">
                <ToggleSwitch
                  checked={activeDraft}
                  onChange={() => setActiveDraft((v) => !v)}
                  label={activeDraft ? 'Active Staff Member' : 'Access Paused'}
                />
                <ToggleSwitch
                  checked={syncPublicBadge}
                  onChange={() => setSyncPublicBadge((v) => !v)}
                  label="Sync Staff Badge"
                  description="Updates public profile staff tick & title if member exists."
                />
                <input
                  type="text"
                  maxLength={300}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Internal team notes / shift hours..."
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'save_team'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E54826] cursor-pointer"
                >
                  {busyId === 'save_team' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingUid ? 'Save Team Access' : 'Add to Admin Team'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Team Members Directory */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Configured Team Accounts ({filteredTeam.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'all' as const, label: `All (${adminRecords.length})` },
                { id: 'active' as const, label: `Active (${activeCount})` },
                { id: 'paused' as const, label: `Paused (${pausedCount})` },
                {
                  id: 'admins' as const,
                  label: `Super Admins (${adminRecords.filter((r) => r.role === 'admin').length})`,
                },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    statusFilter === pill.id
                      ? 'bg-[#0D4A47] text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3 min-h-[38px] w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, UID, email, country..."
              className="w-full bg-transparent px-2 py-1.5 text-xs focus:outline-none"
            />
          </div>
        </div>

        {filteredTeam.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No Admin Team accounts match this filter. Click <strong>Add Team Member</strong> above to assign moderators, support agents, or regional ops leads.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTeam.map((rec) => {
              const dept = ADMIN_TEAM_DEPARTMENTS.find((d) => d.id === rec.teamDepartment);
              const isSelf = rec.uid === realActorUid || rec.email === ADMIN_EMAIL;
              const isPaused = rec.active === false;
              const countriesLabel =
                !rec.assignedCountries ||
                rec.assignedCountries.length === 0 ||
                rec.assignedCountries.includes('ALL')
                  ? 'All Countries'
                  : rec.assignedCountries.join(', ');
              const hasPublicProfile = adminAllUsers.some((u) => u.uid === rec.uid);

              return (
                <div
                  key={rec.uid}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {rec.role === 'admin' ? (
                        <ShieldCheck className="h-4 w-4 text-[#0D4A47] dark:text-emerald-400 shrink-0" />
                      ) : (
                        <UserCheck className="h-4 w-4 text-[#FF5A36] shrink-0" />
                      )}
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {rec.displayName || rec.email}
                      </p>
                      <span className="font-mono-tabular text-[11px] font-semibold uppercase text-slate-500">
                        {rec.role === 'admin' ? 'Super Admin' : 'Team Member'}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isPaused ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        · {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{rec.email}</span>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => void copyText(rec.uid, 'User UID')}
                        title="Copy User UID"
                        className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                      >
                        <KeyRound className="h-3 w-3" />
                        UID: {rec.uid.slice(0, 14)}
                        {rec.uid.length > 14 ? '...' : ''}
                        <Copy className="h-2.5 w-2.5" />
                      </button>
                      <span>· {dept?.label || 'Moderation Team'} · Countries:</span>
                      <strong className="text-slate-700 dark:text-slate-200">{countriesLabel}</strong>
                    </p>
                    {Array.isArray(rec.permissions) && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Queues ({rec.permissions.length}):{' '}
                        {rec.permissions.length > 0 ? rec.permissions.join(' · ') : 'None assigned'}
                      </p>
                    )}
                    {rec.notes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                        {rec.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isSuperAdmin && hasPublicProfile && !isSelf && (
                      <button
                        type="button"
                        onClick={() => void loginAsAccount(rec.uid)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0D4A47] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#093836] cursor-pointer"
                      >
                        <LogIn className="h-3 w-3" />
                        Preview ID
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditMember(rec)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Access
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `act_${rec.uid}`}
                          onClick={() => void handleToggleMemberActive(rec)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isPaused
                              ? 'bg-[#0D4A47] text-white'
                              : 'border border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isPaused ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Reactivate
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3.5 w-3.5" />
                              Pause
                            </>
                          )}
                        </button>
                        {confirmRemoveUid === rec.uid ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === `del_${rec.uid}`}
                              onClick={() => void handleRemoveMember(rec)}
                              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              {busyId === `del_${rec.uid}` ? 'Removing...' : 'Confirm Remove'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveUid(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(rec.uid)}
                            aria-label={`Remove ${rec.email}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
