import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Flag, Plus, Send, Shield, Users } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { BlockedUser, CommunityGroup, CommunityPost } from '../../types/eduverse';

export function CommunityModule() {
  const { user, profile } = useAuth();
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<CommunityGroup | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);

  const [groupName, setGroupName] = useState('');
  const [groupSubject, setGroupSubject] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupGoal, setGroupGoal] = useState('');

  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postType, setPostType] = useState<CommunityPost['postType']>('discussion');
  const [lastPostTime, setLastPostTime] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadGroupsAndBlocks = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [gSnap, bSnap] = await Promise.all([
        getDocs(query(collection(db, 'communityGroups'), limit(35))),
        getDocs(query(collection(db, 'blockedUsers'), where('ownerId', '==', user.uid), limit(50))),
      ]);
      const gList = gSnap.docs.map((d) => d.data() as CommunityGroup);
      setGroups(gList);
      setBlocked(bSnap.docs.map((d) => d.data() as BlockedUser));
      if (gList.length > 0 && !selectedGroup) {
        setSelectedGroup(gList[0]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'communityGroups');
    }
  }, [user, selectedGroup]);

  useEffect(() => {
    loadGroupsAndBlocks();
  }, [loadGroupsAndBlocks]);

  // Live listener for posts in the selected study group
  useEffect(() => {
    if (!user?.emailVerified || !selectedGroup) {
      setPosts([]);
      return;
    }
    const groupId = selectedGroup.id;
    const q = query(collection(db, 'communityGroups', groupId, 'posts'), orderBy('createdAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPosts(snap.docs.map((d) => d.data() as CommunityPost));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `communityGroups/${groupId}/posts`);
      },
    );
    return unsub;
  }, [user, selectedGroup]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !groupName.trim() || !groupSubject.trim() || !groupDesc.trim()) return;
    setError('');
    const id = makeSafeId('grp');
    const newGroup: CommunityGroup = {
      id,
      creatorId: user.uid,
      creatorName: (profile?.displayName || 'Student').slice(0, 80),
      name: groupName.trim().slice(0, 120),
      subject: groupSubject.trim().slice(0, 80),
      description: groupDesc.trim().slice(0, 600),
      goal: groupGoal.trim().slice(0, 300),
      memberCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'communityGroups', id), newGroup);
      setGroups((prev) => [newGroup, ...prev]);
      setSelectedGroup(newGroup);
      setGroupName('');
      setGroupSubject('');
      setGroupDesc('');
      setGroupGoal('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communityGroups/${id}`);
    }
  };

  const handleJoinGroup = async (grp: CommunityGroup) => {
    try {
      const nextCount = (grp.memberCount || 1) + 1;
      await updateDoc(doc(db, 'communityGroups', grp.id), {
        memberCount: nextCount,
        updatedAt: serverTimestamp(),
      });
      setGroups((prev) => prev.map((g) => (g.id === grp.id ? { ...g, memberCount: nextCount } : g)));
      if (selectedGroup?.id === grp.id) setSelectedGroup({ ...grp, memberCount: nextCount });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityGroups/${grp.id}`);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedGroup || !postTitle.trim() || !postContent.trim()) return;
    // Anti-spam cooldown (8 seconds)
    if (Date.now() - lastPostTime < 8000) {
      setError('Please wait a few seconds before posting again.');
      return;
    }
    setError('');
    const postId = makeSafeId('post');
    const newPost: CommunityPost = {
      id: postId,
      groupId: selectedGroup.id,
      authorId: user.uid,
      authorName: (profile?.displayName || 'Student').slice(0, 80),
      title: postTitle.trim().slice(0, 160),
      content: postContent.trim().slice(0, 4000),
      postType,
      reportedCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'communityGroups', selectedGroup.id, 'posts', postId), newPost);
      setLastPostTime(Date.now());
      setPostTitle('');
      setPostContent('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communityGroups/${selectedGroup.id}/posts/${postId}`);
    }
  };

  const handleReportPost = async (post: CommunityPost) => {
    if (!user) return;
    const reason = window.prompt('Why are you reporting this post? (Spam, harassment, academic misconduct, unsafe content)');
    if (!reason || reason.trim().length < 3) return;
    const reportId = makeSafeId('rep');
    try {
      await setDoc(doc(db, 'communityReports', reportId), {
        id: reportId,
        reporterId: user.uid,
        targetType: 'post',
        targetId: post.id,
        groupId: post.groupId,
        reason: reason.trim().slice(0, 500),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNotice('Report submitted to platform moderators.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communityReports/${reportId}`);
    }
  };

  const handleBlockAuthor = async (authorId: string, authorName: string) => {
    if (!user || authorId === user.uid) return;
    const blockId = makeSafeId('blk');
    const record: BlockedUser = {
      id: blockId,
      ownerId: user.uid,
      blockedUserId: authorId,
      blockedUserName: authorName.slice(0, 80),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'blockedUsers', blockId), record);
      setBlocked((prev) => [...prev, record]);
      setNotice(`Blocked posts from ${authorName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `blockedUsers/${blockId}`);
    }
  };

  const unblock = async (blockId: string) => {
    try {
      await deleteDoc(doc(db, 'blockedUsers', blockId));
      setBlocked((prev) => prev.filter((b) => b.id !== blockId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `blockedUsers/${blockId}`);
    }
  };

  const blockedIds = new Set(blocked.map((b) => b.blockedUserId));
  const visiblePosts = posts.filter((p) => !blockedIds.has(p.authorId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Study Community</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Subject-based collaborative rooms, shared notes, and peer learning. Personal contact details remain hidden by default.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Shield className="w-4 h-4 text-emerald-500" />
          Moderated & Anti-Spam Protected
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Create & List Study Groups */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleCreateGroup}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2.5"
          >
            <h2 className="font-display text-sm font-semibold text-slate-950 dark:text-white">Create Study Room</h2>
            <input
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (e.g., Linear Algebra Cohort)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              value={groupSubject}
              onChange={(e) => setGroupSubject(e.target.value)}
              placeholder="Subject"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Short description"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={groupGoal}
              onChange={(e) => setGroupGoal(e.target.value)}
              placeholder="Weekly group goal (optional)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Study Group
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-950 dark:text-white">Study Groups</h2>
            {groups.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No study groups yet. Create the first subject room above.
              </p>
            ) : (
              groups.map((g) => (
                <div
                  key={g.id}
                  onClick={() => setSelectedGroup(g)}
                  className={`rounded-lg border p-3 cursor-pointer ${
                    selectedGroup?.id === g.id
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{g.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {g.subject} · {g.memberCount} members
                  </p>
                </div>
              ))
            )}
          </div>

          {blocked.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Blocked Users</p>
              {blocked.map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs">
                  <span>{b.blockedUserName}</span>
                  <button
                    type="button"
                    onClick={() => unblock(b.id)}
                    className="text-indigo-500 hover:underline cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Active Study Room */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-5">
          {!selectedGroup ? (
            <div className="py-20 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Users className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm">Select or create a study group to share notes and collaborate respectfully.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                    {selectedGroup.subject} · Hosted by {selectedGroup.creatorName}
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                    {selectedGroup.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{selectedGroup.description}</p>
                  {selectedGroup.goal && (
                    <p className="text-xs text-amber-600 dark:text-amber-300 mt-1">Goal: {selectedGroup.goal}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleJoinGroup(selectedGroup)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Join Room ({selectedGroup.memberCount})
                </button>
              </div>

              <form onSubmit={handleCreatePost} className="space-y-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Topic title or shared note heading"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    value={postType}
                    onChange={(e) => setPostType(e.target.value as CommunityPost['postType'])}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs text-slate-900 dark:text-white"
                  >
                    <option value="discussion">Discussion Thread</option>
                    <option value="shared_note">Shared Study Note</option>
                    <option value="session">Study Session Invite</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={3}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Share study insights, questions, or resource summaries (keep personal contact details private)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs text-slate-900 dark:text-white"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Post to Room
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {visiblePosts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                    No discussion threads yet in this room.
                  </p>
                ) : (
                  visiblePosts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {p.authorName} · {p.postType.replace('_', ' ')}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">{p.title}</h3>
                        </div>
                        {p.authorId !== user?.uid && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleReportPost(p)}
                              title="Report post"
                              className="p-1 text-slate-400 hover:text-amber-500 cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBlockAuthor(p.authorId, p.authorName)}
                              title="Block user"
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {p.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
