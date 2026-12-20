import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { CommunityReport, UserPlan, UserProfile } from '../../types/eduverse';

export function AdminModule() {
  const { isAdminUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAdminData = useCallback(async () => {
    if (!isAdminUser) return;
    setLoading(true);
    try {
      const [uSnap, rSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'communityReports'), limit(50))),
      ]);
      setUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setReports(rSnap.docs.map((d) => d.data() as CommunityReport));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin');
    } finally {
      setLoading(false);
    }
  }, [isAdminUser]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isAdminUser) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-600 dark:text-rose-300 flex items-center gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0" />
        Administrative access is restricted to verified platform administrators.
      </div>
    );
  }

  const updateUserPlan = async (uid: string, plan: UserPlan) => {
    try {
      await updateDoc(doc(db, 'users', uid), { plan, updatedAt: serverTimestamp() });
      setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, plan } : u)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const resolveReport = async (rep: CommunityReport, status: CommunityReport['status'], deleteTarget = false) => {
    try {
      if (deleteTarget && rep.targetType === 'post' && rep.groupId) {
        await deleteDoc(doc(db, 'communityGroups', rep.groupId, 'posts', rep.targetId)).catch(() => {});
      }
      if (deleteTarget && rep.targetType === 'group') {
        await deleteDoc(doc(db, 'communityGroups', rep.targetId)).catch(() => {});
      }
      await updateDoc(doc(db, 'communityReports', rep.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status } : r)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityReports/${rep.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Administration & Safety Moderation
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage student subscription grants, review community safety reports, and govern platform integrity.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="w-4 h-4" /> Role-Protected Console
        </span>
      </div>

      {/* Community Reports */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
          Community Moderation Queue ({reports.filter((r) => r.status === 'open').length} open)
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No community reports submitted.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {reports.map((r) => (
              <div key={r.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {r.targetType.toUpperCase()} · {r.reason}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Target: {r.targetId} · Status: {r.status}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => resolveReport(r, 'dismissed', false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveReport(r, 'removed', true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove Content
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User & Subscription Grants */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
          Student Accounts & Sponsored Plan Management ({users.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Level / Field</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 font-medium">Subscription Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{u.displayName}</td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">
                    {u.educationLevel || '—'} {u.fieldOfStudy ? `· ${u.fieldOfStudy}` : ''}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{u.role}</td>
                  <td className="py-2.5">
                    <select
                      value={u.plan}
                      onChange={(e) => updateUserPlan(u.uid, e.target.value as UserPlan)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro (Sponsored / Active)</option>
                      <option value="institution">Institution</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
