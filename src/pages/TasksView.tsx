import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import {
  CheckSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  History,
  Calendar,
  Filter,
  Plus,
  Search,
  RotateCcw,
  Baby,
  Stethoscope,
  Syringe,
  Pill,
  Scissors,
  FileSpreadsheet,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
  BadgeAlert,
  Check,
  Tag,
  Trash2,
  Edit2,
  Eye,
  User,
  Users,
} from 'lucide-react';
import { AppView, FarmTaskItem, GoatRecord } from '../types';
import { suggestTaskTagAndCategory, GoatTaskSuggestion } from '../utils/taskHelper';
import { getQuarantineActionForDay } from '../utils/quarantineHelper';

export type TaskTab = 'today' | 'history';
export type AssigneeFilter = 'all' | 'staff' | 'vet';
export type TaskCategory = 'all' | 'feeding' | 'routine' | 'vaccination' | 'deworming' | 'breeding' | 'medical' | 'hoof' | 'farm_record';
export type TaskUrgency = 'overdue' | 'due_today' | 'upcoming' | 'routine';
export type { FarmTaskItem };

interface TasksViewProps {
  onNavigate?: (view: AppView) => void;
  onOpenAddModal?: (type?: any) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({ onNavigate, onOpenAddModal }) => {
  const {
    user,
    goats,
    health,
    breeding,
    sales,
    farmName,
    activeRole,
    activeStaffUser,
    logActivity,
    farmTasks,
    addFarmTask,
    deleteFarmTask,
    toggleTaskDone,
    activities,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  const isOwner = activeRole === 'Owner';
  const isVetRole = activeRole === 'Vet' || activeStaffUser?.role === 'Vet';
  const canAddTask = true;

  // Clean up any legacy duplicate tasks cached in localStorage
  useEffect(() => {
    try {
      localStorage.removeItem('sgm_farm_custom_tasks');
    } catch {}
  }, []);

  const [activeTab, setActiveTab] = useState<TaskTab>('today');
  const [assigneeFilter, setAssigneeFilter] = useState<AssigneeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<TaskCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);

  // New Task Form State
  const [newTitle, setNewTitle] = useState('');
  const [newGoatId, setNewGoatId] = useState('');
  const [newTag, setNewTag] = useState<'Health Check' | 'Gestation' | ''>('');
  const [taskSuggestion, setTaskSuggestion] = useState<GoatTaskSuggestion | null>(null);
  const [newCategory, setNewCategory] = useState<FarmTaskItem['category']>('routine');
  const [newDueDate, setNewDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newDescription, setNewDescription] = useState('');
  const [newIsImportant, setNewIsImportant] = useState(true);
  const [newAssignedRole, setNewAssignedRole] = useState<'Staff' | 'Vet' | 'All'>('Staff');

  // Dismissed task IDs (deleted from view)
  const [dismissedTaskIds, setDismissedTaskIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_dismissed_tasks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => today.toISOString().split('T')[0], [today]);

  const getDaysDiff = (targetDateStr: string): number => {
    try {
      const targetDate = new Date(targetDateStr);
      const curr = new Date(todayStr);
      const diffTime = targetDate.getTime() - curr.getTime();
      return Math.round(diffTime / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  };

  const addDaysToDate = (dateStr: string, days: number): string => {
    try {
      const d = new Date(dateStr);
      d.setDate(d.getDate() + days);
      return d.toISOString().split('T')[0];
    } catch {
      return todayStr;
    }
  };

  // Helper to identify whether a task belongs to Veterinarian or Farm Staff
  const isVetTask = (t: FarmTaskItem): boolean => {
    if (t.assigned_to_role === 'Vet') return true;
    if (t.assigned_to_role === 'Staff') return false;
    const cat = t.category;
    if (cat === 'vaccination' || cat === 'medical' || cat === 'deworming') return true;
    const title = (t.title || '').toLowerCase();
    return (
      title.includes('vaccin') ||
      title.includes('necropsy') ||
      title.includes('post-mortem') ||
      title.includes('clinical') ||
      title.includes('booster') ||
      title.includes('treatment') ||
      title.includes('deworm') ||
      t.tag === 'Health Check'
    );
  };

  const isStaffTask = (t: FarmTaskItem): boolean => {
    if (t.assigned_to_role === 'Staff' || t.assigned_to_role === 'All') return true;
    if (t.assigned_to_role === 'Vet') return false;
    return !isVetTask(t);
  };

  // Real-time sold goat keys - strictly excluded from all farm task displays
  const soldGoatKeys = useMemo(() => {
    const keys = new Set<string>();
    (sales || []).forEach(s => {
      const gTag = (s.goat_id || '').toUpperCase().trim();
      if (gTag) {
        keys.add(gTag);
        keys.add(gTag.replace(/^#/, ''));
      }
      const tagNum = ((s as any).tag_number || '').toUpperCase().trim();
      if (tagNum) {
        keys.add(tagNum);
        keys.add(tagNum.replace(/^#/, ''));
      }
    });
    goats.forEach(g => {
      const st = (g.status || '').toLowerCase().trim();
      if (st === 'sold') {
        const tag = (g.tag_number || '').toUpperCase().trim();
        const id = (g.id || '').toUpperCase().trim();
        if (tag) {
          keys.add(tag);
          keys.add(tag.replace(/^#/, ''));
        }
        if (id) {
          keys.add(id);
          keys.add(id.replace(/^#/, ''));
        }
      }
    });
    return keys;
  }, [sales, goats]);

  const isTaskForSoldGoat = (t: FarmTaskItem): boolean => {
    if (t.goat_id) {
      const gid = t.goat_id.toUpperCase().trim();
      const gidClean = gid.replace(/^#/, '');
      if (soldGoatKeys.has(gid) || soldGoatKeys.has(gidClean)) return true;
    }
    const text = `${t.title || ''} ${t.description || ''}`.toUpperCase();
    for (const key of soldGoatKeys) {
      if (key && key.length >= 3) {
        const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
        if (regex.test(text)) return true;
      }
    }
    return false;
  };

  // Derive system-generated tasks from herd, health, breeding, and active quarantine
  const systemGeneratedTasks = useMemo(() => {
    const list: FarmTaskItem[] = [];
    const goatMap = new Map<string, typeof goats[0]>();
    goats.forEach(g => goatMap.set(g.tag_number, g));

    // 0. Staff-Reported Deceased Goats Awaiting Vet Necropsy & Feedback
    goats
      .filter(g => g.status === 'Awaiting Vet' || Boolean(g.awaiting_vet_confirmation))
      .forEach(g => {
        const cleanTag = (g.tag_number || '').replace(/^#+/, '');
        list.push({
          id: `task-mortality-${g.id}`,
          title: `Post-Mortem Necropsy & Death Verification: #${cleanTag}`,
          goat_id: cleanTag,
          goat_name: g.name,
          tag: 'Health Check',
          category: 'medical',
          assigned_to_role: 'Vet',
          due_date: g.death_reported_at ? g.death_reported_at.split('T')[0] : todayStr,
          days_remaining: 0,
          urgency: 'overdue',
          description: `Reported by ${g.death_reported_by || 'Staff'}. Sighting notes: "${g.death_sighting_notes || 'Found deceased'}" - Requires veterinary clinical post-mortem examination.`,
          is_important: true,
          is_completed: false,
          created_at: g.death_reported_at || todayStr,
        });
      });

    // 1. CD/T Booster Vaccine for Expectant Does (only within 35 days of birth)
    breeding.forEach(b => {
      if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
      const dueInDays = getDaysDiff(b.expected_birth);
      if (dueInDays > 35 || dueInDays < -10) return;

      const cdtDueDate = addDaysToDate(b.expected_birth, -30);
      const diff = getDaysDiff(cdtDueDate);

      const hasRecentVaccine = health.some(
        h =>
          h.goat_id === b.female_id &&
          (h.checkup_type === 'Vaccination' || h.treatment.toLowerCase().includes('cd/t') || h.treatment.toLowerCase().includes('cdt')) &&
          getDaysDiff(h.checkup_date) >= -60
      );

      if (!hasRecentVaccine) {
        let urgency: TaskUrgency = 'upcoming';
        if (diff < 0) urgency = 'overdue';
        else if (diff === 0) urgency = 'due_today';
        else if (diff <= 7) urgency = 'upcoming';
        else urgency = 'routine';

        list.push({
          id: `task-cdt-${b.female_id}-${b.id}`,
          title: `Administer Pre-Kidding CD/T Booster (${b.female_id})`,
          goat_id: b.female_id,
          goat_name: goatMap.get(b.female_id)?.name,
          tag: 'Gestation',
          category: 'vaccination',
          assigned_to_role: 'Vet',
          due_date: cdtDueDate,
          days_remaining: diff,
          urgency,
          description: `Boost colostrum maternal antibodies before delivery date ${b.expected_birth}. Clostridium perfringens C&D + Tetanus.`,
          is_important: true,
          is_completed: false,
          created_at: b.mating_date || todayStr,
        });
      }
    });

    // 2. Kidding Stall Preparation & Maternity Care (within 7 days of delivery)
    breeding.forEach(b => {
      if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
      const dueInDays = getDaysDiff(b.expected_birth);
      if (dueInDays > 7 || dueInDays < -3) return;

      const prepDueDate = addDaysToDate(b.expected_birth, -5);
      const diff = getDaysDiff(prepDueDate);

      let urgency: TaskUrgency = 'upcoming';
      if (diff < 0) urgency = 'overdue';
      else if (diff === 0) urgency = 'due_today';
      else if (diff <= 3) urgency = 'upcoming';
      else urgency = 'routine';

      list.push({
        id: `task-maternity-prep-${b.female_id}-${b.id}`,
        title: `Prepare Clean Maternity Pen for Doe ${b.female_id}`,
        goat_id: b.female_id,
        goat_name: goatMap.get(b.female_id)?.name,
        tag: 'Gestation',
        category: 'breeding',
        assigned_to_role: 'Staff',
        due_date: prepDueDate,
        days_remaining: diff,
        urgency,
        description: `Disinfect kidding stall with agricultural lime, spread clean dry bedding, verify heat lamp, and ready iodine navel dip. Expected delivery: ${b.expected_birth}.`,
        is_important: true,
        is_completed: false,
        created_at: b.mating_date || todayStr,
      });
    });

    // 3. Clinical follow-ups on Under Treatment or Critical cases logged within 14 days
    health.forEach(h => {
      const cond = (h.condition || '').toLowerCase();
      const isCriticalOrTreating = h.status === 'Critical' || h.status === 'Under Treatment';
      const hasActiveIllness = cond.includes('sick') || cond.includes('mastitis') || cond.includes('foot rot') || cond.includes('fever') || cond.includes('wound');

      if (isCriticalOrTreating || hasActiveIllness) {
        const daysSinceCheckup = -getDaysDiff(h.checkup_date);
        if (daysSinceCheckup >= 0 && daysSinceCheckup <= 14) {
          const nextCheckDate = addDaysToDate(h.checkup_date, 5);
          const diff = getDaysDiff(nextCheckDate);

          let urgency: TaskUrgency = 'upcoming';
          if (diff < 0) urgency = 'overdue';
          else if (diff === 0) urgency = 'due_today';
          else urgency = 'upcoming';

          list.push({
            id: `task-health-followup-${h.id}`,
            title: `Follow-up Clinical Check: ${h.goat_id} (${h.condition || 'Under Treatment'})`,
            goat_id: h.goat_id,
            tag: 'Health Check',
            category: 'medical',
            assigned_to_role: 'Vet',
            due_date: nextCheckDate,
            days_remaining: diff,
            urgency,
            description: `Follow up on clinical treatment: "${h.treatment}". Monitor recovery progress and vitals.`,
            is_important: true,
            is_completed: false,
            created_at: h.checkup_date,
          });
        }
      }
    });

    // 4. Active Quarantine Daily Activity (Strictly today's current elapsed day only)
    const activeQuarantined = goats.filter(g => {
      const st = (g.status || '').toLowerCase().trim();
      if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(g.death_date)) return false;
      return g.status === 'Quarantine';
    });

    if (activeQuarantined.length > 0) {
      const todayMidnight = new Date(todayStr).getTime();
      const dayGroups = new Map<number, GoatRecord[]>();

      activeQuarantined.forEach(goat => {
        const qStartStr = goat.quarantine_start_date ? goat.quarantine_start_date.split('T')[0] : todayStr;
        const startMidnight = new Date(qStartStr).getTime();
        const daysDiff = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
        const dayElapsed = Math.max(1, daysDiff + 1);

        const existing = dayGroups.get(dayElapsed) || [];
        existing.push(goat);
        dayGroups.set(dayElapsed, existing);
      });

      Array.from(dayGroups.entries())
        .sort(([a], [b]) => a - b)
        .forEach(([dayNumber, groupGoats]) => {
          const action = getQuarantineActionForDay(dayNumber);
          const count = groupGoats.length;
          const animalLabel = count === 1 ? '1 animal' : `${count} animals`;
          const tagList = groupGoats.map(g => `#${g.tag_number.replace(/^#+/, '')}`).join(', ');
          const primaryGoat = groupGoats[0];
          const taskId = `daily-quarantine-day${dayNumber}-${todayStr}`;

          list.push({
            id: taskId,
            title: `Quarantine activity day ${dayNumber}( ${action}) for ${animalLabel}`,
            goat_id: count === 1 ? primaryGoat.tag_number : undefined,
            goat_name: count === 1 ? primaryGoat.name : undefined,
            tag: 'Health Check',
            category: 'routine',
            assigned_to_role: 'Staff',
            due_date: todayStr,
            days_remaining: 0,
            urgency: 'due_today',
            description: `Quarantine Day ${dayNumber} protocol: ${action}. Animals: ${tagList}. Dedicated feeding utensils and biosecurity sanitation required.`,
            is_important: true,
            is_completed: false,
            created_at: todayStr,
          });
        });
    }

    return list;
  }, [goats, health, breeding, todayStr]);

  // Combine system-generated tasks with farm tasks (strictly deduplicated by ID and normalized signature)
  const allTasks: FarmTaskItem[] = useMemo(() => {
    // Put farmTasks first so user completions and assigned roles take precedence over system generators
    const rawList = [...(farmTasks || []), ...systemGeneratedTasks];
    const seenIds = new Set<string>();
    const seenSignatures = new Set<string>();
    const uniqueCombined: FarmTaskItem[] = [];

    for (const t of rawList) {
      if (!t || dismissedTaskIds.includes(t.id) || isTaskForSoldGoat(t)) continue;

      const titleLower = (t.title || '').toLowerCase();
      const descLower = (t.description || '').toLowerCase();

      // Strict Quarantine rule: ONLY today's unified quarantine activity task is allowed
      const isAnyQuarantine =
        titleLower.includes('quarantine') ||
        descLower.includes('quarantine') ||
        t.id.includes('quarantine') ||
        t.id.startsWith('tsk-q-');

      if (isAnyQuarantine) {
        const isUnifiedToday =
          (t.title || '').startsWith('Quarantine activity day ') &&
          t.due_date === todayStr;
        if (!isUnifiedToday) {
          continue;
        }
      }

      // Normalized signature for deduplication
      const normSig = `${(t.title || '').trim().toLowerCase()}::${t.due_date}::${(t.goat_id || '').trim().toLowerCase()}`;
      if (seenIds.has(t.id) || seenSignatures.has(normSig)) continue;

      seenIds.add(t.id);
      seenSignatures.add(normSig);
      uniqueCombined.push(t);
    }

    return uniqueCombined;
  }, [systemGeneratedTasks, farmTasks, dismissedTaskIds, soldGoatKeys, todayStr]);

  // Delete task action (Owner only) with confirmation modal
  const handleDeleteTask = (taskId: string) => {
    if (activeRole !== 'Owner') {
      showToast('Only the Farm Owner can delete farm tasks.', 'error');
      return;
    }
    const targetTask = allTasks.find(t => t.id === taskId);

    confirmDelete({
      title: 'Delete Farm Task?',
      itemName: targetTask?.title || taskId,
      message: 'Are you sure you want to delete this task? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        await runWithLoading(
          async () => {
            try {
              await deleteFarmTask(taskId);
            } catch {}
          },
          'Removing task...',
          'Updating farm operations schedule'
        );
        setDismissedTaskIds(prev => {
          const next = [...prev, taskId];
          try {
            localStorage.setItem('sgm_dismissed_tasks', JSON.stringify(next));
          } catch {}
          return next;
        });

        showToast('Task deleted successfully', 'info');
      },
    });
  };

  // Handler to toggle task completion with strict time & date restriction
  const handleToggleTask = async (taskId: string) => {
    const targetTask = allTasks.find(t => t.id === taskId);
    if (!targetTask) return;
    const isNowCompleting = !targetTask.is_completed;

    if (isNowCompleting) {
      // 1. Future date enforcement: Neither Staff nor Vet can mark done before scheduled day
      if (targetTask.due_date && targetTask.due_date > todayStr) {
        showToast(`Scheduled for ${targetTask.due_date}. Tasks cannot be marked done before their scheduled date.`, 'error');
        return;
      }

      // 2. Staff cannot mark daily tasks done before 5:30 PM (evening lockdown)
      if (activeRole === 'Staff' || activeStaffUser?.role === 'Staff') {
        const isDueToday = !targetTask.due_date || targetTask.due_date === todayStr;
        if (isDueToday) {
          const now = new Date();
          const currentHour = now.getHours();
          const currentMin = now.getMinutes();
          if (currentHour < 17 || (currentHour === 17 && currentMin < 30)) {
            showToast('Daily tasks can only be marked done from 5:30 PM (evening lockdown).', 'error');
            return;
          }
        }
      }
      // Note: Overdue tasks bypass the 5:30 PM lockdown and can be marked done anytime!
    }

    const currentUserName = activeStaffUser?.full_name || (activeRole === 'Owner' ? (user?.owner_name || 'Farm Owner') : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');

    await runWithLoading(
      async () => {
        await toggleTaskDone(taskId, isNowCompleting, targetTask.title, currentUserName);
        showToast(isNowCompleting ? `Completed: ${targetTask.title}` : `Reopened: ${targetTask.title}`, 'success');
      },
      isNowCompleting ? 'Marking Task Done...' : 'Reopening Task...',
      targetTask.title
    );
  };

  // Handler to create a new custom farm task (persisted in FarmContext, no local state duplication)
  const handleCreateCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddTask) {
      showToast('Only farm administrators and veterinarians can schedule new tasks.', 'error');
      return;
    }
    if (!newTitle.trim()) return;

    const diff = getDaysDiff(newDueDate);
    let urgency: TaskUrgency = 'upcoming';
    if (diff < 0) urgency = 'overdue';
    else if (diff === 0) urgency = 'due_today';
    else if (diff <= 7) urgency = 'upcoming';
    else urgency = 'routine';

    const taskTitle = newTitle.trim();
    const taskDueDate = newDueDate;
    const taskCategory = newCategory;
    const taskGoatId = newGoatId.trim() || undefined;
    const taskDesc = newDescription.trim() || 'Custom farm task scheduled by management.';

    await runWithLoading(
      async () => {
        await addFarmTask({
          title: taskTitle,
          category: taskCategory,
          due_date: taskDueDate,
          urgency,
          description: taskDesc,
          goat_id: taskGoatId,
          tag: newTag || undefined,
          assigned_to_role: newAssignedRole,
          is_important: newIsImportant,
          is_completed: false,
        });
      },
      `Scheduling task: ${taskTitle}...`,
      'Saving chore to farm operational schedule'
    );

    showToast(`Farm task "${taskTitle}" scheduled for ${taskDueDate}.`, 'success');

    setNewTitle('');
    setNewGoatId('');
    setNewTag('');
    setTaskSuggestion(null);
    setNewDescription('');
    setNewAssignedRole('Staff');
    setShowAddTaskModal(false);
  };

  const handleGoatIdChange = (val: string) => {
    setNewGoatId(val);
    const suggestion = suggestTaskTagAndCategory(val, goats, breeding, health);
    setTaskSuggestion(suggestion);
    if (suggestion) {
      if (suggestion.suggestedTag) {
        setNewTag(suggestion.suggestedTag);
      }
      if (!newTitle.trim() || newTitle.startsWith('Health') || newTitle.startsWith('Gestation') || newTitle.startsWith('Follow-up')) {
        setNewTitle(suggestion.suggestedTitle);
      }
      if (newCategory === 'routine' || newCategory === 'farm_record') {
        setNewCategory(suggestion.suggestedCategory);
      }
    }
  };

  const applySuggestion = (suggestion: GoatTaskSuggestion) => {
    if (suggestion.suggestedTag) setNewTag(suggestion.suggestedTag);
    setNewCategory(suggestion.suggestedCategory);
    setNewTitle(suggestion.suggestedTitle);
  };

  // Filter pending tasks for Today's Tasks tab
  const pendingTasks = useMemo(() => {
    return allTasks
      .filter(t => {
        if (t.is_completed) return false;
        if (assigneeFilter === 'staff' && !isStaffTask(t)) return false;
        if (assigneeFilter === 'vet' && !isVetTask(t)) return false;
        if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = (t.title || '').toLowerCase().includes(q);
          const matchGoat = (t.goat_id || '').toLowerCase().includes(q);
          const matchDesc = (t.description || '').toLowerCase().includes(q);
          return matchTitle || matchGoat || matchDesc;
        }
        return true;
      })
      .sort((a, b) => {
        const aOverdue = a.due_date && a.due_date < todayStr ? 1 : 0;
        const bOverdue = b.due_date && b.due_date < todayStr ? 1 : 0;
        if (aOverdue !== bOverdue) return bOverdue - aOverdue; // overdue tasks first
        return (a.due_date || '').localeCompare(b.due_date || '');
      });
  }, [allTasks, assigneeFilter, selectedCategory, searchQuery, todayStr]);

  // Filter completed tasks for Task History tab
  const historyTasks = useMemo(() => {
    return allTasks
      .filter(t => {
        if (!t.is_completed) return false;
        if (assigneeFilter === 'staff' && !isStaffTask(t)) return false;
        if (assigneeFilter === 'vet' && !isVetTask(t)) return false;
        if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = (t.title || '').toLowerCase().includes(q);
          const matchGoat = (t.goat_id || '').toLowerCase().includes(q);
          const matchPerformer = (t.completed_by || '').toLowerCase().includes(q);
          const matchDesc = (t.description || '').toLowerCase().includes(q);
          return matchTitle || matchGoat || matchPerformer || matchDesc;
        }
        return true;
      })
      .sort((a, b) => {
        const aTime = a.completed_at ? new Date(a.completed_at).getTime() : new Date(a.due_date || 0).getTime();
        const bTime = b.completed_at ? new Date(b.completed_at).getTime() : new Date(b.due_date || 0).getTime();
        return bTime - aTime; // Most recently completed first
      });
  }, [allTasks, assigneeFilter, selectedCategory, searchQuery]);

  // Aggregate counts
  const pendingCount = allTasks.filter(t => !t.is_completed).length;
  const staffPendingCount = allTasks.filter(t => !t.is_completed && isStaffTask(t)).length;
  const vetPendingCount = allTasks.filter(t => !t.is_completed && isVetTask(t)).length;
  const overdueCount = allTasks.filter(t => !t.is_completed && t.due_date && t.due_date < todayStr).length;

  const completedCount = allTasks.filter(t => t.is_completed).length;
  const staffCompletedCount = allTasks.filter(t => t.is_completed && isStaffTask(t)).length;
  const vetCompletedCount = allTasks.filter(t => t.is_completed && isVetTask(t)).length;

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return 'Completed';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  // Helper to accurately resolve the member name who completed the task
  const getTaskCompletedBy = (task: FarmTaskItem): string => {
    // 1. If task has a specific non-generic completed_by name
    if (task.completed_by && task.completed_by !== 'Lula' && task.completed_by !== 'Farm Administrator') {
      return task.completed_by;
    }
    // 2. Cross-reference activity log for this task's completion record
    const match = activities.find(
      a =>
        a.category === 'Task' &&
        (a.action.includes(task.title) || (a.details && a.details.includes(task.title)))
    );
    if (match?.user_name && match.user_name !== 'Farm Administrator' && match.user_name !== 'Lula') {
      return match.user_name;
    }
    if (task.completed_by && task.completed_by !== 'Lula') {
      return task.completed_by;
    }
    // 3. Fallback to active staff name if staff is currently active, or 'Blasio'
    return activeStaffUser?.full_name || 'Blasio';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Top Banner */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border border-stone-200 dark:border-stone-700 shadow-sm bg-stone-100 dark:bg-stone-800">
              <img
                src="/images/nav/tasks.jpg"
                alt="Tasks & Operations"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 mb-1.5">
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Daily Task &amp; Operations Module</span>
              </div>
              <h1 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight">
                Farm Tasks &amp; Operational Schedule
              </h1>
              <p className="text-stone-500 dark:text-stone-400 text-sm mt-1 max-w-2xl font-normal">
                Assign and monitor daily farm staff operations, veterinary clinical schedules, and track member completion history.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {canAddTask && (
              <button
                type="button"
                id="btn-create-task-modal"
                onClick={() => setShowAddTaskModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Schedule Task</span>
              </button>
            )}
          </div>
        </div>

        {/* Metric summary strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-stone-100 dark:border-stone-800">
          <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-700/60">
            <div className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
              Pending Tasks
            </div>
            <div className="text-2xl font-black text-stone-900 dark:text-white mt-0.5">
              {pendingCount}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
              Overdue Tasks
            </div>
            <div className="text-2xl font-black text-rose-800 dark:text-rose-300 mt-0.5">
              {overdueCount}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/60">
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wider">
              Staff Chores Pending
            </div>
            <div className="text-2xl font-black text-sky-800 dark:text-sky-300 mt-0.5">
              {staffPendingCount}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Completed Tasks
            </div>
            <div className="text-2xl font-black text-emerald-800 dark:text-emerald-300 mt-0.5">
              {completedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-xs transition-colors space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 dark:border-stone-800 pb-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              id="tab-tasks-today"
              onClick={() => setActiveTab('today')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'today'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Today's Tasks</span>
              <span className={`px-1.5 py-0.5 rounded-md text-xs font-mono ${activeTab === 'today' ? 'bg-emerald-700 text-emerald-100' : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'}`}>
                {pendingCount}
              </span>
            </button>

            <button
              type="button"
              id="tab-tasks-history"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Task History</span>
              <span className={`px-1.5 py-0.5 rounded-md text-xs font-mono ${activeTab === 'history' ? 'bg-emerald-700 text-emerald-100' : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'}`}>
                {completedCount}
              </span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'today' ? 'Search pending tasks...' : 'Search by member name, task...'}
              className="w-full pl-9 pr-4 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-medium text-stone-900 dark:text-white placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Department / Role Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-400 font-semibold shrink-0 mr-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Assignee:</span>
            </span>
            <button
              type="button"
              onClick={() => setAssigneeFilter('all')}
              className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer ${
                assigneeFilter === 'all'
                  ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              All {activeTab === 'today' ? `(${pendingCount})` : `(${completedCount})`}
            </button>
            <button
              type="button"
              onClick={() => setAssigneeFilter('staff')}
              className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                assigneeFilter === 'staff'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
              }`}
            >
              <span>🧑‍🌾 Farm Staff</span>
              <span className="font-mono text-[11px] opacity-80">
                {activeTab === 'today' ? `(${staffPendingCount})` : `(${staffCompletedCount})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setAssigneeFilter('vet')}
              className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                assigneeFilter === 'vet'
                  ? 'bg-sky-700 text-white shadow-2xs'
                  : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40'
              }`}
            >
              <span>🩺 Veterinarian</span>
              <span className="font-mono text-[11px] opacity-80">
                {activeTab === 'today' ? `(${vetPendingCount})` : `(${vetCompletedCount})`}
              </span>
            </button>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-400 font-semibold shrink-0 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Category:</span>
            </span>
            {[
              { id: 'all', label: 'All' },
              { id: 'feeding', label: 'Feeding' },
              { id: 'routine', label: 'Chores & Cleaning' },
              { id: 'vaccination', label: 'Vaccines' },
              { id: 'medical', label: 'Clinical' },
              { id: 'breeding', label: 'Breeding' },
            ].map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id as TaskCategory)}
                className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-stone-800 dark:bg-stone-200 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-stone-800/60 text-stone-500 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: TODAY'S TASKS (OPERATIONAL SCHEDULE) */}
        {activeTab === 'today' && (
          <div className="space-y-3">
            {pendingTasks.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  All Scheduled Tasks Completed
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
                  There are no pending farm staff chores or veterinary appointments under this filter.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(true)}
                  className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-emerald-500 cursor-pointer"
                >
                  + Schedule New Task
                </button>
              </div>
            ) : (
              pendingTasks.map(task => {
                const isOverdue = task.due_date && task.due_date < todayStr;
                const isDueToday = !task.due_date || task.due_date === todayStr;
                const isVet = isVetTask(task);

                return (
                  <div
                    key={task.id}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isOverdue
                        ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/70'
                        : isDueToday
                        ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/70'
                        : 'bg-stone-50/60 dark:bg-stone-800/40 border-stone-200 dark:border-stone-800 hover:border-emerald-300 dark:hover:border-emerald-700'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        id={`btn-complete-task-${task.id}`}
                        onClick={() => handleToggleTask(task.id)}
                        className="mt-0.5 w-6 h-6 rounded-lg border-2 border-stone-300 dark:border-stone-600 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        title="Mark task as done"
                      >
                        <Check className="w-3.5 h-3.5 text-transparent hover:text-emerald-600" />
                      </button>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900 dark:text-white text-sm sm:text-base">
                            {task.title}
                          </span>

                          {/* Assignee Badge */}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                              isVet
                                ? 'bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800'
                            }`}
                          >
                            <span>{isVet ? '🩺 Vet Clinical' : '🧑‍🌾 Staff Chore'}</span>
                          </span>

                          {task.is_important && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
                              ⭐ Important
                            </span>
                          )}

                          {task.tag === 'Gestation' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] flex items-center gap-1">
                              <span>🤰</span>
                              <span>Gestation</span>
                            </span>
                          )}

                          {task.tag === 'Health Check' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800 flex items-center gap-1">
                              <span>🩺</span>
                              <span>Health Check</span>
                            </span>
                          )}

                          {isOverdue && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300">
                              Overdue
                            </span>
                          )}

                          {isDueToday && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                              Due Today
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
                          {task.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 dark:text-stone-400 pt-1">
                          {task.goat_id && (
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                              🏷️ {task.goat_id} {task.goat_name ? `(${task.goat_name})` : ''}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-stone-400" />
                            Target: {task.due_date}
                          </span>
                          <span className="capitalize">
                            Category: {task.category.replace('_', ' ')}
                          </span>
                          {task.created_by && (
                            <span className="text-stone-400">
                              Assigned by: {task.created_by}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:self-center shrink-0">
                      {isOwner && (
                        <button
                          type="button"
                          id={`btn-del-task-${task.id}`}
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                          title="Delete scheduled task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: TASK HISTORY (COMPLETED TASKS & MEMBER NAMES) */}
        {activeTab === 'history' && (
          <div className="space-y-3">
            {historyTasks.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-stone-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  No Completed Tasks Recorded
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
                  When farm staff or veterinary personnel mark tasks done, their actions and member names will appear here.
                </p>
              </div>
            ) : (
              historyTasks.map(task => {
                const isVet = isVetTask(task);
                const performerName = getTaskCompletedBy(task);

                return (
                  <div
                    key={task.id}
                    className="p-4 sm:p-5 rounded-2xl bg-stone-50/60 dark:bg-stone-800/30 border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-300 dark:border-emerald-800">
                        <Check className="w-4 h-4" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900 dark:text-white text-sm sm:text-base">
                            {task.title}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isVet
                                ? 'bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800'
                            }`}
                          >
                            {isVet ? 'Vet' : 'Staff'}
                          </span>
                        </div>

                        <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                          {performerName} completed the task
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-stone-400" />
                            <span>{formatDateTime(task.completed_at || task.due_date)}</span>
                          </span>

                          {task.goat_id && (
                            <span className="font-mono text-xs font-bold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md">
                              🏷️ #{task.goat_id.replace(/^#+/, '')}
                            </span>
                          )}

                          <span>Scheduled Due: {task.due_date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task.id)}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reopen Task</span>
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          id={`btn-del-hist-${task.id}`}
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                          title="Delete task from history"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* SCHEDULE NEW FARM TASK MODAL */}
      {showAddTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-emerald-600" />
                <h3 className="text-lg font-bold text-stone-900 dark:text-white">
                  Schedule Farm Task
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTaskModal(false)}
                className="w-8 h-8 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomTask} className="space-y-4 text-xs">
              {/* Assignee / Responsible Department */}
              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1.5">
                  Assign Task To *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewAssignedRole('Staff')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newAssignedRole === 'Staff'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-400'
                    }`}
                  >
                    <span>🧑‍🌾</span>
                    <span>Farm Staff</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAssignedRole('Vet')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newAssignedRole === 'Vet'
                        ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                        : 'bg-sky-50/60 dark:bg-sky-950/30 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/60 hover:border-sky-400'
                    }`}
                  >
                    <span>🩺</span>
                    <span>Veterinarian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAssignedRole('All')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newAssignedRole === 'All'
                        ? 'bg-stone-800 dark:bg-stone-200 text-white dark:text-stone-900 border-stone-800 dark:border-stone-200 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/60 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-stone-400'
                    }`}
                  >
                    <span>👥</span>
                    <span>All Team</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Morning Pen Cleaning, Deworming Nursery Kids, Hoof Inspection"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                    Livestock Tag / Goat ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. GT-002"
                    value={newGoatId}
                    onChange={e => handleGoatIdChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                    Category *
                  </label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                  >
                    <option value="routine">Chores &amp; Cleaning</option>
                    <option value="feeding">Feeding &amp; Nutrition</option>
                    <option value="vaccination">Vaccination</option>
                    <option value="deworming">Deworming</option>
                    <option value="breeding">Breeding &amp; Maternity</option>
                    <option value="medical">Clinical Medical</option>
                    <option value="hoof">Hoof Trimming</option>
                    <option value="farm_record">Farm Record / Management</option>
                  </select>
                </div>
              </div>

              {/* Smart Tag / Focus Selector */}
              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1.5">
                  Task Focus Tag
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTag('')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                      newTag === ''
                        ? 'bg-stone-800 dark:bg-stone-200 text-white dark:text-stone-900 border-stone-800 dark:border-stone-200 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/60 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-stone-400'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTag('Health Check')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newTag === 'Health Check'
                        ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                        : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/70 hover:border-sky-400'
                    }`}
                  >
                    <span>🩺</span>
                    <span>Health Check</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTag('Gestation')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newTag === 'Gestation'
                        ? 'bg-[#0F6E56] text-white border-[#0F6E56]'
                        : 'bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border-[#C3E6D6] dark:border-[#085041] hover:border-[#0F6E56]'
                    }`}
                  >
                    <span>🤰</span>
                    <span>Gestation</span>
                  </button>
                </div>
              </div>

              {/* Automatic Suggestion Banner */}
              {taskSuggestion && (
                <div className="p-3.5 rounded-2xl bg-[#E7F4EE] dark:bg-[#04342C] border border-[#C3E6D6] dark:border-[#085041] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium tracking-wider uppercase text-[#0F6E56] dark:text-[#5DCAA5]">
                        Auto Suggestion:
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          taskSuggestion.suggestedTag === 'Gestation'
                            ? 'bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]'
                            : 'bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-300/70'
                        }`}
                      >
                        {taskSuggestion.suggestedTag === 'Gestation' ? '🤰 Gestation' : '🩺 Health Check'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#085041] dark:text-[#C3E6D6] font-normal">
                      {taskSuggestion.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applySuggestion(taskSuggestion)}
                    className="self-start sm:self-center px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl text-xs font-medium shrink-0 transition-colors cursor-pointer"
                  >
                    Apply Suggestion
                  </button>
                </div>
              )}

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  Target Due Date *
                </label>
                <input
                  type="date"
                  required
                  value={newDueDate}
                  onChange={e => setNewDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  Action Protocol / Details
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  placeholder="Enter specific instructions for staff or vet..."
                  className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="chk-important-task"
                  checked={newIsImportant}
                  onChange={e => setNewIsImportant(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded-sm border-stone-300 focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="chk-important-task" className="text-stone-700 dark:text-stone-300 font-bold cursor-pointer">
                  Mark as High-Priority Task
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer"
                >
                  Schedule Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
