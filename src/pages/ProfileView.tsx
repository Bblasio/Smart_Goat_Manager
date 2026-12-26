import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { FarmUser } from '../types';
import { formatActiveDuration, formatEstablishmentDate, resolveEstablishmentDateString } from '../utils/dateHelper';
import {
  Building2,
  MapPin,
  Maximize2,
  Calendar,
  Phone,
  Mail,
  Edit3,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Users,
  Upload,
  Award,
  X,
  Plus,
  Sparkles,
  Camera,
  Trash2,
  Lock,
} from 'lucide-react';

interface ProfileViewProps {
  onNavigateToRecords?: () => void;
  onNavigateToReports?: () => void;
  onOpenAddModal?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onNavigateToRecords,
  onNavigateToReports,
  onOpenAddModal,
}) => {
  const {
    farmName,
    user,
    daysActive,
    updateFarmProfile,
    activeRole,
  } = useFarm();

  const [isEditing, setIsEditing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Edit Form Fields
  const parseLoc = (locStr?: string) => {
    if (!locStr) return { county: 'Kiambu', country: 'Kenya' };
    const parts = locStr.split(',').map(s => s.trim());
    return { county: parts[0] || 'Kiambu', country: parts[1] || 'Kenya' };
  };

  const initialLoc = parseLoc(user?.location);
  const [editFarmName, setEditFarmName] = useState(user?.farm_name || farmName);
  const [editOwnerName, setEditOwnerName] = useState(user?.owner_name || '');
  const [editCountry, setEditCountry] = useState(user?.country || initialLoc.country);
  const [editCounty, setEditCounty] = useState(user?.county || initialLoc.county);
  const [editLocation, setEditLocation] = useState(user?.location || '');
  const [editFarmSize, setEditFarmSize] = useState(user?.farm_size || '');
  const [editPrimaryBreed, setEditPrimaryBreed] = useState(user?.primary_breed || '');
  const [editProductionFocus, setEditProductionFocus] = useState(user?.production_focus || '');
  const [editGrazingSystem, setEditGrazingSystem] = useState(user?.grazing_system || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editBio, setEditBio] = useState(user?.bio || '');
  const [editEstablishedDate, setEditEstablishedDate] = useState(resolveEstablishmentDateString(user));
  const [editLogoUrl, setEditLogoUrl] = useState(user?.logo_url || '');

  // Synchronize edit fields when user state updates while not editing
  useEffect(() => {
    if (!isEditing && user) {
      setEditFarmName(user.farm_name || farmName);
      setEditOwnerName(user.owner_name || '');
      const parsed = parseLoc(user.location);
      setEditCountry(user.country || parsed.country);
      setEditCounty(user.county || parsed.county);
      setEditLocation(user.location || '');
      setEditFarmSize(user.farm_size || '');
      setEditPrimaryBreed(user.primary_breed || '');
      setEditProductionFocus(user.production_focus || '');
      setEditGrazingSystem(user.grazing_system || '');
      setEditPhone(user.phone || '');
      setEditBio(user.bio || '');
      setEditEstablishedDate(resolveEstablishmentDateString(user));
      setEditLogoUrl(user.logo_url || '');
    }
  }, [user, farmName, isEditing]);

  const profileChecklist = [
    { key: 'farm_name', label: 'Farm Name', done: !!(user?.farm_name || farmName) },
    { key: 'owner_name', label: 'Owner Name', done: !!user?.owner_name },
    { key: 'location', label: 'Location / County', done: !!user?.location },
    { key: 'phone', label: 'Contact Phone', done: !!user?.phone },
    { key: 'primary_breed', label: 'Primary Breed', done: !!user?.primary_breed },
    { key: 'production_focus', label: 'Production Focus', done: !!user?.production_focus },
    { key: 'logo_url', label: 'Farm Logo', done: !!user?.logo_url },
  ];
  const completedProfileCount = profileChecklist.filter(c => c.done).length;
  const profileCompletionRate = Math.round((completedProfileCount / profileChecklist.length) * 100);

  const handleOpenEdit = () => {
    if (activeRole !== 'Owner') {
      setErrorStatus('Permission denied: Only the Farm Administrator can edit farm details.');
      return;
    }
    setEditFarmName(user?.farm_name || farmName);
    setEditOwnerName(user?.owner_name || '');
    const parsed = parseLoc(user?.location);
    setEditCountry(user?.country || parsed.country);
    setEditCounty(user?.county || parsed.county);
    setEditLocation(user?.location || '');
    setEditFarmSize(user?.farm_size || '');
    setEditPrimaryBreed(user?.primary_breed || '');
    setEditProductionFocus(user?.production_focus || '');
    setEditGrazingSystem(user?.grazing_system || '');
    setEditPhone(user?.phone || '');
    setEditBio(user?.bio || '');
    setEditEstablishedDate(resolveEstablishmentDateString(user));
    setEditLogoUrl(user?.logo_url || '');
    setErrorStatus(null);
    setSaveStatus(null);
    setIsEditing(true);
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (activeRole !== 'Owner') {
      setErrorStatus('Only the Farm Administrator can change the farm logo.');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorStatus('Logo image file must be less than 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleQuickLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (activeRole !== 'Owner') {
      setErrorStatus('Only the Farm Administrator can change the farm logo.');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorStatus('Logo image file must be less than 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await updateFarmProfile({ logo_url: reader.result });
        setSaveStatus('Farm logo updated!');
        setTimeout(() => setSaveStatus(null), 3000);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRole !== 'Owner') {
      setErrorStatus('Permission denied: Only the Farm Administrator can edit farm details.');
      return;
    }
    if (!editFarmName.trim()) {
      setErrorStatus('Farm name is required.');
      return;
    }

    setIsSaving(true);
    setErrorStatus(null);

    const combinedLoc = [editCounty.trim(), editCountry.trim()].filter(Boolean).join(', ');
    const updates: Partial<FarmUser> = {
      farm_name: editFarmName.trim(),
      owner_name: editOwnerName.trim(),
      location: combinedLoc,
      country: editCountry.trim(),
      county: editCounty.trim(),
      farm_size: editFarmSize.trim(),
      primary_breed: editPrimaryBreed.trim(),
      production_focus: editProductionFocus.trim(),
      grazing_system: editGrazingSystem.trim(),
      phone: editPhone.trim(),
      bio: editBio.trim(),
      established_date: editEstablishedDate.trim(),
      founded_year: editEstablishedDate.trim() ? editEstablishedDate.trim().slice(0, 4) : '',
      established_year: editEstablishedDate.trim() ? editEstablishedDate.trim().slice(0, 4) : '',
      logo_url: editLogoUrl.trim(),
    };

    const res = await updateFarmProfile(updates);
    setIsSaving(false);

    if (res.success) {
      setSaveStatus('Farm profile updated successfully!');
      setTimeout(() => {
        setIsEditing(false);
        setSaveStatus(null);
      }, 1000);
    } else {
      setErrorStatus(res.error || 'Failed to save updates');
    }
  };

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-8">
      {/* Top Banner & Header */}
      <div className="relative bg-gradient-to-r from-emerald-900 via-emerald-800 to-stone-900 rounded-3xl p-6 sm:p-8 text-white shadow-md overflow-hidden">
        {/* Ambient background decoration */}
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-emerald-600/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 right-1/4 -mb-10 w-48 h-48 bg-amber-500/10 rounded-full blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="relative group w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-3xl sm:text-4xl shadow-inner shrink-0 overflow-hidden">
              {user?.logo_url ? (
                <img
                  src={user.logo_url}
                  alt={user?.farm_name || 'Farm Profile'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src="/app.png"
                  alt={user?.farm_name || 'Farm Profile'}
                  className="w-full h-full object-cover"
                />
              )}
              <label
                htmlFor="quick-logo-input"
                className="absolute inset-0 bg-stone-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-bold text-white cursor-pointer"
                title="Click to update farm logo"
              >
                <Camera className="w-4 h-4 mb-0.5 text-emerald-400" />
                <span>Change</span>
              </label>
              <input
                id="quick-logo-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleQuickLogoChange}
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                {user?.production_focus && (
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-400/20 text-white border border-white">
                    {user.production_focus}
                  </span>
                )}
                {formatEstablishmentDate(user) && (
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium bg-white/10 text-stone-200 border border-white/15">
                    Est. {formatEstablishmentDate(user)}
                  </span>
                )}
                <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium bg-white/10 text-stone-200 border border-white/15">
                  Active for {formatActiveDuration(daysActive, resolveEstablishmentDateString(user) || user?.created_at)}
                </span>
              </div>
              <h1 className="text-[22px] sm:text-2xl font-bold tracking-tight text-white">
                {user?.farm_name || farmName}
              </h1>
              <p className="text-white/90 text-sm mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                {user?.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
                    {user.location}
                  </span>
                )}
                {user?.farm_size && (
                  <span className="inline-flex items-center gap-1">
                    <Maximize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {user.farm_size}
                  </span>
                )}
                {user?.grazing_system && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {user.grazing_system}
                  </span>
                )}
                {!user?.location && !user?.farm_size && !user?.grazing_system && (
                  <span className="text-emerald-200/70 text-xs italic">
                    Location and operational details not set — click Edit Farm Details to configure
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeRole === 'Owner' ? (
              <button
                id="btn-edit-farm-profile"
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-black font-semibold text-sm rounded-xl hover:bg-stone-100 shadow-sm transition-all cursor-pointer"
              >
                <Edit3 className="w-4 h-4 text-emerald-700" />
                <span>Edit Farm Details</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/10 text-stone-200 border border-white/15 text-xs font-semibold rounded-xl">
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span>Farm Details Managed by Admin</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {saveStatus && (
        <div className="p-4 bg-emerald-50 border border-white rounded-2xl flex items-center gap-2 text-emerald-800 text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* Profile Completion Status Meter */}
      {profileCompletionRate < 100 && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Farm Profile Completeness: {profileCompletionRate}%</span>
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {completedProfileCount} of {profileChecklist.length} Details Completed
              </span>
            </div>
            <div className="w-full h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${profileCompletionRate}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {profileChecklist.map(item => (
                <span
                  key={item.key}
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium ${
                    item.done
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-white dark:border-stone-800'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {item.done ? '✓' : '○'} {item.label}
                </span>
              ))}
            </div>
          </div>
          {activeRole === 'Owner' && (
            <button
              type="button"
              id="btn-profile-complete-now"
              onClick={handleOpenEdit}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 shadow-xs"
            >
              Complete Details
            </button>
          )}
        </div>
      )}

      {/* Farm Overview & Details Sections */}
      <div className="space-y-6">
        {/* Farm Bio & Overview */}
          <div className="bg-white border border-white rounded-2xl p-6 shadow-xs">
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-emerald-700" />
              Farm Overview & Operations
            </h2>
            {user?.bio ? (
              <p className="text-stone-600 text-sm leading-relaxed whitespace-pre-line">
                {user.bio}
              </p>
            ) : (
              <p className="text-stone-400 text-sm italic leading-relaxed">
                No farm overview provided yet. Click "Edit Farm Details" to describe your farm.
              </p>
            )}

            <div className="mt-6 pt-5 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Geographic Location
                  </div>
                  <div className="font-semibold text-stone-900">
                    {user?.location || '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Maximize2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Farm Acreage / Land Size
                  </div>
                  <div className="font-semibold text-stone-900">
                    {user?.farm_size || '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Primary Herd Breeds
                  </div>
                  <div className="font-semibold text-stone-900">
                    {user?.primary_breed || '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Date of Establishment
                  </div>
                  <div className="font-semibold text-stone-900">
                    {formatEstablishmentDate(user) || '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Farm Leadership & Operational Details */}
          <div className="bg-white border border-white rounded-2xl p-6 shadow-xs">
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-emerald-700" />
              Farm Management & Operational Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50/45 border border-white">
                <div className="text-xs text-stone-500 font-medium">Farm Owner / Lead Operator</div>
                <div className="text-base font-bold text-stone-900 mt-0.5">
                  {user?.owner_name || '—'}
                </div>
                {user?.owner_name ? (
                  <div className="text-xs text-emerald-700 font-medium mt-1">Farm Owner / Manager</div>
                ) : (
                  <div className="text-xs text-stone-400 italic mt-1">Not specified</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/45 border border-white">
                <div className="text-xs text-stone-500 font-medium">Production Focus</div>
                <div className="text-sm font-semibold text-stone-900 mt-0.5">
                  {user?.production_focus || '—'}
                </div>
                {user?.production_focus ? (
                  <div className="text-xs text-stone-500 mt-1">Primary farm revenue stream</div>
                ) : (
                  <div className="text-xs text-stone-400 italic mt-1">Not specified</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/45 border border-white">
                <div className="text-xs text-stone-500 font-medium">Direct Telephone</div>
                <div className="text-sm font-semibold text-stone-900 mt-0.5">
                  {user?.phone || '—'}
                </div>
                {user?.phone ? (
                  <div className="text-xs text-stone-500 mt-1">Direct operations line</div>
                ) : (
                  <div className="text-xs text-stone-400 italic mt-1">Not specified</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/45 border border-white">
                <div className="text-xs text-stone-500 font-medium">Grazing & Feeding System</div>
                <div className="text-sm font-semibold text-stone-900 mt-0.5">
                  {user?.grazing_system || '—'}
                </div>
                {user?.grazing_system ? (
                  <div className="text-xs text-stone-500 mt-1">Fodder & pasture management</div>
                ) : (
                  <div className="text-xs text-stone-400 italic mt-1">Not specified</div>
                )}
              </div>
            </div>
          </div>
        </div>

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl border border-white overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Edit Farm Information</h3>
                <p className="text-xs text-stone-500">Update location, size, and operational details</p>
              </div>
              <button
                id="btn-close-profile-modal"
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorStatus && (
              <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorStatus}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
              {/* Farm Logo Upload & Preview */}
              <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                <label className="block text-xs font-semibold text-stone-800 mb-1.5">
                  Farm Logo / Brand Image
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl border border-stone-300 bg-white flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                    {editLogoUrl ? (
                      <img src={editLogoUrl} alt="Farm Logo Preview" className="w-full h-full object-cover" />
                    ) : (
                      <img src="/images/nav/profile.jpg" alt="Default Farm Logo" className="w-full h-full object-cover opacity-60" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="logo-file-picker"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Upload Logo File</span>
                      </label>
                      <input
                        id="logo-file-picker"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoFileUpload}
                      />
                      {editLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditLogoUrl('')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-medium transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                    <input
                      id="input-edit-logo-url"
                      type="text"
                      placeholder="Or paste direct image URL (https://...)"
                      value={editLogoUrl.startsWith('data:') ? 'Custom image file uploaded' : editLogoUrl}
                      onChange={e => setEditLogoUrl(e.target.value)}
                      disabled={editLogoUrl.startsWith('data:')}
                      className="w-full px-3 py-1.5 border border-stone-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-stone-400 disabled:bg-stone-100 disabled:text-stone-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Farm Name *
                </label>
                <input
                  id="input-edit-farm-name"
                  type="text"
                  value={editFarmName}
                  onChange={e => setEditFarmName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Owner / Manager Full Name
                </label>
                <input
                  id="input-edit-owner-name"
                  type="text"
                  value={editOwnerName}
                  onChange={e => setEditOwnerName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Country *
                  </label>
                  <input
                    id="input-edit-country"
                    type="text"
                    placeholder="e.g. Kenya, Uganda, Tanzania, USA"
                    list="datalist-profile-countries"
                    value={editCountry}
                    onChange={e => setEditCountry(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                  <datalist id="datalist-profile-countries">
                    <option value="Kenya" />
                    <option value="Uganda" />
                    <option value="Tanzania" />
                    <option value="Rwanda" />
                    <option value="Nigeria" />
                    <option value="South Africa" />
                    <option value="United States" />
                    <option value="United Kingdom" />
                    <option value="Canada" />
                    <option value="Australia" />
                    <option value="India" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    County *
                  </label>
                  <input
                    id="input-edit-county"
                    type="text"
                    placeholder="e.g. Kiambu, Nakuru, Nairobi, Meru"
                    list="datalist-profile-counties"
                    value={editCounty}
                    onChange={e => setEditCounty(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                    required
                  />
                  <datalist id="datalist-profile-counties">
                    <option value="Kiambu" />
                    <option value="Nakuru" />
                    <option value="Nairobi" />
                    <option value="Meru" />
                    <option value="Machakos" />
                    <option value="Uasin Gishu" />
                    <option value="Nyeri" />
                    <option value="Kajiado" />
                    <option value="Murang'a" />
                    <option value="Kilifi" />
                    <option value="Laikipia" />
                    <option value="Kisumu" />
                    <option value="Mombasa" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Farm Size / Acreage
                  </label>
                  <input
                    id="input-edit-size"
                    type="text"
                    placeholder="e.g. 25 Acres or 10 Hectares"
                    value={editFarmSize}
                    onChange={e => setEditFarmSize(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <div>
                  <label htmlFor="input-edit-founded" className="block text-xs font-semibold text-stone-700 mb-1">
                    Date of Establishment
                  </label>
                  <input
                    id="input-edit-founded"
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    value={editEstablishedDate}
                    onChange={e => setEditEstablishedDate(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Primary Goat Breeds
                  </label>
                  <input
                    id="input-edit-breeds"
                    type="text"
                    placeholder="e.g. Boer, Galla, Saanen"
                    value={editPrimaryBreed}
                    onChange={e => setEditPrimaryBreed(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Contact Phone Number
                  </label>
                  <input
                    id="input-edit-phone"
                    type="tel"
                    placeholder="e.g. +254 712 345 678"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Production Focus
                  </label>
                  <input
                    id="input-edit-production-focus"
                    type="text"
                    placeholder="e.g. Dual-Purpose Dairy & Stud Breeding"
                    value={editProductionFocus}
                    onChange={e => setEditProductionFocus(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Grazing & Feeding System
                  </label>
                  <input
                    id="input-edit-grazing-system"
                    type="text"
                    placeholder="e.g. Semi-Intensive Pasture & Paddock Rotation"
                    value={editGrazingSystem}
                    onChange={e => setEditGrazingSystem(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Farm Mission & Bio
                </label>
                <textarea
                  id="input-edit-bio"
                  rows={3}
                  value={editBio}
                  onChange={e => setEditBio(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  placeholder="Describe your farm's vision, breeding focus, and management practices..."
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  id="btn-cancel-profile-edit"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-stone-600 hover:text-stone-900 text-sm font-semibold rounded-xl hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-save-farm-profile"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
                >
                  {isSaving ? 'Saving Changes...' : 'Save Farm Information'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
