/**
 * Sign-up screen: a new person asks for an account, which the IT Admin approves or rejects.
 * Layer: page. Called by app/routes.tsx at /register.
 * Calls: api/auth.api.ts requestRegistrationRaw(), api/client.ts readResult(), features/lookups/useLookups.ts (the labs),
 * features/labs/LabMultiSelect.tsx.
 * Used by: new users (account request), the IT Admin's approval.
 */
import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import { Eye, EyeOff, Shield, User, Upload, Camera, CheckCircle, ArrowLeft, Building2, CreditCard, Mail } from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@web/components/ui/select";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { LabMultiSelect } from "@web/features/labs/LabMultiSelect";
import { compressImage, PROFILE_PHOTO_MAX_SIDE, PHOTO_UNREADABLE_MESSAGE } from "@web/features/images/compressImage";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@shared/constants/passwords";
import {
  ID_NUMBER_MESSAGE, ID_NUMBER_PATTERN, NO_LAB_MESSAGE, SIGN_UP_EMAIL_DOMAIN, SIGN_UP_EMAIL_MESSAGE,
  USER_TYPES, USER_TYPE_LABELS, type UserType,
} from "@shared/constants/signUp";
import type { RegistrationRequestInput } from "@shared/types/auth";
import * as authApi from "@web/api/auth.api";
import { readResult } from "@web/api/client";

const AVATAR_PRESETS = [
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&h=150",
];

/**
 * Collects name, email, ID number, user type, labs, password, and picture; checks them in the browser (a
 * @dlsu.edu.ph email, an 8-digit ID number not starting with 0, at least one lab unless the user type is Staff,
 * matching passwords of an allowed length) with the same sentences the server uses; and sends the request through authApi.requestRegistrationRaw().
 * The server stores a Pending account, and the IT Admin gives it a role. Whatever the server answers is shown as it
 * is, through readResult. Takes no props.
 */
