import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Camera,
  User,
  Briefcase,
  Info,
  Phone,
  IndianRupee,
  Mail,
  Eye,
  ImagePlus,
  Trash2,
  Loader2,
  X,
} from 'lucide-react';
import api from '../../store/api';
import FreelancerLayout from '../../components/freelancer/FreelancerLayout';
import EditableRow from '../../components/freelancer/EditableRow';
import PhotoCropModal from '../../components/freelancer/PhotoCropModal';
import ResumeUploader from '../../components/ui/ResumeUploader';
import { EditableSection } from '../../components/freelancer/ProfileSections';
import PayoutSection from '../../components/freelancer/PayoutSection';
import Stars, { RatingBadge } from '../../components/Stars';
import {
  apiErrorMessage,
  mediaUrl,
  normalizeSkills,
  notifyProfileUpdated,
} from '../../components/freelancer/helpers';

const MAX_PHOTO_INPUT_BYTES = 10 * 1024 * 1024; // original picture before cropping
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function firstFieldError(error, field, fallback) {
  const fieldErrors = error?.response?.data?.[field];
  if (Array.isArray(fieldErrors) && fieldErrors.length) return fieldErrors[0];
  return apiErrorMessage(error, fallback);
}

export default function FreelancerProfile() {
  const [profile, setProfile] = useState(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [cropSource, setCropSource] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);

  const photoInputRef = useRef(null);
  const photoMenuRef = useRef(null);

  const applyProfile = (data) => {
    setProfile(data);
    notifyProfileUpdated(data);
  };

  const fetchProfile = async () => {
    setPageLoading(true);
    setLoadError('');
    try {
      const response = await api.get('/auth/profile/');
      applyProfile(response.data);
    } catch (error) {
      setLoadError(apiErrorMessage(error, 'Could not load your profile.'));
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
    api.get('/ratings/', { params: { received: 'true' } }).then((r) => setReviews(r.data)).catch(() => {});
  }, []);

  // Close the photo menu when clicking anywhere else
  useEffect(() => {
    if (!photoMenuOpen) return undefined;
    const handleClick = (event) => {
      if (photoMenuRef.current && !photoMenuRef.current.contains(event.target)) {
        setPhotoMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [photoMenuOpen]);

  // Free the temporary preview URL when the crop window closes
  useEffect(() => {
    return () => {
      if (cropSource) URL.revokeObjectURL(cropSource);
    };
  }, [cropSource]);

  const saveField = async (field, rawValue) => {
    let value = typeof rawValue === 'string' ? rawValue.trim() : rawValue;
    if (field === 'hourly_rate') {
      value = value === '' ? null : value;
      if (value !== null && !(Number(value) >= 0)) return 'Enter a valid amount.';
    }
    try {
      const response = await api.patch('/auth/profile/update/', { [field]: value });
      applyProfile(response.data);
      toast.success('Saved');
      return '';
    } catch (error) {
      return firstFieldError(error, field, 'Could not save. Please try again.');
    }
  };

  // ── Profile photo ──────────────────────────────────────────────
  const handlePhotoPicked = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error('Please choose a JPG, PNG or WEBP image.');
      return;
    }
    if (file.size > MAX_PHOTO_INPUT_BYTES) {
      toast.error('This picture is larger than 10 MB. Please choose a smaller one.');
      return;
    }
    setCropSource(URL.createObjectURL(file));
  };

  const uploadCroppedPhoto = async (blob) => {
    setPhotoSaving(true);
    const formData = new FormData();
    formData.append('profile_photo', blob, 'profile-photo.jpg');
    try {
      const response = await api.patch('/auth/profile/update/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      applyProfile(response.data);
      setCropSource('');
      toast.success('Profile photo updated');
    } catch (error) {
      toast.error(firstFieldError(error, 'profile_photo', 'Could not upload your photo.'));
    } finally {
      setPhotoSaving(false);
    }
  };

  const removePhoto = async () => {
    setPhotoMenuOpen(false);
    if (!window.confirm('Remove your profile photo?')) return;
    try {
      const response = await api.patch('/auth/profile/update/', { remove_photo: true });
      applyProfile(response.data);
      toast.success('Profile photo removed');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not remove your photo.'));
    }
  };

  if (pageLoading || loadError) {
    return (
      <FreelancerLayout title="Profile" subtitle="This is how clients see you.">
        {pageLoading ? (
          <div className="flex items-center justify-center py-24 text-gray-500 gap-3">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            Loading your profile...
          </div>
        ) : (
          <div className="bg-white border border-red-200 rounded-xl p-6 text-center max-w-2xl mx-auto">
            <p className="text-red-700 font-medium">{loadError}</p>
            <button
              onClick={fetchProfile}
              className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}
      </FreelancerLayout>
    );
  }

  const name = profile.display_name || profile.username;
  const photo = mediaUrl(profile.profile_photo);
  const skills = normalizeSkills(profile.extracted_skills);
  const completeness = Math.round(profile.profile_completeness_score ?? 0);
  const experienceYears = profile.extracted_skills?.experience_years;
  const experienceLevel = profile.extracted_skills?.experience_level;

  return (
    <FreelancerLayout title="Profile" subtitle="This is how clients see you.">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Photo and name */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-[#1f2229] to-blue-900" />
          <div className="px-5 sm:px-6 pb-6 -mt-16 flex flex-col items-center text-center">
            <div className="relative" ref={photoMenuRef}>
              <button
                onClick={() => (photo ? setViewingPhoto(true) : photoInputRef.current?.click())}
                className="block w-32 h-32 sm:w-36 sm:h-36 rounded-full ring-4 ring-white bg-gray-200 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-blue-400"
                aria-label={photo ? 'View profile photo' : 'Add profile photo'}
              >
                {photo ? (
                  <img src={photo} alt={name} className="w-full h-full object-cover" />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-4xl font-bold text-gray-500">
                    {name.charAt(0).toUpperCase()}
                  </span>
                )}
              </button>
              <button
                onClick={() => setPhotoMenuOpen((open) => !open)}
                className="absolute bottom-1 right-1 w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center ring-4 ring-white cursor-pointer"
                aria-label="Change profile photo"
                aria-expanded={photoMenuOpen}
              >
                <Camera className="w-5 h-5" />
              </button>

              {photoMenuOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-20 text-left">
                  {photo && (
                    <button
                      onClick={() => {
                        setPhotoMenuOpen(false);
                        setViewingPhoto(true);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      View photo
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setPhotoMenuOpen(false);
                      photoInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    {photo ? 'Upload new photo' : 'Upload photo'}
                  </button>
                  {photo && (
                    <button
                      onClick={removePhoto}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Remove photo
                    </button>
                  )}
                </div>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoPicked}
                className="hidden"
              />
            </div>

            <h2 className="text-2xl font-bold text-gray-900 mt-4">{name}</h2>
            {profile.headline && <p className="text-gray-600 mt-1">{profile.headline}</p>}
            <p className="text-sm text-gray-500 mt-1">{profile.email}</p>
            <RatingBadge
              avg={reviews.length ? Math.round((reviews.reduce((t, r) => t + r.score, 0) / reviews.length) * 10) / 10 : null}
              count={reviews.length}
              className="mt-2"
            />

            <div className="w-full max-w-xs mt-5">
              <div className="flex justify-between text-xs font-medium text-gray-600 mb-1.5">
                <span>Profile strength</span>
                <span>{completeness}%</span>
              </div>
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-blue-600 h-full rounded-full transition-all"
                  style={{ width: `${completeness}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Editable details */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
          <EditableRow
            icon={User}
            label="Name"
            value={profile.display_name}
            emptyText={`${profile.username} (add your full name)`}
            placeholder="Your full name"
            helper="This name is shown to clients."
            maxLength={60}
            onSave={(value) => saveField('display_name', value)}
          />
          <EditableRow
            icon={Briefcase}
            label="Headline"
            value={profile.headline}
            emptyText="Add a headline, e.g. React developer | Django APIs"
            placeholder="React developer | Django APIs"
            helper="One line about what you do."
            maxLength={120}
            onSave={(value) => saveField('headline', value)}
          />
          <EditableRow
            icon={Info}
            label="About"
            value={profile.about}
            emptyText="Tell clients a little about yourself"
            placeholder="Available for freelance work"
            helper="Press Ctrl + Enter to save."
            maxLength={300}
            multiline
            onSave={(value) => saveField('about', value)}
          />
          <EditableRow
            icon={Phone}
            label="Phone"
            value={profile.phone}
            emptyText="Add a phone number"
            placeholder="+91 98765 43210"
            helper="Shared with a client only after you are hired."
            maxLength={20}
            inputType="tel"
            onSave={(value) => saveField('phone', value)}
          />
          <EditableRow
            icon={IndianRupee}
            label="Hourly rate"
            value={profile.hourly_rate ? String(Number(profile.hourly_rate)) : ''}
            emptyText="Set your hourly rate"
            placeholder="500"
            helper="Amount in rupees per hour."
            inputType="number"
            prefix="₹"
            onSave={(value) => saveField('hourly_rate', value)}
          />
          <div className="flex gap-4 px-5 sm:px-6 py-4">
            <Mail className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-gray-500">Email</p>
              <p className="text-[15px] text-gray-900 mt-0.5">{profile.email}</p>
            </div>
          </div>
        </section>

        <EditableSection kind="experience" title="Experience" />
        <EditableSection kind="education" title="Education" />
        <PayoutSection />

        {/* Resume */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
          <h3 className="font-bold text-gray-900">Resume</h3>
          <p className="text-sm text-gray-500 mt-0.5 mb-4">
            We read your resume to find your skills and experience, then match you with jobs.
          </p>
          <ResumeUploader
            currentFile={profile.resume_file || ''}
            currentSize={profile.resume_size}
            onUploaded={applyProfile}
          />
        </section>

        {reviews.length > 0 && (
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
            <h3 className="font-bold text-gray-900 mb-3">Client reviews</h3>
            <ul className="space-y-4">
              {reviews.map((r) => (
                <li key={r.id}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900">{r.project_title}</p>
                    <Stars value={r.score} size="w-3.5 h-3.5" />
                  </div>
                  {r.review_text && <p className="text-sm text-gray-700 mt-1">{r.review_text}</p>}
                  <p className="text-xs text-gray-500 mt-1">{r.rated_by_name}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Skills */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold text-gray-900">AI-extracted skills</h3>
            {profile.resume_parsed_at && (
              <span className="text-xs text-gray-500">
                {experienceYears
                  ? `${experienceYears} years of experience, ${experienceLevel}`
                  : 'Experience not stated on resume'}
              </span>
            )}
          </div>
          {skills.length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-3">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="bg-green-50 border border-green-200 text-green-700 text-xs font-semibold px-3 py-1 rounded-full"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 mt-1">
              No skills yet. They will appear here once your resume has been analysed.
            </p>
          )}
        </section>
      </div>

      {/* Full-size photo viewer */}
      {viewingPhoto && photo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setViewingPhoto(false)}
        >
          <button
            onClick={() => setViewingPhoto(false)}
            className="absolute top-4 right-4 p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close photo"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={photo}
            alt={name}
            className="max-w-full max-h-[80vh] rounded-xl shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}

      {cropSource && (
        <PhotoCropModal
          imageSrc={cropSource}
          saving={photoSaving}
          onCancel={() => setCropSource('')}
          onSave={uploadCroppedPhoto}
        />
      )}
    </FreelancerLayout>
  );
}
