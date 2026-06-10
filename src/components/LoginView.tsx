import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, User, Lock, Eye, EyeOff, Globe } from 'lucide-react';
import { dbClient } from '../dbClient';

interface LoginViewProps {
  language: 'ar' | 'en';
  setLanguage: (lang: 'ar' | 'en') => void;
  correctUsername: string;
  correctPassword: string;
  onLoginSuccess: (username: string, password?: string) => void;
  appName: string;
  appLogo: string;
}

export default function LoginView({
  language,
  setLanguage,
  correctUsername,
  correctPassword,
  onLoginSuccess,
  appName,
  appLogo
}: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const isRTL = language === 'ar';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    if (!cleanUsername || !cleanPassword) {
      setError(
        isRTL 
          ? 'يرجى إدخال اسم المستخدم وكلمة المرور!' 
          : 'Please enter both username and password!'
      );
      return;
    }

    setIsLoading(true);

    try {
      // 1. Direct search matching exact credentials first (highly efficient and direct)
      const { data: directMatch, error: directError } = await dbClient
        .from('system_users')
        .select('*')
        .eq('username', cleanUsername)
        .eq('password', cleanPassword);

      if (!directError && directMatch && directMatch.length > 0) {
        // Authenticated successfully via exact match!
        const userObj = directMatch[0];
        localStorage.setItem('isAuthenticated', 'true');
        onLoginSuccess(userObj.username || cleanUsername, userObj.password || cleanPassword);
        setIsLoading(false);
        return;
      }

      // 2. Case-insensitive search fallback in case username casing differs
      const { data: matchedUsers, error: dbError } = await dbClient
        .from('system_users')
        .select('*');

      if (dbError) {
        console.warn("Supabase system_users table auth checked, falling back to local configurations:", dbError);
        
        // Fallback check against correctUsername/correctPassword in case database connection fails or is not ready
        if (
          cleanUsername.toLowerCase() === correctUsername.toLowerCase() &&
          cleanPassword === correctPassword
        ) {
          localStorage.setItem('isAuthenticated', 'true');
          onLoginSuccess(cleanUsername, cleanPassword);
        } else {
          setError(
            isRTL 
              ? 'اسم المستخدم أو كلمة المرور خطأ' 
              : 'Incorrect username or password!'
          );
        }
      } else if (matchedUsers && Array.isArray(matchedUsers)) {
        // Find user manually with highly compatible schema mapping (supports case-insensitive trim and dynamic columns)
        let matchedUser = null;
        const normalizedInputUser = cleanUsername.toLowerCase();

        for (const u of matchedUsers) {
          // Dynamically detect column names
          const userKey = Object.keys(u).find(k => k.toLowerCase() === 'username' || k.toLowerCase() === 'user' || k.toLowerCase() === 'name');
          const passKey = Object.keys(u).find(k => k.toLowerCase() === 'password' || k.toLowerCase() === 'pass');

          const dbUserVal = userKey ? String(u[userKey] || '').trim().toLowerCase() : '';
          const dbPassVal = passKey ? String(u[passKey] || '').trim() : '';

          if (dbUserVal === normalizedInputUser && dbPassVal === cleanPassword) {
            matchedUser = u;
            break;
          }
        }

        if (matchedUser) {
          // Dynamic extract clean name from the matched record
          const userKey = Object.keys(matchedUser).find(k => k.toLowerCase() === 'username' || k.toLowerCase() === 'user' || k.toLowerCase() === 'name');
          const passKey = Object.keys(matchedUser).find(k => k.toLowerCase() === 'password' || k.toLowerCase() === 'pass');
          const finalUsername = userKey ? String(matchedUser[userKey]) : cleanUsername;
          const finalPassword = passKey ? String(matchedUser[passKey]) : cleanPassword;

          localStorage.setItem('isAuthenticated', 'true');
          onLoginSuccess(finalUsername, finalPassword);
        } else {
          // No match in the database, check against static local configurations
          if (
            cleanUsername.toLowerCase() === correctUsername.toLowerCase() &&
            cleanPassword === correctPassword
          ) {
            localStorage.setItem('isAuthenticated', 'true');
            onLoginSuccess(cleanUsername, cleanPassword);
          } else {
            // Note: Row Level Security (RLS) is likely blocking queries if this table looks populated on Supabase dashboard but returns 0 rows in application!
            if (matchedUsers.length === 0) {
              console.warn(
                "IMPORTANT: The 'system_users' table was queried successfully but returned 0 rows! " +
                "If you have rows registered in this table on Supabase, this means ROW LEVEL SECURITY (RLS) is ENABLED but lacks a proper SELECT policy. " +
                "Please go to Supabase -> Table Editor / Database -> RLS -> disable RLS or add a SELECT policy for the system_users table."
              );
            }
            setError(
              isRTL 
                ? 'اسم المستخدم أو كلمة المرور خطأ' 
                : 'Incorrect username or password!'
            );
          }
        }
      } else {
        // Fallback for fallback
        if (
          cleanUsername.toLowerCase() === correctUsername.toLowerCase() &&
          cleanPassword === correctPassword
        ) {
          localStorage.setItem('isAuthenticated', 'true');
          onLoginSuccess(cleanUsername, cleanPassword);
        } else {
          setError(
            isRTL 
              ? 'اسم المستخدم أو كلمة المرور خطأ' 
              : 'Incorrect username or password!'
          );
        }
      }
    } catch (err: any) {
      console.error("Critical login database query error, falling back to default:", err);
      if (
        cleanUsername.toLowerCase() === correctUsername.toLowerCase() &&
        cleanPassword === correctPassword
      ) {
        localStorage.setItem('isAuthenticated', 'true');
        onLoginSuccess(cleanUsername, cleanPassword);
      } else {
        setError(
          isRTL 
            ? 'اسم المستخدم أو كلمة المرور خطأ' 
            : 'Incorrect username or password!'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#0a0d16] text-white flex items-center justify-center overflow-hidden font-sans">
      
      {/* Abstract sleek high-tech glowing background orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/10 blur-[130px] pointer-events-none" />
      <div className="absolute top-[30%] right-[20%] w-[300px] h-[300px] rounded-full bg-purple-600/5 blur-[100px] pointer-events-none" />

      {/* Floating Header Actions (Language switcher) */}
      <div className={`absolute top-6 z-50 ${isRTL ? 'left-6' : 'right-6'}`}>
        <button
          onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
          className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold transition-all duration-200 cursor-pointer text-gray-300 hover:text-white"
        >
          <Globe className="h-4 w-4 text-emerald-400" />
          <span>{language === 'ar' ? 'English (EN)' : 'العربية (AR)'}</span>
        </button>
      </div>

      {/* Main Single Form Center Arena */}
      <div className="w-full max-w-md mx-auto px-4 py-8 z-10 flex items-center justify-center min-h-[calc(100vh-100px)]">
        
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full bg-white/[0.03] backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl relative overflow-hidden"
        >
          {/* Subtle internal abstract light line */}
          <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

          {/* Logo and Greeting for form */}
          <div className="text-center space-y-3 mb-8">
            <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-transparent overflow-hidden mx-auto mb-2 select-none">
              {appLogo ? (
                <img src={appLogo} alt="Logo" className="h-20 w-20 object-cover rounded-full" />
              ) : (
                <div className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="h-10 w-10 text-emerald-400" />
                </div>
              )}
            </div>
            
            <h2 className="text-2xl font-black tracking-tight text-white font-sans">
              {isRTL ? 'تسجيل الدخول إلى النظام' : 'Sign in to System'}
            </h2>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              {isRTL 
                ? `لوحة إدارة ومتابعة مبيعات ${appName}` 
                : `${appName} Retail Gateway`}
            </p>
          </div>

          {/* Error Message with smart animations */}
          {error && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-3 mb-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold text-center flex items-center justify-center gap-1.5"
            >
              <span>{error}</span>
            </motion.div>
          )}



          {/* Login Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            
            {/* Input: Username */}
            <div className="space-y-1.5 text-start">
              <label className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
                {isRTL ? 'اسم المستخدم / الإيميل' : 'Username / Email'}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isRTL ? 'right-4' : 'left-4'} flex items-center pointer-events-none text-gray-500`}>
                  <User className="h-4 w-4" />
                </div>
                <input
                  id="login-username-input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isRTL ? 'أدخل اسم المستخدم' : 'Enter username'}
                  className={`w-full h-11 rounded-2xl border border-white/10 bg-white/[0.02] text-xs font-semibold text-white outline-none transition-all placeholder-gray-500 focus:border-emerald-500/60 focus:bg-white/[0.04] focus:ring-1 focus:ring-emerald-500/10 ${isRTL ? 'pl-4 pr-11 text-right' : 'pl-11 pr-4 text-left'}`}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/* Input: Password */}
            <div className="space-y-1.5 text-start">
              <label className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block">
                {isRTL ? 'كلمة المرور' : 'Secure Password'}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isRTL ? 'right-4' : 'left-4'} flex items-center pointer-events-none text-gray-500`}>
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRTL ? 'أدخل كلمة المرور' : 'Enter secure password'}
                  className={`w-full h-11 rounded-2xl border border-white/10 bg-white/[0.02] text-xs font-semibold text-white outline-none transition-all placeholder-gray-500 focus:border-emerald-500/60 focus:bg-white/[0.04] focus:ring-1 focus:ring-emerald-500/10 ${isRTL ? 'pl-12 pr-11 text-right' : 'pl-11 pr-12 text-left'}`}
                  autoComplete="current-password"
                  required
                />
                {/* Password Show/Hide Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute inset-y-0 ${isRTL ? 'left-4' : 'right-4'} flex items-center text-gray-500 hover:text-white transition-colors cursor-pointer`}
                  title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Login Button with specified "تسجيل الدخول إلى النظام" text */}
            <button
              id="submit-login-btn"
              type="submit"
              disabled={isLoading}
              className="w-full h-11 mt-3 flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-extrabold shadow-lg shadow-emerald-600/10 hover:shadow-emerald-500/20 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="h-4.5 w-4.5" />
                  <span>{isRTL ? 'تسجيل الدخول إلى النظام' : 'Sign In to System'}</span>
                </>
              )}
            </button>

          </form>
        </motion.div>
      </div>

      {/* Floating copyright details */}
      <div className="absolute bottom-6 inset-x-0 text-center text-[10px] text-gray-600 font-medium">
        {isRTL 
          ? `© 2026 جميع الحقوق محفوظة لـ ${appName}` 
          : `© 2026 ${appName}. All rights reserved.`}
      </div>

    </div>
  );
}
