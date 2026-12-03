import { useEffect, useRef, useState } from 'react';
import { Building2, Briefcase, Camera, Globe, Info, Loader2, MapPin, Phone, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import ClientLayout from '../../components/client/ClientLayout';
import EditableRow from '../../components/freelancer/EditableRow';
import PhotoCropModal from '../../components/freelancer/PhotoCropModal';
import { RatingBadge } from '../../components/Stars';
import { ClientLogo, ClientStatTiles, ReviewList, VerificationBadges } from '../../components/client/ClientStats';
import { apiErrorMessage } from '../../components/freelancer/helpers';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ClientProfile() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [cropSource, setCropSource] = useState('');
  const [savingLogo, setSavingLogo] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    api.get('/client/profile/').then((r) => setProfile(r.data)).catch((e) => setError(apiErrorMessage(e, 'Could not load your profile.')));
  }, []);

  useEffect(() => () => cropSource && URL.revokeObjectURL(cropSource), [cropSource]);

  // Returns an error message for EditableRow, or '' when saved
  const save = async (field, value) => {
    try {
      const response = await api.patch('/client/profile/', { [field]: typeof value === 'string' ? value.trim() : value });
      setProfile(response.data);
      toast.success('Saved');
      return '';
    } catch (e) {
      return [].concat(e?.response?.data?.[field] || apiErrorMessage(e, 'Could not save.'))[0];
    }
  };

  const pickLogo = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return toast.error('Choose a JPG, PNG or WEBP image.');
    if (file.size > 10 * 1024 * 1024) return toast.error('Choose an image smaller than 10 MB.');
    setCropSource(URL.createObjectURL(file));
  };

  const uploadLogo = async (blob) => {
    setSavingLogo(true);
    const data = new FormData();
    data.append('logo', blob, 'logo.jpg');
    try {
      const response = await api.patch('/client/profile/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setProfile(response.data);
      setCropSource('');
      toast.success('Logo updated');
    } catch (e) {
      toast.error([].concat(e?.response?.data?.logo || apiErrorMessage(e))[0]);
    } finally {
      setSavingLogo(false);
    }
  };

  const removeLogo = async () => {
    if (!window.confirm('Remove your logo?')) return;
    const response = await api.patch('/client/profile/', { remove_logo: true });
    setProfile(response.data);
  };

  if (error || !profile) {
    return (
      <ClientLayout>
        {error ? <p className="text-red-700">{error}</p> : (
          <div className="flex items-center justify-center gap-2 py-24 text-gray-500"><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Loading profile...</div>
        )}
      </ClientLayout>
    );
  }

  const rows = [
    { field: 'company_name', icon: Building2, label: 'Company / organisation', empty: 'Add your company name', max: 255 },
    { field: 'industry', icon: Briefcase, label: 'Industry', empty: 'e.g. Retail, Healthcare, Education', max: 80 },
    { field: 'website', icon: Globe, label: 'Website', empty: 'https://yourcompany.com', type: 'url', helper: 'Include https://' },
    { field: 'city', icon: MapPin, label: 'City', empty: 'Add your city', max: 80 },
    { field: 'country', icon: MapPin, label: 'Country', empty: 'Add your country', max: 80 },
    { field: 'phone', icon: Phone, label: 'Phone', empty: 'Add a contact number', type: 'tel', max: 20, helper: 'Shared with a freelancer only after you hire them. Changing it removes the verified badge.' },
    { field: 'bio', icon: Info, label: 'About the company', empty: 'Tell freelancers what you do and how you like to work', max: 1000, multiline: true, helper: 'Press Ctrl + Enter to save.' },
  ];

  return (
    <ClientLayout>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-5">
              <div className="relative self-start">
                <ClientLogo name={profile.display_name} logo={profile.logo} size="w-24 h-24 text-3xl" />
                <button onClick={() => fileRef.current?.click()} className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center ring-4 ring-white cursor-pointer" aria-label="Change logo">
                  <Camera className="w-4 h-4" />
                </button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickLogo} className="hidden" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold text-gray-900">{profile.display_name}</h1>
                <p className="text-sm text-gray-500">{profile.email}, member since {new Date(profile.member_since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p>
                <RatingBadge avg={profile.rating_avg} count={profile.rating_count} className="mt-2" />
                <div className="mt-3"><VerificationBadges verifications={profile.verifications} /></div>
                {profile.logo && (
                  <button onClick={removeLogo} className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline mt-3 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove logo
                  </button>
                )}
              </div>
            </div>
            <div className="mt-6"><ClientStatTiles stats={profile.stats} /></div>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
            <h2 className="font-bold text-gray-900 px-5 sm:px-6 py-4">Company details</h2>
            {rows.map((r) => (
              <EditableRow
                key={r.field}
                icon={r.icon}
                label={r.label}
                value={profile[r.field]}
                emptyText={r.empty}
                placeholder={r.empty}
                helper={r.helper}
                maxLength={r.max}
                inputType={r.type}
                multiline={r.multiline}
                onSave={(value) => save(r.field, value)}
              />
            ))}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
            <h2 className="font-bold text-gray-900 mb-3">Feedback from freelancers</h2>
            <ReviewList reviews={profile.reviews} emptyText="Freelancers you hire can rate you after a project is completed." />
          </section>
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 text-sm text-gray-600 space-y-2">
            <h2 className="font-bold text-gray-900">How to build trust</h2>
            <p>A complete profile, a verified phone and confirmed payments make freelancers more likely to apply.</p>
            <p>Email and phone are verified by the MatchWork team. Payment is verified automatically after a freelancer confirms your first payment.</p>
          </section>
        </aside>
      </div>
      {cropSource && <PhotoCropModal imageSrc={cropSource} saving={savingLogo} onCancel={() => setCropSource('')} onSave={uploadLogo} />}
    </ClientLayout>
  );
}
