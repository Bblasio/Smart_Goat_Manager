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
  Stethoscope,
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
  UserPlus,
  RotateCw,
} from 'lucide-react';
import { Pagination } from '../components/Pagination';
import { ButtonLoader } from '../components/loaders';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';
import { evaluatePasswordPolicy, generateStrongStaffPassword } from '../utils/passwordPolicy';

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
    user,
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
  const [isSubmittingStaff, setIsSubmittingStaff] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  // Worker Modal state
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [isEditWorkerModalOpen, setIsEditWorkerModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(true);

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
    setStaffForm({
      full_name: '',
      username: '',
      email: '',
      phone: '',
      location: 'Barn 1 - Production',
      role: 'Staff',
      permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      password: generateStrongStaffPassword(),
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
        : role === 'Vet'
        ? ['tasks', 'records', 'health', 'breeding']
        : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'];

    setStaffForm({
      full_name: worker.full_name || '',
      username: worker.username || (worker.email ? worker.email.split('@')[0] : ''),
      email: worker.email || '',
      phone: worker.phone || '',
      location: worker.location || '',
      role,
      permissions: initialPerms,
      password: '',
    });
    setIsAddStaffModalOpen(false);
    setIsEditWorkerModalOpen(true);
  };

  const handleGeneratePassword = () => {
    const strongPass = generateStrongStaffPassword();
    setStaffForm(prev => ({ ...prev, password: strongPass }));
    showToast(`Generated strong password: ${strongPass}`, 'info');
  };

  const togglePermission = (permId: string) => {
    setStaffForm(prev => {
      const exists = prev.permissions.includes(permId);
      const next = exists ? prev.permissions.filter(p => p !== permId) : [...prev.permissions, permId];
      return { ...prev, permissions: next };
    });
  };

  const applyPermissionPreset = (preset: 'staff' | 'vet' | 'all') => {
    if (preset === 'staff') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Staff',
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      }));
    } else if (preset === 'vet') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Vet',
        permissions: ['tasks', 'records', 'health', 'breeding'],
      }));
    } else {
      setStaffForm(prev => ({
        ...prev,
        role: 'Owner',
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
    const candidatePass = (staffForm.password || '').trim();
    if (!isEditWorkerModalOpen || candidatePass.length > 0) {
      const policy = evaluatePasswordPolicy(candidatePass);
      if (!policy.isValid) {
        showToast(`Password requires ${policy.missingPolicies.join(', ')}`, 'error');
        return;
      }
    }

    setIsSubmittingStaff(true);
    try {
      const sanitizedUsername =
        staffForm.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '') ||
        staffForm.email.split('@')[0].toLowerCase();

      if (isEditWorkerModalOpen && editingWorkerId) {
        await runWithLoading(
          async () => {
            const updatePayload: Partial<WorkerRecord> = {
              full_name: staffForm.full_name.trim(),
              username: sanitizedUsername,
              email: staffForm.email.trim().toLowerCase(),
              phone: staffForm.phone.trim(),
              location: staffForm.location.trim(),
              role: staffForm.role,
              permissions: staffForm.permissions,
            };
            if (staffForm.password && staffForm.password.trim()) {
              updatePayload.password = staffForm.password.trim();
            }
            await updateWorker(editingWorkerId, updatePayload);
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
    } finally {
      setIsSubmittingStaff(false);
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
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="rounded-2xl p-4 sm:p-5 bg-emerald-50/45 dark:bg-[#131F1A] border border-white dark:border-stone-800 flex items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
            User Management
          </h1>
          <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
            {farmName || 'Lula Farm'}
          </span>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Total Farm Personnel</p>
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 mt-1">{workers.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Active Login Accounts</p>
            <Key className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {workers.filter(w => w.email && w.password).length}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Veterinary Officers (Vet)</p>
            <Stethoscope className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-teal-700 dark:text-teal-400 mt-1">
            {workers.filter(w => w.role === 'Vet').length}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">General Farm Staff</p>
            <UserCheck className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#0F6E56] dark:text-emerald-400 mt-1">
            {workers.filter(w => w.role === 'Staff' || !w.role).length}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-3 rounded-2xl border border-white dark:border-stone-800 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            id="input-user-search"
            placeholder="Search staff by name, email, username, phone, or role..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-9 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400 shadow-2xs"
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

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {isOwner && (
            <OwnerExportMenu
              onExportPDF={async () => {
                const list = filteredWorkers;
                if (list.length === 0) {
                  showToast('No user accounts match current filters.', 'info');
                  return;
                }
                const ok = await exportBrandedSectionPDF({
                  title: 'USER ACCOUNTS & STAFF ROSTER',
                  subtitle: `${list.length} staff/vet account(s)`,
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'user_accounts_roster',
                  sections: [
                    {
                      headers: ['NO', 'FULL NAME', 'USERNAME', 'ROLE', 'PHONE', 'EMAIL', 'PERMISSIONS'],
                      rows: list.map((w, i) => [
                        i + 1,
                        w.full_name || '—',
                        w.username || '—',
                        w.role || 'Staff',
                        w.phone || '—',
                        w.email || '—',
                        Array.isArray(w.permissions) && w.permissions.length > 0
                          ? w.permissions.join(', ')
                          : 'Default',
                      ]),
                      statusColumnIndexes: [3],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} staff accounts to PDF.`, 'success');
              }}
              onExportExcel={async () => {
                const list = filteredWorkers;
                if (list.length === 0) {
                  showToast('No user accounts match current filters.', 'info');
                  return;
                }
                const ok = await downloadBrandedExcel({
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  filename: 'user_accounts_roster',
                  sheets: [
                    {
                      sheetName: 'Staff Roster',
                      title: 'User Accounts & Staff Roster',
                      subtitle: `Accounts: ${list.length} (Credentials excluded for security)`,
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Full Name', width: 24, align: 'left', bold: true },
                        { header: 'Username', width: 18, align: 'left' },
                        { header: 'Role', width: 14, align: 'center', statusStyled: true },
                        { header: 'Phone', width: 16, align: 'left' },
                        { header: 'Email', width: 26, align: 'left' },
                        { header: 'Permissions', width: 34, align: 'left' },
                      ],
                      rows: list.map((w, i) => [
                        i + 1,
                        w.full_name || '—',
                        w.username || '—',
                        w.role || 'Staff',
                        w.phone || '—',
                        w.email || '—',
                        Array.isArray(w.permissions) && w.permissions.length > 0
                          ? w.permissions.join(', ')
                          : 'Default',
                      ]),
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} staff accounts to Excel (.xlsx).`, 'success');
              }}
            />
          )}
          {isAdmin && (
            <button
              type="button"
              id="btn-add-worker-main"
              onClick={handleOpenAddStaff}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add User</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile View (< 768px): Responsive Staff Cards */}
      <div className="md:hidden space-y-2.5">
        {paginatedWorkers.length > 0 ? (
          paginatedWorkers.map((item, idx) => {
            const role = item.role || 'Staff';
            return (
              <div
                key={`mobile-user-${item.id || idx}`}
                className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                      {item.full_name}
                    </div>
                    <div className="text-xs font-mono text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                      {item.username || (item.email ? item.email.split('@')[0] : 'user')}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-lg text-[9px] sm:text-[11px] font-bold shrink-0 ${
                      role === 'Owner'
                        ? 'bg-[#0e382c] text-white border border-transparent'
                        : role === 'Vet'
                        ? 'bg-teal-50 text-black dark:bg-teal-950/60 dark:text-white border border-white dark:border-stone-800'
                        : 'bg-emerald-50 text-black dark:bg-emerald-950/60 dark:text-white border border-white dark:border-stone-800'
                    }`}
                  >
                    {role}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-400 text-[11px]">Phone</span>
                    <span className="font-mono text-stone-700 dark:text-stone-300">{item.phone || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-400 text-[11px]">Email</span>
                    <span className="font-mono text-stone-700 dark:text-stone-300 truncate">{item.email || '—'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => handleOpenEditStaff(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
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
                              'Removing staff account from farm records'
                            );
                            showToast(`Staff record for ${item.full_name} deleted`, 'info');
                          } catch (err: any) {
                            showToast(err?.message || 'Failed to delete worker', 'error');
                          }
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 text-stone-400 text-xs">
            No staff records found matching your search.
          </div>
        )}
      </div>

      {/* Farm Staff Roster Table */}
      <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse record-table-grid">
            <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
              <tr>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold">
                  Name
                </th>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold">
                  Phone Number
                </th>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold">
                  Email
                </th>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold">
                  Username
                </th>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold">
                  Role
                </th>
                <th className="px-3.5 py-2.5 bg-[#0F6E56] text-white font-bold text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-[#131F1A] divide-stone-200/50 dark:divide-stone-800/80">
              {paginatedWorkers.length > 0 ? (
                paginatedWorkers.map((item, index) => {
                  const isEven = index % 2 === 1;
                  const role = item.role || 'Staff';

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                      } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                    >
                      {/* 1. Name (Only name, no other info) */}
                      <td className="px-3.5 py-2.5 font-semibold text-stone-900 dark:text-stone-100 text-sm whitespace-nowrap">
                        {item.full_name}
                      </td>

                      {/* 2. Phone Number */}
                      <td className="px-3.5 py-2.5 font-mono text-xs text-stone-700 dark:text-stone-300 whitespace-nowrap">
                        {item.phone || '—'}
                      </td>

                      {/* 3. Email */}
                      <td className="px-3.5 py-2.5 font-mono text-xs text-stone-700 dark:text-stone-300 whitespace-nowrap">
                        {item.email || '—'}
                      </td>

                      {/* 4. Username (Without @ prefix) */}
                      <td className="px-3.5 py-2.5 font-mono text-xs text-stone-800 dark:text-stone-200 whitespace-nowrap">
                        {item.username || (item.email ? item.email.split('@')[0] : 'user')}
                      </td>

                      {/* 5. Role */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-[10px] sm:text-xs font-bold shadow-2xs ${
                            role === 'Owner'
                              ? 'bg-[#0e382c] text-white dark:bg-emerald-950/90 dark:text-white border border-transparent dark:border-stone-800'
                              : role === 'Vet'
                              ? 'bg-teal-50 text-black dark:bg-teal-950/60 dark:text-white border border-white dark:border-stone-800'
                              : 'bg-emerald-50 text-black dark:bg-emerald-950/60 dark:text-white border border-white dark:border-stone-800'
                          }`}
                        >
                          {role}
                        </span>
                      </td>

                      {/* 6. Action (Test view removed, only edit and delete) */}
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            id={`btn-edit-worker-${item.id}`}
                            onClick={() => handleOpenEditStaff(item)}
                            className="p-1.5 text-stone-500 hover:text-black dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                            title="Edit user details & permissions"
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
                                      'Removing staff account from farm records'
                                    );
                                    showToast(`Staff record for ${item.full_name} deleted`, 'info');
                                  } catch (err: any) {
                                    showToast(err?.message || 'Failed to delete worker', 'error');
                                  }
                                },
                              });
                            }}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-stone-400 dark:text-stone-500">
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

      {/* Add / Edit Staff Modal matching screenshot */}
      {(isAddStaffModalOpen || isEditWorkerModalOpen) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl w-full max-w-lg shadow-2xl p-6 sm:p-7 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#dcf3e7] text-[#0e5c3e] flex items-center justify-center shrink-0">
                  <UserPlus className="w-6 h-6 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                    {isEditWorkerModalOpen ? 'Edit Staff Member' : 'Add Staff Member'}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Create login credentials and assign a system role.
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
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaffForm} className="space-y-4 pt-1">
              {/* 1. STAFF INFORMATION */}
              <div className="space-y-3">
                <div className="w-full bg-[#dcf3e7] dark:bg-[#0e382c]/40 text-[#0e5c3e] dark:text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider">
                  1. STAFF INFORMATION
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffForm.full_name}
                    onChange={e => setStaffForm(prev => ({ ...prev, full_name: e.target.value }))}
                    placeholder="e.g. Samuel Kipchoge"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                      Phone Contact
                    </label>
                    <input
                      type="text"
                      value={staffForm.phone}
                      onChange={e => setStaffForm(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+254 7..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                      Assigned Station / Barn
                    </label>
                    <input
                      type="text"
                      value={staffForm.location}
                      onChange={e => setStaffForm(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="Barn 1 - Production"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                  </div>
                </div>
              </div>

              {/* 2. SYSTEM LOGIN CREDENTIALS */}
              <div className="space-y-3">
                <div className="w-full bg-[#dcf3e7] dark:bg-[#0e382c]/40 text-[#0e5c3e] dark:text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider">
                  2. SYSTEM LOGIN CREDENTIALS
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                      Staff Username / Login ID
                    </label>
                    <input
                      type="text"
                      value={staffForm.username}
                      onChange={e => setStaffForm(prev => ({ ...prev, username: e.target.value }))}
                      placeholder="e.g. samuel"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                      Staff Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={staffForm.email}
                      onChange={e => setStaffForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="e.g. samuel@farm.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-gray-900 dark:text-gray-200">
                      {isEditWorkerModalOpen ? 'New Password' : 'Password *'}
                    </label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="text-xs font-bold text-[#0e5c3e] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Generate Password</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showModalPassword ? 'text' : 'password'}
                      required={!isEditWorkerModalOpen}
                      value={staffForm.password || ''}
                      onChange={e => setStaffForm(prev => ({ ...prev, password: e.target.value }))}
                      placeholder={isEditWorkerModalOpen ? 'Leave blank to keep current' : 'Enter password'}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalPassword(prev => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer"
                      aria-label={showModalPassword ? 'Hide password' : 'Show password'}
                    >
                      {showModalPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. SYSTEM ROLE */}
              <div className="space-y-2">
                <div className="w-full bg-[#dcf3e7] dark:bg-[#0e382c]/40 text-[#0e5c3e] dark:text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider">
                  3. SYSTEM ROLE
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-900 dark:text-gray-200 mb-1">
                    System Role
                  </label>
                  <select
                    value={staffForm.role}
                    onChange={e => {
                      const newRole = e.target.value as UserRole;
                      const perms = newRole === 'Owner'
                        ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings']
                        : newRole === 'Vet'
                        ? ['tasks', 'records', 'health', 'breeding']
                        : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'];
                      setStaffForm(prev => ({
                        ...prev,
                        role: newRole,
                        permissions: perms,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400 cursor-pointer"
                  >
                    <option value="Staff">Staff</option>
                    <option value="Vet">Vet</option>
                    <option value="Owner">Owner</option>
                  </select>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={isSubmittingStaff}
                  onClick={() => {
                    setIsAddStaffModalOpen(false);
                    setIsEditWorkerModalOpen(false);
                    setEditingWorkerId(null);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <ButtonLoader
                  type="submit"
                  isLoading={isSubmittingStaff}
                  loadingText={isEditWorkerModalOpen ? 'Saving Changes...' : 'Adding Staff...'}
                  className="px-6 py-2.5 bg-[#0e5c3e] hover:bg-[#093d29] text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                >
                  {isEditWorkerModalOpen ? 'Save Changes' : 'Add Staff Member'}
                </ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
