/**
 * Sign-up screen: a new person asks for an account, which the IT Admin approves or rejects.
 * Layer: page. Called by app/routes.tsx at /register.
 * Calls: api/auth.api.ts requestRegistrationRaw(), api/client.ts readResult(), features/lookups/useLookups.ts (the labs),
 * features/labs/LabMultiSelect.tsx.
 * Used by: new users (account request), the IT Admin's approval.
 */
import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Shield,
  Upload,
  User,
} from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import { Alert, AlertDescription } from "@web/components/ui/alert";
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
        <div className="w-full max-w-lg bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 text-center flex flex-col gap-5">
            <div className="size-12 rounded-xl bg-success-subtle border border-success/20 text-success mx-auto flex items-center justify-center">
              <CheckCircle className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-xl font-semibold text-foreground">Sign-up sent</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Your account request for <span className="font-semibold text-primary">{email.trim().toLowerCase()}</span> has been received.
              </p>
            </div>

            <div className="bg-muted/50 border border-border rounded-lg p-4 text-left text-xs flex flex-col gap-2 text-foreground">
              <div className="flex justify-between gap-4 border-b border-border pb-2">
                <span className="text-muted-foreground">Applicant</span>
                <span className="font-semibold">{firstName} {lastName}</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-border pb-2">
                <span className="text-muted-foreground">ID number</span>
                <span className="font-mono tabular-nums font-semibold">{idNumber}</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-border pb-2">
                <span className="text-muted-foreground">User type</span>
                <span className="font-semibold text-primary">{USER_TYPE_LABELS[userType]}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Requested labs</span>
                <span className="font-semibold text-right">{chosenLabCodes || "None. The IT Admin assigns them."}</span>
              </div>
            </div>

            <Alert variant="warning" role="status" className="text-left">
              <Shield className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <AlertDescription className="text-xs leading-relaxed">{successMessage}</AlertDescription>
            </Alert>

            <Button onClick={() => navigate("/login")} className="w-full h-10">
              Return to sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 py-8">
      <div className="w-full max-w-xl bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-6 sm:p-8 flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-card border border-border flex items-center justify-center overflow-hidden p-1">
                <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
              </div>
              <div className="flex flex-col">
                <h1 className="text-lg font-semibold text-foreground leading-tight">Account registration</h1>
                <p className="text-xs text-muted-foreground">DLSU CCS AdRIC BEGA</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/login")}
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Back to sign in
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Avatar Selector */}
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-muted/40 border border-border rounded-xl">
              <div className="relative size-16 rounded-full border-2 border-primary overflow-hidden shrink-0 shadow-sm">
                <img src={avatar} alt="Avatar preview" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="absolute inset-0 bg-foreground/50 text-primary-foreground flex items-center justify-center opacity-0 hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 cursor-pointer"
                  title="Upload photo"
                >
                  <Camera className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 flex flex-col gap-2 text-center sm:text-left">
                <span className="text-xs font-medium text-foreground">Profile picture</span>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  {AVATAR_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatar(p)}
                      aria-label={`Select preset avatar ${idx + 1}`}
                      aria-pressed={avatar === p}
                      className={`size-9 rounded-full overflow-hidden border-2 cursor-pointer transition-opacity duration-150 ${avatar === p ? "border-primary ring-2 ring-primary/30 opacity-100" : "border-border opacity-75 hover:opacity-100"}`}
                    >
                      <img src={p} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload custom photo"
                    className="size-9 rounded-full bg-card border border-dashed border-input flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-150 cursor-pointer"
                    title="Upload photo"
                  >
                    <Upload className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </div>
              </div>
            </div>

            {/* Name Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="regFirstName" className="text-xs font-medium text-foreground">
                  <User className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  First name
                </Label>
                <Input
                  id="regFirstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Maria Clara"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="regLastName" className="text-xs font-medium text-foreground">
                  <User className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Last name
                </Label>
                <Input
                  id="regLastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Santos"
                />
              </div>
            </div>

            {/* Email & ID Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="regEmail" className="text-xs font-medium text-foreground">
                  <Mail className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  DLSU email address
                </Label>
                <Input
                  id="regEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@dlsu.edu.ph"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="regIdNumber" className="text-xs font-medium text-foreground">
                  <CreditCard className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  DLSU ID number
                </Label>
                <Input
                  id="regIdNumber"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="8-digit ID number"
                  maxLength={8}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            {/* User Type. The IT Admin chooses the role when approving. */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="regUserType" className="text-xs font-medium text-foreground">
                User classification
              </Label>
              <Select value={userType} onValueChange={(val) => setUserType(val as UserType)}>
                <SelectTrigger id="regUserType">
                  <SelectValue placeholder="Select user type" />
                </SelectTrigger>
                <SelectContent>
                  {USER_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>{USER_TYPE_LABELS[type]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Labs: one or more, or none for Staff. The IT Admin confirms or changes them when approving. */}
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-medium text-foreground">
                <Building2 className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                Institutional labs {userType === "STAFF" ? "(optional for Staff)" : "(choose at least one)"}
              </Label>
              <LabMultiSelect labs={labs} value={centerIds} onChange={setCenterIds} idPrefix="register" disabled={loading} />
              {lookupsFailed && (
                <p role="alert" className="text-xs text-destructive">
                  Could not load the labs. Reload the page.
                </p>
              )}
            </div>

            {/* Password Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="regPassword" className="text-xs font-medium text-foreground">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="regPassword"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 cursor-pointer"
                  >
                    {showPassword
                      ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      : <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="regConfirmPassword" className="text-xs font-medium text-foreground">
                  Confirm password
                </Label>
                <Input
                  id="regConfirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  <span>Submitting registration request...</span>
                </>
              ) : (
                <span>Submit registration request</span>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}