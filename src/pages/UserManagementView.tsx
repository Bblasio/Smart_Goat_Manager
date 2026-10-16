import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { UserRole, WorkerRecord } from '../types';
import {
  Users,
  Key,
  Briefcase,
  UserCheck,
  Search,
  Plus,
  X,
  Copy,
  Eye,
  EyeOff,
  Edit,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Pagination } from '../components/Pagination';

const ALL_PRIVILEGES = [
  { id: 'tasks', label: 'Daily Tasks', desc: 'Execute daily farm tasks & chores' },
  { id: 'records', label: 'Herd Registry', desc: 'Inspect goats registry & kid nursery' },
  { id: 'feeding', label: 'Inventory & Feed', desc: 'Log inventory, machinery, feeds & stock' },
  { id: 'health', label: 'Health & Vet', desc: 'Perform checkups, vaccinations & treatments' },
  { id: 'breeding', label: 'Breeding & Mating', desc: 'Record mating events & pregnant does' },
  { id: 'finances', label: 'Sales & Expenses', desc: 'Enter small commercial transactions' },
  { id: 'reports', label: 'Reports & Audits', desc: 'Access farm analytics & census audits' },
  { id: 'settings', label: 'Farm Settings', desc: 'Edit farm info & system preferences' },
];

interface UserManagementViewProps {
  onNavigate?: (view: any, subTab?: string) => void;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({ onNavigate }) => {
  const {
    farmName,
    workers,
    addWorker,
    updateWorker,
    deleteWorker,
    activeRole,
    setActiveRole,
    setActiveStaffUser,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  const isOwner = activeRole === 'Owner';
  const isAdmin = activeRole === 'Owner';

  const [searchQuery, setSearchQuery] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  // Worker Modal state
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [isEditWorkerModalOpen, setIsEditWorkerModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);

  const [staffForm, setStaffForm] = useState<{
    full_name: string;
    username: string;
    email: string;
    phone: string;
    location: string;
    role: UserRole;
    permissions: string[];
    password?: string;
  }>({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    location: 'Main Barn',
    role: 'Staff',
    permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
    password: '',
  });

  const togglePasswordReveal = (id: string) => {
    setRevealedPasswords(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleOpenAddStaff = () => {
    const pin = Math.floor(1000 + Math.random() * 9000);
    setStaffForm({
      full_name: '',
      username: '',
      email: '',
      phone: '',
      location: 'Barn 1 - Production',
      role: 'Staff',
      permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      password: `Staff@${pin}`,
    });
    setEditingWorkerId(null);
    setIsEditWorkerModalOpen(false);
    setIsAddStaffModalOpen(true);
  };

  const handleOpenEditStaff = (worker: WorkerRecord) => {
    setEditingWorkerId(worker.id);
    const role = worker.role || 'Staff';
    const initialPerms =
      worker.permissions && worker.permissions.length > 0
        ? worker.permissions
        : role === 'Owner'
        ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings']
        : role === 'Manager'
        ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports']
        : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'];

    setStaffForm({
      full_name: worker.full_name || '',
      username: worker.username || (worker.email ? worker.email.split('@')[0] : ''),
      email: worker.email || '',
      phone: worker.phone || '',
      location: worker.location || '',
      role,
      permissions: initialPerms,
      password: worker.password || '',
    });
    setIsAddStaffModalOpen(false);
    setIsEditWorkerModalOpen(true);
  };

  const handleGeneratePassword = () => {
    const pin = Math.floor(1000 + Math.random() * 9000);
    setStaffForm(prev => ({ ...prev, password: `Staff@${pin}` }));
    showToast(`Generated password: Staff@${pin}`, 'info');
  };

  const togglePermission = (permId: string) => {
    setStaffForm(prev => {
      const exists = prev.permissions.includes(permId);
      const next = exists ? prev.permissions.filter(p => p !== permId) : [...prev.permissions, permId];
      return { ...prev, permissions: next };
    });
  };

  const applyPermissionPreset = (preset: 'staff' | 'manager' | 'all') => {
    if (preset === 'staff') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Staff',
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      }));
    } else if (preset === 'manager') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Manager',
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports'],
      }));
    } else {
      setStaffForm(prev => ({
        ...prev,
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings'],
      }));
    }
  };

  const handleCopyCredentials = (worker: WorkerRecord) => {
    const username = worker.username || (worker.email ? worker.email.split('@')[0] : 'staff');
    const email = worker.email || '—';
    const pass = worker.password || 'password123';
    const text = `--- ${farmName || 'LULA FARM'} SYSTEM LOGIN CREDENTIALS ---
Staff Member: ${worker.full_name}
Assigned Role: ${worker.role || 'Staff'}
Username / ID: ${username}
Login Email: ${email}
Assigned Password: ${pass}
Sign in: Use these credentials to sign into the Lula Farm system.`;
    navigator.clipboard.writeText(text);
    showToast(`Copied login credentials for ${worker.full_name}`, 'success');
  };

  const handleSaveStaffForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.full_name.trim()) {
      showToast('Staff full name is required', 'error');
      return;
    }
    if (!staffForm.email.trim()) {
      showToast('Login email is required', 'error');
      return;
    }

    try {
      const sanitizedUsername =
        staffForm.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '') ||
        staffForm.email.split('@')[0].toLowerCase();

      if (isEditWorkerModalOpen && editingWorkerId) {
        await runWithLoading(
          async () => {
            await updateWorker(editingWorkerId, {
              full_name: staffForm.full_name.trim(),
              username: sanitizedUsername,
              email: staffForm.email.trim().toLowerCase(),
              phone: staffForm.phone.trim(),
              location: staffForm.location.trim(),
              role: staffForm.role,
              permissions: staffForm.permissions,
              password: staffForm.password?.trim() || undefined,
            });
          },
          `Updating ${staffForm.full_name} profile...`,
          'Updating staff account permissions and ledger records'
        );
        showToast(`Staff profile for ${staffForm.full_name} updated successfully.`, 'success');
        setIsEditWorkerModalOpen(false);
        setEditingWorkerId(null);
      } else {
        await runWithLoading(
          async () => {
            await addWorker({
              full_name: staffForm.full_name.trim(),
              username: sanitizedUsername,
              email: staffForm.email.trim().toLowerCase(),
              phone: staffForm.phone.trim(),
              location: staffForm.location.trim(),
              role: staffForm.role,
              permissions: staffForm.permissions,
              password: staffForm.password?.trim() || 'password123',
            });
          },
          `Registering staff member ${staffForm.full_name}...`,
          'Please wait...'
        );
        showToast(`Staff member ${staffForm.full_name} registered and saved to database.`, 'success');
        setIsAddStaffModalOpen(false);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save staff record', 'error');
    }
  };

  const handleTestStaffView = (worker: WorkerRecord) => {
    const targetRole = worker.role || 'Staff';
    setActiveRole(targetRole);
    setActiveStaffUser(worker);
    showToast(`Signed into farm view as staff: ${worker.full_name} (${targetRole})`, 'info');
    onNavigate?.('dashboard');
  };

  // Filtered workers
  const filteredWorkers = useMemo(() => {
    if (!searchQuery.trim()) return workers;
    const q = searchQuery.toLowerCase();
    return workers.filter(w => {
      return (
        w.full_name.toLowerCase().includes(q) ||
        (w.email && w.email.toLowerCase().includes(q)) ||
        (w.username && w.username.toLowerCase().includes(q)) ||
        (w.phone && w.phone.toLowerCase().includes(q)) ||
        (w.location && w.location.toLowerCase().includes(q)) ||
        (w.role && w.role.toLowerCase().includes(q))
      );
    });
  }, [workers, searchQuery]);

  // Pagination
  const [workerPage, setWorkerPage] = useState<number>(1);
  const [workerPageSize, setWorkerPageSize] = useState<number | 'all'>(25);
  const totalWorkerPages = workerPageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredWorkers.length / workerPageSize));

  const paginatedWorkers = useMemo(() => {
    if (workerPageSize === 'all') return filteredWorkers;
    const start = (workerPage - 1) * workerPageSize;
    return filteredWorkers.slice(start, start + workerPageSize);
  }, [filteredWorkers, workerPage, workerPageSize]);

  if (activeRole !== 'Owner') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4 animate-in fade-in duration-200">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto shadow-2xs">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-white">Access Restricted</h2>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
          User Management is reserved exclusively for the Farm Owner / Executive Administrator. Managers and Staff do not have permission to view or modify user accounts.
        </p>
        <button
          type="button"
          onClick={() => onNavigate?.('dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
        >
          <span>Return to Dashboard</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              User Management
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
              {farmName || 'Lula Farm'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-2xl font-normal">
            Manage farm personnel, assign system login credentials, configure roles, and administer system access privileges.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-medium text-stone-600 dark:text-stone-300 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Personnel Ledger Active</span>
          </div>
          {isOwner ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-600 text-white shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5 text-white" />
              <span>Owner Access</span>
            </span>
          ) : isAdmin ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-600 text-white shadow-2xs">
              <Briefcase className="w-3.5 h-3.5 text-white" />
              <span>Manager Admin</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Total Farm Personnel</p>
            <Users className="w-4 h-4 text-stone-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 mt-1">{workers.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Active Login Accounts</p>
            <Key className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {workers.filter(w => w.email && w.password).length}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Supervisors / Managers</p>
            <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
            {workers.filter(w => w.role === 'Manager').length}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">General Farm Staff</p>
            <UserCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
            {workers.filter(w => w.role === 'Staff' || !w.role).length}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            id="input-user-search"
            placeholder="Search staff by name, login email, assigned barn, phone, or role..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-9 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            id="btn-add-worker-main"
            onClick={handleOpenAddStaff}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Staff &amp; Assign Privileges</span>
          </button>
        )}
      </div>

      {/* Farm Staff Roster Table */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse record-table-grid">
            <thead className="sticky top-0 z-20 select-none bg-emerald-50/90 dark:bg-emerald-950/70 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  Staff Member
                </th>
                <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  System Login Details
                </th>
                <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  Assigned Role
                </th>
                <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  Assigned Privileges
                </th>
                {isAdmin && (
                  <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800 text-right">
                    Admin Controls
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
              {paginatedWorkers.length > 0 ? (
                paginatedWorkers.map((item, index) => {
                  const isEven = index % 2 === 1;
                  const role = item.role || 'Staff';
                  const isPasswordRevealed = Boolean(revealedPasswords[item.id]);
                  const itemPermissions =
                    item.permissions ||
                    (role === 'Owner'
                      ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings']
                      : role === 'Manager'
                      ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports']
                      : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances']);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                      } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
                    >
                      {/* Member Details */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-sm shrink-0">
                            {item.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                              <span>{item.full_name}</span>
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-2">
                              {item.location && <span>📍 {item.location}</span>}
                              {item.phone && (
                                <a
                                  href={`tel:${item.phone}`}
                                  className="hover:text-emerald-600 dark:hover:text-emerald-400 font-mono transition-colors"
                                >
                                  📞 {item.phone}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* System Login Details */}
                      <td className="px-5 py-3.5">
                        <div className="space-y-1.5">
                          <div className="space-y-1">
                            {item.username && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">User:</span>
                                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                                  @{item.username}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(item.username || '');
                                    showToast(`Copied username: ${item.username}`, 'info');
                                  }}
                                  className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                  title="Copy Username"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">Email:</span>
                              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                                {item.email || '—'}
                              </span>
                              {item.email && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(item.email || '');
                                    showToast(`Copied login email: ${item.email}`, 'info');
                                  }}
                                  className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                  title="Copy Login Email"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isAdmin ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Pass:</span>
                              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                                {isPasswordRevealed ? (item.password || 'password123') : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePasswordReveal(item.id)}
                                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                                title={isPasswordRevealed ? 'Hide Password' : 'Show Password'}
                              >
                                {isPasswordRevealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(item.password || 'password123');
                                  showToast('Copied password to clipboard', 'info');
                                }}
                                className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                title="Copy Password"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div className="text-xs text-stone-400 font-mono">•••••••• (Secured)</div>
                          )}
                        </div>
                      </td>

                      {/* Assigned Role */}
                      <td className="px-5 py-3.5">
                        {isAdmin ? (
                          <div className="flex items-center gap-2">
                            <select
                              id={`select-role-worker-${item.id}`}
                              value={role}
                              onChange={async e => {
                                const newRole = e.target.value as UserRole;
                                await runWithLoading(
                                  () => updateWorker(item.id, { role: newRole }),
                                  `Updating role for ${item.full_name}...`,
                                  `Assigning ${newRole} permissions to staff account`
                                );
                                showToast(`Assigned ${newRole} role to ${item.full_name}`, 'success');
                              }}
                              className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                                role === 'Owner'
                                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800'
                                  : role === 'Manager'
                                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                              }`}
                              title="Change assigned role"
                            >
                              <option value="Owner">Owner (Admin)</option>
                              <option value="Manager">Manager</option>
                              <option value="Staff">Staff</option>
                            </select>
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-white shadow-2xs ${
                              role === 'Owner'
                                ? 'bg-purple-600'
                                : role === 'Manager'
                                ? 'bg-blue-600'
                                : 'bg-emerald-600'
                            }`}
                          >
                            {role === 'Owner' && <ShieldCheck className="w-3.5 h-3.5 text-white" />}
                            {role === 'Manager' && <Briefcase className="w-3.5 h-3.5 text-white" />}
                            {role === 'Staff' && <UserCheck className="w-3.5 h-3.5 text-white" />}
                            <span>{role}</span>
                          </span>
                        )}
                      </td>

                      {/* Assigned Privileges */}
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1 max-w-xs">
                          {itemPermissions.map(perm => {
                            const pDef = ALL_PRIVILEGES.find(p => p.id === perm);
                            return (
                              <span
                                key={perm}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700"
                                title={pDef?.desc || perm}
                              >
                                <span>{pDef?.label || perm}</span>
                              </span>
                            );
                          })}
                        </div>
                      </td>

                      {/* Admin Controls */}
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              id={`btn-test-staff-${item.id}`}
                              onClick={() => handleTestStaffView(item)}
                              className="p-1.5 text-stone-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer"
                              title={`Test Farm View as ${item.full_name}`}
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              id={`btn-copy-creds-${item.id}`}
                              onClick={() => handleCopyCredentials(item)}
                              className="p-1.5 text-stone-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Copy full login credentials slip"
                            >
                              <Copy className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              id={`btn-edit-worker-${item.id}`}
                              onClick={() => handleOpenEditStaff(item)}
                              className="p-1.5 text-stone-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Edit staff profile, login password & assigned privileges"
                            >
                              <Edit className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              id={`btn-del-worker-${item.id}`}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete User?',
                                  itemName: `${item.full_name} (${item.role})`,
                                  message: 'Are you sure you want to delete this user? This action cannot be undone.',
                                  confirmText: 'Delete',
                                  cancelText: 'Cancel',
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteWorker(item.id),
                                        `Deleting ${item.full_name}...`,
                                        'Removing staff account and privileges from farm records'
                                      );
                                      showToast(`Staff record for ${item.full_name} deleted`, 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete worker record', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete staff account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="px-6 py-12 text-center text-stone-400 dark:text-stone-500">
                    No staff records found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {filteredWorkers.length > 0 && (
        <Pagination
          currentPage={workerPage}
          totalPages={totalWorkerPages}
          totalRecords={filteredWorkers.length}
          pageSize={workerPageSize}
          onPageChange={setWorkerPage}
          onPageSizeChange={setWorkerPageSize}
          pageSizeOptions={[10, 25, 50, 100, 'all']}
          itemName="workers"
          className="mt-4"
        />
      )}

      {/* Add / Edit Staff Modal */}
      {(isAddStaffModalOpen || isEditWorkerModalOpen) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl w-full max-w-xl shadow-2xl p-6 sm:p-7 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800 sticky top-0 bg-white dark:bg-stone-900 z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {isEditWorkerModalOpen ? 'Edit Staff Profile & Privileges' : 'Add Staff Member & Assign Privileges'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Assign login credentials and operational permissions for the farm
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddStaffModalOpen(false);
                  setIsEditWorkerModalOpen(false);
                  setEditingWorkerId(null);
                }}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaffForm} className="space-y-4">
              {/* 1. Personal Identity */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">1. Staff Information</h4>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffForm.full_name}
                    onChange={e => setStaffForm(prev => ({ ...prev, full_name: e.target.value }))}
                    placeholder="e.g. Samuel Kipchoge"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Phone Contact
                    </label>
                    <input
                      type="text"
                      value={staffForm.phone}
                      onChange={e => setStaffForm(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+254 7..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Assigned Station / Barn
                    </label>
                    <input
                      type="text"
                      value={staffForm.location}
                      onChange={e => setStaffForm(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="e.g. Barn 1 - Breeding Section"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* 2. System Login Credentials */}
              <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
                <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">2. System Login Credentials</h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Staff Username / Login ID
                    </label>
                    <input
                      type="text"
                      value={staffForm.username}
                      onChange={e => setStaffForm(prev => ({ ...prev, username: e.target.value }))}
                      placeholder="e.g. samuel"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      Short sign-in identifier (optional fallback to email prefix).
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Staff Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={staffForm.email}
                      onChange={e => setStaffForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="e.g. samuel@farm.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      Primary system email identifier for sign-in.
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      Assigned Login Password *
                    </label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Generate Password</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={staffForm.password || ''}
                    onChange={e => setStaffForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="e.g. password123"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                    The staff member will use this password to enter this farm account.
                  </p>
                </div>
              </div>

              {/* 3. System Role */}
              <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">3. System Role (RBAC)</h4>
                <select
                  value={staffForm.role}
                  onChange={e => {
                    const newRole = e.target.value as UserRole;
                    setStaffForm(prev => ({ ...prev, role: newRole }));
                    if (newRole === 'Staff') {
                      applyPermissionPreset('staff');
                    } else if (newRole === 'Manager') {
                      applyPermissionPreset('manager');
                    } else if (newRole === 'Owner') {
                      applyPermissionPreset('all');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Staff">Staff — Daily tasks, animal records, feeding, health, breeding, small sales &amp; expenses</option>
                  <option value="Manager">Manager — Daily farm operations, schedules, supervision &amp; herd records</option>
                  <option value="Owner">Owner — Administrator with full system access &amp; role assignment</option>
                </select>
              </div>

              {/* 4. Granular Privileges Checkboxes */}
              <div className="space-y-2.5 pt-2 border-t border-stone-200 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">4. Operational Privileges</h4>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('staff')}
                      className="px-2 py-1 text-[10px] rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 cursor-pointer font-medium"
                    >
                      Standard Staff
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('manager')}
                      className="px-2 py-1 text-[10px] rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer font-medium"
                    >
                      Manager Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('all')}
                      className="px-2 py-1 text-[10px] rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer font-medium"
                    >
                      All Access
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700">
                  {ALL_PRIVILEGES.map(p => {
                    const isChecked = staffForm.permissions.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-start gap-2.5 p-2 rounded-xl cursor-pointer select-none transition-colors border ${
                          isChecked
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                            : 'bg-white dark:bg-stone-800/80 border-stone-200 dark:border-stone-700/60 hover:bg-stone-100/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => togglePermission(p.id)}
                          className="w-4 h-4 mt-0.5 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-tight">
                            {p.label}
                          </p>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5 leading-tight">
                            {p.desc}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white dark:bg-stone-900 z-10">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddStaffModalOpen(false);
                    setIsEditWorkerModalOpen(false);
                    setEditingWorkerId(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
                >
                  {isEditWorkerModalOpen ? 'Save Changes & Privileges' : 'Add Staff Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
