import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { registerUser, setRoleSelected, clearError } from '../../store/slices/authSlice';
import { RoleToggle } from '../../components/auth/RoleToggle';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Eye, EyeOff, Loader2, User, Mail, Lock, Briefcase } from 'lucide-react';
import toast from 'react-hot-toast';

const ROLE_FIELDS = {
  FREELANCER: [
    { name: 'hourly_rate', label: 'Expected Hourly Rate ($)', type: 'number', placeholder: '50', min: '0', step: '0.5', icon: Briefcase },
    { name: 'skills', label: 'Skills (comma-separated)', type: 'text', placeholder: 'React, Node.js, PostgreSQL', icon: Briefcase },
    { name: 'experience_level', label: 'Experience Level', type: 'select', options: ['JUNIOR', 'MID', 'SENIOR', 'EXPERT'], icon: Briefcase },
  ],
  CLIENT: [
    { name: 'company_name', label: 'Company Name', type: 'text', placeholder: 'Acme Inc.', icon: Briefcase },
    { name: 'website', label: 'Website (optional)', type: 'url', placeholder: 'https://acme.com', icon: Briefcase },
    { name: 'industry', label: 'Industry', type: 'text', placeholder: 'Technology', icon: Briefcase },
  ],
};

export default function Register() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { loading, error, roleSelected } = useSelector((state) => state.auth);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    role: roleSelected,
    // Freelancer-specific
    hourly_rate: '',
    skills: '',
    experience_level: 'MID',
    // Client-specific
    company_name: '',
    website: '',
    industry: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localRole, setLocalRole] = useState(roleSelected);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    const parsedValue = type === 'number' ? parseFloat(value) || '' : value;
    setFormData((prev) => ({ ...prev, [name]: parsedValue }));
  };

  const handleRoleChange = (role) => {
    setLocalRole(role);
    setFormData((prev) => ({ ...prev, role }));
    dispatch(setRoleSelected(role));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearError());

    // Validation
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    // Prepare payload based on role
    const payload = {
      username: formData.username,
      email: formData.email,
      password: formData.password,
      first_name: formData.first_name,
      last_name: formData.last_name,
      role: formData.role,
    };

    if (formData.role === 'FREELANCER') {
      payload.hourly_rate = formData.hourly_rate || 0;
      payload.skills = formData.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      payload.experience_level = formData.experience_level;
    } else {
      payload.company_name = formData.company_name;
      payload.website = formData.website;
      payload.industry = formData.industry;
    }

    try {
      await dispatch(registerUser(payload)).unwrap();
      toast.success('Account created successfully!');

      // Redirect based on role
      if (formData.role === 'CLIENT') {
        navigate('/client/dashboard', { replace: true });
      } else {
        navigate('/freelancer/dashboard', { replace: true });
      }
    } catch (err) {
      const message = err?.detail || err?.non_field_errors?.[0] || 'Registration failed. Please try again.';
      toast.error(message);
    }
  };

  const currentRoleFields = ROLE_FIELDS[localRole] || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-purple-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-primary-600 mb-6">
            <span className="w-10 h-10 rounded-xl bg-primary-600 flex items-center justify-center text-white">
              MW
            </span>
            <span>MatchWork AI</span>
          </Link>
          <h2 className="text-3xl font-bold text-gray-900">Create your account</h2>
          <p className="mt-2 text-gray-600">
            Join thousands of freelancers and clients on MatchWork AI
          </p>
        </div>

        {/* Registration Card */}
        <Card className="shadow-xl">
          <CardHeader className="text-center pb-2">
            <CardTitle>Get started for free</CardTitle>
            <CardDescription>
              Choose your role and fill in your details
            </CardDescription>
          </CardHeader>

          {/* Role Selection */}
          <div className="mb-6">
            <RoleToggle
              value={localRole}
              onChange={handleRoleChange}
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="First name"
                name="first_name"
                type="text"
                autoComplete="given-name"
                value={formData.first_name}
                onChange={handleChange}
                placeholder="John"
                required
                leftIcon={<User className="w-5 h-5" />}
                error={error?.first_name}
              />
              <Input
                label="Last name"
                name="last_name"
                type="text"
                autoComplete="family-name"
                value={formData.last_name}
                onChange={handleChange}
                placeholder="Doe"
                required
                leftIcon={<User className="w-5 h-5" />}
                error={error?.last_name}
              />
            </div>

            <Input
              label="Username"
              name="username"
              type="text"
              autoComplete="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="johndoe"
              required
              leftIcon={<User className="w-5 h-5" />}
              error={error?.username}
              hint="Will be your public profile handle"
            />

            <Input
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
              leftIcon={<Mail className="w-5 h-5" />}
              error={error?.email}
            />

            <div className="relative">
              <Input
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                minLength={8}
                leftIcon={<Lock className="w-5 h-5" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-gray-400 hover:text-gray-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
                error={error?.password}
                hint="At least 8 characters"
              />
            </div>

            <div className="relative">
              <Input
                label="Confirm password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                required
                leftIcon={<Lock className="w-5 h-5" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 text-gray-400 hover:text-gray-600"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
                error={error?.confirmPassword || (formData.confirmPassword && formData.password !== formData.confirmPassword ? 'Passwords do not match' : undefined)}
              />
            </div>

            {/* Role-specific fields */}
            {currentRoleFields.length > 0 && (
              <div className="pt-4 border-t border-gray-100 space-y-4">
                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                  {localRole === 'FREELANCER' ? 'Freelancer Details' : 'Client Details'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentRoleFields.map((field) => (
                    <Input
                      key={field.name}
                      label={field.label}
                      name={field.name}
                      type={field.type === 'select' ? 'text' : field.type}
                      value={formData[field.name]}
                      onChange={handleChange}
                      placeholder={field.placeholder}
                      required={field.required}
                      leftIcon={field.icon && <field.icon className="w-5 h-5" />}
                      min={field.min}
                      step={field.step}
                      // For select, we'll render as a regular input for simplicity
                      // In production, use a proper Select component
                    />
                  ))}
                </div>
                {localRole === 'FREELANCER' && (
                  <div className="text-sm text-gray-500">
                    <p className="font-medium">Skills:</p>
                    <p>Enter comma-separated skills (e.g., React, Node.js, PostgreSQL, AWS)</p>
                  </div>
                )}
              </div>
            )}

            {/* Terms */}
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="terms"
                name="terms"
                required
                className="mt-1 w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <label htmlFor="terms" className="text-sm text-gray-600">
                I agree to the{' '}
                <Link to="/terms" className="text-primary-600 hover:text-primary-500">Terms of Service</Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-primary-600 hover:text-primary-500">Privacy Policy</Link>
              </label>
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={loading}
            >
              Create account
            </Button>
          </form>

          <CardFooter className="text-center">
            <p className="text-gray-600">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-primary-600 hover:text-primary-500 font-medium"
              >
                Sign in
              </Link>
            </p>
          </CardFooter>
        </Card>

        {/* Benefits */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-primary-100 flex items-center justify-center mx-auto mb-2">
              <Loader2 className="w-6 h-6 text-primary-600" />
            </div>
            <h4 className="font-medium text-gray-900">AI Matching</h4>
            <p className="text-sm text-gray-500">Smart talent matching</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center mx-auto mb-2">
              <Briefcase className="w-6 h-6 text-purple-600" />
            </div>
            <h4 className="font-medium text-gray-900">Secure Payments</h4>
            <p className="text-sm text-gray-500">Protected transactions</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center mx-auto mb-2">
              <User className="w-6 h-6 text-green-600" />
            </div>
            <h4 className="font-medium text-gray-900">Verified Profiles</h4>
            <p className="text-sm text-gray-500">Trusted community</p>
          </div>
        </div>
      </div>
    </div>
  );
}