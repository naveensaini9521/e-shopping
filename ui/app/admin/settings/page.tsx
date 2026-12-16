// ui/app/admin/settings/page.tsx
"use client";

import { useEffect, useState } from "react";
import {
  User,
  Mail,
  Lock,
  Shield,
  Bell,
  Globe,
  Database,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";

type Tab = "profile" | "security" | "notifications" | "platform" | "danger";

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<Tab>("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile
  const [profile, setProfile] = useState({ firstName: "", lastName: "", email: "", username: "" });

  // Security
  const [password, setPassword] = useState({ new: "", confirm: "" });

  // Notifications
  const [notifPrefs, setNotifPrefs] = useState({
    orderEmails: true,
    lowStockAlerts: true,
    weeklyReports: false,
    loginAlerts: true,
  });

  // Platform
  const [platform, setPlatform] = useState({
    siteName: "ShopEase",
    currency: "USD",
    supportEmail: "support@shopping-mart.local",
    maintenanceMode: false,
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await fetch("/api/admin/settings");
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setProfile({
          firstName: data.firstName || "",
          lastName: data.lastName || "",
          email: data.email || "",
          username: data.username || "",
        });
      } catch (e: any) {
        toast.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    // Load local prefs
    const savedNotif = localStorage.getItem("admin_notif_prefs");
    if (savedNotif) setNotifPrefs(JSON.parse(savedNotif));

    const savedPlatform = localStorage.getItem("platform_settings");
    if (savedPlatform) setPlatform(JSON.parse(savedPlatform));

    loadProfile();
  }, []);

  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success("Profile updated");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!password.new || password.new !== password.confirm) {
      return toast.error("Passwords do not match");
    }
    if (password.new.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password.new }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success("Password changed");
      setPassword({ new: "", confirm: "" });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveNotifications = () => {
    localStorage.setItem("admin_notif_prefs", JSON.stringify(notifPrefs));
    toast.success("Notification preferences saved");
  };

  const savePlatform = () => {
    localStorage.setItem("platform_settings", JSON.stringify(platform));
    toast.success("Platform settings saved");
  };

  const deleteAccount = async () => {
    if (!confirm("WARNING: This will permanently delete your admin account. Continue?")) return;
    if (!confirm("Are you absolutely sure? This cannot be undone.")) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success("Account deleted. Logging out...");
      setTimeout(() => (window.location.href = "/api/auth/signout"), 1500);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "profile", label: "Profile", icon: User },
    { id: "security", label: "Security", icon: Lock },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "platform", label: "Platform", icon: Globe },
    { id: "danger", label: "Danger Zone", icon: Trash2 },
  ];

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold dark:text-white mb-8">Admin Settings</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Sidebar */}
        <aside className="md:col-span-1">
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-2 sticky top-24">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Content */}
        <main className="md:col-span-3 space-y-6">
          {/* PROFILE */}
          {tab === "profile" && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
              <h2 className="text-xl font-bold mb-4 dark:text-white flex items-center gap-2">
                <User className="w-5 h-5 text-indigo-600" /> Profile Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">First Name</label>
                  <input
                    value={profile.firstName}
                    onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Last Name</label>
                  <input
                    value={profile.lastName}
                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className="w-full pl-10 rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Username</label>
                  <input
                    value={profile.username}
                    disabled
                    className="w-full rounded-lg border p-3 bg-gray-100 dark:bg-gray-700 text-gray-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Username cannot be changed</p>
                </div>
              </div>

              <button
                onClick={saveProfile}
                disabled={saving}
                className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Profile
              </button>
            </div>
          )}

          {/* SECURITY */}
          {tab === "security" && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
              <h2 className="text-xl font-bold mb-4 dark:text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-indigo-600" /> Change Password
              </h2>

              <div className="space-y-4 max-w-md">
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">New Password</label>
                  <input
                    type="password"
                    value={password.new}
                    onChange={(e) => setPassword({ ...password, new: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Confirm Password</label>
                  <input
                    type="password"
                    value={password.confirm}
                    onChange={(e) => setPassword({ ...password, confirm: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>

              <button
                onClick={changePassword}
                disabled={saving}
                className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                Update Password
              </button>

              <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700">
                <h3 className="font-semibold mb-2 dark:text-white">Active Sessions</h3>
                <p className="text-sm text-gray-500">
                  Your admin session is active on this device. Sessions are managed by Keycloak.
                </p>
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === "notifications" && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
              <h2 className="text-xl font-bold mb-4 dark:text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-600" /> Notification Preferences
              </h2>

              <div className="space-y-3">
                {Object.entries({
                  orderEmails: "Email me on new orders",
                  lowStockAlerts: "Low stock alerts",
                  weeklyReports: "Weekly sales report",
                  loginAlerts: "New login alerts",
                }).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl cursor-pointer"
                  >
                    <span className="text-sm dark:text-gray-200">{label}</span>
                    <input
                      type="checkbox"
                      checked={(notifPrefs as any)[key]}
                      onChange={(e) =>
                        setNotifPrefs({ ...notifPrefs, [key]: e.target.checked })
                      }
                      className="w-5 h-5 accent-indigo-600"
                    />
                  </label>
                ))}
              </div>

              <button
                onClick={saveNotifications}
                className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700"
              >
                <Save className="w-4 h-4" /> Save Preferences
              </button>
            </div>
          )}

          {/* PLATFORM */}
          {tab === "platform" && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6">
              <h2 className="text-xl font-bold mb-4 dark:text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-600" /> Platform Settings
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Site Name</label>
                  <input
                    value={platform.siteName}
                    onChange={(e) => setPlatform({ ...platform, siteName: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Currency</label>
                  <select
                    value={platform.currency}
                    onChange={(e) => setPlatform({ ...platform, currency: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Support Email</label>
                  <input
                    value={platform.supportEmail}
                    onChange={(e) => setPlatform({ ...platform, supportEmail: e.target.value })}
                    className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl cursor-pointer">
                    <span className="text-sm font-medium dark:text-gray-200">
                      Maintenance Mode (disable storefront)
                    </span>
                    <input
                      type="checkbox"
                      checked={platform.maintenanceMode}
                      onChange={(e) =>
                        setPlatform({ ...platform, maintenanceMode: e.target.checked })
                      }
                      className="w-5 h-5 accent-indigo-600"
                    />
                  </label>
                </div>
              </div>

              <button
                onClick={savePlatform}
                className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700"
              >
                <Save className="w-4 h-4" /> Save Platform Settings
              </button>
            </div>
          )}

          {/* DANGER ZONE */}
          {tab === "danger" && (
            <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-200 dark:border-red-800 p-6">
              <h2 className="text-xl font-bold mb-4 text-red-600 dark:text-red-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5" /> Danger Zone
              </h2>
              <p className="text-sm text-red-700 dark:text-red-300 mb-4">
                Deleting your admin account is permanent. You will lose access to the platform immediately.
              </p>
              <button
                onClick={deleteAccount}
                disabled={saving}
                className="flex items-center gap-2 bg-red-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete My Admin Account
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}