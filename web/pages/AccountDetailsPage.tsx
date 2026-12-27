/**
 * Account screen: the signed-in user's name, lab, and profile picture, with a form to change them, and a card to
 * change their own password.
 * Layer: page. Called by app/routes.tsx at /<role>/account, for every role.
 * Calls: api/auth.api.ts getMe(), state/session.tsx updateProfile(). Support tickets have their own page
 * (pages/shared/SupportTicketsPage.tsx).
 * Used by: every role.
 */
import { useState, useRef, useEffect } from "react";
import { useSession, sessionRoleLabel } from "@web/state/session";
import * as authApi from "@web/api/auth.api";
import { compressImage, PROFILE_PHOTO_MAX_SIDE, PHOTO_UNREADABLE_MESSAGE } from "@web/features/images/compressImage";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { Label } from "@web/components/ui/label";
import { Input } from "@web/components/ui/input";
import { Button } from "@web/components/ui/button";
import { AlertCircle, Camera, Check, ChevronLeft, Eye, EyeOff, Lock, Shield, Upload, User } from "lucide-react";
import { useNavigate } from "react-router";

const AVATAR_PRESETS = [
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&h=150",
];

// TODO(M-17): an uploaded picture is sent and stored as a base64 text string. Phase 3.
/** The person's labs as text, for example "CAR, CITe4D", or "No lab" when they belong to none. */
function labsText(labs: { code: string }[] | undefined): string {
  return labs && labs.length > 0 ? labs.map(l => l.code).join(", ") : "No lab";
}

/**
 * Loads the user's record through authApi.getMe() and saves changes through updateProfile().
 * Choosing a preset picture or uploading one saves at once; the name saves with the form. The lab is shown, read-only,
 * and never sent (issue #73).
 * Takes no props.
 */
