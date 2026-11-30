'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save } from 'lucide-react';
import { User as UserType } from '@/services/user.service';

// Sub-components
import StatsOverview from './player-modal/StatsOverview';
import AvatarUpload from './player-modal/AvatarUpload';
import BasicInfoFields from './player-modal/BasicInfoFields';
import PermissionsGrid from './player-modal/PermissionsGrid';

interface PlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: Partial<UserType>) => Promise<void>;
  player?: UserType | null;
}

const PlayerModal: React.FC<PlayerModalProps> = ({
  isOpen,
  onClose,
  onSave,
  player
}) => {
  const [mounted, setMounted] = useState(false);
  const [formData, setFormData] = useState<Partial<UserType>>({
    name: '',
    email: '',
    avatar_url: '',
    role: 'USER',
    permissions: {
      MATCH: ['READ'],
      BOARDGAME: ['READ'],
      USER: ['READ'],
      CATEGORY: ['READ']
    }
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (player) {
      setFormData({
        name: player.name || '',
        email: player.email || '',
        avatar_url: player.avatar_url || '',
        role: player.role || 'USER',
        permissions: player.permissions || {
          MATCH: ['READ'],
          BOARDGAME: ['READ'],
          USER: ['READ'],
          CATEGORY: ['READ']
        }
      });
    } else {
      setFormData({
        name: '',
        email: '',
        avatar_url: '',
        role: 'USER',
        permissions: {
          MATCH: ['READ'],
          BOARDGAME: ['READ'],
          USER: ['READ'],
          CATEGORY: ['READ']
        }
      });
    }
  }, [player, isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleUpdateFormData = (updates: Partial<UserType>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleTogglePermission = (resource: any, action: any) => {
    setFormData(prev => {
      const currentPermissions = { ...(prev.permissions || {}) } as any;
      const resourcePermissions = [...(currentPermissions[resource] || [])];
      
      if (resourcePermissions.includes(action)) {
        currentPermissions[resource] = resourcePermissions.filter((a: any) => a !== action);
      } else {
        currentPermissions[resource] = [...resourcePermissions, action];
      }
      
      return { ...prev, permissions: currentPermissions };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    setIsSubmitting(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error('Error saving player:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!mounted) return null;

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-background/60 backdrop-blur-md"
          />

          {/* Modal Body */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-2xl bg-surface border border-accent/20 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="p-8 overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-2xl font-bold text-text-primary">
                    {player ? 'Chỉnh sửa người chơi' : 'Thêm người chơi mới'}
                  </h3>
                  <p className="text-text-secondary text-sm">
                    {player ? 'Cập nhật thông tin và phân quyền thành viên' : 'Tạo hồ sơ mới cho người chơi'}
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-accent/10 rounded-xl transition-all text-text-secondary"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. Stats Overview */}
                <StatsOverview stats={player?.stats} />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 2. Basic Info */}
                  <BasicInfoFields 
                    formData={formData} 
                    onChange={handleUpdateFormData} 
                  />

                  {/* 3. Avatar Upload */}
                  <AvatarUpload 
                    avatarUrl={formData.avatar_url}
                    isUploading={isUploading}
                    onAvatarChange={(url) => handleUpdateFormData({ avatar_url: url })}
                    setIsUploading={setIsUploading}
                  />
                </div>

                {/* 4. Permissions Grid */}
                <PermissionsGrid 
                  permissions={formData.permissions}
                  role={formData.role}
                  onTogglePermission={handleTogglePermission}
                />

                {/* Actions */}
                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-6 py-4 rounded-2xl font-bold text-text-primary bg-accent/10 hover:bg-accent/20 transition-all"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-6 py-4 rounded-2xl font-bold text-white bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                      />
                    ) : (
                      <>
                        <Save size={20} />
                        Lưu thay đổi
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

export default PlayerModal;
