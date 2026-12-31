import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import CategoryHierarchy from '../../../components/superAdmin/superAdminCategories/CategoryHierarchy';
import CategoryDetailsPanel from '../../../components/superAdmin/superAdminCategories/CategoryDetailsPanel';
import CategoryModal from '../../../components/superAdmin/superAdminCategories/CategoryModal';
import { fetchCategories, updateCategoryStatus, deleteCategory } from '../../../services/superAdmin/categorySkillService';
import useEscapeKey from '../../../utils/useEscapeKey';

export default function SuperAdminCategories({ onToast }) {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toastFeedback, setToastFeedback] = useState(null);

  const triggerToast = (msg, type = 'success') => {
    if (onToast) onToast(msg);
    setToastFeedback({ msg, type });
    setTimeout(() => setToastFeedback(null), 5000);
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState(null);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: '',
    message: '',
    actionType: null, // 'status' or 'delete'
    targetCategory: null,
  });
  useEscapeKey(showDetailsModal, () => setShowDetailsModal(false));
  useEscapeKey(confirmState.isOpen, () => setConfirmState((prev) => ({ ...prev, isOpen: false })));

  const loadCategoriesData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCategories({
      search: searchTerm,
      status: 'all',
      page_size: 100,
    });

    if (res.success) {
      setCategories(res.results);
      if (selectedCategory) {
        const updated = res.results.find(c => c.id === selectedCategory.id);
        setSelectedCategory(updated || null);
      }
    } else {
      setError(res.message || 'Failed to fetch categories.');
    }
    setLoading(false);
  }, [searchTerm, selectedCategory]);

  useEffect(() => {
    loadCategoriesData();
  }, [searchTerm]);

  const handleOpenAddModal = () => {
    setCategoryToEdit(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (category) => {
    setCategoryToEdit(category);
    setModalOpen(true);
  };

  const handleToggleStatusClick = (category) => {
    const nextStatus = !category.is_active;
    const actionText = nextStatus ? 'activate' : 'deactivate';
    
    setConfirmState({
      isOpen: true,
      title: `${nextStatus ? 'Activate' : 'Deactivate'} Category`,
      message: `Are you sure you want to ${actionText} "${category.name}"? ${
        !nextStatus ? 'Deactivating a category will hide it from job posting and filters.' : 'Activating a category enables it for job taxonomy.'
      }`,
      actionType: 'status',
      targetCategory: category,
    });
  };

  const handleDeleteClick = (category) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Category',
      message: `Are you sure you want to delete category "${category.name}"? Categories referenced by jobs or candidate profiles cannot be deleted and must be deactivated instead.`,
      actionType: 'delete',
      targetCategory: category,
    });
  };

  const handleConfirmAction = async () => {
    const { actionType, targetCategory } = confirmState;
    if (!targetCategory) return;

    if (actionType === 'status') {
      const nextStatus = !targetCategory.is_active;
      const res = await updateCategoryStatus(targetCategory.id, nextStatus);
      if (res.success) {
        triggerToast(res.data?.message || `Category ${nextStatus ? 'activated' : 'deactivated'}.`, 'success');
        loadCategoriesData();
      } else {
        triggerToast(res.message || 'Status update failed.', 'error');
      }
    } else if (actionType === 'delete') {
      const res = await deleteCategory(targetCategory.id);
      if (res.success) {
        triggerToast(`Category "${targetCategory.name}" deleted.`, 'success');
        if (selectedCategory?.id === targetCategory.id) setSelectedCategory(null);
        loadCategoriesData();
      } else {
        triggerToast(res.message || 'Cannot delete category. Jobs or subcategories are using it.', 'error');
      }
    }

    setConfirmState({ isOpen: false, title: '', message: '', actionType: null, targetCategory: null });
  };

  return (
    <div className="space-y-4 font-sans animate-fadeIn">
      {/* Toast Feedback Alert Banner */}
      {toastFeedback && (
        <div className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-bold animate-fadeIn shadow-sm ${
          toastFeedback.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <span>{toastFeedback.msg}</span>
          <button onClick={() => setToastFeedback(null)} className="p-1 cursor-pointer hover:opacity-75 font-black">✕</button>
        </div>
      )}

      {/* Header bar */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Job categories</h1>
        </div>
        
        {/* Actions Toolbar */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto max-w-full">
          <div className="relative w-full sm:w-60">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              type="text"
              id="categories-search-input"
              name="categoriesSearch"
              aria-label="Search categories"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search categories..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9.5 pr-4 text-xs font-bold text-slate-800 placeholder-slate-400 shadow-2xs focus:outline-none focus:border-teal-500 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => navigate('/super-admin/categories/create')}
              aria-label="Add category"
              className="flex-1 sm:flex-none justify-center flex items-center gap-2 rounded-xl bg-teal-600 px-4.5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              <span>Add category</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-width table layout */}
      <div className="space-y-4 min-w-0">
        <CategoryHierarchy 
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => {
            setSelectedCategory(cat);
            setShowDetailsModal(true);
          }}
          onEditCategory={handleOpenEditModal}
          onDeleteCategory={handleDeleteClick}
          loading={loading}
          error={error}
          onRetry={loadCategoriesData}
          isFiltered={!!searchTerm}
        />
      </div>

      {/* Category Details Modal (Opened on row click) */}
      {showDetailsModal && selectedCategory && (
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
              aria-label="Close category details"
              className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
            <CategoryDetailsPanel 
              selectedCategory={selectedCategory} 
              onEditCategory={(cat) => {
                setShowDetailsModal(false);
                handleOpenEditModal(cat);
              }}
            />
          </div>
        </div>
      )}

      {/* Category Modal Form Overlay */}
      <CategoryModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        categoryToEdit={categoryToEdit}
        onSuccess={() => loadCategoriesData()}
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
                onClick={() => setConfirmState({ isOpen: false, title: '', message: '', actionType: null, targetCategory: null })}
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

