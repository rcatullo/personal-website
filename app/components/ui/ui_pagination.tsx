import React from 'react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

interface PaginationArrowButtonProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

export function PaginationArrowButton({ label, disabled, onClick, children }: PaginationArrowButtonProps) {
  return (
    <button
      className="px-3 py-2 text-sm font-medium text-muted dark:text-muted-on-dark hover:text-strong dark:hover:text-strong-on-dark disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-200"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      {children}
    </button>
  );
}

const Pagination: React.FC<PaginationProps> = ({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  const pageNumbers: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    pageNumbers.push(i);
  }

  return (
    <nav className="flex justify-center items-center space-x-1 mt-12 mb-8">
      <PaginationArrowButton label="Previous page" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>←</PaginationArrowButton>
      {pageNumbers.map((num) => (
        <button
          key={num}
          className={`px-3 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
            num === currentPage
              ? 'bg-strong text-ink-inverse dark:bg-surface-muted dark:text-strong shadow-sm'
              : 'text-muted dark:text-muted-on-dark hover:text-strong dark:hover:text-strong-on-dark hover:bg-surface-muted dark:hover:bg-surface-muted-on-dark'
          }`}
          onClick={() => onPageChange(num)}
          aria-current={num === currentPage ? 'page' : undefined}
        >
          {num}
        </button>
      ))}
      <PaginationArrowButton label="Next page" disabled={currentPage === totalPages} onClick={() => onPageChange(currentPage + 1)}>→</PaginationArrowButton>
    </nav>
  );
};

export default Pagination; 