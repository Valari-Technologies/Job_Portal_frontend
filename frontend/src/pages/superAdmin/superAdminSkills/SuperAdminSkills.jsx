import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import SkillsTable from '../../../components/superAdmin/superAdminSkills/SkillsTable';
import SkillDetailsPanel from '../../../components/superAdmin/superAdminSkills/SkillDetailsPanel';
import SkillModal from '../../../components/superAdmin/superAdminSkills/SkillModal';
import SkillMergeModal from '../../../components/superAdmin/superAdminSkills/SkillMergeModal';
import SuperAdminPagination from '../../../components/superAdmin/common/SuperAdminPagination';
import { fetchAllSkills, updateSkillStatus, deleteSkill, fetchAllCategoriesForSelect } from '../../../services/superAdmin/categorySkillService';
import useEscapeKey from '../../../utils/useEscapeKey';

export default function SuperAdminSkills({ onToast }) {
  const navigate = useNavigate();
  const [skills, setSkills] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [skillToMerge, setSkillToMerge] = useState(null);
  const [categoriesList, setCategoriesList] = useState([]);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [skillToEdit, setSkillToEdit] = useState(null);

  // Pagination config: 6 skills per page (fills table height matching right panel)
  const PAGE_SIZE = 6;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, categoryFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(skills.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedSkills = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return skills.slice(start, start + PAGE_SIZE);
  }, [skills, safeCurrentPage]);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: '',
    message: '',
    actionType: null, // 'status' or 'delete'
    targetSkill: null,
  });
  useEscapeKey(showDetailsModal, () => setShowDetailsModal(false));
  useEscapeKey(confirmState.isOpen, () => setConfirmState((prev) => ({ ...prev, isOpen: false })));

  // Load category filter options once
  useEffect(() => {
    async function loadCategoryFilterOptions() {
      const list = await fetchAllCategoriesForSelect();
      setCategoriesList(list);
    }
    loadCategoryFilterOptions();
  }, []);

  const loadSkillsData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAllSkills({
      search: searchTerm,
      status: statusFilter,
      category_id: categoryFilter,
      sort: sortBy,
    });

    if (res.success) {
      setSkills(res.results);
      if (selectedSkill) {
        const updated = res.results.find(s => s.id === selectedSkill.id);
        setSelectedSkill(updated || null);
      }
    } else {
      setError(res.message || 'Failed to fetch skills.');
    }
    setLoading(false);
  }, [searchTerm, categoryFilter, statusFilter, sortBy, selectedSkill]);

  useEffect(() => {
    loadSkillsData();
  }, [searchTerm, categoryFilter, statusFilter, sortBy]);

  const handleOpenAddModal = () => {
    setSkillToEdit(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (skill) => {
    setSkillToEdit(skill);
    setModalOpen(true);
  };

  const handleToggleStatusClick = (skill) => {
    const nextStatus = !skill.is_active;
    const actionText = nextStatus ? 'activate' : 'deactivate';

    setConfirmState({
      isOpen: true,
      title: `${nextStatus ? 'Activate' : 'Deactivate'} Skill`,
      message: `Are you sure you want to ${actionText} skill "${skill.name}"? ${
        !nextStatus ? 'Deactivating a skill will hide it from new candidate profiles and job requirements.' : 'Activating a skill enables it across candidate profiles and jobs.'
      }`,
      actionType: 'status',
      targetSkill: skill,
    });
  };

  const handleDeleteClick = (skill) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Skill',
      message: (skill.jobs_count || skill.candidates_count)
        ? `Delete skill "${skill.name}"? It is used by ${skill.jobs_count || 0} job(s) and ${skill.candidates_count || 0} candidate profile(s), and it will be removed from them. This cannot be undone. To keep it but hide it, deactivate it instead.`
        : `Are you sure you want to delete skill "${skill.name}"?`,
      actionType: 'delete',
      targetSkill: skill,
    });
  };

  const handleConfirmAction = async () => {
    const { actionType, targetSkill } = confirmState;
    if (!targetSkill) return;

    if (actionType === 'status') {
      const nextStatus = !targetSkill.is_active;
      const res = await updateSkillStatus(targetSkill.id, nextStatus);
      if (res.success) {
        if (onToast) onToast(res.data.message || `Skill ${nextStatus ? 'activated' : 'deactivated'}.`);
        loadSkillsData();
      } else {
        if (onToast) onToast(res.message || 'Status update failed.');
      }
    } else if (actionType === 'delete') {
      const res = await deleteSkill(targetSkill.id);
      if (res.success) {
        if (onToast) onToast(`Skill "${targetSkill.name}" deleted.`);
        if (selectedSkill?.id === targetSkill.id) setSelectedSkill(null);
        loadSkillsData();
      } else {
        if (onToast) onToast(res.message || 'Deletion failed.');
      }
    }

    setConfirmState({ isOpen: false, title: '', message: '', actionType: null, targetSkill: null });
  };

  return (
    <div className="space-y-4 font-sans animate-fadeIn">
      {/* Header bar */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Skills management</h1>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto max-w-full">
          <div className="relative w-full sm:w-56 min-w-[170px]">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              type="text"
              id="skills-search-input"
              name="skillsSearch"
              aria-label="Search skills"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search skills..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9.5 pr-4 text-xs font-bold text-slate-800 placeholder-slate-400 shadow-2xs focus:outline-none focus:border-teal-500 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 transition-colors cursor-pointer shadow-2xs max-w-[180px]"
            >
              <option value="all">All categories</option>
              <option value="uncategorized">Uncategorized</option>
              {categoriesList.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 transition-colors cursor-pointer shadow-2xs"
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort skills"
              className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 transition-colors cursor-pointer shadow-2xs"
            >
              <option value="name">A to Z</option>
              <option value="recent">Recently added</option>
              <option value="used">Most used</option>
            </select>

            <button
              type="button"
              onClick={handleOpenAddModal}
              aria-label="Add skill"
              className="w-full sm:w-auto justify-center flex items-center gap-2 rounded-xl bg-teal-600 px-4.5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              <span>Add skill</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-width Table Layout */}
      <div className="space-y-4 min-w-0">
        <SkillsTable 
          skills={paginatedSkills}
          selectedSkill={selectedSkill}
          onSelectSkill={(sk) => {
            setSelectedSkill(sk);
            setShowDetailsModal(true);
          }}
          onEditSkill={handleOpenEditModal}
          onDeleteSkill={handleDeleteClick}
          onToggleStatus={handleToggleStatusClick}
          onMergeSkill={setSkillToMerge}
          loading={loading}
          error={error}
          onRetry={loadSkillsData}
          isFiltered={!!searchTerm || categoryFilter !== 'all' || statusFilter !== 'all'}
        />
          <SuperAdminPagination
            currentPage={safeCurrentPage}
            totalItems={skills.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            itemName="skills"
          />
      </div>

      {/* Skill Details Modal (Opened on row click) */}
      {showDetailsModal && selectedSkill && (
        <div
          onClick={() => setShowDetailsModal(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto relative"
          >
            <button
              type="button"
              onClick={() => setShowDetailsModal(false)}
              aria-label="Close skill details"
              className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
            <SkillDetailsPanel 
              selectedSkill={selectedSkill} 
              onEditSkill={(sk) => {
                setShowDetailsModal(false);
                handleOpenEditModal(sk);
              }}
            />
          </div>
        </div>
      )}

      {/* Skill Modal Form Overlay */}
      <SkillModal 
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        skillToEdit={skillToEdit}
        onSuccess={() => loadSkillsData()}
        onToast={onToast}
      />

      <SkillMergeModal
        key={skillToMerge?.id ?? 'none'}
        skill={skillToMerge}
        onClose={() => setSkillToMerge(null)}
        onDone={() => { setSkillToMerge(null); setSelectedSkill(null); loadSkillsData(); }}
        onToast={onToast}
      />

      {/* Confirmation Modal */}
      {confirmState.isOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-slate-850">{confirmState.title}</h3>
            <p className="text-sm font-medium text-slate-600 leading-relaxed">
              {confirmState.message}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmState({ isOpen: false, title: '', message: '', actionType: null, targetSkill: null })}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className={`px-5 py-2 rounded-xl text-xs font-extrabold text-white transition-colors cursor-pointer ${
                  confirmState.actionType === 'delete' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

