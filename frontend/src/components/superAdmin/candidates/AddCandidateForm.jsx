import { useState } from 'react';
import { getPasswordProblem } from '../../../utils/passwordPolicy';
import { useNavigate } from 'react-router-dom';
import { Upload, Eye, EyeOff, AlertCircle, Mail } from 'lucide-react';
import { createCandidateService } from '../../../services/superAdmin/superAdminService';
import CascadingLocationSelector from '../../shared/CascadingLocationSelector';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AddCandidateForm() {
  const navigate = useNavigate();

  const [formState, setFormState] = useState({
    fullName: '',
    countryCode: '+91',
    mobileNumber: '',
    email: '',
    sendSetupEmail: true,
    password: '',
    confirmPassword: '',
    profilePhoto: null,
    dob: '',
    gender: '',
    stateId: '',
    districtId: '',
    cityId: '',
    localityId: '',
    salaryMin: '',
    salaryMax: '',
    jobType: '',
    workMode: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
        setErrors(prev => ({ ...prev, profilePhoto: 'Please select a JPG, PNG, or WebP image.' }));
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setErrors(prev => ({ ...prev, profilePhoto: 'Image size must be 2MB or less.' }));
        return;
      }
      setErrors(prev => ({ ...prev, profilePhoto: null }));
      setFormState(prev => ({ ...prev, profilePhoto: file }));
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const removePhoto = () => {
    setFormState(prev => ({ ...prev, profilePhoto: null }));
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
      setPhotoPreview(null);
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formState.fullName.trim()) {
      newErrors.fullName = 'Full Name is required.';
    }

    const trimmedMobile = formState.mobileNumber.trim();
    if (!trimmedMobile) {
      newErrors.mobileNumber = 'Mobile Number is required.';
    } else {
      const mobileRegex = /^[0-9]{10}$/;
      if (!mobileRegex.test(trimmedMobile.replace(/\s+/g, ''))) {
        newErrors.mobileNumber = 'Enter a valid 10-digit mobile number.';
      }
    }

    const trimmedEmail = formState.email.trim();
    if (!trimmedEmail) {
      newErrors.email = 'Email Address is required.';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        newErrors.email = 'Enter a valid email address.';
      }
    }

    if (!formState.sendSetupEmail) {
      if (!formState.password) {
        newErrors.password = 'Password is required.';
      } else if (getPasswordProblem(formState.password)) {
        newErrors.password = getPasswordProblem(formState.password);
      }

      if (!formState.confirmPassword) {
        newErrors.confirmPassword = 'Confirm Password is required.';
      } else if (formState.password !== formState.confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (formState.salaryMin !== '' && Number(formState.salaryMin) < 0) {
      newErrors.salaryMin = 'Minimum salary cannot be negative.';
    }

    if (formState.salaryMax !== '' && Number(formState.salaryMax) < 0) {
      newErrors.salaryMax = 'Maximum salary cannot be negative.';
    }

    if (
      formState.salaryMin !== '' && 
      formState.salaryMax !== '' && 
      Number(formState.salaryMin) > Number(formState.salaryMax)
    ) {
      newErrors.salaryMax = 'Minimum expected salary must not exceed maximum expected salary.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) {
      setTimeout(() => {
        const firstErrorEl = document.querySelector('[data-error="true"] input, [data-error="true"] select');
        if (firstErrorEl) firstErrorEl.focus();
      }, 50);
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedLocationId = formState.localityId || formState.cityId || formState.districtId || formState.stateId || null;
      const photoDataUrl = formState.profilePhoto ? await fileToDataUrl(formState.profilePhoto) : null;

      const payload = {
        full_name: formState.fullName.trim(),
        mobile_number: `${formState.countryCode}${formState.mobileNumber.trim()}`,
        email: formState.email.trim(),
        send_invite: formState.sendSetupEmail,
        password: formState.sendSetupEmail ? null : formState.password,
        confirmPassword: formState.sendSetupEmail ? null : formState.confirmPassword,
        profile_photo: photoDataUrl,
        dob: formState.dob || null,
        gender: formState.gender || null,
        location_id: selectedLocationId ? Number(selectedLocationId) : null,
        salary_min: formState.salaryMin !== '' ? Number(formState.salaryMin) : null,
        salary_max: formState.salaryMax !== '' ? Number(formState.salaryMax) : null,
        job_type: formState.jobType || null,
        work_mode: formState.workMode || null
      };

      const res = await createCandidateService(payload);
      if (res.success) {
        // The account exists even if the setup email failed, so say so on the list.
        const emailFailed = formState.sendSetupEmail && res.data?.setup_email_sent === false;
        navigate('/super-admin/candidates', {
          state: emailFailed
            ? { notice: `Candidate created, but the setup email to ${formState.email.trim()} could not be sent. Ask them to use "Forgot password" to set a password.` }
            : undefined
        });
      } else {
        setApiError(res.message || 'Failed to create candidate account.');
        if (res.errors) {
          const fmtErr = (val) => (Array.isArray(val) ? val.join(' ') : val);
          const fieldErrors = {};
          if (res.errors.email) fieldErrors.email = fmtErr(res.errors.email);
          if (res.errors.password) fieldErrors.password = fmtErr(res.errors.password);
          if (res.errors.confirmPassword || res.errors.confirm_password) {
            fieldErrors.confirmPassword = fmtErr(res.errors.confirmPassword || res.errors.confirm_password);
          }
          if (res.errors.full_name) fieldErrors.fullName = fmtErr(res.errors.full_name);
          if (res.errors.mobile_number || res.errors.phone_number) {
            fieldErrors.mobileNumber = fmtErr(res.errors.mobile_number || res.errors.phone_number);
          }
          if (res.errors.profile_photo) fieldErrors.profilePhoto = fmtErr(res.errors.profile_photo);
          if (res.errors.dob || res.errors.date_of_birth) {
            fieldErrors.dob = fmtErr(res.errors.dob || res.errors.date_of_birth);
          }
          if (res.errors.gender) fieldErrors.gender = fmtErr(res.errors.gender);
          if (res.errors.location_id) fieldErrors.location = fmtErr(res.errors.location_id);
          if (res.errors.salary_min) fieldErrors.salaryMin = fmtErr(res.errors.salary_min);
          if (res.errors.salary_max) fieldErrors.salaryMax = fmtErr(res.errors.salary_max);
          if (res.errors.preferred_job_type) fieldErrors.jobType = fmtErr(res.errors.preferred_job_type);
          if (res.errors.preferred_work_mode) fieldErrors.workMode = fmtErr(res.errors.preferred_work_mode);
          setErrors(prev => ({ ...prev, ...fieldErrors }));
          setTimeout(() => {
            const firstErrorEl = document.querySelector('[data-error="true"] input, [data-error="true"] select');
            if (firstErrorEl) {
              firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              firstErrorEl.focus();
            }
          }, 50);
        }
      }
    } catch (err) {
      console.error("Failed to create candidate", err);
      setApiError('An unexpected error occurred. Please check connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">Add candidate</h1>
        <p className="text-sm font-medium text-slate-450 mt-1">
          Create candidate account and initial candidate profile.
        </p>
      </div>

      {apiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-700 flex items-center gap-2.5">
          <AlertCircle className="h-4.5 w-4.5 text-red-600 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        
        {/* Account Information Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 space-y-4 shadow-xs">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
            Account Information
          </h2>

          <div className="space-y-4">
            {/* Full Name */}
            <div className="space-y-1.5" data-error={!!errors.fullName}>
              <label htmlFor="fullName" className="text-[13px] font-bold text-slate-700">Full Name *</label>
              <input 
                id="fullName"
                type="text"
                value={formState.fullName}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, fullName: e.target.value }));
                  if (errors.fullName) setErrors(prev => ({ ...prev, fullName: null }));
                }}
                placeholder="Enter candidate full name"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.fullName 
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              />
              {errors.fullName && <p className="text-xs text-red-500 font-semibold">{errors.fullName}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Mobile Number */}
              <div className="space-y-1.5" data-error={!!errors.mobileNumber}>
                <label htmlFor="mobileNumber" className="text-[13px] font-bold text-slate-700">Mobile Number *</label>
                <div className="flex gap-2">
                  <select
                    value={formState.countryCode}
                    onChange={(e) => setFormState(prev => ({ ...prev, countryCode: e.target.value }))}
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 min-h-[44px]"
                  >
                    <option value="+91">+91 (IN)</option>
                  </select>
                  <input 
                    id="mobileNumber"
                    type="tel"
                    value={formState.mobileNumber}
                    onChange={(e) => {
                      setFormState(prev => ({ ...prev, mobileNumber: e.target.value }));
                      if (errors.mobileNumber) setErrors(prev => ({ ...prev, mobileNumber: null }));
                    }}
                    placeholder="10-digit mobile number"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                      errors.mobileNumber 
                        ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                        : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                    }`}
                  />
                </div>
                {errors.mobileNumber && <p className="text-xs text-red-500 font-semibold">{errors.mobileNumber}</p>}
              </div>

              {/* Email Address */}
              <div className="space-y-1.5" data-error={!!errors.email}>
                <label htmlFor="email" className="text-[13px] font-bold text-slate-700">Email Address *</label>
                <input 
                  id="email"
                  type="email"
                  value={formState.email}
                  onChange={(e) => {
                    setFormState(prev => ({ ...prev, email: e.target.value }));
                    if (errors.email) setErrors(prev => ({ ...prev, email: null }));
                  }}
                  placeholder="candidate@example.com"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                    errors.email 
                      ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                      : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                  }`}
                />
                {errors.email && <p className="text-xs text-red-500 font-semibold">{errors.email}</p>}
              </div>

              {/* Account Setup Email Option */}
              <div className="md:col-span-2 rounded-xl border border-teal-100 bg-teal-50/50 p-3.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.sendSetupEmail}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormState(prev => ({
                        ...prev,
                        sendSetupEmail: checked,
                        password: checked ? '' : prev.password,
                        confirmPassword: checked ? '' : prev.confirmPassword,
                      }));
                      if (checked) {
                        setErrors(prev => ({ ...prev, password: null, confirmPassword: null }));
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                  <div className="space-y-0.5">
                    <span className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-teal-600" />
                      Send account setup email to candidate
                    </span>
                    <p className="text-[11px] font-medium text-slate-500">
                      Candidate receives an invite link by email to set their own password. Super Admin never sees or handles their password.
                    </p>
                  </div>
                </label>
              </div>

              {!formState.sendSetupEmail && (
                <>
                  {/* Password */}
                  <div className="space-y-1.5" data-error={!!errors.password}>
                    <label htmlFor="password" className="text-[13px] font-bold text-slate-700">Password *</label>
                    <div className="relative">
                      <input 
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={formState.password}
                        onChange={(e) => {
                          setFormState(prev => ({ ...prev, password: e.target.value }));
                          if (errors.password) setErrors(prev => ({ ...prev, password: null }));
                        }}
                        placeholder="Create a strong password"
                        className={`w-full rounded-xl border px-3.5 py-2.5 pr-10 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                          errors.password 
                            ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                            : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {errors.password && <p className="text-xs text-red-500 font-semibold">{errors.password}</p>}
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-1.5" data-error={!!errors.confirmPassword}>
                    <label htmlFor="confirmPassword" className="text-[13px] font-bold text-slate-700">Confirm Password *</label>
                    <div className="relative">
                      <input 
                        id="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={formState.confirmPassword}
                        onChange={(e) => {
                          setFormState(prev => ({ ...prev, confirmPassword: e.target.value }));
                          if (errors.confirmPassword) setErrors(prev => ({ ...prev, confirmPassword: null }));
                        }}
                        placeholder="Re-enter password"
                        className={`w-full rounded-xl border px-3.5 py-2.5 pr-10 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                          errors.confirmPassword 
                            ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                            : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {errors.confirmPassword && <p className="text-xs text-red-500 font-semibold">{errors.confirmPassword}</p>}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Initial Candidate Profile Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 space-y-5 shadow-xs">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
            Initial Candidate Profile
          </h2>

          {/* Profile Photo */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-bold text-slate-700 block">Profile Photo (Optional)</label>
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center relative overflow-hidden shrink-0">
                {photoPreview ? (
                  <img src={photoPreview} alt="Photo preview" className="h-full w-full object-cover" />
                ) : (
                  <Upload className="h-5 w-5 text-slate-400" />
                )}
              </div>
              <div className="space-y-1">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{photoPreview ? 'Change Photo' : 'Choose Photo'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
                </label>
                {photoPreview && (
                  <button type="button" onClick={removePhoto} className="ml-2 text-xs font-bold text-red-500 hover:underline">
                    Remove
                  </button>
                )}
                <p className="text-[11px] text-slate-400 font-semibold">JPG, PNG, or WebP up to 2MB.</p>
              </div>
            </div>
            {errors.profilePhoto && <p className="text-xs text-red-500 font-semibold mt-1">{errors.profilePhoto}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Date of Birth */}
            <div className="space-y-1.5" data-error={!!errors.dob}>
              <label htmlFor="dob" className="text-[13px] font-bold text-slate-700">Date of Birth (Optional)</label>
              <input 
                id="dob"
                type="date"
                value={formState.dob}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, dob: e.target.value }));
                  if (errors.dob) setErrors(prev => ({ ...prev, dob: null }));
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.dob
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              />
              {errors.dob && <p className="text-xs text-red-500 font-semibold">{errors.dob}</p>}
            </div>

            {/* Gender */}
            <div className="space-y-1.5" data-error={!!errors.gender}>
              <label htmlFor="gender" className="text-[13px] font-bold text-slate-700">Gender (Optional)</label>
              <select
                id="gender"
                value={formState.gender}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, gender: e.target.value }));
                  if (errors.gender) setErrors(prev => ({ ...prev, gender: null }));
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.gender
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
              {errors.gender && <p className="text-xs text-red-500 font-semibold">{errors.gender}</p>}
            </div>
          </div>

          {/* Cascading Searchable Location Selectors */}
          <div className="space-y-3" data-error={!!errors.location}>
            <div>
              <label className="text-[13px] font-bold text-slate-700 block">Location (Optional)</label>
              <p className="text-[11px] text-slate-400 font-medium">Search or type a new State, District, City/Town, or Locality and press Enter to add it.</p>
            </div>
            <CascadingLocationSelector
              stateId={formState.stateId}
              districtId={formState.districtId}
              cityId={formState.cityId}
              localityId={formState.localityId}
              onChange={({ stateId, districtId, cityId, localityId }) => {
                setFormState(prev => ({
                  ...prev,
                  stateId,
                  districtId,
                  cityId,
                  localityId,
                }));
                if (errors.location) setErrors(prev => ({ ...prev, location: null }));
              }}
            />
            {errors.location && <p className="text-xs text-red-500 font-semibold">{errors.location}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Expected Salary Minimum */}
            <div className="space-y-1.5" data-error={!!errors.salaryMin}>
              <label htmlFor="salaryMin" className="text-[13px] font-bold text-slate-700">Expected Salary Min (Annual ₹) (Optional)</label>
              <input 
                id="salaryMin"
                type="number"
                min="0"
                value={formState.salaryMin}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, salaryMin: e.target.value }));
                  if (errors.salaryMin) setErrors(prev => ({ ...prev, salaryMin: null }));
                }}
                placeholder="e.g. 300000"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.salaryMin 
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              />
              {errors.salaryMin && <p className="text-xs text-red-500 font-semibold">{errors.salaryMin}</p>}
            </div>

            {/* Expected Salary Maximum */}
            <div className="space-y-1.5" data-error={!!errors.salaryMax}>
              <label htmlFor="salaryMax" className="text-[13px] font-bold text-slate-700">Expected Salary Max (Annual ₹) (Optional)</label>
              <input 
                id="salaryMax"
                type="number"
                min="0"
                value={formState.salaryMax}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, salaryMax: e.target.value }));
                  if (errors.salaryMax) setErrors(prev => ({ ...prev, salaryMax: null }));
                }}
                placeholder="e.g. 600000"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.salaryMax 
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500' 
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              />
              {errors.salaryMax && <p className="text-xs text-red-500 font-semibold">{errors.salaryMax}</p>}
            </div>

            {/* Preferred Job Type */}
            <div className="space-y-1.5" data-error={!!errors.jobType}>
              <label htmlFor="jobType" className="text-[13px] font-bold text-slate-700">Preferred Job Type (Optional)</label>
              <select
                id="jobType"
                value={formState.jobType}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, jobType: e.target.value }));
                  if (errors.jobType) setErrors(prev => ({ ...prev, jobType: null }));
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.jobType
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              >
                <option value="">Select Job Type</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Freelance">Freelance</option>
              </select>
              {errors.jobType && <p className="text-xs text-red-500 font-semibold">{errors.jobType}</p>}
            </div>

            {/* Preferred Work Mode */}
            <div className="space-y-1.5" data-error={!!errors.workMode}>
              <label htmlFor="workMode" className="text-[13px] font-bold text-slate-700">Preferred Work Mode (Optional)</label>
              <select
                id="workMode"
                value={formState.workMode}
                onChange={(e) => {
                  setFormState(prev => ({ ...prev, workMode: e.target.value }));
                  if (errors.workMode) setErrors(prev => ({ ...prev, workMode: null }));
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none min-h-[44px] ${
                  errors.workMode
                    ? 'border-red-300 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                    : 'border-slate-200 focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                }`}
              >
                <option value="">Select Work Mode</option>
                <option value="On-site">On-site</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
              </select>
              {errors.workMode && <p className="text-xs text-red-500 font-semibold">{errors.workMode}</p>}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button 
            type="button"
            onClick={() => navigate('/super-admin/candidates')}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
          >
            Cancel
          </button>
          <button 
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-600/10 hover:bg-teal-700 disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-100 min-h-[44px] cursor-pointer"
          >
            {isSubmitting ? "Creating..." : "Create candidate"}
          </button>
        </div>

      </form>
    </div>
  );
}