export function AccountDetailsPage() {
  const { currentUser, role, updateProfile } = useSession();
  // The Director, Staff, and the IT Admin usually belong to no lab, so their page has no Lab line.
  const showsLab = role !== "AdRICDirector" && role !== "Staff" && role !== "ITAdmin";
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState(currentUser?.firstName || "");
  const [lastName, setLastName] = useState(currentUser?.lastName || "");
  const [avatar, setAvatar] = useState(currentUser?.profilePicture || AVATAR_PRESETS[0]);
  const [dbUser, setDbUser] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Password-change card state.
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // Loads the full account record from the server so fields reflect the latest saved state.
  useEffect(() => {
    if (!currentUser) return;
    authApi.getMe()
      .then(data => {
        if (data.success && data.user) {
          setDbUser(data.user);
          setFirstName(data.user.firstName);
          setLastName(data.user.lastName);
          const img = data.user.userImg || data.user.profilePicture || data.user.avatarUrl;
          if (img) {
            setAvatar(img);
          }
        }
      })
      .catch(() => { });
  }, [currentUser]);

  // Sync form fields when currentUser loads
  useEffect(() => {
    if (currentUser) {
      if (!firstName) setFirstName(currentUser.firstName);
      if (!lastName) setLastName(currentUser.lastName);
      const img = currentUser.profilePicture || (currentUser as any).userImg || (currentUser as any).avatarUrl;
      if (img) {
        setAvatar(img);
      }
    }
  }, [currentUser]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setPhotoError(null);
    let uploadedImg: string;
    try {
      uploadedImg = await compressImage(file, PROFILE_PHOTO_MAX_SIDE);
    } catch {
      setPhotoError(PHOTO_UNREADABLE_MESSAGE);
      input.value = "";
      return;
    }
    setAvatar(uploadedImg);
    try {
      await updateProfile(firstName || currentUser?.firstName || "", lastName || currentUser?.lastName || "", uploadedImg);
    } catch (err) {
      console.error("Failed to save uploaded picture", err);
    }
  };

  const handlePresetSelect = async (presetUrl: string) => {
    setAvatar(presetUrl);
    try {
      await updateProfile(firstName || currentUser?.firstName || "", lastName || currentUser?.lastName || "", presetUrl);
    } catch (err) {
      console.error("Failed to save preset picture", err);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    setSaving(true);
    setSuccess(false);

    try {
      await updateProfile(firstName.trim(), lastName.trim(), avatar);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update profile", err);
    } finally {
      setSaving(false);
    }
  };

  const getRoleLabel = () => (role ? sessionRoleLabel(role, currentUser?.staffUnit) : "User");

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw || newPw.length < 8 || newPw !== confirmPw) return;
    setPwSaving(true);
    setPwSuccess(false);
    setPwError(null);
    try {
      const data = await authApi.changeOwnPassword(currentPw, newPw);
      if (!data.success) {
        setPwError(data.error ?? "Could not change your password. Try again.");
        return;
      }
      setPwSuccess(true);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setTimeout(() => setPwSuccess(false), 4000);
    } catch {
      setPwError("Can't reach the server right now. Try again in a moment.");
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="text-primary hover:bg-secondary"
        >
          <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-foreground leading-none">Account settings</h1>
          <p className="text-xs text-muted-foreground">Your profile and sign-in details.</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <User className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
              Profile details
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {/* Avatar management */}
            <div className="flex flex-col sm:flex-row gap-5 items-center pb-5 border-b border-border">
              <div className="relative size-20 rounded-full border-2 border-primary overflow-hidden shrink-0 shadow-sm">
                <img src={avatar} alt="Profile preview" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="absolute inset-0 bg-foreground/50 text-primary-foreground flex items-center justify-center opacity-0 hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 cursor-pointer"
                  title="Upload profile picture"
                >
                  <Camera className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 flex flex-col gap-2">
                <p className="text-xs font-medium text-foreground">Profile picture</p>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePresetSelect(p)}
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
                    className="size-9 rounded-full bg-muted/50 border border-dashed border-input flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-150 cursor-pointer"
                    title="Upload custom image"
                  >
                    <Upload className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <p className="text-xs text-muted-foreground">Select from presets or upload a custom profile photo.</p>
                {photoError && <p role="alert" className="text-xs font-medium text-destructive">{photoError}</p>}
              </div>
            </div>

            {/* Editing fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="firstName" className="text-xs font-medium text-foreground">First name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Juan"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="lastName" className="text-xs font-medium text-foreground">Last name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Dela Cruz"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="account-email" className="text-xs font-medium text-muted-foreground">Email address (read-only)</Label>
              <Input
                id="account-email"
                value={dbUser?.email || currentUser?.email || "-"}
                disabled
                className="bg-muted text-muted-foreground"
              />
            </div>
          </CardContent>
        </Card>

        {success && (
          <Alert variant="success" role="status">
            <Check className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <AlertDescription className="text-xs">Profile saved.</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(-1)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving || !firstName.trim() || !lastName.trim()}
          >
            {saving ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </form>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Lock className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
            Change password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cp-current" className="text-xs font-medium text-foreground">Current password</Label>
              <div className="relative">
                <Input
                  id="cp-current"
                  type={showCurrent ? "text" : "password"}
                  value={currentPw}
                  onChange={e => setCurrentPw(e.target.value)}
                  placeholder="Your current password"
                  className="pr-10"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(v => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 cursor-pointer"
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                >
                  {showCurrent
                    ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    : <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cp-new" className="text-xs font-medium text-foreground">New password</Label>
              <div className="relative">
                <Input
                  id="cp-new"
                  type={showNew ? "text" : "password"}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="At least 8 characters"
                  className="pr-10"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(v => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 cursor-pointer"
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                >
                  {showNew
                    ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    : <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">At least 8 characters.</p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="cp-confirm" className="text-xs font-medium text-foreground">Confirm new password</Label>
              <div className="relative">
                <Input
                  id="cp-confirm"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPw}
                  onChange={e => setConfirmPw(e.target.value)}
                  placeholder="Repeat the new password"
                  className="pr-10"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 cursor-pointer"
                  aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirm
                    ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    : <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {pwError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <AlertDescription className="text-xs">{pwError}</AlertDescription>
              </Alert>
            )}
            {pwSuccess && (
              <Alert variant="success" role="status">
                <Check className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <AlertDescription className="text-xs">Password changed.</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={pwSaving || !currentPw || newPw.length < 8 || newPw !== confirmPw}
              >
                {pwSaving ? "Updating..." : "Update password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Locked Administrative settings */}
      <Card className="bg-muted/30">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Shield className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            Role and laboratory assignment
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-role" className="text-xs font-medium text-muted-foreground">Role</Label>
              <div className="relative">
                <Input
                  id="account-role"
                  value={getRoleLabel()}
                  disabled
                  className="bg-muted text-muted-foreground pr-9"
                />
                <Lock className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="account-id-number" className="text-xs font-medium text-muted-foreground">ID number</Label>
              <div className="relative">
                <Input
                  id="account-id-number"
                  value={dbUser?.idNumber || currentUser?.idNumber || "-"}
                  disabled
                  className="bg-muted text-muted-foreground font-mono tabular-nums pr-9"
                />
                <Lock className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              </div>
            </div>

            {showsLab && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="account-lab" className="text-xs font-medium text-muted-foreground">Lab</Label>
                <div className="relative">
                  <Input
                    id="account-lab"
                    value={labsText(dbUser?.labs ?? currentUser?.labs)}
                    disabled
                    className="bg-muted text-muted-foreground pr-9"
                  />
                  <Lock className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                </div>
              </div>
            )}
          </div>

          <Alert variant="default" role="note">
            <Shield className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            <AlertDescription className="text-xs text-muted-foreground leading-relaxed">
              You cannot change your role, user type, ID number{showsLab ? ", or lab" : ""} here. Ask the IT Admin if one of them is wrong.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}