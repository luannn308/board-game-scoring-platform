'use client';

import React, { useRef, useState } from 'react';
import { Image as ImageIcon, X, Upload } from 'lucide-react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { uploadService } from '@/services/upload.service';
import { toast } from 'sonner';

interface AvatarUploadProps {
  avatarUrl?: string;
  isUploading: boolean;
  onAvatarChange: (url: string) => void;
  setIsUploading: (uploading: boolean) => void;
}

const AvatarUpload: React.FC<AvatarUploadProps> = ({ 
  avatarUrl, 
  isUploading, 
  onAvatarChange, 
  setIsUploading 
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadPercent, setUploadPercent] = useState(0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadPercent(0);
    try {
      const res = await uploadService.uploadImage(file, 'users', (percent) => {
        setUploadPercent(percent);
      });
      if (res.success) {
        onAvatarChange(res.data.url);
        toast.success('Tải ảnh lên thành công');
      }
    } catch (err) {
      console.error('Error uploading image:', err);
    } finally {
      setIsUploading(false);
      setUploadPercent(0);
    }
  };

  return (
    <div className="space-y-4">
      <label className="text-sm font-bold text-text-primary flex items-center gap-2">
        <ImageIcon size={16} className="text-primary" />
        Ảnh đại diện
      </label>
      
      <div className="flex flex-col items-center gap-4">
        <div className="w-32 h-32 rounded-3xl bg-accent/5 border-2 border-dashed border-accent/20 flex items-center justify-center overflow-hidden relative group">
          {avatarUrl ? (
            <>
              <Image 
                src={avatarUrl} 
                alt="Avatar Preview" 
                fill
                className="object-cover"
              />
              <div 
                onClick={() => onAvatarChange('')}
                className="absolute inset-0 bg-error/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="text-white" size={24} />
              </div>
            </>
          ) : (
            <div className="text-text-secondary flex flex-col items-center">
              <ImageIcon size={32} className="opacity-20" />
            </div>
          )}
          
          {isUploading && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex flex-col items-center justify-center gap-1.5">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full"
              />
              <span className="text-[11px] font-bold text-primary">
                {uploadPercent > 0 ? `${uploadPercent}%` : "Đang tải..."}
              </span>
            </div>
          )}
        </div>

        <div className="w-full text-center">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-surface border border-accent/20 rounded-xl text-sm font-bold text-text-primary hover:bg-accent/5 transition-all disabled:opacity-50"
          >
            <Upload size={16} />
            {avatarUrl ? 'Thay đổi ảnh' : 'Tải ảnh lên'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AvatarUpload;
