import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser, setRoleSelected, clearError } from '../../store/slices/authSlice';
import { RoleToggle } from '../../components/auth/RoleToggle';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const { isAuthenticated, loading, error, roleSelected } = useSelector(
    (state) => state.auth
  );

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [localRole, setLocalRole] = useState(roleSelected);

  // Sync with Redux role on mount
  // const role = roleSelected || 'FREELANCER';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRoleChange = (role) => {
    setLocalRole(role);
    dispatch(setRoleSelected(role));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearError());
    try {
      await dispatch(loginUser({ ...formData, role: localRole })).unwrap();
      toast.success('Welcome back!');

      // Redirect based on role
      const from = location.state?.from?.pathname || '/';
      if (localRole === 'CLIENT') {
        navigate('/client/dashboard', { replace: true });
      } else {
        navigate('/freelancer/dashboard', { replace: true });
      }
    } catch (err) {
      const message = err?.detail || 'Invalid credentials. Please try again.';
      toast.error(message);
    }
  };

  // Redirect if already authenticated
  if (isAuthenticated) {
    const role = useSelector((state) => state.auth.user?.role);
    return role === 'CLIENT' ? navigate('/client/dashboard') : navigate('/freelancer/dashboard');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-purple-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-primary-600 mb-6">
            <span className="w-10 h-10 rounded-xl bg-primary-600 flex items-center justify-center text-white">
              MW
            </span>
            <span>MatchWork AI</span>
          </Link>
          <h2 className="text-3xl font-bold text-gray-900">Welcome back</h2>
          <p className="mt-2 text-gray-600">
            Sign in to your account to continue
          </p>
        </div>

        {/* Login Card */}
        <Card className="shadow-xl">
          <CardHeader className="text-center pb-2">
            <CardTitle>Sign in to your account</CardTitle>
            <CardDescription>
              Select your role and enter your credentials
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
            <Input
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
              leftIcon={<Loader2 className="w-5 h-5" />}
              error={error?.email}
            />

            <div className="relative">
              <Input
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                leftIcon={<Loader2 className="w-5 h-5" />}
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
                error={error?.password || (error?.detail && 'Invalid credentials')}
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-600">Remember me</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm text-primary-600 hover:text-primary-500 font-medium"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={loading}
            >
              Sign in
            </Button>
          </form>

          <CardFooter className="text-center">
            <p className="text-gray-600">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="text-primary-600 hover:text-primary-500 font-medium"
              >
                Sign up
              </Link>
            </p>
          </CardFooter>
        </Card>

        {/* Demo Credentials */}
        <div className="text-center text-sm text-gray-500">
          <p className="font-medium text-gray-700 mb-2">Demo Credentials</p>
          <div className="bg-gray-50 rounded-lg p-3 text-left space-y-1">
            <p><strong>Freelancer:</strong> freelancer@demo.com / demo123</p>
            <p><strong>Client:</strong> client@demo.com / demo123</p>
          </div>
        </div>
      </div>
    </div>
  );
}