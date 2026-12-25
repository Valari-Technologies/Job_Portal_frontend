import { useState } from 'react';
import ApplicationCard from './ApplicationCard';
import ApplicationsEmptyState from './ApplicationsEmptyState';
import ApplicationsPagination from './ApplicationsPagination';

const PAGE_SIZE = 12;

export default function ApplicationGrid({ applications, hasApplications, onViewDetails, onUpdateStatus, selectedIds = [], onToggleSelect, unread = {} }) {
  const [page, setPage] = useState(1);

  if (!applications || applications.length === 0) {
    return <ApplicationsEmptyState filtered={hasApplications} />;
  }

  // Pages are cut from what the filters leave, so the count matches the cards.
  const totalPages = Math.ceil(applications.length / PAGE_SIZE);
  const currentPage = Math.min(page, totalPages);
  const shown = applications.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pagination = { current_page: currentPage, total_pages: totalPages, total_items: applications.length, page_size: PAGE_SIZE };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {shown.map((app, idx) => (
          <ApplicationCard 
            key={app.id || idx} 
            application={app} 
            onViewDetails={onViewDetails}
            onUpdateStatus={onUpdateStatus}
            isSelected={selectedIds.includes(String(app.id))}
            onToggleSelect={onToggleSelect}
            unreadCount={unread[app.id] || 0}
          />
        ))}
      </div>
      <ApplicationsPagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
