import re

def update_staff():
    with open('src/pages/StaffFrontlineView.tsx', 'r') as f:
        content = f.read()

    # 1. Update RECORD_ACTION_MENU label for 'stock'
    content = content.replace("label: 'Use Stock',\n      icon: Package,", "label: 'Inventory & Stock',\n      icon: Package,")

    # 2. Update adult goat weigh action row
    old_adult_action = """                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex items-center justify-end gap-1.5">
                                              <input
                                                type="number"
                                                step="0.1"
                                                value={newGoatWeightVal}
                                                onChange={e => setNewGoatWeightVal(parseFloat(e.target.value))}
                                                className="w-16 px-2 py-1 bg-white dark:bg-stone-800 border border-emerald-500 rounded text-xs font-bold text-right"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleSaveGoatWeight(goat, newGoatWeightVal)}
                                                className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                                              >
                                                Save
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setEditingGoatWeightId(null)}
                                                className="p-1 text-stone-400 cursor-pointer"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingGoatWeightId(goat.id);
                                                setNewGoatWeightVal(goat.weight_kg || 25.0);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                            >
                                              Edit Weight
                                            </button>
                                          )}
                                        </td>"""

    new_adult_action = """                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex flex-col gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700 text-left">
                                              <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                                <Scale className="w-3.5 h-3.5" />
                                                <span>New Weigh-in:</span>
                                              </div>
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Date:
                                                  <input
                                                    type="date"
                                                    value={newGoatWeightDate}
                                                    onChange={e => setNewGoatWeightDate(e.target.value)}
                                                    className="ml-1 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                                    required
                                                  />
                                                </label>
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Weight (kg):
                                                  <input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 28.5"
                                                    value={newGoatWeightVal || ''}
                                                    onChange={e => setNewGoatWeightVal(parseFloat(e.target.value) || 0)}
                                                    className="ml-1 w-20 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                                    required
                                                    autoFocus
                                                  />
                                                </label>
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveGoatWeight(goat, newGoatWeightVal, newGoatWeightDate)}
                                                  className="px-2.5 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                                >
                                                  <Check className="w-3.5 h-3.5" />
                                                  <span>Save &amp; Calculate</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingGoatWeightId(null)}
                                                  className="p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingGoatWeightId(goat.id);
                                                setNewGoatWeightVal(goat.weight_kg || 25.0);
                                                setNewGoatWeightDate(todayStr);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                            >
                                              <Scale className="w-3.5 h-3.5" />
                                              <span>Log Weight</span>
                                            </button>
                                          )}
                                        </td>"""

    if old_adult_action in content:
        content = content.replace(old_adult_action, new_adult_action)
        print("Replaced adult goat weigh row successfully")
    else:
        print("WARNING: old_adult_action not found")

    # 3. Update kid weigh action row
    old_kid_action = """                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex items-center justify-end gap-1.5">
                                              <input
                                                type="number"
                                                step="0.1"
                                                value={newKidWeightVal}
                                                onChange={e => setNewKidWeightVal(parseFloat(e.target.value))}
                                                className="w-16 px-2 py-1 bg-white dark:bg-stone-800 border border-emerald-500 rounded text-xs font-bold text-right"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleSaveKidWeight(kid, newKidWeightVal)}
                                                className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                                              >
                                                Save
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setEditingKidWeightId(null)}
                                                className="p-1 text-stone-400 cursor-pointer"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingKidWeightId(kid.id);
                                                setNewKidWeightVal(currentWeight || 5.0);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                            >
                                              Edit Weight
                                            </button>
                                          )}
                                        </td>"""

    new_kid_action = """                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex flex-col gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700 text-left">
                                              <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                                <Scale className="w-3.5 h-3.5" />
                                                <span>New Weigh-in:</span>
                                              </div>
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Date:
                                                  <input
                                                    type="date"
                                                    value={newKidWeightDate}
                                                    onChange={e => setNewKidWeightDate(e.target.value)}
                                                    className="ml-1 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                                    required
                                                  />
                                                </label>
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Weight (kg):
                                                  <input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 5.5"
                                                    value={newKidWeightVal || ''}
                                                    onChange={e => setNewKidWeightVal(parseFloat(e.target.value) || 0)}
                                                    className="ml-1 w-20 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                                    required
                                                    autoFocus
                                                  />
                                                </label>
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveKidWeight(kid, newKidWeightVal, newKidWeightDate)}
                                                  className="px-2.5 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                                >
                                                  <Check className="w-3.5 h-3.5" />
                                                  <span>Save &amp; Calculate</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingKidWeightId(null)}
                                                  className="p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingKidWeightId(kid.id);
                                                setNewKidWeightVal(currentWeight || 5.0);
                                                setNewKidWeightDate(todayStr);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                            >
                                              <Scale className="w-3.5 h-3.5" />
                                              <span>Log Weight</span>
                                            </button>
                                          )}
                                        </td>"""

    if old_kid_action in content:
        content = content.replace(old_kid_action, new_kid_action)
        print("Replaced kid weigh row successfully")
    else:
        print("WARNING: old_kid_action not found")

    # 4. In selectedGoatProfile, add the inline weigh-in bar and weight records table
    old_profile_end = """                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSickTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
                          setActiveRecordAction('sick');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Stethoscope className="w-3.5 h-3.5" />
                        <span>Report Sick / Checkup</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeathTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
                          setActiveRecordAction('death');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Report Mortality</span>
                      </button>
                    </div>
                  </div>"""

    new_profile_end = """                    <div className="flex items-center gap-2 pt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSickTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
                          setActiveRecordAction('sick');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Stethoscope className="w-3.5 h-3.5" />
                        <span>Report Sick / Checkup</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeathTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
                          setActiveRecordAction('death');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Report Mortality</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFullDetailGoat(selectedGoatProfile)}
                        className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ml-auto border border-stone-200 dark:border-stone-700"
                      >
                        <span>View Full Dossier &amp; Graph</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Exact Inline Weigh-in Bar */}
                    <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-xl flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">New Weigh-in:</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Date:
                          <input
                            type="date"
                            value={newGoatWeightDate}
                            onChange={e => setNewGoatWeightDate(e.target.value)}
                            className="px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Weight (kg):
                          <input
                            type="number"
                            step="0.1"
                            min="1"
                            placeholder="e.g. 28.5"
                            value={newGoatWeightVal || ''}
                            onChange={e => setNewGoatWeightVal(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSaveGoatWeight(selectedGoatProfile, newGoatWeightVal, newGoatWeightDate)}
                          className="px-3.5 py-1.5 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save &amp; Calculate</span>
                        </button>
                      </div>
                    </div>

                    {/* Weight Record Table (NO, DATE, WEIGHT (KG), CHANGE (KG), DAILY GAIN (G)) */}
                    <div className="space-y-2 pt-2">
                      <div className="text-xs font-bold text-[#0e382c] dark:text-emerald-400 tracking-wider flex items-center gap-1.5">
                        <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                        <span>WEIGHT RECORD</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse border border-slate-300 dark:border-stone-700">
                          <thead className="bg-[#0e382c] text-white font-semibold text-[11px] uppercase tracking-wider">
                            <tr>
                              <th className="px-3 py-2 text-center w-12 border-r border-emerald-900">NO</th>
                              <th className="px-3 py-2 text-left w-36 border-r border-emerald-900">DATE</th>
                              <th className="px-3 py-2 text-left w-36 border-r border-emerald-900">WEIGHT (KG)</th>
                              <th className="px-3 py-2 text-left w-36 border-r border-emerald-900">CHANGE (KG)</th>
                              <th className="px-3 py-2 text-left">DAILY GAIN (G)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-stone-800">
                            {(selectedGoatProfile.weight_logs && selectedGoatProfile.weight_logs.length > 0
                              ? selectedGoatProfile.weight_logs
                              : selectedGoatProfile.weight_kg
                              ? [{ id: 'b', date: selectedGoatProfile.created_at ? selectedGoatProfile.created_at.split('T')[0] : '2026-10-31', weight_kg: selectedGoatProfile.weight_kg }]
                              : []
                            ).map((log, idx) => (
                              <tr key={log.id || idx} className="hover:bg-slate-50 dark:hover:bg-stone-800/40">
                                <td className="px-3 py-2 text-center border-r border-slate-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-medium">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-mono text-stone-800 dark:text-stone-200">
                                  {log.date}
                                </td>
                                <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-bold text-stone-900 dark:text-stone-100">
                                  {log.weight_kg} kg
                                </td>
                                <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-semibold text-stone-800 dark:text-stone-200">
                                  {log.change_kg !== undefined ? (log.change_kg >= 0 ? `+${log.change_kg} kg` : `${log.change_kg} kg`) : '—'}
                                </td>
                                <td className="px-3 py-2 font-semibold text-emerald-700 dark:text-emerald-400">
                                  {log.daily_gain_g !== undefined ? (log.daily_gain_g >= 0 ? `+${log.daily_gain_g} g/d` : `${log.daily_gain_g} g/d`) : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>"""

    if old_profile_end in content:
        content = content.replace(old_profile_end, new_profile_end)
        print("Replaced profile end in selectedGoatProfile successfully")
    else:
        print("WARNING: old_profile_end not found")

    # 5. In selectedKidProfile, add weigh-in bar and weight records
    old_kid_profile_end = """                    {selectedKidProfile.notes && (
                      <div className="p-3.5 bg-stone-50 dark:bg-stone-850/60 rounded-xl border border-stone-200/80 dark:border-stone-800 text-xs">
                        <span className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                          Feeding & Observation Notes
                        </span>
                        <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                          {selectedKidProfile.notes}
                        </p>
                      </div>
                    )}
                  </div>"""

    new_kid_profile_end = """                    {selectedKidProfile.notes && (
                      <div className="p-3.5 bg-stone-50 dark:bg-stone-850/60 rounded-xl border border-stone-200/80 dark:border-stone-800 text-xs">
                        <span className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                          Feeding & Observation Notes
                        </span>
                        <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                          {selectedKidProfile.notes}
                        </p>
                      </div>
                    )}

                    {/* Exact Inline Weigh-in Bar */}
                    <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-xl flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">New Weigh-in:</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Date:
                          <input
                            type="date"
                            value={newKidWeightDate}
                            onChange={e => setNewKidWeightDate(e.target.value)}
                            className="px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Weight (kg):
                          <input
                            type="number"
                            step="0.1"
                            min="1"
                            placeholder="e.g. 5.5"
                            value={newKidWeightVal || ''}
                            onChange={e => setNewKidWeightVal(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSaveKidWeight(selectedKidProfile, newKidWeightVal, newKidWeightDate)}
                          className="px-3.5 py-1.5 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save &amp; Calculate</span>
                        </button>
                      </div>
                    </div>
                  </div>"""

    if old_kid_profile_end in content:
        content = content.replace(old_kid_profile_end, new_kid_profile_end)
        print("Replaced kid profile end successfully")
    else:
        print("WARNING: old_kid_profile_end not found")

    # 6. In activeRecordAction === 'stock', add mode switcher and Add / Restock form
    old_stock_header = """                {/* 7. USE STOCK */}
                {activeRecordAction === 'stock' && (
                  <form onSubmit={handleSubmitStockUsage} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Package className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Use Stock & Inputs
                      </h3>
                    </div>"""

    new_stock_header = """                {/* 7. INVENTORY & STOCK (USE OR ADD/RESTOCK) */}
                {activeRecordAction === 'stock' && (
                  <div className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Package className="w-5 h-5 text-emerald-600" />
                        <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                          Inventory &amp; Stock
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setStockMode('use')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            stockMode === 'use'
                              ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs'
                              : 'text-stone-600 dark:text-stone-400'
                          }`}
                        >
                          Use Stock (Issue)
                        </button>
                        <button
                          type="button"
                          onClick={() => setStockMode('add')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            stockMode === 'add'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'text-stone-600 dark:text-stone-400'
                          }`}
                        >
                          + Add / Restock Inventory
                        </button>
                      </div>
                    </div>

                    {stockMode === 'add' ? (
                      <form onSubmit={handleSubmitStockAddition} className="space-y-4">
                        <div className="flex items-center gap-2 pb-1">
                          <button
                            type="button"
                            onClick={() => setRestockType('existing')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                              restockType === 'existing'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            Restock Existing Item
                          </button>
                          <button
                            type="button"
                            onClick={() => setRestockType('new')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                              restockType === 'new'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            + New Inventory Item
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {[
                            { id: 'feed', label: 'Feeds & Concentrates' },
                            { id: 'input', label: 'Farm Inputs' },
                            { id: 'medication', label: 'Vet Supplies' },
                            { id: 'fodder', label: 'Fodder Harvest' },
                          ].map(t => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setStockCategory(t.id as any);
                                setStockItemId('');
                              }}
                              className={`py-2 px-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                stockCategory === t.id
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>

                        {restockType === 'existing' ? (
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Select Item to Restock *
                            </label>
                            <select
                              required
                              value={stockItemId}
                              onChange={e => setStockItemId(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                            >
                              <option value="">Select Item...</option>
                              {stockCategory === 'feed' &&
                                feeds.map(f => (
                                  <option key={f.id} value={f.id}>
                                    {f.name} (Current: {f.quantity} {f.unit})
                                  </option>
                                ))}
                              {stockCategory === 'input' &&
                                farmInputs.map(i => (
                                  <option key={i.id} value={i.id}>
                                    {i.name} (Current: {i.quantity} {i.unit})
                                  </option>
                                ))}
                              {stockCategory === 'medication' &&
                                medications.map(m => (
                                  <option key={m.id} value={m.id}>
                                    {m.name} (Current: {m.quantity ?? 0} {m.unit || 'units'})
                                  </option>
                                ))}
                              {stockCategory === 'fodder' &&
                                fodder.map(f => (
                                  <option key={f.id} value={f.id}>
                                    {f.name} (Current: {f.quantity || 0} {f.unit || 'kg'})
                                  </option>
                                ))}
                            </select>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                                New Item Name *
                              </label>
                              <input
                                type="text"
                                required
                                placeholder="e.g. Lucerne Hay Bales, Mineral Salt Block..."
                                value={newItemName}
                                onChange={e => setNewItemName(e.target.value)}
                                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                                Unit of Measure *
                              </label>
                              <input
                                type="text"
                                required
                                placeholder="e.g. kg, bags, bales, vials, doses"
                                value={newItemUnit}
                                onChange={e => setNewItemUnit(e.target.value)}
                                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold"
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Quantity to Add *
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0.1"
                              required
                              value={restockAmount}
                              onChange={e => setRestockAmount(parseFloat(e.target.value) || 0)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Date Received / Restocked *
                            </label>
                            <input
                              type="date"
                              required
                              value={restockDate}
                              onChange={e => setRestockDate(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-mono"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Unit Cost ({currency || 'KES'}) (Optional)
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="0"
                              value={restockUnitCost || ''}
                              onChange={e => setRestockUnitCost(parseFloat(e.target.value) || 0)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Supplier / Vendor (Optional)
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Kenya Seed Co, Agrovet Sidindi"
                              value={restockSupplier}
                              onChange={e => setRestockSupplier(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Batch / Notes (Optional)
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Delivery receipt #492"
                              value={restockNotes}
                              onChange={e => setRestockNotes(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                          <button
                            type="submit"
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                          >
                            <Check className="w-4 h-4" />
                            <span>Save Inventory Addition</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveRecordAction(null)}
                            className="px-4 py-2.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSubmitStockUsage} className="space-y-4">"""

    if old_stock_header in content:
        content = content.replace(old_stock_header, new_stock_header)
        # also close the wrapping div at the end of form
        # let's find the closing of handleSubmitStockUsage form:
        # </form>\n                )}
        content = content.replace("                      </form>\n                    )}\n                  </div>\n                )}", "                      </form>\n                    )}\n                  </div>\n                )}")
        print("Replaced stock header successfully")
    else:
        print("WARNING: old_stock_header not found")

    # 7. Add AnimalRecordDetailModal render at bottom before final closing
    if "<AnimalRecordDetailModal" not in content:
        content = content.replace(
            "{/* Record Birth Modal */}",
            "{/* Animal Record Detail Modal for Staff */}\n      <AnimalRecordDetailModal\n        isOpen={Boolean(fullDetailGoat)}\n        onClose={() => setFullDetailGoat(null)}\n        goat={fullDetailGoat}\n      />\n\n      {/* Record Birth Modal */}"
        )
        print("Added AnimalRecordDetailModal successfully")

    with open('src/pages/StaffFrontlineView.tsx', 'w') as f:
        f.write(content)
    print("StaffFrontlineView.tsx updated.")

if __name__ == '__main__':
    update_staff()