export function Register() {
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [userType, setUserType] = useState<UserType>("STUDENT");
  const [centerIds, setCenterIds] = useState<number[]>([]);
  const { lookups, failed: lookupsFailed } = useFormLookups();
  const labs = lookups?.labs ?? [];
  const chosenLabCodes = labs.filter(l => centerIds.includes(l.centerId)).map(l => l.code).join(", ");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // The server's own sentence, shown once the sign-up was sent.
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    try {
      setAvatar(await compressImage(file, PROFILE_PHOTO_MAX_SIDE));
    } catch {
      setError(PHOTO_UNREADABLE_MESSAGE);
      input.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!firstName.trim() || !lastName.trim()) {
      setError("Please enter your full first and last name.");
      return;
    }
    if (!email.trim().toLowerCase().endsWith(SIGN_UP_EMAIL_DOMAIN) || email.trim().length === SIGN_UP_EMAIL_DOMAIN.length) {
      setError(SIGN_UP_EMAIL_MESSAGE);
      return;
    }
    if (!ID_NUMBER_PATTERN.test(idNumber.trim())) {
      setError(ID_NUMBER_MESSAGE);
      return;
    }
    if (centerIds.length === 0 && userType !== "STAFF") {
      setError(NO_LAB_MESSAGE);
      return;
    }
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      setError(`Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify your password entry.");
      return;
    }

    setLoading(true);

    try {
      const regData: RegistrationRequestInput = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        // As typed: a number would lose a leading 0 before the server could refuse it.
        idNumber: idNumber.trim(),
        userType,
        password,
        centerIds,
        avatarUrl: avatar,
      };

      let res: Response;
      try {
        res = await authApi.requestRegistrationRaw(regData);
      } catch {
        throw new Error("Can't reach the server right now. Try again in a moment.");
      }

      const data = await readResult(res, "Could not send your sign-up. Try again.");
      if (!data.success) {
        throw new Error(data.error);
      }

      setSuccessMessage(String(data.message ?? ""));
    } catch (err: any) {
      setError(err.message || "An error occurred during registration.");
    } finally {
      setLoading(false);
    }
  };

  if (successMessage !== null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-[480px] bg-card rounded-xl border border-border overflow-hidden">
          <div className="h-1.5 bg-primary" />
          <div className="p-7 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-secondary text-primary mx-auto flex items-center justify-center">
              <CheckCircle size={30} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">Sign-up Sent</h1>
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                Your account request for <strong className="text-primary">{email.trim().toLowerCase()}</strong> has been received.
              </p>
            </div>

            <div className="bg-muted/50 border border-border rounded-lg p-4 text-left text-xs space-y-2 text-foreground">
              <div className="flex justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">Applicant</span>
                <span className="font-semibold">{firstName} {lastName}</span>
              </div>
              <div className="flex justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">ID Number</span>
                <span className="font-mono font-semibold">{idNumber}</span>
              </div>
              <div className="flex justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">User Type</span>
                <span className="font-semibold text-primary">{USER_TYPE_LABELS[userType]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requested Labs</span>
                <span className="font-semibold">{chosenLabCodes || "None. The IT Admin assigns them."}</span>
              </div>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 text-left flex items-start gap-2.5">
              <Shield size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">{successMessage}</p>
            </div>

            <Button onClick={() => navigate("/login")} className="w-full h-10">
              Return to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 py-8">
      <div className="w-full max-w-[600px] bg-card rounded-xl border border-border overflow-hidden">
        <div className="h-1.5 bg-primary" />

        <div className="p-6 sm:p-8">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white border border-border flex items-center justify-center overflow-hidden p-0.5">
                <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-foreground leading-tight">Account Registration</h1>
                <p className="text-xs text-muted-foreground">DLSU CCS AdRIC BEGA</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/login")}
              className="gap-1.5"
            >
              <ArrowLeft size={14} /> Back to Login
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Avatar Selector */}
            <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl">
              <div className="relative w-16 h-16 rounded-full border-2 border-[#005A36] overflow-hidden flex-shrink-0 shadow-sm">
                <img src={avatar} alt="Avatar preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                  title="Upload avatar"
                >
                  <Camera size={16} />
                </button>
              </div>
              <div className="flex-1 space-y-1.5 text-center sm:text-left">
                <Label className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">Profile Picture Avatar</Label>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  {AVATAR_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatar(p)}
                      className={`w-7 h-7 rounded-full overflow-hidden border cursor-pointer transition-all ${avatar === p ? "border-[#005A36] ring-2 ring-[#005A36]/30 scale-110" : "border-slate-200 opacity-70 hover:opacity-100"}`}
                    >
                      <img src={p} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-7 h-7 rounded-full bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
                    title="Upload photo"
                  >
                    <Upload size={12} />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </div>
              </div>
            </div>

            {/* Name Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="regFirstName" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1">
                  <User size={12} className="text-[#005A36]" /> First Name
                </Label>
                <Input
                  id="regFirstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Maria Clara"
                  className="h-9 text-xs border-slate-200 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="regLastName" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1">
                  <User size={12} className="text-[#005A36]" /> Last Name
                </Label>
                <Input
                  id="regLastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Santos"
                  className="h-9 text-xs border-slate-200 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                />
              </div>
            </div>

            {/* Email & ID Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="regEmail" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1">
                  <Mail size={12} className="text-[#005A36]" /> DLSU Email Address
                </Label>
                <Input
                  id="regEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@dlsu.edu.ph"
                  className="h-9 text-xs border-slate-200 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="regIdNumber" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1">
                  <CreditCard size={12} className="text-[#005A36]" /> DLSU ID Number
                </Label>
                <Input
                  id="regIdNumber"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="12345678"
                  maxLength={8}
                  className="h-9 text-xs font-mono border-slate-200 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                />
              </div>
            </div>

            {/* User Type. The IT Admin chooses the role when approving. */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">User Classification</Label>
              <Select value={userType} onValueChange={(val) => setUserType(val as UserType)}>
                <SelectTrigger className="h-9 text-xs border-slate-200">
                  <SelectValue placeholder="Select User Type" />
                </SelectTrigger>
                <SelectContent>
                  {USER_TYPES.map((type) => (
                    <SelectItem key={type} value={type} className="text-xs">{USER_TYPE_LABELS[type]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Labs: one or more, or none for Staff. The IT Admin confirms or changes them when approving. */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold tracking-widest text-slate-500 uppercase flex items-center gap-1">
                <Building2 size={12} className="text-[#005A36]" /> Institutional Labs {userType === "STAFF" ? "(optional for Staff)" : "(choose at least one)"}
              </Label>
              <LabMultiSelect labs={labs} value={centerIds} onChange={setCenterIds} idPrefix="register" disabled={loading} />
              {lookupsFailed && <p className="text-[10px] text-red-600">Could not load the labs. Reload the page.</p>}
            </div>

            {/* Password Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="regPassword" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">Security Password</Label>
                <div className="relative">
                  <Input
                    id="regPassword"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`Min. ${MIN_PASSWORD_LENGTH} characters`}
                    className="h-9 text-xs border-slate-200 pr-8 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="regConfirmPassword" className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">Confirm Password</Label>
                <Input
                  id="regConfirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="h-9 text-xs border-slate-200 focus-visible:ring-[#005A36] focus-visible:border-[#005A36]"
                />
              </div>
            </div>

            {error && (
              <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 font-medium flex items-center gap-2">
                <span className="font-semibold">Registration Error:</span> {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2"
            >
              {loading ? "Submitting Registration Request..." : "Submit Registration Request for Approval"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}