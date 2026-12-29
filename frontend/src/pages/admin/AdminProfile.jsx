import { useState, useEffect } from 'react';
import { AlertCircle, Camera, Mail, X, CheckCircle2 } from 'lucide-react';
import { getAdminProfile } from '../../services/admin/adminProfileService';
import { getProfilePhotoFromStorage, saveProfilePhotoToStorage, subscribeProfilePhoto } from '../../services/admin/profilePhotoSync';
import { requestAdminEmailChangeService } from '../../services/superAdmin/superAdminService';
import ImageCropModal from '../../components/shared/ImageCropModal';

import { getAuthenticatedUser } from '../../services/auth/adminAuthService';
import { showConfirm } from '../../utils/dialog';
import useEscapeKey from '../../utils/useEscapeKey';

export default function AdminProfile() {
  const [loading, setLoading] = useState(true);
  const [showEmailRequestModal, setShowEmailRequestModal] = useState(false);
  useEscapeKey(showEmailRequestModal, () => setShowEmailRequestModal(false));
  const [requestedNewEmail, setRequestedNewEmail] = useState('');
  const [emailRequestReason, setEmailRequestReason] = useState('');
  const [isSubmittingEmailRequest, setIsSubmittingEmailRequest] = useState(false);
  const [emailRequestError, setEmailRequestError] = useState('');
  const [emailRequestSuccess, setEmailRequestSuccess] = useState('');
  
  const [profile, setProfile] = useState(() => {
    const adminUser = getAuthenticatedUser();
    const nameStr = adminUser?.full_name || adminUser?.fullName || adminUser?.name || (adminUser?.first_name ? `${adminUser.first_name} ${adminUser.last_name || ''}`.trim() : null) || adminUser?.username || 'Admin';
    return {
      fullName: nameStr,
      email: adminUser?.email || '',
      phoneNumber: adminUser?.phone_number || '',
      addressLine: '',
      city: '',
      district: '',
      state: '',
      pinCode: '',
      profilePhoto: null
    };
  });

  const [isEditing, setIsEditing] = useState(false);
  const [formState, setFormState] = useState({
    fullName: '',
    phoneNumber: '',
    addressLine: '',
    city: '',
    district: '',
    state: '',
    pinCode: '',
    profilePhoto: null
  });
  
  const [error, setError] = useState(null);
  const [saveWarning, setSaveWarning] = useState(null);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [showPhotoDropdown, setShowPhotoDropdown] = useState(false);

  useEffect(() => {
    // Sync external profile photo updates
    const unsubscribe = subscribeProfilePhoto((newPhoto) => {
      setProfile(prev => ({ ...prev, profilePhoto: newPhoto }));
    });

    getAdminProfile().then((res) => {
      if (res) {
        setProfile(prev => ({ ...prev, ...res }));
      }
      // Load current saved photo from localStorage
      const savedPhoto = getProfilePhotoFromStorage('current-admin');
      if (savedPhoto) {
        setProfile(prev => ({ ...prev, profilePhoto: savedPhoto }));
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="flex h-[300px] w-full items-center justify-center bg-slate-50 font-sans text-xs text-slate-500">
        Loading Profile...
      </div>
    );
  }

  const handleEdit = () => {
    setFormState({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
      addressLine: profile.addressLine,
      city: profile.city,
      district: profile.district,
      state: profile.state,
      pinCode: profile.pinCode,
      profilePhoto: profile.profilePhoto
    });
    setSaveWarning(null);
    setError(null);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError(null);
    setSaveWarning(null);
  };

  // Crop controls
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    setShowPhotoDropdown(false);
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be 5MB or less.");
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setError("Please select a JPG, PNG, or WebP image.");
      return;
    }
    setError(null);

    const objectUrl = URL.createObjectURL(file);
    setCropImageSrc(objectUrl);
    setIsCropOpen(true);
    e.target.value = '';
  };

  const handleCropComplete = (croppedBlob, dataUrl) => {
    const photoToSave = dataUrl || croppedBlob;
    const saved = saveProfilePhotoToStorage(photoToSave, 'current-admin');
    if (saved) {
      setProfile(prev => ({ ...prev, profilePhoto: photoToSave }));
      if (isEditing) {
        setFormState(prev => ({ ...prev, profilePhoto: photoToSave }));
      }
    }
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
      setCropImageSrc(null);
    }
    setIsCropOpen(false);
  };

  const handleRemovePhoto = async () => {
    setShowPhotoDropdown(false);
    if (await showConfirm("Remove profile photo? Your initials will be shown instead.", { title: 'Remove photo?', confirmLabel: 'Remove', danger: true })) {
      saveProfilePhotoToStorage(null, 'current-admin');
      setProfile(prev => ({ ...prev, profilePhoto: null }));
      if (isEditing) {
        setFormState(prev => ({ ...prev, profilePhoto: null }));
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formState.fullName || !formState.fullName.trim()) {
      setError("Full Name is required and cannot contain only whitespace.");
      return;
    }
    
    setProfile({
      fullName: formState.fullName,
      email: profile.email,
      phoneNumber: formState.phoneNumber,
      addressLine: formState.addressLine,
      city: formState.city,
      district: formState.district,
      state: formState.state,
      pinCode: formState.pinCode,
      profilePhoto: profile.profilePhoto
    });

    setSaveWarning("Backend is not connected. Your changes are not permanently saved yet.");
  };

  const initials = profile.fullName
    ? profile.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '';

  return (
    <div className="space-y-6 md:space-y-8 animate-fadeIn font-sans pb-8">
      
      {/* Title Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">My Profile</h1>
        <p className="text-sm font-medium text-slate-600 mt-1">
          View and complete your Admin profile information.
        </p>
      </div>

      {/* Main layout grid pane */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl items-start">
        
        {/* Left Column - Profile summary card */}
        <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6 flex flex-col items-center text-center space-y-5">
          <div className="relative group shrink-0">
            {profile.profilePhoto ? (
              <img 
                src={profile.profilePhoto} 
                alt="Profile Avatar" 
                className="h-20 w-20 rounded-full object-cover border border-slate-200" 
              />
            ) : initials ? (
              <div className="h-20 w-20 bg-indigo-50 border border-slate-200 flex items-center justify-center rounded-full text-[#4A1DDF] font-bold text-xl">
                {initials}
              </div>
            ) : (
              <div className="h-20 w-20 bg-slate-100 border border-slate-200 flex items-center justify-center rounded-full text-slate-400">
                <Camera className="h-9 w-9" />
              </div>
            )}

            {/* Photo edit options popover camera button */}
            <div className="absolute bottom-0 right-0">
              <button 
                type="button"
                onClick={() => setShowPhotoDropdown(!showPhotoDropdown)}
                className="h-7 w-7 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4A1DDF]/40"
                aria-label="Edit Profile Picture"
              >
                <Camera className="h-3.5 w-3.5 text-slate-600" />
              </button>

              {showPhotoDropdown && (
                <div className="absolute left-0 mt-1 w-44 bg-white rounded-lg border border-slate-200 shadow-xl py-1 text-left z-20">
                  <label className="block px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    Upload New Photo
                    <input 
                      type="file" 
                      accept=".png,.jpg,.jpeg,.webp" 
                      className="hidden"
                      onChange={handlePhotoSelect}
                    />
                  </label>
                  {profile.profilePhoto && (
                    <button 
                      type="button" 
                      onClick={handleRemovePhoto}
                      className="w-full block px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 text-left border-none bg-transparent cursor-pointer"
                    >
                      Remove Photo
                    </button>
                  )}
                  <button 
                    type="button"
                    onClick={() => setShowPhotoDropdown(false)}
                    className="w-full block px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-50 text-left border-none bg-transparent cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
          
          <div className="space-y-1.5 w-full">
            <h3 className="text-[16px] font-bold text-slate-905 truncate">{profile.fullName}</h3>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold tracking-wide bg-indigo-50 text-[#4A1DDF]">
              Admin
            </span>
          </div>
          <p className="text-[13px] font-normal text-slate-500 break-all w-full">{profile.email}</p>
          
          {!isEditing && (
            <button
              onClick={handleEdit}
              className="w-full rounded-lg bg-[#4A1DDF] hover:bg-[#3B15CA] text-white text-[13px] font-bold py-2.5 transition-colors cursor-pointer min-h-[44px]"
            >
              Complete Profile
            </button>
          )}
        </div>

        {/* Right Column - Profile details & edit forms */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg border border-slate-200 p-6">
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-[16px] font-semibold text-slate-900">Personal Information</h3>
                {!isEditing && (
                  <button 
                    type="button"
                    onClick={handleEdit}
                    className="text-[13px] font-bold text-[#4A1DDF] hover:underline cursor-pointer"
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3.5 rounded-lg bg-red-50 border border-red-150 text-[13px] font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {saveWarning && (
                <div className="flex items-center gap-2 p-3.5 rounded-lg bg-yellow-50 border border-yellow-150 text-[13px] font-medium text-yellow-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{saveWarning}</span>
                </div>
              )}

              {/* Account Information Section */}
              <div className="space-y-4">
                <h4 className="text-[15px] font-semibold text-slate-805">Account Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">Full Name *</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.fullName}
                        onChange={(e) => setFormState(prev => ({ ...prev, fullName: e.target.value }))}
                        placeholder="Enter full name"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.fullName || <span className="text-slate-400 font-normal italic">Enter full name</span>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-750">Email Address *</label>
                    <p className="text-[14px] font-medium text-slate-800 py-1.5 break-all">
                      {profile.email || <span className="text-slate-400 font-normal italic">Enter email address</span>}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRequestedNewEmail('');
                          setEmailRequestReason('');
                          setEmailRequestError('');
                          setShowEmailRequestModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Request Email Change</span>
                      </button>
                      {isEditing && (
                        <span className="text-[11px] font-normal text-slate-455">
                          (Super Admin approval required)
                        </span>
                      )}
                    </div>
                    {emailRequestSuccess && (
                      <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 mt-1">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{emailRequestSuccess}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Contact Information Section */}
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <h3 className="text-[15px] font-bold text-slate-805">Contact & Verification Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">Phone Number</label>
                    {isEditing ? (
                      <input 
                        type="tel"
                        value={formState.phoneNumber}
                        onChange={(e) => setFormState(prev => ({ ...prev, phoneNumber: e.target.value }))}
                        placeholder="Enter phone number"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.phoneNumber || <span className="text-slate-400 font-normal italic">Enter phone number</span>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">PIN Code</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.pinCode}
                        onChange={(e) => setFormState(prev => ({ ...prev, pinCode: e.target.value }))}
                        placeholder="Enter PIN code"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.pinCode || <span className="text-slate-400 font-normal italic">Enter PIN code</span>}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Address Information Section */}
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <h3 className="text-[15px] font-bold text-slate-805">Address Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[13px] font-semibold text-slate-705">Address Line</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.addressLine}
                        onChange={(e) => setFormState(prev => ({ ...prev, addressLine: e.target.value }))}
                        placeholder="Enter address"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.addressLine || <span className="text-slate-400 font-normal italic">Enter address</span>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">City / Town</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.city}
                        onChange={(e) => setFormState(prev => ({ ...prev, city: e.target.value }))}
                        placeholder="Enter city or town"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-805 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.city || <span className="text-slate-400 font-normal italic">Enter city or town</span>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">District</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.district}
                        onChange={(e) => setFormState(prev => ({ ...prev, district: e.target.value }))}
                        placeholder="Enter district"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.district || <span className="text-slate-400 font-normal italic">Enter district</span>}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-slate-705">State</label>
                    {isEditing ? (
                      <input 
                        type="text"
                        value={formState.state}
                        onChange={(e) => setFormState(prev => ({ ...prev, state: e.target.value }))}
                        placeholder="Enter state"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-[14px] font-medium text-slate-800 focus:border-[#4A1DDF] focus:outline-none min-h-[40px]"
                      />
                    ) : (
                      <p className="text-[14px] font-medium text-slate-800 py-1.5">
                        {profile.state || <span className="text-slate-400 font-normal italic">Enter state</span>}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Action draft controls buttons */}
              {isEditing && (
                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                  <button 
                    type="button"
                    onClick={handleCancel}
                    className="rounded-lg border border-slate-200 px-4.5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="rounded-lg bg-[#4A1DDF] hover:bg-[#3B15CA] px-5 py-2 text-[13px] font-semibold text-white transition-colors cursor-pointer min-h-[44px]"
                  >
                    Save Changes
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>

      </div>

      {/* Center Crop Preview Modal Dialog */}
      {isCropOpen && cropImageSrc && (
        <ImageCropModal
          imageSrc={cropImageSrc}
          onCropComplete={handleCropComplete}
          onClose={() => {
            if (cropImageSrc) {
              URL.revokeObjectURL(cropImageSrc);
              setCropImageSrc(null);
            }
            setIsCropOpen(false);
          }}
        />
      )}

      {/* Request Email Change Modal */}
      {showEmailRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Request Login Email Change</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailRequestModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEmailRequestError('');
                if (!requestedNewEmail.trim()) {
                  setEmailRequestError('Please enter your new email address.');
                  return;
                }
                setIsSubmittingEmailRequest(true);
                const res = await requestAdminEmailChangeService({
                  new_email: requestedNewEmail.trim(),
                  reason: emailRequestReason.trim(),
                });
                setIsSubmittingEmailRequest(false);
                if (res.success) {
                  setEmailRequestSuccess(`Request sent to Super Admin for ${requestedNewEmail.trim()}.`);
                  setShowEmailRequestModal(false);
                } else {
                  setEmailRequestError(res.message || 'Failed to submit request.');
                }
              }}
              className="p-5 space-y-4"
            >
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Current Login Email</label>
                <p className="text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  {profile.email}
                </p>
              </div>
              <div>
                <label htmlFor="requestedNewEmail" className="text-xs font-bold text-slate-700 block mb-1">
                  New Email Address *
                </label>
                <input
                  id="requestedNewEmail"
                  type="email"
                  required
                  value={requestedNewEmail}
                  onChange={(e) => setRequestedNewEmail(e.target.value)}
                  placeholder="new.admin@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="emailRequestReason" className="text-xs font-bold text-slate-700 block mb-1">
                  Reason (Optional)
                </label>
                <textarea
                  id="emailRequestReason"
                  rows={2}
                  value={emailRequestReason}
                  onChange={(e) => setEmailRequestReason(e.target.value)}
                  placeholder="Why do you want to update your login email?"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
              {emailRequestError && (
                <p className="text-xs font-semibold text-red-600">{emailRequestError}</p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEmailRequestModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEmailRequest}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingEmailRequest ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
