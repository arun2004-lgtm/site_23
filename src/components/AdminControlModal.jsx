import React, { useState } from 'react';
import { 
  X, Users, CloudUpload, Settings, 
  Search, Edit3, Trash2, UserPlus, CheckCircle2, 
  AlertCircle, Crown, Upload, Crop,
  UploadCloud, Lock, ShieldCheck, Scissors
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatBirthday } from '../utils/birthdayUtils';
import { getDefaultAvatar } from '../data/batchData';
import { formatGoogleDriveImageUrl, processImageFile } from '../utils/imageUtils';
import ImageCropModal from './ImageCropModal';
import BirthdayTemplateStudioModal from './BirthdayTemplateStudioModal';

export default function AdminControlModal({ isOpen, onClose, initialMemberToEdit = null }) {
  const { 
    currentUser, 
    isAdmin, 
    batchmates, 
    updateMemberAsAdmin, 
    setMemberUploadPermission,
    batchSetUploadPermissions,
    addNewMemberAsAdmin, 
    deleteMemberAsAdmin,
    resetBatchRosterToDefaults
  } = useAuth();

  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'permissions' | 'cloud' | 'system'
  const [searchQuery, setSearchQuery] = useState('');
  
  // Permissions tab filter & search
  const [permissionFilter, setPermissionFilter] = useState('all'); // 'all' | 'allowed' | 'restricted'
  const [permissionSearch, setPermissionSearch] = useState('');

  // Member edit state
  const [editingMember, setEditingMember] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    nickname: '',
    birthday: '',
    photo: '',
    role: '',
    department: '',
    quote: '',
    universityEmail: '',
    personalEmail: '',
    instagram: '',
    linkedin: '',
    phone: '',
    canUploadPhotos: false
  });

  // New member add state
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [newMemberData, setNewMemberData] = useState({
    name: '',
    regNo: '',
    nickname: '',
    birthday: '',
    role: 'Batchmate',
    department: 'Faculty of Engineering, University of Peradeniya',
    quote: '',
    universityEmail: '',
    personalEmail: '',
    canUploadPhotos: false
  });

  // Cloud uploader state
  const [gasUrl, setGasUrl] = useState(() => 
    localStorage.getItem('site23_gas_upload_url') || import.meta.env.VITE_GOOGLE_DRIVE_UPLOAD_URL || ''
  );
  const [testResult, setTestResult] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  const [actionSuccess, setActionSuccess] = useState('');
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [posterStudioMember, setPosterStudioMember] = useState(null);

  const handleAdminPhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFile(file, null, 1200);
      if (dataUrl) {
        setCropImageSrc(dataUrl);
        setIsCropOpen(true);
      }
    } catch (err) {
      console.error('Failed to process image:', err);
    } finally {
      e.target.value = '';
    }
  };

  const [prevInitialMember, setPrevInitialMember] = useState(initialMemberToEdit);

  if (initialMemberToEdit !== prevInitialMember) {
    setPrevInitialMember(initialMemberToEdit);
    if (initialMemberToEdit) {
      setActiveTab('members');
      setEditingMember(initialMemberToEdit);
      setEditFormData({
        name: initialMemberToEdit.name || '',
        nickname: initialMemberToEdit.nickname || '',
        birthday: initialMemberToEdit.birthday || '',
        photo: initialMemberToEdit.photo || '',
        role: initialMemberToEdit.role || '',
        department: initialMemberToEdit.department || '',
        quote: initialMemberToEdit.quote || '',
        universityEmail: initialMemberToEdit.universityEmail || '',
        personalEmail: initialMemberToEdit.personalEmail || '',
        instagram: initialMemberToEdit.social?.instagram || '',
        linkedin: initialMemberToEdit.social?.linkedin || '',
        phone: initialMemberToEdit.social?.phone || '',
        canUploadPhotos: initialMemberToEdit.id === 'e23020' || !!(initialMemberToEdit.canUploadPhotos || initialMemberToEdit.social?.canUploadPhotos)
      });
    }
  }

  if (!isOpen || !isAdmin) return null;

  // Filter batchmates
  const filteredMembers = batchmates.filter(m => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      m.name?.toLowerCase().includes(q) ||
      m.regNo?.toLowerCase().includes(q) ||
      m.nickname?.toLowerCase().includes(q) ||
      m.role?.toLowerCase().includes(q) ||
      m.universityEmail?.toLowerCase().includes(q) ||
      m.personalEmail?.toLowerCase().includes(q)
    );
  });

  // Calculate stats
  const totalCount = batchmates.length;
  const withBirthdaysCount = batchmates.filter(m => m.birthday && m.birthday.trim() !== '').length;
  const pendingCount = batchmates.filter(m => m.detailsPending).length;
  const allowedUploadCount = batchmates.filter(
    m => m.id === 'e23020' || m.canUploadPhotos || m.social?.canUploadPhotos
  ).length;

  // Filter members for Permissions tab
  const filteredPermissionMembers = batchmates.filter(m => {
    const isSuperAdmin = m.id === 'e23020';
    const isAllowed = isSuperAdmin || !!(m.canUploadPhotos || m.social?.canUploadPhotos);
    
    if (permissionFilter === 'allowed' && !isAllowed) return false;
    if (permissionFilter === 'restricted' && isAllowed) return false;

    const q = permissionSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      m.name?.toLowerCase().includes(q) ||
      m.regNo?.toLowerCase().includes(q) ||
      m.nickname?.toLowerCase().includes(q) ||
      m.role?.toLowerCase().includes(q)
    );
  });

  const handleTogglePermission = async (memberId, allowed) => {
    try {
      await setMemberUploadPermission(memberId, allowed);
      const member = batchmates.find(m => m.id === memberId);
      showNotice(
        allowed
          ? `Granted photo upload & Drive access to ${member?.name || memberId}.`
          : `Restricted photo upload access for ${member?.name || memberId}.`
      );
    } catch (err) {
      console.error('Failed to update permission:', err);
      showNotice(err.message || 'Error updating permission.');
    }
  };

  const handleGrantAllUploadPermissions = async () => {
    if (!confirm('Are you sure you want to grant photo upload access to ALL batchmates?')) return;
    try {
      const allIds = batchmates.map(m => m.id);
      await batchSetUploadPermissions(allIds, true);
      showNotice('Granted photo upload & Drive contributor access to all batchmates!');
    } catch (err) {
      showNotice('Failed to update permissions: ' + err.message);
    }
  };

  const handleRevokeAllUploadPermissions = async () => {
    if (!confirm('Are you sure you want to revoke photo upload access from all batchmates (except Super Admin)?')) return;
    try {
      const allIds = batchmates.map(m => m.id);
      await batchSetUploadPermissions(allIds, false);
      showNotice('Revoked upload access for all members except Super Admin (E/23/020).');
    } catch (err) {
      showNotice('Failed to revoke permissions: ' + err.message);
    }
  };

  const startEditMember = (member) => {
    setEditingMember(member);
    setEditFormData({
      name: member.name || '',
      nickname: member.nickname || '',
      birthday: member.birthday || '',
      photo: member.photo || '',
      role: member.role || '',
      department: member.department || '',
      quote: member.quote || '',
      universityEmail: member.universityEmail || '',
      personalEmail: member.personalEmail || '',
      instagram: member.social?.instagram || '',
      linkedin: member.social?.linkedin || '',
      phone: member.social?.phone || '',
      canUploadPhotos: member.id === 'e23020' || !!(member.canUploadPhotos || member.social?.canUploadPhotos)
    });
  };

  const handleSaveMemberEdit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;

    try {
      const isSuperAdmin = editingMember.id === 'e23020';
      const canUpload = isSuperAdmin ? true : !!editFormData.canUploadPhotos;

      await updateMemberAsAdmin(editingMember.id, {
        name: (editFormData.name || '').trim(),
        nickname: (editFormData.nickname || '').trim(),
        birthday: editFormData.birthday,
        photo: formatGoogleDriveImageUrl((editFormData.photo || '').trim()),
        role: (editFormData.role || '').trim(),
        department: (editFormData.department || '').trim(),
        quote: (editFormData.quote || '').trim(),
        universityEmail: (editFormData.universityEmail || '').trim().toLowerCase(),
        personalEmail: (editFormData.personalEmail || '').trim().toLowerCase(),
        canUploadPhotos: canUpload,
        social: {
          ...(editingMember.social || {}),
          instagram: (editFormData.instagram || '').trim(),
          linkedin: (editFormData.linkedin || '').trim(),
          phone: (editFormData.phone || '').trim(),
          canUploadPhotos: canUpload
        },
        detailsPending: false
      });

      setEditingMember(null);
      showNotice(`Successfully updated ${editFormData.name} in batch database!`);
    } catch (err) {
      alert(err.message || 'Failed to update member in batch database.');
    }
  };

  const handleAddNewMember = (e) => {
    e.preventDefault();
    if (!newMemberData.name || !newMemberData.regNo) return;

    const normReg = newMemberData.regNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const canUpload = !!newMemberData.canUploadPhotos;
    const newEntry = {
      id: normReg,
      regNo: newMemberData.regNo.toUpperCase().trim(),
      universityEmail: (newMemberData.universityEmail || `${normReg}@eng.pdn.ac.lk`).trim().toLowerCase(),
      personalEmail: (newMemberData.personalEmail || '').trim().toLowerCase(),
      name: newMemberData.name.trim(),
      nickname: newMemberData.nickname.trim(),
      birthday: newMemberData.birthday,
      photo: getDefaultAvatar(newMemberData.name),
      role: newMemberData.role.trim() || 'Batchmate',
      department: newMemberData.department.trim(),
      quote: newMemberData.quote.trim(),
      detailsPending: !newMemberData.birthday,
      canUploadPhotos: canUpload,
      social: {
        canUploadPhotos: canUpload
      }
    };

    addNewMemberAsAdmin(newEntry);
    setIsAddingMember(false);
    setNewMemberData({
      name: '',
      regNo: '',
      nickname: '',
      birthday: '',
      role: 'Batchmate',
      department: 'Faculty of Engineering, University of Peradeniya',
      quote: '',
      universityEmail: '',
      personalEmail: '',
      canUploadPhotos: false
    });
    showNotice(`Added new batchmate: ${newEntry.name} (${newEntry.regNo}) to batch database!`);
  };

  const handleDeleteMember = (member) => {
    if (confirm(`Are you sure you want to remove ${member.name} (${member.regNo}) from the batch roster?`)) {
      deleteMemberAsAdmin(member.id);
      showNotice(`Removed ${member.name} from directory.`);
    }
  };

  const handleTestCloudConnection = async () => {
    if (!gasUrl.trim()) return;
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await fetch(gasUrl.trim());
      const data = await res.json();
      if (data.status === 'ok') {
        localStorage.setItem('site23_gas_upload_url', gasUrl.trim());
        setTestResult({ success: true, message: data.message || 'Connected to peradeniyaguys@gmail.com!' });
      } else {
        setTestResult({ success: false, message: 'Unexpected response: ' + JSON.stringify(data) });
      }
    } catch (err) {
      setTestResult({ success: false, message: 'Connection error: ' + err.message });
    } finally {
      setIsTesting(false);
    }
  };

  const showNotice = (msg) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(''), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900 border-2 border-amber-500/60 rounded-3xl shadow-2xl my-6 flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white tracking-tight">
                  E/23 Master Admin Control
                </h3>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black uppercase tracking-wider">
                  Super Admin (E/23/020)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Logged in as <strong className="text-white">{currentUser.name}</strong> • Full Roster & System Control
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-6 py-3 bg-slate-950 border-b border-slate-800/80 text-xs">
          <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Total Enrolled:</span>
            <span className="font-bold text-white font-mono">{totalCount}</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Upload Contributors:</span>
            <span className="font-bold text-emerald-400 font-mono">{allowedUploadCount} / {totalCount}</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Birthdays Set:</span>
            <span className="font-bold text-amber-400 font-mono">{withBirthdaysCount}</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Pending Login:</span>
            <span className="font-bold text-rose-400 font-mono">{pendingCount}</span>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="shrink-0 px-3 sm:px-6 py-2 bg-slate-950/40 border-b border-slate-800 flex gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => { setActiveTab('members'); setEditingMember(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'members'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Manage Members ({totalCount})</span>
          </button>

          <button
            onClick={() => { setActiveTab('permissions'); setEditingMember(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'permissions'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Upload & Drive Access ({allowedUploadCount})</span>
          </button>

          <button
            onClick={() => { setActiveTab('cloud'); setEditingMember(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'cloud'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>Cloud Sync & Drive Settings</span>
          </button>

          <button
            onClick={() => { setActiveTab('system'); setEditingMember(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'system'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>System Maintenance</span>
          </button>
        </div>

        {/* Success Alert */}
        {actionSuccess && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Main Content Area */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-4">
          
          {/* TAB 1: MEMBERS MANAGEMENT */}
          {activeTab === 'members' && !editingMember && !isAddingMember && (
            <div className="space-y-4">
              {/* Search & Add Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, E-number, role..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <button
                  onClick={() => setIsAddingMember(true)}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-md transition-all shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add New Batch Member</span>
                </button>
              </div>

              {/* Members Table / List */}
              <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-950/60 divide-y divide-slate-800">
                {filteredMembers.map((member) => (
                  <div key={member.id} className="p-3.5 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-900/60 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={member.photo}
                        alt={member.name}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-xs sm:text-sm truncate">
                            {member.name}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">
                            {member.regNo}
                          </span>
                          {member.id === 'e23020' && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 font-black">
                              ADMIN
                            </span>
                          )}
                          {member.detailsPending && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30">
                              Pending
                            </span>
                          )}
                          {(member.id === 'e23020' || member.canUploadPhotos || member.social?.canUploadPhotos) && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30 flex items-center gap-0.5">
                              📸 Contributor
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 truncate mt-0.5">
                          <span>{member.role || 'Batchmate'}</span>
                          <span>•</span>
                          <span className="text-slate-300 font-medium">
                            {member.birthday ? formatBirthday(member.birthday) : 'No birthday set'}
                          </span>
                          {member.personalEmail && (
                            <>
                              <span>•</span>
                              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                🔑 {member.personalEmail}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setPosterStudioMember(member)}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          member.social?.birthdayPoster?.cutoutUrl
                            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-300 hover:text-white'
                        }`}
                        title={
                          member.social?.birthdayPoster?.cutoutUrl
                            ? 'Birthday poster cutout ready — click to edit'
                            : 'Prepare birthday template cutout & name'
                        }
                      >
                        <Scissors className="w-4 h-4 text-amber-400" />
                      </button>
                      <button
                        onClick={() => startEditMember(member)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                        title="Edit this student's profile details as admin"
                      >
                        <Edit3 className="w-4 h-4 text-amber-400" />
                      </button>
                      {member.id !== 'e23020' && (
                        <button
                          onClick={() => handleDeleteMember(member)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Remove member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EDIT MEMBER SUB-FORM */}
          {editingMember && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Admin Edit: {editingMember.name}</span>
                  <span className="text-xs font-mono text-amber-400">({editingMember.regNo})</span>
                </h4>
                <button
                  onClick={() => setEditingMember(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleSaveMemberEdit} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={editFormData.name}
                      onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Nickname</label>
                    <input
                      type="text"
                      value={editFormData.nickname}
                      onChange={(e) => setEditFormData({ ...editFormData, nickname: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={editFormData.birthday}
                      onChange={(e) => setEditFormData({ ...editFormData, birthday: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Role / Tag</label>
                    <input
                      type="text"
                      value={editFormData.role}
                      onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Department / Faculty</label>
                    <input
                      type="text"
                      value={editFormData.department}
                      onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                      placeholder="e.g. Engineering Faculty"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">University Email (@eng.pdn.ac.lk)</label>
                    <input
                      type="email"
                      value={editFormData.universityEmail}
                      onChange={(e) => setEditFormData({ ...editFormData, universityEmail: e.target.value })}
                      placeholder="e.g. e23020@eng.pdn.ac.lk"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Personal Google Email (OAuth Login)</label>
                    <input
                      type="email"
                      value={editFormData.personalEmail}
                      onChange={(e) => setEditFormData({ ...editFormData, personalEmail: e.target.value })}
                      placeholder="e.g. student@gmail.com"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-300 font-semibold">Photo URL / Google Drive link</label>
                    <div className="flex items-center gap-1.5">
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-[11px] font-semibold transition-colors">
                        <Upload className="w-3 h-3 text-amber-400" />
                        <span>Upload & Frame</span>
                        <input
                          type="file"
                          accept="image/*,.heic,.HEIC,.heif,.HEIF"
                          onChange={handleAdminPhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {editFormData.photo && !editFormData.photo.includes('api.dicebear.com') && (
                        <button
                          type="button"
                          onClick={() => {
                            setCropImageSrc(editFormData.photo);
                            setIsCropOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[11px] font-semibold transition-colors"
                          title="Re-frame photo"
                        >
                          <Crop className="w-3 h-3 text-amber-400" />
                          <span>Frame</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={editFormData.photo}
                    onChange={(e) => setEditFormData({ ...editFormData, photo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    placeholder="https://... or click Upload & Frame"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Instagram (@username)</label>
                    <input
                      type="text"
                      value={editFormData.instagram}
                      onChange={(e) => setEditFormData({ ...editFormData, instagram: e.target.value })}
                      placeholder="e.g. username"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">LinkedIn Username</label>
                    <input
                      type="text"
                      value={editFormData.linkedin}
                      onChange={(e) => setEditFormData({ ...editFormData, linkedin: e.target.value })}
                      placeholder="e.g. profile"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={editFormData.phone}
                      onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                      placeholder="e.g. +94 77 123 4567"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Campus Memory / Quote</label>
                  <textarea
                    rows={2}
                    value={editFormData.quote}
                    onChange={(e) => setEditFormData({ ...editFormData, quote: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs"
                  />
                </div>

                {/* Photo Upload & Add to Drive Contributor Permission */}
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white text-xs flex items-center gap-1.5">
                      <UploadCloud className="w-4 h-4 text-amber-400" />
                      <span>Drive Upload & "Add to Drive" Contributor Access</span>
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Allow this student to upload photos and access direct Drive upload links.
                    </p>
                  </div>
                  {editingMember.id === 'e23020' ? (
                    <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                      Super Admin (Always Allowed)
                    </span>
                  ) : (
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!editFormData.canUploadPhotos}
                        onChange={(e) => setEditFormData({ ...editFormData, canUploadPhotos: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  )}
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ADD NEW MEMBER SUB-FORM */}
          {isAddingMember && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  <span>Register New Batch Member to E/23 Roster</span>
                </h4>
                <button
                  onClick={() => setIsAddingMember(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleAddNewMember} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Registration No *</label>
                    <input
                      type="text"
                      value={newMemberData.regNo}
                      onChange={(e) => setNewMemberData({ ...newMemberData, regNo: e.target.value })}
                      required
                      placeholder="e.g. E/23/999"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={newMemberData.name}
                      onChange={(e) => setNewMemberData({ ...newMemberData, name: e.target.value })}
                      required
                      placeholder="Student full name"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={newMemberData.birthday}
                      onChange={(e) => setNewMemberData({ ...newMemberData, birthday: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Nickname</label>
                    <input
                      type="text"
                      value={newMemberData.nickname}
                      onChange={(e) => setNewMemberData({ ...newMemberData, nickname: e.target.value })}
                      placeholder="Call sign"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">University Email (@eng.pdn.ac.lk)</label>
                    <input
                      type="email"
                      value={newMemberData.universityEmail}
                      onChange={(e) => setNewMemberData({ ...newMemberData, universityEmail: e.target.value })}
                      placeholder="e.g. e23xxx@eng.pdn.ac.lk"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Personal Google Email (OAuth)</label>
                    <input
                      type="email"
                      value={newMemberData.personalEmail}
                      onChange={(e) => setNewMemberData({ ...newMemberData, personalEmail: e.target.value })}
                      placeholder="e.g. student@gmail.com"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white text-xs flex items-center gap-1.5">
                      <UploadCloud className="w-4 h-4 text-amber-400" />
                      <span>Grant Photo Upload & Contributor Access</span>
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Enable this member to upload photos and see "Add to Drive" buttons.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!newMemberData.canUploadPhotos}
                      onChange={(e) => setNewMemberData({ ...newMemberData, canUploadPhotos: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingMember(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs"
                  >
                    Register Member
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB: UPLOAD & DRIVE CONTRIBUTOR PERMISSIONS */}
          {activeTab === 'permissions' && !editingMember && !isAddingMember && (
            <div className="space-y-4 animate-fadeIn">
              {/* Header Description Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-indigo-950/40 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <UploadCloud className="w-4 h-4 text-amber-400" />
                    <span>Google Drive Upload & Add-to-Drive Authorization</span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                    Select which batchmates are allowed to upload photos into the Batch Vault and see the "Add to Drive / Upload Photos" options. Members who are not authorized have view-only access.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleGrantAllUploadPermissions}
                    className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    title="Grant photo upload access to all batchmates"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Authorize All</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRevokeAllUploadPermissions}
                    className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    title="Revoke upload permission from all except Super Admin"
                  >
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                    <span>Revoke All</span>
                  </button>
                </div>
              </div>

              {/* Search & Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={permissionSearch}
                    onChange={(e) => setPermissionSearch(e.target.value)}
                    placeholder="Search name or E-number..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  {permissionSearch && (
                    <button
                      type="button"
                      onClick={() => setPermissionSearch('')}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                  {[
                    { id: 'all', label: `All (${batchmates.length})` },
                    { id: 'allowed', label: `Authorized (${allowedUploadCount})` },
                    { id: 'restricted', label: `Restricted (${batchmates.length - allowedUploadCount})` }
                  ].map(filter => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setPermissionFilter(filter.id)}
                      className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                        permissionFilter === filter.id
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Members Permission List */}
              <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-950/60 divide-y divide-slate-800">
                {filteredPermissionMembers.map(member => {
                  const isSuperAdmin = member.id === 'e23020';
                  const isAllowed = isSuperAdmin || !!(member.canUploadPhotos || member.social?.canUploadPhotos);

                  return (
                    <div
                      key={member.id}
                      className="p-3.5 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-900/60 transition-colors"
                    >
                      {/* Member Info */}
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={member.photo}
                          alt={member.name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white text-xs sm:text-sm truncate">
                              {member.name}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">
                              {member.regNo}
                            </span>
                            {isSuperAdmin && (
                              <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black">
                                Super Admin
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{member.role || 'Batchmate'}</span>
                            <span>•</span>
                            {isAllowed ? (
                              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                <span>Can Add to Drive & Upload Photos</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium flex items-center gap-1">
                                <Lock className="w-3 h-3 text-slate-500" />
                                <span>View Only Access (Restricted)</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Interactive Toggle Switch */}
                      <div className="flex items-center gap-3 shrink-0">
                        {isSuperAdmin ? (
                          <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                            <span className="hidden sm:inline">Always Authorized</span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className={`text-[11px] font-bold ${isAllowed ? 'text-emerald-400' : 'text-slate-500'} hidden sm:inline`}>
                              {isAllowed ? 'Authorized' : 'Restricted'}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isAllowed}
                              onClick={() => handleTogglePermission(member.id, !isAllowed)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                isAllowed ? 'bg-emerald-500' : 'bg-slate-750 hover:bg-slate-700'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                  isAllowed ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredPermissionMembers.length === 0 && (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No batchmates match your filter or search query.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CLOUD & DRIVE SETTINGS */}
          {activeTab === 'cloud' && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <CloudUpload className="w-4 h-4 text-indigo-400" />
                  <span>Google Apps Script Cloud Upload Engine</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Configured under <strong className="text-amber-300">peradeniyaguys@gmail.com</strong>. Student profile picture uploads are piped straight into your Google Drive folder.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Published Web App Endpoint URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={gasUrl}
                    onChange={(e) => setGasUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono"
                  />
                  <button
                    onClick={handleTestCloudConnection}
                    disabled={isTesting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors disabled:opacity-50 shrink-0"
                  >
                    {isTesting ? 'Testing...' : 'Test & Save'}
                  </button>
                </div>
              </div>

              {testResult && (
                <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  testResult.success 
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' 
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
                }`}>
                  {testResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{testResult.message}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 text-xs text-slate-400">
                <div className="text-slate-200 font-semibold">Active Destination Folder:</div>
                <div className="font-mono text-[11px] text-amber-300">1_VBM374H-BypVbpChe1H6JqdC9XkoAhp</div>
                <div className="text-[11px] text-slate-500">Google Drive "E23 Batch Profile Pictures" folder on peradeniyaguys@gmail.com</div>
              </div>
            </div>
          )}

          {/* TAB 3: SYSTEM UTILITIES */}
          {activeTab === 'system' && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Settings className="w-4 h-4 text-rose-400" />
                  <span>Administrative Emergency Controls</span>
                </h4>
                <p className="text-slate-400 mt-1">
                  Use these options if roster data gets corrupted during testing.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                <div className="font-bold text-rose-300">Reset Roster to Fresh Factory State</div>
                <p className="text-slate-300 leading-relaxed">
                  Restores the official 25 transcribed handwritten birthdays and clean initial batch records. Overwrites any local modifications.
                </p>
                <button
                  onClick={() => {
                    if (confirm('Are you sure you want to restore the official factory roster?')) {
                      resetBatchRosterToDefaults();
                      showNotice('Batch roster restored to factory register!');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
                >
                  Restore Factory Roster
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 px-6 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <span>Protected Area • Reserved for E/23/020 Lead Admin</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition-colors"
          >
            Done
          </button>
        </div>

        {/* Member Photo Framing & Zoom Modal */}
        <ImageCropModal
          isOpen={isCropOpen}
          imageSrc={cropImageSrc}
          title="Frame Member Photo"
          initialShape="circle"
          onClose={() => {
            setIsCropOpen(false);
            setCropImageSrc(null);
          }}
          onCropComplete={async (croppedUrl) => {
            setEditFormData(prev => ({ ...prev, photo: croppedUrl }));
            setIsCropOpen(false);
            setCropImageSrc(null);
            if (editingMember?.id) {
              try {
                await updateMemberAsAdmin(editingMember.id, { photo: croppedUrl });
                setActionSuccess(`Framed photo saved for ${editingMember.name}!`);
                setTimeout(() => setActionSuccess(''), 3500);
              } catch (err) {
                console.warn('Failed to auto-save admin cropped photo:', err);
              }
            }
          }}
        />

        {/* Birthday Template Studio Modal */}
        <BirthdayTemplateStudioModal
          isOpen={Boolean(posterStudioMember)}
          onClose={() => setPosterStudioMember(null)}
          member={posterStudioMember}
        />

      </div>
    </div>
  );
}
