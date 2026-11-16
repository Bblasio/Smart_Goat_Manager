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
  AlertCircle,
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
  Eye,
  User,
  Users,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AppView, FarmTaskItem, GoatRecord, FarmActivity, WorkerRecord } from '../types';
import { suggestTaskTagAndCategory, GoatTaskSuggestion, getDailyFarmOperationTasks } from '../utils/taskHelper';
import { getQuarantineActionForDay } from '../utils/quarantineHelper';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
} from '../utils/healthMetricsHelper';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';

export type TaskTab = 'today_reports' | 'scheduled' | 'history';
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
    mortalities,
    kidGrowthRecords,
    farmName,
    activeRole,
    activeStaffUser,
    logActivity,
    farmTasks,
    addFarmTask,
    deleteFarmTask,
    toggleTaskDone,
    activities,
    workers,
    dailyReports,
    acknowledgeDailyReport,
    carryOverTask,
    remindReporter,
    vaccinationEvents,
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

  const [activeTab, setActiveTab] = useState<TaskTab>('today_reports');
  const [expandStaffDone, setExpandStaffDone] = useState(false);
  const [expandVetDone, setExpandVetDone] = useState(false);
  const [carriedOverTasks, setCarriedOverTasks] = useState<Record<string, boolean>>({});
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
    const cat = (t.category || '').toLowerCase();
    if (cat === 'vaccination' || cat === 'medical' || cat === 'deworming' || cat === 'clinical' || cat === 'health') return true;
    const title = (t.title || '').toLowerCase();
    const desc = (t.description || '').toLowerCase();
    return (
      title.includes('vaccin') ||
      title.includes('necropsy') ||
      title.includes('post-mortem') ||
      title.includes('clinical') ||
      title.includes('booster') ||
      title.includes('treatment') ||
      title.includes('deworm') ||
      title.includes('examination') ||
      desc.includes('clinical') ||
      desc.includes('veterinary') ||
      t.tag === 'Health Check'
    );
  };

  const isStaffTask = (t: FarmTaskItem): boolean => {
    if (t.assigned_to_role === 'Staff' || t.assigned_to_role === 'All') return true;
    if (t.assigned_to_role === 'Vet') return false;
    return !isVetTask(t);
  };

  // Real-time sold & dead goat keys - strictly excluded from all farm task displays
  const soldGoatKeys = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );

  const isTaskForSoldGoat = (t: FarmTaskItem): boolean => {
    if (t.goat_id && isIdentifierSoldOrDead(t.goat_id, soldGoatKeys)) {
      return true;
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
    goats.forEach(g => {
      goatMap.set(g.tag_number, g);
      goatMap.set((g.tag_number || '').replace(/^#+/, '').trim().toUpperCase(), g);
    });

    // 0. Staff-Reported Deceased Goats Awaiting Vet Necropsy & Feedback
    goats
      .filter(
        g =>
          (g.status === 'Awaiting Vet' || Boolean(g.awaiting_vet_confirmation)) &&
          !isGoatStatusExited(g.status, g.death_date) &&
          !isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) &&
          !isIdentifierSoldOrDead(g.id, soldGoatKeys)
      )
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
      if (isIdentifierSoldOrDead(b.female_id, soldGoatKeys)) return;
      const doeMatch = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').replace(/^#+/, '').trim().toUpperCase());
      if (doeMatch && isGoatStatusExited(doeMatch.status, doeMatch.death_date)) return;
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
      if (isIdentifierSoldOrDead(b.female_id, soldGoatKeys)) return;
      const doeMatch = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').replace(/^#+/, '').trim().toUpperCase());
      if (doeMatch && isGoatStatusExited(doeMatch.status, doeMatch.death_date)) return;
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
      if (isIdentifierSoldOrDead(h.goat_id, soldGoatKeys)) return;
      const matchedG = goatMap.get(h.goat_id) || goatMap.get((h.goat_id || '').replace(/^#+/, '').trim().toUpperCase());
      if (matchedG && isGoatStatusExited(matchedG.status, matchedG.death_date)) return;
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
      if (isGoatStatusExited(g.status, g.death_date)) return false;
      if (isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) || isIdentifierSoldOrDead(g.id, soldGoatKeys)) return false;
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
  }, [goats, health, breeding, todayStr, soldGoatKeys]);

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
        showToast('Can only be completed on the scheduled date', 'error');
        return;
      }

      // 2. Evening lockdown tasks can only be completed at the end of the day (from 5:30 PM)
      // Morning and daytime chores (feeding, cleaning, kid care, field chores, etc.) can be marked done realistically in morning or afternoon
      if (activeRole === 'Staff' || activeStaffUser?.role === 'Staff') {
        const isDueToday = !targetTask.due_date || targetTask.due_date === todayStr;
        if (isDueToday) {
          const titleLower = (targetTask.title || '').toLowerCase();
          const isEveningTask =
            titleLower.includes('evening') ||
            titleLower.includes('lockdown') ||
            titleLower.includes('night') ||
            titleLower.includes('pen lockdown');

          if (isEveningTask) {
            const now = new Date();
            const currentHour = now.getHours();
            const currentMin = now.getMinutes();
            if (currentHour < 17 || (currentHour === 17 && currentMin < 30)) {
              showToast('Can only be completed at the end of the day', 'error');
              return;
            }
          }
        }
      }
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

  // Filter future tasks added by owner or scheduled for future dates (Scheduled Tab)
  const futureScheduledTasks = useMemo(() => {
    return allTasks
      .filter(t => {
        if (t.is_completed) return false;
        if (!t.due_date || t.due_date <= todayStr) return false;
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
      .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  }, [allTasks, assigneeFilter, selectedCategory, searchQuery, todayStr]);

  // Aggregate counts
  const pendingCount = allTasks.filter(t => !t.is_completed).length;
  const staffPendingCount = allTasks.filter(t => !t.is_completed && isStaffTask(t)).length;
  const vetPendingCount = allTasks.filter(t => !t.is_completed && isVetTask(t)).length;
  const overdueCount = allTasks.filter(t => !t.is_completed && t.due_date && t.due_date < todayStr).length;

  const futureScheduledCount = allTasks.filter(t => !t.is_completed && t.due_date && t.due_date > todayStr).length;
  const futureStaffCount = allTasks.filter(t => !t.is_completed && t.due_date && t.due_date > todayStr && isStaffTask(t)).length;
  const futureVetCount = allTasks.filter(t => !t.is_completed && t.due_date && t.due_date > todayStr && isVetTask(t)).length;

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

  const formattedDateStr = useMemo(() => {
    return today.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [today]);

  const handleAcknowledgeReport = async (reportId: string, roleName: string) => {
    await runWithLoading(
      async () => {
        await acknowledgeDailyReport(reportId);
        showToast(`${roleName} daily report acknowledged`, 'success');
      },
      'Acknowledging Report...',
      'Updating report review status'
    );
  };

  const handleCarryOver = async (taskId: string, reason?: string) => {
    await runWithLoading(
      async () => {
        await carryOverTask(taskId, reason);
        setCarriedOverTasks(prev => ({ ...prev, [taskId]: true }));
        showToast('Task carried over to tomorrow', 'success');
      },
      'Carrying Over Task...',
      'Rescheduling task to tomorrow'
    );
  };

  // Reminder tracking for Staff and Vet daily reports
  const [remindedRoles, setRemindedRoles] = useState<Record<string, string>>(() => {
    const res: Record<string, string> = {};
    try {
      const staffRem = localStorage.getItem('sgm_report_reminder_staff');
      if (staffRem) {
        const parsed = JSON.parse(staffRem);
        if (parsed.date === todayStr) res['Staff'] = parsed.time;
      }
      const vetRem = localStorage.getItem('sgm_report_reminder_vet');
      if (vetRem) {
        const parsed = JSON.parse(vetRem);
        if (parsed.date === todayStr) res['Vet'] = parsed.time;
      }
    } catch {}
    return res;
  });

  const handleRemind = async (role: 'Staff' | 'Vet') => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await runWithLoading(
      async () => {
        await remindReporter(role);
        setRemindedRoles(prev => ({ ...prev, [role]: timeStr }));
        try {
          localStorage.setItem(
            `sgm_report_reminder_${role.toLowerCase()}`,
            JSON.stringify({ date: todayStr, time: timeStr })
          );
        } catch {}
        showToast(`Reminder sent to ${role === 'Staff' ? 'Farm Staff' : 'Veterinarian'} for daily report`, 'success');
      },
      'Sending Reminder...',
      'Notifying assignee'
    );
  };

  const staffReport = useMemo(() => {
    return (
      dailyReports.find(r => r.date === todayStr && r.role === 'Staff') ||
      dailyReports.find(r => r.role === 'Staff') ||
      null
    );
  }, [dailyReports, todayStr]);

  const vetReport = useMemo(() => {
    return dailyReports.find(r => r.date === todayStr && r.role === 'Vet') || null;
  }, [dailyReports, todayStr]);

  // Staff workers currently registered on the system in User Management
  const staffWorkers: WorkerRecord[] = useMemo(() => {
    const list = (workers || []).filter(w => (w.role || '').toLowerCase() === 'staff');
    if (list.length > 0) return list;
    const nonAdmin = (workers || []).filter(w => {
      const r = (w.role || '').toLowerCase();
      return r !== 'owner' && r !== 'vet';
    });
    if (nonAdmin.length > 0) return nonAdmin;
    if (activeStaffUser && (activeStaffUser.role || '').toLowerCase() === 'staff') {
      return [activeStaffUser];
    }
    return [{ id: 'staff-blasio', full_name: 'Blasio', username: 'blasio', phone: '', location: '', role: 'Staff' }];
  }, [workers, activeStaffUser]);

  // Vet workers currently registered on the system in User Management
  const vetWorkers: WorkerRecord[] = useMemo(() => {
    const list = (workers || []).filter(w => (w.role || '').toLowerCase() === 'vet');
    if (list.length > 0) return list;
    if (activeStaffUser && (activeStaffUser.role || '').toLowerCase() === 'vet') {
      return [activeStaffUser];
    }
    return [{ id: 'vet-officer', full_name: 'Veterinary Officer', username: 'vet', phone: '', location: '', role: 'Vet' }];
  }, [workers, activeStaffUser]);

  // Formatter for realistic task completion times
  const formatCompletionTime = (completedAt?: string) => {
    if (!completedAt) return '';
    try {
      const d = new Date(completedAt);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  // Accurate staff tasks reflecting each worker's active frontline task page for today
  const getStaffTasksForWorker = (worker: WorkerRecord): FarmTaskItem[] => {
    const workerName = (worker.full_name || worker.username || '').trim().toLowerCase();
    const wUser = (worker.username || '').trim().toLowerCase();

    // 1. Base 5 autogenerated daily operational chores for today
    const standardDailyChores = getDailyFarmOperationTasks(todayStr, false);
    const taskMap = new Map<string, FarmTaskItem>();
    for (const c of standardDailyChores) {
      taskMap.set((c.title || '').trim().toLowerCase(), c);
    }

    // 2. Fetch today's farmTasks matching this worker or general staff operations
    const matchingTasks = (farmTasks || []).filter(t => {
      if (!t || !isStaffTask(t) || isTaskForSoldGoat(t)) return false;
      const titleLower = (t.title || '').trim().toLowerCase();
      if (titleLower === 'farm task' || titleLower === 'sample task' || titleLower === 'test task') return false;
      // Strictly today's tasks: exclude future and past overdue dates
      if (t.due_date && t.due_date !== todayStr) return false;

      // Completed by this worker
      if (t.is_completed) {
        const completedBy = getTaskCompletedBy(t).trim().toLowerCase();
        if (completedBy === workerName || (wUser && completedBy === wUser)) return true;
        if (staffWorkers.length === 1) return true;
        return false;
      }

      // If assigned specifically to this worker
      if (t.assigned_to_name) {
        const aTo = t.assigned_to_name.trim().toLowerCase();
        if (aTo === workerName || (wUser && aTo === wUser)) return true;
        if (staffWorkers.length === 1) return true;
        return false;
      }

      return true;
    });

    for (const t of matchingTasks) {
      const norm = (t.title || '').trim().toLowerCase();
      if (!taskMap.has(norm)) {
        taskMap.set(norm, t);
      } else if (t.is_completed) {
        taskMap.set(norm, t);
      }
    }

    return Array.from(taskMap.values());
  };

  // Accurate veterinary tasks reflecting each vet's active frontline board for today
  const getVetTasksForWorker = (worker: WorkerRecord): FarmTaskItem[] => {
    const workerName = (worker.full_name || worker.username || '').trim().toLowerCase();
    const wUser = (worker.username || '').trim().toLowerCase();

    const taskMap = new Map<string, FarmTaskItem>();

    // 1. Scheduled vaccinations for today (from vaccinationEvents) - exclude if all targets are sold/dead
    const livingGoats = goats.filter(
      g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) && !isIdentifierSoldOrDead(g.id, soldGoatKeys)
    );
    (vaccinationEvents || [])
      .filter(v => {
        if (v.date !== todayStr || (v.status !== 'Scheduled' && v.status !== 'Overdue')) return false;
        if (v.goat_ids && v.goat_ids.length > 0) {
          return v.goat_ids.some(id => !isIdentifierSoldOrDead(id, soldGoatKeys));
        }
        if (v.target_group && v.scope !== 'all') {
          return goats.length === 0 || livingGoats.some(g => (g.group || '').toLowerCase() === v.target_group!.toLowerCase());
        }
        if (v.scope === 'all' || (v.target_label || '').toLowerCase().includes('all')) {
          return goats.length === 0 || livingGoats.length > 0;
        }
        return !isIdentifierSoldOrDead(v.target_label, soldGoatKeys);
      })
      .forEach(v => {
        const title = `Vaccination: ${v.vaccine_name} (${v.target_label || 'Herd'})`;
        taskMap.set(title.toLowerCase(), {
          id: v.id,
          title,
          category: 'vaccination',
          due_date: todayStr,
          urgency: 'due_today',
          is_important: true,
          is_completed: false,
          created_at: v.date,
          assigned_to_role: 'Vet',
        });
      });

    // 2. Active clinical cases reported by staff today or awaiting vet examination
    goats
      .filter(g => {
        if (isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) || isIdentifierSoldOrDead(g.id, soldGoatKeys)) return false;
        const st = (g.status || '').toLowerCase().trim();
        return (
          st === 'sick' ||
          st === 'critical' ||
          st === 'under treatment' ||
          st === 'under observation' ||
          st === 'observation' ||
          st === 'awaiting vet' ||
          Boolean(g.awaiting_vet_confirmation)
        );
      })
      .forEach(g => {
        const isAwaitingDeath = g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation;
        const title = isAwaitingDeath
          ? `Clinical Necropsy Verification: #${g.tag_number.replace(/^#+/, '')}`
          : `Clinical Health Examination: #${g.tag_number.replace(/^#+/, '')} (${g.status})`;
        taskMap.set(title.toLowerCase(), {
          id: `vet-case-${g.id}`,
          title,
          category: 'medical',
          due_date: todayStr,
          urgency: 'urgent',
          is_important: true,
          is_completed: false,
          created_at: todayStr,
          assigned_to_role: 'Vet',
        });
      });

    // Also include any active unresolved health records reported by staff
    (health || [])
      .filter(h => {
        if (isIdentifierSoldOrDead(h.goat_id, soldGoatKeys)) return false;
        const st = (h.status || '').toLowerCase().trim();
        if (st === 'recovered' || st === 'healthy' || st === 'deceased' || st === 'culled') return false;
        return Boolean(h.reported_by) || st === 'observation' || st === 'under treatment' || h.checkup_type === 'Illness';
      })
      .forEach(h => {
        const cleanTag = (h.goat_id || '').replace(/^#+/, '');
        const title = `Clinical Health Examination: #${cleanTag} (${h.condition || 'Illness'})`;
        if (!taskMap.has(title.toLowerCase())) {
          taskMap.set(title.toLowerCase(), {
            id: `vet-health-${h.id}`,
            title,
            category: 'medical',
            due_date: todayStr,
            urgency: 'urgent',
            is_important: true,
            is_completed: false,
            created_at: todayStr,
            assigned_to_role: 'Vet',
          });
        }
      });

    // 3. Veterinary tasks in farmTasks strictly for today (e.g. marked completed or created for today)
    (farmTasks || [])
      .filter(t => {
        if (!isVetTask(t) || isTaskForSoldGoat(t)) return false;
        const titleLower = (t.title || '').trim().toLowerCase();
        if (titleLower === 'farm task' || titleLower === 'sample task' || titleLower === 'test task') return false;
        // Strictly today's tasks
        if (t.due_date && t.due_date !== todayStr) return false;

        if (t.is_completed) {
          const completedBy = getTaskCompletedBy(t).trim().toLowerCase();
          if (completedBy === workerName || (wUser && completedBy === wUser)) return true;
          if (vetWorkers.length === 1) return true;
          return false;
        }

        if (t.assigned_to_name) {
          const aTo = t.assigned_to_name.trim().toLowerCase();
          if (aTo === workerName || (wUser && aTo === wUser)) return true;
          if (vetWorkers.length === 1) return true;
          return false;
        }

        return true;
      })
      .forEach(t => {
        const norm = (t.title || '').trim().toLowerCase();
        if (!taskMap.has(norm)) {
          taskMap.set(norm, t);
        } else if (t.is_completed) {
          taskMap.set(norm, t);
        }
      });

    return Array.from(taskMap.values());
  };

  // Dynamic Farm staff tasks for today from allTasks (deduplicated)
  const todayStaffTasks = useMemo(() => {
    const standardDailyChores = getDailyFarmOperationTasks(todayStr, false);
    const taskMap = new Map<string, FarmTaskItem>();
    for (const c of standardDailyChores) {
      taskMap.set((c.title || '').trim().toLowerCase(), c);
    }
    (farmTasks || [])
      .filter(t => {
        if (!t || !isStaffTask(t) || isTaskForSoldGoat(t)) return false;
        const titleLower = (t.title || '').trim().toLowerCase();
        if (titleLower === 'farm task' || titleLower === 'sample task' || titleLower === 'test task') return false;
        if (t.due_date && t.due_date !== todayStr) return false;
        return true;
      })
      .forEach(t => {
        const norm = (t.title || '').trim().toLowerCase();
        if (!taskMap.has(norm)) {
          taskMap.set(norm, t);
        } else if (t.is_completed) {
          taskMap.set(norm, t);
        }
      });
    return Array.from(taskMap.values());
  }, [farmTasks, todayStr]);

  const staffDoneTasks = useMemo(() => {
    return todayStaffTasks.filter(t => t.is_completed);
  }, [todayStaffTasks]);

  const staffIncompleteTasks = useMemo(() => {
    return todayStaffTasks.filter(t => !t.is_completed);
  }, [todayStaffTasks]);

  // Today's reported activities across the farm (sick animals, mortalities, breakdown, stock usage, etc.)
  const todayReportedActivities = useMemo(() => {
    return (activities || []).filter(a => {
      if (!a || !a.timestamp) return false;
      const aDate = a.timestamp.split('T')[0];
      if (aDate !== todayStr) return false;
      const actLower = (a.action || '').toLowerCase();
      // Exclude simple routine completion logs and authentication events
      if (
        actLower.startsWith('completed task:') ||
        actLower.startsWith('reopened task:') ||
        actLower.includes('signed in') ||
        actLower.includes('successful login') ||
        actLower.includes('login failed') ||
        actLower.includes('failed login')
      ) {
        return false;
      }
      return true;
    });
  }, [activities, todayStr]);

  // Checks if an activity was performed by the farm owner/administrator or represents inventory restocking/management
  const isOwnerActivity = (a: FarmActivity) => {
    if (a.user_role === 'Owner') return true;
    const uName = (a.user_name || '').trim().toLowerCase();
    const ownerName = (user?.owner_name || '').trim().toLowerCase();
    if (ownerName && uName === ownerName) return true;
    if (uName === 'lula' || uName === 'farm administrator' || uName === 'owner' || uName === 'admin') return true;
    const actLower = (a.action || '').toLowerCase();
    if (
      actLower.includes('added medication') ||
      actLower.includes('added feed') ||
      actLower.includes('added input') ||
      actLower.includes('added inventory') ||
      actLower.includes('restocked ')
    ) {
      if (a.user_role !== 'Staff' && a.user_role !== 'Vet') return true;
    }
    return false;
  };

  const formatReportedText = (a: FarmActivity) => {
    const name = a.user_name || 'Staff';
    const text = a.action || 'Issue';
    const lower = text.toLowerCase();

    if (lower.startsWith('reported sick goat:')) {
      const details = text.replace(/^reported\s+sick\s+goat:?\s*/i, '');
      return `${name} reported Goat ${details} sick`;
    }
    if (lower.startsWith('reported machine breakdown:')) {
      const details = text.replace(/^reported\s+machine\s+breakdown:?\s*/i, '');
      return `${name} reported Machine breakdown: ${details}`;
    }
    if (lower.startsWith('reported goat mortality:')) {
      const details = text.replace(/^reported\s+goat\s+mortality:?\s*/i, '');
      return `${name} reported Goat ${details} deceased`;
    }
    if (lower.startsWith('reported stock usage:')) {
      const details = text.replace(/^reported\s+stock\s+usage:?\s*/i, '');
      return `${name} reported Stock usage: ${details}`;
    }
    if (lower.startsWith('recorded mortality:')) {
      const details = text.replace(/^recorded\s+mortality:?\s*/i, '');
      return `${name} reported Goat ${details} deceased`;
    }
    if (lower.startsWith('reported ')) {
      return `${name} ${text.toLowerCase()}`;
    }
    if (lower.startsWith('isolated goat')) {
      return `${name} reported ${text}`;
    }
    return `${name} reported: ${text}`;
  };

  // Dynamic Vet report tasks from allTasks
  const todayVetTasks = useMemo(() => {
    return allTasks.filter(t => isVetTask(t));
  }, [allTasks]);

  const vetDoneTasks = useMemo(() => {
    return todayVetTasks.filter(t => t.is_completed);
  }, [todayVetTasks]);

  const vetIncompleteTasks = useMemo(() => {
    return todayVetTasks.filter(t => !t.is_completed);
  }, [todayVetTasks]);

  const getCategoryLabel = (cat: string) => {
    if (cat === 'feeding') return 'Feeding';
    if (cat === 'routine') return 'Routine';
    if (cat === 'vaccination') return 'Vaccination';
    if (cat === 'medical') return 'Clinical';
    if (cat === 'breeding') return 'Breeding';
    if (cat === 'deworming') return 'Deworming';
    return cat.charAt(0).toUpperCase() + cat.slice(1);
  };


  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* Top Header Bar matching Screenshot 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-white tracking-tight">
            Daily tasks
          </h1>
          <p className="text-stone-500 dark:text-stone-400 text-sm mt-0.5 font-medium">
            {formattedDateStr}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isOwner && (
            <OwnerExportMenu
              onExportPDF={async () => {
                const activeFarmName = user?.farm_name || farmName || 'Lula Farm';
                const commonPdf = {
                  farmName: activeFarmName,
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                };
                if (activeTab === 'today_reports') {
                  const combinedToday = [
                    ...todayStaffTasks.map(t => ({ ...t, _role: 'Staff' })),
                    ...todayVetTasks.map(t => ({ ...t, _role: 'Vet' })),
                  ];
                  const taskRows = combinedToday.map((t, i) => [
                    i + 1,
                    t.title || '—',
                    t._role,
                    getCategoryLabel(t.category || 'routine'),
                    t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                    t.is_completed ? getTaskCompletedBy(t) : 'Pending',
                    t.is_completed ? 'Done' : 'Pending',
                  ]);
                  const reportRows = todayReportedActivities.map((a, i) => [
                    i + 1,
                    a.user_name || 'Staff',
                    a.user_role || 'Staff',
                    a.category || 'General',
                    formatReportedText(a),
                    a.timestamp ? new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today',
                  ]);
                  const ok = await exportBrandedSectionPDF({
                    ...commonPdf,
                    title: "TODAY'S TASK OPERATIONS REPORT",
                    subtitle: `${todayStr} · ${combinedToday.length} Tasks`,
                    filename: 'daily_tasks_today_report',
                    kpis: [
                      { label: 'Staff Tasks Done', value: `${staffDoneTasks.length} / ${todayStaffTasks.length}` },
                      { label: 'Vet Tasks Done', value: `${vetDoneTasks.length} / ${todayVetTasks.length}` },
                      { label: 'Team Members', value: String(staffWorkers.length + vetWorkers.length) },
                      { label: 'Field Issues Logged', value: String(todayReportedActivities.length) },
                    ],
                    sections: [
                      {
                        sectionTitle: "TODAY'S OPERATIONS CHECKLIST",
                        headers: ['NO', 'TASK TITLE', 'TEAM', 'CATEGORY', 'GOAT TAG', 'COMPLETED BY', 'STATUS'],
                        rows: taskRows,
                        statusColumnIndexes: [6],
                      },
                      ...(reportRows.length > 0
                        ? [
                            {
                              sectionTitle: 'FIELD REPORTS & INCIDENTS TODAY',
                              headers: ['NO', 'REPORTER', 'ROLE', 'MODULE', 'REPORTED DETAILS', 'TIME'],
                              rows: reportRows,
                            },
                          ]
                        : []),
                    ],
                  });
                  if (ok) showToast("Exported Today's Tasks PDF report.", 'success');
                } else if (activeTab === 'scheduled') {
                  const rows = futureScheduledTasks.map((t, i) => [
                    i + 1,
                    t.title || '—',
                    isVetTask(t) ? 'Veterinarian' : 'Farm Staff',
                    getCategoryLabel(t.category || 'routine'),
                    t.due_date || '—',
                    t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                    t.is_important ? 'Important' : 'Standard',
                    t.description || '—',
                  ]);
                  const ok = await exportBrandedSectionPDF({
                    ...commonPdf,
                    title: 'SCHEDULED TASKS',
                    subtitle: `${futureScheduledTasks.length} upcoming task(s)`,
                    filename: 'scheduled_tasks',
                    sections: [
                      {
                        headers: ['NO', 'TASK TITLE', 'ASSIGNEE', 'CATEGORY', 'DUE DATE', 'GOAT TAG', 'PRIORITY', 'DESCRIPTION'],
                        rows,
                        statusColumnIndexes: [2, 6],
                      },
                    ],
                  });
                  if (ok) showToast('Exported Scheduled Tasks PDF report.', 'success');
                } else {
                  const rows = historyTasks.map((t, i) => [
                    i + 1,
                    t.title || '—',
                    isVetTask(t) ? 'Vet' : 'Staff',
                    getTaskCompletedBy(t),
                    formatDateTime(t.completed_at || t.due_date),
                    t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                    t.due_date || '—',
                    'Completed',
                  ]);
                  const ok = await exportBrandedSectionPDF({
                    ...commonPdf,
                    title: 'TASK COMPLETION HISTORY',
                    subtitle: `${historyTasks.length} completed task(s)`,
                    filename: 'task_history',
                    sections: [
                      {
                        headers: ['NO', 'TASK TITLE', 'ROLE', 'COMPLETED BY', 'COMPLETED AT', 'GOAT TAG', 'DUE DATE', 'STATUS'],
                        rows,
                        statusColumnIndexes: [7],
                      },
                    ],
                  });
                  if (ok) showToast('Exported Task History PDF report.', 'success');
                }
              }}
              onExportExcel={async () => {
                const activeFarmName = user?.farm_name || farmName || 'Lula Farm';
                if (activeTab === 'today_reports') {
                  const combinedToday = [
                    ...todayStaffTasks.map(t => ({ ...t, _role: 'Staff' })),
                    ...todayVetTasks.map(t => ({ ...t, _role: 'Vet' })),
                  ];
                  const ok = await downloadBrandedExcel({
                    farmName: activeFarmName,
                    filename: 'daily_tasks_today_report',
                    sheets: [
                      {
                        sheetName: "Today's Tasks",
                        title: "Today's Task Operations",
                        subtitle: `Date: ${todayStr} | Staff Done: ${staffDoneTasks.length}/${todayStaffTasks.length} | Vet Done: ${vetDoneTasks.length}/${todayVetTasks.length}`,
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Task Title', width: 34, align: 'left', bold: true },
                          { header: 'Team', width: 12, align: 'center', statusStyled: true },
                          { header: 'Category', width: 16, align: 'left' },
                          { header: 'Goat Tag', width: 14, align: 'left' },
                          { header: 'Completed By', width: 20, align: 'left' },
                          { header: 'Status', width: 14, align: 'center', statusStyled: true },
                        ],
                        rows: combinedToday.map((t, i) => [
                          i + 1,
                          t.title || '—',
                          t._role,
                          getCategoryLabel(t.category || 'routine'),
                          t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                          t.is_completed ? getTaskCompletedBy(t) : 'Pending',
                          t.is_completed ? 'Done' : 'Pending',
                        ]),
                      },
                      {
                        sheetName: 'Reported Issues',
                        title: "Today's Field Reports",
                        subtitle: `${todayReportedActivities.length} issue(s) reported today`,
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Reporter', width: 20, align: 'left', bold: true },
                          { header: 'Role', width: 12, align: 'center', statusStyled: true },
                          { header: 'Module', width: 16, align: 'left' },
                          { header: 'Reported Details', width: 44, align: 'left' },
                          { header: 'Time', width: 14, align: 'center' },
                        ],
                        rows: todayReportedActivities.map((a, i) => [
                          i + 1,
                          a.user_name || 'Staff',
                          a.user_role || 'Staff',
                          a.category || 'General',
                          formatReportedText(a),
                          a.timestamp ? new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today',
                        ]),
                      },
                    ],
                  });
                  if (ok) showToast("Exported Today's Tasks Excel workbook.", 'success');
                } else if (activeTab === 'scheduled') {
                  const ok = await downloadBrandedExcel({
                    farmName: activeFarmName,
                    filename: 'scheduled_tasks',
                    sheets: [
                      {
                        sheetName: 'Scheduled Tasks',
                        title: 'Scheduled Farm Tasks',
                        subtitle: `${futureScheduledTasks.length} upcoming task(s)`,
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Task Title', width: 32, align: 'left', bold: true },
                          { header: 'Assignee', width: 16, align: 'center', statusStyled: true },
                          { header: 'Category', width: 16, align: 'left' },
                          { header: 'Due Date', width: 15, align: 'center' },
                          { header: 'Goat Tag', width: 14, align: 'left' },
                          { header: 'Priority', width: 14, align: 'center', statusStyled: true },
                          { header: 'Description', width: 38, align: 'left' },
                        ],
                        rows: futureScheduledTasks.map((t, i) => [
                          i + 1,
                          t.title || '—',
                          isVetTask(t) ? 'Veterinarian' : 'Farm Staff',
                          getCategoryLabel(t.category || 'routine'),
                          t.due_date || '—',
                          t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                          t.is_important ? 'Important' : 'Standard',
                          t.description || '—',
                        ]),
                      },
                    ],
                  });
                  if (ok) showToast('Exported Scheduled Tasks Excel workbook.', 'success');
                } else {
                  const ok = await downloadBrandedExcel({
                    farmName: activeFarmName,
                    filename: 'task_history',
                    sheets: [
                      {
                        sheetName: 'Task History',
                        title: 'Task Completion History',
                        subtitle: `${historyTasks.length} completed task(s)`,
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Task Title', width: 32, align: 'left', bold: true },
                          { header: 'Role', width: 12, align: 'center', statusStyled: true },
                          { header: 'Completed By', width: 20, align: 'left' },
                          { header: 'Completed At', width: 22, align: 'center' },
                          { header: 'Goat Tag', width: 14, align: 'left' },
                          { header: 'Due Date', width: 15, align: 'center' },
                          { header: 'Status', width: 14, align: 'center', statusStyled: true },
                        ],
                        rows: historyTasks.map((t, i) => [
                          i + 1,
                          t.title || '—',
                          isVetTask(t) ? 'Vet' : 'Staff',
                          getTaskCompletedBy(t),
                          formatDateTime(t.completed_at || t.due_date),
                          t.goat_id ? `#${t.goat_id.replace(/^#+/, '')}` : '—',
                          t.due_date || '—',
                          'Completed',
                        ]),
                      },
                    ],
                  });
                  if (ok) showToast('Exported Task History Excel workbook.', 'success');
                }
              }}
            />
          )}
          {canAddTask && (
            <button
              type="button"
              id="btn-create-task-modal"
              onClick={() => setShowAddTaskModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0e382c] hover:bg-[#0B6B50] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add task</span>
              <span className="text-emerald-200/80 text-xs">...</span>
            </button>
          )}
        </div>
      </div>

      {/* Underline Tabs matching Screenshot 2: Today's reports | Scheduled | History */}
      <div className="flex items-center gap-6 border-b border-white dark:border-stone-800 text-sm">
        <button
          type="button"
          id="tab-today-reports"
          onClick={() => setActiveTab('today_reports')}
          className={`pb-2.5 font-semibold transition-colors cursor-pointer relative ${
            activeTab === 'today_reports'
              ? 'text-emerald-800 dark:text-emerald-300 border-b-2 border-white dark:border-stone-800 font-bold'
              : 'text-stone-500 hover:text-emerald-800 dark:text-stone-400 dark:hover:text-emerald-300'
          }`}
        >
          Today's reports
        </button>

        <button
          type="button"
          id="tab-tasks-scheduled"
          onClick={() => setActiveTab('scheduled')}
          className={`pb-2.5 font-semibold transition-colors cursor-pointer relative flex items-center gap-1.5 ${
            activeTab === 'scheduled'
              ? 'text-emerald-800 dark:text-emerald-300 border-b-2 border-white dark:border-stone-800 font-bold'
              : 'text-stone-500 hover:text-emerald-800 dark:text-stone-400 dark:hover:text-emerald-300'
          }`}
        >
          <span>Scheduled</span>
          <span className="text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.2 rounded-md bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono">
            {futureScheduledCount}
          </span>
        </button>

        <button
          type="button"
          id="tab-tasks-history"
          onClick={() => setActiveTab('history')}
          className={`pb-2.5 font-semibold transition-colors cursor-pointer relative flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'text-emerald-800 dark:text-emerald-300 border-b-2 border-white dark:border-stone-800 font-bold'
              : 'text-stone-500 hover:text-emerald-800 dark:text-stone-400 dark:hover:text-emerald-300'
          }`}
        >
          <span>History</span>
          <span className="text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.2 rounded-md bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono">
            {completedCount}
          </span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: TODAY'S REPORTS (OWNER REPORT REVIEW & STATUS)   */}
      {/* ========================================================= */}
      {activeTab === 'today_reports' && (
        <div className="space-y-6">
          {/* Today's Operations Overview (Removed "Not Submitted" banner) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/45 dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold border border-white dark:border-stone-800">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-stone-900 dark:text-white text-base">
                  Today's Staff Operations &amp; Reports
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Individual task completion and field activities recorded today by farm team
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800 text-xs font-semibold">
                {staffWorkers.length} {staffWorkers.length === 1 ? 'Staff Member' : 'Staff Members'}
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-emerald-100/80 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800 text-xs font-bold">
                {staffDoneTasks.length} of {todayStaffTasks.length} Total Tasks Done
              </div>
            </div>
          </div>

          {/* INDIVIDUAL STAFF REPORTS: One card per staff member in User Management */}
          {staffWorkers.map(worker => {
            const workerName = worker.full_name || worker.username || 'Staff Member';
            const workerTasks = getStaffTasksForWorker(worker);
            const workerDoneTasks = workerTasks.filter(t => t.is_completed);
            const workerIncompleteTasks = workerTasks.filter(t => !t.is_completed);
            const workerVisibleDone = workerDoneTasks.slice(0, 4);
            const workerMoreDone = workerDoneTasks.slice(4);

            const workerReported = todayReportedActivities.filter(a => {
              if (isOwnerActivity(a)) return false;
              const aUser = (a.user_name || '').trim().toLowerCase();
              const wName = workerName.trim().toLowerCase();
              const wUser = (worker.username || '').trim().toLowerCase();
              return aUser === wName || (wUser && aUser === wUser);
            });

            const workerPercent = workerTasks.length > 0 ? Math.round((workerDoneTasks.length / workerTasks.length) * 100) : 0;

            return (
              <div
                key={worker.id}
                className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
              >
                {/* Staff Member Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-sm">
                      {workerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-bold text-stone-900 dark:text-white text-base">
                        {workerName}
                      </h2>
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {workerDoneTasks.length}
                    </span>{' '}
                    of {workerTasks.length} tasks done
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${workerPercent}%` }}
                  />
                </div>

                {/* Checklist items */}
                <div className="space-y-2 pt-1">
                  {/* Tasks completed by this staff member */}
                  {workerVisibleDone.map((task, idx) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between py-2 border-b border-stone-100 dark:border-stone-800/60"
                    >
                      <div className="flex items-center gap-3">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
                        <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          {idx + 1}. {task.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-medium">
                          {getCategoryLabel(task.category)}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Incomplete Tasks with Carry over */}
                  {workerIncompleteTasks.map((task, idx) => {
                    const isOverdue = Boolean(task.due_date && task.due_date < todayStr);
                    const isCarriedOver = Boolean(carriedOverTasks[task.id]);
                    return (
                      <div
                        key={task.id}
                        className={
                          isOverdue
                            ? 'p-3 sm:p-3.5 rounded-xl bg-[#fee2e2]/60 dark:bg-rose-950/20 border border-[#fecaca] dark:border-rose-900/50 flex items-center justify-between gap-3'
                            : 'p-3 sm:p-3.5 rounded-xl bg-stone-50/80 dark:bg-stone-850/40 border border-stone-200 dark:border-stone-800/80 flex items-center justify-between gap-3'
                        }
                      >
                        <div className="flex items-center gap-3">
                          {isOverdue ? (
                            <X className="w-4 h-4 text-rose-600 shrink-0 stroke-[2.5]" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border-2 border-stone-300 dark:border-stone-600 shrink-0" />
                          )}
                          <div>
                            <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                              {workerVisibleDone.length + idx + 1}. {task.title}
                            </div>
                            {isOverdue && (
                              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                Overdue ({task.due_date})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-medium">
                            {getCategoryLabel(task.category)}
                          </span>
                          <button
                            type="button"
                            disabled={isCarriedOver}
                            onClick={() => handleCarryOver(task.id)}
                            className={
                              isCarriedOver
                                ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 border bg-stone-100 dark:bg-stone-800 text-stone-400 border-stone-200 dark:border-stone-700 cursor-not-allowed'
                                : isOverdue
                                ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 border bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-900/40 dark:hover:bg-rose-800/50 border-rose-300 dark:border-rose-800 text-stone-900 dark:text-stone-100 shadow-2xs cursor-pointer'
                                : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 border bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 shadow-2xs cursor-pointer'
                            }
                          >
                            {isCarriedOver ? '✓ Carried over' : 'Carry over'}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Expandable "more done" accordion */}
                  {workerMoreDone.length > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setExpandStaffDone(prev => !prev)}
                        className="text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>{workerMoreDone.length} more done</span>
                        {expandStaffDone ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {expandStaffDone && (
                        <div className="mt-2 space-y-2 pl-2 border-l-2 border-stone-200 dark:border-stone-800 animate-in fade-in">
                          {workerMoreDone.map((task, idx) => (
                            <div
                              key={task.id}
                              className="flex items-center justify-between py-1.5 border-b border-stone-100 dark:border-stone-800/40"
                            >
                              <div className="flex items-center gap-2">
                                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                                <span className="text-xs text-stone-700 dark:text-stone-300">
                                  {workerVisibleDone.length + idx + 1}. {task.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-500">
                                  {getCategoryLabel(task.category)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Reported by this staff member */}
                <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
                    Reported by {workerName}
                  </div>
                  {workerReported.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {workerReported.map(act => {
                        const text = formatReportedText(act);
                        return (
                          <span
                            key={act.id}
                            className="px-3 py-1 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          >
                            {text}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs text-stone-400 dark:text-stone-500 italic">
                      No issues reported by {workerName} today.
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* INDIVIDUAL VET REPORTS: One card per Vet registered in User Management */}
          {vetWorkers.map(vWorker => {
            const vWorkerName = vWorker.full_name || vWorker.username || 'Veterinary Officer';
            const vTasks = getVetTasksForWorker(vWorker);
            const vDoneTasks = vTasks.filter(t => t.is_completed);
            const vIncompleteTasks = vTasks.filter(t => !t.is_completed);
            const vPercent = vTasks.length > 0 ? Math.round((vDoneTasks.length / vTasks.length) * 100) : 100;

            const vReported = todayReportedActivities.filter(a => {
              if (isOwnerActivity(a)) return false;
              const aUser = (a.user_name || '').trim().toLowerCase();
              const wName = vWorkerName.trim().toLowerCase();
              const wUser = (vWorker.username || '').trim().toLowerCase();
              const isVetRole = (a.user_role || '').toLowerCase() === 'vet';
              return (
                aUser === wName ||
                (wUser && aUser === wUser) ||
                (isVetRole && (aUser === wName || (wUser && aUser === wUser) || vetWorkers.length === 1))
              );
            });

            return (
              <div
                key={vWorker.id}
                className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
              >
                {/* Vet Header & Progress */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-white dark:border-stone-800 flex items-center justify-center font-bold">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-stone-900 dark:text-white text-base">
                        {vWorkerName}
                      </h2>
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {vDoneTasks.length}
                    </span>{' '}
                    of {vTasks.length} tasks done
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${vPercent}%` }}
                  />
                </div>

                {/* Tasks scheduled for the vet */}
                {vTasks.length === 0 ? (
                  <div className="text-xs text-stone-500 dark:text-stone-400 py-3 italic">
                    No veterinary medical procedures scheduled for today.
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    {vDoneTasks.map((task, idx) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between py-2 border-b border-stone-100 dark:border-stone-800/60"
                      >
                        <div className="flex items-center gap-3">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
                          <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                            {idx + 1}. {task.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-medium">
                            {getCategoryLabel(task.category)}
                          </span>
                        </div>
                      </div>
                    ))}

                    {vIncompleteTasks.map((task, idx) => {
                      const isOverdue = Boolean(task.due_date && task.due_date < todayStr);
                      const isCarriedOver = Boolean(carriedOverTasks[task.id]);
                      return (
                        <div
                          key={task.id}
                          className={
                            isOverdue
                              ? 'p-3 sm:p-3.5 rounded-xl bg-[#fee2e2]/60 dark:bg-rose-950/20 border border-[#fecaca] dark:border-rose-900/50 flex items-center justify-between gap-3'
                              : 'p-3 sm:p-3.5 rounded-xl bg-stone-50/80 dark:bg-stone-850/40 border border-stone-200 dark:border-stone-800/80 flex items-center justify-between gap-3'
                          }
                        >
                          <div className="flex items-center gap-3">
                            {isOverdue ? (
                              <X className="w-4 h-4 text-rose-600 shrink-0 stroke-[2.5]" />
                            ) : (
                              <div className="w-4 h-4 rounded-full border-2 border-stone-300 dark:border-stone-600 shrink-0" />
                            )}
                            <div>
                              <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                                {vDoneTasks.length + idx + 1}. {task.title}
                              </div>
                              {isOverdue && (
                                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                  Overdue ({task.due_date})
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-medium">
                              {getCategoryLabel(task.category)}
                            </span>
                            <button
                              type="button"
                              disabled={isCarriedOver}
                              onClick={() => handleCarryOver(task.id, 'Rescheduled to tomorrow')}
                              className={
                                isCarriedOver
                                  ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold border bg-stone-100 dark:bg-stone-800 text-stone-400 border-stone-200 dark:border-stone-700 cursor-not-allowed'
                                  : isOverdue
                                  ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold border bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-900/40 border-rose-300 dark:border-rose-800 text-stone-900 dark:text-stone-100 cursor-pointer shadow-2xs'
                                  : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold border bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 cursor-pointer shadow-2xs'
                              }
                            >
                              {isCarriedOver ? '✓ Carried over' : 'Carry over'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Reported clinical issues */}
                <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
                    Reported by {vWorkerName}
                  </div>
                  {vReported.length > 0 || (vetReport?.reported_issues && vetReport.reported_issues.length > 0) ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {vReported.map(act => (
                        <span
                          key={act.id}
                          className="px-3 py-1 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                        >
                          {formatReportedText(act)}
                        </span>
                      ))}
                      {vetReport?.reported_issues?.map((issue, idx) => (
                        <span
                          key={`vet-iss-${idx}`}
                          className="px-3 py-1 rounded-md text-xs font-medium bg-[#fef3c7] text-[#92400e] border border-[#fde68a]"
                        >
                          {issue}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-stone-400 dark:text-stone-500 italic">
                      No clinical issues reported today.
                    </div>
                  )}
                </div>

                {/* Vet notes */}
                {vetReport?.notes && (
                  <div className="pt-1">
                    <div className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                      Vet notes
                    </div>
                    <div className="p-3 bg-stone-50 dark:bg-stone-850 border border-stone-200/80 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                      {vetReport.notes}
                    </div>
                  </div>
                )}

                {/* Owner Actions */}
                <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-100 dark:border-stone-800">
                  {vetReport ? (
                    vetReport.is_acknowledged ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-white dark:border-stone-800">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Acknowledged by owner</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAcknowledgeReport(vetReport.id, 'Veterinarian')}
                        className="px-4 py-2 bg-[#0e382c] hover:bg-[#0B6B50] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                      >
                        Acknowledge report
                      </button>
                    )
                  ) : (
                    <div className="text-xs text-stone-400 dark:text-stone-500 italic">
                      Report not submitted yet
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: SCHEDULED TASKS (FUTURE & UPCOMING CHORES)         */}
      {/* ========================================================= */}
      {activeTab === 'scheduled' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-5">
          {/* Controls: Search and Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white dark:border-stone-800 pb-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-stone-400 font-semibold shrink-0 mr-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400" />
                <span>Assignee:</span>
              </span>
              <button
                type="button"
                onClick={() => setAssigneeFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer ${
                  assigneeFilter === 'all'
                    ? 'bg-[#0e382c] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                All ({futureScheduledCount})
              </button>
              <button
                type="button"
                onClick={() => setAssigneeFilter('staff')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  assigneeFilter === 'staff'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <span>🧑‍🌾 Farm Staff</span>
                <span className="font-mono text-[11px] opacity-80">({futureStaffCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setAssigneeFilter('vet')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  assigneeFilter === 'vet'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <span>🩺 Veterinarian</span>
                <span className="font-mono text-[11px] opacity-80">({futureVetCount})</span>
              </button>
            </div>

            {/* Search Bar */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search future scheduled tasks..."
                className="w-full pl-9 pr-4 py-2 bg-emerald-50/40 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-medium text-stone-900 dark:text-white placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-stone-400"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-400 font-semibold shrink-0 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400" />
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
                    ? 'bg-[#0e382c] dark:bg-emerald-600 text-white'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Future Scheduled Tasks List */}
          <div className="space-y-3 pt-2">
            {futureScheduledTasks.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  No Future Scheduled Tasks
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
                  Tasks added by the owner or management for future dates will appear here.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(true)}
                  className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-emerald-500 cursor-pointer"
                >
                  + Schedule Future Task
                </button>
              </div>
            ) : (
              futureScheduledTasks.map(task => {
                const isVet = isVetTask(task);
                const daysRemaining = task.due_date ? getDaysDiff(task.due_date) : 0;
                const countdownLabel = daysRemaining === 1 ? 'Tomorrow' : `In ${daysRemaining} days`;

                return (
                  <div
                    key={task.id}
                    className="p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-50/35 dark:bg-emerald-950/20 border-white dark:border-stone-800 hover:border-stone-400 dark:hover:border-stone-600"
                  >
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        id={`btn-complete-task-${task.id}`}
                        onClick={() => handleToggleTask(task.id)}
                        className="mt-0.5 w-6 h-6 rounded-lg border-2 border-stone-300 dark:border-stone-600 hover:border-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        title="Mark task as done"
                      >
                        <Check className="w-3.5 h-3.5 text-transparent hover:text-stone-700 dark:hover:text-stone-200" />
                      </button>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900 dark:text-white text-sm sm:text-base">
                            {task.title}
                          </span>

                          <span
                            className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold flex items-center gap-1 ${
                              isVet
                                ? 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white dark:border-stone-800'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800'
                            }`}
                          >
                            <span>{isVet ? '🩺 Vet Clinical' : '🧑‍🌾 Staff Chore'}</span>
                          </span>

                          <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white dark:border-stone-800">
                            🗓️ {countdownLabel}
                          </span>

                          {task.is_important && (
                            <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
                              ⭐ Important
                            </span>
                          )}

                          {task.tag === 'Gestation' && (
                            <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-white dark:border-stone-800 flex items-center gap-1">
                              <span>🤰</span>
                              <span>Gestation</span>
                            </span>
                          )}

                          {task.tag === 'Health Check' && (
                            <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white dark:border-stone-800 flex items-center gap-1">
                              <span>🩺</span>
                              <span>Health Check</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
                          {task.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 dark:text-stone-400 pt-1">
                          {task.goat_id && (
                            <span className="font-mono text-[10px] sm:text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 sm:px-2 py-0.5 rounded-md">
                              🏷️ {task.goat_id} {task.goat_name ? `(${task.goat_name})` : ''}
                            </span>
                          )}
                          <span className="flex items-center gap-1 font-semibold text-stone-700 dark:text-stone-300">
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
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: TASK HISTORY (ONLY COMPLETED DAILY TASKS/SCHEDULES) */}
      {/* ========================================================= */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-5">
          {/* Search Bar & Category Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white dark:border-stone-800 pb-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-stone-400 font-semibold shrink-0 mr-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400" />
                <span>Assignee:</span>
              </span>
              <button
                type="button"
                onClick={() => setAssigneeFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer ${
                  assigneeFilter === 'all'
                    ? 'bg-[#0e382c] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                All ({completedCount})
              </button>
              <button
                type="button"
                onClick={() => setAssigneeFilter('staff')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  assigneeFilter === 'staff'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <span>🧑‍🌾 Farm Staff</span>
                <span className="font-mono text-[11px] opacity-80">({staffCompletedCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setAssigneeFilter('vet')}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  assigneeFilter === 'vet'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <span>🩺 Veterinarian</span>
                <span className="font-mono text-[11px] opacity-80">({vetCompletedCount})</span>
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search completed tasks..."
                className="w-full pl-9 pr-4 py-2 bg-emerald-50/40 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-medium text-stone-900 dark:text-white placeholder-stone-400 focus:outline-hidden focus:ring-2 focus:ring-stone-400"
              />
            </div>
          </div>

          {/* History List */}
          <div className="space-y-3 pt-2">
            {historyTasks.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-white dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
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
                    className="p-4 sm:p-5 rounded-2xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-white dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-white dark:border-stone-800">
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900 dark:text-white text-sm sm:text-base">
                            {task.title}
                          </span>

                          <span
                            className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                              isVet
                                ? 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white dark:border-stone-800'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800'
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
                            <span className="font-mono text-[10px] sm:text-xs font-bold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-1.5 sm:px-2 py-0.5 rounded-md">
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
        </div>
      )}

      {/* SCHEDULE NEW FARM TASK MODAL */}
      {showAddTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white dark:border-stone-800 pb-3">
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
                        ? 'bg-emerald-600 text-white border-transparent shadow-2xs'
                        : 'bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-white dark:border-stone-800 hover:border-stone-400'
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
                        ? 'bg-teal-700 text-white border-transparent shadow-2xs'
                        : 'bg-teal-50/60 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 border-white dark:border-stone-800 hover:border-stone-400'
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
                        ? 'bg-[#0e382c] dark:bg-emerald-600 text-white border-transparent shadow-2xs'
                        : 'bg-emerald-50/40 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 border-white dark:border-stone-800 hover:border-stone-400'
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
                        ? 'bg-[#0e382c] dark:bg-emerald-600 text-white border-transparent shadow-2xs'
                        : 'bg-emerald-50/40 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 border-white dark:border-stone-800 hover:border-stone-400'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTag('Health Check')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                      newTag === 'Health Check'
                        ? 'bg-teal-700 text-white border-transparent shadow-2xs'
                        : 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-white dark:border-stone-800 hover:border-stone-400'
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
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border-white dark:border-stone-800 hover:border-stone-400'
                    }`}
                  >
                    <span>🤰</span>
                    <span>Gestation</span>
                  </button>
                </div>
              </div>

              {/* Automatic Suggestion Banner */}
              {taskSuggestion && (
                <div className="p-3.5 rounded-2xl bg-[#E7F4EE] dark:bg-[#04342C] border border-white dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium tracking-wider uppercase text-[#0F6E56] dark:text-[#5DCAA5]">
                        Auto Suggestion:
                      </span>
                      <span
                        className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium ${
                          taskSuggestion.suggestedTag === 'Gestation'
                            ? 'bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-white dark:border-stone-800'
                            : 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white'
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
                  className="w-4 h-4 text-emerald-600 rounded-sm border-stone-300 focus:ring-stone-400 cursor-pointer"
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
