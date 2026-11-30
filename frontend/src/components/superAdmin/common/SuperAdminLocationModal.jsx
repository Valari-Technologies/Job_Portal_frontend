import { useState, useEffect, useMemo } from 'react';
import { MapPin, X, Check, Globe } from 'lucide-react';
import CustomDropdown from '../../shared/CustomDropdown';
import { fetchLocations, createLocation } from '../../../services/superAdmin/locationService';
import { formatLocationString, parseLocationString } from '../../../data/indiaLocations';
import {
  getRecentAdminLocations,
  saveRecentAdminLocation
} from '../../../services/superAdmin/superAdminProfileService';

export default function SuperAdminLocationModal({
  isOpen,
  onClose,
  currentLocation,
  onSaveLocation
}) {
  const [selectedState, setSelectedState] = useState('All India');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [statesList, setStatesList] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [recentScopes, setRecentScopes] = useState(() => getRecentAdminLocations());

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setCreateError(null);
    setRecentScopes(getRecentAdminLocations());

    async function loadStates() {
      setLoadingStates(true);
      const data = await fetchLocations({ location_type: 'STATE' });
      if (active) {
        setStatesList(Array.isArray(data) ? data : []);
        setLoadingStates(false);
      }
    }
    loadStates();

    const loc = currentLocation || 'All India';
    const clean = String(loc).trim();
    if (!clean || clean.toLowerCase() === 'all india' || clean.toLowerCase() === 'india') {
      setSelectedState('All India');
      setSelectedDistrict('');
      setDistrictsList([]);
    } else {
      const parsed = parseLocationString(clean);
      setSelectedState(parsed.state || clean);
      setSelectedDistrict(parsed.district || '');
    }

    return () => { active = false; };
  }, [isOpen, currentLocation]);

  const selectedStateObj = useMemo(
    () => statesList.find((s) => String(s.name || '').toLowerCase() === String(selectedState || '').trim().toLowerCase()),
    [statesList, selectedState]
  );

  useEffect(() => {
    if (!isOpen || !selectedStateObj?.id || selectedState === 'All India') {
      setDistrictsList([]);
      return;
    }
    let active = true;
    fetchLocations({ location_type: 'DISTRICT', parent_id: selectedStateObj.id }).then((data) => {
      if (active) setDistrictsList(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, [isOpen, selectedStateObj?.id, selectedState]);

  const handleStateChange = (stateName) => {
    setCreateError(null);
    setSelectedState(stateName || 'All India');
    setSelectedDistrict('');
    if (!stateName || stateName === 'All India') {
      setDistrictsList([]);
    }
  };

  const handleCreateState = async (name) => {
    setCreateError(null);
    const res = await createLocation({
      name,
      location_type: 'STATE',
      parent_id: null,
      is_active: true,
    });
    if (!res.success || !res.data?.id) {
      setCreateError(res.message || 'Failed to add state.');
      return false;
    }
    const created = res.data;
    setStatesList((prev) =>
      [...prev, created].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
    );
    setSelectedState(created.name);
    setSelectedDistrict('');
    setDistrictsList([]);
    return true;
  };

  const handleCreateDistrict = async (name) => {
    if (!selectedStateObj?.id) {
      setCreateError('Please select a valid State first.');
      return false;
    }
    setCreateError(null);
    const res = await createLocation({
      name,
      location_type: 'DISTRICT',
      parent_id: selectedStateObj.id,
      is_active: true,
    });
    if (!res.success || !res.data?.id) {
      setCreateError(res.message || 'Failed to add district.');
      return false;
    }
    const created = res.data;
    setDistrictsList((prev) =>
      [...prev, created].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
    );
    setSelectedDistrict(created.name);
    return true;
  };

  const handleQuickSelect = (scope, autoSave = false) => {
    setSelectedState(scope.state);
    if (scope.state === 'All India') {
      setDistrictsList([]);
      setSelectedDistrict('');
      if (autoSave) {
        onSaveLocation('All India', 'All India', '');
        onClose();
        return;
      }
    } else {
      setSelectedDistrict(scope.district || '');
      if (autoSave) {
        saveRecentAdminLocation(scope.state, scope.district || '');
        const formatted = scope.district
          ? formatLocationString(scope.district, scope.state, true)
          : `${scope.state}, India`;
        onSaveLocation(formatted, scope.state, scope.district || '');
        onClose();
        return;
      }
    }
  };

  const isScopeActive = (scope) => {
    if (scope.state === 'All India') {
      return selectedState === 'All India' || (!selectedState && !selectedDistrict);
    }
    if (!scope.district) {
      return selectedState.toLowerCase() === scope.state.toLowerCase() && !selectedDistrict;
    }
    return (
      selectedState.toLowerCase() === scope.state.toLowerCase() &&
      selectedDistrict.toLowerCase() === scope.district.toLowerCase()
    );
  };

  const computeDisplayLocation = () => {
    if (selectedState === 'All India' || !selectedState) {
      return 'All India';
    }
    if (!selectedDistrict) {
      return `${selectedState}, India`;
    }
    return formatLocationString(selectedDistrict, selectedState, true);
  };

  const handleSave = () => {
    if (selectedState === 'All India' || !selectedState) {
      onSaveLocation('All India', 'All India', '');
    } else if (!selectedDistrict) {
      saveRecentAdminLocation(selectedState, '');
      const formatted = `${selectedState}, India`;
      onSaveLocation(formatted, selectedState, '');
    } else {
      saveRecentAdminLocation(selectedState, selectedDistrict);
      const formatted = formatLocationString(selectedDistrict, selectedState, true);
      onSaveLocation(formatted, selectedState, selectedDistrict);
    }
    onClose();
  };

  if (!isOpen) return null;

  const stateDropdownOptions = [
    { value: 'All India', label: 'All India (Nationwide)' },
    ...statesList.map((st) => ({ value: st.name, label: st.name })),
  ];

  const districtDropdownOptions =
    selectedState === 'All India'
      ? [{ value: '', label: 'All Regions / Nationwide' }]
      : [
          { value: '', label: `All Districts (${selectedState} Statewide)` },
          ...districtsList.map((d) => ({ value: d.name, label: d.name })),
        ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 font-sans animate-fadeIn">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-scaleUp">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-teal-600/10 text-teal-600 flex items-center justify-center">
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Select Location Scope</h3>
              <p className="text-[11px] font-bold text-slate-500">Filter dashboard insights by State or District</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Quick Presets (Recent & Standard) */}
          <div className="space-y-2">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
              Quick Access (Click to select, Double-click to apply)
            </span>
            <div className="flex flex-wrap gap-2">
              {recentScopes.map((scope) => {
                const active = isScopeActive(scope);
                return (
                  <button
                    key={scope.label}
                    type="button"
                    onClick={() => handleQuickSelect(scope, false)}
                    onDoubleClick={() => handleQuickSelect(scope, true)}
                    title={`Click to select ${scope.label} (Double-click to apply instantly)`}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600 shadow-xs ring-2 ring-teal-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {scope.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-4">
            {/* State / UT Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 block">
                State / Union Territory *
              </label>
              <CustomDropdown
                id="header-location-state"
                value={selectedState}
                searchable={true}
                disabled={loadingStates}
                placeholder={loadingStates ? 'Loading states...' : 'Select State'}
                options={stateDropdownOptions}
                onChange={(e) => handleStateChange(e.target.value)}
                onCreateOption={handleCreateState}
              />
            </div>

            {/* District Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 block">
                District / Region
              </label>
              <CustomDropdown
                id="header-location-district"
                value={selectedDistrict}
                searchable={true}
                disabled={selectedState === 'All India'}
                placeholder={
                  selectedState === 'All India'
                    ? 'All Regions / Nationwide'
                    : `All Districts (${selectedState} Statewide)`
                }
                options={districtDropdownOptions}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                onCreateOption={handleCreateDistrict}
              />
              <p className="text-[11px] text-slate-400 font-medium">
                Type to search or press Enter to add a new State or District to Catalog.
              </p>
            </div>

            {createError && (
              <p className="text-xs text-red-500 font-semibold">{createError}</p>
            )}
          </div>

          {/* Current Selection Preview */}
          <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl flex items-center justify-between text-xs font-bold text-teal-900">
            <span className="flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-teal-600" />
              <span>Selected Location:</span>
            </span>
            <span className="font-black text-teal-700 max-w-[200px] truncate" title={computeDisplayLocation()}>
              {computeDisplayLocation()}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>Apply Filter</span>
          </button>
        </div>
      </div>
    </div>
  );
}
