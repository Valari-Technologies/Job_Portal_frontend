import { useState, useEffect, useCallback, useMemo } from 'react';
import PageError from '../../../components/common/PageError';
import AnalyticsMetricGrid from '../../../components/superAdmin/superAdminAnalytics/AnalyticsMetricGrid';
import AnalyticsChartsSection from '../../../components/superAdmin/superAdminAnalytics/AnalyticsChartsSection';
import CustomDropdown from '../../../components/shared/CustomDropdown';
import { fetchAnalyticsDataService } from '../../../services/superAdmin/analyticsService';
import { fetchLocations } from '../../../services/superAdmin/locationService';
import { downloadCsv } from '../../../utils/exportCsv';

export default function SuperAdminAnalytics({ onToast }) {
  const [dateRange, setDateRange] = useState('30');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedDistrict, setSelectedDistrict] = useState('all');
  const [stateOptions, setStateOptions] = useState([]);
  const [districtOptions, setDistrictOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    fetchLocations({ location_type: 'STATE' }).then((data) => {
      if (active && Array.isArray(data)) {
        setStateOptions(data);
      }
    });
    return () => { active = false; };
  }, []);

  const selectedStateObj = useMemo(
    () => stateOptions.find((s) => String(s.name || '').toLowerCase() === String(selectedState || '').toLowerCase()),
    [stateOptions, selectedState]
  );

  useEffect(() => {
    if (!selectedStateObj?.id || selectedState === 'all') {
      setDistrictOptions([]);
      return;
    }
    let active = true;
    fetchLocations({ location_type: 'DISTRICT', parent_id: selectedStateObj.id }).then((data) => {
      if (active && Array.isArray(data)) {
        setDistrictOptions(data);
      }
    });
    return () => { active = false; };
  }, [selectedStateObj?.id, selectedState]);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchAnalyticsDataService({
        range: dateRange,
        state: selectedState,
        district: selectedDistrict
      });
      setAnalyticsData(data);
      setLoadError('');
    } catch (err) {
      console.error("Failed to load platform analytics:", err);
      setAnalyticsData(null);
      setLoadError('Unable to load analytics. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [dateRange, selectedState, selectedDistrict]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleCreateState = (name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return false;
    setStateOptions((prev) => {
      if (prev.some((s) => String(s.name || '').toLowerCase() === trimmed.toLowerCase())) return prev;
      return [...prev, { id: null, name: trimmed }].sort((a, b) =>
        String(a.name || '').localeCompare(String(b.name || ''))
      );
    });
    setSelectedState(trimmed);
    setSelectedDistrict('all');
    setDistrictOptions([]);
    return true;
  };

  const handleCreateDistrict = (name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return false;
    setDistrictOptions((prev) => {
      if (prev.some((d) => String(d.name || '').toLowerCase() === trimmed.toLowerCase())) return prev;
      return [...prev, { id: null, name: trimmed }].sort((a, b) =>
        String(a.name || '').localeCompare(String(b.name || ''))
      );
    });
    setSelectedDistrict(trimmed);
    return true;
  };

  const handleExportReport = () => {
    if (!analyticsData?.metrics) {
      if (onToast) onToast("Analytics data is still loading.");
      return;
    }
    const m = analyticsData.metrics;
    const headers = ['Metric', 'Value', 'Details'];
    const rows = [
      ['State Filter', selectedState === 'all' ? 'All States' : selectedState, `District: ${selectedDistrict === 'all' ? 'All Districts' : selectedDistrict}`],
      ['Date Range', dateRange === 'all' ? 'All time' : `Last ${dateRange} days`, ''],
      ['Active Jobs', m.active_jobs?.value ?? 0, m.active_jobs?.subtitle || ''],
      ['Applications', m.applications?.value ?? 0, m.applications?.subtitle || ''],
      ['Verified Employers', m.verified_employers?.value ?? 0, m.verified_employers?.subtitle || ''],
      ['Candidate Registrations', m.candidate_registrations?.value ?? 0, m.candidate_registrations?.subtitle || ''],
    ];
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`platform-analytics-${dateStamp}.csv`, headers, rows);
    if (onToast) {
      onToast("Platform analytics report exported successfully.");
    }
  };

  if (loadError && !analyticsData) {
    return <PageError title="We couldn't load analytics" onRetry={loadAnalytics} />;
  }

  return (
    <div className="space-y-6 font-sans animate-fadeIn">
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Platform analytics</h1>
            <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black uppercase bg-teal-50 text-teal-700 border border-teal-150">
              Live Metrics
            </span>
          </div>
        </div>

        {/* Toolbar controls */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto max-w-full">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
            {/* State filter */}
            <div className="w-full sm:w-44">
              <CustomDropdown
                id="analytics-state-filter"
                value={selectedState}
                searchable={true}
                placeholder="All States"
                options={[
                  { value: 'all', label: 'All States' },
                  ...stateOptions.map((st) => ({ value: st.name, label: st.name })),
                ]}
                onChange={(e) => {
                  setSelectedState(e.target.value || 'all');
                  setSelectedDistrict('all');
                }}
                onCreateOption={handleCreateState}
              />
            </div>

            {/* District filter */}
            <div className="w-full sm:w-44">
              <CustomDropdown
                id="analytics-district-filter"
                value={selectedDistrict}
                searchable={true}
                disabled={selectedState === 'all'}
                placeholder={selectedState === 'all' ? 'All Districts' : 'Select District'}
                options={[
                  { value: 'all', label: 'All Districts' },
                  ...districtOptions.map((d) => ({ value: d.name, label: d.name })),
                ]}
                onChange={(e) => setSelectedDistrict(e.target.value || 'all')}
                onCreateOption={handleCreateDistrict}
              />
            </div>

            {/* Time range selector */}
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-3 sm:px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-2xs focus:border-teal-500 focus:outline-none transition-colors cursor-pointer"
              aria-label="Select date range"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="all">All time</option>
            </select>
          </div>

          {/* Export Report Action */}
          <button
            type="button"
            onClick={handleExportReport}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 shadow-sm transition-colors cursor-pointer w-full sm:w-auto"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {loadError}
        </div>
      )}

      {/* Top 4 KPI Metric Cards */}
      <AnalyticsMetricGrid metrics={analyticsData?.metrics} />

      {/* Loading state indicator bar if fetching */}
      {isLoading && (
        <div className="h-1 w-full bg-slate-100 overflow-hidden rounded-full">
          <div className="h-full bg-teal-600 rounded-full animate-pulse w-1/3" />
        </div>
      )}

      {/* Analytical Charts and Stream Performance */}
      <AnalyticsChartsSection 
        trends={analyticsData?.trends || []}
        dualPipelines={analyticsData?.dual_pipelines || {}}
        funnel={analyticsData?.funnel || []}
        overallConversion={analyticsData?.overall_conversion || '0.0%'}
        districts={analyticsData?.districts || []}
        categories={analyticsData?.categories || []}
        workModes={analyticsData?.work_modes || []}
        employerTrust={analyticsData?.employer_trust || {}}
      />
    </div>
  );
}
