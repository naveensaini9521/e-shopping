// ui/app/admin/users/page.tsx
"use client";

import { useEffect, useState } from "react";
import { UserCircle, Loader2, Trash2, Plus } from "lucide-react";
import toast from "react-hot-toast";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch { toast.error("Failed to load users"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const assignRole = async (userId: string, role: string) => {
    await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, roleName: role, action: "assign" }),
    });
    toast.success("Role assigned");
    load();
  };

  const removeRole = async (userId: string, role: string) => {
    await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, roleName: role, action: "remove" }),
    });
    toast.success("Role removed");
    load();
  };

  const deleteUser = async (userId: string) => {
    if (!confirm("Delete this user?")) return;
    await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    toast.success("User deleted");
    load();
  };

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold dark:text-white mb-8">User Management</h1>
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">User</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Email</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Roles</th>
              <th className="px-6 py-4 text-right text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-6 py-4 flex items-center gap-3">
                  <UserCircle className="w-8 h-8 text-gray-400" />
                  <span className="font-medium dark:text-white">{u.firstName} {u.lastName}</span>
                </td>
                <td className="px-6 py-4 text-sm dark:text-gray-300">{u.email}</td>
                <td className="px-6 py-4 flex flex-wrap gap-1">
                  {["admin", "retailer", "user"].map((r) => {
                    const has = (u.roles || []).includes(r);
                    return (
                      <button
                        key={r}
                        onClick={() => has ? removeRole(u.id, r) : assignRole(u.id, r)}
                        className={`px-2 py-1 text-xs rounded-full font-bold ${
                          has ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => deleteUser(u.id)} className="text-red-500 hover:text-red-700 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}