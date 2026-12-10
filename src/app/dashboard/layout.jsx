'use client';

import { useState } from 'react';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import Toast from '@/components/ui/Toast';
import ConfirmModal from '@/components/ui/ConfirmModal';
import NowPlayingWrappedModal from '@/components/dashboard/NowPlayingWrappedModal';
import TabNavigation from '@/components/dashboard/TabNavigation';
import { DashboardProvider, useDashboard } from '@/contexts/DashboardContext';

export default function DashboardLayout({ children }) {
  const [toast, setToast] = useState({ message: '', type: 'info' });
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    message: '',
    onConfirm: () => {},
  });
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  const showConfirm = (message, onConfirm) => {
    setConfirmDialog({
      isOpen: true,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  return (
    <DashboardProvider showToast={showToast} showConfirm={showConfirm}>
      <div className="min-h-screen bg-[#0E0D0C] text-[#F5F1EA] font-sans selection:bg-[#E8A849]/30 flex flex-col lg:flex-row">
        {/* Desktop Sidebar / Mobile Horizontal Nav */}
        <TabNavigation onOpenWrapped={() => setIsWrappedOpen(true)} />

        {/* Main Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <DashboardHeaderWrapper onOpenWrapped={() => setIsWrappedOpen(true)} />

          <main className="flex-1 pb-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8">
              {children}
            </div>
          </main>
        </div>

        <WrappedModalWrapper
          isOpen={isWrappedOpen}
          onClose={() => setIsWrappedOpen(false)}
        />

        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'info' })}
        />
        <ConfirmModal
          isOpen={confirmDialog.isOpen}
          message={confirmDialog.message}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        />
      </div>
    </DashboardProvider>
  );
}

function DashboardHeaderWrapper({ onOpenWrapped }) {
  const { user, handleLogout } = useDashboard();
  return (
    <DashboardHeader
      user={user}
      onLogout={handleLogout}
      onOpenWrapped={onOpenWrapped}
    />
  );
}

function WrappedModalWrapper({ isOpen, onClose }) {
  const { wrappedData } = useDashboard();
  return (
    <NowPlayingWrappedModal
      isOpen={isOpen}
      onClose={onClose}
      wrapData={wrappedData}
    />
  );
}
